%option noyywrap
%option yylineno
%option nounput
%option noinput

%{
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#include "parser.tab.h"

extern void report_error(int line, const char *fmt, ...);

static void copy_token_text(char *dst, size_t dst_size, const char *src) {
    size_t len = strlen(src);
    if (len >= dst_size) {
        len = dst_size - 1;
    }
    memcpy(dst, src, len);
    dst[len] = '\0';
}
%}

%%

[ \t\r\n]+                                      { /* skip whitespace; yylineno auto-advances */ }

[0-9]+"."                                       {
                                                    yylval.num.val = (int)strtol(yytext, NULL, 10);
                                                    yylval.num.line = yylineno;
                                                    return MOVE_NUM;
                                                }

"O-O-O"|"O-O"                                   {
                                                    copy_token_text(yylval.tok.text, sizeof(yylval.tok.text), yytext);
                                                    yylval.tok.line = yylineno;
                                                    return CASTLE;
                                                }

"1-0"|"0-1"|"1/2-1/2"|"*"                       {
                                                    copy_token_text(yylval.tok.text, sizeof(yylval.tok.text), yytext);
                                                    yylval.tok.line = yylineno;
                                                    return RESULT;
                                                }

[KQRBN]?[a-h]?[1-8]?x?[a-h][1-8](=[QRBN])?      {
                                                    copy_token_text(yylval.tok.text, sizeof(yylval.tok.text), yytext);
                                                    yylval.tok.line = yylineno;
                                                    return SAN_MOVE;
                                                }

"+"                                             {
                                                    copy_token_text(yylval.tok.text, sizeof(yylval.tok.text), yytext);
                                                    yylval.tok.line = yylineno;
                                                    return CHECK;
                                                }

"#"                                             {
                                                    copy_token_text(yylval.tok.text, sizeof(yylval.tok.text), yytext);
                                                    yylval.tok.line = yylineno;
                                                    return MATE;
                                                }

.                                               {
                                                    report_error(yylineno,
                                                                 "lexical error: unexpected character '%s'",
                                                                 yytext);
                                                    return LEX_ERROR;
                                                }

%%
