# Webhooks that can't be faked or replayed

**Question:** How does a receiver know a webhook is genuine and fresh?

**Applied in:** signalpost

## Key ideas

- Sign the message id, timestamp and body with HMAC, and compare signatures in constant time.
- Reject old timestamps and remember recent message ids, so a captured request can't be replayed.
- When delivering, refuse URLs that point at internal addresses (SSRF) and retry with exponential backoff plus jitter.

## Read

- Standard Webhooks specification
- OWASP Server-Side Request Forgery Prevention Cheat Sheet
