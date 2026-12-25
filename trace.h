#ifndef TRACE_H
#define TRACE_H

#include "board.h"

#define TRACE_MAX_CHECKS 8
#define TRACE_MAX_CANDIDATES 16

typedef struct {
    char name[32];
    int passed;
    char detail[192];
} TraceSemCheck;

typedef struct {
    int move_id;
    int turn;
    Side side;
    char notation[32];
    char suffix[8];
    int is_castle;
    char piece;
    int disamb_file;
    int disamb_rank;
    int is_capture;
    char captured_piece;
    char promotion;
    char from_sq[3];
    char to_sq[3];
    char rook_from[3];
    char rook_to[3];
    int candidate_count;
    char candidates[TRACE_MAX_CANDIDATES][3];
    int check_count;
    TraceSemCheck checks[TRACE_MAX_CHECKS];
    Board board_before;
    Board board_after;
    int accepted;
    char error[256];
    int token_id;
    int line;
    int col;
    int offset;
    int length;
} TraceMove;

void trace_enable(int enabled);
int trace_is_enabled(void);
void trace_reset(const Board *initial_board);
void trace_free(void);

int trace_record_token(const char *token_type,
                       const char *lexeme,
                       int has_int_val,
                       int int_val,
                       const char *rule_id,
                       const char *pattern,
                       int line,
                       int col,
                       int offset,
                       int length);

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
                            const char *lexeme);

void trace_record_turn_check(int expected_turn,
                             int found_turn,
                             int passed,
                             int token_id,
                             int line,
                             int col,
                             int offset,
                             int length);

int trace_record_move(const TraceMove *mv);
void trace_attach_move_suffix(int move_id, const char *suffix);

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
                        const Board *board_before);

void trace_emit_json(int success,
                     int exit_code,
                     int completed_turns,
                     const char *game_result,
                     const Board *final_board);

#endif /* TRACE_H */
