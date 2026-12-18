# Regex matching without backtracking

**Question:** Why can a short regex freeze a server?

**Applied in:** Regex Engine Visualiser

## Key ideas

- A backtracking engine tries alternatives one at a time, so patterns like (a+)+$ can take exponential time on a near-miss input (ReDoS).
- Thompson's construction turns the regex into an NFA; simulating every active state at once matches in time linear in the input.
- The price: back-references can't be supported that way.

## Read

- R. Cox, Regular Expression Matching Can Be Simple And Fast (2007)
- K. Thompson, Regular Expression Search Algorithm (1968)
