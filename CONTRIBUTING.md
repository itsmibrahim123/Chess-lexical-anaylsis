# Contributing to Chess//CC

Thank you for your interest in contributing to **Chess//CC**. Please read this guide before opening an issue or pull request.

## Core Design Principles

1. **The C/Flex/Bison compiler is authoritative.** Never replace compiler validation with a JavaScript or Python chess library, and never fabricate parser states, tokens, or semantic results in the UI.
2. **Preserve CLI compatibility.** Running `./validator [file]` without `--json` must preserve its exact stdout, stderr, and exit-code behavior.
3. **Keep scope honest.** Clearly distinguish implemented validations from out-of-scope chess rules (such as check/pin detection or en passant).

---

## Development Setup

### Prerequisites
- **Docker** (recommended for building and testing the C/Flex/Bison compiler + FastAPI backend on any OS)
- **Node.js 20+** and **npm** (for the React + TypeScript frontend)
- Alternatively, on Linux/macOS/WSL: `gcc`, `flex`, `bison`, `make`, and `python3`

### Verify the Compiler & Backend
```sh
docker build -t chess-cc-backend:latest .
```
The `Dockerfile` compiles the C/Flex/Bison binary with `-Wall -Wextra -std=c99` and executes all 25 tests in `compiler/tests/run_tests.sh` during the build.

### Verify the Frontend
```sh
cd frontend
npm install
npm run build
```

---

## Coding Standards

- **C / Flex / Bison**: Must compile cleanly under `-Wall -Wextra -std=c99` with zero warnings and zero Bison shift/reduce or reduce/reduce conflicts.
- **Python (FastAPI)**: Keep compiler execution strictly sandboxed (`shell=False`, explicit size limits, timeouts, and clean error responses).
- **TypeScript / React**: Strict TypeScript (`tsc -b` must pass with zero errors). Keep API types in `frontend/src/types/compiler.ts` synchronized with `trace.c` and `backend/main.py`.

---

## Commit Convention

This repository follows [Conventional Commits](https://www.conventionalcommits.org/):

- `feat(compiler): ...` — New compiler or trace capability
- `feat(backend): ...` — Backend API feature
- `feat(frontend): ...` — Frontend workspace feature
- `fix(scope): ...` — Bug fix
- `docs: ...` — Documentation updates
- `test(scope): ...` — Adding or updating tests
- `chore(scope): ...` — Build, Docker, or deployment configuration changes

---

## Pull Request Checklist

- [ ] All 25 tests in `compiler/tests/run_tests.sh` pass (`make test` or `docker build`)
- [ ] Zero C compiler warnings and zero Bison grammar conflicts
- [ ] `cd frontend && npm run build` passes with zero TypeScript/Vite errors
- [ ] Any new compiler JSON trace fields are documented in `docs/DEPLOYMENT.md` and typed in `frontend/src/types/compiler.ts`
- [ ] Commits follow Conventional Commits format
