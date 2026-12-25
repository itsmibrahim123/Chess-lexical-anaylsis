#include "trace.h"

#include <ctype.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

typedef struct {
    int token_id;
    int seq;
    char token_type[24];
    char lexeme[64];
    int has_int_val;
    int int_val;
    char rule_id[16];
    char pattern[64];
    int line;
    int col;
    int offset;
    int length;
} TraceToken;

typedef struct {
    int node_id;
    int seq;
    char production_id[16];
    char lhs[24];
    char rhs[6][24];
    int rhs_count;
    int child_node_ids[6];
    int child_count;
    int start_token_id;
    int end_token_id;
    int line;
    int col;
    int offset;
    int length;
    char lexeme[96];
} TraceProduction;

typedef struct {
    int seq;
    char stage[16];
    char type[24];
    char status[16];
    char message[256];
    int token_id;
    int node_id;
    int move_id;
    int line;
    int col;
    int offset;
    int length;
} TraceEvent;

typedef struct {
    int has_error;
    char stage[16];
    char category[32];
    char message[256];
    int line;
    int col;
    int offset;
    int length;
    char lexeme[64];
    int token_id;
    int move_id;
    int has_board;
    Board board_before;
} TraceError;

static int g_enabled = 0;
static int g_seq = 0;
static Board g_initial_board;

static TraceToken *g_tokens = NULL;
static int g_token_count = 0;
static int g_token_cap = 0;

static TraceProduction *g_prods = NULL;
static int g_prod_count = 0;
static int g_prod_cap = 0;

static TraceMove *g_moves = NULL;
static int g_move_count = 0;
static int g_move_cap = 0;

static TraceEvent *g_events = NULL;
static int g_event_count = 0;
static int g_event_cap = 0;

static int g_semantic_checks = 0;
static int g_accepted_moves = 0;
static int g_rejected_moves = 0;
static TraceError g_error;

static void copy_str(char *dst, size_t dst_size, const char *src) {
    if (dst_size == 0) {
        return;
    }
    if (src == NULL) {
        dst[0] = '\0';
        return;
    }
    size_t len = strlen(src);
    if (len >= dst_size) {
        len = dst_size - 1;
    }
    memcpy(dst, src, len);
    dst[len] = '\0';
}

static void json_print_string(const char *s) {
    putchar('"');
    if (s != NULL) {
        for (const unsigned char *p = (const unsigned char *)s; *p; p++) {
            switch (*p) {
                case '"':  fputs("\\\"", stdout); break;
                case '\\': fputs("\\\\", stdout); break;
                case '\b': fputs("\\b", stdout);  break;
                case '\f': fputs("\\f", stdout);  break;
                case '\n': fputs("\\n", stdout);  break;
                case '\r': fputs("\\r", stdout);  break;
                case '\t': fputs("\\t", stdout);  break;
                default:
                    if (*p < 0x20) {
                        printf("\\u%04x", (unsigned int)*p);
                    } else {
                        putchar(*p);
                    }
                    break;
            }
        }
    }
    putchar('"');
}

static void json_print_board(const Board *b) {
    fputs("{\"grid\":[", stdout);
    for (int r = 0; r < BOARD_SIZE; r++) {
        char row[BOARD_SIZE + 1];
        memcpy(row, b->grid[r], BOARD_SIZE);
        row[BOARD_SIZE] = '\0';
        if (r > 0) {
            putchar(',');
        }
        json_print_string(row);
    }
    printf("],\"castling\":{\"white_king_moved\":%s,\"white_rook_a_moved\":%s,"
           "\"white_rook_h_moved\":%s,\"black_king_moved\":%s,"
           "\"black_rook_a_moved\":%s,\"black_rook_h_moved\":%s}}",
           b->white_king_moved ? "true" : "false",
           b->white_rook_a_moved ? "true" : "false",
           b->white_rook_h_moved ? "true" : "false",
           b->black_king_moved ? "true" : "false",
           b->black_rook_a_moved ? "true" : "false",
           b->black_rook_h_moved ? "true" : "false");
}

static int append_event(const char *stage,
                        const char *type,
                        const char *status,
                        const char *message,
                        int token_id,
                        int node_id,
                        int move_id,
                        int line,
                        int col,
                        int offset,
                        int length) {
    if (g_event_count >= g_event_cap) {
        int new_cap = (g_event_cap == 0) ? 128 : g_event_cap * 2;
        TraceEvent *next = (TraceEvent *)realloc(g_events, (size_t)new_cap * sizeof(TraceEvent));
        if (next == NULL) {
            return -1;
        }
        g_events = next;
        g_event_cap = new_cap;
    }

    TraceEvent *ev = &g_events[g_event_count++];
    ev->seq = g_seq++;
    copy_str(ev->stage, sizeof(ev->stage), stage);
    copy_str(ev->type, sizeof(ev->type), type);
    copy_str(ev->status, sizeof(ev->status), status);
    copy_str(ev->message, sizeof(ev->message), message);
    ev->token_id = token_id;
    ev->node_id = node_id;
    ev->move_id = move_id;
    ev->line = line;
    ev->col = col;
    ev->offset = offset;
    ev->length = length;
    return ev->seq;
}

void trace_enable(int enabled) {
    g_enabled = enabled ? 1 : 0;
}

int trace_is_enabled(void) {
    return g_enabled;
}

void trace_reset(const Board *initial_board) {
    g_seq = 0;
    g_token_count = 0;
    g_prod_count = 0;
    g_move_count = 0;
    g_event_count = 0;
    g_semantic_checks = 0;
    g_accepted_moves = 0;
    g_rejected_moves = 0;
    memset(&g_error, 0, sizeof(g_error));
    g_error.token_id = -1;
    g_error.move_id = -1;
    if (initial_board != NULL) {
        g_initial_board = *initial_board;
    }
}

void trace_free(void) {
    free(g_tokens);
    free(g_prods);
    free(g_moves);
    free(g_events);
    g_tokens = NULL;
    g_prods = NULL;
    g_moves = NULL;
    g_events = NULL;
    g_token_count = g_token_cap = 0;
    g_prod_count = g_prod_cap = 0;
    g_move_count = g_move_cap = 0;
    g_event_count = g_event_cap = 0;
}

int trace_record_token(const char *token_type,
                       const char *lexeme,
                       int has_int_val,
                       int int_val,
                       const char *rule_id,
                       const char *pattern,
                       int line,
                       int col,
                       int offset,
                       int length) {
    if (!g_enabled) {
        return -1;
    }
    if (g_token_count >= g_token_cap) {
        int new_cap = (g_token_cap == 0) ? 64 : g_token_cap * 2;
        TraceToken *next = (TraceToken *)realloc(g_tokens, (size_t)new_cap * sizeof(TraceToken));
        if (next == NULL) {
            return -1;
        }
        g_tokens = next;
        g_token_cap = new_cap;
    }

    int token_id = g_token_count++;
    TraceToken *t = &g_tokens[token_id];
    t->token_id = token_id;
    copy_str(t->token_type, sizeof(t->token_type), token_type);
    copy_str(t->lexeme, sizeof(t->lexeme), lexeme);
    t->has_int_val = has_int_val;
    t->int_val = int_val;
    copy_str(t->rule_id, sizeof(t->rule_id), rule_id);
    copy_str(t->pattern, sizeof(t->pattern), pattern);
    t->line = line;
    t->col = col;
    t->offset = offset;
    t->length = length;

    char msg[256];
    int is_err = (strcmp(token_type, "LEX_ERROR") == 0);
    if (is_err) {
        snprintf(msg, sizeof(msg), "LEX_ERROR: unexpected character '%s' at %d:%d", lexeme, line, col);
    } else {
        snprintf(msg, sizeof(msg), "TOKEN %s: '%s' (%s)", token_type, lexeme, rule_id);
    }
    t->seq = append_event("LEX", is_err ? "LEX_ERROR" : "TOKEN",
                          is_err ? "ERROR" : "OK", msg,
                          token_id, -1, -1, line, col, offset, length);
    return token_id;
}

int trace_record_production(const char *production_id,
                            const char *lhs,
                            const char *const *rhs,
                            int rhs_count,
                            const int *child_node_ids,
                            int child_count,
                            int start_token_id,
                            int end_token_id,
                            int line,
                            int col,
                            int offset,
                            int length,
                            const char *lexeme) {
    if (!g_enabled) {
        return -1;
    }
    if (g_prod_count >= g_prod_cap) {
        int new_cap = (g_prod_cap == 0) ? 64 : g_prod_cap * 2;
        TraceProduction *next = (TraceProduction *)realloc(g_prods, (size_t)new_cap * sizeof(TraceProduction));
        if (next == NULL) {
            return -1;
        }
        g_prods = next;
        g_prod_cap = new_cap;
    }

    int node_id = g_prod_count++;
    TraceProduction *p = &g_prods[node_id];
    p->node_id = node_id;
    copy_str(p->production_id, sizeof(p->production_id), production_id);
    copy_str(p->lhs, sizeof(p->lhs), lhs);
    p->rhs_count = (rhs_count > 6) ? 6 : rhs_count;
    for (int i = 0; i < p->rhs_count; i++) {
        copy_str(p->rhs[i], sizeof(p->rhs[i]), rhs[i]);
    }
    p->child_count = (child_count > 6) ? 6 : child_count;
    for (int i = 0; i < p->child_count; i++) {
        p->child_node_ids[i] = child_node_ids[i];
    }
    p->start_token_id = start_token_id;
    p->end_token_id = end_token_id;
    p->line = line;
    p->col = col;
    p->offset = offset;
    p->length = length;
    copy_str(p->lexeme, sizeof(p->lexeme), lexeme);

    char rhs_buf[128];
    rhs_buf[0] = '\0';
    if (p->rhs_count == 0) {
        copy_str(rhs_buf, sizeof(rhs_buf), "epsilon");
    } else {
        size_t pos = 0;
        for (int i = 0; i < p->rhs_count; i++) {
            int n = snprintf(rhs_buf + pos, sizeof(rhs_buf) - pos, "%s%s",
                             (i > 0) ? " " : "", p->rhs[i]);
            if (n > 0 && pos + (size_t)n < sizeof(rhs_buf)) {
                pos += (size_t)n;
            }
        }
    }

    char msg[256];
    if (lexeme != NULL && lexeme[0] != '\0') {
        snprintf(msg, sizeof(msg), "REDUCE %s: %s -> %s ['%s']",
                 production_id, lhs, rhs_buf, lexeme);
    } else {
        snprintf(msg, sizeof(msg), "REDUCE %s: %s -> %s",
                 production_id, lhs, rhs_buf);
    }
    p->seq = append_event("YACC", "REDUCE", "OK", msg,
                          start_token_id, node_id, -1, line, col, offset, length);
    return node_id;
}

void trace_record_turn_check(int expected_turn,
                             int found_turn,
                             int passed,
                             int token_id,
                             int line,
                             int col,
                             int offset,
                             int length) {
    if (!g_enabled) {
        return;
    }
    g_semantic_checks++;
    char msg[256];
    if (passed) {
        snprintf(msg, sizeof(msg), "TURN_CHECK PASSED: expected %d, found %d",
                 expected_turn, found_turn);
    } else {
        snprintf(msg, sizeof(msg), "TURN_CHECK FAILED: expected move number %d, found %d",
                 expected_turn, found_turn);
    }
    append_event("SEM", "TURN_CHECK", passed ? "OK" : "ERROR", msg,
                 token_id, -1, -1, line, col, offset, length);
}

int trace_record_move(const TraceMove *mv) {
    if (!g_enabled) {
        return -1;
    }
    if (g_move_count >= g_move_cap) {
        int new_cap = (g_move_cap == 0) ? 64 : g_move_cap * 2;
        TraceMove *next = (TraceMove *)realloc(g_moves, (size_t)new_cap * sizeof(TraceMove));
        if (next == NULL) {
            return -1;
        }
        g_moves = next;
        g_move_cap = new_cap;
    }

    int move_id = g_move_count++;
    g_moves[move_id] = *mv;
    g_moves[move_id].move_id = move_id;

    g_semantic_checks += mv->check_count;
    if (mv->accepted) {
        g_accepted_moves++;
    } else {
        g_rejected_moves++;
    }

    char msg[256];
    const char *side_str = (mv->side == SIDE_WHITE) ? "White" : "Black";
    if (mv->accepted) {
        if (mv->is_castle) {
            snprintf(msg, sizeof(msg), "CASTLE ACCEPTED: %s %s (K:%s->%s, R:%s->%s)",
                     side_str, mv->notation, mv->from_sq, mv->to_sq,
                     mv->rook_from, mv->rook_to);
        } else if (mv->promotion != '\0') {
            snprintf(msg, sizeof(msg), "MOVE ACCEPTED: %s %s (%s->%s, promote=%c)",
                     side_str, mv->notation, mv->from_sq, mv->to_sq, mv->promotion);
        } else {
            snprintf(msg, sizeof(msg), "MOVE ACCEPTED: %s %s (%c %s->%s%s)",
                     side_str, mv->notation, mv->piece, mv->from_sq, mv->to_sq,
                     mv->is_capture ? ", capture" : "");
        }
        append_event("SEM", mv->is_castle ? "CASTLE_CHECK" : "MOVE_CHECK",
                     "OK", msg, mv->token_id, -1, move_id,
                     mv->line, mv->col, mv->offset, mv->length);

        snprintf(msg, sizeof(msg), "BOARD UPDATED: Turn %d %s %s (%s -> %s)",
                 mv->turn, side_str, mv->notation, mv->from_sq, mv->to_sq);
        append_event("BOARD", "BOARD_UPDATE", "OK", msg,
                     mv->token_id, -1, move_id,
                     mv->line, mv->col, mv->offset, mv->length);
    } else {
        snprintf(msg, sizeof(msg), "%s REJECTED: %.230s",
                 mv->is_castle ? "CASTLE" : "MOVE", mv->error);
        append_event("SEM", mv->is_castle ? "CASTLE_CHECK" : "MOVE_CHECK",
                     "ERROR", msg, mv->token_id, -1, move_id,
                     mv->line, mv->col, mv->offset, mv->length);
    }

    return move_id;
}

void trace_attach_move_suffix(int move_id, const char *suffix) {
    if (!g_enabled || move_id < 0 || move_id >= g_move_count || suffix == NULL) {
        return;
    }
    copy_str(g_moves[move_id].suffix, sizeof(g_moves[move_id].suffix), suffix);
}

void trace_record_error(const char *stage,
                        const char *category,
                        const char *message,
                        int line,
                        int col,
                        int offset,
                        int length,
                        const char *lexeme,
                        int token_id,
                        int move_id,
                        const Board *board_before) {
    if (!g_enabled || g_error.has_error) {
        return;
    }
    g_error.has_error = 1;
    copy_str(g_error.stage, sizeof(g_error.stage), stage);
    copy_str(g_error.category, sizeof(g_error.category), category);
    copy_str(g_error.message, sizeof(g_error.message), message);
    g_error.line = line;
    g_error.col = col;
    g_error.offset = offset;
    g_error.length = length;
    copy_str(g_error.lexeme, sizeof(g_error.lexeme), lexeme);
    g_error.token_id = token_id;
    g_error.move_id = move_id;
    if (board_before != NULL) {
        g_error.has_board = 1;
        g_error.board_before = *board_before;
    }

    if (strcmp(stage, "YACC") == 0) {
        append_event("YACC", "SYNTAX_ERROR", "ERROR", message,
                     token_id, -1, move_id, line, col, offset, length);
    }
}

static const char *piece_full_name(char piece) {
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

void trace_emit_json(int success,
                     int exit_code,
                     int completed_turns,
                     const char *game_result,
                     const Board *final_board) {
    const char *status_str = "VALID";
    if (!success) {
        if (g_error.has_error) {
            if (strcmp(g_error.stage, "LEX") == 0) {
                status_str = "LEXICAL_ERROR";
            } else if (strcmp(g_error.stage, "YACC") == 0) {
                status_str = "SYNTAX_ERROR";
            } else {
                status_str = "SEMANTIC_ERROR";
            }
        } else {
            status_str = "ERROR";
        }
    }

    printf("{\"success\":%s,\"exit_code\":%d,\"summary\":{",
           success ? "true" : "false", exit_code);
    fputs("\"status\":", stdout);
    json_print_string(status_str);
    fputs(",\"result\":", stdout);
    json_print_string(game_result ? game_result : "");
    printf(",\"completed_turns\":%d,\"total_tokens\":%d,\"total_reductions\":%d,"
           "\"semantic_checks\":%d,\"accepted_moves\":%d,\"rejected_moves\":%d,"
           "\"error_count\":%d},",
           completed_turns, g_token_count, g_prod_count,
           g_semantic_checks, g_accepted_moves, g_rejected_moves,
           g_error.has_error ? 1 : 0);

    fputs("\"initial_board\":", stdout);
    json_print_board(&g_initial_board);
    fputs(",\"final_board\":", stdout);
    json_print_board(final_board ? final_board : &g_initial_board);

    /* tokens */
    fputs(",\"tokens\":[", stdout);
    for (int i = 0; i < g_token_count; i++) {
        const TraceToken *t = &g_tokens[i];
        if (i > 0) {
            putchar(',');
        }
        printf("{\"token_id\":%d,\"seq\":%d,\"token_type\":", t->token_id, t->seq);
        json_print_string(t->token_type);
        fputs(",\"lexeme\":", stdout);
        json_print_string(t->lexeme);
        fputs(",\"value\":", stdout);
        if (t->has_int_val) {
            printf("%d", t->int_val);
        } else {
            json_print_string(t->lexeme);
        }
        fputs(",\"rule_id\":", stdout);
        json_print_string(t->rule_id);
        fputs(",\"pattern\":", stdout);
        json_print_string(t->pattern);
        printf(",\"line\":%d,\"col\":%d,\"offset\":%d,\"length\":%d}",
               t->line, t->col, t->offset, t->length);
    }

    /* productions */
    fputs("],\"productions\":[", stdout);
    for (int i = 0; i < g_prod_count; i++) {
        const TraceProduction *p = &g_prods[i];
        if (i > 0) {
            putchar(',');
        }
        printf("{\"node_id\":%d,\"seq\":%d,\"production_id\":", p->node_id, p->seq);
        json_print_string(p->production_id);
        fputs(",\"lhs\":", stdout);
        json_print_string(p->lhs);
        fputs(",\"rhs\":[", stdout);
        for (int j = 0; j < p->rhs_count; j++) {
            if (j > 0) {
                putchar(',');
            }
            json_print_string(p->rhs[j]);
        }
        fputs("],\"child_node_ids\":[", stdout);
        for (int j = 0; j < p->child_count; j++) {
            if (j > 0) {
                putchar(',');
            }
            printf("%d", p->child_node_ids[j]);
        }
        printf("],\"start_token_id\":%d,\"end_token_id\":%d,\"line\":%d,\"col\":%d,"
               "\"offset\":%d,\"length\":%d,\"lexeme\":",
               p->start_token_id, p->end_token_id, p->line, p->col,
               p->offset, p->length);
        json_print_string(p->lexeme);
        putchar('}');
    }

    /* moves */
    fputs("],\"moves\":[", stdout);
    for (int i = 0; i < g_move_count; i++) {
        const TraceMove *m = &g_moves[i];
        if (i > 0) {
            putchar(',');
        }
        char piece_str[2] = { m->piece ? m->piece : ' ', '\0' };
        printf("{\"move_id\":%d,\"turn\":%d,\"side\":",
               m->move_id, m->turn);
        json_print_string(m->side == SIDE_WHITE ? "White" : "Black");
        fputs(",\"notation\":", stdout);
        json_print_string(m->notation);
        fputs(",\"suffix\":", stdout);
        json_print_string(m->suffix);
        printf(",\"is_castle\":%s,\"piece\":", m->is_castle ? "true" : "false");
        json_print_string(piece_str);
        fputs(",\"piece_name\":", stdout);
        json_print_string(piece_full_name(m->piece));
        fputs(",\"disamb_file\":", stdout);
        if (m->disamb_file >= 0) {
            char f[2] = { (char)('a' + m->disamb_file), '\0' };
            json_print_string(f);
        } else {
            fputs("null", stdout);
        }
        fputs(",\"disamb_rank\":", stdout);
        if (m->disamb_rank >= 0) {
            char rk[2] = { (char)('0' + (BOARD_SIZE - m->disamb_rank)), '\0' };
            json_print_string(rk);
        } else {
            fputs("null", stdout);
        }
        printf(",\"is_capture\":%s,\"captured_piece\":", m->is_capture ? "true" : "false");
        if (m->captured_piece != '\0' && m->captured_piece != '.') {
            char cp[2] = { m->captured_piece, '\0' };
            json_print_string(cp);
        } else {
            fputs("null", stdout);
        }
        fputs(",\"promotion\":", stdout);
        if (m->promotion != '\0') {
            char pr[2] = { m->promotion, '\0' };
            json_print_string(pr);
        } else {
            fputs("null", stdout);
        }
        fputs(",\"from_square\":", stdout);
        if (m->from_sq[0] != '\0') {
            json_print_string(m->from_sq);
        } else {
            fputs("null", stdout);
        }
        fputs(",\"to_square\":", stdout);
        if (m->to_sq[0] != '\0') {
            json_print_string(m->to_sq);
        } else {
            fputs("null", stdout);
        }
        fputs(",\"rook_from\":", stdout);
        if (m->rook_from[0] != '\0') {
            json_print_string(m->rook_from);
        } else {
            fputs("null", stdout);
        }
        fputs(",\"rook_to\":", stdout);
        if (m->rook_to[0] != '\0') {
            json_print_string(m->rook_to);
        } else {
            fputs("null", stdout);
        }
        fputs(",\"candidates\":[", stdout);
        for (int j = 0; j < m->candidate_count; j++) {
            if (j > 0) {
                putchar(',');
            }
            json_print_string(m->candidates[j]);
        }
        fputs("],\"checks\":[", stdout);
        for (int j = 0; j < m->check_count; j++) {
            if (j > 0) {
                putchar(',');
            }
            fputs("{\"name\":", stdout);
            json_print_string(m->checks[j].name);
            fputs(",\"status\":", stdout);
            json_print_string(m->checks[j].passed ? "PASS" : "FAIL");
            fputs(",\"detail\":", stdout);
            json_print_string(m->checks[j].detail);
            putchar('}');
        }
        fputs("],\"board_before\":", stdout);
        json_print_board(&m->board_before);
        fputs(",\"board_after\":", stdout);
        json_print_board(&m->board_after);
        printf(",\"accepted\":%s,\"error\":", m->accepted ? "true" : "false");
        if (m->error[0] != '\0') {
            json_print_string(m->error);
        } else {
            fputs("null", stdout);
        }
        printf(",\"token_id\":%d,\"line\":%d,\"col\":%d,\"offset\":%d,\"length\":%d}",
               m->token_id, m->line, m->col, m->offset, m->length);
    }

    /* events */
    fputs("],\"events\":[", stdout);
    for (int i = 0; i < g_event_count; i++) {
        const TraceEvent *e = &g_events[i];
        if (i > 0) {
            putchar(',');
        }
        printf("{\"seq\":%d,\"stage\":", e->seq);
        json_print_string(e->stage);
        fputs(",\"type\":", stdout);
        json_print_string(e->type);
        fputs(",\"status\":", stdout);
        json_print_string(e->status);
        fputs(",\"message\":", stdout);
        json_print_string(e->message);
        printf(",\"token_id\":%d,\"node_id\":%d,\"move_id\":%d,"
               "\"line\":%d,\"col\":%d,\"offset\":%d,\"length\":%d}",
               e->token_id, e->node_id, e->move_id,
               e->line, e->col, e->offset, e->length);
    }

    /* error */
    fputs("],\"error\":", stdout);
    if (g_error.has_error) {
        fputs("{\"stage\":", stdout);
        json_print_string(g_error.stage);
        fputs(",\"category\":", stdout);
        json_print_string(g_error.category);
        fputs(",\"message\":", stdout);
        json_print_string(g_error.message);
        printf(",\"line\":%d,\"col\":%d,\"offset\":%d,\"length\":%d,\"lexeme\":",
               g_error.line, g_error.col, g_error.offset, g_error.length);
        json_print_string(g_error.lexeme);
        printf(",\"token_id\":%d,\"move_id\":%d,\"board_before\":",
               g_error.token_id, g_error.move_id);
        if (g_error.has_board) {
            json_print_board(&g_error.board_before);
        } else {
            fputs("null", stdout);
        }
        putchar('}');
    } else {
        fputs("null", stdout);
    }

    /* capabilities (honest reflection of what the compiler does and does not validate) */
    fputs(",\"capabilities\":{"
          "\"supported\":["
          "\"SAN pawn and piece movement geometry\","
          "\"Sliding path obstruction checks (bishop, rook, queen, 2-square pawn)\","
          "\"Captures (x) and target square occupancy validation\","
          "\"File and rank disambiguation (e.g. Nbd7, R3h3, R1h2)\","
          "\"Kingside and queenside castling (O-O, O-O-O) with king/rook movement tracking\","
          "\"Pawn promotion (=Q, =R, =B, =N) and mandatory last-rank promotion\","
          "\"Check/mate markers (+, #) and game results (1-0, 0-1, 1/2-1/2, *)\","
          "\"Sequential turn-number enforcement\""
          "],"
          "\"unsupported\":["
          "\"Check detection and pin/self-check legality (+ and # are parsed syntactically only)\","
          "\"Castling out of, through, or into check\","
          "\"En passant captures\","
          "\"Draw rules (stalemate, 50-move rule, threefold repetition)\","
          "\"PGN tag pairs ([Event ...]), comments ({...}), and variations ((...))\""
          "]}}\n", stdout);
    fflush(stdout);
}
