// Razorpay -> Takoyama. The ONLY place a Razorpay payment becomes "verified".
// Checks: HMAC-SHA256 signature over the raw body, one-time event id, amount match.
import { admin, env, gateway, hmac, toHex, safeEqual, firstTime, settleCaptured, audit } from "../_shared/common.ts";

Deno.serve(async (req) => {
  if (req.method !== "POST") return new Response("no", { status: 405 });
  const raw = await req.text();
  const db = admin();
  const g = await gateway(db, "razorpay");
  const sig = req.headers.get("x-razorpay-signature") ?? "";
  const expected = toHex(await hmac(env(g.webhook_secret_ref ?? "RAZORPAY_WEBHOOK_SECRET"), raw));
  if (!sig || !safeEqual(sig, expected)) {
    await audit(db, "webhook", "razorpay", "signature_rejected", null);
    return new Response("bad signature", { status: 401 });
  }
  const evt = JSON.parse(raw);
  const eventId = req.headers.get("x-razorpay-event-id") ?? `${evt.event}:${evt.payload?.payment?.entity?.id ?? evt.created_at}`;
  if (!(await firstTime(db, "razorpay", eventId, evt.event))) return new Response("duplicate ignored", { status: 200 });

  let result = "ignored";
  const p = evt.payload?.payment?.entity;
  if ((evt.event === "payment.captured" || evt.event === "order.paid") && p?.status === "captured") {
    result = await settleCaptured(db, { gateway: "razorpay", orderId: p.order_id, paymentId: p.id, amount: p.amount / 100, currency: p.currency, method: p.method, via: "webhook" });
  } else if (evt.event === "payment.failed" && p) {
    await db.from("transactions").update({ status: "failed" }).eq("gateway", "razorpay").eq("gateway_order_id", p.order_id).eq("verified", false);
    result = "failed_recorded";
  } else if (evt.event === "refund.processed") {
    const r = evt.payload?.refund?.entity;
    if (r?.id) { await db.from("refunds").update({ status: "processed" }).eq("gateway_refund_id", r.id); result = "refund_processed"; }
  }
  await db.from("webhook_events").update({ processed: true, result }).eq("provider", "razorpay").eq("event_id", eventId);
  return new Response("ok", { status: 200 });
});
