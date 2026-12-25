%{
#include <stdarg.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#include "board.h"
#include "trace.h"

extern int yylex(void);
extern int yylineno;
extern char *yytext;
extern void lexer_reset_pos(void);
extern int lex_last_token_id;
extern int lex_last_line;
extern int lex_last_col;
extern int lex_last_offset;
extern int lex_last_length;

void yyerror(const char *s);
void report_error(int line, const char *fmt, ...);

static Board game_board;
static Side current_side = SIDE_WHITE;
static int expected_turn = 1;
static int completed_turns = 0;
static int had_error = 0;
static char game_result[32];

void validator_init(void) {
    board_init(&game_board);
    lexer_reset_pos();
    trace_reset(&game_board);
    current_side = SIDE_WHITE;
    expected_turn = 1;
    completed_turns = 0;
    had_error = 0;
    game_result[0] = '\0';
}

int validator_had_error(void) {
    return had_error;
}

int validator_completed_turns(void) {
    return completed_turns;
}

const char *validator_result(void) {
    return game_result;
}

const Board *validator_board(void) {
    return &game_board;
}

void report_error(int line, const char *fmt, ...) {
    va_list args;

    if (had_error) {
        return;
    }
    had_error = 1;

    if (trace_is_enabled()) {
        return;
    }

    fflush(stdout);
    fprintf(stderr, "Line %d: ", line);
    va_start(args, fmt);
    vfprintf(stderr, fmt, args);
    va_end(args);
    fprintf(stderr, "\n");
}

static void print_turn(int turn_num, const char *white_move,
                       const char *black_move) {
    if (trace_is_enabled()) {
        return;
    }
    if (black_move != NULL) {
        printf("Turn %d: %s %s\n", turn_num, white_move, black_move);
    } else {
        printf("Turn %d: %s\n", turn_num, white_move);
    }
    board_print(&game_board);
    fflush(stdout);
}

static void combine_span(int a_start, int a_end, int a_line, int a_col, int a_off, int a_len,
                         int b_start, int b_end, int b_line, int b_col, int b_off, int b_len,
                         int *out_start, int *out_end, int *out_line, int *out_col, int *out_off, int *out_len) {
    if (a_start < 0 && b_start < 0) {
        *out_start = -1; *out_end = -1;
        *out_line = 0; *out_col = 0; *out_off = 0; *out_len = 0;
    } else if (a_start < 0) {
        *out_start = b_start; *out_end = b_end;
        *out_line = b_line; *out_col = b_col; *out_off = b_off; *out_len = b_len;
    } else if (b_start < 0) {
        *out_start = a_start; *out_end = a_end;
        *out_line = a_line; *out_col = a_col; *out_off = a_off; *out_len = a_len;
    } else {
        *out_start = a_start;
        *out_end = b_end;
        *out_line = a_line;
        *out_col = a_col;
        *out_off = a_off;
        *out_len = (b_off + b_len) - a_off;
    }
}
%}

%union {
    struct {
        int val;
        int line;
        int col;
        int offset;
        int length;
        int token_id;
        int node_id;
    } num;
    struct {
        char text[64];
        int line;
        int col;
        int offset;
        int length;
        int token_id;
        int end_token_id;
        int node_id;
    } tok;
}

%token <num> MOVE_NUM
%token <tok> SAN_MOVE CASTLE CHECK MATE RESULT
%token LEX_ERROR

%type <tok> game turns move_num move suffix result_opt

%start game

%%

game
    : turns result_opt
      {
          const char *rhs[2] = { "turns", "result_opt" };
          int children[2] = { $1.node_id, $2.node_id };
          int s, e, ln, cl, off, len;
          combine_span($1.token_id, $1.end_token_id, $1.line, $1.col, $1.offset, $1.length,
                       $2.token_id, $2.end_token_id, $2.line, $2.col, $2.offset, $2.length,
                       &s, &e, &ln, &cl, &off, &len);
          $$.token_id = s; $$.end_token_id = e;
          $$.line = ln; $$.col = cl; $$.offset = off; $$.length = len;
          snprintf($$.text, sizeof($$.text), "game (%d turns)", completed_turns);
          $$.node_id = trace_record_production("P1", "game", rhs, 2, children, 2,
                                               s, e, ln, cl, off, len, $$.text);
      }
    | turns move_num move result_opt
      {
          print_turn(expected_turn, $3.text, NULL);
          completed_turns++;

          const char *rhs[4] = { "turns", "move_num", "move", "result_opt" };
          int children[4] = { $1.node_id, $2.node_id, $3.node_id, $4.node_id };
          int s1, e1, ln1, cl1, off1, len1;
          int s2, e2, ln2, cl2, off2, len2;
          combine_span($1.token_id, $1.end_token_id, $1.line, $1.col, $1.offset, $1.length,
                       $2.token_id, $2.end_token_id, $2.line, $2.col, $2.offset, $2.length,
                       &s1, &e1, &ln1, &cl1, &off1, &len1);
          combine_span(s1, e1, ln1, cl1, off1, len1,
                       $3.token_id, $3.end_token_id, $3.line, $3.col, $3.offset, $3.length,
                       &s2, &e2, &ln2, &cl2, &off2, &len2);
          combine_span(s2, e2, ln2, cl2, off2, len2,
                       $4.token_id, $4.end_token_id, $4.line, $4.col, $4.offset, $4.length,
                       &$$.token_id, &$$.end_token_id, &$$.line, &$$.col, &$$.offset, &$$.length);
          snprintf($$.text, sizeof($$.text), "game (%d turns)", completed_turns);
          $$.node_id = trace_record_production("P2", "game", rhs, 4, children, 4,
                                               $$.token_id, $$.end_token_id,
                                               $$.line, $$.col, $$.offset, $$.length, $$.text);
      }
    ;

turns
    : /* empty */
      {
          $$.text[0] = '\0';
          $$.token_id = -1;
          $$.end_token_id = -1;
          $$.line = 0; $$.col = 0; $$.offset = 0; $$.length = 0;
          $$.node_id = trace_record_production("P3", "turns", NULL, 0, NULL, 0,
                                               -1, -1, 0, 0, 0, 0, "");
      }
    | turns move_num move move
      {
          print_turn(expected_turn, $3.text, $4.text);
          completed_turns++;
          expected_turn++;

          const char *rhs[4] = { "turns", "move_num", "move", "move" };
          int children[4] = { $1.node_id, $2.node_id, $3.node_id, $4.node_id };
          int s1, e1, ln1, cl1, off1, len1;
          combine_span($1.token_id, $1.end_token_id, $1.line, $1.col, $1.offset, $1.length,
                       $2.token_id, $2.end_token_id, $2.line, $2.col, $2.offset, $2.length,
                       &s1, &e1, &ln1, &cl1, &off1, &len1);
          combine_span(s1, e1, ln1, cl1, off1, len1,
                       $4.token_id, $4.end_token_id, $4.line, $4.col, $4.offset, $4.length,
                       &$$.token_id, &$$.end_token_id, &$$.line, &$$.col, &$$.offset, &$$.length);
          snprintf($$.text, sizeof($$.text), "%.16s %.20s %.20s", $2.text, $3.text, $4.text);
          $$.node_id = trace_record_production("P4", "turns", rhs, 4, children, 4,
                                               $$.token_id, $$.end_token_id,
                                               $$.line, $$.col, $$.offset, $$.length, $$.text);
      }
    ;

move_num
    : MOVE_NUM
      {
          const char *rhs[1] = { "MOVE_NUM" };
          snprintf($$.text, sizeof($$.text), "%d.", $1.val);
          $$.line = $1.line;
          $$.col = $1.col;
          $$.offset = $1.offset;
          $$.length = $1.length;
          $$.token_id = $1.token_id;
          $$.end_token_id = $1.token_id;
          $$.node_id = trace_record_production("P5", "move_num", rhs, 1, NULL, 0,
                                               $1.token_id, $1.token_id,
                                               $1.line, $1.col, $1.offset, $1.length, $$.text);

          if ($1.val != expected_turn) {
              char err[128];
              snprintf(err, sizeof(err), "expected move number %d, found %d",
                       expected_turn, $1.val);
              trace_record_turn_check(expected_turn, $1.val, 0,
                                      $1.token_id, $1.line, $1.col, $1.offset, $1.length);
              trace_record_error("SEM", "TURN_NUMBER_ERROR", err,
                                 $1.line, $1.col, $1.offset, $1.length,
                                 $$.text, $1.token_id, -1, &game_board);
              report_error($1.line, "%s", err);
              YYABORT;
          }
          trace_record_turn_check(expected_turn, $1.val, 1,
                                  $1.token_id, $1.line, $1.col, $1.offset, $1.length);
          current_side = SIDE_WHITE;
      }
    ;

move
    : SAN_MOVE suffix
      {
          char err[256];
          int move_id = -1;
          Board before = game_board;
          if (!board_apply_move_traced(&game_board, current_side, expected_turn,
                                       $1.text, $1.token_id, $1.line, $1.col,
                                       $1.offset, $1.length, &move_id,
                                       err, sizeof(err))) {
              const char *cat = (strncmp(err, "ambiguous", 9) == 0) ? "AMBIGUOUS_MOVE" : "ILLEGAL_MOVE";
              trace_record_error("SEM", cat, err,
                                 $1.line, $1.col, $1.offset, $1.length,
                                 $1.text, $1.token_id, move_id, &before);
              report_error($1.line, "%s", err);
              YYABORT;
          }
          if ($2.text[0] != '\0') {
              trace_attach_move_suffix(move_id, $2.text);
          }
          snprintf($$.text, sizeof($$.text), "%.55s%.7s", $1.text, $2.text);
          combine_span($1.token_id, $1.token_id, $1.line, $1.col, $1.offset, $1.length,
                       $2.token_id, $2.end_token_id, $2.line, $2.col, $2.offset, $2.length,
                       &$$.token_id, &$$.end_token_id, &$$.line, &$$.col, &$$.offset, &$$.length);
          const char *rhs[2] = { "SAN_MOVE", "suffix" };
          int children[1] = { $2.node_id };
          $$.node_id = trace_record_production("P6", "move", rhs, 2, children, 1,
                                               $$.token_id, $$.end_token_id,
                                               $$.line, $$.col, $$.offset, $$.length, $$.text);
          current_side = (current_side == SIDE_WHITE) ? SIDE_BLACK : SIDE_WHITE;
      }
    | CASTLE suffix
      {
          char err[256];
          int move_id = -1;
          Board before = game_board;
          if (!board_apply_castle_traced(&game_board, current_side, expected_turn,
                                         $1.text, $1.token_id, $1.line, $1.col,
                                         $1.offset, $1.length, &move_id,
                                         err, sizeof(err))) {
              trace_record_error("SEM", "ILLEGAL_CASTLE", err,
                                 $1.line, $1.col, $1.offset, $1.length,
                                 $1.text, $1.token_id, move_id, &before);
              report_error($1.line, "%s", err);
              YYABORT;
          }
          if ($2.text[0] != '\0') {
              trace_attach_move_suffix(move_id, $2.text);
          }
          snprintf($$.text, sizeof($$.text), "%.55s%.7s", $1.text, $2.text);
          combine_span($1.token_id, $1.token_id, $1.line, $1.col, $1.offset, $1.length,
                       $2.token_id, $2.end_token_id, $2.line, $2.col, $2.offset, $2.length,
                       &$$.token_id, &$$.end_token_id, &$$.line, &$$.col, &$$.offset, &$$.length);
          const char *rhs[2] = { "CASTLE", "suffix" };
          int children[1] = { $2.node_id };
          $$.node_id = trace_record_production("P7", "move", rhs, 2, children, 1,
                                               $$.token_id, $$.end_token_id,
                                               $$.line, $$.col, $$.offset, $$.length, $$.text);
          current_side = (current_side == SIDE_WHITE) ? SIDE_BLACK : SIDE_WHITE;
      }
    ;

suffix
    : /* empty */
      {
          $$.text[0] = '\0';
          $$.line = 0; $$.col = 0; $$.offset = 0; $$.length = 0;
          $$.token_id = -1; $$.end_token_id = -1;
          $$.node_id = trace_record_production("P8", "suffix", NULL, 0, NULL, 0,
                                               -1, -1, 0, 0, 0, 0, "");
      }
    | CHECK
      {
          snprintf($$.text, sizeof($$.text), "%.63s", $1.text);
          $$.line = $1.line; $$.col = $1.col; $$.offset = $1.offset; $$.length = $1.length;
          $$.token_id = $1.token_id; $$.end_token_id = $1.token_id;
          const char *rhs[1] = { "CHECK" };
          $$.node_id = trace_record_production("P9", "suffix", rhs, 1, NULL, 0,
                                               $1.token_id, $1.token_id,
                                               $1.line, $1.col, $1.offset, $1.length, $$.text);
      }
    | MATE
      {
          snprintf($$.text, sizeof($$.text), "%.63s", $1.text);
          $$.line = $1.line; $$.col = $1.col; $$.offset = $1.offset; $$.length = $1.length;
          $$.token_id = $1.token_id; $$.end_token_id = $1.token_id;
          const char *rhs[1] = { "MATE" };
          $$.node_id = trace_record_production("P10", "suffix", rhs, 1, NULL, 0,
                                               $1.token_id, $1.token_id,
                                               $1.line, $1.col, $1.offset, $1.length, $$.text);
      }
    ;

result_opt
    : /* empty */
      {
          $$.text[0] = '\0';
          $$.line = 0; $$.col = 0; $$.offset = 0; $$.length = 0;
          $$.token_id = -1; $$.end_token_id = -1;
          $$.node_id = trace_record_production("P11", "result_opt", NULL, 0, NULL, 0,
                                               -1, -1, 0, 0, 0, 0, "");
      }
    | RESULT
      {
          snprintf(game_result, sizeof(game_result), "%.31s", $1.text);
          snprintf($$.text, sizeof($$.text), "%.63s", $1.text);
          $$.line = $1.line; $$.col = $1.col; $$.offset = $1.offset; $$.length = $1.length;
          $$.token_id = $1.token_id; $$.end_token_id = $1.token_id;
          const char *rhs[1] = { "RESULT" };
          $$.node_id = trace_record_production("P12", "result_opt", rhs, 1, NULL, 0,
                                               $1.token_id, $1.token_id,
                                               $1.line, $1.col, $1.offset, $1.length, $$.text);
      }
    ;

%%

void yyerror(const char *s) {
    if (had_error) {
        return;
    }
    char err[256];
    if (yytext != NULL && yytext[0] != '\0') {
        snprintf(err, sizeof(err), "%s: unexpected token '%s'", s, yytext);
        trace_record_error("YACC", "SYNTAX_ERROR", err,
                           lex_last_line, lex_last_col, lex_last_offset, lex_last_length,
                           yytext, lex_last_token_id, -1, &game_board);
        report_error(yylineno, "%s", err);
    } else {
        snprintf(err, sizeof(err), "%s: unexpected end of input", s);
        trace_record_error("YACC", "SYNTAX_ERROR", err,
                           yylineno, lex_last_col, lex_last_offset, 0,
                           "", -1, -1, &game_board);
        report_error(yylineno, "%s", err);
    }
}
