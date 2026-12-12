/**
 * HEIC decoding for the Studio Canvas tools.
 *
 * This lives in its own module rather than in `image-studio-utils.ts` so the
 * `heic2any` bundle is only pulled into the two tools that actually handle
 * HEIC files. Keeping the dynamic import in the shared utilities module made
 * every image tool reference the decoder, which added a megabyte-scale chunk
 * to unrelated tools and produced duplicate loader entries in the build
 * manifest.
 *
 * The library touches `window` while it evaluates, so importing it at module
 * scope would break server rendering. It is therefore pulled in on demand the
 * first time a HEIC file is handled.
 */
export async function convertHeicToPng(file: File): Promise<Blob[]> {
  const heic = (await import("heic2any")) as unknown as {
    default?: (options: {
      blob: Blob;
      toType?: string;
      quality?: number;
      multiple?: true;
    }) => Promise<Blob | Blob[]>;
  };
  const convert = heic.default;
  if (!convert) throw new Error("heic_decoder_missing");
  const converted = await convert({ blob: file, toType: "image/png" });
  return Array.isArray(converted) ? converted : [converted];
}
