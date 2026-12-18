# Spotting C2 beaconing

**Question:** How can you tell malware checking in from a normal client, without reading the payload?

**Applied in:** NetFlow Inspector

## Key ideas

- Beacons call the same destination at near-regular intervals, so the gaps between connections have low spread relative to their mean (a low coefficient of variation).
- Attackers add jitter, so a threshold on spread plus a minimum number of connections works better than exact periods.
- DNS tunnelling shows up differently: long, high-entropy subdomain labels and many unique names under one domain.

## Read

- MITRE ATT&CK T1071 (Application Layer Protocol) and T1071.004 (DNS)
