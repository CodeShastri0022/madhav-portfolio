// X.509 certificate parsing, chain verification and audit.
// References: RFC 5280 (profile), RFC 6125 (host names), CA/Browser Forum Baseline Requirements.

import { Asn1Error, TAG, bigint, hex, integer, oid, parse, parseAll, string, time } from "./asn1.js";

export { Asn1Error };

export const OIDS = {
  "2.5.4.3": "CN", "2.5.4.6": "C", "2.5.4.7": "L", "2.5.4.8": "ST", "2.5.4.10": "O", "2.5.4.11": "OU",
  "2.5.4.5": "serialNumber", "2.5.4.97": "organizationIdentifier", "1.2.840.113549.1.9.1": "emailAddress",
  "0.9.2342.19200300.100.1.25": "DC", "2.5.4.15": "businessCategory", "1.3.6.1.4.1.311.60.2.1.3": "jurisdictionC",
  "1.2.840.113549.1.1.1": "rsaEncryption", "1.2.840.10045.2.1": "ecPublicKey", "1.3.101.112": "Ed25519", "1.3.101.113": "Ed448",
  "1.2.840.113549.1.1.4": "md5WithRSAEncryption", "1.2.840.113549.1.1.5": "sha1WithRSAEncryption",
  "1.2.840.113549.1.1.11": "sha256WithRSAEncryption", "1.2.840.113549.1.1.12": "sha384WithRSAEncryption",
  "1.2.840.113549.1.1.13": "sha512WithRSAEncryption", "1.2.840.113549.1.1.10": "rsassaPss",
  "1.2.840.10045.4.1": "ecdsa-with-SHA1", "1.2.840.10045.4.3.2": "ecdsa-with-SHA256",
  "1.2.840.10045.4.3.3": "ecdsa-with-SHA384", "1.2.840.10045.4.3.4": "ecdsa-with-SHA512",
  "1.2.840.10045.3.1.7": "P-256", "1.3.132.0.34": "P-384", "1.3.132.0.35": "P-521", "1.3.132.0.10": "secp256k1",
  "2.5.29.14": "subjectKeyIdentifier", "2.5.29.15": "keyUsage", "2.5.29.17": "subjectAltName",
  "2.5.29.19": "basicConstraints", "2.5.29.31": "cRLDistributionPoints", "2.5.29.32": "certificatePolicies",
  "2.5.29.35": "authorityKeyIdentifier", "2.5.29.37": "extKeyUsage", "1.3.6.1.5.5.7.1.1": "authorityInfoAccess",
  "1.3.6.1.4.1.11129.2.4.2": "signedCertificateTimestamps", "2.5.29.30": "nameConstraints",
  "1.3.6.1.5.5.7.3.1": "serverAuth", "1.3.6.1.5.5.7.3.2": "clientAuth", "1.3.6.1.5.5.7.3.3": "codeSigning",
  "1.3.6.1.5.5.7.3.4": "emailProtection", "1.3.6.1.5.5.7.3.8": "timeStamping", "1.3.6.1.5.5.7.3.9": "OCSPSigning",
  "2.5.29.37.0": "anyExtendedKeyUsage", "1.3.6.1.5.5.7.48.1": "OCSP", "1.3.6.1.5.5.7.48.2": "caIssuers",
  "2.23.140.1.2.1": "DV", "2.23.140.1.2.2": "OV", "2.23.140.1.2.3": "IV", "2.23.140.1.1": "EV",
};
const name = (o) => OIDS[o] || o;

const KEY_USAGE = ["digitalSignature", "nonRepudiation", "keyEncipherment", "dataEncipherment", "keyAgreement", "keyCertSign", "cRLSign", "encipherOnly", "decipherOnly"];

/** Extracts every DER certificate from PEM text (or returns the bytes if they already look like DER). */
export function readCertificates(input) {
  if (input instanceof Uint8Array && input[0] === 0x30) return [input];
  const text = input instanceof Uint8Array ? new TextDecoder("latin1").decode(input) : String(input);
  const out = [];
  const re = /-----BEGIN CERTIFICATE-----([\s\S]*?)-----END CERTIFICATE-----/g;
  let m;
  while ((m = re.exec(text))) {
    const b64 = m[1].replace(/\s+/g, "");
    if (!/^[A-Za-z0-9+/=]+$/.test(b64)) throw new Asn1Error("certificate block is not valid base64");
    out.push(Uint8Array.from(atob(b64), (c) => c.charCodeAt(0)));
  }
  if (!out.length) {
    if (/-----BEGIN [A-Z ]*PRIVATE KEY-----/.test(text)) throw new Asn1Error("this is a PRIVATE KEY; never paste private keys into any website. Paste the certificate instead.");
    throw new Asn1Error("no -----BEGIN CERTIFICATE----- block found");
  }
  return out;
}

function dn(node) {
  const parts = [];
  for (const rdn of node.children) for (const atv of rdn.children) {
    parts.push({ type: name(oid(atv.children[0])), value: string(atv.children[1]) });
  }
  return { parts, text: parts.map((p) => `${p.type}=${p.value}`).join(", ") };
}

function algorithm(node) {
  const o = oid(node.children[0]);
  return { oid: o, name: name(o), params: node.children[1] };
}

function publicKey(spki) {
  const alg = algorithm(spki.children[0]);
  const bits = spki.children[1].bytes.subarray(1); // drop the unused-bits byte
  const info = { algorithm: alg.name, der: spki.raw };
  if (alg.name === "rsaEncryption") {
    const seq = parseAll(bits);
    const n = integer(seq.children[0]);
    info.bits = n.length * 8 - Math.clz32(n[0]) + 24;
    info.exponent = Number(bigint(seq.children[1]));
    info.modulus = hex(n);
  } else if (alg.name === "ecPublicKey") {
    info.curve = alg.params?.tag === TAG.OID ? name(oid(alg.params)) : "explicit parameters";
    info.bits = { "P-256": 256, "P-384": 384, "P-521": 521, secp256k1: 256 }[info.curve];
  } else if (alg.name === "Ed25519") info.bits = 256;
  return info;
}

function generalNames(node) {
  return node.children.map((g) => {
    const t = g.number;
    if (t === 2) return { type: "DNS", value: new TextDecoder().decode(g.bytes) };
    if (t === 1) return { type: "email", value: new TextDecoder().decode(g.bytes) };
    if (t === 6) return { type: "URI", value: new TextDecoder().decode(g.bytes) };
    if (t === 7) {
      const b = g.bytes;
      const v = b.length === 4 ? Array.from(b).join(".") : Array.from({ length: b.length / 2 }, (_, i) => ((b[2 * i] << 8) | b[2 * i + 1]).toString(16)).join(":");
      return { type: "IP", value: v };
    }
    if (t === 4) return { type: "dirName", value: dn(parse(g.bytes)).text };
    return { type: `[${t}]`, value: hex(g.bytes) };
  });
}

function extension(o, value) {
  const v = parseAll(value);
  switch (name(o)) {
    case "basicConstraints": {
      const c = v.children || [];
      const ca = c[0]?.tag === TAG.BOOLEAN ? c[0].bytes[0] !== 0 : false;
      const lenNode = c.find((x) => x.tag === TAG.INTEGER);
      return { ca, pathLen: lenNode ? Number(bigint(lenNode)) : null };
    }
    case "keyUsage": {
      const unused = v.bytes[0];
      const bits = [];
      for (let i = 0; i < (v.bytes.length - 1) * 8 - unused; i++) if (v.bytes[1 + (i >> 3)] & (0x80 >> (i & 7))) bits.push(KEY_USAGE[i]);
      return bits;
    }
    case "extKeyUsage": return v.children.map((x) => name(oid(x)));
    case "subjectAltName": return generalNames(v);
    case "subjectKeyIdentifier": return hex(v.bytes, ":");
    case "authorityKeyIdentifier": {
      const k = v.children.find((x) => x.cls === 2 && x.number === 0);
      return k ? hex(k.bytes, ":") : null;
    }
    case "authorityInfoAccess":
      return v.children.map((ad) => ({ method: name(oid(ad.children[0])), uri: new TextDecoder().decode(ad.children[1].bytes) }));
    case "cRLDistributionPoints": {
      const uris = [];
      const walk = (n) => { if (n.cls === 2 && n.number === 6 && !n.constructed) uris.push(new TextDecoder().decode(n.bytes)); (n.children || []).forEach(walk); };
      walk(v);
      return uris;
    }
    case "certificatePolicies": return v.children.map((p) => name(oid(p.children[0])));
    case "signedCertificateTimestamps": return "present";
    default: return null;
  }
}

/** Parses one DER certificate. */
export function parseCertificate(der) {
  const root = parseAll(der);
  if (root.tag !== TAG.SEQUENCE || root.children.length !== 3) throw new Asn1Error("not an X.509 certificate (expected a 3-part SEQUENCE)");
  const [tbs, sigAlg, sigVal] = root.children;
  let i = 0;
  const f = tbs.children;
  let version = 1;
  if (f[0].cls === 2 && f[0].number === 0) { version = Number(bigint(f[0].children[0])) + 1; i++; }
  const serial = hex(f[i++].bytes, ":");
  const innerSig = algorithm(f[i++]);
  const issuer = dn(f[i++]);
  const validity = f[i++];
  const subject = dn(f[i++]);
  const spki = f[i++];
  const extensions = {};
  const extList = [];
  for (; i < f.length; i++) {
    if (f[i].cls === 2 && f[i].number === 3) {
      for (const e of f[i].children[0].children) {
        const o = oid(e.children[0]);
        const critical = e.children[1].tag === TAG.BOOLEAN ? e.children[1].bytes[0] !== 0 : false;
        const valueNode = e.children[e.children.length - 1];
        let value = null;
        try { value = extension(o, valueNode.bytes); } catch { value = "unparsed"; }
        extensions[name(o)] = value;
        extList.push({ oid: o, name: name(o), critical, value });
      }
    }
  }
  const sig = algorithm(sigAlg);
  return {
    der, version, serial, issuer, subject,
    notBefore: time(validity.children[0]), notAfter: time(validity.children[1]),
    publicKey: publicKey(spki),
    signatureAlgorithm: sig.name, signatureAlgorithmOid: sig.oid, innerSignatureAlgorithmOid: innerSig.oid,
    tbs: tbs.raw, signature: sigVal.bytes.subarray(1),
    extensions, extList,
    selfIssued: issuer.text === subject.text,
  };
}

export async function fingerprint(der, alg = "SHA-256") {
  return hex(new Uint8Array(await globalThis.crypto.subtle.digest(alg, der)), ":").toUpperCase();
}

// ECDSA signatures in X.509 are DER SEQUENCE{r, s}; Web Crypto wants r||s, each padded to the curve size.
function ecdsaDerToRaw(sig, size) {
  const seq = parseAll(sig);
  const pad = (n) => { const b = integer(n); if (b.length > size) throw new Asn1Error("ECDSA integer too long"); const o = new Uint8Array(size); o.set(b, size - b.length); return o; };
  const out = new Uint8Array(size * 2);
  out.set(pad(seq.children[0]), 0);
  out.set(pad(seq.children[1]), size);
  return out;
}

const SIG = {
  "1.2.840.113549.1.1.11": ["RSASSA-PKCS1-v1_5", "SHA-256"], "1.2.840.113549.1.1.12": ["RSASSA-PKCS1-v1_5", "SHA-384"],
  "1.2.840.113549.1.1.13": ["RSASSA-PKCS1-v1_5", "SHA-512"], "1.2.840.113549.1.1.5": ["RSASSA-PKCS1-v1_5", "SHA-1"],
  "1.2.840.10045.4.3.2": ["ECDSA", "SHA-256"], "1.2.840.10045.4.3.3": ["ECDSA", "SHA-384"], "1.2.840.10045.4.3.4": ["ECDSA", "SHA-512"],
};

/** Checks that `cert` was signed by `issuer`'s key. Returns {ok, reason}. */
export async function verifySignature(cert, issuer) {
  const s = SIG[cert.signatureAlgorithmOid];
  if (!s) return { ok: null, reason: `signature algorithm ${cert.signatureAlgorithm} is not checked by this tool` };
  const subtle = globalThis.crypto.subtle;
  const pk = issuer.publicKey;
  try {
    if (s[0] === "ECDSA") {
      if (pk.algorithm !== "ecPublicKey") return { ok: false, reason: "issuer key is not an EC key" };
      const size = Math.ceil(pk.bits / 8);
      const key = await subtle.importKey("spki", pk.der, { name: "ECDSA", namedCurve: pk.curve }, false, ["verify"]);
      const ok = await subtle.verify({ name: "ECDSA", hash: s[1] }, key, ecdsaDerToRaw(cert.signature, size), cert.tbs);
      return { ok, reason: ok ? "signature valid" : "signature does not match the issuer's key" };
    }
    if (pk.algorithm !== "rsaEncryption") return { ok: false, reason: "issuer key is not an RSA key" };
    const key = await subtle.importKey("spki", pk.der, { name: s[0], hash: s[1] }, false, ["verify"]);
    const ok = await subtle.verify(s[0], key, cert.signature, cert.tbs);
    return { ok, reason: ok ? "signature valid" : "signature does not match the issuer's key" };
  } catch (e) {
    return { ok: null, reason: `could not check: ${e.message || e.name}` };
  }
}

/** RFC 6125 style host name match: exact, or a single left-most wildcard label. */
export function hostMatches(pattern, host) {
  const p = pattern.toLowerCase().replace(/\.$/, "");
  const h = host.toLowerCase().replace(/\.$/, "");
  if (p === h) return true;
  if (!p.startsWith("*.")) return false;
  const rest = p.slice(2);
  const i = h.indexOf(".");
  return i > 0 && h.slice(i + 1) === rest && rest.includes(".");
}

const DAY = 86400000;

/**
 * Audits a chain (leaf first). Returns {certs, links, findings}.
 * `now` is a Date; `hostname` is optional.
 */
export async function analyseChain(ders, { now = new Date(), hostname = "" } = {}) {
  const certs = ders.map(parseCertificate);
  const findings = [];
  const add = (severity, cert, title, detail) => findings.push({ severity, cert, title, detail });
  const links = [];

  for (let i = 0; i < certs.length; i++) {
    const c = certs[i];
    const label = i === 0 ? "leaf" : `cert ${i + 1}`;
    const isCA = c.extensions.basicConstraints?.ca === true;
    if (c.notAfter < now) add("critical", i, "Expired", `${label} expired on ${c.notAfter.toISOString().slice(0, 10)}.`);
    else if (c.notAfter - now < 30 * DAY) add("medium", i, "Expires soon", `${label} expires in ${Math.ceil((c.notAfter - now) / DAY)} days.`);
    if (c.notBefore > now) add("high", i, "Not yet valid", `${label} becomes valid on ${c.notBefore.toISOString().slice(0, 10)}.`);
    const pk = c.publicKey;
    if (pk.algorithm === "rsaEncryption") {
      if (pk.bits < 2048) add("high", i, "Weak RSA key", `${pk.bits}-bit RSA; 2048 bits is the minimum.`);
      if (pk.exponent !== 65537) add("low", i, "Unusual RSA exponent", `e = ${pk.exponent}; 65537 is standard.`);
    }
    if (/md5|sha1|SHA1/.test(c.signatureAlgorithm) && !(i === certs.length - 1 && c.selfIssued && certs.length > 1)) {
      add("high", i, "Weak signature hash", `${label} is signed with ${c.signatureAlgorithm}; SHA-1 and MD5 collisions are practical.`);
    }
    if (c.innerSignatureAlgorithmOid !== c.signatureAlgorithmOid) add("high", i, "Signature algorithm mismatch", "The inner and outer signature algorithms differ (RFC 5280 4.1.1.2).");
    if (c.version !== 3) add("medium", i, `X.509 version ${c.version}`, "Version 3 is required for extensions.");
    if (i === 0) {
      const sans = (c.extensions.subjectAltName || []).filter((n) => n.type === "DNS" || n.type === "IP");
      if (!sans.length) add("high", 0, "No subject alternative names", "Browsers ignore the CN; a server certificate needs DNS or IP SANs.");
      if (isCA) add("high", 0, "Leaf is a CA certificate", "basicConstraints CA:TRUE on an end-entity certificate.");
      const days = (c.notAfter - c.notBefore) / DAY;
      if (days > 398 && !isCA) add("medium", 0, "Validity over 398 days", `${Math.round(days)} days; public TLS certificates are capped at 398.`);
      const eku = c.extensions.extKeyUsage;
      if (eku && !eku.includes("serverAuth") && !eku.includes("anyExtendedKeyUsage")) add("medium", 0, "Not valid for TLS servers", `extKeyUsage is ${eku.join(", ")}.`);
      if (sans.some((n) => n.value.startsWith("*."))) add("info", 0, "Wildcard certificate", "One key covers every host at that level; a leak exposes all of them.");
      if (hostname) {
        const ok = sans.some((n) => (n.type === "DNS" ? hostMatches(n.value, hostname) : n.value === hostname));
        add(ok ? "info" : "critical", 0, ok ? "Host name matches" : "Host name does not match", ok ? `${hostname} is covered by the SANs.` : `${hostname} is not in ${sans.map((n) => n.value).join(", ") || "any SAN"}.`);
      }
      if (c.selfIssued && certs.length === 1) add("high", 0, "Self-signed", "No public CA vouches for this certificate; clients will reject it unless it is pinned.");
    } else {
      if (!isCA) add("critical", i, "Issuer is not a CA", `${label} lacks basicConstraints CA:TRUE but sits above another certificate.`);
      const ku = c.extensions.keyUsage;
      if (ku && !ku.includes("keyCertSign")) add("high", i, "Issuer cannot sign certificates", "keyUsage lacks keyCertSign.");
    }
  }

  for (let i = 0; i + 1 < certs.length; i++) {
    const child = certs[i], parent = certs[i + 1];
    const nameOk = child.issuer.text === parent.subject.text;
    const aki = child.extensions.authorityKeyIdentifier, ski = parent.extensions.subjectKeyIdentifier;
    const keyIdOk = aki && ski ? aki === ski : null;
    const sig = await verifySignature(child, parent);
    links.push({ from: i, to: i + 1, nameOk, keyIdOk, signature: sig });
    if (!nameOk) add("critical", i, "Chain out of order", `cert ${i + 1}'s issuer is not cert ${i + 2}'s subject.`);
    if (keyIdOk === false) add("high", i, "Key identifier mismatch", "authorityKeyIdentifier does not match the next certificate's subjectKeyIdentifier.");
    if (sig.ok === false) add("critical", i, "Bad signature", `cert ${i + 1} was not signed by cert ${i + 2}: ${sig.reason}.`);
  }
  const top = certs[certs.length - 1];
  if (top && top.selfIssued && certs.length > 1) {
    const sig = await verifySignature(top, top);
    links.push({ from: certs.length - 1, to: certs.length - 1, nameOk: true, keyIdOk: null, signature: sig });
    add("info", certs.length - 1, "Root included", "Servers normally leave the root out; clients already trust it.");
  } else if (top && certs.length > 1) {
    add("info", certs.length - 1, "Chain ends at an intermediate", "The root is expected to be in the client's trust store.");
  }
  const rank = { critical: 0, high: 1, medium: 2, low: 3, info: 4 };
  findings.sort((a, b) => rank[a.severity] - rank[b.severity] || a.cert - b.cert);
  return { certs, links, findings };
}
