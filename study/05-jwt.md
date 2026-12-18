# Why JWTs go wrong

**Question:** Which JWT bugs are the verifier's fault rather than the token's?

**Applied in:** JWT Attack Lab

## Key ideas

- Never let the token's header choose the algorithm or the key: pin the expected algorithm on the server.
- Algorithm confusion: if a verifier accepts HS256 with an RSA public key as the HMAC secret, anyone holding the public key can forge tokens.
- Always check exp, iss and aud, and use long random HMAC secrets: short ones fall to a dictionary.

## Read

- RFC 7519 (JSON Web Token)
- RFC 8725 (JWT Best Current Practices)
