CC      = gcc
CFLAGS  = -Wall -Wextra -std=c99 -D_POSIX_C_SOURCE=200809L -Isrc -Ibuild
FLEX    = flex
BISON   = bison

SRC_DIR   = src
BUILD_DIR = build
TARGET    = validator

OBJS = $(BUILD_DIR)/parser.tab.o \
       $(BUILD_DIR)/lex.yy.o \
       $(BUILD_DIR)/board.o \
       $(BUILD_DIR)/trace.o \
       $(BUILD_DIR)/main.o

.PHONY: all test clean

all: $(TARGET)

$(BUILD_DIR):
	mkdir -p $(BUILD_DIR)

$(TARGET): $(OBJS)
	$(CC) $(CFLAGS) -o $@ $(OBJS)

$(BUILD_DIR)/parser.tab.c $(BUILD_DIR)/parser.tab.h: $(SRC_DIR)/parser.y | $(BUILD_DIR)
	$(BISON) -d -o $(BUILD_DIR)/parser.tab.c $(SRC_DIR)/parser.y

$(BUILD_DIR)/lex.yy.c: $(SRC_DIR)/lexer.l $(BUILD_DIR)/parser.tab.h | $(BUILD_DIR)
	$(FLEX) -o $(BUILD_DIR)/lex.yy.c $(SRC_DIR)/lexer.l

$(BUILD_DIR)/parser.tab.o: $(BUILD_DIR)/parser.tab.c $(SRC_DIR)/board.h $(SRC_DIR)/trace.h
	$(CC) $(CFLAGS) -c $< -o $@

$(BUILD_DIR)/lex.yy.o: $(BUILD_DIR)/lex.yy.c $(BUILD_DIR)/parser.tab.h $(SRC_DIR)/trace.h
	$(CC) $(CFLAGS) -c $< -o $@

$(BUILD_DIR)/%.o: $(SRC_DIR)/%.c $(SRC_DIR)/board.h $(SRC_DIR)/trace.h | $(BUILD_DIR)
	$(CC) $(CFLAGS) -c $< -o $@

test: $(TARGET)
	@./tests/run_tests.sh ./$(TARGET)

clean:
	rm -rf $(BUILD_DIR) $(TARGET)
