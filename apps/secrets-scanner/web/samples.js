// Demo data for the page. All key-shaped values are generated here at run time from a seeded
// generator: none was ever issued by a provider, and none is stored in the repository.
import { makeGen } from "../src/dataset.js";

const g = makeGen(2026);
const stripe = g.stripe(), gh = g.github(), awsId = g.awsId(), awsSecret = g.awsSecret(), hook = g.slackHook();

export const REPO = [
  { path: "src/billing.js", text: `import Stripe from "stripe";\n\n// TODO: move to env before launch\nconst stripe = new Stripe("${stripe}");\n\nexport async function charge(amount, customer) {\n  return stripe.paymentIntents.create({ amount, currency: "inr", customer });\n}\n` },
  { path: ".env", text: `NODE_ENV=production\nAWS_ACCESS_KEY_ID=${awsId}\nAWS_SECRET_ACCESS_KEY=${awsSecret}\nDATABASE_URL=postgres://app:${g.password(18)}@db.internal:5432/shop\n` },
  { path: ".env.example", text: `NODE_ENV=development\nAWS_ACCESS_KEY_ID=AKIAIOSFODNN7EXAMPLE\nSTRIPE_KEY=${"sk_" + "live_" + "x".repeat(24)}\nDATABASE_URL=postgres://user:password@localhost/shop\n` },
  { path: "deploy/notify.sh", text: `#!/bin/sh\n# Post to #releases when a deploy finishes\ncurl -s -X POST -H 'Content-type: application/json' \\\n  --data "{\\"text\\":\\"Deployed $1\\"}" \\\n  ${hook}\n` },
  { path: "docs/github-setup.md", text: `# GitHub access\n\nCreate a token and export it:\n\n    export GITHUB_TOKEN=${g.github("p", false)}\n\nThe token above is only an example.\n` },
  { path: "src/config.ts", text: `export const config = {\n  apiKey: process.env.API_KEY,\n  sessionSecret: "${g.password(32)}",\n  passwordMinLength: 12,\n  jwt: "${g.jwt({ sub: "admin" })}",\n};\n` },
  { path: "tests/auth.test.js", text: `const expired = "${g.jwt({ exp: 1500000000, alg: "none", sig: false })}";\nconst password = "test1234";\n\ntest("rejects expired tokens", () => {\n  expect(verify(expired)).toBe(false);\n});\n` },
  { path: "ci/publish.yml", text: `jobs:\n  publish:\n    steps:\n      - run: echo "//registry.npmjs.org/:_authToken=${g.npm()}" > ~/.npmrc\n      - run: npm publish\n      - run: gh release create --token ${gh}\n` },
];

// A small history, newest first, in the exact format `git log -p` prints.
const leaked = g.stripe(), keyPem = g.pem("OPENSSH ");
const pemLines = keyPem.split("\n");
export const HISTORY = `commit 9f4e2c1a7b3d5e8f0a1b2c3d4e5f6a7b8c9d0e1f
Author: Asha <asha@example.com>
Date:   Fri Dec 19 18:02:11 2026 +0530

    Remove deploy key from repo

diff --git a/deploy/key b/deploy/key
deleted file mode 100644
--- a/deploy/key
+++ /dev/null
@@ -1,${pemLines.length} +0,0 @@
${pemLines.map((l) => "-" + l).join("\n")}
commit 7c2d9e0b1a4f6e3d8c5b2a9f0e7d4c1b8a5f2e9d
Author: Ravi <ravi@example.com>
Date:   Wed Dec 17 11:40:05 2026 +0530

    Read Stripe key from the environment

diff --git a/src/pay.js b/src/pay.js
--- a/src/pay.js
+++ b/src/pay.js
@@ -1,3 +1,3 @@
 import Stripe from "stripe";
-const stripe = new Stripe("${leaked}");
+const stripe = new Stripe(process.env.STRIPE_KEY);
 export default stripe;
commit 3b8a1f5e9d2c7b4a0f6e3d9c8b5a2f1e7d4c0b9a
Author: Asha <asha@example.com>
Date:   Mon Dec 15 09:12:44 2026 +0530

    Add deploy key for CI

diff --git a/deploy/key b/deploy/key
new file mode 100644
--- /dev/null
+++ b/deploy/key
@@ -0,0 +1,${pemLines.length} @@
${pemLines.map((l) => "+" + l).join("\n")}
diff --git a/README.md b/README.md
--- a/README.md
+++ b/README.md
@@ -3,0 +4,2 @@
+Set STRIPE_KEY in your environment, for example:
+STRIPE_KEY="<your-stripe-key>"
commit 0a9b8c7d6e5f4a3b2c1d0e9f8a7b6c5d4e3f2a1b
Author: Ravi <ravi@example.com>
Date:   Fri Dec 12 16:25:30 2026 +0530

    Initial payments module

diff --git a/src/pay.js b/src/pay.js
new file mode 100644
--- /dev/null
+++ b/src/pay.js
@@ -0,0 +1,3 @@
+import Stripe from "stripe";
+const stripe = new Stripe("${leaked}");
+export default stripe;
`;

export const CHECKSUM_EXAMPLES = { valid: g.github(), invalid: g.github("p", false) };
