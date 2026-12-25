%option noyywrap
%option yylineno
%option nounput
%option noinput

%{
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#include "parser.tab.h"
#include "trace.h"

extern void report_error(int line, const char *fmt, ...);
extern const Board *validator_board(void);

int lex_col = 1;
int lex_offset = 0;
int lex_last_token_id = -1;
int lex_last_line = 1;
int lex_last_col = 1;
int lex_last_offset = 0;
int lex_last_length = 0;

void lexer_reset_pos(void) {
    lex_col = 1;
    lex_offset = 0;
    lex_last_token_id = -1;
    lex_last_line = 1;
    lex_last_col = 1;
    lex_last_offset = 0;
    lex_last_length = 0;
}

static void copy_token_text(char *dst, size_t dst_size, const char *src) {
    size_t len = strlen(src);
    if (len >= dst_size) {
        len = dst_size - 1;
    }
    memcpy(dst, src, len);
    dst[len] = '\0';
}

static void advance_whitespace(const char *s, int len) {
    for (int i = 0; i < len; i++) {
        if (s[i] == '\n') {
            lex_col = 1;
        } else if (s[i] != '\r') {
            lex_col++;
        }
    }
    lex_offset += len;
}

static void record_span_tok(int token_id, int line, int col, int offset, int len) {
    yylval.tok.line = line;
    yylval.tok.col = col;
    yylval.tok.offset = offset;
    yylval.tok.length = len;
    yylval.tok.token_id = token_id;
    yylval.tok.node_id = -1;
    lex_last_token_id = token_id;
    lex_last_line = line;
    lex_last_col = col;
    lex_last_offset = offset;
    lex_last_length = len;
    lex_col += len;
    lex_offset += len;
}
%}

%%

[ \t\r\n]+                                      {
                                                    advance_whitespace(yytext, yyleng);
                                                }

[0-9]+"."                                       {
                                                    int val = (int)strtol(yytext, NULL, 10);
                                                    int tid = trace_record_token("MOVE_NUM", yytext, 1, val,
                                                                                 "RULE_2", "[0-9]+\".\"",
                                                                                 yylineno, lex_col, lex_offset, yyleng);
                                                    yylval.num.val = val;
                                                    yylval.num.line = yylineno;
                                                    yylval.num.col = lex_col;
                                                    yylval.num.offset = lex_offset;
                                                    yylval.num.length = yyleng;
                                                    yylval.num.token_id = tid;
                                                    yylval.num.node_id = -1;
                                                    lex_last_token_id = tid;
                                                    lex_last_line = yylineno;
                                                    lex_last_col = lex_col;
                                                    lex_last_offset = lex_offset;
                                                    lex_last_length = yyleng;
                                                    lex_col += yyleng;
                                                    lex_offset += yyleng;
                                                    return MOVE_NUM;
                                                }

"O-O-O"|"O-O"                                   {
                                                    int tid = trace_record_token("CASTLE", yytext, 0, 0,
                                                                                 "RULE_3", "\"O-O-O\"|\"O-O\"",
                                                                                 yylineno, lex_col, lex_offset, yyleng);
                                                    copy_token_text(yylval.tok.text, sizeof(yylval.tok.text), yytext);
                                                    record_span_tok(tid, yylineno, lex_col, lex_offset, yyleng);
                                                    return CASTLE;
                                                }

"1-0"|"0-1"|"1/2-1/2"|"*"                       {
                                                    int tid = trace_record_token("RESULT", yytext, 0, 0,
                                                                                 "RULE_4", "\"1-0\"|\"0-1\"|\"1/2-1/2\"|\"*\"",
                                                                                 yylineno, lex_col, lex_offset, yyleng);
                                                    copy_token_text(yylval.tok.text, sizeof(yylval.tok.text), yytext);
                                                    record_span_tok(tid, yylineno, lex_col, lex_offset, yyleng);
                                                    return RESULT;
                                                }

[KQRBN]?[a-h]?[1-8]?x?[a-h][1-8](=[QRBN])?      {
                                                    int tid = trace_record_token("SAN_MOVE", yytext, 0, 0,
                                                                                 "RULE_5", "[KQRBN]?[a-h]?[1-8]?x?[a-h][1-8](=[QRBN])?",
                                                                                 yylineno, lex_col, lex_offset, yyleng);
                                                    copy_token_text(yylval.tok.text, sizeof(yylval.tok.text), yytext);
                                                    record_span_tok(tid, yylineno, lex_col, lex_offset, yyleng);
                                                    return SAN_MOVE;
                                                }

"+"                                             {
                                                    int tid = trace_record_token("CHECK", yytext, 0, 0,
                                                                                 "RULE_6", "\"+\"",
                                                                                 yylineno, lex_col, lex_offset, yyleng);
                                                    copy_token_text(yylval.tok.text, sizeof(yylval.tok.text), yytext);
                                                    record_span_tok(tid, yylineno, lex_col, lex_offset, yyleng);
                                                    return CHECK;
                                                }

"#"                                             {
                                                    int tid = trace_record_token("MATE", yytext, 0, 0,
                                                                                 "RULE_7", "\"#\"",
                                                                                 yylineno, lex_col, lex_offset, yyleng);
                                                    copy_token_text(yylval.tok.text, sizeof(yylval.tok.text), yytext);
                                                    record_span_tok(tid, yylineno, lex_col, lex_offset, yyleng);
                                                    return MATE;
                                                }

.                                               {
                                                    int tid = trace_record_token("LEX_ERROR", yytext, 0, 0,
                                                                                 "RULE_8", ".",
                                                                                 yylineno, lex_col, lex_offset, yyleng);
                                                    char err[128];
                                                    snprintf(err, sizeof(err),
                                                             "lexical error: unexpected character '%s'",
                                                             yytext);
                                                    trace_record_error("LEX", "LEXICAL_ERROR", err,
                                                                       yylineno, lex_col, lex_offset, yyleng,
                                                                       yytext, tid, -1, validator_board());
                                                    report_error(yylineno, "%s", err);
                                                    lex_last_token_id = tid;
                                                    lex_last_line = yylineno;
                                                    lex_last_col = lex_col;
                                                    lex_last_offset = lex_offset;
                                                    lex_last_length = yyleng;
                                                    lex_col += yyleng;
                                                    lex_offset += yyleng;
                                                    return LEX_ERROR;
                                                }

%%
