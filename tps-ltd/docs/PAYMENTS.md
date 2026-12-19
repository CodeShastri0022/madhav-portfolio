# Payments: setup and flow

Status: **setup pending**. The payment page (https://codeshastri0022.github.io/madhav-portfolio/tps-ltd/pay/) and the dashboard are built; no gateway is connected, so no money can be taken until the owner completes the steps below.

## Flow (nothing is automatic)

1. Customer sends an enquiry or bulk / on-demand request → reference `TPS-…`.
2. Sales prepares a quotation in the dashboard → goes to the **Approval centre**.
3. Approved quotation → order created → sales may **recommend an advance** (amount, %, reason, deadline, methods).
4. Owner / authorised management approves the advance (MFA, not the same person).
5. Only then a payment link `…/pay/?t=<token>` is created. Share it with the customer (template: "Payment link (after approval)" in the dashboard's Reach plan page).
6. Customer pays on the provider's hosted page. The signed webhook marks the transaction **captured**; the request becomes *paid – verification pending*.
7. Accounts verifies (provider status or bank statement). Then the order can be confirmed.

## Costs to expect

- Razorpay standard plan: 2% per successful domestic payment + 18% GST on the fee (2.36% in all), ₹0 setup and yearly fee (razorpay.com/pricing, checked 19 Dec 2026).
- Bank transfer (NEFT / RTGS / IMPS): no gateway fee. Large B2B advances are usually cheaper this way.

## Switching on a gateway (owner only, with MFA)

Prerequisites: Supabase connected (`docs/SUPABASE-SETUP.md`), Razorpay (or Cashfree) account with KYC done, Supabase CLI installed by whoever deploys.

```bash
supabase link --project-ref <ref>
supabase secrets set RAZORPAY_KEY_SECRET=... RAZORPAY_WEBHOOK_SECRET=... \
  CASHFREE_SECRET_KEY=... ALLOWED_ORIGINS=https://codeshastri0022.github.io \
  PUBLIC_SITE_URL=https://codeshastri0022.github.io/madhav-portfolio/tps-ltd
supabase functions deploy create-checkout razorpay-webhook cashfree-webhook initiate-refund gateway-test
```

After a custom domain is connected, set `ALLOWED_ORIGINS` and `PUBLIC_SITE_URL` to the new address and redeploy (see `docs/CUSTOM-DOMAIN.md`).

Webhook URLs to paste in the provider dashboards:

- Razorpay: `https://<ref>.supabase.co/functions/v1/razorpay-webhook` (events: payment.captured, payment.failed, refund.processed, refund.failed)
- Cashfree: `https://<ref>.supabase.co/functions/v1/cashfree-webhook` (payment success / failed / user dropped, refund)

Then in **Payment control centre**: enter the public key id → **Test connection** → enable. Changing sandbox ↔ production resets the test and disables the gateway until it is tested again.

Secrets go only into Supabase secrets. Never commit a key, secret or webhook secret to this repository.

PayU and CCAvenue are listed but not integrated; they stay disabled until built and tested. Bank transfer shows the account from **Settings → bank_details** only when enabled.

## Sandbox test checklist

success · failure · customer closes checkout · duplicate webhook · bad signature · late webhook after browser success ·
refund (full and partial) · expired link · wrong amount · bank transfer recorded and verified by two different people.
