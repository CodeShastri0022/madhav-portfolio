# How a capture file is laid out

**Question:** What is actually inside a .pcap or .pcapng file, byte by byte?

**Applied in:** NetFlow Inspector

## Key ideas

- Classic pcap is one global header (magic number, which also gives the byte order, then link type and snap length) followed by a record header and the raw bytes for each packet.
- pcapng is made of typed blocks (Section Header, Interface Description, Enhanced Packet), so a single file can hold several interfaces and comments.
- Timestamps can be in microseconds or nanoseconds; the magic number or the interface options say which.

## Read

- IETF draft: PCAP Capture File Format (draft-ietf-opsawg-pcap)
- IETF draft: PCAP Now Generic (draft-ietf-opsawg-pcapng)
