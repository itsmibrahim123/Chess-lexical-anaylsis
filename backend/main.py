import json
import os
import shutil
import subprocess
import time
from pathlib import Path
from typing import Any, Dict, List, Optional

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

MAX_PGN_BYTES = 65_536
EXEC_TIMEOUT_SEC = 5.0

REPO_ROOT = Path(__file__).resolve().parent.parent


def resolve_validator_bin() -> Path:
    env_bin = os.environ.get("VALIDATOR_BIN")
    if env_bin:
        return Path(env_bin)
    candidates = [
        REPO_ROOT / "compiler" / "validator",
        REPO_ROOT / "compiler" / "validator.exe",
        REPO_ROOT / "validator",
        REPO_ROOT / "validator.exe",
        Path("/app/compiler/validator"),
        Path("/app/validator"),
    ]
    for path in candidates:
        if path.exists():
            return path
    return candidates[0]


VALIDATOR_BIN = resolve_validator_bin()

raw_origins = os.environ.get(
    "CORS_ORIGINS",
    "http://localhost:5173,http://127.0.0.1:5173,http://localhost:4173",
)
ALLOWED_ORIGINS = [o.strip() for o in raw_origins.split(",") if o.strip()]

app = FastAPI(
    title="Chess//CC Compiler API",
    description="Backend execution service for the C/Flex/Bison Chess PGN compiler.",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=ALLOWED_ORIGINS,
    allow_origin_regex=os.environ.get("CORS_ORIGIN_REGEX", r"https://.*\.vercel\.app"),
    allow_credentials=False,
    allow_methods=["GET", "POST", "OPTIONS"],
    allow_headers=["Content-Type"],
)


class CompileRequest(BaseModel):
    pgn: str = Field(..., description="Raw PGN move-list source text")
    filename: Optional[str] = Field(default="untitled.pgn", max_length=128)


LEXER_RULES: List[Dict[str, str]] = [
    {"rule_id": "RULE_1", "token_type": "WHITESPACE", "pattern": "[ \\t\\r\\n]+", "description": "Skipped; advances line and column counters"},
    {"rule_id": "RULE_2", "token_type": "MOVE_NUM", "pattern": "[0-9]+\".\"", "description": "Turn number followed by period (e.g. 1., 12.)"},
    {"rule_id": "RULE_3", "token_type": "CASTLE", "pattern": "\"O-O-O\"|\"O-O\"", "description": "Queenside or kingside castling (longest-match)"},
    {"rule_id": "RULE_4", "token_type": "RESULT", "pattern": "\"1-0\"|\"0-1\"|\"1/2-1/2\"|\"*\"", "description": "PGN game termination marker"},
    {"rule_id": "RULE_5", "token_type": "SAN_MOVE", "pattern": "[KQRBN]?[a-h]?[1-8]?x?[a-h][1-8](=[QRBN])?", "description": "Standard Algebraic Notation move with optional disambiguation, capture, and promotion"},
    {"rule_id": "RULE_6", "token_type": "CHECK", "pattern": "\"+\"", "description": "Check annotation suffix (parsed syntactically)"},
    {"rule_id": "RULE_7", "token_type": "MATE", "pattern": "\"#\"", "description": "Checkmate annotation suffix (parsed syntactically)"},
    {"rule_id": "RULE_8", "token_type": "LEX_ERROR", "pattern": ".", "description": "Fallback rule for any unrecognized character"},
]

GRAMMAR_PRODUCTIONS: List[Dict[str, Any]] = [
    {"production_id": "P1", "lhs": "game", "rhs": ["turns", "result_opt"]},
    {"production_id": "P2", "lhs": "game", "rhs": ["turns", "move_num", "move", "result_opt"]},
    {"production_id": "P3", "lhs": "turns", "rhs": []},
    {"production_id": "P4", "lhs": "turns", "rhs": ["turns", "move_num", "move", "move"]},
    {"production_id": "P5", "lhs": "move_num", "rhs": ["MOVE_NUM"]},
    {"production_id": "P6", "lhs": "move", "rhs": ["SAN_MOVE", "suffix"]},
    {"production_id": "P7", "lhs": "move", "rhs": ["CASTLE", "suffix"]},
    {"production_id": "P8", "lhs": "suffix", "rhs": []},
    {"production_id": "P9", "lhs": "suffix", "rhs": ["CHECK"]},
    {"production_id": "P10", "lhs": "suffix", "rhs": ["MATE"]},
    {"production_id": "P11", "lhs": "result_opt", "rhs": []},
    {"production_id": "P12", "lhs": "result_opt", "rhs": ["RESULT"]},
]

SAMPLES: List[Dict[str, str]] = [
    {
        "id": "valid_scholars_mate",
        "title": "Scholar's Mate (Valid)",
        "category": "VALID",
        "description": "4-turn game with capture, checkmate suffix (#), and 1-0 result.",
        "filename": "valid_scholars_mate.pgn",
        "pgn": "1. e4 e5\n2. Qh5 Nc6\n3. Bc4 Nf6\n4. Qxf7# 1-0\n",
    },
    {
        "id": "valid_castling_both",
        "title": "Kingside & Queenside Castling (Valid)",
        "category": "VALID",
        "description": "Demonstrates both O-O and O-O-O longest-match tokens and castling rights.",
        "filename": "valid_castling_both.pgn",
        "pgn": "1. e4 e5\n2. Nf3 Nc6\n3. Bc4 Bc5\n4. O-O Nf6\n5. d3 d6\n6. Nc3 Be6\n7. Be3 Qd7\n8. Qd2 O-O-O\n1/2-1/2\n",
    },
    {
        "id": "valid_promotion",
        "title": "Pawn Captures & Promotion (Valid)",
        "category": "VALID",
        "description": "Includes captures (x), pawn promotions (=Q, =N), and check markers (+).",
        "filename": "valid_promotion.pgn",
        "pgn": "1. a4 b5\n2. axb5 g5\n3. b6 g4\n4. b7 g3\n5. e4 Nc6\n6. b8=Q gxf2+\n7. Ke2 fxg1=N+\n8. Rxg1 Rxb8\n*\n",
    },
    {
        "id": "valid_disambiguation",
        "title": "File & Rank Disambiguation (Valid)",
        "category": "VALID",
        "description": "Uses rank (R3h3, R1h2) and file (Nbd7) disambiguation for piece resolution.",
        "filename": "valid_disambiguation.pgn",
        "pgn": "1. a4 a5\n2. h4 h5\n3. Ra3 g6\n4. R3h3 Bg7\n5. R1h2 Nf6\n6. d4 d5\n7. c4 e6\n8. Nc3 Nbd7\n",
    },
    {
        "id": "invalid_lexical",
        "title": "Unknown Character '$' (Lexical Error)",
        "category": "LEX_ERROR",
        "description": "Triggers Flex fallback RULE_8 on unexpected '$' character.",
        "filename": "invalid_lexical.pgn",
        "pgn": "1. e4 e5\n2. $f3 Nc6\n",
    },
    {
        "id": "invalid_syntax_three_moves",
        "title": "Three Moves in One Turn (Syntax Error)",
        "category": "SYNTAX_ERROR",
        "description": "Violates Bison LALR(1) grammar rule P4 (two moves per turn).",
        "filename": "invalid_syntax_three_moves.pgn",
        "pgn": "1. e4 e5 e6\n",
    },
    {
        "id": "invalid_wrong_move_num",
        "title": "Out-of-Order Turn Number (Semantic Error)",
        "category": "SEMANTIC_ERROR",
        "description": "Turn 4 is labeled '3.', caught in move_num semantic action.",
        "filename": "invalid_wrong_move_num.pgn",
        "pgn": "1. e4 e5\n2. Nf3 Nc6\n3. Bb5 a6\n3. O-O\n",
    },
    {
        "id": "invalid_ambiguous",
        "title": "Ambiguous Knight Move (Semantic Error)",
        "category": "SEMANTIC_ERROR",
        "description": "Two Black knights can reach d7 without file/rank disambiguation.",
        "filename": "invalid_ambiguous.pgn",
        "pgn": "1. d4 d5\n2. c4 e6\n3. Nc3 Nf6\n4. Bg5 Nd7\n",
    },
    {
        "id": "invalid_blocked_path",
        "title": "Blocked Rook Path (Semantic Error)",
        "category": "SEMANTIC_ERROR",
        "description": "White rook on a1 cannot jump over the a2 pawn to reach a3.",
        "filename": "invalid_blocked_path.pgn",
        "pgn": "1. Ra3 e5\n",
    },
    {
        "id": "invalid_castle_moved_king",
        "title": "Castling After King Moved (Semantic Error)",
        "category": "SEMANTIC_ERROR",
        "description": "White king moved to e2 and back to e1, revoking castling rights.",
        "filename": "invalid_castle_moved_king.pgn",
        "pgn": "1. e4 e5\n2. Nf3 Nc6\n3. Bc4 Bc5\n4. Ke2 Nf6\n5. Ke1 d6\n6. O-O\n",
    },
    {
        "id": "unsupported_pgn_tags",
        "title": "PGN Header Tags (Unsupported Scope)",
        "category": "UNSUPPORTED",
        "description": "PGN tag pairs like [Event \"...\"] are intentionally outside lexer scope and trigger a lexical error.",
        "filename": "unsupported_tags.pgn",
        "pgn": "[Event \"Casual Game\"]\n1. e4 e5\n",
    },
]


def is_validator_available() -> bool:
    return VALIDATOR_BIN.is_file() and os.access(VALIDATOR_BIN, os.X_OK)


@app.get("/api/health")
def health() -> Dict[str, Any]:
    available = is_validator_available()
    return {
        "status": "ok" if available else "degraded",
        "compiler_ready": available,
        "compiler_engine": "C/Flex/Bison (validator --json)",
        "compiler_binary": VALIDATOR_BIN.name,
        "max_input_bytes": MAX_PGN_BYTES,
        "timeout_seconds": EXEC_TIMEOUT_SEC,
    }


@app.get("/api/grammar")
def get_grammar() -> Dict[str, Any]:
    return {
        "lexer_rules": LEXER_RULES,
        "productions": GRAMMAR_PRODUCTIONS,
    }


@app.get("/api/samples")
def get_samples() -> Dict[str, Any]:
    return {"samples": SAMPLES}


@app.post("/api/compile")
def compile_pgn(req: CompileRequest) -> Dict[str, Any]:
    if not is_validator_available():
        raise HTTPException(
            status_code=503,
            detail="Compiler binary is not available on the server.",
        )

    normalized_pgn = req.pgn.replace("\r\n", "\n").replace("\r", "\n")
    raw_bytes = normalized_pgn.encode("utf-8")

    if len(raw_bytes) > MAX_PGN_BYTES:
        raise HTTPException(
            status_code=413,
            detail=f"Input exceeds maximum allowed size of {MAX_PGN_BYTES} bytes.",
        )

    t0 = time.perf_counter()
    try:
        proc = subprocess.run(
            [str(VALIDATOR_BIN), "--json"],
            input=raw_bytes,
            capture_output=True,
            timeout=EXEC_TIMEOUT_SEC,
            shell=False,
            check=False,
        )
    except subprocess.TimeoutExpired:
        raise HTTPException(
            status_code=504,
            detail=f"Compiler execution timed out after {EXEC_TIMEOUT_SEC}s.",
        )
    except OSError as exc:
        raise HTTPException(
            status_code=500,
            detail=f"Failed to invoke compiler binary: {exc.strerror or str(exc)}",
        )

    elapsed_ms = round((time.perf_counter() - t0) * 1000.0, 2)

    stdout_text = proc.stdout.decode("utf-8", errors="replace").strip()
    stderr_text = proc.stderr.decode("utf-8", errors="replace").strip()

    if not stdout_text:
        raise HTTPException(
            status_code=500,
            detail=f"Compiler produced no JSON output (exit {proc.returncode}).",
        )

    try:
        payload = json.loads(stdout_text)
    except json.JSONDecodeError as exc:
        raise HTTPException(
            status_code=500,
            detail=f"Compiler emitted malformed JSON: {exc}",
        )

    payload["execution_time_ms"] = elapsed_ms
    payload["filename"] = req.filename or "untitled.pgn"
    payload["source"] = normalized_pgn
    if stderr_text:
        payload["compiler_stderr"] = stderr_text

    return payload
