/**
 * A reader for OpenSSH public keys.
 *
 * An OpenSSH public key line looks like this:
 *
 *   ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAI... user@host
 *
 * The middle part is the Base64 encoded wire format of the key, which starts
 * with the algorithm name and is followed by the key material and the comment.
 */

/* -------------------------------------------------------------------------- */
/* Base64                                                                      */
/* -------------------------------------------------------------------------- */

const BASE64_ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";

/** Decodes a base64 string into bytes. */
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

/** Encodes bytes as Base64 without padding. */
export function toBase64(bytes: Uint8Array): string {
  const alphabet = BASE64_ALPHABET;
  let output = "";
  for (let index = 0; index < bytes.length; index += 3) {
    const a = bytes[index];
    const b = index + 1 < bytes.length ? bytes[index + 1] : 0;
    const c = index + 2 < bytes.length ? bytes[index + 2] : 0;
    const triple = (a << 16) | (b << 8) | c;
    output += alphabet[(triple >> 18) & 0x3f];
    output += alphabet[(triple >> 12) & 0x3f];
    output += index + 1 < bytes.length ? alphabet[(triple >> 6) & 0x3f] : "";
    output += index + 2 < bytes.length ? alphabet[triple & 0x3f] : "";
  }
  return output;
}

/* -------------------------------------------------------------------------- */
/* MD5                                                                         */
/* -------------------------------------------------------------------------- */

const MD5_SHIFT = [
  7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22,
  5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20,
  4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23,
  6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21,
];

const MD5_TABLE = Array.from({ length: 64 }, (_, index) =>
  Math.floor(Math.abs(Math.sin(index + 1)) * 2 ** 32) >>> 0,
);

/**
 * Computes an MD5 digest.
 *
 * The browser crypto engine has no MD5, and the OpenSSH legacy fingerprint is
 * defined in terms of MD5, so a small implementation lives here.
 */
export function md5(input: Uint8Array): Uint8Array {
  const originalLength = input.length;
  const paddedLength = (((originalLength + 8) >> 6) + 1) << 6;
  const padded = new Uint8Array(paddedLength);
  padded.set(input);
  padded[originalLength] = 0x80;

  const view = new DataView(padded.buffer);
  const bitLength = originalLength * 8;
  view.setUint32(paddedLength - 8, bitLength >>> 0, true);
  view.setUint32(paddedLength - 4, Math.floor(bitLength / 2 ** 32), true);

  let a0 = 0x67452301;
  let b0 = 0xefcdab89;
  let c0 = 0x98badcfe;
  let d0 = 0x10325476;

  for (let chunk = 0; chunk < paddedLength; chunk += 64) {
    const words = new Uint32Array(16);
    for (let index = 0; index < 16; index += 1) {
      words[index] = view.getUint32(chunk + index * 4, true);
    }

    let a = a0;
    let b = b0;
    let c = c0;
    let d = d0;

    for (let index = 0; index < 64; index += 1) {
      let f: number;
      let g: number;
      if (index < 16) {
        f = (b & c) | (~b & d);
        g = index;
      } else if (index < 32) {
        f = (d & b) | (~d & c);
        g = (5 * index + 1) % 16;
      } else if (index < 48) {
        f = b ^ c ^ d;
        g = (3 * index + 5) % 16;
      } else {
        f = c ^ (b | ~d);
        g = (7 * index) % 16;
      }
      const temp = d;
      d = c;
      c = b;
      const sum = (a + f + MD5_TABLE[index] + words[g]) >>> 0;
      b = (b + ((sum << MD5_SHIFT[index]) | (sum >>> (32 - MD5_SHIFT[index])))) >>> 0;
      a = temp;
    }

    a0 = (a0 + a) >>> 0;
    b0 = (b0 + b) >>> 0;
    c0 = (c0 + c) >>> 0;
    d0 = (d0 + d) >>> 0;
  }

  const output = new Uint8Array(16);
  const out = new DataView(output.buffer);
  out.setUint32(0, a0, true);
  out.setUint32(4, b0, true);
  out.setUint32(8, c0, true);
  out.setUint32(12, d0, true);
  return output;
}

/* -------------------------------------------------------------------------- */
/* SSH wire format                                                             */
/* -------------------------------------------------------------------------- */

/** Reads one length prefixed string from the SSH wire format. */
function readString(bytes: Uint8Array, offset: number): { value: Uint8Array; next: number } {
  if (offset + 4 > bytes.length) throw new Error("The key data is truncated.");
  const length =
    (bytes[offset] << 24) | (bytes[offset + 1] << 16) | (bytes[offset + 2] << 8) | bytes[offset + 3];
  const start = offset + 4;
  const end = start + length;
  if (length < 0 || end > bytes.length) throw new Error("The key data is truncated.");
  return { value: bytes.subarray(start, end), next: end };
}

function readUint32(bytes: Uint8Array, offset: number): number {
  if (offset + 4 > bytes.length) throw new Error("The key data is truncated.");
  return (
    (bytes[offset] << 24) | (bytes[offset + 1] << 16) | (bytes[offset + 2] << 8) | bytes[offset + 3]
  ) >>> 0;
}

/** Counts the significant bits of a big-endian integer. */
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

export interface SshKeyInfo {
  /** The algorithm name from the key line, for example ssh-ed25519. */
  algorithm: string;
  /** A friendly name for the algorithm. */
  algorithmName: string;
  /** The key size in bits. */
  bits: number;
  /** The comment that followed the key, if any. */
  comment: string;
  /** The OpenSSH SHA256 fingerprint. */
  sha256Fingerprint: string;
  /** The legacy MD5 fingerprint. */
  md5Fingerprint: string;
  /** The curve name for an elliptic curve key. */
  curve: string;
  /** The key type as SSH reports it, for example ssh-rsa. */
  keyType: string;
}

const ALGORITHM_NAMES: Record<string, string> = {
  "ssh-rsa": "RSA",
  "ssh-dss": "DSA",
  "ssh-ed25519": "Ed25519",
  "ssh-ed448": "Ed448",
  "ecdsa-sha2-nistp256": "ECDSA",
  "ecdsa-sha2-nistp384": "ECDSA",
  "ecdsa-sha2-nistp521": "ECDSA",
  "sk-ecdsa-sha2-nistp256@openssh.com": "FIDO ECDSA",
  "sk-ssh-ed25519@openssh.com": "FIDO Ed25519",
};

const CURVE_BITS: Record<string, number> = {
  "nistp256": 256,
  "nistp384": 384,
  "nistp521": 521,
};

/**
 * Parses one OpenSSH public key line.
 */
export function parsePublicKey(line: string): SshKeyInfo {
  const trimmed = line.trim();
  if (!trimmed) throw new Error("That line is empty.");
  const parts = trimmed.split(/\s+/u);
  if (parts.length < 2) {
    throw new Error("A public key needs an algorithm and a Base64 body.");
  }
  const algorithm = parts[0];
  const body = parts[1];
  const comment = parts.slice(2).join(" ");

  const bytes = decodeBase64(body);
  const first = readString(bytes, 0);
  const wireAlgorithm = new TextDecoder().decode(first.value);
  const algorithmName = ALGORITHM_NAMES[algorithm] ?? algorithm;

  let bits = 0;
  let curve = "";
  let keyType = algorithm;

  if (wireAlgorithm === "ssh-rsa") {
    const exponent = readString(bytes, first.next);
    const modulus = readString(bytes, exponent.next);
    bits = bitLength(modulus.value);
  } else if (wireAlgorithm === "ssh-ed25519") {
    const key = readString(bytes, first.next);
    bits = key.value.length * 8;
  } else if (wireAlgorithm === "ssh-ed448") {
    const key = readString(bytes, first.next);
    bits = key.value.length * 8;
  } else if (wireAlgorithm.startsWith("ecdsa-sha2-")) {
    const namedCurve = readString(bytes, first.next);
    curve = new TextDecoder().decode(namedCurve.value);
    bits = CURVE_BITS[curve] ?? 0;
  } else if (wireAlgorithm.startsWith("sk-ecdsa-sha2-")) {
    const namedCurve = readString(bytes, first.next);
    curve = new TextDecoder().decode(namedCurve.value);
    bits = CURVE_BITS[curve] ?? 256;
    keyType = wireAlgorithm;
  } else if (wireAlgorithm.startsWith("sk-ssh-ed25519")) {
    const key = readString(bytes, first.next);
    bits = key.value.length * 8;
    keyType = wireAlgorithm;
  } else {
    keyType = wireAlgorithm;
  }

  return {
    algorithm,
    algorithmName,
    bits,
    comment,
    sha256Fingerprint: "",
    md5Fingerprint: "",
    curve,
    keyType,
  };
}

/** Formats the SHA256 fingerprint the way OpenSSH prints it. */
export function formatSha256Fingerprint(bytes: Uint8Array): string {
  return `SHA256:${toBase64(bytes).replace(/=+$/u, "")}`;
}

/** Formats the legacy MD5 fingerprint the way OpenSSH prints it. */
export function formatMd5Fingerprint(bytes: Uint8Array): string {
  const digest = md5(bytes);
  const parts: string[] = [];
  for (const byte of digest) parts.push(byte.toString(16).padStart(2, "0"));
  return `MD5:${parts.join(":")}`;
}

/**
 * Parses a public key and fills in both fingerprints.
 */
export async function inspectPublicKey(line: string): Promise<SshKeyInfo> {
  const info = parsePublicKey(line);
  const parts = line.trim().split(/\s+/u);
  const bytes = decodeBase64(parts[1] ?? "");
  const digest = new Uint8Array(
    await globalThis.crypto.subtle.digest("SHA-256", new Uint8Array(bytes).buffer),
  );
  return {
    ...info,
    sha256Fingerprint: formatSha256Fingerprint(digest),
    md5Fingerprint: formatMd5Fingerprint(bytes),
  };
}

/** A short strength note for the key type. */
export function describeStrength(bits: number, algorithmName: string): string {
  if (algorithmName === "Ed25519") return "Ed25519 uses a fixed 256 bit key and is the modern default.";
  if (algorithmName === "Ed448") return "Ed448 uses a fixed 456 bit key and is stronger than Ed25519.";
  if (algorithmName === "ECDSA") {
    if (bits >= 521) return "A 521 bit curve is the strongest elliptic curve option.";
    if (bits >= 384) return "A 384 bit curve is a strong choice.";
    return "A 256 bit curve is a good balance of speed and strength.";
  }
  if (bits >= 4096) return "A 4096 bit RSA key is very strong but slow to use.";
  if (bits >= 3072) return "A 3072 bit RSA key is strong and widely recommended.";
  if (bits >= 2048) return "A 2048 bit RSA key is the accepted minimum for new keys.";
  if (bits > 0) return "This RSA key is below the recommended 2048 bit minimum.";
  return "The key size could not be read from the key data.";
}

/** The sample key used by the Try sample button. */
export const SSH_SAMPLE = "ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAIF7fSrZSx/lOSvaCuotsnIUuvjmO93yX8iUU/iYdrMEA toolpika@laptop";
