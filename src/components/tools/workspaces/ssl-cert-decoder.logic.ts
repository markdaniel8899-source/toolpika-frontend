/**
 * A small X.509 certificate reader.
 *
 * A certificate is a DER encoded ASN.1 structure, so the whole job is to walk
 * that structure and pull out the fields a person actually wants to read:
 * the subject, the issuer, the alternative names, the validity dates and the
 * public key.
 *
 * The parser is deliberately self contained. It does not verify signatures and
 * it never reaches the network, because the tool only reports what the
 * certificate says about itself.
 */

/* -------------------------------------------------------------------------- */
/* Base64 and PEM                                                              */
/* -------------------------------------------------------------------------- */

const BASE64_ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";

/** Decodes a base64 string into bytes without touching the DOM. */
export function decodeBase64(input: string): Uint8Array {
  const clean = input.replace(/[^A-Za-z0-9+/=]/gu, "");
  const output: number[] = [];
  let buffer = 0;
  let bits = 0;
  for (const char of clean) {
    if (char === "=") break;
    const index = BASE64_ALPHABET.indexOf(char);
    if (index < 0) continue;
    buffer = (buffer << 6) | index;
    bits += 6;
    if (bits >= 8) {
      bits -= 8;
      output.push((buffer >> bits) & 0xff);
      buffer &= (1 << bits) - 1;
    }
  }
  return new Uint8Array(output);
}

/** Pulls every PEM certificate block out of a pasted file. */
export function extractPemBlocks(text: string): string[] {
  const pattern = /-----BEGIN CERTIFICATE-----([\s\S]*?)-----END CERTIFICATE-----/gu;
  return [...text.matchAll(pattern)].map((match) => match[1].replace(/\s+/gu, ""));
}

/**
 * Turns pasted text into the DER bytes of a certificate.
 *
 * A PEM file carries the base64 payload between its header and footer. Some
 * tools copy the base64 body on its own, so a bare base64 blob is accepted as
 * well.
 */
export function certificateBytes(text: string): Uint8Array | null {
  const trimmed = text.trim();
  if (!trimmed) return null;
  const blocks = extractPemBlocks(trimmed);
  if (blocks.length > 0) return decodeBase64(blocks[0]);
  if (!/^[A-Za-z0-9+/=\s]+$/u.test(trimmed)) return null;
  return decodeBase64(trimmed);
}

/* -------------------------------------------------------------------------- */
/* A very small DER reader                                                     */
/* -------------------------------------------------------------------------- */

interface Tlv {
  /** The first tag byte, including the constructed bit. */
  tag: number;
  /** Where the value starts inside the source buffer. */
  contentStart: number;
  /** Where the value ends inside the source buffer. */
  contentEnd: number;
}

function readTlv(bytes: Uint8Array, offset: number): { node: Tlv; next: number } {
  if (offset >= bytes.length) throw new Error("Unexpected end of certificate data.");
  const tag = bytes[offset];
  let cursor = offset + 1;
  if (cursor >= bytes.length) throw new Error("Unexpected end of certificate data.");
  let length = bytes[cursor];
  cursor += 1;
  if (length & 0x80) {
    const count = length & 0x7f;
    if (count === 0 || count > 4) throw new Error("Unsupported certificate length encoding.");
    length = 0;
    for (let index = 0; index < count; index += 1) {
      if (cursor >= bytes.length) throw new Error("Unexpected end of certificate data.");
      length = length * 256 + bytes[cursor];
      cursor += 1;
    }
  }
  const contentStart = cursor;
  const contentEnd = contentStart + length;
  if (contentEnd > bytes.length) throw new Error("The certificate data is truncated.");
  return { node: { tag, contentStart, contentEnd }, next: contentEnd };
}

/** Reads the children of a constructed node. */
function childrenOf(bytes: Uint8Array, node: Tlv): Tlv[] {
  const output: Tlv[] = [];
  let cursor = node.contentStart;
  while (cursor < node.contentEnd) {
    const { node: child, next } = readTlv(bytes, cursor);
    output.push(child);
    cursor = next;
  }
  return output;
}

/** The raw value bytes of a node. */
function contentOf(bytes: Uint8Array, node: Tlv): Uint8Array {
  return bytes.subarray(node.contentStart, node.contentEnd);
}

/** Decodes an object identifier into its dotted form. */
export function decodeOid(bytes: Uint8Array): string {
  if (bytes.length === 0) return "";
  const parts: number[] = [];
  let value = 0;
  let first = true;
  for (const byte of bytes) {
    value = value * 128 + (byte & 0x7f);
    if ((byte & 0x80) === 0) {
      if (first) {
        const head = value < 40 ? 0 : value < 80 ? 1 : 2;
        parts.push(head, value - head * 40);
        first = false;
      } else {
        parts.push(value);
      }
      value = 0;
    }
  }
  return parts.join(".");
}

/* -------------------------------------------------------------------------- */
/* Name and time helpers                                                       */
/* -------------------------------------------------------------------------- */

const NAME_OIDS: Record<string, string> = {
  "2.5.4.3": "Common Name",
  "2.5.4.6": "Country",
  "2.5.4.7": "Locality",
  "2.5.4.8": "State",
  "2.5.4.9": "Street",
  "2.5.4.10": "Organisation",
  "2.5.4.11": "Organisational Unit",
  "2.5.4.5": "Serial Number",
  "2.5.4.4": "Surname",
  "2.5.4.42": "Given Name",
  "0.9.2342.19200300.100.1.25": "Domain Component",
  "1.2.840.113549.1.9.1": "Email Address",
};

export interface CertificateField {
  oid: string;
  name: string;
  value: string;
}

/** Decodes the text of a directory string. */
function decodeText(bytes: Uint8Array): string {
  const decoder = new TextDecoder("utf-8", { fatal: false });
  return decoder.decode(bytes).replace(/\0/gu, "").trim();
}

/** Reads an RDNSequence into a flat list of named fields. */
export function parseName(bytes: Uint8Array, node: Tlv): CertificateField[] {
  const fields: CertificateField[] = [];
  for (const set of childrenOf(bytes, node)) {
    for (const pair of childrenOf(bytes, set)) {
      const parts = childrenOf(bytes, pair);
      if (parts.length < 2) continue;
      const oid = decodeOid(contentOf(bytes, parts[0]));
      fields.push({
        oid,
        name: NAME_OIDS[oid] ?? `Attribute ${oid}`,
        value: decodeText(contentOf(bytes, parts[1])),
      });
    }
  }
  return fields;
}

/** Reads a UTCTime or GeneralizedTime value. */
export function parseTime(bytes: Uint8Array): Date {
  const raw = decodeText(bytes);
  const match = /^(\d{2}|\d{4})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})?Z?$/u.exec(raw);
  if (!match) throw new Error("Unreadable time value in the certificate.");
  const year = match[1].length === 4
    ? Number(match[1])
    : Number(match[1]) < 50
      ? 2000 + Number(match[1])
      : 1900 + Number(match[1]);
  return new Date(
    Date.UTC(
      year,
      Number(match[2]) - 1,
      Number(match[3]),
      Number(match[4]),
      Number(match[5]),
      match[6] ? Number(match[6]) : 0,
    ),
  );
}

/* -------------------------------------------------------------------------- */
/* Algorithm names                                                             */
/* -------------------------------------------------------------------------- */

const SIGNATURE_ALGORITHMS: Record<string, string> = {
  "1.2.840.113549.1.1.4": "MD5 with RSA",
  "1.2.840.113549.1.1.5": "SHA-1 with RSA",
  "1.2.840.113549.1.1.10": "RSASSA-PSS",
  "1.2.840.113549.1.1.11": "SHA-256 with RSA",
  "1.2.840.113549.1.1.12": "SHA-384 with RSA",
  "1.2.840.113549.1.1.13": "SHA-512 with RSA",
  "1.2.840.113549.1.1.14": "SHA-224 with RSA",
  "1.2.840.10045.4.1": "ECDSA with SHA-1",
  "1.2.840.10045.4.3.1": "ECDSA with SHA-224",
  "1.2.840.10045.4.3.2": "ECDSA with SHA-256",
  "1.2.840.10045.4.3.3": "ECDSA with SHA-384",
  "1.2.840.10045.4.3.4": "ECDSA with SHA-512",
  "1.3.101.112": "Ed25519",
  "1.3.101.113": "Ed448",
  "1.3.101.114": "Ed25519ph",
};

const PUBLIC_KEY_ALGORITHMS: Record<string, string> = {
  "1.2.840.113549.1.1.1": "RSA",
  "1.2.840.10045.2.1": "Elliptic Curve",
  "1.3.101.112": "Ed25519",
  "1.3.101.113": "Ed448",
};

const CURVE_BITS: Record<string, number> = {
  "1.2.840.10045.3.1.7": 256,
  "1.3.132.0.34": 384,
  "1.3.132.0.35": 521,
  "1.3.132.0.10": 256,
  "1.3.132.0.33": 224,
};

/* -------------------------------------------------------------------------- */
/* Public key                                                                  */
/* -------------------------------------------------------------------------- */

export interface PublicKeyInfo {
  algorithm: string;
  bits: number;
  curve: string;
}

/** Counts the significant bits of a big-endian byte string. */
export function bitLength(bytes: Uint8Array): number {
  let index = 0;
  while (index < bytes.length && bytes[index] === 0) index += 1;
  if (index >= bytes.length) return 0;
  let bits = (bytes.length - index - 1) * 8;
  let top = bytes[index];
  while (top > 0) {
    bits += 1;
    top >>= 1;
  }
  return bits;
}

function readPublicKey(bytes: Uint8Array, spki: Tlv): PublicKeyInfo {
  const parts = childrenOf(bytes, spki);
  const algorithmNode = parts[0];
  const keyNode = parts[1];
  const algorithmParts = childrenOf(bytes, algorithmNode);
  const oid = decodeOid(contentOf(bytes, algorithmParts[0]));
  const algorithm = PUBLIC_KEY_ALGORITHMS[oid] ?? `Unknown (${oid})`;

  // The first byte of a BIT STRING counts the unused trailing bits.
  const keyBytes = keyNode
    ? contentOf(bytes, keyNode).subarray(1)
    : new Uint8Array(0);

  if (oid === "1.2.840.113549.1.1.1") {
    let bits = 0;
    try {
      const inner = readTlv(keyBytes, 0).node;
      const modulus = childrenOf(keyBytes, inner)[0];
      bits = bitLength(contentOf(keyBytes, modulus));
    } catch {
      bits = 0;
    }
    return { algorithm, bits, curve: "" };
  }

  if (oid === "1.2.840.10045.2.1") {
    let curve = "";
    let bits = 0;
    const parameter = algorithmParts[1];
    if (parameter) {
      curve = decodeOid(contentOf(bytes, parameter));
      bits = CURVE_BITS[curve] ?? 0;
    }
    if (bits === 0 && keyBytes.length > 1) bits = Math.round(((keyBytes.length - 1) * 8) / 2);
    return { algorithm, bits, curve, };
  }

  if (oid === "1.3.101.112") return { algorithm, bits: 256, curve: "Ed25519" };
  if (oid === "1.3.101.113") return { algorithm, bits: 456, curve: "Ed448" };

  return { algorithm, bits: keyBytes.length * 8, curve: "" };
}

/* -------------------------------------------------------------------------- */
/* Subject alternative names                                                   */
/* -------------------------------------------------------------------------- */

export interface AlternativeNames {
  dns: string[];
  ip: string[];
  email: string[];
  uri: string[];
}

const SAN_OID = "2.5.29.17";

function formatIp(bytes: Uint8Array): string {
  if (bytes.length === 4) {
    return `${bytes[0]}.${bytes[1]}.${bytes[2]}.${bytes[3]}`;
  }
  if (bytes.length === 16) {
    const groups: string[] = [];
    for (let index = 0; index < 16; index += 2) {
      groups.push(((bytes[index] << 8) | bytes[index + 1]).toString(16));
    }
    return groups.join(":");
  }
  return decodeText(bytes);
}

function readAlternativeNames(bytes: Uint8Array, extensions: Tlv): AlternativeNames {
  const names: AlternativeNames = { dns: [], ip: [], email: [], uri: [] };
  for (const extension of childrenOf(bytes, extensions)) {
    const parts = childrenOf(bytes, extension);
    if (parts.length < 2) continue;
    const oid = decodeOid(contentOf(bytes, parts[0]));
    if (oid !== SAN_OID) continue;
    const octet = parts[parts.length - 1];
    const inner = contentOf(bytes, octet);
    let generalNames: Tlv[];
    try {
      generalNames = childrenOf(inner, readTlv(inner, 0).node);
    } catch {
      continue;
    }
    for (const entry of generalNames) {
      const value = contentOf(inner, entry);
      if (entry.tag === 0x82) names.dns.push(decodeText(value));
      else if (entry.tag === 0x87) names.ip.push(formatIp(value));
      else if (entry.tag === 0x81) names.email.push(decodeText(value));
      else if (entry.tag === 0x86) names.uri.push(decodeText(value));
    }
  }
  return names;
}

/* -------------------------------------------------------------------------- */
/* The certificate reader                                                      */
/* -------------------------------------------------------------------------- */

export interface CertificateInfo {
  version: number;
  serialNumber: string;
  subject: CertificateField[];
  issuer: CertificateField[];
  commonName: string;
  issuerCommonName: string;
  organisation: string;
  alternativeNames: AlternativeNames;
  notBefore: Date;
  notAfter: Date;
  signatureAlgorithm: string;
  publicKeyAlgorithm: string;
  keySizeBits: number;
  curve: string;
  wildcard: boolean;
}

function fieldValue(fields: CertificateField[], oid: string): string {
  return fields.find((field) => field.oid === oid)?.value ?? "";
}

function readSerial(bytes: Uint8Array, node: Tlv): string {
  const value = contentOf(bytes, node);
  let hex = "";
  for (const byte of value) hex += byte.toString(16).padStart(2, "0");
  return hex.replace(/^00/u, "") || "0";
}

/** Reads a DER encoded X.509 certificate. */
export function readCertificate(bytes: Uint8Array): CertificateInfo {
  const certificate = readTlv(bytes, 0).node;
  const top = childrenOf(bytes, certificate);
  const tbs = top[0];
  if (!tbs) throw new Error("That file does not contain a certificate.");

  const fields = childrenOf(bytes, tbs);
  let index = 0;
  let version = 1;
  if (fields[0]?.tag === 0xa0) {
    const inner = childrenOf(bytes, fields[0]);
    version = inner.length > 0 ? decodeInt(contentOf(bytes, inner[0])) + 1 : 1;
    index = 1;
  }

  const serial = fields[index++];
  const issuer = fields[index + 1];
  const validity = fields[index + 2];
  const subject = fields[index + 3];
  const spki = fields[index + 4];
  index += 5;

  let extensions: Tlv | null = null;
  for (; index < fields.length; index += 1) {
    if (fields[index].tag === 0xa3) {
      const inner = childrenOf(bytes, fields[index]);
      if (inner.length > 0) extensions = inner[0];
    }
  }

  const validityParts = childrenOf(bytes, validity);
  const notBefore = parseTime(contentOf(bytes, validityParts[0]));
  const notAfter = parseTime(contentOf(bytes, validityParts[1]));

  const subjectFields = parseName(bytes, subject);
  const issuerFields = parseName(bytes, issuer);
  const publicKey = readPublicKey(bytes, spki);

  const signatureParts = childrenOf(bytes, top[1]);
  const signatureOid = decodeOid(contentOf(bytes, signatureParts[0]));

  return {
    version,
    serialNumber: serial ? readSerial(bytes, serial) : "",
    subject: subjectFields,
    issuer: issuerFields,
    commonName: fieldValue(subjectFields, "2.5.4.3"),
    issuerCommonName: fieldValue(issuerFields, "2.5.4.3"),
    organisation: fieldValue(subjectFields, "2.5.4.10"),
    alternativeNames: extensions ? readAlternativeNames(bytes, extensions) : { dns: [], ip: [], email: [], uri: [] },
    notBefore,
    notAfter,
    signatureAlgorithm: SIGNATURE_ALGORITHMS[signatureOid] ?? `Unknown (${signatureOid})`,
    publicKeyAlgorithm: publicKey.algorithm,
    keySizeBits: publicKey.bits,
    curve: publicKey.curve,
    wildcard: fieldValue(subjectFields, "2.5.4.3").startsWith("*."),
  };
}

function decodeInt(bytes: Uint8Array): number {
  let value = 0;
  for (const byte of bytes) value = value * 256 + byte;
  return value;
}

/* -------------------------------------------------------------------------- */
/* Reporting                                                                   */
/* -------------------------------------------------------------------------- */

export interface ExpiryState {
  expired: boolean;
  days: number;
  hours: number;
  label: string;
  tone: "danger" | "warning" | "success";
}

/** Works out how long the certificate still has left. */
export function expiryState(notAfter: Date, now: Date = new Date()): ExpiryState {
  const remaining = notAfter.getTime() - now.getTime();
  if (remaining <= 0) {
    const days = Math.floor(Math.abs(remaining) / 86_400_000);
    return {
      expired: true,
      days,
      hours: 0,
      label: `Expired ${days} day${days === 1 ? "" : "s"} ago`,
      tone: "danger",
    };
  }
  const days = Math.floor(remaining / 86_400_000);
  const hours = Math.floor((remaining % 86_400_000) / 3_600_000);
  if (days <= 14) {
    return { expired: false, days, hours, label: `Expires in ${days} day${days === 1 ? "" : "s"}`, tone: "warning" };
  }
  return {
    expired: false,
    days,
    hours,
    label: `Valid for ${days} more day${days === 1 ? "" : "s"}`,
    tone: "success",
  };
}

/** Formats a date as a readable local string. */
export function formatDate(date: Date): string {
  return date.toISOString().replace("T", " ").replace(/\.\d{3}Z$/u, " UTC");
}

/**
 * A one line summary of the certificate, useful for a quick look.
 */
export function certificateSummary(info: CertificateInfo, now: Date = new Date()): string {
  const state = expiryState(info.notAfter, now);
  const key = info.keySizeBits > 0 ? ` ${info.keySizeBits} bit` : "";
  return `${info.commonName || "Unnamed certificate"} | ${info.publicKeyAlgorithm}${key} | ${info.signatureAlgorithm} | ${state.label}`;
}

/**
 * Builds a plain text report of a certificate, ready to copy or download.
 */
export function certificateReport(info: CertificateInfo, now: Date = new Date()): string {
  const state = expiryState(info.notAfter, now);
  const lines = [
    `Subject common name: ${info.commonName || "(none)"}`,
    `Subject organisation: ${info.organisation || "(none)"}`,
    `Issuer common name: ${info.issuerCommonName || "(none)"}`,
    `Serial number: ${info.serialNumber}`,
    `Version: ${info.version}`,
    `Not before: ${formatDate(info.notBefore)}`,
    `Not after: ${formatDate(info.notAfter)}`,
    `Status: ${state.label}`,
    `Signature algorithm: ${info.signatureAlgorithm}`,
    `Public key: ${info.publicKeyAlgorithm}${info.keySizeBits > 0 ? ` ${info.keySizeBits} bit` : ""}`,
  ];
  if (info.curve) lines.push(`Curve: ${info.curve}`);
  const names = info.alternativeNames;
  if (names.dns.length > 0) lines.push(`DNS names: ${names.dns.join(", ")}`);
  if (names.ip.length > 0) lines.push(`IP addresses: ${names.ip.join(", ")}`);
  if (names.email.length > 0) lines.push(`Email addresses: ${names.email.join(", ")}`);
  if (names.uri.length > 0) lines.push(`URIs: ${names.uri.join(", ")}`);
  return lines.join("\n");
}

/** The sample certificate used by the Try sample button. */
export const SAMPLE_CERTIFICATE = `-----BEGIN CERTIFICATE-----
MIIDsDCCApigAwIBAgIULL9ZazcvnpghGxm5Z1E1DfTT00AwDQYJKoZIhvcNAQEL
BQAwQzELMAkGA1UEBhMCR0IxGDAWBgNVBAoMD1Rvb2xwaWthIFNhbXBsZTEaMBgG
A1UEAwwRYXBpLnRvb2xwaWthLnRlc3QwHhcNMjYxMjE0MDczNDM2WhcNMjcxMjE0
MDczNDM2WjBDMQswCQYDVQQGEwJHQjEYMBYGA1UECgwPVG9vbHBpa2EgU2FtcGxl
MRowGAYDVQQDDBFhcGkudG9vbHBpa2EudGVzdDCCASIwDQYJKoZIhvcNAQEBBQAD
ggEPADCCAQoCggEBANMs7Qea+2EbH7AgFNfuhGzmaRhU8WppNRhr/rRVJjPfmiPp
3FyKz7fPqE6frukhMj6pvIYYhkGTpqQKx6WzqJPPaOoRsaBLkaZcnhnwDWFG03uj
3AXK+7+u1/sCUrbJBmlTecHpOfNIJknjqq5amNOqlph+gI/0ZmqyS4RE9UYjdhRo
pnpWHDhLj2AaHKWEx08MBog4/klsB36oMm6OpF/k5p9A+Re4tfiuy1yfAUC5YHWt
5EZtMceLvHAssE8mUNTkrhm0srktN+yaH9cZZjv79uFOIj3pBQdAucQvSBSnLXuD
schXIDYVXL4EtINYjIa5HGdAVVa4hU1XHH99H80CAwEAAaOBmzCBmDB3BgNVHREE
cDBughFhcGkudG9vbHBpa2EudGVzdIIRd3d3LnRvb2xwaWthLnRlc3SCDXRvb2xw
aWthLnRlc3SHBMAAAgqBFnNlY3VyaXR5QHRvb2xwaWthLnRlc3SGGWh0dHBzOi8v
dG9vbHBpa2EudGVzdC9hcGkwHQYDVR0OBBYEFPolBTkmlRo4cB0jE9zVmFWak4GN
MA0GCSqGSIb3DQEBCwUAA4IBAQBlpZzHqCJ3dvbSmFU0duSA3imRO8WCmQJylWVz
JgVodLcazOh7jYcBXyXsb69E9PVvxh6nl7/e6ptd3kkQRIQGXk3iEQqwhjwaGa7m
Y048JIr+dqhcaHtDZKkWhZ0jI19AG2u1jyEN0pR5Op+DASet3edaYHUS9cTdWt0V
xc12MOb504TVE5qalMMQvtLqY7fpK5/A9fgBIuMp1Pbbw7G3D/ivPFpYqWCTyyvE
MoFCAHTu+oL49AMOh2KweVYOnTVmGqRnNXetuBysuRjPqY5tOpEE3BZAPI/5E04o
wO0GUCO521iSFsGmY3PMF1PXtltiQUnvUOhErFd5MdyvGseL
-----END CERTIFICATE-----`;
