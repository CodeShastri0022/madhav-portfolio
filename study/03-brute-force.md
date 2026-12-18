# Brute force versus password spraying

**Question:** Why does one rule not catch both attacks?

**Applied in:** LogSentry

## Key ideas

- Brute force is many passwords against one account: count failures per user and source over a window.
- Password spraying is one or two passwords against many accounts: count distinct users failing from one source, so each account stays under its lockout limit.
- A success right after a burst of failures from the same source is the alert that matters most.

## Read

- MITRE ATT&CK T1110.001 (Password Guessing) and T1110.003 (Password Spraying)
