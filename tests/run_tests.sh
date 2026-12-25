#!/bin/sh
set -u

BIN="${1:-./validator}"
TEST_DIR="$(dirname "$0")"
PASS=0
FAIL=0

run_valid() {
    file="$TEST_DIR/$1"
    expected="$2"
    out=$("$BIN" "$file" 2>&1)
    rc=$?
    if [ "$rc" -eq 0 ] && printf '%s\n' "$out" | grep -Fq "$expected"; then
        printf "PASS  %s\n" "$1"
        PASS=$((PASS + 1))
    else
        printf "FAIL  %s (rc=%d, expected '%s')\n" "$1" "$rc" "$expected"
        printf "%s\n" "$out" | sed 's/^/      /'
        FAIL=$((FAIL + 1))
    fi
}

run_invalid() {
    file="$TEST_DIR/$1"
    expected="$2"
    out=$("$BIN" "$file" 2>&1)
    rc=$?
    if [ "$rc" -ne 0 ] && printf '%s\n' "$out" | grep -Fq "$expected"; then
        printf "PASS  %s\n" "$1"
        PASS=$((PASS + 1))
    else
        printf "FAIL  %s (rc=%d, expected error '%s')\n" "$1" "$rc" "$expected"
        printf "%s\n" "$out" | sed 's/^/      /'
        FAIL=$((FAIL + 1))
    fi
}

# Valid games
run_valid "valid_scholars_mate.pgn"  "Result: 1-0 (4 turns validated)"
run_valid "valid_castling_both.pgn"  "Result: 1/2-1/2 (8 turns validated)"
run_valid "valid_disambiguation.pgn" "Game valid (8 turns validated)"
run_valid "valid_promotion.pgn"      "Result: * (8 turns validated)"
run_valid "valid_empty.pgn"          "Game valid (0 turns validated)"
run_valid "valid_result_only.pgn"    "Result: 0-1 (0 turns validated)"

# Invalid games
run_invalid "invalid_wrong_move_num.pgn"     "Line 4: expected move number 4, found 3"
run_invalid "invalid_lexical.pgn"            "Line 2: lexical error: unexpected character '\$'"
run_invalid "invalid_syntax_three_moves.pgn" "Line 1: syntax error: unexpected token 'e6'"
run_invalid "invalid_syntax_black_only.pgn"  "Line 2: syntax error: unexpected token '2.'"
run_invalid "invalid_syntax_truncated.pgn"   "Line 3: syntax error: unexpected end of input"
run_invalid "invalid_start_wrong_num.pgn"    "Line 1: expected move number 1, found 2"
run_invalid "invalid_blocked_path.pgn"       "Line 1: illegal move 'Ra3': no White rook can move to a3"
run_invalid "invalid_own_capture.pgn"        "Line 2: illegal move 'Qxd2': square d2 is occupied by White's own piece"
run_invalid "invalid_missing_capture.pgn"    "Line 2: illegal move 'ed5': square d5 is occupied by an opposing piece (missing 'x')"
run_invalid "invalid_empty_capture.pgn"      "Line 1: illegal move 'exd4': no opposing piece to capture on d4"
run_invalid "invalid_ambiguous.pgn"          "Line 4: ambiguous move 'Nd7': 2 Black knights can reach d7"
run_invalid "invalid_castle_blocked.pgn"     "Line 3: illegal castle 'O-O': squares between king and rook are not empty"
run_invalid "invalid_castle_moved_king.pgn"  "Line 6: illegal castle 'O-O': White king has already moved"
run_invalid "invalid_castle_moved_rook.pgn"  "Line 6: illegal castle 'O-O': White kingside rook is unavailable or has moved"
run_invalid "invalid_promotion_missing.pgn"  "Line 6: illegal move 'b8': pawn reaching b8 must specify promotion"
run_invalid "invalid_promotion_non_pawn.pgn" "Line 2: illegal move 'Nf3=Q': only pawns can promote"
run_invalid "invalid_line_num_lookahead.pgn" "Line 2: illegal move 'e4': square e4 is occupied by White's own piece"

# Verify stdin input works as well
stdin_out=$("$BIN" < "$TEST_DIR/valid_scholars_mate.pgn" 2>&1)
stdin_rc=$?
if [ "$stdin_rc" -eq 0 ] && printf '%s\n' "$stdin_out" | grep -Fq "Turn 4: Qxf7#"; then
    printf "PASS  stdin_input\n"
    PASS=$((PASS + 1))
else
    printf "FAIL  stdin_input (rc=%d)\n" "$stdin_rc"
    FAIL=$((FAIL + 1))
fi

# Verify missing file returns error
miss_out=$("$BIN" "$TEST_DIR/does_not_exist.pgn" 2>&1)
miss_rc=$?
if [ "$miss_rc" -ne 0 ]; then
    printf "PASS  missing_file\n"
    PASS=$((PASS + 1))
else
    printf "FAIL  missing_file (rc=%d)\n" "$miss_rc"
    FAIL=$((FAIL + 1))
fi

printf "\nSummary: %d passed, %d failed\n" "$PASS" "$FAIL"
[ "$FAIL" -eq 0 ]
