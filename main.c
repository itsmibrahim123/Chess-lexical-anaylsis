#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#include "board.h"
#include "trace.h"

extern FILE *yyin;
extern int yyparse(void);
extern int yylex_destroy(void);

extern void validator_init(void);
extern int validator_had_error(void);
extern int validator_completed_turns(void);
extern const char *validator_result(void);
extern const Board *validator_board(void);

int main(int argc, char *argv[]) {
    FILE *input = stdin;
    const char *file_path = NULL;
    int json_mode = 0;
    int parse_status;
    int ok;

    for (int i = 1; i < argc; i++) {
        if (strcmp(argv[i], "--json") == 0) {
            json_mode = 1;
        } else if (file_path == NULL) {
            file_path = argv[i];
        } else {
            fprintf(stderr, "Usage: %s [--json] [game_file]\n", argv[0]);
            return 1;
        }
    }

    if (file_path != NULL) {
        input = fopen(file_path, "r");
        if (input == NULL) {
            perror(file_path);
            return 1;
        }
    }

    trace_enable(json_mode);
    yyin = input;
    validator_init();
    parse_status = yyparse();

    if (input != stdin) {
        fclose(input);
    }
    yylex_destroy();

    ok = (parse_status == 0 && !validator_had_error());

    if (json_mode) {
        trace_emit_json(ok, ok ? 0 : 1,
                        validator_completed_turns(),
                        validator_result(),
                        validator_board());
        trace_free();
        return ok ? 0 : 1;
    }

    if (!ok) {
        return 1;
    }

    if (validator_result()[0] != '\0') {
        printf("Result: %s (%d turn%s validated)\n",
               validator_result(),
               validator_completed_turns(),
               validator_completed_turns() == 1 ? "" : "s");
    } else {
        printf("Game valid (%d turn%s validated)\n",
               validator_completed_turns(),
               validator_completed_turns() == 1 ? "" : "s");
    }

    return 0;
}
