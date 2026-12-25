# Project Report: Chess Move Validator (PGN Parser)

**Institution:** Beaconhouse National University  
**Course:** Compiler Construction Lab  
**Instructors:** Sheeza Batool (Course & Lab Instructor)  
**Group Members:**
- Saad Mughal — F2023-009
- Sheikh Muhammad Ibrahim — F2023-630

## 1. Overview
This project implements a compiler front end for chess move lists written in Standard Algebraic Notation (SAN). The validator performs lexical analysis with Flex, syntax analysis and turn-order enforcement with Bison, and semantic move validation on an internal 8x8 board in C. After each valid turn, the program prints an ASCII chessboard. When an error occurs, it stops immediately and prints the line number and reason.

## 2. Architecture
The system is organized into four source modules plus a build file:

- **Lexer (`lexer.l`)**: Uses Flex with `%option yylineno noyywrap nounput noinput` to tokenize `MOVE_NUM`, `SAN_MOVE`, `CASTLE`, `CHECK`, `MATE`, and `RESULT`, while skipping whitespace and reporting unexpected characters as lexical errors. Because Flex applies longest-match, `O-O-O` is recognized as a single `CASTLE` token rather than `O-O` followed by an error.
- **Parser (`parser.y`)**: Uses a Bison LALR(1) grammar with zero conflicts:
  - `game` accepts complete turns with an optional result, or complete turns followed by a final White move and an optional result.
  - `turns` accepts pairs of White and Black moves preceded by a move number.
  - `move_num` verifies that each move number matches the expected turn counter before parsing the moves on that turn.
  - Token line numbers are captured in `yylval` so LALR(1) lookahead across newlines does not shift reported line numbers.
- **Board Module (`board.h`, `board.c`)**: Maintains an 8x8 `char` array initialized to the standard starting position plus flags tracking whether each king and corner rook has moved or been captured. For each SAN move, the module parses optional promotion, target square, capture flag, piece letter, and file/rank disambiguation; checks target occupancy and promotion legality; collects matching pieces that can legally reach the target square along a clear path; and accepts the move only if exactly one piece qualifies.
- **Driver (`main.c`)**: Reads from a file argument or `stdin`, initializes validator state, invokes `yyparse()`, frees lexer buffers with `yylex_destroy()`, prints the summary result on success, and exits with status `0` for valid games or `1` on error.

## 3. Error Handling
Processing halts at the first error across all three compiler phases:
1. **Lexical errors**: Characters matching no token rule (e.g., `$` in `2. $f3`).
2. **Syntax errors**: Tokens violating the grammar (e.g., three moves in one turn, Black move without White move, truncated input after a move number).
3. **Semantic errors**: Wrong move numbers, blocked sliding paths, capturing own piece, missing `x` on capture, capture on an empty square, ambiguous moves lacking disambiguation, illegal castling, and invalid/missing pawn promotions.

Every diagnostic begins with `Line <n>:`. To avoid duplicate error messages after a lexical error, `lexer.l` reports the error and returns `LEX_ERROR`, while `yyerror()` suppresses secondary syntax output when `had_error` is already set.

## 4. Testing Summary
The automated test script `tests/run_tests.sh` (invoked with `make test`) covers:
- **Valid games**: Scholar's Mate (`#` and `1-0`), kingside and queenside castling (`O-O`, `O-O-O`, `1/2-1/2`), file and rank disambiguation (`Nbd7`, `R3h3`, `R1h2`), non-capture and capture pawn promotion (`b8=Q`, `fxg1=N+`), empty input, result-only input, and `stdin` input.
- **Invalid games**: Wrong move number (exact proposal sample), wrong starting move number, lexical error, three moves per turn, missing Black move, truncated input, blocked path, capturing own piece, missing capture marker, capture on empty square, ambiguous move, castling through blocked squares, castling after king moved, castling after rook moved, missing promotion, non-pawn promotion, lookahead line-number accuracy, and missing file handling.

All 25 test cases pass with zero compiler warnings (`-Wall -Wextra -std=c99`) and zero Bison grammar conflicts.

## 5. Known Limitations (Per Scope)
Consistent with the project proposal, check detection (verifying `+`/`#` accuracy or rejecting self-check), en passant, draw rules, PGN tag pairs, comments, and variations are intentionally out of scope.
