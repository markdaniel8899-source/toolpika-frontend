/**
 * Pure protobuf wire-format decoder. No .proto file and no DOM are needed:
 * the caller supplies bytes, and the result is a field tree with raw byte
 * offsets. Length-delimited values are classified as text, nested messages or
 * opaque bytes using conservative heuristics.
 */

export type ProtoWireType = 0 | 1 | 2 | 3 | 4 | 5;

export type ProtoKind =
  | "varint"
  | "fixed64"
  | "string"
  | "message"
  | "bytes"
  | "fixed32";

export interface ProtoField {
  field: number;
  wireType: ProtoWireType;
  kind: ProtoKind;
  value: number | string | ProtoField[] | null;
  offset: number;
  length: number;
  detail?: string;
  rawHex: string;
}

export interface ProtoDecodeResult {
  fields: ProtoField[];
  byteLength: number;
}

const WIRE_NAMES: Record<ProtoWireType, string> = {
  0: "varint",
  1: "64-bit",
  2: "length-delimited",
  3: "group start",
  4: "group end",
  5: "32-bit",
};

const BASE64_ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";

/** A small example with a string, a varint and a nested address message. */
export const SAMPLE_PROTO_HEX =
  "0a 03 41 64 61 10 2a 22 0f 61 64 61 40 65 78 61 6d 70 6c 65 2e 63 6f 6d 2a 13 0a 09 31 20 4d 61 69 6e 20 53 74 12 06 4c 6f 6e 64 6f 6e";

export const SAMPLE_PROTO_BASE64 =
  "CgNBZGEQKiIPYWRhQGV4YW1wbGUuY29tKhMKCTEgTWFpbiBTdBIGTG9uZG9u";

export function hexOf(bytes: Uint8Array): string {
  let out = "";
  for (const byte of bytes) out += byte.toString(16).padStart(2, "0");
  return out;
}

export function decodeHex(input: string): Uint8Array {
  const cleaned = input.replace(/0x/giu, "").replace(/[\s,:_-]/gu, "");
  if (!cleaned) throw new Error("Enter hex bytes to decode.");
  if (cleaned.length % 2 !== 0) {
    throw new Error("Hex input needs an even number of digits.");
  }
  if (!/^[0-9a-f]+$/iu.test(cleaned)) {
    throw new Error("Hex input contains characters that are not hex digits.");
  }
  const bytes = new Uint8Array(cleaned.length / 2);
  for (let index = 0; index < bytes.length; index += 1) {
    bytes[index] = Number.parseInt(cleaned.slice(index * 2, index * 2 + 2), 16);
  }
  return bytes;
}

export function decodeBase64(input: string): Uint8Array {
  const cleaned = input
    .replace(/\s/gu, "")
    .replace(/-/gu, "+")
    .replace(/_/gu, "/");
  if (!cleaned) throw new Error("Enter Base64 bytes to decode.");
  if (!/^[A-Za-z0-9+/]*={0,2}$/u.test(cleaned)) {
    throw new Error("Base64 input contains invalid characters.");
  }
  if (cleaned.length % 4 === 1) {
    throw new Error("Base64 input has an invalid length.");
  }

  const bytes: number[] = [];
  let buffer = 0;
  let bits = 0;
  for (const character of cleaned) {
    if (character === "=") break;
    const index = BASE64_ALPHABET.indexOf(character);
    if (index < 0) throw new Error("Base64 input contains invalid characters.");
    buffer = (buffer << 6) | index;
    bits += 6;
    if (bits >= 8) {
      bits -= 8;
      bytes.push((buffer >> bits) & 0xff);
    }
  }
  return new Uint8Array(bytes);
}

interface VarintRead {
  value: number;
  next: number;
}

function readVarint(bytes: Uint8Array, start: number): VarintRead {
  let value = 0;
  let shift = 0;
  for (let index = 0; index < 10; index += 1) {
    const byte = bytes[start + index];
    if (byte === undefined) throw new Error("A varint is truncated.");
    if (index === 9 && (byte & 0x7e) !== 0) {
      throw new Error("A varint is wider than 64 bits.");
    }
    value += (byte & 0x7f) * 2 ** shift;
    if ((byte & 0x80) === 0) return { value, next: start + index + 1 };
    shift += 7;
  }
  throw new Error("A varint is longer than 10 bytes.");
}

function readFixed(bytes: Uint8Array, start: number, size: 4 | 8): number {
  if (start + size > bytes.length) throw new Error("A fixed-width value is truncated.");
  const view = new DataView(bytes.buffer, bytes.byteOffset + start, size);
  return size === 4 ? view.getFloat32(0, true) : view.getFloat64(0, true);
}

function readUint32(bytes: Uint8Array, start: number): number {
  if (start + 4 > bytes.length) throw new Error("A 32-bit value is truncated.");
  const view = new DataView(bytes.buffer, bytes.byteOffset + start, 4);
  return view.getUint32(0, true);
}

function decodeUtf8(bytes: Uint8Array): string | null {
  let text = "";
  let offset = 0;
  while (offset < bytes.length) {
    const first = bytes[offset];
    if (first < 0x80) {
      text += String.fromCharCode(first);
      offset += 1;
      continue;
    }

    let value: number;
    let trailing: number;
    if ((first & 0xe0) === 0xc0) {
      value = first & 0x1f;
      trailing = 1;
    } else if ((first & 0xf0) === 0xe0) {
      value = first & 0x0f;
      trailing = 2;
    } else if ((first & 0xf8) === 0xf0) {
      value = first & 0x07;
      trailing = 3;
    } else {
      return null;
    }

    if (offset + trailing >= bytes.length) return null;
    for (let step = 1; step <= trailing; step += 1) {
      const next = bytes[offset + step];
      if ((next & 0xc0) !== 0x80) return null;
      value = (value << 6) | (next & 0x3f);
    }
    try {
      text += String.fromCodePoint(value);
    } catch {
      return null;
    }
    offset += trailing + 1;
  }
  return text;
}

function isPrintable(text: string): boolean {
  for (const character of text) {
    const code = character.codePointAt(0) ?? 0;
    if (code === 9 || code === 10 || code === 13) continue;
    if (code < 0x20 || code === 0x7f) return false;
  }
  return true;
}

function packedVarintHint(payload: Uint8Array): string | null {
  if (payload.length < 2) return null;
  let offset = 0;
  const values: number[] = [];
  while (offset < payload.length) {
    try {
      const read = readVarint(payload, offset);
      offset = read.next;
      values.push(read.value);
    } catch {
      return null;
    }
  }
  if (values.length < 2) return null;
  return `Could be packed varints: ${values.slice(0, 8).join(", ")}`;
}

function parseFields(bytes: Uint8Array, depth: number): ProtoField[] {
  if (depth > 8) throw new Error("Message nesting is too deep to display.");
  const fields: ProtoField[] = [];
  let position = 0;

  while (position < bytes.length) {
    const start = position;
    const key = readVarint(bytes, position);
    position = key.next;
    const fieldNumber = Math.floor(key.value / 8);
    const wireType = (key.value % 8) as ProtoWireType;

    if (fieldNumber === 0) throw new Error("Field number 0 is invalid.");
    if (wireType === 3 || wireType === 4) {
      throw new Error(`Group wire types are not supported (field ${fieldNumber}).`);
    }
    if (wireType > 5) throw new Error(`Unknown wire type ${wireType}.`);

    let field: ProtoField;

    if (wireType === 0) {
      const value = readVarint(bytes, position);
      position = value.next;
      const raw = value.value;
      const signed32 = raw > 0x7fffffff ? raw - 0x100000000 : raw;
      const zigzag = raw % 2 === 0 ? raw / 2 : -(raw + 1) / 2;
      const detailParts = [`unsigned ${raw}`, `signed32 ${signed32}`, `zigzag ${zigzag}`];
      if (raw > Number.MAX_SAFE_INTEGER) detailParts.push("above safe integer range");
      field = {
        field: fieldNumber,
        wireType,
        kind: "varint",
        value: raw,
        offset: start,
        length: position - start,
        detail: detailParts.join(" | "),
        rawHex: "",
      };
    } else if (wireType === 1) {
      const double = readFixed(bytes, position, 8);
      field = {
        field: fieldNumber,
        wireType,
        kind: "fixed64",
        value: double,
        offset: start,
        length: position + 8 - start,
        detail: `little-endian double ${double}`,
        rawHex: "",
      };
      position += 8;
    } else if (wireType === 5) {
      const unsigned = readUint32(bytes, position);
      const float = readFixed(bytes, position, 4);
      field = {
        field: fieldNumber,
        wireType,
        kind: "fixed32",
        value: unsigned,
        offset: start,
        length: position + 4 - start,
        detail: `float32 ${float}`,
        rawHex: "",
      };
      position += 4;
    } else {
      const length = readVarint(bytes, position);
      position = length.next;
      const end = position + length.value;
      if (end > bytes.length) {
        throw new Error(`Field ${fieldNumber} claims ${length.value} bytes but the input is shorter.`);
      }
      const payload = bytes.subarray(position, end);
      const text = decodeUtf8(payload);
      const common: Pick<ProtoField, "field" | "wireType" | "offset" | "rawHex"> = {
        field: fieldNumber,
        wireType,
        offset: start,
        rawHex: "",
      };

      if (text !== null && isPrintable(text)) {
        field = { ...common, kind: "string", value: text, length: end - start };
      } else {
        let nested: ProtoField[] | null = null;
        try {
          const attempt = parseFields(payload, depth + 1);
          if (attempt.length > 0) nested = attempt;
        } catch {
          nested = null;
        }
        field = nested
          ? { ...common, kind: "message", value: nested, length: end - start }
          : {
              ...common,
              kind: "bytes",
              value: hexOf(payload),
              length: end - start,
              detail: packedVarintHint(payload) ?? undefined,
            };
      }
      position = end;
    }

    field.rawHex = hexOf(bytes.subarray(start, position));
    fields.push(field);
  }

  return fields;
}

export function decodeProtobuf(bytes: Uint8Array): ProtoDecodeResult {
  if (bytes.length === 0) throw new Error("The decoded input contains no bytes.");
  return { fields: parseFields(bytes, 0), byteLength: bytes.length };
}

export function wireTypeName(type: ProtoWireType): string {
  return WIRE_NAMES[type] ?? String(type);
}

export function fieldToJson(field: ProtoField): Record<string, unknown> {
  const entry: Record<string, unknown> = {
    field: field.field,
    type: field.kind,
    wireType: wireTypeName(field.wireType),
    bytes: field.length,
    offset: field.offset,
  };
  if (field.kind === "message" && Array.isArray(field.value)) {
    entry.value = field.value.map(fieldToJson);
  } else {
    entry.value = field.value;
  }
  if (field.detail) entry.note = field.detail;
  return entry;
}
