# Chess Move Validator (PGN Parser)

A command-line chess move-list validator built with **Flex**, **Bison**, **C**, and **Make** for the Beaconhouse National University Compiler Construction Lab.

## Group Members
- Saad Mughal (F2023-009)
- Sheikh Muhammad Ibrahim (F2023-630)

## Project Structure
- `lexer.l` — Flex lexical analyzer (tokenization and `yylineno` line tracking)
- `parser.y` — Bison LALR(1) grammar, turn-order enforcement, and semantic actions
- `board.h` / `board.c` — 8x8 board state, SAN move validation, castling, promotion, and ASCII output
- `main.c` — CLI entry point (accepts a file path or `stdin`)
- `Makefile` — Build, test, and clean targets
- `tests/` — Valid and invalid test `.pgn` files with `run_tests.sh`
- `REPORT.md` — Short project report

## Build & Run
```sh
make
./validator tests/valid_scholars_mate.pgn
./validator < tests/valid_castling_both.pgn
```

## Run Tests
```sh
make test
```

## Clean
```sh
make clean
```

## Scope Notes
- **Supported**: Pawn and piece moves, captures (`x`), file/rank disambiguation (`Nbd7`, `R1h2`, `R3h3`), castling (`O-O`, `O-O-O`), pawn promotion (`=Q`, `=R`, `=B`, `=N`), check/checkmate markers (`+`, `#`), game results (`1-0`, `0-1`, `1/2-1/2`, `*`), turn-number validation, ASCII board output after each turn, and line-numbered error reporting (stopping at the first error).
- **Out of Scope** (per proposal): Check detection / pins, en passant, draw rules, PGN tag pairs, comments, and variations.

## Chess//CC Web Environment
This repository also includes **Chess//CC**, an interactive web workspace built on top of the C/Flex/Bison compiler:
- `trace.h` / `trace.c` — Optional `--json` structured execution trace mode (`./validator --json`) capturing Flex tokens, Bison reductions, semantic checks, and board states without changing default CLI behavior.
- `backend/` & `Dockerfile` — FastAPI compiler execution service.
- `frontend/` — React + Vite + TypeScript + Tailwind CSS terminal-native compiler visualization workspace.
- See `DEPLOYMENT.md` for local Docker + Vite setup and Render / Vercel deployment instructions.
