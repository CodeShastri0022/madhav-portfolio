# The Redis protocol and event loops

**Question:** How does one thread serve many clients at once?

**Applied in:** kv-engine playground

## Key ideas

- RESP frames are typed by their first byte (+ simple string, - error, : integer, $ bulk string, * array) and end in CRLF, so a parser can stop half-way and resume when more bytes arrive.
- Pipelining means several commands can arrive in one read, and one command can be split across reads; the parser must handle both.
- epoll tells the loop which sockets are ready, so one thread does non-blocking reads and writes without waiting on any single client.

## Read

- Redis serialization protocol specification (redis.io)
- Linux man page epoll(7)
