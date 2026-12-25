CC      = gcc
CFLAGS  = -Wall -Wextra -std=c99 -D_POSIX_C_SOURCE=200809L
FLEX    = flex
BISON   = bison
TARGET  = validator

OBJS    = parser.tab.o lex.yy.o board.o trace.o main.o

.PHONY: all test clean

all: $(TARGET)

$(TARGET): $(OBJS)
	$(CC) $(CFLAGS) -o $@ $(OBJS)

parser.tab.c parser.tab.h: parser.y
	$(BISON) -d parser.y

lex.yy.c: lexer.l parser.tab.h
	$(FLEX) lexer.l

%.o: %.c board.h trace.h
	$(CC) $(CFLAGS) -c $< -o $@

parser.tab.o: parser.tab.c board.h trace.h
lex.yy.o: lex.yy.c parser.tab.h trace.h
board.o: board.c board.h trace.h
trace.o: trace.c trace.h board.h
main.o: main.c board.h trace.h

test: $(TARGET)
	@./tests/run_tests.sh ./$(TARGET)

clean:
	rm -f $(TARGET) $(OBJS) parser.tab.c parser.tab.h lex.yy.c
