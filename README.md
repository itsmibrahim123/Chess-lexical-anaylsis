# Chess//CC

**Chess//CC** is a Standard Algebraic Notation (SAN) chess move-list compiler built with **C**, **Flex**, and **Bison**, paired with an interactive terminal-native web environment that exposes lexical analysis, LALR(1) syntax reductions, semantic board validation, and chronological execution traces directly from the compiled C binary.

Developed for the **Compiler Construction Lab** at **Beaconhouse National University**.

---

## Architecture

```text
PGN Input
   │
   ▼
┌─────────────────────┐   compiler/src/lexer.l    (Flex: 8 rules, longest-match, line/col/offset)
│  Lexical Analyzer   │
└──────────┬──────────┘
           │  MOVE_NUM, SAN_MOVE, CASTLE, CHECK, MATE, RESULT, LEX_ERROR
           ▼
┌─────────────────────┐   compiler/src/parser.y   (Bison: 12 LALR(1) productions, 0 conflicts)
│   Syntax Analyzer   │
└──────────┬──────────┘
           │  move_num / move / suffix / turns / game reductions
           ▼
┌─────────────────────┐   compiler/src/board.c    (C99: 8x8 board state, movement, path checks,
│  Semantic Engine    │                            captures, disambiguation, castling, promotion)
└──────────┬──────────┘
           │
           ├──► CLI Mode (default): ASCII board per turn + line-numbered diagnostics
           └──► Trace Mode (--json): Structured JSON (tokens, reductions, checks, boards, events)
                                       │
                                       ▼
                              FastAPI Backend (Docker)
                                       │  POST /api/compile
                                       ▼
                         React + TypeScript Workspace (Vite)
```

The web interface never simulates compilation or uses a separate chess library. Every token, grammar reduction, semantic check, board position, and error comes directly from executing the C/Flex/Bison `validator` binary.

---

## Repository Layout

```text
Chess-lexical-anaylsis/
├── compiler/                 # C, Flex, and Bison compiler engine
│   ├── src/                  # lexer.l, parser.y, board.h, board.c, trace.h, trace.c, main.c
│   ├── tests/                # 25 automated PGN test cases + run_tests.sh
│   ├── test_cases/           # Original lab test inputs and expected_results.txt
│   └── Makefile              # Compiler build, test, and clean targets
├── backend/                  # FastAPI compiler execution API
│   ├── main.py
│   └── requirements.txt
├── frontend/                 # React + Vite + TypeScript + Tailwind Chess//CC UI
├── docs/                     # Project documentation and lab report
│   ├── DEPLOYMENT.md
│   ├── REPORT.md
│   └── Compiler_Lab_Project_Proposal.pdf
├── .github/                  # GitHub issue and pull request templates
├── Makefile                  # Root wrapper delegating to compiler/Makefile
├── Dockerfile                # Containerized compiler + FastAPI backend
├── render.yaml               # Render Blueprint deployment config
├── vercel.json               # Vercel root frontend deployment config
├── README.md
├── CHANGELOG.md
├── CODE_OF_CONDUCT.md
├── CONTRIBUTING.md
├── LICENSE
└── SECURITY.md
```

---

## Quick Start

### 1. Run the C/Flex/Bison CLI Compiler

Requires `gcc`, `flex`, `bison`, and `make` (Linux/macOS/WSL):

```sh
make
./compiler/validator compiler/tests/valid_scholars_mate.pgn
./compiler/validator < compiler/tests/valid_castling_both.pgn
./compiler/validator --json compiler/tests/valid_scholars_mate.pgn
```

Run the 25-case automated test suite:

```sh
make test
```

### 2. Run the Chess//CC Web Environment (Docker + Vite)

Works on Windows, macOS, and Linux without installing Flex/Bison locally.

**Terminal 1 (Compiler Backend via Docker):**
```sh
docker build -t chess-cc-backend:latest .
docker run --rm -p 8000:8000 chess-cc-backend:latest
```

**Terminal 2 (Frontend via Vite):**
```sh
cd frontend
npm install
npm run dev
```

Open **http://localhost:5173** in your browser. Vite proxies `/api/*` requests to `http://127.0.0.1:8000`.

> If port `8000` is already in use locally, run Docker with `-p 8011:8000` and start Vite with `VITE_API_BASE_URL=http://127.0.0.1:8011`.

---

## Supported Scope & Known Limitations

### Implemented & Validated
- Pawn and piece movement geometry (`P`, `N`, `B`, `R`, `Q`, `K`)
- Sliding path obstruction checks (bishop, rook, queen, 2-square pawn push)
- Captures (`x`) and target-square occupancy validation (rejecting own-piece capture, empty capture, or missing `x`)
- File and rank disambiguation (`Nbd7`, `R3h3`, `R1h2`) and ambiguity rejection
- Kingside and queenside castling (`O-O`, `O-O-O`) with king/rook movement tracking
- Pawn promotion (`=Q`, `=R`, `=B`, `=N`) and mandatory last-rank promotion
- Check/checkmate suffixes (`+`, `#`) and game termination markers (`1-0`, `0-1`, `1/2-1/2`, `*`)
- Sequential turn-number validation and line-numbered diagnostics stopping at the first error

### Intentionally Out of Scope
- Check detection, self-check/pin legality, and castling through/out of check (`+` and `#` are parsed syntactically only)
- En passant captures
- Draw rules (stalemate, 50-move rule, threefold repetition)
- PGN tag pairs (`[Event "..."]`), comments (`{...}`), and variations (`(...)`)

---

## Documentation

- [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md): Local Docker/Vite setup, Render backend deployment, Vercel frontend deployment, and JSON trace contract
- [docs/REPORT.md](docs/REPORT.md): Compiler Construction Lab technical report
- [CONTRIBUTING.md](CONTRIBUTING.md): Development workflow, testing requirements, and commit conventions
- [CHANGELOG.md](CHANGELOG.md): Version history
- [SECURITY.md](SECURITY.md): Execution sandbox model and vulnerability reporting
- [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md): Community standards
- [LICENSE](LICENSE): MIT License

---

## Authors

- **Saad Mughal** (F2023-009)
- **Sheikh Muhammad Ibrahim** (F2023-630)
