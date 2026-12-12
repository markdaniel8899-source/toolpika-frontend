# Studio Canvas component contract (read before writing any tool component)

Each tool is one default-exported React client component at
`C:\Scrap\Toolpika Website\frontend\src\components\tools\workspaces\<slug>.tsx`.
All 19 slugs are listed below. Match the production architecture exactly.

## Required skeleton

```tsx
"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { ToolPane, ToolShell, ToolBadge } from "../workspace-ui";
import { ImageMeta, ImagePill } from "../image-workspace-ui";
import {
  useStudioSource, StudioInput, StudioDrop, StudioStage, StudioSlider,
  StudioSegments, StudioPills, StudioNumber, StudioSwitch, StudioDownload,
  ColorPopover, AnchorGrid, CompareFrame, StudioImage, useFittedCanvas,
} from "./image-studio-ui";
import {
  clamp, formatBytes, baseName, newCanvas, toBlob, downloadBlob,
  downloadCanvas, canvasBytes, makeZip, extensionFor, hexToRgb, rgbToHex,
  roundRectPath, drawCover, fitDraw, unsharp, svgDataUrl, svgImage,
  SAMPLE_SVG, SAMPLE_ICON_SVG, type StudioSource,
} from "./image-studio-utils";

export default function MyTool() {
  const t = useTranslations("toolUi");
  const tw = useTranslations("tools");
  const studio = useStudioSource({ id: "<slug>-file", sample: "photo" });

  // state, effects, processing here

  return (
    <ToolShell
      slug="<slug>"
      title={tw("<slug>.title")}
      icon="Image"
      sampleLabel={tw("<slug>.trySample")}
      resetLabel={t("clear")}
      onSample={() => void studio.loadSample()}
      onReset={reset}
      bodyClassName="tp-image-body--7-5"
      ribbonNote={tw("<slug>.privacyRibbon")}
      input={
        <ToolPane id="<slug>-stage-title" title="Preview">
          <StudioInput controller={studio} />
          <StudioStage>
            {!studio.source ? (
              <StudioDrop controller={studio} title={t("dropImageHere")} hint="Drop, browse or press Ctrl+V to paste" />
            ) : ( /* canvas / image preview */ )}
          </StudioStage>
          <ImageMeta parts={studio.source ? [ { name: studio.source.file.name }, `${studio.source.image.naturalWidth} × ${studio.source.image.naturalHeight}`, formatBytes(studio.source.file.size) ] : []} />
          {studio.error ? <p className="tp-tool-error" role="alert">{studio.error}</p> : null}
        </ToolPane>
      }
      result={
        <ToolPane id="<slug>-controls-title" title="Options">
          {/* controls */}
          <StudioDownload label={t("download")} disabled={!studio.source} onClick={handleDownload} />
        </ToolPane>
      }
    />
  );
}
```

## Non-negotiable rules

1. `"use client"` first line. No `next/image`, no network requests, no `document` access during render (only inside handlers/effects).
2. Use `useStudioSource` for every image input. It already implements file upload, drag-and-drop and Ctrl+V clipboard paste. Never build a second file input or paste handler.
3. The empty state must be `!studio.source ? <StudioDrop ... /> : <real preview>`. `StudioDrop` is a real `<label>` linked to the hidden file input.
4. All processing must be real: canvas `drawImage`, `getImageData`, `toBlob`, ZIP etc. No fake/procedural output in place of user content. A generated sample is allowed only when `Try Sample` is clicked.
5. Download must be a real Blob/object URL anchor via `downloadBlob` / `downloadCanvas` / `makeZip`. `StudioDownload` is disabled until ready.
6. Controls: use the kit components. `ColorPopover` is the ONLY colour control — never use `<input type="color">`.
7. Translation labels: header/sample/ribbon come from `tw("<slug>.title")`, `tw("<slug>.trySample")`, `tw("<slug>.privacyRibbon")`. Generic buttons use `t("download")`, `t("clear")`, `t("chooseImage")`, `t("dropImageHere")`, `t("format")`, `t("quality")`, `t("replaceImage")`, `t("imageNote")`, `t("noImage")`. All OTHER control labels can be plain English strings — they are not in the message catalogue. Never call `t()` with an unknown key.
8. Keep each component self-contained. Any extra helper goes in the same file or in `image-studio-utils.ts` (do not edit shared files — tell the orchestrator if you need one).
9. TypeScript strict mode. Avoid unused imports/variables. No `any`. Use `type` imports where appropriate. ESLint enforces `@next/next/no-img-element`, so use `StudioImage` or add the inline eslint-disable comment.
10. Canvas previews: render `<canvas ref={canvasRef}>` inside `StudioStage`, call `useFittedCanvas(canvasRef, signature)` and draw in a `useEffect` keyed on source + options. The canvas export size stays at full source resolution; only the CSS size is fitted.
11. For tools with batched archives, build entries with `makeZip([{name, data}])` and download with `downloadBlob(zip, "name.zip")`.

## Kit API reference

### `useStudioSource({ id, sample?, accept?, maxBytes? })`
Returns `{ id, accept, source, error, busy, dragging, inputRef, loadFile, loadSample, clear, dragProps }`.
`source` is `StudioSource | null` = `{ url, file, image: HTMLImageElement, text?: string }`.
`sample`: `"photo"` (SVG sample artwork), `"vector"` (SVG sample), `"icon"` (512×512 white mark SVG), `"raster"` (960×540 raster PNG). Pick the one that makes the tool demo obvious: vector tools use `"vector"`/`"icon"`, HEIC tools use `"photo"`, placeholder generator needs NO source at all.

### UI components
- `StudioDrop({ controller, title, hint, badge? })`
- `StudioStage({ children, className?, style? })`
- `StudioSlider({ label, value, min, max, step?, unit?, onChange, disabled? })`
- `StudioSegments({ label, value, options: {value,label}[], onChange })` — generic over string union
- `StudioPills({ label?, value, options, onChange })`
- `StudioNumber({ label, value, onChange, suffix?, min?, max? })`
- `StudioSwitch({ label, checked, onChange })`
- `ColorPopover({ label, value, onChange, swatches? })`
- `AnchorGrid({ value, onChange })` — values tl,tc,tr,ml,c,mr,bl,bc,br
- `CompareFrame({ before, after, beforeLabel, afterLabel })` — self-contained before/after slider
- `StudioImage({ src, alt, className? })`
- `StudioDownload({ label, disabled?, onClick })`
- `useFittedCanvas(canvasRef, signature)`

### Utils
`clamp`, `formatBytes`, `baseName`, `loadImage`, `isVectorFile`, `readSource`,
`sampleFile`, `sampleRasterFile`, `SAMPLE_SVG`, `SAMPLE_ICON_SVG`, `svgDataUrl`,
`svgImage`, `newCanvas`, `toBlob`, `canvasBytes`, `downloadBlob`, `downloadCanvas`,
`extensionFor`, `hexToRgb`, `rgbToHex`, `roundRectPath`, `drawCover(ctx, image, sourceWidth, sourceHeight, x, y, w, h)`,
`fitDraw`, `unsharp`, `makeZip`.

### GIF frames (`image-studio-gif.ts`)
`decodeAnimatedImage(file): Promise<DecodedFrame[]>` where `DecodedFrame = { imageData, width, height, delayMs, index }`;
`frameCanvas(frame, width?)`, `frameDataUrl(frame, width?)`.

## The 19 slugs and their required behaviour

1. `image-watermark` — Image Watermark Adder (icon "Droplet" or "Stamp"): text/logo mode, 9-point anchor grid, tiled repeat, font selector, ColorPopover for text colour, opacity, logo size, rotation -45..45. Live canvas overlay and PNG download. Optional logo upload via a separate `<input type="file">` ref inside the component (this is a second file input, allowed because it is a logo, not the source).
2. `image-blur-redact` — Image Blur & Redact Tool (icon "ScanEye"): blur/pixelate modes, rect/circle/brush segmented shapes, pointer-drag on canvas to add spots, intensity slider, Undo Last, clear spots, live canvas render. Use `destination-in` masking with a blurred/pixelated copy.
3. `photo-filters` — Photo Filters & Color Adjuster (icon "SlidersHorizontal"): presets Original/Vivid/Warm/Cool/B&W Noir/Vintage (use `StudioPills`), brightness/contrast/saturation/exposure sliders, `CompareFrame` before/after, reset, download. Apply CSS filter string with `ctx.filter` on export.
4. `image-rotate-flip` — Image Rotate & Flip (icon "RotateCw"): 90° left/right, flip H/V, straighten -45..45 with auto-crop scale fill, reset, download. Use canvas transform with bounding-box expansion and 0.9 crop for fine angles.
5. `image-collage-maker` — Image Collage & Grid Maker (icon "LayoutGrid"): layouts 2×1,1×2,2×2,3×1,3×3,hero (1+2); ratios 1:1,4:5,16:9; gap and radius sliders; ColorPopover backdrop; canvas cells with `drawCover` and rounded clipping; PNG download.
6. `meme-generator` — Meme Generator (icon "MessageSquareText"): top/bottom text, "+ Add custom text" boxes, draggable caption layers, font Impact/Inter, text and stroke ColorPopover, size slider, canvas render with wrapped uppercase text and stroke; PNG download. Render overlay with absolutely positioned `.tp-studio-meme-layer` divs on top of a `StudioImage` and export via canvas `fillText`/`strokeText`.
7. `favicon-generator` — Favicon & App Icon Generator (icon "AppWindow"): sample `"icon"`; multi-size preview 16,32,180,512 on canvas; padding, shape square/rounded/circle, radius slider, background ColorPopover; download ZIP with four PNGs plus `manifest.json`.
8. `svg-to-png` — SVG to PNG Converter (icon "FileImage"): sample `"vector"`; scale 1×/2×/4× linked to Width/Height number inputs; transparent/white/custom background; top format switcher pills linking to other routes via plain `<a href>` is NOT needed — use `StudioPills` with labels PNG/JPG/WebP that show a note; real `svgImage`/canvas rasterisation with alpha; download PNG.
9. `svg-to-jpg` — SVG to JPG Converter (icon "FileImage"): same as above, white/custom background, quality slider, no alpha, JPEG download.
10. `svg-to-webp` — SVG to WebP Converter (icon "FileImage"): same, transparent/white/custom, quality slider, lossless/lossy mode, WebP download.
11. `heic-to-jpg` — HEIC to JPG Converter (icon "Image"): sample `"photo"`; import `heic2any` from "heic2any" (it is installed); decode HEIC/HEIF blobs to PNG blobs, queue preview, quality slider, EXIF keep/strip toggle, ZIP with converted JPGs and an `exif.json` sidecar when kept. Show a clear `ToolBadge` notice if the browser cannot decode HEIC. Because the sample is an SVG, decode it through the normal image path when it is not HEIC.
12. `heic-to-png` — HEIC to PNG Converter (icon "Image"): same batch pipeline, lossless PNG, EXIF sidecar, ZIP.
13. `image-upscaler` — Image Upscaler & Sharpener (icon "Expand"): 2×/4×, photo/illustration mode, sharpness slider, `CompareFrame` with base = original and after = upscaled canvas data URL, bicubic-style `imageSmoothingQuality = "high"` + `unsharp()` convolution, PNG download.
14. `image-frame-mockup` — Image Frame & Mockup Wrapper (icon "Frame"): clean/browser/polaroid/shadow styles, padding/radius, shadow none/soft/elevated, gradient or solid backdrop via ColorPopover swatches, canvas composition with browser dots and Polaroid caption, PNG download.
15. `image-grid-splitter` — Image Grid Splitter (icon "Grid2x2"): horizontal carousel/vertical/grid N×M, columns/rows numbers, JPG/PNG switcher, dashed overlay guides on preview, real slicing with source-resolution canvases, ZIP download of slices.
16. `image-metadata-viewer` — Image Metadata & DPI Inspector (icon "Info"): empty state shows four structured placeholder rows (Dimensions, Color space, DPI / PPI, File size) in the control pane; on load compute real dimensions, megapixels, aspect ratio, colour depth, DPI from PNG pHYs/JPEG APP0/JPEG APP1 where possible, plus parsed EXIF/IPTC/XMP tag list when present; live search filter; `Download metadata.json` button. Use `StudioImage` for preview.
17. `placeholder-image-generator` — Custom Placeholder Image Generator (icon "ImagePlus"): NO source upload — instant preview. Width/Height inputs, presets 1200×630, 1080×1080, 800×600, background/text ColorPopover, custom label, PNG/WebP/SVG segmented format, live canvas preview, download, and "Copy Data URL" button. Use `ToolShell` with `onSample` that just restores defaults.
18. `grayscale-duotone` — Grayscale & Duotone Filter (icon "Contrast"): grayscale/duotone switch, palettes Indigo & Mint / Sunset Gold / Cyberpunk Pink / Monochrome Sepia with custom shadow/highlight ColorPopovers, contrast slider, `getImageData` Rec.709 luminance mapping preserving alpha, PNG download.
19. `gif-frame-extractor` — GIF & Animated WebP Frame Extractor (icon "Film"): accept `image/gif,image/webp`; decode with `decodeAnimatedImage` from `./image-studio-gif`; thumbnail strip of frames; output PNG/JPG switcher; All Frames / Every Nth Frame with interval input; click a thumbnail to download that frame; bulk ZIP download. If WebCodecs is unavailable for animated WebP show a clear badge explaining the limitation.

## Verification before you finish

Run `cd "C:\Scrap\Toolpika Website\frontend"; npx tsc --noEmit` only if asked by the orchestrator. Do not run git commands. Do not capture screenshots. Do not edit `tool-workspace.tsx`, `registry.ts`, `messages/*`, or shared kit files.
