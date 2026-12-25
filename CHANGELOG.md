# Changelog

All notable changes to **Chess//CC** are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project adheres to [Conventional Commits](https://www.conventionalcommits.org/).

## [2.0.0] - 2026-12-25

### Added
- **Compiler `--json` trace instrumentation** (`trace.h`, `trace.c`): Captures Flex tokens (with rule IDs, regex patterns, and byte spans), Bison LALR(1) reductions (`P1`–`P12`) with bottom-up child node links, semantic board checks, candidate piece squares, before/after 8x8 board states, chronological execution events, and structured error diagnostics without altering default CLI output.
- **FastAPI Compiler Backend** (`backend/main.py`, `Dockerfile`): Exposes `/api/health`, `/api/grammar`, `/api/samples`, and `/api/compile` with `64 KB` input limit, `5 s` timeout, `shell=False` execution, and non-root Docker packaging.
- **Chess//CC Web Environment** (`frontend/`): Terminal-native React + Vite + TypeScript + Tailwind CSS workspace featuring:
  - Syntax-highlighted PGN editor with live span and error highlighting
  - Interactive SVG chessboard driven directly by `board.c` states
  - Lexical, Syntax (reductions, derivation tree, grammar reference), and Semantic inspectors
  - Chronological execution trace terminal with stage filters and captured-event playback
- **Deployment & Community Documentation**: `DEPLOYMENT.md`, `render.yaml`, `frontend/vercel.json`, `LICENSE`, `CODE_OF_CONDUCT.md`, `CONTRIBUTING.md`, `SECURITY.md`, `CHANGELOG.md`, and GitHub issue/PR templates.

## [1.0.0] - Initial Release

### Added
- Flex lexical analyzer (`lexer.l`), Bison LALR(1) parser (`parser.y`), and C99 8x8 board semantic validator (`board.h`, `board.c`, `main.c`).
- Automated 25-case test suite (`tests/run_tests.sh`) covering valid games, disambiguation, castling, promotion, lexical errors, syntax errors, and semantic move errors.
- Technical project report (`REPORT.md`).
