/**
 * Frame extraction for GIF89a and animated WebP.
 * WebCodecs ImageDecoder is used when the browser exposes it; GIF files also
 * have a pure-JS LZW fallback so extraction works in Firefox and Safari.
 */

export interface DecodedFrame {
  imageData: ImageData;
  width: number;
  height: number;
  delayMs: number;
  index: number;
}

interface DecoderTrack {
  frameCount?: number;
  duration?: number;
}

interface DecoderInstance {
  tracks: { ready: Promise<{ selectedTrack: DecoderTrack }> };
  decode(options?: { frameIndex?: number }): Promise<{ image: CanvasImageSource & { displayWidth?: number; displayHeight?: number; close?: () => void } }>;
  close(): void;
}

interface DecoderConstructor {
  new (init: { data: BufferSource; type: string }): DecoderInstance;
}

type DecoderGlobal = { ImageDecoder?: DecoderConstructor };

async function decodeWithWebCodecs(file: File): Promise<DecodedFrame[]> {
  const Decoder = (globalThis as unknown as DecoderGlobal).ImageDecoder;
  if (!Decoder) return [];
  const buffer = await file.arrayBuffer();
  const decoder = new Decoder({ data: buffer, type: file.type || "image/gif" });
  const frames: DecodedFrame[] = [];
  try {
    const track = (await decoder.tracks.ready).selectedTrack;
    const count = Math.max(1, Math.min(120, track.frameCount ?? 1));
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d");
    if (!ctx) return [];
    for (let index = 0; index < count; index += 1) {
      const decoded = await decoder.decode({ frameIndex: index });
      const width = decoded.image.displayWidth ?? canvas.width;
      const height = decoded.image.displayHeight ?? canvas.height;
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
      }
      ctx.clearRect(0, 0, width, height);
      ctx.drawImage(decoded.image, 0, 0, width, height);
      frames.push({
        imageData: ctx.getImageData(0, 0, width, height),
        width,
        height,
        delayMs: 100,
        index,
      });
      decoded.image.close?.();
    }
  } finally {
    decoder.close();
  }
  return frames;
}

function readBits(data: Uint8Array, bitPosition: number, count: number) {
  let value = 0;
  for (let index = 0; index < count; index += 1) {
    const byte = data[Math.floor((bitPosition + index) / 8)] ?? 0;
    value |= ((byte >> ((bitPosition + index) % 8)) & 1) << index;
  }
  return value;
}

function lzwDecode(minCodeSize: number, data: Uint8Array, limit: number) {
  const clearCode = 1 << minCodeSize;
  const endCode = clearCode + 1;
  let codeSize = minCodeSize + 1;
  let nextCode = endCode + 1;
  let dictionary: number[][] = [];
  const reset = () => {
    dictionary = Array.from({ length: clearCode }, (_, index) => [index]);
    codeSize = minCodeSize + 1;
    nextCode = endCode + 1;
  };
  reset();
  const output: number[] = [];
  let bitPosition = 0;
  let previous: number[] | null = null;
  while (bitPosition + codeSize <= data.length * 8 && output.length < limit) {
    const code = readBits(data, bitPosition, codeSize);
    bitPosition += codeSize;
    if (code === clearCode) {
      reset();
      previous = null;
      continue;
    }
    if (code === endCode) break;
    let entry: number[] | undefined;
    if (code < nextCode) entry = dictionary[code];
    else if (code === nextCode && previous) entry = [...previous, previous[0]];
    if (!entry) break;
    for (const value of entry) output.push(value);
    if (previous) {
      dictionary[nextCode] = [...previous, entry[0]];
      nextCode += 1;
      if (nextCode === 1 << codeSize && codeSize < 12) codeSize += 1;
    }
    previous = entry;
  }
  return Uint8Array.from(output);
}

function readSubBlocks(bytes: Uint8Array, start: number) {
  const chunks: number[] = [];
  let position = start;
  while (position < bytes.length) {
    const size = bytes[position];
    position += 1;
    if (size === 0) break;
    for (let index = 0; index < size; index += 1) chunks.push(bytes[position + index] ?? 0);
    position += size;
  }
  return { data: Uint8Array.from(chunks), position };
}

/** Decode GIF89a frames with LZW, colour tables, transparency and disposal. */
function decodeGif(bytes: Uint8Array): DecodedFrame[] {
  const header = String.fromCharCode(...bytes.slice(0, 6));
  if (!header.startsWith("GIF")) return [];
  const width = bytes[6] | (bytes[7] << 8);
  const height = bytes[8] | (bytes[9] << 8);
  const packed = bytes[10] ?? 0;
  const globalSize = packed & 0x80 ? 3 * 2 ** ((packed & 7) + 1) : 0;
  const globalTable = bytes.slice(13, 13 + globalSize);
  let position = 13 + globalSize;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return [];
  ctx.clearRect(0, 0, width, height);

  const frames: DecodedFrame[] = [];
  let disposal = 0;
  let transparent = -1;
  let delay = 100;
  let saved: ImageData | null = null;
  let savedRect = { x: 0, y: 0, w: 0, h: 0 };

  while (position < bytes.length && frames.length < 120) {
    const marker = bytes[position];
    position += 1;
    if (marker === 0x3b) break;
    if (marker === 0x21) {
      const label = bytes[position];
      position += 1;
      const block = readSubBlocks(bytes, position);
      position = block.position;
      if (label === 0xf9 && block.data.length >= 4) {
        disposal = (block.data[0] >> 2) & 7;
        delay = Math.max(20, (block.data[1] | (block.data[2] << 8)) * 10);
        transparent = block.data[3];
      }
      continue;
    }
    if (marker !== 0x2c) break;
    const left = bytes[position] | (bytes[position + 1] << 8);
    const top = bytes[position + 2] | (bytes[position + 3] << 8);
    const frameWidth = bytes[position + 4] | (bytes[position + 5] << 8);
    const frameHeight = bytes[position + 6] | (bytes[position + 7] << 8);
    const localPacked = bytes[position + 8] ?? 0;
    position += 9;
    const localSize = localPacked & 0x80 ? 3 * 2 ** ((localPacked & 7) + 1) : 0;
    const table = localSize ? bytes.slice(position, position + localSize) : globalTable;
    position += localSize;
    const minCodeSize = bytes[position] ?? 2;
    position += 1;
    const dataBlock = readSubBlocks(bytes, position);
    position = dataBlock.position;

    const rect = { x: left, y: top, w: frameWidth, h: frameHeight };
    if (disposal === 2 || disposal === 3) {
      saved = ctx.getImageData(left, top, frameWidth, frameHeight);
      savedRect = rect;
    }
    if (disposal === 2) {
      ctx.clearRect(savedRect.x, savedRect.y, savedRect.w, savedRect.h);
    } else if (disposal === 3 && saved) {
      ctx.putImageData(saved, savedRect.x, savedRect.y);
    }

    const indices = lzwDecode(minCodeSize, dataBlock.data, frameWidth * frameHeight);
    const image = ctx.createImageData(frameWidth, frameHeight);
    for (let index = 0; index < indices.length && index < frameWidth * frameHeight; index += 1) {
      const colorIndex = indices[index];
      if (colorIndex === transparent) continue;
      const offset = colorIndex * 3;
      const destination = index * 4;
      image.data[destination] = table[offset] ?? 0;
      image.data[destination + 1] = table[offset + 1] ?? 0;
      image.data[destination + 2] = table[offset + 2] ?? 0;
      image.data[destination + 3] = 255;
    }
    const overlay = document.createElement("canvas");
    overlay.width = frameWidth;
    overlay.height = frameHeight;
    overlay.getContext("2d")?.putImageData(image, 0, 0);
    ctx.drawImage(overlay, left, top);
    frames.push({
      imageData: ctx.getImageData(0, 0, width, height),
      width,
      height,
      delayMs: delay,
      index: frames.length,
    });
  }
  return frames;
}

export async function decodeAnimatedImage(file: File): Promise<DecodedFrame[]> {
  const bytes = new Uint8Array(await file.arrayBuffer());
  const isGif = file.type === "image/gif" || String.fromCharCode(...bytes.slice(0, 3)).toLowerCase() === "gif";
  if (isGif) {
    const fallback = decodeGif(bytes);
    if (fallback.length > 0) return fallback;
  }
  return decodeWithWebCodecs(file);
}

export function frameCanvas(frame: DecodedFrame, width?: number) {
  const scale = width ? width / frame.width : 1;
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(frame.width * scale));
  canvas.height = Math.max(1, Math.round(frame.height * scale));
  const ctx = canvas.getContext("2d");
  if (!ctx) return canvas;
  const source = document.createElement("canvas");
  source.width = frame.width;
  source.height = frame.height;
  source.getContext("2d")?.putImageData(frame.imageData, 0, 0);
  ctx.drawImage(source, 0, 0, canvas.width, canvas.height);
  return canvas;
}

export function frameDataUrl(frame: DecodedFrame, width = 320) {
  return frameCanvas(frame, Math.min(width, frame.width)).toDataURL("image/png");
}
