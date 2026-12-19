// Cashfree -> Takoyama. Signature = base64(HMAC-SHA256(timestamp + rawBody, secret key)).
import { admin, env, gateway, hmac, toB64, safeEqual, firstTime, settleCaptured, audit } from "../_shared/common.ts";

Deno.serve(async (req) => {
  if (req.method !== "POST") return new Response("no", { status: 405 });
  const raw = await req.text();
  const db = admin();
  const g = await gateway(db, "cashfree");
  const ts = req.headers.get("x-webhook-timestamp") ?? "";
  const sig = req.headers.get("x-webhook-signature") ?? "";
  const expected = toB64(await hmac(env(g.webhook_secret_ref ?? "CASHFREE_SECRET_KEY"), ts + raw));
  // Reject stale deliveries (replay window 10 minutes).
  const age = Math.abs(Date.now() - Number(ts));
  if (!sig || !ts || !safeEqual(sig, expected) || !(age < 10 * 60 * 1000)) {
    await audit(db, "webhook", "cashfree", "signature_rejected", null);
    return new Response("bad signature", { status: 401 });
  }
  const evt = JSON.parse(raw);
  const pay = evt.data?.payment, order = evt.data?.order;
  const eventId = `${evt.type}:${pay?.cf_payment_id ?? order?.order_id}`;
  if (!(await firstTime(db, "cashfree", eventId, evt.type))) return new Response("duplicate ignored", { status: 200 });

  let result = "ignored";
  if (evt.type === "PAYMENT_SUCCESS_WEBHOOK" && pay?.payment_status === "SUCCESS") {
    result = await settleCaptured(db, { gateway: "cashfree", orderId: order.order_id, paymentId: String(pay.cf_payment_id), amount: Number(pay.payment_amount), currency: pay.payment_currency ?? order.order_currency, method: pay.payment_group, via: "webhook" });
  } else if (evt.type === "PAYMENT_FAILED_WEBHOOK") {
    await db.from("transactions").update({ status: "failed" }).eq("gateway", "cashfree").eq("gateway_order_id", order?.order_id).eq("verified", false);
    result = "failed_recorded";
  } else if (evt.type === "REFUND_STATUS_WEBHOOK") {
    const r = evt.data?.refund;
    if (r?.refund_id) { await db.from("refunds").update({ status: r.refund_status === "SUCCESS" ? "processed" : r.refund_status === "CANCELLED" ? "failed" : "initiated" }).eq("gateway_refund_id", r.refund_id); result = "refund_update"; }
  }
  await db.from("webhook_events").update({ processed: true, result }).eq("provider", "cashfree").eq("event_id", eventId);
  return new Response("ok", { status: 200 });
});
