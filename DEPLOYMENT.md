# Chess//CC — Deployment & Local Development Guide

## Architecture

- **Compiler Engine**: Original C / Flex / Bison `validator` binary (`lexer.l`, `parser.y`, `board.c`, `main.c`), extended with an optional `--json` structured execution trace mode (`trace.h`, `trace.c`). Default CLI behavior and all 25 baseline tests remain unchanged.
- **Backend API**: Python FastAPI service (`backend/main.py`) packaged with the compiled `validator` binary inside a single `Dockerfile`. Executes `validator --json` via `subprocess.run(..., shell=False)` with strict input size (`64 KB`) and timeout (`5 s`) limits.
- **Frontend**: React + Vite + TypeScript + Tailwind CSS (`frontend/`) communicating with the backend via `VITE_API_BASE_URL`.

---

## Local Development

### 1. Run the Backend (Docker — works on Windows, macOS, and Linux)

```sh
docker build -t chess-cc-backend:latest .
docker run --rm -p 8000:8000 chess-cc-backend:latest
```

Verify health:

```sh
curl http://127.0.0.1:8000/api/health
```

### 2. Run the Frontend

```sh
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173`. Vite automatically proxies `/api/*` requests to `http://127.0.0.1:8000`.

---

## Production Deployment

### Backend on Render (Docker)

1. Push this repository to GitHub.
2. In Render, click **New + → Blueprint** (uses `render.yaml`) or **New + → Web Service** and select this repository.
3. Choose **Docker** as the runtime (uses root `Dockerfile`).
4. Set environment variables:
   - `CORS_ORIGINS`: your production Vercel URL, e.g. `https://chess-cc.vercel.app`
   - `CORS_ORIGIN_REGEX`: `https://.*\.vercel\.app` (optional, allows Vercel preview deployments)
5. Deploy and verify `https://<your-render-service>.onrender.com/api/health` returns `"compiler_ready": true`.

### Frontend on Vercel

1. In Vercel, click **Add New → Project** and import this repository.
2. Set **Root Directory** to `frontend`.
3. Vercel automatically detects Vite (`frontend/vercel.json`).
4. Add environment variable:
   - `VITE_API_BASE_URL` = `https://<your-render-service>.onrender.com` (no trailing slash)
5. Deploy.

---

## Compiler Instrumentation Contract

Running `./validator --json [file]` (or via `stdin`) emits a single JSON object containing:

- `summary`: compilation status, result, completed turns, token count, reduction count, semantic checks, accepted/rejected moves, error count.
- `initial_board` / `final_board`: 8x8 board grid and king/rook castling movement flags.
- `tokens`: every Flex token with `token_id`, `token_type`, `lexeme`, `value`, `rule_id`, regex `pattern`, `line`, `col`, `offset`, `length`.
- `productions`: every Bison LALR(1) reduction (`P1`–`P12`) with `node_id`, `lhs`, `rhs`, `child_node_ids`, token span, and source span.
- `moves`: every move evaluated by `board.c` with piece, squares, castling rook transfer, candidate squares, ordered semantic check results (`SAN_PARSE`, `TARGET_OCCUPANCY`, `PROMOTION_RULE`, `PIECE_RESOLUTION`, `CASTLE_NOTATION`, `KING_RIGHTS`, `ROOK_RIGHTS`, `PATH_CLEAR`), and before/after board states.
- `events`: unified chronological execution trace (`LEX`, `YACC`, `SEM`, `BOARD`) for terminal inspection and captured-event replay.
- `error`: structured error diagnostic with stage, category, location, lexeme, and pre-error board state.
- `capabilities`: explicit list of implemented vs. out-of-scope chess rules.
