// Customer starts paying an APPROVED payment request. The amount always comes
// from the database, never from the browser. Returns what the hosted checkout needs.
import { admin, cors, env, gateway, json, RAZORPAY_API, cashfreeApi, CASHFREE_VERSION, audit } from "../_shared/common.ts";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: cors(req) });
  if (req.method !== "POST") return json(req, { error: "Method not allowed" }, 405);
  try {
    const { token, provider } = await req.json();
    if (typeof token !== "string" || !/^[0-9a-f-]{36}$/i.test(token)) return json(req, { error: "Invalid link" }, 400);
    const db = admin();
    const { data: pr } = await db.from("payment_requests").select("*, orders!inner(ref, enquiry_id)").eq("pay_token", token).maybeSingle();
    if (!pr || pr.status !== "link_issued") return json(req, { error: "This payment link is not active" }, 404);
    if (pr.due_date && new Date(pr.due_date + "T23:59:59+05:30") < new Date()) return json(req, { error: "This payment link has expired. Please contact the team." }, 410);
    if (!pr.methods.includes(provider)) return json(req, { error: "This payment method is not offered for this request" }, 400);
    const g = await gateway(db, provider);
    if (!g.enabled || g.integration_status === "not_connected" || !g.secret_ref || !g.public_key_id) return json(req, { error: "This payment method is not available right now" }, 503);
    if ((g.min_amount && pr.amount < g.min_amount) || (g.max_amount && pr.amount > g.max_amount)) return json(req, { error: "Amount outside this method's limit" }, 400);

    // Reuse an open gateway order for this request instead of creating duplicates.
    const { data: open } = await db.from("transactions").select("*").eq("payment_request_id", pr.id).eq("gateway", provider).eq("status", "created").maybeSingle();
    if (open?.gateway_order_id && provider === "razorpay") return json(req, { provider, key_id: g.public_key_id, order_id: open.gateway_order_id, amount: Math.round(pr.amount * 100), currency: pr.currency, name: "Takoyama Plant Science", ref: pr.ref });

    if (provider === "razorpay") {
      const r = await fetch(`${RAZORPAY_API}/orders`, {
        method: "POST",
        headers: { "content-type": "application/json", authorization: "Basic " + btoa(`${g.public_key_id}:${env(g.secret_ref)}`) },
        body: JSON.stringify({ amount: Math.round(pr.amount * 100), currency: pr.currency, receipt: pr.ref, notes: { payment_ref: pr.ref, order_ref: pr.orders.ref } }),
      });
      const o = await r.json();
      if (!r.ok) { await audit(db, "payment_request", String(pr.id), "gateway_order_failed", { provider, status: r.status }); return json(req, { error: "Could not start payment. Please try again." }, 502); }
      await db.from("transactions").insert({ payment_request_id: pr.id, gateway: "razorpay", gateway_order_id: o.id, amount: pr.amount, currency: pr.currency, status: "created" });
      return json(req, { provider, key_id: g.public_key_id, order_id: o.id, amount: o.amount, currency: o.currency, name: "Takoyama Plant Science", ref: pr.ref });
    }

    if (provider === "cashfree") {
      const orderId = `${pr.ref}-${crypto.randomUUID().slice(0, 8)}`;
      const { data: enq } = await db.from("enquiries").select("mobile, name").eq("id", pr.orders.enquiry_id).maybeSingle();
      const r = await fetch(`${cashfreeApi(g.environment)}/orders`, {
        method: "POST",
        headers: { "content-type": "application/json", "x-client-id": g.public_key_id, "x-client-secret": env(g.secret_ref), "x-api-version": CASHFREE_VERSION },
        body: JSON.stringify({
          order_id: orderId, order_amount: Number(pr.amount), order_currency: pr.currency,
          customer_details: { customer_id: `enq-${pr.orders.enquiry_id ?? pr.id}`, customer_phone: (enq?.mobile ?? "").replace(/\D/g, "").slice(-10) || "9999999999", customer_name: enq?.name },
          order_meta: { return_url: `${env("PUBLIC_SITE_URL")}/pay/?t=${token}&from=cashfree` },
          order_note: pr.ref,
        }),
      });
      const o = await r.json();
      if (!r.ok) { await audit(db, "payment_request", String(pr.id), "gateway_order_failed", { provider, status: r.status }); return json(req, { error: "Could not start payment. Please try again." }, 502); }
      await db.from("transactions").insert({ payment_request_id: pr.id, gateway: "cashfree", gateway_order_id: orderId, amount: pr.amount, currency: pr.currency, status: "created" });
      return json(req, { provider, mode: g.environment, payment_session_id: o.payment_session_id, ref: pr.ref });
    }
    return json(req, { error: "Gateway not integrated yet" }, 501);
  } catch (_e) {
    return json(req, { error: "Something went wrong. No money has been taken." }, 500);
  }
});
