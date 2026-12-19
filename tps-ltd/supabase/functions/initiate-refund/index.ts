// Staff (finance/owner, signed in WITH MFA) sends an APPROVED refund to the gateway.
import { createClient } from "npm:@supabase/supabase-js@2.45.4";
import { admin, cors, env, gateway, json, RAZORPAY_API, cashfreeApi, CASHFREE_VERSION, audit } from "../_shared/common.ts";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: cors(req) });
  try {
    // Identify the caller from their own session token, then re-check role and MFA.
    const user = createClient(env("SUPABASE_URL"), env("SUPABASE_ANON_KEY"), { global: { headers: { authorization: req.headers.get("authorization") ?? "" } } });
    const { data: who } = await user.auth.getUser();
    if (!who?.user) return json(req, { error: "Sign in required" }, 401);
    const { data: role } = await user.rpc("my_role");
    const { data: mfa } = await user.rpc("mfa_ok");
    if (!["owner", "finance"].includes(role) || mfa !== true) return json(req, { error: "Owner or finance with MFA only" }, 403);

    const { refund_id } = await req.json();
    const db = admin();
    const { data: rf } = await db.from("refunds").select("*, transactions!inner(*)").eq("id", refund_id).single();
    if (!rf || rf.status !== "approved") return json(req, { error: "Refund is not approved" }, 409);
    const tx = rf.transactions;
    if (tx.gateway === "bank_transfer") return json(req, { error: "Bank transfer refunds are paid by accounts from the bank and then marked processed" }, 400);
    const g = await gateway(db, tx.gateway);
    let gatewayId = "";
    if (tx.gateway === "razorpay") {
      const r = await fetch(`${RAZORPAY_API}/payments/${tx.gateway_payment_id}/refund`, {
        method: "POST", headers: { "content-type": "application/json", authorization: "Basic " + btoa(`${g.public_key_id}:${env(g.secret_ref!)}`) },
        body: JSON.stringify({ amount: Math.round(rf.amount * 100), notes: { refund: String(rf.id) } }),
      });
      const o = await r.json(); if (!r.ok) throw new Error("gateway refund failed"); gatewayId = o.id;
    } else if (tx.gateway === "cashfree") {
      gatewayId = `RF-${rf.id}`;
      const r = await fetch(`${cashfreeApi(g.environment)}/orders/${tx.gateway_order_id}/refunds`, {
        method: "POST", headers: { "content-type": "application/json", "x-client-id": g.public_key_id!, "x-client-secret": env(g.secret_ref!), "x-api-version": CASHFREE_VERSION },
        body: JSON.stringify({ refund_amount: Number(rf.amount), refund_id: gatewayId, refund_note: rf.reason?.slice(0, 100) }),
      });
      if (!r.ok) throw new Error("gateway refund failed");
    }
    await db.from("refunds").update({ status: "initiated", gateway_refund_id: gatewayId }).eq("id", rf.id).eq("status", "approved");
    await audit(db, "refund", String(rf.id), "initiated", { by: who.user.id, gateway: tx.gateway });
    return json(req, { ok: true, gateway_refund_id: gatewayId });
  } catch (_e) {
    return json(req, { error: "Refund could not be sent. Nothing was changed." }, 500);
  }
});
