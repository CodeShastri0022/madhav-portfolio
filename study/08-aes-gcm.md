# AES-GCM and the forbidden nonce

**Question:** Why is reusing a nonce with AES-GCM so much worse than with other modes?

**Applied in:** Crypto Workbench

## Key ideas

- GCM encrypts with a counter-mode keystream and authenticates with GHASH, a polynomial over GF(2^128) keyed by H.
- Two messages under the same nonce share keystream (leaking the XOR of plaintexts) and give two equations in H, so H can be solved for.
- With H known an attacker can forge valid tags for messages of their choice.

## Read

- NIST SP 800-38D (GCM)
- A. Joux, Authentication Failures in NIST version of GCM (2006)
