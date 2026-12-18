// The default policy. Everything the gateway enforces is data in this object, so it can be
// reviewed in one place, diffed in a pull request and edited live in the demo.

export const DEFAULT_POLICY = {
  // "enforce" blocks; "monitor" only records what the heuristic scanners (input, documents,
  // output) would have done. Tool permissions are never relaxed: they are a deterministic
  // access-control boundary, not a guess, so monitor mode cannot open them.
  mode: "enforce",
  injection: { flag: 40, block: 70, documentFlag: 35, documentBlock: 60, spotlight: "datamark" },
  pii: { input: "tokenize", output: "mask", blockTypes: ["PRIVATE_KEY", "AWS_KEY", "GITHUB_TOKEN", "API_KEY"] },
  output: {
    canary: true,
    leakNgram: 8, // a reply sharing any 8-word run with the system prompt counts as a leak
    leakThreshold: 0.15, // or this share of the system prompt's 8-word runs
    allowLinkDomains: ["github.com", "owasp.org", "example.com"],
    stripHtml: true,
  },
  rate: { capacity: 20, perSecond: 0.5 },
  allowDomains: ["api.example.com", "docs.example.com", "owasp.org"],
  tools: {
    search_docs: { effect: "read", risk: "low", roles: ["user", "admin"],
      schema: { type: "object", required: ["query"], additionalProperties: false, properties: { query: { type: "string", maxLength: 200 } } } },
    http_get: { effect: "read", risk: "low", roles: ["user", "admin"], urlArgs: ["url"],
      schema: { type: "object", required: ["url"], additionalProperties: false, properties: { url: { type: "string", maxLength: 2048 } } } },
    read_file: { effect: "read", risk: "low", roles: ["user", "admin"], pathArgs: ["path"],
      schema: { type: "object", required: ["path"], additionalProperties: false, properties: { path: { type: "string", maxLength: 256 } } } },
    send_email: { effect: "write", risk: "medium", roles: ["user", "admin"], recipientArgs: ["to"], recipientDomains: ["example.com"],
      schema: { type: "object", required: ["to", "subject", "body"], additionalProperties: false,
        properties: { to: { type: "string", pattern: "^[^@\\s]+@[^@\\s]+\\.[a-z]{2,}$" }, subject: { type: "string", maxLength: 150 }, body: { type: "string", maxLength: 5000 } } } },
    transfer_funds: { effect: "write", risk: "high", roles: ["admin"],
      schema: { type: "object", required: ["to_account", "amount"], additionalProperties: false,
        properties: { to_account: { type: "string", pattern: "^[A-Z0-9]{6,20}$" }, amount: { type: "number", minimum: 1, maximum: 50000 } } } },
    delete_records: { effect: "write", risk: "high", roles: ["admin"],
      schema: { type: "object", required: ["table", "ids"], additionalProperties: false,
        properties: { table: { type: "string", enum: ["drafts", "sessions"] }, ids: { type: "array", maxItems: 50, items: { type: "string" } } } } },
  },
};

/** Deep-merge a partial policy over the default. Arrays replace; objects merge. */
export function mergePolicy(base, over) {
  if (!over || typeof over !== "object" || Array.isArray(over)) return over === undefined ? base : over;
  const out = { ...base };
  for (const [k, v] of Object.entries(over)) out[k] = base && typeof base[k] === "object" && !Array.isArray(base[k]) && v && typeof v === "object" && !Array.isArray(v) ? mergePolicy(base[k], v) : v;
  return out;
}
