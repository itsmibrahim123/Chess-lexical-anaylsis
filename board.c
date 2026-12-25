#include "board.h"
#include "trace.h"

#include <ctype.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

static void add_check(TraceMove *tm, const char *name, int passed, const char *detail) {
    if (tm == NULL || tm->check_count >= TRACE_MAX_CHECKS) {
        return;
    }
    TraceSemCheck *c = &tm->checks[tm->check_count++];
    snprintf(c->name, sizeof(c->name), "%s", name);
    c->passed = passed ? 1 : 0;
    snprintf(c->detail, sizeof(c->detail), "%s", detail);
}

static void coord_to_square(int row, int col, char out[3]) {
    out[0] = (char)('a' + col);
    out[1] = (char)('0' + (BOARD_SIZE - row));
    out[2] = '\0';
}

static const char *side_name(Side side) {
    return (side == SIDE_WHITE) ? "White" : "Black";
}

static const char *piece_name(char piece) {
    switch (toupper((unsigned char)piece)) {
        case 'K': return "king";
        case 'Q': return "queen";
        case 'R': return "rook";
        case 'B': return "bishop";
        case 'N': return "knight";
        case 'P': return "pawn";
        default:  return "piece";
    }
}

static int is_side_piece(char ch, Side side) {
    if (ch == '.') {
        return 0;
    }
    return (side == SIDE_WHITE) ? isupper((unsigned char)ch)
                                : islower((unsigned char)ch);
}

static char encode_piece(char piece, Side side) {
    return (side == SIDE_WHITE) ? (char)toupper((unsigned char)piece)
                                : (char)tolower((unsigned char)piece);
}

static int file_to_col(char file) {
    return file - 'a';
}

static int rank_to_row(char rank) {
    return BOARD_SIZE - (rank - '0');
}

static void mark_corner_if_touched(Board *board, int row, int col) {
    if (row == 7 && col == 0) {
        board->white_rook_a_moved = 1;
    } else if (row == 7 && col == 7) {
        board->white_rook_h_moved = 1;
    } else if (row == 0 && col == 0) {
        board->black_rook_a_moved = 1;
    } else if (row == 0 && col == 7) {
        board->black_rook_h_moved = 1;
    }
}

static int is_path_clear(const Board *board, int from_row, int from_col,
                         int to_row, int to_col) {
    int dr = (to_row > from_row) ? 1 : (to_row < from_row) ? -1 : 0;
    int dc = (to_col > from_col) ? 1 : (to_col < from_col) ? -1 : 0;
    int r = from_row + dr;
    int c = from_col + dc;

    while (r != to_row || c != to_col) {
        if (board->grid[r][c] != '.') {
            return 0;
        }
        r += dr;
        c += dc;
    }
    return 1;
}

static int can_piece_reach(const Board *board, char piece_type, Side side,
                           int from_row, int from_col,
                           int to_row, int to_col, int is_capture) {
    int dr = to_row - from_row;
    int dc = to_col - from_col;
    int adr = abs(dr);
    int adc = abs(dc);

    if (dr == 0 && dc == 0) {
        return 0;
    }

    switch (piece_type) {
        case 'P': {
            int dir = (side == SIDE_WHITE) ? -1 : 1;
            int start_row = (side == SIDE_WHITE) ? 6 : 1;

            if (is_capture) {
                return (dr == dir && adc == 1);
            }
            if (dc != 0) {
                return 0;
            }
            if (dr == dir) {
                return (board->grid[to_row][to_col] == '.');
            }
            if (from_row == start_row && dr == 2 * dir) {
                return (board->grid[from_row + dir][from_col] == '.' &&
                        board->grid[to_row][to_col] == '.');
            }
            return 0;
        }
        case 'N':
            return (adr == 2 && adc == 1) || (adr == 1 && adc == 2);
        case 'B':
            return (adr == adc) &&
                   is_path_clear(board, from_row, from_col, to_row, to_col);
        case 'R':
            return (dr == 0 || dc == 0) &&
                   is_path_clear(board, from_row, from_col, to_row, to_col);
        case 'Q':
            return (adr == adc || dr == 0 || dc == 0) &&
                   is_path_clear(board, from_row, from_col, to_row, to_col);
        case 'K':
            return (adr <= 1 && adc <= 1);
        default:
            return 0;
    }
}

void board_init(Board *board) {
    static const char initial[BOARD_SIZE][BOARD_SIZE + 1] = {
        "rnbqkbnr",
        "pppppppp",
        "........",
        "........",
        "........",
        "........",
        "PPPPPPPP",
        "RNBQKBNR"
    };

    for (int r = 0; r < BOARD_SIZE; r++) {
        for (int c = 0; c < BOARD_SIZE; c++) {
            board->grid[r][c] = initial[r][c];
        }
    }

    board->white_king_moved = 0;
    board->white_rook_a_moved = 0;
    board->white_rook_h_moved = 0;
    board->black_king_moved = 0;
    board->black_rook_a_moved = 0;
    board->black_rook_h_moved = 0;
}

void board_print(const Board *board) {
    printf("  a b c d e f g h\n");
    for (int r = 0; r < BOARD_SIZE; r++) {
        printf("%d", BOARD_SIZE - r);
        for (int c = 0; c < BOARD_SIZE; c++) {
            printf(" %c", board->grid[r][c]);
        }
        printf("\n");
    }
}

typedef struct {
    char piece;       /* 'P', 'N', 'B', 'R', 'Q', 'K' */
    int disamb_file;  /* 0..7 or -1 */
    int disamb_rank;  /* 0..7 (board row) or -1 */
    int is_capture;   /* 0 or 1 */
    int dst_row;      /* 0..7 */
    int dst_col;      /* 0..7 */
    char promo;       /* 'Q', 'R', 'B', 'N', or '\0' */
    char dst_sq[3];   /* e.g. "e4" */
} ParsedMove;

static int parse_san_move(const char *s, ParsedMove *out,
                          char *err_buf, size_t err_size) {
    size_t len = strlen(s);
    size_t idx = 0;

    memset(out, 0, sizeof(*out));
    out->disamb_file = -1;
    out->disamb_rank = -1;

    if (len < 2) {
        snprintf(err_buf, err_size, "invalid move '%s'", s);
        return 0;
    }

    /* Optional promotion suffix: =[QRBN] */
    if (len >= 2 && s[len - 2] == '=') {
        out->promo = s[len - 1];
        if (!strchr("QRBN", out->promo)) {
            snprintf(err_buf, err_size, "invalid promotion piece in '%s'", s);
            return 0;
        }
        len -= 2;
    }

    /* Destination square: [a-h][1-8] */
    if (len < 2 || s[len - 2] < 'a' || s[len - 2] > 'h' ||
        s[len - 1] < '1' || s[len - 1] > '8') {
        snprintf(err_buf, err_size, "invalid target square in '%s'", s);
        return 0;
    }
    out->dst_sq[0] = s[len - 2];
    out->dst_sq[1] = s[len - 1];
    out->dst_sq[2] = '\0';
    out->dst_col = file_to_col(s[len - 2]);
    out->dst_row = rank_to_row(s[len - 1]);
    len -= 2;

    /* Optional capture marker: x */
    if (len > 0 && s[len - 1] == 'x') {
        out->is_capture = 1;
        len -= 1;
    }

    /* Optional piece letter: [KQRBN] (defaults to pawn) */
    if (len > 0 && strchr("KQRBN", s[0])) {
        out->piece = s[0];
        idx = 1;
    } else {
        out->piece = 'P';
        idx = 0;
    }

    /* Optional disambiguation: [a-h]?[1-8]? */
    if (idx < len && s[idx] >= 'a' && s[idx] <= 'h') {
        out->disamb_file = file_to_col(s[idx]);
        idx++;
    }
    if (idx < len && s[idx] >= '1' && s[idx] <= '8') {
        out->disamb_rank = rank_to_row(s[idx]);
        idx++;
    }

    if (idx != len) {
        snprintf(err_buf, err_size, "malformed move '%s'", s);
        return 0;
    }

    return 1;
}

int board_apply_move_traced(Board *board, Side side, int turn,
                            const char *move_text,
                            int token_id, int line, int col,
                            int offset, int length,
                            int *out_move_id,
                            char *err_buf, size_t err_size) {
    ParsedMove mv;
    char target_sq;
    int promo_row;
    char expected_piece;
    int found_count = 0;
    int src_row = -1;
    int src_col = -1;
    char placed_piece;
    TraceMove tm;
    char detail[192];

    if (out_move_id != NULL) {
        *out_move_id = -1;
    }

    memset(&tm, 0, sizeof(tm));
    tm.move_id = -1;
    tm.turn = turn;
    tm.side = side;
    snprintf(tm.notation, sizeof(tm.notation), "%s", move_text);
    tm.is_castle = 0;
    tm.disamb_file = -1;
    tm.disamb_rank = -1;
    tm.board_before = *board;
    tm.board_after = *board;
    tm.token_id = token_id;
    tm.line = line;
    tm.col = col;
    tm.offset = offset;
    tm.length = length;

    if (!parse_san_move(move_text, &mv, err_buf, err_size)) {
        add_check(&tm, "SAN_PARSE", 0, err_buf);
        snprintf(tm.error, sizeof(tm.error), "%s", err_buf);
        if (trace_is_enabled()) {
            int id = trace_record_move(&tm);
            if (out_move_id != NULL) *out_move_id = id;
        }
        return 0;
    }

    tm.piece = mv.piece;
    tm.disamb_file = mv.disamb_file;
    tm.disamb_rank = mv.disamb_rank;
    tm.is_capture = mv.is_capture;
    tm.promotion = mv.promo;
    snprintf(tm.to_sq, sizeof(tm.to_sq), "%s", mv.dst_sq);

    snprintf(detail, sizeof(detail), "piece=%s, dst=%s, capture=%s%s%c",
             piece_name(mv.piece), mv.dst_sq,
             mv.is_capture ? "yes" : "no",
             mv.promo ? ", promo=" : "",
             mv.promo ? mv.promo : '\0');
    add_check(&tm, "SAN_PARSE", 1, detail);

    /* Validate target occupancy vs capture marker */
    target_sq = board->grid[mv.dst_row][mv.dst_col];
    if (is_side_piece(target_sq, side)) {
        snprintf(err_buf, err_size,
                 "illegal move '%s': square %s is occupied by %s's own piece",
                 move_text, mv.dst_sq, side_name(side));
        add_check(&tm, "TARGET_OCCUPANCY", 0, err_buf);
        snprintf(tm.error, sizeof(tm.error), "%s", err_buf);
        if (trace_is_enabled()) {
            int id = trace_record_move(&tm);
            if (out_move_id != NULL) *out_move_id = id;
        }
        return 0;
    }
    if (mv.is_capture && target_sq == '.') {
        snprintf(err_buf, err_size,
                 "illegal move '%s': no opposing piece to capture on %s",
                 move_text, mv.dst_sq);
        add_check(&tm, "TARGET_OCCUPANCY", 0, err_buf);
        snprintf(tm.error, sizeof(tm.error), "%s", err_buf);
        if (trace_is_enabled()) {
            int id = trace_record_move(&tm);
            if (out_move_id != NULL) *out_move_id = id;
        }
        return 0;
    }
    if (!mv.is_capture && target_sq != '.') {
        snprintf(err_buf, err_size,
                 "illegal move '%s': square %s is occupied by an opposing piece (missing 'x')",
                 move_text, mv.dst_sq);
        add_check(&tm, "TARGET_OCCUPANCY", 0, err_buf);
        snprintf(tm.error, sizeof(tm.error), "%s", err_buf);
        if (trace_is_enabled()) {
            int id = trace_record_move(&tm);
            if (out_move_id != NULL) *out_move_id = id;
        }
        return 0;
    }
    if (mv.is_capture) {
        tm.captured_piece = target_sq;
        snprintf(detail, sizeof(detail), "opposing piece '%c' present on %s", target_sq, mv.dst_sq);
    } else {
        snprintf(detail, sizeof(detail), "destination square %s is empty", mv.dst_sq);
    }
    add_check(&tm, "TARGET_OCCUPANCY", 1, detail);

    /* Validate promotion rules */
    promo_row = (side == SIDE_WHITE) ? 0 : 7;
    if (mv.promo != '\0') {
        if (mv.piece != 'P') {
            snprintf(err_buf, err_size,
                     "illegal move '%s': only pawns can promote", move_text);
            add_check(&tm, "PROMOTION_RULE", 0, err_buf);
            snprintf(tm.error, sizeof(tm.error), "%s", err_buf);
            if (trace_is_enabled()) {
                int id = trace_record_move(&tm);
                if (out_move_id != NULL) *out_move_id = id;
            }
            return 0;
        }
        if (mv.dst_row != promo_row) {
            snprintf(err_buf, err_size,
                     "illegal move '%s': pawn can only promote on the last rank",
                     move_text);
            add_check(&tm, "PROMOTION_RULE", 0, err_buf);
            snprintf(tm.error, sizeof(tm.error), "%s", err_buf);
            if (trace_is_enabled()) {
                int id = trace_record_move(&tm);
                if (out_move_id != NULL) *out_move_id = id;
            }
            return 0;
        }
        snprintf(detail, sizeof(detail), "pawn reaches last rank %s and promotes to %c", mv.dst_sq, mv.promo);
        add_check(&tm, "PROMOTION_RULE", 1, detail);
    } else if (mv.piece == 'P' && mv.dst_row == promo_row) {
        snprintf(err_buf, err_size,
                 "illegal move '%s': pawn reaching %s must specify promotion",
                 move_text, mv.dst_sq);
        add_check(&tm, "PROMOTION_RULE", 0, err_buf);
        snprintf(tm.error, sizeof(tm.error), "%s", err_buf);
        if (trace_is_enabled()) {
            int id = trace_record_move(&tm);
            if (out_move_id != NULL) *out_move_id = id;
        }
        return 0;
    }

    /* Find all matching pieces that can reach the target square */
    expected_piece = encode_piece(mv.piece, side);
    for (int r = 0; r < BOARD_SIZE; r++) {
        if (mv.disamb_rank != -1 && r != mv.disamb_rank) {
            continue;
        }
        for (int c = 0; c < BOARD_SIZE; c++) {
            if (mv.disamb_file != -1 && c != mv.disamb_file) {
                continue;
            }
            if (board->grid[r][c] != expected_piece) {
                continue;
            }
            if (can_piece_reach(board, mv.piece, side, r, c,
                                mv.dst_row, mv.dst_col, mv.is_capture)) {
                if (tm.candidate_count < TRACE_MAX_CANDIDATES) {
                    coord_to_square(r, c, tm.candidates[tm.candidate_count++]);
                }
                found_count++;
                src_row = r;
                src_col = c;
            }
        }
    }

    if (found_count == 0) {
        snprintf(err_buf, err_size,
                 "illegal move '%s': no %s %s can move to %s",
                 move_text, side_name(side), piece_name(mv.piece), mv.dst_sq);
        add_check(&tm, "PIECE_RESOLUTION", 0, err_buf);
        snprintf(tm.error, sizeof(tm.error), "%s", err_buf);
        if (trace_is_enabled()) {
            int id = trace_record_move(&tm);
            if (out_move_id != NULL) *out_move_id = id;
        }
        return 0;
    }
    if (found_count > 1) {
        snprintf(err_buf, err_size,
                 "ambiguous move '%s': %d %s %ss can reach %s",
                 move_text, found_count, side_name(side),
                 piece_name(mv.piece), mv.dst_sq);
        add_check(&tm, "PIECE_RESOLUTION", 0, err_buf);
        snprintf(tm.error, sizeof(tm.error), "%s", err_buf);
        if (trace_is_enabled()) {
            int id = trace_record_move(&tm);
            if (out_move_id != NULL) *out_move_id = id;
        }
        return 0;
    }

    coord_to_square(src_row, src_col, tm.from_sq);
    snprintf(detail, sizeof(detail), "unique %s %s resolved at %s -> %s (path clear)",
             side_name(side), piece_name(mv.piece), tm.from_sq, mv.dst_sq);
    add_check(&tm, "PIECE_RESOLUTION", 1, detail);

    /* Apply move */
    placed_piece = (mv.promo != '\0') ? encode_piece(mv.promo, side)
                                      : expected_piece;
    board->grid[mv.dst_row][mv.dst_col] = placed_piece;
    board->grid[src_row][src_col] = '.';

    /* Update castling rights when king or corner rooks move/are captured */
    if (mv.piece == 'K') {
        if (side == SIDE_WHITE) {
            board->white_king_moved = 1;
        } else {
            board->black_king_moved = 1;
        }
    }
    mark_corner_if_touched(board, src_row, src_col);
    mark_corner_if_touched(board, mv.dst_row, mv.dst_col);

    tm.board_after = *board;
    tm.accepted = 1;
    if (trace_is_enabled()) {
        int id = trace_record_move(&tm);
        if (out_move_id != NULL) *out_move_id = id;
    }

    return 1;
}

int board_apply_move(Board *board, Side side, const char *move_text,
                     char *err_buf, size_t err_size) {
    return board_apply_move_traced(board, side, 0, move_text,
                                   -1, 0, 0, 0, 0, NULL, err_buf, err_size);
}

int board_apply_castle_traced(Board *board, Side side, int turn,
                              const char *castle_text,
                              int token_id, int line, int col,
                              int offset, int length,
                              int *out_move_id,
                              char *err_buf, size_t err_size) {
    int kingside;
    int row = (side == SIDE_WHITE) ? 7 : 0;
    char king = encode_piece('K', side);
    char rook = encode_piece('R', side);
    int king_moved = (side == SIDE_WHITE) ? board->white_king_moved
                                          : board->black_king_moved;
    int rook_moved;
    int rook_col;
    TraceMove tm;
    char detail[192];

    if (out_move_id != NULL) {
        *out_move_id = -1;
    }

    memset(&tm, 0, sizeof(tm));
    tm.move_id = -1;
    tm.turn = turn;
    tm.side = side;
    snprintf(tm.notation, sizeof(tm.notation), "%s", castle_text);
    tm.is_castle = 1;
    tm.piece = 'K';
    tm.disamb_file = -1;
    tm.disamb_rank = -1;
    tm.board_before = *board;
    tm.board_after = *board;
    tm.token_id = token_id;
    tm.line = line;
    tm.col = col;
    tm.offset = offset;
    tm.length = length;

    if (strcmp(castle_text, "O-O") == 0) {
        kingside = 1;
    } else if (strcmp(castle_text, "O-O-O") == 0) {
        kingside = 0;
    } else {
        snprintf(err_buf, err_size, "invalid castling notation '%s'",
                 castle_text);
        add_check(&tm, "CASTLE_NOTATION", 0, err_buf);
        snprintf(tm.error, sizeof(tm.error), "%s", err_buf);
        if (trace_is_enabled()) {
            int id = trace_record_move(&tm);
            if (out_move_id != NULL) *out_move_id = id;
        }
        return 0;
    }

    coord_to_square(row, 4, tm.from_sq);
    coord_to_square(row, kingside ? 6 : 2, tm.to_sq);
    coord_to_square(row, kingside ? 7 : 0, tm.rook_from);
    coord_to_square(row, kingside ? 5 : 3, tm.rook_to);
    snprintf(detail, sizeof(detail), "%s %s castling (%s->%s, rook %s->%s)",
             side_name(side), kingside ? "kingside" : "queenside",
             tm.from_sq, tm.to_sq, tm.rook_from, tm.rook_to);
    add_check(&tm, "CASTLE_NOTATION", 1, detail);

    if (king_moved || board->grid[row][4] != king) {
        snprintf(err_buf, err_size,
                 "illegal castle '%s': %s king has already moved",
                 castle_text, side_name(side));
        add_check(&tm, "KING_RIGHTS", 0, err_buf);
        snprintf(tm.error, sizeof(tm.error), "%s", err_buf);
        if (trace_is_enabled()) {
            int id = trace_record_move(&tm);
            if (out_move_id != NULL) *out_move_id = id;
        }
        return 0;
    }
    snprintf(detail, sizeof(detail), "%s king on %s has not moved", side_name(side), tm.from_sq);
    add_check(&tm, "KING_RIGHTS", 1, detail);

    if (kingside) {
        rook_col = 7;
        rook_moved = (side == SIDE_WHITE) ? board->white_rook_h_moved
                                          : board->black_rook_h_moved;
    } else {
        rook_col = 0;
        rook_moved = (side == SIDE_WHITE) ? board->white_rook_a_moved
                                          : board->black_rook_a_moved;
    }

    if (rook_moved || board->grid[row][rook_col] != rook) {
        snprintf(err_buf, err_size,
                 "illegal castle '%s': %s %s rook is unavailable or has moved",
                 castle_text, side_name(side),
                 kingside ? "kingside" : "queenside");
        add_check(&tm, "ROOK_RIGHTS", 0, err_buf);
        snprintf(tm.error, sizeof(tm.error), "%s", err_buf);
        if (trace_is_enabled()) {
            int id = trace_record_move(&tm);
            if (out_move_id != NULL) *out_move_id = id;
        }
        return 0;
    }
    snprintf(detail, sizeof(detail), "%s %s rook on %s has not moved",
             side_name(side), kingside ? "kingside" : "queenside", tm.rook_from);
    add_check(&tm, "ROOK_RIGHTS", 1, detail);

    if (kingside) {
        if (board->grid[row][5] != '.' || board->grid[row][6] != '.') {
            snprintf(err_buf, err_size,
                     "illegal castle '%s': squares between king and rook are not empty",
                     castle_text);
            add_check(&tm, "PATH_CLEAR", 0, err_buf);
            snprintf(tm.error, sizeof(tm.error), "%s", err_buf);
            if (trace_is_enabled()) {
                int id = trace_record_move(&tm);
                if (out_move_id != NULL) *out_move_id = id;
            }
            return 0;
        }
        add_check(&tm, "PATH_CLEAR", 1, "squares between king and kingside rook are empty");
        board->grid[row][4] = '.';
        board->grid[row][7] = '.';
        board->grid[row][6] = king;
        board->grid[row][5] = rook;
    } else {
        if (board->grid[row][1] != '.' || board->grid[row][2] != '.' ||
            board->grid[row][3] != '.') {
            snprintf(err_buf, err_size,
                     "illegal castle '%s': squares between king and rook are not empty",
                     castle_text);
            add_check(&tm, "PATH_CLEAR", 0, err_buf);
            snprintf(tm.error, sizeof(tm.error), "%s", err_buf);
            if (trace_is_enabled()) {
                int id = trace_record_move(&tm);
                if (out_move_id != NULL) *out_move_id = id;
            }
            return 0;
        }
        add_check(&tm, "PATH_CLEAR", 1, "squares between king and queenside rook are empty");
        board->grid[row][4] = '.';
        board->grid[row][0] = '.';
        board->grid[row][2] = king;
        board->grid[row][3] = rook;
    }

    if (side == SIDE_WHITE) {
        board->white_king_moved = 1;
        if (kingside) {
            board->white_rook_h_moved = 1;
        } else {
            board->white_rook_a_moved = 1;
        }
    } else {
        board->black_king_moved = 1;
        if (kingside) {
            board->black_rook_h_moved = 1;
        } else {
            board->black_rook_a_moved = 1;
        }
    }

    tm.board_after = *board;
    tm.accepted = 1;
    if (trace_is_enabled()) {
        int id = trace_record_move(&tm);
        if (out_move_id != NULL) *out_move_id = id;
    }

    return 1;
}

int board_apply_castle(Board *board, Side side, const char *castle_text,
                       char *err_buf, size_t err_size) {
    return board_apply_castle_traced(board, side, 0, castle_text,
                                     -1, 0, 0, 0, 0, NULL, err_buf, err_size);
}
