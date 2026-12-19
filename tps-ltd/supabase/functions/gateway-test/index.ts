// Owner (with MFA) checks that a gateway's credentials work. On success the gateway
// is marked sandbox_tested / production_ready, which update_gateway() requires before enabling.
import { createClient } from "npm:@supabase/supabase-js@2.45.4";
import { admin, cors, env, gateway, json, RAZORPAY_API, cashfreeApi, CASHFREE_VERSION, audit } from "../_shared/common.ts";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: cors(req) });
  const user = createClient(env("SUPABASE_URL"), env("SUPABASE_ANON_KEY"), { global: { headers: { authorization: req.headers.get("authorization") ?? "" } } });
  const { data: role } = await user.rpc("my_role");
  const { data: mfa } = await user.rpc("mfa_ok");
  if (role !== "owner" || mfa !== true) return json(req, { error: "Owner with MFA only" }, 403);
  const { provider } = await req.json();
  const db = admin();
  const g = await gateway(db, provider);
  if (!g.public_key_id || !g.secret_ref) return json(req, { error: "Add the key id in the dashboard and the secret with `supabase secrets set` first" }, 400);
  let ok = false;
  try {
    if (provider === "razorpay") {
      const r = await fetch(`${RAZORPAY_API}/orders?count=1`, { headers: { authorization: "Basic " + btoa(`${g.public_key_id}:${env(g.secret_ref)}`) } });
      ok = r.ok;
    } else if (provider === "cashfree") {
      // A lookup of a non-existent order returns 404 with valid keys and 401 with bad keys.
      const r = await fetch(`${cashfreeApi(g.environment)}/orders/tps-connection-test`, { headers: { "x-client-id": g.public_key_id, "x-client-secret": env(g.secret_ref), "x-api-version": CASHFREE_VERSION } });
      ok = r.status === 404 || r.ok;
    }
  } catch { ok = false; }
  const status = ok ? (g.environment === "production" ? "production_ready" : "sandbox_tested") : "not_connected";
  await db.from("gateways").update({ integration_status: status, last_verified_at: ok ? new Date().toISOString() : null }).eq("provider", provider);
  await audit(db, "gateway", provider, ok ? "test_passed" : "test_failed", { environment: g.environment });
  return json(req, { ok, integration_status: status });
});
