# Raft consensus

**Question:** How do servers agree on one log when any of them can crash?

**Applied in:** Raft Consensus Visualiser

## Key ideas

- Time is split into terms; a server that hears no heartbeat becomes a candidate and wins with votes from a majority.
- The leader appends entries and replicates them; an entry is committed once a majority stores it.
- Voters refuse candidates whose log is less up to date, which is what keeps committed entries safe across leader changes.

## Read

- D. Ongaro and J. Ousterhout, In Search of an Understandable Consensus Algorithm (2014)
