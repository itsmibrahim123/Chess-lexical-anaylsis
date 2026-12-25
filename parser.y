%{
#include <stdarg.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#include "board.h"

extern int yylex(void);
extern int yylineno;
extern char *yytext;

void yyerror(const char *s);
void report_error(int line, const char *fmt, ...);

static Board game_board;
static Side current_side = SIDE_WHITE;
static int expected_turn = 1;
static int completed_turns = 0;
static int had_error = 0;
static char game_result[16];

void validator_init(void) {
    board_init(&game_board);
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

void report_error(int line, const char *fmt, ...) {
    va_list args;

    if (had_error) {
        return;
    }
    had_error = 1;

    fflush(stdout);
    fprintf(stderr, "Line %d: ", line);
    va_start(args, fmt);
    vfprintf(stderr, fmt, args);
    va_end(args);
    fprintf(stderr, "\n");
}

static void print_turn(int turn_num, const char *white_move,
                       const char *black_move) {
    if (black_move != NULL) {
        printf("Turn %d: %s %s\n", turn_num, white_move, black_move);
    } else {
        printf("Turn %d: %s\n", turn_num, white_move);
    }
    board_print(&game_board);
    fflush(stdout);
}
%}

%union {
    struct {
        int val;
        int line;
    } num;
    struct {
        char text[32];
        int line;
    } tok;
}

%token <num> MOVE_NUM
%token <tok> SAN_MOVE CASTLE CHECK MATE RESULT
%token LEX_ERROR

%type <tok> move suffix

%start game

%%

game
    : turns result_opt
    | turns move_num move result_opt
      {
          print_turn(expected_turn, $3.text, NULL);
          completed_turns++;
      }
    ;

turns
    : /* empty */
    | turns move_num move move
      {
          print_turn(expected_turn, $3.text, $4.text);
          completed_turns++;
          expected_turn++;
      }
    ;

move_num
    : MOVE_NUM
      {
          if ($1.val != expected_turn) {
              report_error($1.line, "expected move number %d, found %d",
                           expected_turn, $1.val);
              YYABORT;
          }
          current_side = SIDE_WHITE;
      }
    ;

move
    : SAN_MOVE suffix
      {
          char err[256];
          if (!board_apply_move(&game_board, current_side, $1.text,
                                err, sizeof(err))) {
              report_error($1.line, "%s", err);
              YYABORT;
          }
          snprintf($$.text, sizeof($$.text), "%s%s", $1.text, $2.text);
          $$.line = $1.line;
          current_side = (current_side == SIDE_WHITE) ? SIDE_BLACK : SIDE_WHITE;
      }
    | CASTLE suffix
      {
          char err[256];
          if (!board_apply_castle(&game_board, current_side, $1.text,
                                  err, sizeof(err))) {
              report_error($1.line, "%s", err);
              YYABORT;
          }
          snprintf($$.text, sizeof($$.text), "%s%s", $1.text, $2.text);
          $$.line = $1.line;
          current_side = (current_side == SIDE_WHITE) ? SIDE_BLACK : SIDE_WHITE;
      }
    ;

suffix
    : /* empty */
      {
          $$.text[0] = '\0';
          $$.line = 0;
      }
    | CHECK
      {
          snprintf($$.text, sizeof($$.text), "%s", $1.text);
          $$.line = $1.line;
      }
    | MATE
      {
          snprintf($$.text, sizeof($$.text), "%s", $1.text);
          $$.line = $1.line;
      }
    ;

result_opt
    : /* empty */
    | RESULT
      {
          snprintf(game_result, sizeof(game_result), "%s", $1.text);
      }
    ;

%%

void yyerror(const char *s) {
    if (had_error) {
        return;
    }
    if (yytext != NULL && yytext[0] != '\0') {
        report_error(yylineno, "%s: unexpected token '%s'", s, yytext);
    } else {
        report_error(yylineno, "%s: unexpected end of input", s);
    }
}
