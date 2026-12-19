// Shared helpers for Takoyama payment functions (Supabase Edge Functions, Deno).
// Secrets come only from `supabase secrets set ...`; nothing secret is in the repo.
import { createClient, type SupabaseClient } from "npm:@supabase/supabase-js@2.45.4";

export const env = (k: string): string => {
  const v = Deno.env.get(k);
  if (!v) throw new Error(`Missing secret ${k}`);
  return v;
};

// Service-role client: bypasses RLS, so it is used ONLY inside these functions.
export const admin = (): SupabaseClient =>
  createClient(env("SUPABASE_URL"), env("SUPABASE_SERVICE_ROLE_KEY"), { auth: { persistSession: false } });

// Allowed browser origins (comma separated), e.g. https://codeshastri0022.github.io
const origins = () => (Deno.env.get("ALLOWED_ORIGINS") ?? "").split(",").map((s) => s.trim()).filter(Boolean);
export const cors = (req: Request): Record<string, string> => {
  const o = req.headers.get("origin") ?? "";
  return origins().includes(o)
    ? { "access-control-allow-origin": o, "access-control-allow-headers": "authorization, content-type, apikey, x-client-info", "access-control-allow-methods": "POST, OPTIONS", vary: "origin" }
    : {};
};
export const json = (req: Request, body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", ...cors(req) } });

const enc = new TextEncoder();
export async function hmac(secret: string, msg: string): Promise<Uint8Array> {
  const key = await crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return new Uint8Array(await crypto.subtle.sign("HMAC", key, enc.encode(msg)));
}
export const toHex = (b: Uint8Array) => Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");
export const toB64 = (b: Uint8Array) => btoa(String.fromCharCode(...b));
// Constant-time comparison so signatures cannot be guessed byte by byte.
export function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let r = 0;
  for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}

export async function gateway(db: SupabaseClient, provider: string) {
  const { data, error } = await db.from("gateways").select("*").eq("provider", provider).single();
  if (error || !data) throw new Error("Unknown gateway");
  return data as { provider: string; enabled: boolean; environment: "sandbox" | "production"; public_key_id: string | null; secret_ref: string | null; webhook_secret_ref: string | null; integration_status: string; methods: string[]; min_amount: number | null; max_amount: number | null };
}

// Record a webhook event id once. Returns false if it was already seen (replay or duplicate).
export async function firstTime(db: SupabaseClient, provider: string, eventId: string, type: string): Promise<boolean> {
  const { error } = await db.from("webhook_events").insert({ provider, event_id: eventId, event_type: type });
  if (!error) return true;
  if (error.code === "23505") return false;
  throw error;
}

export async function audit(db: SupabaseClient, entity: string, id: string, action: string, detail: unknown) {
  await db.from("commerce_audit").insert({ entity, entity_id: id, action, detail, actor: null, actor_role: "system" });
}

// Mark a gateway payment as verified. Amount and currency must match what the database asked for.
export async function settleCaptured(db: SupabaseClient, p: { gateway: string; orderId: string; paymentId: string; amount: number; currency: string; method?: string; via: "webhook" | "gateway_api" }) {
  const { data: tx } = await db.from("transactions").select("*").eq("gateway", p.gateway).eq("gateway_order_id", p.orderId).maybeSingle();
  if (!tx) return "unknown_order";
  if (tx.verified) return "already_verified";
  const { data: pr } = await db.from("payment_requests").select("*").eq("id", tx.payment_request_id).single();
  if (Math.round(Number(tx.amount) * 100) !== Math.round(p.amount * 100) || p.currency !== tx.currency) {
    await db.from("transactions").update({ reconciliation_status: "exception", reconciliation_note: `Amount/currency mismatch: got ${p.amount} ${p.currency}` }).eq("id", tx.id);
    await audit(db, "transaction", String(tx.id), "amount_mismatch", p);
    return "mismatch";
  }
  await db.from("transactions").update({ gateway_payment_id: p.paymentId, status: "captured", method: p.method ?? null, verified: true, verified_via: p.via, verified_at: new Date().toISOString(), reconciliation_status: "matched" }).eq("id", tx.id);
  await db.from("payment_requests").update({ status: "verified", updated_at: new Date().toISOString() }).eq("id", pr.id);
  await db.from("orders").update({ status: "payment_verified", updated_at: new Date().toISOString() }).eq("id", pr.order_id);
  await audit(db, "transaction", String(tx.id), "gateway_payment_verified", { gateway: p.gateway, payment: p.paymentId });
  return "verified";
}

export const RAZORPAY_API = "https://api.razorpay.com/v1";
export const cashfreeApi = (envName: string) => envName === "production" ? "https://api.cashfree.com/pg" : "https://sandbox.cashfree.com/pg";
export const CASHFREE_VERSION = "2023-08-01";
