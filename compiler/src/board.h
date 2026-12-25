#ifndef BOARD_H
#define BOARD_H

#include <stddef.h>

#define BOARD_SIZE 8

typedef enum {
    SIDE_WHITE = 0,
    SIDE_BLACK = 1
} Side;

typedef struct {
    char grid[BOARD_SIZE][BOARD_SIZE];
    int white_king_moved;
    int white_rook_a_moved;
    int white_rook_h_moved;
    int black_king_moved;
    int black_rook_a_moved;
    int black_rook_h_moved;
} Board;

void board_init(Board *board);
void board_print(const Board *board);
int board_apply_move(Board *board, Side side, const char *move_text,
                     char *err_buf, size_t err_size);
int board_apply_castle(Board *board, Side side, const char *castle_text,
                       char *err_buf, size_t err_size);

struct TraceMove_fwd;

int board_apply_move_traced(Board *board, Side side, int turn,
                            const char *move_text,
                            int token_id, int line, int col,
                            int offset, int length,
                            int *out_move_id,
                            char *err_buf, size_t err_size);
int board_apply_castle_traced(Board *board, Side side, int turn,
                              const char *castle_text,
                              int token_id, int line, int col,
                              int offset, int length,
                              int *out_move_id,
                              char *err_buf, size_t err_size);

#endif /* BOARD_H */
