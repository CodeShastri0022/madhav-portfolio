// A deterministic simulation of the Raft consensus algorithm, following Figure 2 of
// Ongaro and Ousterhout, "In Search of an Understandable Consensus Algorithm (Extended Version)", 2014.
// Section numbers in comments refer to that paper. No dependencies; runs in browsers and Node 20+.
//
// Time is simulated milliseconds. All randomness (timeouts, latency, message loss) comes from one
// seeded generator, so a seed and a list of actions always replay the same run.

/** Seeded generator (mulberry32). Returns uniforms in [0, 1). */
export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const DEFAULTS = {
  electionMin: 150, // §5.2: election timeouts are chosen randomly from a fixed interval
  electionMax: 300,
  heartbeat: 50,
  latencyMin: 5,
  latencyMax: 25,
  dropRate: 0,
  noopOnElection: true, // §8: a new leader commits a blank no-op entry at the start of its term
};

const lastIndex = (n) => n.log.length;
const termAt = (n, i) => (i === 0 ? 0 : n.log[i - 1] ? n.log[i - 1].term : -1);

export class Cluster {
  constructor({ size = 5, seed = 1, ...config } = {}) {
    if (size < 1 || size > 9) throw new RangeError("cluster size must be 1 to 9");
    this.cfg = { ...DEFAULTS, ...config };
    this.random = rng(seed);
    this.time = 0;
    this.queue = []; // messages in flight, kept sorted by deliverAt
    this.events = []; // human-readable history
    this.partition = null; // array of groups (arrays of ids), or null when fully connected
    this.leaders = new Map(); // term -> leader id, for Election Safety
    this.committed = new Map(); // index -> {term, cmd} once any leader commits it
    this.violations = [];
    this.msgSeq = 0;
    this.stats = { sent: 0, delivered: 0, dropped: 0, elections: 0 };
    this.nodes = Array.from({ length: size }, (_, id) => this.#fresh(id, size));
    for (const n of this.nodes) this.#resetElectionTimer(n);
  }

  #fresh(id, size) {
    return {
      id, peers: [...Array(size).keys()].filter((p) => p !== id),
      // persistent state (survives a crash)
      currentTerm: 0, votedFor: null, log: [],
      // volatile state
      role: "follower", up: true, commitIndex: 0, lastApplied: 0, applied: [],
      votes: new Set(), nextIndex: {}, matchIndex: {},
      electionDeadline: 0, heartbeatDue: Infinity, leaderId: null,
    };
  }

  majority() { return Math.floor(this.nodes.length / 2) + 1; }
  log(text, node = null) { this.events.push({ t: this.time, node, text }); if (this.events.length > 2000) this.events.shift(); }
  leader() {
    // The live leader with the highest term, if any.
    return this.nodes.filter((n) => n.up && n.role === "leader").sort((a, b) => b.currentTerm - a.currentTerm)[0] || null;
  }

  // ---------- network ----------
  connected(a, b) {
    if (!this.partition) return true;
    return this.partition.some((g) => g.includes(a) && g.includes(b));
  }
  #send(from, to, msg) {
    this.stats.sent++;
    const latency = this.cfg.latencyMin + this.random() * (this.cfg.latencyMax - this.cfg.latencyMin);
    const m = { ...msg, from, to, id: ++this.msgSeq, sentAt: this.time, deliverAt: this.time + latency };
    let i = this.queue.length;
    while (i > 0 && this.queue[i - 1].deliverAt > m.deliverAt) i--;
    this.queue.splice(i, 0, m);
  }
  #deliver(m) {
    const to = this.nodes[m.to];
    if (!to.up || !this.nodes[m.from] || !this.connected(m.from, m.to) || this.random() < this.cfg.dropRate) {
      this.stats.dropped++;
      return;
    }
    this.stats.delivered++;
    // §5.1: any message with a newer term makes the receiver a follower in that term.
    if (m.term > to.currentTerm) this.#stepDown(to, m.term);
    const handler = { RequestVote: this.#onRequestVote, RequestVoteReply: this.#onVoteReply, AppendEntries: this.#onAppendEntries, AppendEntriesReply: this.#onAppendReply }[m.type];
    handler.call(this, to, m);
  }

  // ---------- timers ----------
  #resetElectionTimer(n) {
    n.electionDeadline = this.time + this.cfg.electionMin + this.random() * (this.cfg.electionMax - this.cfg.electionMin);
  }
  #stepDown(n, term) {
    const was = n.role;
    n.currentTerm = term;
    n.votedFor = null;
    n.role = "follower";
    n.heartbeatDue = Infinity;
    if (was !== "follower") this.log(`steps down to follower in term ${term}`, n.id);
  }

  // ---------- elections (§5.2) ----------
  #startElection(n) {
    n.currentTerm++;
    n.role = "candidate";
    n.votedFor = n.id;
    n.votes = new Set([n.id]);
    n.leaderId = null;
    this.stats.elections++;
    this.#resetElectionTimer(n);
    this.log(`times out, starts election for term ${n.currentTerm}`, n.id);
    if (n.votes.size >= this.majority()) return this.#becomeLeader(n);
    for (const p of n.peers) this.#send(n.id, p, { type: "RequestVote", term: n.currentTerm, candidateId: n.id, lastLogIndex: lastIndex(n), lastLogTerm: termAt(n, lastIndex(n)) });
  }
  #onRequestVote(n, m) {
    // §5.4.1: grant only if the candidate's log is at least as up-to-date as ours.
    const myLastTerm = termAt(n, lastIndex(n));
    const upToDate = m.lastLogTerm > myLastTerm || (m.lastLogTerm === myLastTerm && m.lastLogIndex >= lastIndex(n));
    const grant = m.term === n.currentTerm && (n.votedFor === null || n.votedFor === m.candidateId) && upToDate;
    if (grant) {
      n.votedFor = m.candidateId;
      this.#resetElectionTimer(n);
    }
    this.#send(n.id, m.from, { type: "RequestVoteReply", term: n.currentTerm, voteGranted: grant });
  }
  #onVoteReply(n, m) {
    if (n.role !== "candidate" || m.term !== n.currentTerm || !m.voteGranted) return;
    n.votes.add(m.from);
    if (n.votes.size >= this.majority()) this.#becomeLeader(n);
  }
  #becomeLeader(n) {
    n.role = "leader";
    n.leaderId = n.id;
    const prior = this.leaders.get(n.currentTerm);
    if (prior !== undefined && prior !== n.id) this.#violate("Election Safety", `nodes ${prior} and ${n.id} are both leader in term ${n.currentTerm}`);
    this.leaders.set(n.currentTerm, n.id);
    // Leader Completeness (§5.4): a new leader must already hold every committed entry.
    for (const [i, e] of this.committed) {
      if (termAt(n, i) !== e.term) this.#violate("Leader Completeness", `leader ${n.id} of term ${n.currentTerm} is missing committed entry ${i}`);
    }
    for (const p of n.peers) { n.nextIndex[p] = lastIndex(n) + 1; n.matchIndex[p] = 0; }
    this.log(`wins election for term ${n.currentTerm} with ${n.votes.size} votes`, n.id);
    if (this.cfg.noopOnElection) n.log.push({ term: n.currentTerm, cmd: null });
    this.#advanceCommit(n);
    this.#broadcast(n);
  }

  // ---------- replication (§5.3) ----------
  #broadcast(n) {
    for (const p of n.peers) this.#replicate(n, p);
    n.heartbeatDue = this.time + this.cfg.heartbeat;
  }
  #replicate(n, p) {
    const prev = n.nextIndex[p] - 1;
    this.#send(n.id, p, { type: "AppendEntries", term: n.currentTerm, leaderId: n.id, prevLogIndex: prev, prevLogTerm: termAt(n, prev), entries: n.log.slice(prev), leaderCommit: n.commitIndex });
  }
  #onAppendEntries(n, m) {
    if (m.term < n.currentTerm) return this.#send(n.id, m.from, { type: "AppendEntriesReply", term: n.currentTerm, success: false, matchIndex: 0 });
    // A valid leader for our term: candidates step back (§5.2), and the election timer restarts.
    if (n.role !== "follower") { n.role = "follower"; n.heartbeatDue = Infinity; this.log(`recognises ${m.leaderId} as leader of term ${m.term}`, n.id); }
    n.leaderId = m.leaderId;
    this.#resetElectionTimer(n);
    // Reply false if the log has no entry at prevLogIndex whose term matches prevLogTerm.
    if (m.prevLogIndex > lastIndex(n) || termAt(n, m.prevLogIndex) !== m.prevLogTerm) {
      // Hint: the first index of the conflicting term, so the leader can skip back faster (§5.3 optimisation).
      let hint = Math.min(m.prevLogIndex, lastIndex(n) + 1);
      if (hint <= lastIndex(n)) { const t = termAt(n, hint); while (hint > 1 && termAt(n, hint - 1) === t) hint--; }
      return this.#send(n.id, m.from, { type: "AppendEntriesReply", term: n.currentTerm, success: false, matchIndex: 0, conflictIndex: Math.max(1, hint) });
    }
    // Delete a conflicting entry and all that follow it; append new entries not already in the log.
    m.entries.forEach((e, k) => {
      const i = m.prevLogIndex + 1 + k;
      if (i <= lastIndex(n) && termAt(n, i) !== e.term) { n.log.length = i - 1; }
      if (i > lastIndex(n)) n.log.push({ ...e });
    });
    const lastNew = m.prevLogIndex + m.entries.length;
    if (m.leaderCommit > n.commitIndex) { n.commitIndex = Math.min(m.leaderCommit, lastNew); this.#apply(n); }
    this.#send(n.id, m.from, { type: "AppendEntriesReply", term: n.currentTerm, success: true, matchIndex: lastNew });
  }
  #onAppendReply(n, m) {
    if (n.role !== "leader" || m.term !== n.currentTerm) return;
    if (m.success) {
      n.matchIndex[m.from] = Math.max(n.matchIndex[m.from], m.matchIndex);
      n.nextIndex[m.from] = n.matchIndex[m.from] + 1;
      this.#advanceCommit(n);
    } else {
      n.nextIndex[m.from] = Math.max(1, Math.min(n.nextIndex[m.from] - 1, m.conflictIndex || Infinity));
      this.#replicate(n, m.from);
    }
  }
  #advanceCommit(n) {
    // §5.3 and §5.4.2: commit index N if a majority store it and log[N] is from the current term.
    for (let N = lastIndex(n); N > n.commitIndex; N--) {
      if (termAt(n, N) !== n.currentTerm) break;
      const count = 1 + n.peers.filter((p) => n.matchIndex[p] >= N).length;
      if (count >= this.majority()) {
        for (let i = n.commitIndex + 1; i <= N; i++) {
          const e = n.log[i - 1], prior = this.committed.get(i);
          if (prior && prior.term !== e.term) this.#violate("State Machine Safety", `index ${i} committed in term ${prior.term} and again in term ${e.term}`);
          this.committed.set(i, { term: e.term, cmd: e.cmd });
        }
        this.log(`commits up to index ${N}`, n.id);
        n.commitIndex = N;
        this.#apply(n);
        break;
      }
    }
  }
  #apply(n) {
    while (n.lastApplied < n.commitIndex) {
      n.lastApplied++;
      const e = n.log[n.lastApplied - 1];
      n.applied.push(e.cmd);
      const c = this.committed.get(n.lastApplied);
      if (c && (c.term !== e.term || c.cmd !== e.cmd)) this.#violate("State Machine Safety", `node ${n.id} applied a different entry at index ${n.lastApplied}`);
    }
  }
  #violate(property, detail) {
    this.violations.push({ t: this.time, property, detail });
    this.log(`SAFETY VIOLATION (${property}): ${detail}`);
  }

  // ---------- driving the simulation ----------
  /** Time of the next event, or Infinity. */
  nextEventTime() {
    let t = this.queue.length ? this.queue[0].deliverAt : Infinity;
    for (const n of this.nodes) {
      if (!n.up) continue;
      t = Math.min(t, n.role === "leader" ? n.heartbeatDue : n.electionDeadline);
    }
    return t;
  }
  /** Processes everything due at the next event time. Returns that time. */
  step() {
    const t = this.nextEventTime();
    if (t === Infinity) return t;
    this.time = t;
    while (this.queue.length && this.queue[0].deliverAt <= t) this.#deliver(this.queue.shift());
    for (const n of this.nodes) {
      if (!n.up) continue;
      if (n.role === "leader" && n.heartbeatDue <= t) this.#broadcast(n);
      else if (n.role !== "leader" && n.electionDeadline <= t) this.#startElection(n);
    }
    this.#checkLogMatching();
    return t;
  }
  /** Runs until simulated time `until` (milliseconds). */
  runUntil(until) {
    while (this.nextEventTime() <= until) this.step();
    this.time = Math.max(this.time, until);
  }

  /** A client request: the leader appends it (§5.3). Returns the log index, or null when no leader can take it. */
  submit(cmd) {
    const n = this.leader();
    if (!n) return null;
    n.log.push({ term: n.currentTerm, cmd });
    this.log(`receives client command "${cmd}" at index ${lastIndex(n)}`, n.id);
    if (this.nodes.length === 1) this.#advanceCommit(n);
    for (const p of n.peers) this.#replicate(n, p);
    return lastIndex(n);
  }
  crash(id) {
    const n = this.nodes[id];
    if (!n.up) return;
    n.up = false;
    this.log("crashes", id);
  }
  /** Restart keeps persistent state (term, vote, log) and resets volatile state (§5, Figure 2). */
  restart(id) {
    const n = this.nodes[id];
    if (n.up) return;
    Object.assign(n, { up: true, role: "follower", commitIndex: 0, lastApplied: 0, applied: [], votes: new Set(), nextIndex: {}, matchIndex: {}, heartbeatDue: Infinity, leaderId: null });
    this.#resetElectionTimer(n);
    this.log(`restarts in term ${n.currentTerm} with ${n.log.length} log entries`, id);
  }
  /** Splits the network into groups, e.g. [[0, 1], [2, 3, 4]]. Nodes not listed are isolated. */
  split(groups) {
    const listed = new Set(groups.flat());
    this.partition = [...groups.map((g) => [...g]), ...this.nodes.filter((n) => !listed.has(n.id)).map((n) => [n.id])];
    this.log(`network partition: ${this.partition.map((g) => `{${g.join(",")}}`).join(" ")}`);
  }
  heal() {
    this.partition = null;
    this.log("network healed");
  }

  // ---------- safety checks (§5.4, Figure 3) ----------
  #checkLogMatching() {
    // Log Matching: if two logs have an entry with the same index and term, the logs are identical up to there.
    const ns = this.nodes;
    for (let a = 0; a < ns.length; a++) {
      for (let b = a + 1; b < ns.length; b++) {
        const A = ns[a].log, B = ns[b].log;
        const len = Math.min(A.length, B.length);
        let lastSame = 0;
        for (let i = len; i >= 1; i--) if (A[i - 1].term === B[i - 1].term) { lastSame = i; break; }
        for (let i = 1; i <= lastSame; i++) {
          if (A[i - 1].term !== B[i - 1].term || A[i - 1].cmd !== B[i - 1].cmd) {
            this.#violate("Log Matching", `nodes ${a} and ${b} agree at index ${lastSame} but differ at index ${i}`);
            return;
          }
        }
      }
    }
  }
  /** A summary of the four properties of Figure 3 that this simulation checks. */
  safety() {
    const names = ["Election Safety", "Log Matching", "Leader Completeness", "State Machine Safety"];
    return names.map((name) => ({ name, ok: !this.violations.some((v) => v.property === name) }));
  }
  /** Messages in flight, with how far along they are (0 to 1), for drawing. */
  inFlight() {
    return this.queue.map((m) => ({ ...m, progress: Math.min(1, Math.max(0, (this.time - m.sentAt) / (m.deliverAt - m.sentAt))) }));
  }
}
