// The single source of truth for Portfolio 5.0.
// Every fact about Madhav comes from his uploaded resume and is tagged src: "resume".
// Apps on this site are tagged src: "site" and link to a working page.
// Anything not built yet is tagged src: "planned". Nothing here is invented.
// To update the whole site, edit this file and push to main.

import { LIVE_APPS, QUEUE } from "../multiverse/data.js";

export const SOURCES = {
  resume: "From resume",
  site: "Live on this site",
  planned: "Planned / in progress",
  missing: "Not specified in uploaded docs",
};

export const PROFILE = {
  name: "Madhav Sharma",
  roles: ["Associate Security Analyst", "Graduate Engineer Trainee", "Software Engineer"],
  place: "Delhi, India",
  degree: "B.Tech Computer Science and Engineering, GGSIPU, class of 2027",
  // Terms wrapped in [[ ]] become tappable and open their Codex entry.
  summary:
    "Final-year B.Tech CSE student. I trained in [[VAPT]] at STPI, worked as a software and network intern, and build security and analysis tools in Python and JavaScript. I also lead a student media team and serve as an NCC cadet.",
  github: "https://github.com/CodeShastri0022",
  linkedin: null, // the resume mentions LinkedIn but gives no address
  // To swap the portrait: replace the four files in universe/img/ (same names), keeping the face in the top half.
  photo: { alt: "Madhav Sharma in a white shirt and dark tie, smiling, against an emerald studio backdrop" },
};

/** Badges that float over the lower half of the portrait (never over the face). */
export const FLOATS = [
  { k: "STPI Noida", v: "VAPT intern", src: "resume" },
  { k: "HackArena 2025", v: "Top 10 finals", src: "resume" },
  { k: "NCC", v: "Certificate B · Grade A", src: "resume" },
];

/** Headline proof, each one checkable against the resume or this site. */
export const PROOF = [
  { value: "7.81", label: "CGPA after six semesters", src: "resume" },
  { value: "6.96 → 8.77", label: "SGPA climb, semester 4 to 6", src: "resume" },
  { value: "57 pages", label: "VAPT training report written at STPI", src: "resume" },
  { value: "Top 10", label: "HackArena 2025 finals, as a team", src: "resume" },
  { value: String(Object.keys(LIVE_APPS).length), label: "working apps you can open here", src: "site" },
  { value: "Grade A", label: "NCC Certificate B, 2026", src: "resume" },
];

/** Numbered capability pillars. `apps` are keys of LIVE_APPS. */
export const PILLARS = [
  {
    n: "01", id: "offense", name: "Offensive security", hue: "#34d399",
    line: "Finding the way in, in an authorised lab, before anyone else does.",
    points: [
      "Three-month [[VAPT]] programme at STPI Noida under four STPI officers.",
      "[[Reconnaissance]] and [[Enumeration]] with [[DNS]] and [[WHOIS]] lookups and [[Shodan]] searches to map the [[attack surface]].",
      "Service mapping with [[Nmap]], including port scanning and [[banner grabbing]].",
      "Controlled exploitation with [[Metasploit]] in a [[Kali Linux]] lab, followed by [[remediation]] advice.",
    ],
    apps: ["jwt", "crypto"], src: "resume",
  },
  {
    n: "02", id: "defense", name: "Defence and analysis", hue: "#5eead4",
    line: "Reading traffic and logs until the odd one out shows itself.",
    points: [
      "Analysed network traffic with [[Wireshark]] and assessed weaknesses with [[Nessus]], [[OpenVAS]] and [[Burp Suite]].",
      "Ranked risk with the [[OWASP Top 10]], [[CVE]] and [[CVSS]].",
      "Built a Network Traffic Analyzer for [[packet capture]] files and a Python log analysis tool with rule-based filtering.",
    ],
    apps: ["netflow", "logsentry", "x509"], src: "resume",
  },
  {
    n: "03", id: "software", name: "Software engineering", hue: "#6ee7b7",
    line: "Tools that run, with tests that prove it.",
    points: [
      "Software and Network Analyst Intern at Takoyama Plant Science Japan: development, testing, maintenance and front-end work.",
      "Built a basic vulnerability scanner that detects [[XSS]] and [[SQL injection]] weaknesses.",
      "Nineteen browser apps on this site, from a storage engine to a [[Raft]] consensus visualiser.",
    ],
    apps: ["kv", "raft", "regex", "signalpost", "banner", "mittiverse"], src: "resume",
  },
  {
    n: "04", id: "cloud-data", name: "Cloud, data and ML", hue: "#a7f3d0",
    line: "Turning raw records into a decision someone can defend.",
    points: [
      "Completed Samsung Innovation Campus, [[Big Data]] (Dec 2025 to Mar 2026).",
      "Developed Crime Parakh, a crime data analysis and prediction project.",
      "Apps here that model cloud permissions ([[IAM]]), [[Kubernetes]] security and a neural network written from scratch.",
    ],
    apps: ["iam", "k8s", "nn", "options", "backtest"], src: "resume",
  },
  {
    n: "05", id: "lead", name: "Leadership and discipline", hue: "#fcd34d",
    line: "Calm under pressure, trained on a parade ground.",
    points: [
      "Cadet, 2 Delhi Battalion NCC; represented the unit at Cariappa Parade Ground during Annual Training Camp 2025.",
      "NCC Certificate B, Grade A (2026), and four first places at CATC-17, including Best Cadet.",
      "Core Head, then Mentor, of the Shutter Fly Media Club; Student Coordinator for Avinya 2024.",
    ],
    apps: [], src: "resume",
  },
  {
    n: "06", id: "creative", name: "Creative edge", hue: "#f9a8d4",
    line: "The eye of a photographer and the timing of a dancer.",
    points: [
      "Lead dancer and choreography contributor with Footloose; represented the group at Anugoonj Prelims 2025.",
      "Led photography and media coverage for college events.",
      "College Icon at Rubaru 2025; Young Achiever's Award 2023 from the AAS Foundation.",
    ],
    apps: [], src: "resume",
  },
];

/** Life timeline, oldest first. `track` matches a pillar id. */
export const TIMELINE = [
  { when: "2021", track: "lead", title: "Class X: 93%", body: "Prabhu Dayal Public School, Delhi." },
  { when: "2023", track: "lead", title: "Class XII Science: 78.4%", body: "PCMB. Ranked 818 in JEE Main 2023 Paper 2B." },
  { when: "2023", track: "creative", title: "Young Achiever's Award", body: "From the AAS Foundation." },
  { when: "2023", track: "software", title: "Started B.Tech CSE", body: "Guru Tegh Bahadur 4th Centenary Engineering College, Delhi (GGSIPU)." },
  { when: "Oct 2024", track: "lead", title: "Student Coordinator, Avinya 2024", body: "Ran photography and cultural events at the inter-college fest; certificate of appreciation." },
  { when: "2025", track: "software", title: "HackArena 2025: Top 10 finals", body: "Part of the team that reached the final ten." },
  { when: "2025", track: "creative", title: "Lead dancer, Footloose", body: "Choreography contributor; represented the society at Anugoonj Prelims 2025." },
  { when: "2025", track: "creative", title: "College Icon, Rubaru 2025", body: "Recognised by GTB4CEC." },
  { when: "2025", track: "lead", title: "Core Head, Shutter Fly Media Club", body: "Led photography, media and event coordination; now mentors the team." },
  { when: "2025", track: "lead", title: "NCC Annual Training Camp", body: "Represented 2 Delhi Battalion at Cariappa Parade Ground, New Delhi." },
  { when: "Jun–Sep 2025", track: "offense", title: "Cybersecurity Intern (VAPT), STPI Noida", body: "Three months of [[Reconnaissance]], scanning, [[CVSS]] risk ranking and lab exploitation. Certificate dated 16 Oct 2025." },
  { when: "Oct 2025", track: "offense", title: "57-page VAPT training report", body: "Covers the [[CIA triad]], the [[OSI model]] and [[TCP/IP]], reconnaissance, OWASP and CVSS risk, and exploitation." },
  { when: "Dec 2025–Mar 2026", track: "cloud-data", title: "Samsung Innovation Campus: Big Data", body: "Completed the programme." },
  { when: "2026", track: "lead", title: "NCC Certificate B, Grade A", body: "Plus four first places at CATC-17: Best Cadet, Extempore and Group Discussion, Tug of War, Cultural (Overall)." },
  { when: "Jun–Jul 2026", track: "software", title: "Software and Network Analyst Intern, Takoyama Plant Science Japan", body: "Hybrid role: development, testing, UI/UX, network monitoring and system administration. Completion letter dated 3 Aug 2026." },
  { when: "Sem 6", track: "software", title: "SGPA 8.77", body: "Up from 6.96 in semester 4; CGPA 7.81." },
  { when: "2027", track: "software", title: "Graduating, B.Tech CSE", body: "Looking for Graduate Engineer Trainee, Associate Analyst and Security Analyst roles.", future: true },
];

/** One-line descriptions of the live apps, as on the apps page. */
const APP_DESC = {
  "netflow": "Open a .pcap or .pcapng capture to see traffic over time, top talkers and flows, plus alerts for port scans, DNS tunnelling and C2 beaconing.",
  "logsentry": "Scan Linux auth logs and web access logs with YAML rules for brute force, password spraying, root shells, path traversal and injection, with evidence for every alert.",
  "signalpost": "A webhook relay that defends itself: signed messages, replay protection, an SSRF guard, jittered retries and a hash-chained audit log, with six attack and failure scenarios to run live.",
  "shadowlan": "ARP spoofing, SSL stripping and Kaminsky DNS poisoning against a simulated LAN. Toggle DAI, HSTS or port randomisation and see which defence stops which attack.",
  "kv": "A redis-cli style prompt for a Redis-protocol key-value server, showing the raw RESP bytes, pipelining and commands split across reads.",
  "llm": "A security layer between people and an LLM app: prompt-injection detection that sees through hidden text, PII tokens, tool permissions with provenance, leak checks and a hash-chained audit log. Run 12 attacks live.",
  "secrets": "Finds leaked API keys and passwords in code and git history. Every match shows its evidence: GitHub checksums, JWT expiry, entropy, placeholders and file location, and keys deleted but still in history.",
  "jwt": "Decode and verify JSON Web Tokens, test for weak HMAC secrets and algorithm confusion, and audit headers and claims against RFC 8725.",
  "x509": "A hand-written DER parser that reads certificate chains, checks every signature up the chain, matches host names and flags what breaks TLS.",
  "iam": "Evaluate AWS IAM policies the documented way: explicit deny, SCPs, resource policies, boundaries and every condition operator, with a statement trace and a linter.",
  "options": "Black-Scholes, an American binomial tree and Monte Carlo with confidence intervals, plus implied volatility, Asian options and a strategy builder. Tested against QuantLib.",
  "raft": "Watch Raft elect leaders and replicate logs while you crash servers, split the network and drop messages, with the paper's safety properties checked live.",
  "crypto": "SHA-256, HMAC, AES and AES-GCM built from the standards with every round on screen, then a live GCM nonce-reuse attack that forges a message the real decryptor accepts.",
  "regex": "A Thompson NFA regex engine drawn state by state, raced against a backtracking engine to show catastrophic backtracking. Checked against the browser's own RegExp on 3,000 random patterns.",
  "nn": "An autodiff engine and neural network with no ML library. Train it live and watch the decision boundary bend, with gradients checked against finite differences and NumPy.",
  "backtest": "Backtest trading rules with costs and no look-ahead, then an overfitting lab that scores a parameter grid out of sample and applies the deflated Sharpe ratio. Tested against pandas.",
  "k8s": "Checks manifests against every Pod Security Standards control, flags risky RBAC, and writes a hardened manifest with a diff that it audits again.",
  "banner": "A banner studio for a seed company that runs in the browser. Pick any of 77 crop varieties, choose Hindi or English and one of 12 sizes, and it draws the banner on canvas with a QR code and a fine-line seal unique to that variety. Built for Takoyama Plant Science; the demo marks every banner as a sample.",
  "mittiverse": "A 3D farming world that opens in the browser and installs like an app. Fly over a map of India shaped from real elevation data, land near any of 3,210 tehsils and blocks, drive a tractor, grow crops and play farming quizzes. The villages and farmers are fictional."
};

const PILLAR_OF_APP = {
  netflow: "defense", logsentry: "defense", x509: "defense", signalpost: "software", shadowlan: "defense", kv: "software",
  llm: "defense", secrets: "defense", jwt: "offense", crypto: "offense", raft: "software", regex: "software",
  iam: "cloud-data", k8s: "cloud-data", nn: "cloud-data", options: "cloud-data", backtest: "cloud-data",
  banner: "software", mittiverse: "software",
};
const PILLAR_OF_SECTION = (sec) =>
  sec.startsWith("2") ? "offense" : sec.startsWith("3") ? "defense" : sec.startsWith("4") ? "cloud-data" : "offense";

/** Everything that can be shown as work, with its honesty tag. */
export const WORK = [
  ...Object.entries(LIVE_APPS).map(([k, a]) => ({
    id: k, name: a.name, body: APP_DESC[k], href: a.href, pillar: PILLAR_OF_APP[k], src: "site",
  })),
  { id: "r-nta", name: "Network Traffic Analyzer (Wireshark)", body: "Analysed packet captures for insecure protocols and abnormal traffic.", pillar: "defense", src: "resume" },
  { id: "r-log", name: "Python Log Analysis Tool", body: "Rule-based filtering that flags unusual patterns.", pillar: "defense", src: "resume" },
  { id: "r-vs", name: "Basic Vulnerability Scanner", body: "Detects [[XSS]] and [[SQL injection]] weaknesses.", pillar: "offense", src: "resume" },
  { id: "r-cp", name: "Crime Parakh", body: "Crime data analysis and prediction.", pillar: "cloud-data", src: "resume" },
  ...QUEUE.map((q) => ({ id: q.id, name: q.name, body: q.desc, pillar: PILLAR_OF_SECTION(q.sec), src: "planned" })),
];

/**
 * The Codex: every highlighted term, explained twice.
 * kid = for a curious 12-year-old; pro = for an interviewer.
 */
export const CODEX = {
  "VAPT": { kid: "Checking a building for weak doors (assessment), then politely trying the handles to prove which ones open (penetration testing).", pro: "Vulnerability Assessment and Penetration Testing: systematic discovery of weaknesses followed by authorised exploitation to prove impact and prioritise fixes." },
  "Reconnaissance": { kid: "Looking at a castle from far away before visiting: where are the gates, who guards them?", pro: "Collecting information about a target (passive or active) to map its exposed assets before testing." },
  "Enumeration": { kid: "Knocking on each door and writing down who answers and what they say.", pro: "Actively querying discovered services to list users, shares, versions and configurations." },
  "attack surface": { kid: "All the doors, windows and vents a burglar could try.", pro: "The sum of reachable entry points (hosts, ports, APIs, people) an attacker can interact with." },
  "DNS": { kid: "The internet's phone book: it turns names like example.com into number addresses.", pro: "Domain Name System: hierarchical name resolution; also a rich recon source (subdomains, MX, TXT records)." },
  "WHOIS": { kid: "Asking who owns a website's name and when they got it.", pro: "Registration lookup for domains and IP blocks: registrar, dates, name servers and sometimes contacts." },
  "Shodan": { kid: "A search engine that finds devices on the internet instead of web pages.", pro: "An index of internet-facing services and banners, used to find exposed devices without touching them." },
  "Nmap": { kid: "A tool that knocks on all 65,535 doors of a computer to see which are open.", pro: "Network mapper for host discovery, port scanning, service and version detection, and scripted checks (NSE)." },
  "banner grabbing": { kid: "Reading the name tag a program wears when you say hello to it.", pro: "Capturing the greeting a service sends to learn its software and version, which hints at known CVEs." },
  "Metasploit": { kid: "A toolbox of ready-made keys for known broken locks, used only with permission.", pro: "An exploitation framework with modules, payloads and post-exploitation tooling for validating vulnerabilities." },
  "Kali Linux": { kid: "A computer system that comes with a security toolbox already packed.", pro: "A Debian-based distribution maintained for penetration testing, bundling hundreds of security tools." },
  "remediation": { kid: "After finding the broken lock, telling the owner exactly how to fix it.", pro: "Concrete, prioritised fixes (patch, configuration, compensating control) mapped to each finding." },
  "Wireshark": { kid: "A magnifying glass that shows every tiny message computers send each other.", pro: "A packet analyser that captures and dissects traffic protocol by protocol, with display filters." },
  "Nessus": { kid: "A robot inspector that checks computers against a long list of known problems.", pro: "A commercial vulnerability scanner with plugin-based checks for CVEs and misconfigurations." },
  "OpenVAS": { kid: "A free version of a robot inspector for computer problems.", pro: "Open-source vulnerability scanner (Greenbone) with a regularly updated test feed." },
  "Burp Suite": { kid: "A middleman that lets you read and change what a website and your browser say to each other.", pro: "An intercepting proxy and toolkit for web app testing: repeater, intruder, scanner and more." },
  "OWASP Top 10": { kid: "A top-ten list of the most common ways websites get broken.", pro: "The OWASP consensus list of the most critical web application security risk categories." },
  "CVE": { kid: "A name tag for a known bug, so everyone talks about the same one.", pro: "Common Vulnerabilities and Exposures: unique public identifiers for disclosed vulnerabilities." },
  "CVSS": { kid: "A 0 to 10 score saying how dangerous a bug is.", pro: "Common Vulnerability Scoring System: base, temporal/threat and environmental metrics producing a 0.0–10.0 severity." },
  "packet capture": { kid: "A recording of computer conversations you can replay later.", pro: "A pcap file of raw frames captured from an interface, used for forensics and detection work." },
  "XSS": { kid: "Tricking a website into showing your sneaky code to other visitors.", pro: "Cross-site scripting: untrusted input rendered as active script in another user's browser (reflected, stored, DOM)." },
  "SQL injection": { kid: "Typing a question into a box that makes the database spill secrets.", pro: "Untrusted input concatenated into SQL, changing the query's logic; prevented by parameterised queries." },
  "Raft": { kid: "How a group of computers votes for a leader and agrees on the same story even if some crash.", pro: "A consensus algorithm with leader election and log replication that tolerates minority node failures." },
  "Big Data": { kid: "So much information it needs many computers working together to understand it.", pro: "Data whose volume, velocity or variety needs distributed storage and processing (e.g. Hadoop, Spark)." },
  "IAM": { kid: "The list that says who is allowed into which room and what they may touch.", pro: "Identity and Access Management: identities, policies and evaluation logic deciding allow or deny per request." },
  "Kubernetes": { kid: "A conductor that tells many small app boxes where to run and restarts them if they fall over.", pro: "A container orchestrator; its manifests define pods, security contexts and network exposure." },
  "CIA triad": { kid: "Keep secrets secret, keep facts unchanged, keep things working.", pro: "Confidentiality, Integrity and Availability: the three core goals that security controls protect." },
  "OSI model": { kid: "A seven-floor building where each floor handles one part of sending a message.", pro: "A seven-layer reference model (physical to application) used to reason about network protocols." },
  "TCP/IP": { kid: "The rules computers follow so messages arrive whole and in order.", pro: "The internet protocol suite: IP routing, TCP reliable streams, UDP datagrams and their application protocols." },
};

/* ---------- Portfolio 2.0 additions ---------- */

/** Experience, newest first. All from the resume. */
export const EXPERIENCE = [
  { when: "Dec 2026 – present", role: "Website and business dashboard (built and deployed)", org: "Takoyama Plant Science · takoyamaplantscience.com",
    body: "Built and deployed the company's public website: 77 varieties in 13 Indian languages, with an enquiry and quotation flow. Behind it is a private business dashboard with role-based access and two-person approval for sensitive changes. Razorpay is integrated in test mode and not taking real payments yet." },
  { when: "Jun 2026 – Jul 2026", role: "Software and Network Analyst Intern", org: "Takoyama Plant Science Japan Pvt. Ltd., Delhi",
    body: "Hybrid role across software development, testing and maintenance, front-end and UI/UX work, network monitoring and system administration. Completion letter dated 3 August 2026." },
  { when: "Jun 2025 – Sep 2025", role: "Cybersecurity Intern ([[VAPT]])", org: "Software Technology Parks of India (STPI), Noida",
    body: "Three-month programme under four STPI officers: [[Reconnaissance]] with [[DNS]], [[WHOIS]] and [[Shodan]]; scanning with [[Nmap]]; assessment with [[Nessus]], [[OpenVAS]] and [[Burp Suite]]; [[CVSS]] risk ranking; controlled [[Metasploit]] exploitation in a lab. Wrote a 57-page training report." },
  { when: "2025 – present", role: "Core Head, then Mentor", org: "Shutter Fly Media Club, GTB4CEC",
    body: "Led photography, media and event coordination for college events; now mentors the media team." },
  { when: "2025 – 2026", role: "Cadet", org: "2 Delhi Battalion, National Cadet Corps",
    body: "Represented the unit at Cariappa Parade Ground during Annual Training Camp 2025. NCC Certificate B, Grade A, and four first places at CATC-17, including Best Cadet." },
  { when: "Oct 2024", role: "Student Coordinator", org: "Avinya 2024, inter-college fest",
    body: "Coordinated photography and cultural events; certificate of appreciation." },
];

/** Tools and languages from the resume, plus JavaScript, which the apps on this site are written in. */
export const STACK = [
  { group: "Languages", items: ["Python", "C", "C++", "Java (basic)", "HTML/CSS", "JavaScript"] },
  { group: "Security", items: ["Wireshark", "Nmap", "Nessus", "OpenVAS", "Burp Suite", "Metasploit", "Shodan", "WHOIS", "Kali Linux"] },
  { group: "Networking", items: ["TCP/IP", "OSI model", "DNS", "HTTP"] },
  { group: "Foundations", items: ["Data structures and algorithms", "Operating systems", "DBMS", "Computer networks"] },
  { group: "Tools", items: ["Git", "Linux", "Figma"] },
  { group: "Used in these projects", items: ["Node.js", "WebAssembly", "GitHub Actions"] },
];

/** Apps shown large under Featured projects, in order. The rest appear under Apps. */
export const FEATURED = ["llm", "netflow", "jwt", "iam"];

/* ---------- Portfolio 3.0 additions: how things connect ---------- */

/** Extra Codex entries for ideas the apps are built on. General definitions, not claims about Madhav. */
Object.assign(CODEX, {
  "JWT": { kid: "A signed hall pass: anyone can read it, but only the school can stamp it.", pro: "JSON Web Token: a base64url header, claims and signature; the classic bugs are weak HMAC secrets, alg confusion and missing claim checks." },
  "TLS": { kid: "The padlock in your browser: it hides the conversation and proves who you are talking to.", pro: "Transport Layer Security: authenticated key exchange plus encryption, with the server proven by an X.509 certificate chain." },
  "X.509": { kid: "A digital ID card for a website, signed by someone everyone trusts.", pro: "The certificate format behind TLS: subject, issuer, validity, key and extensions, encoded in DER and signed up a chain to a root." },
  "AES-GCM": { kid: "A lock that also seals the envelope, so you notice if anyone opened it.", pro: "AES in Galois/Counter Mode: authenticated encryption; reusing a nonce leaks the authentication key and lets an attacker forge messages." },
  "SSRF": { kid: "Tricking a server into fetching something it should never touch, like its own secret drawer.", pro: "Server-side request forgery: attacker-controlled URLs make the server reach internal services or cloud metadata endpoints." },
  "C2 beaconing": { kid: "Malware phoning home at regular times, like clockwork.", pro: "Periodic command-and-control check-ins, detectable from low-jitter intervals between a host and the same destination." },
  "brute force": { kid: "Trying every key on the keyring until one fits.", pro: "Repeated guessing of credentials against one account; detected by failure bursts and blocked by lockouts and rate limits." },
  "Pod Security Standards": { kid: "House rules for app boxes: no superpowers, no sneaking into the host.", pro: "Kubernetes' privileged, baseline and restricted profiles governing capabilities, host access, users and seccomp." },
  "RBAC": { kid: "Giving people keys based on their job, not their name.", pro: "Role-based access control: permissions attached to roles, and roles bound to users or service accounts." },
  "consensus": { kid: "Getting a group to agree on one answer even when some members stop replying.", pro: "Agreement on a single value or log across replicas despite crashes and partitions; Raft and Paxos are the classic algorithms." },
  "finite automaton": { kid: "A board game where each letter moves you to the next square.", pro: "A state machine that reads input symbol by symbol; Thompson's construction turns a regex into an NFA that runs in linear time." },
  "backpropagation": { kid: "After a wrong guess, sending blame backwards so each part learns how much to change.", pro: "Reverse-mode automatic differentiation over the network graph to get every weight's gradient in one pass." },
  "Black-Scholes": { kid: "A formula that prices the right to buy something later at a fixed price.", pro: "Closed-form European option pricing under lognormal prices and constant volatility; the basis for implied volatility." },
  "prompt injection": { kid: "Hiding a sneaky order inside a message so a chatbot obeys it instead of its owner.", pro: "Text that an LLM treats as instructions instead of data, typed directly or planted in content it reads (indirect injection); OWASP LLM01. No filter stops it fully, so tools and outputs need their own guards." },
  "spotlighting": { kid: "Highlighting the parts a chatbot should only read, never obey.", pro: "Marking untrusted text (delimiters, a datamark between words, or encoding) and telling the model that marked text is data (Hines et al., 2024)." },
  "secret scanning": { kid: "Checking code for passwords and keys someone forgot to take out before sharing it.", pro: "Detecting credentials committed to source or history. Deleting a key in a later commit does not remove it; the key must be rotated." },
  "entropy": { kid: "How surprising a string is. Random keys are very surprising; words and patterns are not.", pro: "Shannon entropy in bits per character: random base62 keys sit near 5.9, English text near 4, repeated patterns near 0." },
  "PII": { kid: "Facts that point to one real person, like a phone number or an ID card number.", pro: "Personally identifiable information; tokenising it before an LLM call keeps raw values away from the model provider." },
  "overfitting": { kid: "Memorising last year's exam answers instead of learning the subject.", pro: "A model or strategy tuned to noise in the sample; caught with out-of-sample tests and multiple-testing corrections." },
});

/** Ideas each project is built on (Codex keys). Used by the connections map and case studies. */
export const APP_TERMS = {
  netflow: ["packet capture", "Wireshark", "DNS", "C2 beaconing", "TCP/IP"],
  logsentry: ["brute force", "SQL injection", "OWASP Top 10"],
  signalpost: ["SSRF", "CIA triad", "TLS"],
  shadowlan: ["TCP/IP", "DNS", "TLS"],
  kv: ["TCP/IP"],
  llm: ["prompt injection", "spotlighting", "SSRF", "PII"],
  secrets: ["secret scanning", "entropy", "JWT"],
  jwt: ["JWT", "OWASP Top 10", "attack surface"],
  x509: ["X.509", "TLS"],
  iam: ["IAM", "attack surface"],
  k8s: ["Kubernetes", "Pod Security Standards", "RBAC"],
  crypto: ["AES-GCM", "CIA triad"],
  regex: ["finite automaton"],
  nn: ["backpropagation", "Big Data"],
  options: ["Black-Scholes"],
  backtest: ["overfitting", "Big Data"],
  raft: ["Raft", "consensus"],
  "r-nta": ["Wireshark", "packet capture"],
  "r-log": ["brute force"],
  "r-vs": ["XSS", "SQL injection", "OWASP Top 10"],
  "r-cp": ["Big Data"],
};

/** Which experience entries (by index in EXPERIENCE) back each skill pillar. */
export const PILLAR_EXPERIENCE = { offense: [1], defense: [1, 0], software: [0], "cloud-data": [] };

/** Labels for project filters. */
export const PILLAR_SHORT = { offense: "Offense", defense: "Defense", software: "Systems", "cloud-data": "Cloud & data" };
