# Attacks on the local network

**Question:** Why does being on the same Wi-Fi as someone matter?

**Applied in:** shadowlan

## Key ideas

- ARP has no authentication, so a forged reply can make a victim send its traffic to the attacker; Dynamic ARP Inspection checks replies against DHCP bindings.
- SSL stripping downgrades a link to plain HTTP before TLS starts; HSTS, and preloading it, stop the browser from ever using HTTP.
- DNS cache poisoning races forged answers against the real one; random source ports make the guess far harder.

## Read

- D. Kaminsky, Black Ops 2008
- RFC 5452 (DNS resilience against forged answers)
- RFC 6797 (HSTS)
