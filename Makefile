.PHONY: all test clean

all:
	$(MAKE) -C compiler all

test:
	$(MAKE) -C compiler test

clean:
	$(MAKE) -C compiler clean
