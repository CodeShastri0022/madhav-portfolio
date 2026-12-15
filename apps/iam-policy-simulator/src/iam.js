// IAM policy evaluation, following the AWS IAM User Guide pages
// "Policy evaluation logic", "Condition operators", "Single-valued vs. multivalued context keys"
// and "Policy variables". No dependencies; runs in browsers and Node 20+.

export class PolicyError extends Error {}

const arr = (v) => (v === undefined ? [] : Array.isArray(v) ? v : [v]);
const escRe = (s) => s.replace(/[.+^${}()|[\]\\]/g, "\\$&");

/** Wildcard match: `*` is any run of characters, `?` is one character. */
export function wildcard(pattern, value, ignoreCase = false) {
  const re = new RegExp("^" + escRe(pattern).replace(/\*/g, "[\\s\\S]*").replace(/\?/g, "[\\s\\S]") + "$", ignoreCase ? "i" : "");
  return re.test(value);
}

/** Actions are "service:Name" and match case-insensitively. */
export const actionMatches = (pattern, action) => pattern === "*" || wildcard(pattern, action, true);

/** ARNs match segment by segment: arn:partition:service:region:account:resource. Wildcards do not cross the first five colons. */
export function resourceMatches(pattern, arn) {
  if (pattern === "*") return true;
  const p = pattern.split(":"), a = arn.split(":");
  if (p.length < 6 || a.length < 6) return wildcard(pattern, arn);
  for (let i = 0; i < 5; i++) if (!wildcard(p[i], a[i])) return false;
  return wildcard(p.slice(5).join(":"), a.slice(5).join(":"));
}

// ---------- policy variables ----------
const VAR = /\$\{([^}]*)\}/g;
const hasVars = (s) => typeof s === "string" && s.includes("${");

/** Context keys are case-insensitive. */
function lookup(context, key) {
  if (!context) return undefined;
  if (key in context) return context[key];
  const k = Object.keys(context).find((x) => x.toLowerCase() === key.toLowerCase());
  return k === undefined ? undefined : context[k];
}

/**
 * Replaces ${key} and ${key, 'default'} with request-context values. ${*}, ${?} and ${$} are literal characters.
 * Returns null when a variable has no value and no default: the element then cannot match.
 */
export function substitute(text, context) {
  let missing = false;
  const out = text.replace(VAR, (_, inner) => {
    const t = inner.trim();
    if (t === "*" || t === "?" || t === "$") return t;
    const m = /^([^,]+?)\s*(?:,\s*'([^']*)')?$/.exec(t);
    const key = m ? m[1].trim() : t;
    const v = lookup(context, key);
    if (v !== undefined && v !== null && !Array.isArray(v)) return String(v);
    if (m && m[2] !== undefined) return m[2];
    missing = true;
    return "";
  });
  return missing ? null : out;
}

// ---------- condition operators ----------
function parseIp(ip) {
  if (ip.includes(":")) {
    const [head, tail] = ip.split("::");
    const h = head ? head.split(":") : [];
    const t = tail === undefined ? null : tail ? tail.split(":") : [];
    const groups = t === null ? h : [...h, ...Array(Math.max(0, 8 - h.length - t.length)).fill("0"), ...t];
    if (groups.length !== 8 || groups.some((g) => !/^[0-9a-f]{1,4}$/i.test(g))) return null;
    return { v: groups.reduce((n, g) => (n << 16n) | BigInt(parseInt(g, 16)), 0n), bits: 128 };
  }
  const parts = ip.split(".");
  if (parts.length !== 4 || parts.some((p) => !/^\d{1,3}$/.test(p) || +p > 255)) return null;
  return { v: parts.reduce((n, p) => (n << 8n) | BigInt(+p), 0n), bits: 32 };
}

/** True when `ip` is inside `cidr` (IPv4 or IPv6). A bare address is a /32 or /128. */
export function ipInCidr(ip, cidr) {
  const [net, lenText] = cidr.split("/");
  const a = parseIp(ip.trim()), b = parseIp(net.trim());
  if (!a || !b || a.bits !== b.bits) return false;
  const len = lenText === undefined ? a.bits : Number(lenText);
  if (!(Number.isInteger(len) && len >= 0 && len <= a.bits)) return false;
  const shift = BigInt(a.bits - len);
  return a.v >> shift === b.v >> shift;
}

const toDate = (v) => (/^\d+$/.test(String(v)) ? new Date(Number(v) * 1000) : new Date(v)).getTime();
const toNum = (v) => (String(v).trim() === "" ? NaN : Number(v));

// Each base operator: [test(contextValue, policyValue), negated]
const BASE = {
  StringEquals: [(c, p) => c === p, false],
  StringNotEquals: [(c, p) => c === p, true],
  StringEqualsIgnoreCase: [(c, p) => c.toLowerCase() === p.toLowerCase(), false],
  StringNotEqualsIgnoreCase: [(c, p) => c.toLowerCase() === p.toLowerCase(), true],
  StringLike: [(c, p) => wildcard(p, c), false],
  StringNotLike: [(c, p) => wildcard(p, c), true],
  NumericEquals: [(c, p) => toNum(c) === toNum(p), false],
  NumericNotEquals: [(c, p) => toNum(c) === toNum(p), true],
  NumericLessThan: [(c, p) => toNum(c) < toNum(p), false],
  NumericLessThanEquals: [(c, p) => toNum(c) <= toNum(p), false],
  NumericGreaterThan: [(c, p) => toNum(c) > toNum(p), false],
  NumericGreaterThanEquals: [(c, p) => toNum(c) >= toNum(p), false],
  DateEquals: [(c, p) => toDate(c) === toDate(p), false],
  DateNotEquals: [(c, p) => toDate(c) === toDate(p), true],
  DateLessThan: [(c, p) => toDate(c) < toDate(p), false],
  DateLessThanEquals: [(c, p) => toDate(c) <= toDate(p), false],
  DateGreaterThan: [(c, p) => toDate(c) > toDate(p), false],
  DateGreaterThanEquals: [(c, p) => toDate(c) >= toDate(p), false],
  Bool: [(c, p) => c.toLowerCase() === p.toLowerCase(), false],
  BinaryEquals: [(c, p) => c === p, false],
  IpAddress: [(c, p) => ipInCidr(c, p), false],
  NotIpAddress: [(c, p) => ipInCidr(c, p), true],
  ArnEquals: [(c, p) => resourceMatches(p, c), false],
  ArnLike: [(c, p) => resourceMatches(p, c), false],
  ArnNotEquals: [(c, p) => resourceMatches(p, c), true],
  ArnNotLike: [(c, p) => resourceMatches(p, c), true],
};
export const OPERATORS = [...Object.keys(BASE), "Null"];

/** Splits "ForAnyValue:StringLikeIfExists" into its parts. Throws on an unknown operator. */
export function parseOperator(name) {
  const m = /^(?:(ForAllValues|ForAnyValue):)?(.+?)(IfExists)?$/.exec(name);
  if (m[2] === "Null" && !m[1] && !m[3]) return { set: null, base: "Null", ifExists: false };
  if (!BASE[m[2]]) throw new PolicyError(`unknown condition operator "${name}"`);
  return { set: m[1] || null, base: m[2], ifExists: !!m[3] };
}

/**
 * Evaluates one operator and key. Returns {ok, why}.
 * Values in a policy are ORed. A negated operator is true only when no value matches.
 * A missing key makes a positive operator false and a negated one true, except for
 * ...IfExists (true), Null, ForAllValues (true) and ForAnyValue (false).
 */
export function evalCondition(opName, key, policyValues, context, { variables = true } = {}) {
  const op = parseOperator(opName);
  const raw = lookup(context, key);
  const present = raw !== undefined && raw !== null && raw !== "" && !(Array.isArray(raw) && raw.length === 0);
  const pvals = arr(policyValues).map((v) => (variables && hasVars(v) ? substitute(v, context) : String(v)));

  if (op.base === "Null") {
    const wantAbsent = String(pvals[0]).toLowerCase() === "true";
    return { ok: wantAbsent ? !present : present, why: `${key} is ${present ? "present" : "absent"} (Null ${pvals[0]})` };
  }
  if (!present) {
    if (op.ifExists) return { ok: true, why: `${key} is absent and ${opName} ends in IfExists` };
    if (op.set === "ForAllValues") return { ok: true, why: `${key} is absent; ForAllValues is true for an empty set` };
    if (op.set === "ForAnyValue") return { ok: false, why: `${key} is absent; ForAnyValue is false for an empty set` };
    const negated = BASE[op.base][1];
    return { ok: negated, why: `${key} is absent, so ${opName} is ${negated}` };
  }
  const [test, negated] = BASE[op.base];
  const usable = pvals.filter((v) => v !== null);
  const matchesAny = (c) => usable.some((p) => test(c, p));
  const cvals = arr(raw).map(String);
  let ok;
  if (op.set === "ForAllValues") ok = cvals.every((c) => (negated ? !matchesAny(c) : matchesAny(c)));
  else if (op.set === "ForAnyValue") ok = cvals.some((c) => (negated ? !matchesAny(c) : matchesAny(c)));
  else ok = negated ? !cvals.some(matchesAny) : cvals.some(matchesAny);
  return { ok, why: `${key} = ${JSON.stringify(raw)} ${ok ? "meets" : "fails"} ${opName} ${JSON.stringify(policyValues)}` };
}

// ---------- policies ----------
/** Parses a policy document (JSON text or object) and checks its grammar. Returns {version, statements, raw}. */
export function parsePolicy(doc, { kind = "identity" } = {}) {
  let p = doc;
  if (typeof doc === "string") {
    try {
      p = JSON.parse(doc);
    } catch (e) {
      throw new PolicyError(`not valid JSON: ${e.message}`);
    }
  }
  if (!p || typeof p !== "object" || Array.isArray(p)) throw new PolicyError("a policy must be a JSON object");
  if (p.Statement === undefined) throw new PolicyError("missing Statement");
  const statements = arr(p.Statement).map((s, i) => {
    const where = `statement ${i + 1}${s && s.Sid ? ` (${s.Sid})` : ""}`;
    if (!s || typeof s !== "object") throw new PolicyError(`${where} is not an object`);
    if (s.Effect !== "Allow" && s.Effect !== "Deny") throw new PolicyError(`${where}: Effect must be "Allow" or "Deny"`);
    if ((s.Action === undefined) === (s.NotAction === undefined)) throw new PolicyError(`${where}: use exactly one of Action or NotAction`);
    if (s.Resource !== undefined && s.NotResource !== undefined) throw new PolicyError(`${where}: use only one of Resource or NotResource`);
    if (s.Resource === undefined && s.NotResource === undefined) throw new PolicyError(`${where}: missing Resource`);
    if (kind === "resource" && s.Principal === undefined && s.NotPrincipal === undefined) throw new PolicyError(`${where}: a resource-based policy needs Principal`);
    if (kind !== "resource" && (s.Principal !== undefined || s.NotPrincipal !== undefined)) throw new PolicyError(`${where}: only resource-based policies have Principal`);
    for (const a of arr(s.Action ?? s.NotAction)) if (a !== "*" && !/^[a-z0-9-]+:[A-Za-z0-9*?]+$/i.test(a)) throw new PolicyError(`${where}: "${a}" is not service:Action`);
    for (const op of Object.keys(s.Condition || {})) parseOperator(op);
    return { ...s, index: i, label: s.Sid || `#${i + 1}` };
  });
  return { version: p.Version || null, statements, raw: p };
}

function principalMatches(spec, req) {
  if (spec === "*") return true;
  for (const [type, vals] of Object.entries(spec || {})) {
    for (const v of arr(vals)) {
      if (v === "*") return true;
      if (type === "AWS") {
        if (v === req.principal) return true;
        if (req.roleArn && v === req.roleArn) return true;
        // A bare account id or :root means "any principal in that account" (the account delegates further).
        const acct = /^\d{12}$/.test(v) ? v : (/^arn:[^:]+:iam::(\d{12}):root$/.exec(v) || [])[1];
        if (acct && acct === req.principalAccount) return true;
      }
      if (type === "Service" && req.principalService === v) return true;
    }
  }
  return false;
}

/** Evaluates one statement against a request. Returns {applies, steps}. */
export function evalStatement(s, req, version) {
  const ctx = req.context || {};
  const variables = version === "2012-10-17";
  const steps = [];
  const fail = (why) => ({ applies: false, steps: [...steps, why] });

  const actHit = arr(s.Action ?? s.NotAction).some((a) => actionMatches(a, req.action));
  if (s.Action !== undefined ? !actHit : actHit) return fail(`action ${req.action} ${s.Action !== undefined ? "is not in Action" : "is excluded by NotAction"}`);
  steps.push(`action ${s.Action !== undefined ? "matches Action" : "is not in NotAction"}`);

  const res = arr(s.Resource ?? s.NotResource).map((r) => (variables && hasVars(r) ? substitute(r, ctx) : r));
  const resHit = res.some((r) => r !== null && resourceMatches(r, req.resource));
  if (s.Resource !== undefined ? !resHit : resHit) return fail(`resource ${req.resource} ${s.Resource !== undefined ? "is not in Resource" : "is excluded by NotResource"}`);
  steps.push(`resource ${s.Resource !== undefined ? "matches Resource" : "is not in NotResource"}`);

  if (s.Principal !== undefined || s.NotPrincipal !== undefined) {
    const hit = principalMatches(s.Principal ?? s.NotPrincipal, req);
    if (s.Principal !== undefined ? !hit : hit) return fail(`principal ${req.principal || "(none)"} ${s.Principal !== undefined ? "is not in Principal" : "is excluded by NotPrincipal"}`);
    steps.push(`principal ${s.Principal !== undefined ? "matches Principal" : "is not in NotPrincipal"}`);
  }
  for (const [op, block] of Object.entries(s.Condition || {})) {
    for (const [key, vals] of Object.entries(block)) {
      const r = evalCondition(op, key, vals, ctx, { variables });
      if (!r.ok) return fail(`condition: ${r.why}`);
      steps.push(`condition: ${r.why}`);
    }
  }
  return { applies: true, steps };
}

function evalPolicySet(policies, req) {
  const trace = [];
  let allow = false, deny = false;
  for (const p of policies) {
    for (const s of p.statements) {
      const t = evalStatement(s, req, p.version);
      trace.push({ policy: p.name, sid: s.label, effect: s.Effect, ...t });
      if (t.applies) {
        if (s.Effect === "Deny") deny = true;
        else allow = true;
      }
    }
  }
  return { allow, deny, trace };
}

const LABEL = { scp: "service control policy", boundary: "permissions boundary", session: "session policy", identity: "identity-based policy", resource: "resource-based policy" };
const cap = (s) => s[0].toUpperCase() + s.slice(1);

/**
 * Evaluates a request against a set of policies, following the AWS flow:
 * an explicit Deny anywhere wins; SCPs must allow; then a resource-based policy or an identity-based
 * policy must allow; a permissions boundary and session policy, when set, must allow too.
 *
 * @param {object} req {principal, principalAccount, roleArn?, action, resource, resourceAccount?, context?}
 * @param {object} p   {identity, resource, boundary, scp, session}: each a list of {name, doc}
 * @returns {{decision: "Allow"|"ExplicitDeny"|"ImplicitDeny", reason: string, steps: object[], trace: object[]}}
 */
export function simulate(req, p) {
  const kinds = ["scp", "boundary", "session", "identity", "resource"];
  const sets = {}, r = {};
  for (const k of kinds) {
    const list = (p[k] || []).filter((x) => x && String(typeof x.doc === "string" ? x.doc : JSON.stringify(x.doc ?? "")).trim());
    if (!list.length) continue;
    sets[k] = list.map((x) => ({ ...parsePolicy(x.doc, { kind: k === "resource" ? "resource" : "identity" }), name: x.name || LABEL[k] }));
    r[k] = evalPolicySet(sets[k], req);
  }
  const trace = kinds.flatMap((k) => (r[k] ? r[k].trace.map((t) => ({ kind: k, ...t })) : []));
  const steps = [];
  const done = (decision, reason) => ({ decision, reason, steps, trace });

  const denier = kinds.find((k) => r[k] && r[k].deny);
  steps.push({ name: "Explicit deny", result: denier ? "deny" : "pass", note: denier ? `a Deny in the ${LABEL[denier]} applies` : "no Deny statement applies" });
  if (denier) return done("ExplicitDeny", `Explicitly denied by the ${LABEL[denier]}.`);

  if (r.scp) {
    steps.push({ name: "Service control policies", result: r.scp.allow ? "pass" : "deny", note: r.scp.allow ? "an SCP allows the action" : "no SCP allows the action" });
    if (!r.scp.allow) return done("ImplicitDeny", "No service control policy allows this action.");
  } else steps.push({ name: "Service control policies", result: "skip", note: "none given" });

  const cross = !!(req.resourceAccount && req.principalAccount && req.resourceAccount !== req.principalAccount);
  const resAllow = !!(r.resource && r.resource.allow);
  const idAllow = !!(r.identity && r.identity.allow);

  if (cross) {
    steps.push({ name: "Resource-based policy", result: resAllow ? "pass" : "deny", note: "cross-account: the resource's account must allow it" });
    if (!resAllow) return done("ImplicitDeny", "Cross-account request: the resource-based policy does not allow it.");
    steps.push({ name: "Identity-based policies", result: idAllow ? "pass" : "deny", note: "cross-account: the principal's account must allow it too" });
    if (!idAllow) return done("ImplicitDeny", "Cross-account request: no identity-based policy allows it.");
  } else {
    steps.push({ name: "Resource-based policy", result: !r.resource ? "skip" : resAllow ? "allow" : "pass", note: !r.resource ? "none given" : resAllow ? "allows the request" : "does not allow" });
    if (resAllow) {
      // Same account: a grant that names the user ARN or role-session ARN itself is final. A grant to a
      // role ARN or to the account is still limited by a permissions boundary or session policy.
      const named = sets.resource.some((pol) =>
        pol.statements.some((st) => st.Effect === "Allow" && st.Principal && st.Principal !== "*" && arr(st.Principal.AWS).includes(req.principal) && evalStatement(st, req, pol.version).applies),
      );
      if (named) return done("Allow", "Allowed by the resource-based policy, which names this principal directly.");
      if (!r.boundary && !r.session) return done("Allow", "Allowed by the resource-based policy.");
    }
    steps.push({ name: "Identity-based policies", result: idAllow ? "pass" : resAllow ? "skip" : "deny", note: idAllow ? "an identity policy allows it" : "no identity policy allows it" });
    if (!idAllow && !resAllow) return done("ImplicitDeny", "No policy allows this action (implicit deny).");
  }
  for (const k of ["boundary", "session"]) {
    if (!r[k]) {
      steps.push({ name: cap(LABEL[k]), result: "skip", note: "none given" });
      continue;
    }
    steps.push({ name: cap(LABEL[k]), result: r[k].allow ? "pass" : "deny", note: r[k].allow ? "allows it" : "does not allow it" });
    if (!r[k].allow) return done("ImplicitDeny", `The ${LABEL[k]} does not allow this action.`);
  }
  return done("Allow", "Allowed.");
}

// ---------- lint ----------
const ESCALATION = [
  "iam:CreatePolicyVersion", "iam:SetDefaultPolicyVersion", "iam:AttachUserPolicy", "iam:AttachRolePolicy", "iam:AttachGroupPolicy",
  "iam:PutUserPolicy", "iam:PutRolePolicy", "iam:PutGroupPolicy", "iam:CreateAccessKey", "iam:CreateLoginProfile", "iam:UpdateLoginProfile",
  "iam:UpdateAssumeRolePolicy", "iam:AddUserToGroup", "iam:PassRole", "lambda:UpdateFunctionCode", "sts:AssumeRole",
];
const S3_OBJECT = /^s3:(Get|Put|Delete)Object/i;
const SEVERITY = { critical: 0, high: 1, medium: 2, low: 3, info: 4 };

/** Static checks on one policy. Returns [{severity, sid, title, detail}], most severe first. */
export function lint(doc, { kind = "identity" } = {}) {
  const p = parsePolicy(doc, { kind });
  const out = [];
  const add = (severity, sid, title, detail) => out.push({ severity, sid, title, detail });
  const usesVars = JSON.stringify(p.raw.Statement).includes("${");
  if (p.version !== "2012-10-17") {
    add(usesVars ? "high" : "low", null, `Version is ${p.version ? `"${p.version}"` : "missing"}`,
      usesVars ? "Policy variables such as ${aws:username} are only replaced when Version is 2012-10-17. Here they are literal text." : 'Use "2012-10-17", the current policy language version.');
  }
  for (const s of p.statements) {
    const acts = arr(s.Action), res = arr(s.Resource);
    const allow = s.Effect === "Allow";
    const anyRes = res.includes("*") || s.NotResource !== undefined;
    if (allow && acts.includes("*") && res.includes("*")) add("critical", s.label, "Full administrator access", "Action * on Resource * allows every action on every resource.");
    else if (allow && res.includes("*") && acts.some((a) => /^[a-z0-9-]+:\*$/i.test(a))) add("medium", s.label, "Whole service on every resource", `${acts.filter((a) => /:\*$/.test(a)).join(", ")} on Resource *. Name the actions and resources you need.`);
    if (allow && s.NotAction !== undefined) add("high", s.label, "Allow with NotAction", "This allows every action except the ones listed, including actions AWS adds later.");
    if (allow && s.NotResource !== undefined) add("medium", s.label, "Allow with NotResource", "This allows every resource except the ones listed.");
    if (allow && anyRes && !acts.includes("*")) {
      const hits = ESCALATION.filter((e) => acts.some((a) => actionMatches(a, e)));
      if (hits.length) add("high", s.label, "Privilege escalation path", `${hits.slice(0, 4).join(", ")}${hits.length > 4 ? ` and ${hits.length - 4} more` : ""} on any resource can be used to gain more permissions.`);
    }
    if (allow && kind === "resource" && (s.Principal === "*" || arr(s.Principal?.AWS).includes("*")) && !s.Condition) add("critical", s.label, "Public access", "Principal * with no Condition lets anyone, including anonymous users, do this.");
    for (const r of res) {
      if (/^arn:aws[\w-]*:s3:::[^/*]+$/.test(r) && acts.some((a) => S3_OBJECT.test(a))) add("medium", s.label, "Object action on a bucket ARN", `${r} is the bucket. Object actions need ${r}/* and never match here.`);
      if (/^arn:aws[\w-]*:s3:::[^/]+\/.+/.test(r) && acts.some((a) => /^s3:ListBucket$/i.test(a))) add("medium", s.label, "Bucket action on an object ARN", `s3:ListBucket applies to the bucket ARN, not ${r}.`);
    }
    for (const opName of Object.keys(s.Condition || {})) {
      const o = parseOperator(opName);
      if (o.set === "ForAllValues" && allow && !s.Condition.Null) add("medium", s.label, "ForAllValues without a Null check", `${opName} is true when the key is missing, so this Allow also matches requests that send no values.`);
      if (o.ifExists && !allow && BASE[o.base][1]) add("info", s.label, "Negated IfExists in a Deny", `${opName} is true when the key is missing, so this Deny applies then too.`);
    }
    if (!allow) add("info", s.label, "Explicit deny", "A Deny wins over any Allow, in every policy type.");
  }
  return out.sort((a, b) => SEVERITY[a.severity] - SEVERITY[b.severity]);
}
