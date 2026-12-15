/**
 * Shared, dependency free Web Audio helpers.
 *
 * Everything here runs inside the browser tab. Large buffers are processed in
 * chunks and yielded back to the event loop so a determinate progress bar can
 * animate instead of freezing while a long recording is decoded.
 */

/** Yield to the browser so paint and progress updates can happen. */
export function yieldToUI(): Promise<void> {
  return new Promise((resolve) => requestAnimationFrame(() => resolve()));
}

/** Decode a compressed audio file into an AudioBuffer. */
export async function decodeAudioFile(
  file: File,
  onProgress?: (percent: number) => void,
): Promise<AudioBuffer> {
  const bytes = await file.arrayBuffer();
  onProgress?.(20);
  const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  const context = new Ctx();
  try {
    onProgress?.(42);
    const buffer = await context.decodeAudioData(bytes.slice(0));
    onProgress?.(82);
    await yieldToUI();
    onProgress?.(100);
    return buffer;
  } finally {
    void context.close();
  }
}

/** Write an AudioBuffer as 16 bit or 24 bit PCM WAV bytes. */
export async function encodeWav(
  buffer: AudioBuffer,
  bitDepth: 16 | 24 = 16,
  onProgress?: (percent: number) => void,
): Promise<Blob> {
  const channels = Math.min(2, buffer.numberOfChannels);
  const bytesPerSample = bitDepth / 8;
  const frames = buffer.length;
  const dataBytes = frames * channels * bytesPerSample;
  const view = new DataView(new ArrayBuffer(44 + dataBytes));
  const writeText = (offset: number, text: string) => {
    for (let i = 0; i < text.length; i += 1) view.setUint8(offset + i, text.charCodeAt(i));
  };
  writeText(0, "RIFF");
  view.setUint32(4, 36 + dataBytes, true);
  writeText(8, "WAVE");
  writeText(12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, channels, true);
  view.setUint32(24, buffer.sampleRate, true);
  view.setUint32(28, buffer.sampleRate * channels * bytesPerSample, true);
  view.setUint16(32, channels * bytesPerSample, true);
  view.setUint16(34, bitDepth, true);
  writeText(36, "data");
  view.setUint32(40, dataBytes, true);

  const data = [];
  for (let c = 0; c < channels; c += 1) data.push(buffer.getChannelData(c));
  let offset = 44;
  const chunk = Math.max(1, Math.floor(frames / 40));
  for (let frame = 0; frame < frames; frame += 1) {
    for (let c = 0; c < channels; c += 1) {
      const sample = Math.max(-1, Math.min(1, data[c]?.[frame] ?? 0));
      if (bitDepth === 16) {
        view.setInt16(offset, sample < 0 ? sample * 0x8000 : sample * 0x7fff, true);
        offset += 2;
      } else {
        const value = Math.round(sample < 0 ? sample * 0x800000 : sample * 0x7fffff);
        view.setUint8(offset, value & 0xff);
        view.setUint8(offset + 1, (value >> 8) & 0xff);
        view.setUint8(offset + 2, (value >> 16) & 0xff);
        offset += 3;
      }
    }
    if (onProgress && frame % chunk === 0) {
      onProgress(10 + Math.round((frame / frames) * 88));
      await yieldToUI();
    }
  }
  onProgress?.(100);
  return new Blob([view.buffer], { type: "audio/wav" });
}

/** Peak and RMS levels in dBFS, plus a clipped-sample count. */
export function analyzeLevels(buffer: AudioBuffer): {
  peakDb: number;
  rmsDb: number;
  clipped: number;
  peak: number;
} {
  let peak = 0;
  let sum = 0;
  let count = 0;
  let clipped = 0;
  for (let c = 0; c < buffer.numberOfChannels; c += 1) {
    const data = buffer.getChannelData(c);
    for (let i = 0; i < data.length; i += 1) {
      const value = Math.abs(data[i] ?? 0);
      if (value > peak) peak = value;
      if (value >= 0.999) clipped += 1;
      sum += (data[i] ?? 0) ** 2;
      count += 1;
    }
  }
  const rms = count > 0 ? Math.sqrt(sum / count) : 0;
  return {
    peak,
    peakDb: peak > 0 ? 20 * Math.log10(peak) : -120,
    rmsDb: rms > 0 ? 20 * Math.log10(rms) : -120,
    clipped,
  };
}

/** Convert a gain in dB to a linear multiplier. */
export function dbToGain(db: number): number {
  return 10 ** (db / 20);
}

/** Apply a gain to a buffer in place, returning a new buffer. */
export function applyGain(
  buffer: AudioBuffer,
  gain: number,
  onProgress?: (percent: number) => void,
): AudioBuffer {
  const Ctx = window.AudioContext;
  const context = new Ctx();
  const output = context.createBuffer(buffer.numberOfChannels, buffer.length, buffer.sampleRate);
  for (let c = 0; c < buffer.numberOfChannels; c += 1) {
    const source = buffer.getChannelData(c);
    const target = output.getChannelData(c);
    for (let i = 0; i < source.length; i += 1) target[i] = (source[i] ?? 0) * gain;
  }
  void context.close();
  onProgress?.(100);
  return output;
}

/** Apply a linear or exponential fade at the head and tail of a buffer. */
export function applyFade(
  buffer: AudioBuffer,
  fadeInSeconds: number,
  fadeOutSeconds: number,
  exponential: boolean,
  onProgress?: (percent: number) => void,
): AudioBuffer {
  const Ctx = window.AudioContext;
  const context = new Ctx();
  const output = context.createBuffer(buffer.numberOfChannels, buffer.length, buffer.sampleRate);
  const fadeIn = Math.round(fadeInSeconds * buffer.sampleRate);
  const fadeOut = Math.round(fadeOutSeconds * buffer.sampleRate);
  for (let c = 0; c < buffer.numberOfChannels; c += 1) {
    const source = buffer.getChannelData(c);
    const target = output.getChannelData(c);
    for (let i = 0; i < source.length; i += 1) {
      let factor = 1;
      if (i < fadeIn) factor = exponential ? (i / Math.max(1, fadeIn)) ** 2 : i / Math.max(1, fadeIn);
      else if (i > source.length - fadeOut) {
        const t = (source.length - i) / Math.max(1, fadeOut);
        factor = exponential ? t ** 2 : t;
      }
      target[i] = (source[i] ?? 0) * factor;
    }
  }
  void context.close();
  onProgress?.(100);
  return output;
}

/** Extract a time range into a new buffer. */
export function sliceBuffer(
  buffer: AudioBuffer,
  startSeconds: number,
  endSeconds: number,
): AudioBuffer {
  const Ctx = window.AudioContext;
  const context = new Ctx();
  const start = Math.max(0, Math.round(startSeconds * buffer.sampleRate));
  const end = Math.min(buffer.length, Math.round(endSeconds * buffer.sampleRate));
  const output = context.createBuffer(buffer.numberOfChannels, Math.max(1, end - start), buffer.sampleRate);
  for (let c = 0; c < buffer.numberOfChannels; c += 1) {
    const source = buffer.getChannelData(c);
    output.getChannelData(c).set(source.subarray(start, end));
  }
  void context.close();
  return output;
}

/** Concatenate buffers with a crossfade or a silent gap between them. */
export async function mergeBuffers(
  buffers: AudioBuffer[],
  transitionSeconds: number,
  crossfade: boolean,
  onProgress?: (percent: number) => void,
): Promise<AudioBuffer> {
  if (buffers.length === 0) throw new Error("no_buffers");
  const rate = buffers[0].sampleRate;
  const gap = Math.round(Math.max(0, transitionSeconds) * rate);
  let total = 0;
  for (const buffer of buffers) total += buffer.length;
  total -= buffers.length > 1 ? gap * (buffers.length - 1) : 0;
  const Ctx = window.AudioContext;
  const context = new Ctx();
  const output = context.createBuffer(1, Math.max(1, total), rate);
  const target = output.getChannelData(0);
  let offset = 0;
  for (let i = 0; i < buffers.length; i += 1) {
    const source = buffers[i];
    if (!source) continue;
    const data = source.getChannelData(0);
    if (i > 0) {
      if (crossfade && gap > 0) {
        const fade = Math.min(gap, Math.min(data.length, offset));
        for (let j = 0; j < fade; j += 1) {
          const mix = j / fade;
          target[offset - fade + j] = (target[offset - fade + j] ?? 0) * (1 - mix) + (data[j] ?? 0) * mix;
        }
        target.set(data.subarray(fade), offset);
        offset += data.length - fade;
      } else {
        offset += gap;
        target.set(data, offset);
        offset += data.length;
      }
    } else {
      target.set(data, offset);
      offset += data.length;
    }
    onProgress?.(Math.round(((i + 1) / buffers.length) * 100));
    await yieldToUI();
  }
  void context.close();
  return output;
}

/** Find silent ranges below a dB threshold and longer than a minimum length. */
export async function findSilence(
  buffer: AudioBuffer,
  thresholdDb: number,
  minSeconds: number,
  onProgress?: (percent: number) => void,
): Promise<{ start: number; end: number }[]> {
  const threshold = 10 ** (thresholdDb / 20);
  const data = buffer.getChannelData(0);
  const window = Math.max(1, Math.round(buffer.sampleRate * 0.02));
  const ranges: { start: number; end: number }[] = [];
  let open = -1;
  const chunk = Math.max(1, Math.floor(data.length / 50));
  for (let i = 0; i < data.length; i += window) {
    let loud = false;
    for (let j = i; j < Math.min(i + window, data.length); j += 1) {
      if (Math.abs(data[j] ?? 0) >= threshold) { loud = true; break; }
    }
    if (!loud && open < 0) open = i;
    if (loud && open >= 0) {
      const length = (i - open) / buffer.sampleRate;
      if (length >= minSeconds) ranges.push({ start: open / buffer.sampleRate, end: i / buffer.sampleRate });
      open = -1;
    }
    if (onProgress && i % chunk === 0) {
      onProgress(Math.round((i / data.length) * 100));
      await yieldToUI();
    }
  }
  if (open >= 0 && (data.length - open) / buffer.sampleRate >= minSeconds) {
    ranges.push({ start: open / buffer.sampleRate, end: data.length / buffer.sampleRate });
  }
  onProgress?.(100);
  return ranges;
}

/** Remove a list of ranges from a buffer, returning the kept audio. */
export function removeRanges(
  buffer: AudioBuffer,
  ranges: { start: number; end: number }[],
): AudioBuffer {
  const Ctx = window.AudioContext;
  const context = new Ctx();
  const kept: Float32Array[] = [];
  let cursor = 0;
  for (const range of ranges) {
    const from = Math.round(range.start * buffer.sampleRate);
    const to = Math.round(range.end * buffer.sampleRate);
    if (from > cursor) kept.push(buffer.getChannelData(0).subarray(cursor, from));
    cursor = Math.max(cursor, to);
  }
  if (cursor < buffer.length) kept.push(buffer.getChannelData(0).subarray(cursor));
  const length = kept.reduce((sum, part) => sum + part.length, 0);
  const output = context.createBuffer(1, Math.max(1, length), buffer.sampleRate);
  let offset = 0;
  for (const part of kept) { output.getChannelData(0).set(part, offset); offset += part.length; }
  void context.close();
  return output;
}

/** Waveform peaks for drawing, one min and max pair per bucket. */
export function waveformPeaks(buffer: AudioBuffer, buckets = 1200): number[] {
  const data = buffer.getChannelData(0);
  const size = Math.max(1, Math.floor(data.length / buckets));
  const peaks: number[] = [];
  for (let i = 0; i < buckets; i += 1) {
    let max = 0;
    for (let j = i * size; j < Math.min((i + 1) * size, data.length); j += 1) {
      max = Math.max(max, Math.abs(data[j] ?? 0));
    }
    peaks.push(max);
  }
  return peaks;
}

/** Generate a tone buffer with an optional linear frequency sweep. */
export function generateTone(
  frequency: number,
  endFrequency: number,
  seconds: number,
  wave: "sine" | "square" | "triangle" | "sawtooth",
  volume: number,
  sampleRate = 44100,
): AudioBuffer {
  const Ctx = window.AudioContext;
  const context = new Ctx();
  const buffer = context.createBuffer(1, Math.max(1, Math.round(seconds * sampleRate)), sampleRate);
  const data = buffer.getChannelData(0);
  let phase = 0;
  for (let i = 0; i < data.length; i += 1) {
    const progress = i / data.length;
    const f = frequency + (endFrequency - frequency) * progress;
    phase += (2 * Math.PI * f) / sampleRate;
    const cycle = ((phase / (2 * Math.PI)) % 1 + 1) % 1;
    let sample = 0;
    if (wave === "sine") sample = Math.sin(phase);
    else if (wave === "square") sample = cycle < 0.5 ? 1 : -1;
    else if (wave === "triangle") sample = 1 - 4 * Math.abs(cycle - 0.5);
    else sample = 2 * cycle - 1;
    data[i] = sample * Math.max(0, Math.min(1, volume));
  }
  void context.close();
  return buffer;
}

/** Nearest musical note name for a frequency. */
export function noteName(frequency: number): string {
  const names = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
  const midi = Math.round(69 + 12 * Math.log2(frequency / 440));
  return `${names[((midi % 12) + 12) % 12]}${Math.floor(midi / 12) - 1}`;
}

/** A short offline sample tone used by every audio tool's Try sample button. */
export function createSampleAudioFile(): File {
  const rate = 44100;
  const seconds = 8;
  const frames = rate * seconds;
  const view = new DataView(new ArrayBuffer(44 + frames * 2));
  const text = (offset: number, value: string) => {
    for (let i = 0; i < value.length; i += 1) view.setUint8(offset + i, value.charCodeAt(i));
  };
  text(0, "RIFF");
  view.setUint32(4, 36 + frames * 2, true);
  text(8, "WAVE");
  text(12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, rate, true);
  view.setUint32(28, rate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  text(36, "data");
  view.setUint32(40, frames * 2, true);
  for (let i = 0; i < frames; i += 1) {
    const t = i / rate;
    const envelope = 0.45 + 0.25 * Math.sin(2 * Math.PI * 0.6 * t);
    const tone = Math.sin(2 * Math.PI * 220 * t) * 0.5 + Math.sin(2 * Math.PI * 330 * t) * 0.25;
    view.setInt16(44 + i * 2, tone * envelope * 0x7fff, true);
  }
  return new File([view.buffer], "toolpika-sample.wav", { type: "audio/wav" });
}

/** Combine stereo into mono. */
export function toMono(buffer: AudioBuffer): AudioBuffer {
  const Ctx = window.AudioContext;
  const context = new Ctx();
  const output = context.createBuffer(1, buffer.length, buffer.sampleRate);
  const data = output.getChannelData(0);
  for (let i = 0; i < buffer.length; i += 1) {
    let sum = 0;
    for (let c = 0; c < buffer.numberOfChannels; c += 1) sum += buffer.getChannelData(c)[i] ?? 0;
    data[i] = sum / Math.max(1, buffer.numberOfChannels);
  }
  void context.close();
  return output;
}
