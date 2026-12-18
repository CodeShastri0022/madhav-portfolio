# Prompt injection and layered defence

**Question:** Can an LLM be taught to ignore instructions hidden in the data it reads?

**Applied in:** LLM Security Gateway

## Key ideas

- Not reliably: the model sees instructions and data as the same kind of text, so injection can be typed directly or planted in a document (indirect).
- Spotlighting marks untrusted text and tells the model it is data. It lowers the success rate but doesn't remove it.
- So the hard guarantees go where the model can't be talked round: tool permissions, where each argument came from, and checks on what leaves.

## Read

- OWASP Top 10 for LLM Applications (2025)
- K. Hines et al., Defending Against Indirect Prompt Injection Attacks With Spotlighting (2024)
