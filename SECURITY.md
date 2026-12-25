# Security Policy

## Execution Model & Safeguards

Chess//CC executes a compiled C/Flex/Bison binary (`validator --json`) on untrusted PGN text submitted via `POST /api/compile`. The following safeguards are enforced:

- **No shell execution**: The backend invokes `validator` via `subprocess.run([bin, "--json"], shell=False)` with input passed exclusively over `stdin`.
- **No arbitrary file access**: The API never passes user-controlled file paths to the compiler binary.
- **Resource limits**: Incoming PGN payloads are capped at `64 KB` (`HTTP 413` on overflow) and execution is capped at `5.0 seconds` (`HTTP 504` on timeout).
- **Non-root container**: The Docker image builds the compiler and runs Uvicorn as an unprivileged `appuser`.
- **CORS controls**: Allowed origins are configured via `CORS_ORIGINS` and `CORS_ORIGIN_REGEX` environment variables.

## Reporting a Vulnerability

If you discover a security vulnerability (such as a buffer overflow in the C/Flex/Bison code, denial-of-service vector, or backend injection issue):

1. **Do not** open a public GitHub issue with exploit details.
2. Contact the repository maintainers privately via GitHub (use **Security → Report a vulnerability** if enabled on the repository, or reach out directly to the repository owners).
3. Include a minimal reproduction input (e.g., the PGN snippet or HTTP request), expected behavior, and observed behavior.

We will acknowledge receipt and work on a fix promptly.
