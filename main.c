#include <stdio.h>
#include <stdlib.h>

extern FILE *yyin;
extern int yyparse(void);
extern int yylex_destroy(void);

extern void validator_init(void);
extern int validator_had_error(void);
extern int validator_completed_turns(void);
extern const char *validator_result(void);

int main(int argc, char *argv[]) {
    FILE *input = stdin;
    int parse_status;

    if (argc > 2) {
        fprintf(stderr, "Usage: %s [game_file]\n", argv[0]);
        return 1;
    }

    if (argc == 2) {
        input = fopen(argv[1], "r");
        if (input == NULL) {
            perror(argv[1]);
            return 1;
        }
    }

    yyin = input;
    validator_init();
    parse_status = yyparse();

    if (input != stdin) {
        fclose(input);
    }
    yylex_destroy();

    if (parse_status != 0 || validator_had_error()) {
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
