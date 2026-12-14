/**
 * Subresource Integrity helpers.
 *
 * An SRI hash is the Base64 form of a SHA digest of a file, written into the
 * `integrity` attribute of a script or link tag. The browser refuses to run a
 * file whose bytes do not match the hash, which turns a compromised CDN into
 * a failed request rather than a compromised page.
 */

export type SriAlgorithm = "sha256" | "sha384" | "sha512";

export const SRI_ALGORITHMS: readonly SriAlgorithm[] = ["sha256", "sha384", "sha512"];

const DIGEST_NAMES: Record<SriAlgorithm, string> = {
  sha256: "SHA-256",
  sha384: "SHA-384",
  sha512: "SHA-512",
};

export interface ResourceReference {
  /** The URL or path written in the tag. */
  url: string;
  /** The tag the resource was found in. */
  tag: "script" | "link";
  /** True when the original tag already asked for a cross origin request. */
  crossOrigin: boolean;
  /** The line the reference was found on. */
  line: number;
}

/**
 * Finds the external resources referenced by a block of HTML.
 *
 * Inline scripts and styles are skipped, because an SRI hash only protects a
 * file the browser fetches separately.
 */
export function extractResources(html: string): ResourceReference[] {
  const output: ResourceReference[] = [];
  const tagPattern = /<(script|link)\b([^>]*)>/giu;
  let match = tagPattern.exec(html);
  while (match) {
    const tag = match[1].toLowerCase() === "script" ? "script" : "link";
    const attributes = match[2];
    const urlMatch = /\b(?:src|href)\s*=\s*("([^"]*)"|'([^']*)'|([^\s>]+))/iu.exec(attributes);
    if (urlMatch) {
      const url = (urlMatch[2] ?? urlMatch[3] ?? urlMatch[4] ?? "").trim();
      if (url && !url.startsWith("data:") && !url.startsWith("#")) {
        output.push({
          url,
          tag,
          crossOrigin: /crossorigin/iu.test(attributes),
          line: html.slice(0, match.index).split("\n").length,
        });
      }
    }
    match = tagPattern.exec(html);
  }
  return output;
}

/** Encodes bytes as Base64 without relying on the DOM. */
export function toBase64(bytes: Uint8Array): string {
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
  let output = "";
  for (let index = 0; index < bytes.length; index += 3) {
    const a = bytes[index];
    const b = index + 1 < bytes.length ? bytes[index + 1] : 0;
    const c = index + 2 < bytes.length ? bytes[index + 2] : 0;
    const triple = (a << 16) | (b << 8) | c;
    output += alphabet[(triple >> 18) & 0x3f];
    output += alphabet[(triple >> 12) & 0x3f];
    output += index + 1 < bytes.length ? alphabet[(triple >> 6) & 0x3f] : "=";
    output += index + 2 < bytes.length ? alphabet[triple & 0x3f] : "=";
  }
  return output;
}

/** Computes the digest of a file with the browser crypto engine. */
export async function hashBytes(
  bytes: Uint8Array,
  algorithm: SriAlgorithm,
): Promise<string> {
  const buffer = new Uint8Array(bytes).buffer;
  const digest = await globalThis.crypto.subtle.digest(DIGEST_NAMES[algorithm], buffer);
  return toBase64(new Uint8Array(digest));
}

/** Formats a digest as an integrity value such as sha256-AbC...=. */
export function formatIntegrity(algorithm: SriAlgorithm, digest: string): string {
  return `${algorithm}-${digest}`;
}

/**
 * Builds the finished tag for a resource.
 *
 * `crossorigin="anonymous"` is required whenever the resource is served from
 * another origin, because the browser has to make a CORS request for the
 * digest check to work.
 */
export function buildTag(
  resource: Pick<ResourceReference, "url" | "tag" | "crossOrigin">,
  integrity: string,
): string {
  // The attribute is always written, because a same origin script also has to
  // be fetched with a CORS request for the digest check to run.
  const crossOrigin = " crossorigin=\"anonymous\"";
  if (resource.tag === "script") {
    return `<script src="${resource.url}" integrity="${integrity}"${crossOrigin}></script>`;
  }
  return `<link rel="stylesheet" href="${resource.url}" integrity="${integrity}"${crossOrigin}>`;
}

/** Builds a tag for a URL that was typed in by hand rather than parsed. */
export function buildTagForUrl(url: string, integrity: string, tag: "script" | "link"): string {
  return buildTag({ url, tag, crossOrigin: false }, integrity);
}

/**
 * A short note about the strength of the chosen algorithm.
 */
export function describeAlgorithm(algorithm: SriAlgorithm): string {
  if (algorithm === "sha512") return "SHA-512 is the strongest option and the safest default.";
  if (algorithm === "sha384") return "SHA-384 is stronger than SHA-256 and still widely supported.";
  return "SHA-256 is the algorithm every current browser expects.";
}

/** The sample HTML used by the Try sample button. */
export const SRI_SAMPLE = `<script src="https://cdn.example.com/app.js"></script>
<link rel="stylesheet" href="https://cdn.example.com/app.css">
<script src="/local/vendor/polyfill.js" crossorigin="anonymous"></script>
<script>console.log("inline scripts are not hashed");</script>`;
