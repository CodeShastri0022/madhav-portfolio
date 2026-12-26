// Content of the Multiverse hub. Every "live" item links to a working app or page on this site.
// Anything not built yet is "planned" and says so; nothing here claims work that does not exist.
//
// status: "live" (built and linked), "partial" (some of it is built), "planned" ([Planned Lab]).

const APP = (path) => `../apps/${path}`;

export const LIVE_APPS = {
  netflow: { name: "NetFlow Inspector", href: APP("netflow-inspector/") },
  logsentry: { name: "LogSentry", href: APP("logsentry/") },
  signalpost: { name: "signalpost", href: APP("signalpost/web/") },
  shadowlan: { name: "shadowlan", href: APP("shadowlan/web/") },
  kv: { name: "kv-engine playground", href: APP("kv-engine/") },
  llm: { name: "LLM Security Gateway", href: APP("llm-security-gateway/web/") },
  secrets: { name: "Secrets Scanner", href: APP("secrets-scanner/web/") },
  jwt: { name: "JWT Attack Lab", href: APP("jwt-attack-lab/web/") },
  x509: { name: "X.509 Certificate Analyser", href: APP("x509-analyser/web/") },
  iam: { name: "IAM Policy Simulator", href: APP("iam-policy-simulator/web/") },
  k8s: { name: "Kubernetes Manifest Auditor", href: APP("k8s-manifest-auditor/web/") },
  crypto: { name: "Crypto Workbench", href: APP("crypto-workbench/web/") },
  regex: { name: "Regex Engine Visualiser", href: APP("regex-visualiser/web/") },
  nn: { name: "Neural Net from Scratch", href: APP("neural-net-scratch/web/") },
  options: { name: "Options Pricer", href: APP("options-pricer/web/") },
  backtest: { name: "Strategy Backtester", href: APP("strategy-backtester/web/") },
  raft: { name: "Raft Consensus Visualiser", href: APP("raft-visualiser/web/") },
  banner: { name: "Banner Generator", href: APP("banner-generator/web/") },
  mittiverse: { name: "MITTIVERSE", href: "https://takoyamaplantscience.online/" },
};
const L = (k) => ({ label: LIVE_APPS[k].name, href: LIVE_APPS[k].href });

/** The apps still queued for the build (A18 shipped), each placed in the index section it completes. */
export const QUEUE = [
  { id: "A01", name: "OSINT Recon Graph", sec: "2.1", desc: "Builds an attack-surface graph of a fictional company from synthetic DNS, certificate and staff data, and ranks what an attacker would try first." },
  { id: "A02", name: "Scan Results Mapper", sec: "2.2", desc: "Reads Nmap XML output, maps hosts and services, and flags risky exposure with the reasoning for each." },
  { id: "A03", name: "BOLA / IDOR API Lab", sec: "2.3.1", desc: "A deliberately flawed in-browser API with a tester that finds broken object-level authorisation, then shows the fixed version passing." },
  { id: "A04", name: "OAuth & Session Flow Analyser", sec: "2.3.1", desc: "Checks OAuth 2.0 and OIDC flows for missing PKCE, state, nonce and loose redirect URIs, step by step." },
  { id: "A05", name: "Injection Lab", sec: "2.3.2", desc: "A small SQL engine in the page showing string-built queries falling to injection and parameterised ones holding." },
  { id: "A06", name: "SSRF & URL Parser Lab", sec: "2.3.2", desc: "Shows how URL parsers disagree, and how allow-lists, DNS rebinding and redirects defeat naive SSRF filters." },
  { id: "A07", name: "Linux Privilege-Escalation Analyser", sec: "2.4", desc: "Reads sudo -l, SUID, cron and capability listings from a synthetic host and explains each escalation path and its fix." },
  { id: "A08", name: "Active Directory Attack-Path Graph", sec: "2.4", desc: "Finds the shortest path to Domain Admin in a synthetic AD graph (sessions, group membership, ACLs) and which edge to cut." },
  { id: "A09", name: "ML Anomaly Triage Engine", sec: "3.1", desc: "Isolation Forest written from scratch over auth and web logs, ranking anomalies with the features that drove each score." },
  { id: "A10", name: "Lateral Movement Detector", sec: "3.2", desc: "Builds a host-to-host graph from flow records and flags new SMB, SSH and RDP fan-out against a learned baseline." },
  { id: "A11", name: "CVSS & Vulnerability Prioritiser", sec: "3.3", desc: "CVSS v3.1 and v4.0 calculators checked against the specification's examples, plus risk ranking by exposure and exploit signals." },
  { id: "A12", name: "Sigma Rule Engine", sec: "3.4", desc: "Runs Sigma-format detection rules over JSON events and shows ATT&CK coverage as a matrix." },
  { id: "A13", name: "Incident Timeline Builder", sec: "3.4", desc: "Merges alerts from several sources into one ordered timeline with kill-chain stages and analyst notes." },
  { id: "A14", name: "Windows Event Hunter", sec: "3.4", desc: "Hunts synthetic Windows event logs for logon abuse, new services and log clearing, each mapped to ATT&CK." },
  { id: "A15", name: "CloudTrail Auditor", sec: "4.1", desc: "Replays synthetic CloudTrail events to spot console logins without MFA, root use, disabled logging and unusual regions." },
  { id: "A16", name: "IAM Attack-Path Graph", sec: "4.2", desc: "Models AWS privilege escalation (PassRole, policy edits, role chaining) as a graph and finds the path to admin." },
  { id: "A17", name: "Cloud Misconfiguration Scanner", sec: "4.2", desc: "Audits a synthetic AWS account export: public S3 buckets, open security groups, unencrypted volumes and exposed keys." },
  { id: "A20", name: "VAPT Report Generator", sec: "5.1", desc: "Turns structured findings into a pentest report with CVSS, evidence, impact and remediation, exportable as Markdown." },
  { id: "A21", name: "Linux Hardening Auditor", sec: "5.3", desc: "Audits sshd_config, sysctl and file permissions against common hardening benchmarks and writes the fixes." },
];
const Q = (...ids) => QUEUE.filter((q) => ids.includes(q.id));

/** The canonical index: 7 domains. `branch` places each on the world tree. */
export const SECTIONS = [
  {
    n: "1", id: "overview", branch: "crown", title: "Executive Overview & Scope", short: "Nexus",
    blurb: "Who this engineer is, where the work is tested, and the skills it proves.",
    items: [
      { n: "1.1", title: "Portfolio objective & focus areas", status: "live", text: "Application security, cloud and Kubernetes security, detection engineering, and the security of AI applications, backed by systems and ML fundamentals. CEH v13 is the study track for the offensive labs." },
      { n: "1.2", title: "Target lab environments & authorised testing scope", status: "live", text: "Every live app runs in the browser on synthetic data generated for it. Offensive labs will target only deliberately vulnerable software run locally (for example OWASP Juice Shop, DVWA, CloudGoat and GOAD), never systems without written permission." },
      { n: "1.3", title: "Skills & tooling matrix", status: "live", matrix: true, text: "What each project demonstrates, grouped by discipline." },
    ],
  },
  {
    n: "2", id: "red-team", branch: "far-left", title: "Offensive Security & VAPT Labs", short: "Red Team",
    blurb: "Think like the attacker: recon, enumeration, web and API exploitation, and privilege escalation.",
    items: [
      { n: "2.1", title: "Reconnaissance, footprinting & OSINT automation", status: "planned", queue: Q("A01") },
      { n: "2.2", title: "Network scanning, enumeration & attack-surface mapping", status: "planned", text: "The detection side already exists: NetFlow Inspector flags port scans in captures.", links: [L("netflow")], queue: Q("A02") },
      { n: "2.3", title: "Web application & OWASP API Top 10", status: "partial", text: "Attack labs that verify each finding instead of dumping scanner output." },
      { n: "2.3.1", title: "Authentication, session & broken access control (IDOR/BOLA)", status: "partial", text: "JWT Attack Lab tests algorithm confusion, weak HMAC secrets and claims against RFC 8725.", links: [L("jwt")], queue: Q("A03", "A04") },
      { n: "2.3.2", title: "Injection, SSRF & misconfiguration PoCs", status: "partial", text: "Working proofs of concept: an AES-GCM nonce-reuse forgery, ReDoS from catastrophic backtracking, TLS chain and host-name failures, and an SSRF guard under attack.", links: [L("crypto"), L("regex"), L("x509"), L("signalpost")], queue: Q("A05", "A06") },
      { n: "2.4", title: "System hacking, privilege escalation & Active Directory labs", status: "planned", queue: Q("A07", "A08") },
    ],
  },
  {
    n: "3", id: "blue-team", branch: "near-left", title: "Defensive Engineering & SOC Analytics", short: "Blue Team",
    blurb: "Think like the defender: telemetry in, explained alerts out, mapped to MITRE ATT&CK.",
    items: [
      { n: "3.1", title: "AI-assisted threat & log anomaly triage engine", status: "partial", text: "LogSentry runs YAML detection rules over auth and web logs with evidence for every alert. The ML anomaly layer is next.", links: [L("logsentry")], queue: Q("A09") },
      { n: "3.2", title: "Network traffic & lateral movement detection", status: "partial", text: "NetFlow Inspector reads PCAP and PCAPNG and detects port scans, DNS tunnelling and C2 beaconing.", links: [L("netflow")], queue: Q("A10") },
      { n: "3.3", title: "Vulnerability management & CVSS prioritisation", status: "partial", text: "Secrets Scanner finds leaked keys in code and git history and explains every match with checksum, entropy and placeholder evidence. CVSS prioritisation is next.", links: [L("secrets")], queue: Q("A11") },
      { n: "3.4", title: "Detection rules, ATT&CK mapping & incident timelines", status: "partial", text: "14 detections across the two security tools, each mapped to an ATT&CK technique, with 134 automated tests.", links: [{ label: "Security case studies", href: "../security/" }], queue: Q("A12", "A13", "A14") },
    ],
  },
  {
    n: "4", id: "cloud-ai", branch: "near-right", title: "Cloud & AI Application Security", short: "Cloud & AI",
    blurb: "Identity is the new perimeter: policies, clusters and AI agents, audited the documented way.",
    items: [
      { n: "4.1", title: "AWS CloudTrail SecOps & log auditing", status: "planned", queue: Q("A15") },
      { n: "4.2", title: "Cloud IAM misconfiguration & attack-path auditor", status: "partial", text: "IAM Policy Simulator evaluates AWS policies with SCPs, boundaries and conditions. Kubernetes Manifest Auditor checks every Pod Security Standards control and writes hardened manifests.", links: [L("iam"), L("k8s")], queue: Q("A16", "A17") },
      { n: "4.3", title: "LLM / RAG security gateway", status: "live", text: "LLM Security Gateway checks every request, tool call and reply: injection detection that decodes hidden text, PII tokens, tool permissions with provenance, leak checks and a hash-chained audit log, measured on a held-out set.", links: [L("llm")] },
    ],
  },
  {
    n: "5", id: "reports-labs", branch: "far-right", title: "Reporting, Evidence & Documentation", short: "Reports & Labs",
    blurb: "A finding only counts once someone else can reproduce it and fix it.",
    items: [
      { n: "5.1", title: "Standardised VAPT / pentest report templates", status: "planned", queue: Q("A20") },
      { n: "5.2", title: "Sanitised lab outputs, dashboards & screenshots", status: "partial", text: "Every live app produces its own report view from synthetic data: alerts with evidence, audit findings with paths, diffs and scores.", links: [{ label: "All apps", href: "../apps/" }] },
      { n: "5.3", title: "Remediation playbooks & hardening checklists", status: "partial", text: "Fixes are generated, not just described: hardened Kubernetes manifests with a diff, IAM lint fixes, and JWT recommendations from RFC 8725.", links: [L("k8s"), L("iam"), L("jwt")], queue: Q("A21") },
    ],
  },
  {
    n: "6", id: "safety", branch: "root-left", title: "Reproducibility & Safety Notice", short: "Safety",
    blurb: "How to run everything locally, what data it uses, and the rules of engagement.",
    items: [
      { n: "6.1", title: "Local lab setup & quickstart commands", status: "live", text: "Every app is static: no build step, no server-side code. Test suites live in the source repositories, which are private for now and available on request.", code: "git clone https://github.com/CodeShastri0022/madhav-portfolio\ncd madhav-portfolio\npython3 -m http.server 8000\n# then open http://localhost:8000/multiverse/\n\n# in an app's source repository (Node 20 or later)\nnode --test tests/*.test.js" },
      { n: "6.2", title: "Sample datasets & config files", status: "live", text: "All sample captures, logs, tokens, certificates, policies, manifests and prices are synthetic, generated for each app. No real organisation's data is used." },
      { n: "6.3", title: "Ethical hacking & legal disclaimer", status: "live", text: "These tools and labs are for education and for systems you own or have written permission to test. Testing anything else can be illegal. Offensive techniques are shown so defenders can recognise and stop them." },
    ],
  },
  {
    n: "7", id: "references", branch: "root-right", title: "Reference & Benchmark Repositories", short: "References",
    blurb: "The public projects these labs are measured against.",
    items: [
      { n: "7.1", title: "CEH v13 module lab reports & walkthroughs", status: "planned", text: "Write-ups will be added module by module as the labs are completed." },
      { n: "7.2", title: "Open-source security tooling & community", status: "live", refs: [
        ["OWASP API Security Top 10", "https://github.com/OWASP/API-Security"],
        ["OWASP Juice Shop", "https://github.com/juice-shop/juice-shop"],
        ["DVWA", "https://github.com/digininja/DVWA"],
        ["CloudGoat (Rhino Security Labs)", "https://github.com/RhinoSecurityLabs/cloudgoat"],
        ["GOAD, Game of Active Directory", "https://github.com/Orange-Cyberdefense/GOAD"],
        ["Sigma detection rules", "https://github.com/SigmaHQ/sigma"],
        ["MITRE ATT&CK", "https://attack.mitre.org/"],
        ["Kubernetes Pod Security Standards", "https://kubernetes.io/docs/concepts/security/pod-security-standards/"],
      ] },
    ],
  },
];

/** Skills matrix for 1.3: discipline → what it shows, with the app that proves it. */
export const MATRIX = [
  ["Offensive", [["Algorithm confusion and weak-secret attacks on JWTs", "jwt"], ["AES-GCM nonce-reuse forgery (Joux's attack)", "crypto"], ["ReDoS from catastrophic backtracking", "regex"], ["TLS chain and host-name failure analysis", "x509"]]],
  ["Defensive", [["PCAP detectors: scans, DNS tunnelling, beaconing", "netflow"], ["Rule-based log detection with evidence", "logsentry"], ["Secret detection in code and git history, with checksums", "secrets"], ["Signed webhooks, replay protection, SSRF guard", "signalpost"]]],
  ["Cloud", [["AWS IAM evaluation: SCPs, boundaries, conditions", "iam"], ["Pod Security Standards, RBAC, automatic hardening", "k8s"]]],
  ["AI security", [["Prompt-injection defence in layers, measured on a held-out set", "llm"]]],
  ["ML & automation", [["Autodiff engine and neural network from scratch", "nn"], ["Backtesting with overfitting control", "backtest"], ["Monte Carlo and numerical methods", "options"]]],
  ["Systems", [["Redis-protocol server core in C++20", "kv"], ["Raft consensus under failures", "raft"]]],
];

/** How each branch maps onto the repository (one `main` branch, served by GitHub Pages). */
export const GIT_MAP = {
  overview: { route: "multiverse/#overview", folders: ["multiverse/", "index.html (home)"] },
  "red-team": { route: "multiverse/#red-team", folders: ["apps/jwt-attack-lab/", "apps/crypto-workbench/", "apps/regex-visualiser/", "apps/x509-analyser/", "apps/signalpost/"] },
  "blue-team": { route: "multiverse/#blue-team", folders: ["apps/logsentry/", "apps/netflow-inspector/", "security/"] },
  "cloud-ai": { route: "multiverse/#cloud-ai", folders: ["apps/iam-policy-simulator/", "apps/k8s-manifest-auditor/"] },
  "reports-labs": { route: "multiverse/#reports-labs", folders: ["apps/"] },
  safety: { route: "multiverse/#safety", folders: ["multiverse/"] },
  references: { route: "multiverse/#references", folders: ["multiverse/"] },
};
