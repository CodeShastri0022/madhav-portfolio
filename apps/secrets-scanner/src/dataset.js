// Labelled synthetic examples for measuring the scanner.
//
// Every key-shaped string is generated at run time from a seeded random generator, so this repository
// holds no literal token that looks real (and GitHub push protection has nothing to block). None of
// these values were ever issued by any provider.
//
// DEV is what the rules were tuned on. HOLDOUT was written afterwards, in different styles, and only
// measured; its misses are reported in the README rather than fixed by tuning on it.
import { crc32, base62 } from "./checks.js";

function rng(seed) { let s = seed >>> 0; return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

export function makeGen(seed = 7) {
  const r = rng(seed);
  const pick = (abc, n) => Array.from({ length: n }, () => abc[Math.floor(r() * abc.length)]).join("");
  const AN = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
  const UP = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567", B64 = AN + "+/", URL = AN + "-_", DIG = "0123456789", HEX = "0123456789abcdef";
  const b64u = (o) => (typeof btoa === "function" ? btoa(JSON.stringify(o)) : Buffer.from(JSON.stringify(o)).toString("base64")).replace(/=+$/, "").replace(/\+/g, "-").replace(/\//g, "_");
  return {
    an: (n) => pick(AN, n), hex: (n) => pick(HEX, n), digits: (n) => pick(DIG, n),
    github(kind = "p", valid = true) { const body = pick(AN, 30); const sum = base62(crc32(body), 6); return `gh${kind}_${body}${valid ? sum : (sum[0] === "A" ? "B" : "A") + sum.slice(1)}`; },
    githubFine: () => "github" + "_pat_" + pick(AN, 22) + "_" + pick(AN, 59),
    awsId: (p = "AKIA") => p + pick(UP, 16),
    awsSecret: () => pick(B64, 40),
    stripe: (mode = "live") => "sk" + `_${mode}_` + pick(AN, 24),
    slackBot: () => "xox" + `b-${pick(DIG, 11)}-${pick(DIG, 12)}-${pick(AN, 24)}`,
    slackHook: () => "https://hooks.slack" + `.com/services/T${pick(UP, 9)}/B${pick(UP, 9)}/${pick(AN, 24)}`,
    google: () => "AI" + "za" + pick(URL, 35),
    openai: () => "sk-" + "proj-" + pick(URL, 40) + "T3Blbk" + "FJ" + pick(URL, 40),
    anthropic: () => "sk-" + "ant-api03-" + pick(URL, 93),
    sendgrid: () => "S" + "G." + pick(URL, 22) + "." + pick(URL, 43),
    npm: () => "np" + "m_" + pick(AN, 36),
    jwt({ exp = Math.floor(Date.now() / 1000) + 86400 * 30, alg = "HS256", sig = true, sub = "user_" + pick(DIG, 5) } = {}) {
      return `${b64u({ alg, typ: "JWT" })}.${b64u({ sub, exp, iat: exp - 3600 })}.${sig ? pick(URL, 43) : ""}`;
    },
    pem(kind = "RSA ") { const body = Array.from({ length: 12 }, () => pick(B64, 64)).join("\n"); return `-----BEGIN ${kind}PRIVATE KEY-----\n${body}\n-----END ${kind}PRIVATE KEY-----`; },
    password: (n = 20) => pick(AN + "!@#$%^&*", n),
  };
}

function build(seed, specs) { const g = makeGen(seed); return specs.map(([label, file, make, note]) => ({ label, file, text: make(g), note })); }

export const DEV = build(11, [
  // Real-looking secrets (label true)
  [true, "config/deploy.yml", (g) => `github:\n  token: ${g.github()}\n`, "GitHub PAT, valid checksum"],
  [true, ".env", (g) => `AWS_ACCESS_KEY_ID=${g.awsId()}\nAWS_SECRET_ACCESS_KEY=${g.awsSecret()}\n`, "AWS key pair in .env"],
  [true, "deploy/id_rsa", (g) => g.pem(), "RSA private key"],
  [true, "src/billing.js", (g) => `const stripe = require("stripe")("${g.stripe()}");`, "Stripe live key"],
  [true, "bot/app.py", (g) => `client = WebClient(token="${g.slackBot()}")`, "Slack bot token"],
  [true, "scripts/notify.sh", (g) => `curl -X POST -d '{"text":"done"}' ${g.slackHook()}`, "Slack webhook"],
  [true, "src/db.ts", (g) => `export const url = "postgres://app:${g.password(16)}@db.internal:5432/prod";`, "DB URL with password"],
  [true, "settings.py", (g) => `SECRET_KEY = "${g.password(40)}"`, "High-entropy Django secret"],
  [true, "ci/release.sh", (g) => `export GH_TOKEN=${g.githubFine()}`, "Fine-grained PAT"],
  [true, "mailer/config.json", (g) => `{ "sendgrid": "${g.sendgrid()}" }`, "SendGrid key"],
  [true, ".npmrc", (g) => `//registry.npmjs.org/:_authToken=${g.npm()}`, "npm token in .npmrc"],
  [true, "src/llm.js", (g) => `const openai = new OpenAI({ apiKey: "${g.openai()}" });`, "OpenAI key"],
  [true, "src/assistant.py", (g) => `client = anthropic.Anthropic(api_key="${g.anthropic()}")`, "Anthropic key"],
  [true, "server/session.js", (g) => `const adminSession = "${g.jwt()}";`, "Live JWT with a subject"],
  [true, "android/app/src/Maps.kt", (g) => `val key = "${g.google()}"`, "Google API key"],
  [true, "terraform/main.tf", (g) => `provider "aws" {\n  access_key = "${g.awsId()}"\n  secret_key = "${g.awsSecret()}"\n}`, "AWS keys in Terraform"],
  [true, "app/config.rb", (g) => `config.api_key = '${g.an(32)}'`, "Generic API key"],
  [true, "k8s/secret.yaml", (g) => `stringData:\n  password: "${g.password(24)}"`, "Password in a k8s Secret"],
  [true, "docker-compose.yml", (g) => `environment:\n  - DATABASE_URL=mysql://root:${g.password(14)}@mysql:3306/app`, "MySQL URL"],
  [true, "src/oauth.go", (g) => `clientSecret := "${g.an(40)}"`, "OAuth client secret"],
  [true, "scripts/backup.sh", (g) => `export AWS_ACCESS_KEY_ID=${g.awsId("ASIA")}`, "Temporary AWS key"],
  [true, "src/redis.js", (g) => `new Redis("rediss://default:${g.an(32)}@cache.example.net:6380")`, "Redis URL"],
  [true, "src/gh.py", (g) => `headers = {"Authorization": "token ${g.github("o")}"}`, "GitHub OAuth token"],
  [true, ".github/workflows/x.yml", (g) => `        env:\n          SLACK: ${g.slackHook()}`, "Webhook in a workflow"],
  [true, "keys/ec.pem", (g) => g.pem("EC "), "EC private key"],
  [true, "src/payments/stripe.ts", (g) => `const key = "${g.stripe("live")}"`, "Stripe live key 2"],
  [true, "config.php", (g) => `$db_password = "${g.password(18)}";`, "PHP DB password"],
  [true, "src/main/resources/application.properties", (g) => `spring.datasource.password=${g.password(16)}\nspring.mail.password="${g.password(20)}"`, "Spring passwords"],
  [true, "src/auth.cs", (g) => `private const string ApiKey = "${g.an(36)}";`, "C# constant key"],
  [true, "notebook.ipynb", (g) => `"os.environ['OPENAI_API_KEY'] = '${g.openai()}'"`, "Key pasted in a notebook"],
  // Look-alikes that are not real secrets (label false)
  [false, "docs/auth.md", (g) => `Your token looks like \`${g.github("p", false)}\`.`, "Bad-checksum GitHub token in docs"],
  [false, "README.md", () => "AWS_ACCESS_KEY_ID=AKIAIOSFODNN7EXAMPLE", "AWS's own documentation example"],
  [false, "src/config.js", () => `const apiKey = process.env.API_KEY;`, "Environment variable reference"],
  [false, "config/settings.yml", () => `password: "changeme"`, "Default placeholder"],
  [false, "docs/setup.md", () => `export TOKEN="<your-token-here>"`, "Fill-in placeholder"],
  [false, "tests/test_billing.py", (g) => `stripe.api_key = "${g.stripe("test")}"`, "Stripe test key in tests"],
  [false, "src/form.js", () => `const password = "********";`, "Masked value"],
  [false, "package-lock.json", (g) => `"integrity": "sha512-${g.an(86)}=="`, "Lockfile hash"],
  [false, "src/ids.ts", (g) => `const commit = "${g.hex(40)}";`, "Git SHA"],
  [false, "tests/auth.test.js", (g) => `const token = "${g.jwt({ exp: 1500000000, alg: "none", sig: false })}";`, "Expired unsigned JWT in tests"],
  [false, "keys/enc.pem", (g) => g.pem("ENCRYPTED "), "Passphrase-encrypted key"],
  [false, "src/ui.css", (g) => `background: url(data:image/png;base64,${g.an(120)});`, "Inline image"],
  [false, "src/env.py", () => `SECRET_KEY = os.environ["SECRET_KEY"]`, "os.environ lookup"],
  [false, ".env.example", () => `STRIPE_KEY=${"sk_" + "live_" + "x".repeat(24)}`, "Example env file"],
  [false, "docs/api.md", () => `Authorization: Bearer YOUR_API_KEY`, "Placeholder bearer"],
  [false, "src/hash.js", () => `const password = hash(input.password);`, "Code, not a value"],
  [false, "src/constants.ts", () => `export const PASSWORD_MIN_LENGTH = 12;`, "Constant name only"],
  [false, "src/i18n/en.json", () => `{ "password": "Password", "token": "Token expired" }`, "UI strings"],
  [false, "tests/fixtures/keys.txt", () => `api_key = "abcdefghijklmnop"`, "Sequential fixture"],
  [false, "src/app.js", () => `const token = "1111111111111111";`, "Repeated digits"],
  [false, "helm/values.yaml", () => `password: "{{ .Values.dbPassword }}"`, "Template variable"],
  [false, "src/config.go", () => `Password: os.Getenv("DB_PASSWORD"),`, "Getenv"],
  [false, "docs/webhooks.md", () => `https://hooks.slack${".com"}/services/T${"X".repeat(8)}/B${"X".repeat(8)}/${"X".repeat(24)}`, "Slack docs placeholder"],
  [false, "src/uuid.js", (g) => `const requestId = "${g.hex(8)}-${g.hex(4)}-4${g.hex(3)}-a${g.hex(3)}-${g.hex(12)}";`, "UUID"],
  [false, "src/login.jsx", () => `<input type="password" placeholder="Your password" />`, "HTML attribute"],
  [false, "tests/test_db.py", () => `DATABASE_URL = "postgres://user:password@localhost/test"`, "Local test DB, default creds"],
  [false, "scripts/seed.sql", () => `INSERT INTO users (name, password_hash) VALUES ('demo', '$2b$12$' || 'abc');`, "SQL"],
  [false, "README.md", () => `Run with \`--token=$GITHUB_TOKEN\``, "Shell variable"],
  [false, "src/config.ts", () => `apiKey: "",`, "Empty"],
  [false, "src/example.py", () => `api_key = "sk-..."  # paste yours here`, "Ellipsis placeholder"],
  [false, "src/crypto.js", (g) => `const publicKey = "-----BEGIN PUBLIC KEY-----\\n${g.an(64)}\\n-----END PUBLIC KEY-----";`, "Public key"],
]);

export const HOLDOUT = build(97, [
  [true, "infra/ansible/vars.yml", (g) => `vault_db_pass: "${g.password(22)}"`, "Ansible var named pass"],
  [true, "src/clients/github.rb", (g) => `Octokit::Client.new(access_token: "${g.github("u")}")`, "GitHub user-to-server token"],
  [true, "src/secrets.env", (g) => `MONGO_URI=mongodb+srv://admin:${g.password(12)}@cluster0.abcde.mongodb.net/`, "Mongo SRV URI"],
  [true, "deploy/key", (g) => g.pem("OPENSSH "), "OpenSSH private key"],
  [true, "lambda/handler.js", (g) => `const AWS_KEY="${g.awsId()}"; const AWS_SECRET="${g.awsSecret()}";`, "AWS keys, odd names"],
  [true, "src/stripe_hook.py", (g) => `STRIPE_RESTRICTED = "rk_live_${g.an(30)}"`, "Stripe restricted key"],
  [true, "bot.js", (g) => `slack.auth("${g.slackBot().replace("xoxb", "xoxp")}")`, "Slack user token"],
  [true, "src/analytics.swift", (g) => `let token = "${g.an(40)}"`, "Swift token"],
  [true, "config/prod.json", (g) => `{"auth":{"clientSecret":"${g.an(28)}"}}`, "JSON nested secret"],
  [true, ".github/workflows/deploy.yml", (g) => `      run: npm publish --//registry.npmjs.org/:_authToken=${g.npm()}`, "npm token on a CLI"],
  [true, "src/gateway.ts", (g) => `headers: { "x-api-key": "${g.anthropic()}" }`, "Anthropic key in a header"],
  [true, "src/mail.py", (g) => `sg = SendGridAPIClient("${g.sendgrid()}")`, "SendGrid in a call"],
  [true, "src/auth/token.txt", (g) => g.jwt({ sub: "admin" }), "Bare JWT in a file"],
  [true, "src/firebase.js", (g) => `firebase.initializeApp({ apiKey: "${g.google()}" })`, "Firebase key"],
  [true, "app/settings.toml", (g) => `amqp_url = "amqp://svc:${g.password(15)}@mq:5672/"`, "AMQP URL"],
  [true, "src/main.rs", (g) => `let secret = "${g.password(32)}";`, "Rust secret"],
  [true, "scripts/rotate.ps1", (g) => `$Password = "${g.password(18)}"`, "PowerShell password"],
  [true, "src/ai.go", (g) => `client := openai.NewClient("${g.openai()}")`, "OpenAI in Go"],
  [true, "Dockerfile", (g) => `ENV GITHUB_TOKEN=${g.github()}`, "Token in a Dockerfile"],
  [true, "src/pay.kt", (g) => `private val key = "${g.stripe()}"`, "Stripe in Kotlin"],
  [false, "docs/quickstart.md", (g) => `GITHUB_TOKEN=${g.github("p", false)}`, "Bad checksum in docs"],
  [false, "src/settings.py", () => `DB_PASSWORD = env("DB_PASSWORD", default="")`, "env() helper"],
  [false, "config/app.yml", () => `secret: ${"$"}{APP_SECRET}`, "Shell-style variable"],
  [false, "README.md", () => `aws_secret_access_key = wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY`, "AWS docs example secret"],
  [false, "tests/conftest.py", () => `password = "test1234"`, "Weak test password"],
  [false, "src/components/Login.vue", () => `<label for="password">Password</label>`, "Label"],
  [false, "yarn.lock", (g) => `  resolved "https://registry.yarnpkg.com/x/-/x-1.0.0.tgz#${g.hex(40)}"`, "Yarn hash"],
  [false, "src/token.ts", () => `export type Token = { value: string; expires: number };`, "Type"],
  [false, "docs/env.md", () => `| OPENAI_API_KEY | your key from the dashboard |`, "Docs table"],
  [false, "src/api.js", () => `fetch(url, { headers: { Authorization: \`Bearer \${token}\` } })`, "Template literal"],
  [false, "examples/demo.env", () => `API_KEY="replace-me"`, "replace-me"],
  [false, "src/config.dart", () => `const apiKey = String.fromEnvironment('API_KEY');`, "Dart env"],
  [false, "tests/jwt_test.go", (g) => `tok := "${g.jwt({ exp: 1400000000 })}"`, "Expired JWT in a Go test"],
  [false, "CHANGELOG.md", (g) => `- Fixed release ${g.hex(7)} (see commit ${g.hex(40)})`, "Changelog SHAs"],
  [false, "src/colors.ts", () => `export const secretColor = "#ff00aa";`, "Colour"],
  [false, "src/regex.js", () => `const tokenPattern = /gh[pousr]_[A-Za-z0-9]{36}/;`, "A regex for tokens"],
  [false, "docs/security.md", () => `Never write keys like password = "hunter2" in code.`, "Docs warning"],
  [false, "src/store.js", () => `localStorage.setItem("token", token);`, "Storage call"],
  [false, "app/locale/fr.yml", () => `password: "Mot de passe"`, "Translation"],
  [false, "src/hash.py", (g) => `checksum = "${g.hex(64)}"`, "SHA-256 checksum"],
]);
