// Portfolio 6.0 content: the B.Tech referral edition.
// Every fact comes from the resume or from work on this site. On purpose this edition leaves out
// the JEE rank. Contact details are set by CONTACT below.
import { LIVE_APPS } from "../multiverse/data.js";
export { LOGOS } from "../v5/logos.js";
export { STUDY, STUDY_BRANCH } from "../v5/study-data.js";

export const ME = {
  name: "Madhav Sharma",
  line: "B.Tech CSE 2027 · GGSIPU",
  roles: ["Graduate Engineer Trainee", "Associate Security Analyst", "Software Engineer"],
  intro: "Final-year computer science student who trained in vulnerability assessment and penetration testing at STPI, interned in software and networks, and builds security and analysis tools that run in the browser, with tests.",
  github: "https://github.com/CodeShastri0022",
  place: "Delhi, India",
};

/** Contact. The email is stored in two parts and only joined when someone taps "Show email",
 *  so simple scrapers reading the page source don't find a complete address. No phone number. */
export const CONTACT = {
  email: ["madsharma0022", "gmail.com"],
  linkedin: "https://www.linkedin.com/in/madhav-sharma-tech",
};

export const ORBIT = ["STPI VAPT intern", "HackArena 2025 Top 10", `${Object.keys(LIVE_APPS).length} live apps`, "NCC Cert B · Grade A"];

/** Why refer me: each card is a claim with its evidence. */
export const WHY = [
  { big: "7.81", unit: "CGPA", text: "After six semesters, with SGPA rising from 6.96 in semester 4 to 8.77 in semester 6.", proof: "Resume", tone: "a" },
  { big: "STPI", unit: "VAPT", text: "Three-month vulnerability assessment and penetration testing programme at STPI Noida under four STPI officers, with six security tools and a 57-page training report.", proof: "Certificate, 16 Oct 2025", tone: "b" },
  { big: "2", unit: "internships", text: "Security at STPI Noida (Jun–Sep 2025), then software and networks at Takoyama Plant Science Japan, Delhi (Jun–Jul 2026).", proof: "Certificate and completion letter", tone: "c" },
  { big: String(Object.keys(LIVE_APPS).length), unit: "live apps", text: "Security, systems and data tools you can open and use right now, each on its project's own code.", proof: "Open them below", tone: "a" },
  { big: "Top 10", unit: "HackArena", text: "Reached the HackArena 2025 finals as part of a team.", proof: "Resume", tone: "b" },
  { big: "Grade A", unit: "NCC", text: "NCC Certificate B (2026), 2 Delhi Battalion. Best Cadet and three more first places at CATC-17. Discipline that carries into engineering work.", proof: "NCC certificate", tone: "c" },
];

export const BTECH = {
  college: "Guru Tegh Bahadur 4th Centenary Engineering College (GGSIPU), Delhi",
  span: "2023 – 2027",
  sgpa: [{ s: "Sem 4", v: 6.96 }, { s: "Sem 6", v: 8.77 }],
  cgpa: 7.81,
  core: ["Data Structures and Algorithms", "Operating Systems", "DBMS", "Computer Networks"],
  extra: [
    { t: "Samsung Innovation Campus: Big Data", d: "Completed programme, 2025–26" },
    { t: "HackArena 2025", d: "Top 10 finals, team" },
    { t: "College Icon, Rubaru 2025", d: "GTB4CEC" },
    { t: "Young Achiever's Award 2023", d: "AAS Foundation" },
    { t: "School", d: "Class XII Science (PCMB) 78.4% · Class X 93% · Prabhu Dayal Public School, Delhi" },
  ],
};

/** What I contribute to a team, with where to see it. */
export const CONTRIB = [
  { t: "I build for real users", d: "Built and deployed the company's public website: 77 varieties in 13 Indian languages, with an enquiry and quotation flow. Behind it is a private business dashboard with role-based access and two-person approval for sensitive changes. Razorpay is integrated in test mode and not taking real payments yet.", link: "https://takoyamaplantscience.com", cta: "Takoyama Plant Science ↗" },
  { t: "I ship working software, not slides", d: "Every project here runs in the browser on its own code, from a Redis-protocol server in C++ to a Raft visualiser.", link: "../apps/", cta: "Open the apps" },
  { t: "I test what I build", d: "The eleven JavaScript projects carry 193 automated tests between them, run in CI on Node 20, 22 and 24.", link: null },
  { t: "I measure honestly", d: "The LLM Security Gateway reports its held-out results, misses included, instead of a perfect number.", link: "../apps/llm-security-gateway/web/", cta: "See the gateway" },
  { t: "I learn in the open", d: "Every topic I studied for these projects is a commit on a public study branch, with the sources I read.", link: "https://github.com/CodeShastri0022/madhav-portfolio/commits/study", cta: "Study branch ↗" },
  { t: "I think like attacker and defender", d: "VAPT training on one side; detection, hardening and safe defaults in the tools on the other.", link: null },
  { t: "I lead and show up", d: "Core Head then Mentor of the college media club, festival coordinator, and NCC cadet at the Cariappa Parade Ground.", link: null },
];

export const PICKS = ["llm", "netflow", "jwt", "iam", "logsentry", "raft"].map((k) => ({ id: k, ...LIVE_APPS[k] }));
export const PICK_TEXT = {
  llm: "Layered defence for LLM apps: injection detection that decodes hidden text, PII tokens, tool permissions with provenance.",
  netflow: "Open a packet capture and get flows, top talkers and alerts for scans, DNS tunnelling and beaconing.",
  jwt: "Verify JSON Web Tokens and test for weak secrets and algorithm confusion, against RFC 8725.",
  iam: "Evaluate AWS IAM policies the documented way, with SCPs, boundaries and conditions.",
  logsentry: "Rule-based detection over auth and web logs, with evidence for every alert.",
  raft: "Raft leader election and replication while you crash servers and split the network.",
};
export const PICK_TAG = { llm: "AI security", netflow: "Network security", jwt: "AppSec", iam: "Cloud security", logsentry: "Detection", raft: "Distributed systems" };

export const WORKED = [
  { role: "Software and Network Analyst Intern", org: "Takoyama Plant Science Japan Pvt. Ltd., Delhi", when: "Jun – Jul 2026",
    pts: ["Software development, testing and maintenance in a hybrid role", "Front-end and UI/UX work", "Network monitoring and system administration", "Completion letter dated 3 August 2026"] },
  { role: "Cybersecurity Intern (VAPT)", org: "Software Technology Parks of India (STPI), Noida", when: "Jun – Sep 2025",
    pts: ["Three-month programme under four STPI officers; certificate dated 16 October 2025", "Recon and enumeration with DNS, WHOIS and Shodan; scanning and banner grabbing with Nmap", "Assessment with Nessus, OpenVAS and Burp Suite; traffic analysis with Wireshark", "Risk ranking with OWASP Top 10, CVE and CVSS; controlled Metasploit exploitation in a Kali lab", "Wrote a 57-page training report"] },
];

export const BEYOND = [
  { t: "Shutter Fly Media Club", d: "Core Head, now Mentor" },
  { t: "National Cadet Corps", d: "Certificate B, Grade A · Best Cadet, CATC-17 · Cariappa Parade Ground, ATC 2025" },
  { t: "Avinya 2024", d: "Student Coordinator · certificate of appreciation" },
  { t: "Footloose", d: "Lead dancer, Anugoonj Prelims 2025" },
];

export const STACK = ["Python", "C", "C++", "JavaScript", "HTML/CSS", "Java (basic)", "Wireshark", "Burp Suite", "Metasploit", "Kali Linux", "Linux", "Git", "Node.js", "WebAssembly", "GitHub Actions", "Figma"];

export const REFER = {
  for: ["Graduate Engineer Trainee", "Associate Security Analyst", "Security Analyst", "Software Engineer"],
  note: (url) => `I'd like to refer Madhav Sharma (B.Tech CSE 2027, GGSIPU, CGPA 7.81) for a Graduate Engineer Trainee / Security Analyst / Software Engineer role. He completed VAPT training at STPI, interned in software and networks, and builds tested security tools that you can try in the browser: ${url}`,
};
