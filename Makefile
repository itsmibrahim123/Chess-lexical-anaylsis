CC      = gcc
CFLAGS  = -Wall -Wextra -std=c99 -D_POSIX_C_SOURCE=200809L
FLEX    = flex
BISON   = bison
TARGET  = validator

OBJS    = parser.tab.o lex.yy.o board.o main.o

.PHONY: all test clean

all: $(TARGET)

$(TARGET): $(OBJS)
	$(CC) $(CFLAGS) -o $@ $(OBJS)

parser.tab.c parser.tab.h: parser.y
	$(BISON) -d parser.y

lex.yy.c: lexer.l parser.tab.h
	$(FLEX) lexer.l

%.o: %.c board.h
	$(CC) $(CFLAGS) -c $< -o $@

parser.tab.o: parser.tab.c board.h
lex.yy.o: lex.yy.c parser.tab.h
board.o: board.c board.h
main.o: main.c board.h

test: $(TARGET)
	@./tests/run_tests.sh ./$(TARGET)

clean:
	rm -f $(TARGET) $(OBJS) parser.tab.c parser.tab.h lex.yy.c
