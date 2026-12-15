// Minimal DER (ASN.1 Distinguished Encoding Rules) reader, written for X.509.
// Reference: ITU-T X.690. Only definite lengths are accepted, as DER requires.

export class Asn1Error extends Error {}

export const TAG = {
  BOOLEAN: 0x01, INTEGER: 0x02, BIT_STRING: 0x03, OCTET_STRING: 0x04, NULL: 0x05, OID: 0x06,
  UTF8: 0x0c, SEQUENCE: 0x30, SET: 0x31, PRINTABLE: 0x13, T61: 0x14, IA5: 0x16,
  UTC_TIME: 0x17, GENERALIZED_TIME: 0x18, UNIVERSAL: 0x1c, BMP: 0x1e,
};

/** Parses one TLV at `offset`. Returns {tag, cls, constructed, number, start, header, length, end, bytes, children?}. */
export function parse(bytes, offset = 0, depth = 0) {
  if (depth > 64) throw new Asn1Error("nesting too deep");
  if (offset + 2 > bytes.length) throw new Asn1Error(`truncated element at byte ${offset}`);
  const tag = bytes[offset];
  if ((tag & 0x1f) === 0x1f) throw new Asn1Error(`high tag numbers are not used in X.509 (byte ${offset})`);
  let pos = offset + 1;
  let length = bytes[pos++];
  if (length === 0x80) throw new Asn1Error("indefinite length is not allowed in DER");
  if (length & 0x80) {
    const n = length & 0x7f;
    if (n > 4) throw new Asn1Error(`length field of ${n} bytes is too large`);
    if (pos + n > bytes.length) throw new Asn1Error("truncated length");
    length = 0;
    for (let i = 0; i < n; i++) length = length * 256 + bytes[pos++];
  }
  const end = pos + length;
  if (end > bytes.length) throw new Asn1Error(`element at byte ${offset} runs past the end of the data`);
  const node = {
    tag, cls: tag >> 6, constructed: Boolean(tag & 0x20), number: tag & 0x1f,
    start: offset, header: pos - offset, length, end, bytes: bytes.subarray(pos, end), raw: bytes.subarray(offset, end),
  };
  if (node.constructed) {
    node.children = [];
    let p = pos;
    while (p < end) {
      const child = parse(bytes, p, depth + 1);
      if (child.end > end) throw new Asn1Error("child element overruns its parent");
      node.children.push(child);
      p = child.end;
    }
  }
  return node;
}

export function parseAll(bytes) {
  const root = parse(bytes, 0);
  if (root.end !== bytes.length) throw new Asn1Error(`${bytes.length - root.end} trailing bytes after the certificate`);
  return root;
}

export function oid(node) {
  const b = node.bytes;
  if (!b.length) throw new Asn1Error("empty OID");
  const out = [];
  let v = 0n;
  for (let i = 0; i < b.length; i++) {
    v = (v << 7n) | BigInt(b[i] & 0x7f);
    if (!(b[i] & 0x80)) {
      if (!out.length) {
        const first = v < 80n ? v / 40n : 2n;
        out.push(first, v - first * 40n);
      } else out.push(v);
      v = 0n;
    }
  }
  return out.join(".");
}

export function hex(bytes, sep = "") {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join(sep);
}

export function integer(node) {
  let b = node.bytes;
  const negative = b.length && b[0] & 0x80;
  if (negative) throw new Asn1Error("negative integers are not expected here");
  while (b.length > 1 && b[0] === 0) b = b.subarray(1);
  return b;
}

export function bigint(node) {
  return BigInt("0x" + (hex(integer(node)) || "0"));
}

export function string(node) {
  const b = node.bytes;
  switch (node.tag) {
    case TAG.UTF8: return new TextDecoder().decode(b);
    case TAG.BMP: {
      let s = "";
      for (let i = 0; i + 1 < b.length; i += 2) s += String.fromCharCode((b[i] << 8) | b[i + 1]);
      return s;
    }
    case TAG.UNIVERSAL: {
      let s = "";
      for (let i = 0; i + 3 < b.length; i += 4) s += String.fromCodePoint(((b[i] << 24) | (b[i + 1] << 16) | (b[i + 2] << 8) | b[i + 3]) >>> 0);
      return s;
    }
    default: return new TextDecoder("latin1").decode(b);
  }
}

export function time(node) {
  const s = new TextDecoder().decode(node.bytes);
  let m;
  if (node.tag === TAG.UTC_TIME && (m = /^(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})Z$/.exec(s))) {
    const yy = Number(m[1]);
    return new Date(Date.UTC(yy >= 50 ? 1900 + yy : 2000 + yy, m[2] - 1, m[3], m[4], m[5], m[6]));
  }
  if (node.tag === TAG.GENERALIZED_TIME && (m = /^(\d{4})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})Z$/.exec(s))) {
    return new Date(Date.UTC(m[1], m[2] - 1, m[3], m[4], m[5], m[6]));
  }
  throw new Asn1Error(`unsupported time format "${s}"`);
}
