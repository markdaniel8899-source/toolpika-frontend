"use client";

import { useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { Subtitles } from "lucide-react";
import { MediaDownload, MediaShell, downloadMedia, formatTime } from "./media-workspace-ui";
import { cleanCueText, formatTimecode, parseSubtitles, shiftCues, toSrt, toVtt } from "./video-utils.logic";

export default function SubtitleConverter() {
  const tw = useTranslations("tools");
  const k = "subtitle-converter";
  const [source, setSource] = useState("");
  const [target, setTarget] = useState<"srt" | "vtt">("vtt");
  const [shift, setShift] = useState("0");
  const [stripTags, setStripTags] = useState(true);

  const cues = useMemo(() => parseSubtitles(source), [source]);
  const shifted = useMemo(() => shiftCues(cues, Number(shift) || 0), [cues, shift]);
  const output = useMemo(() => {
    const prepared = stripTags
      ? shifted.map((cue) => ({ ...cue, text: cleanCueText(cue.text) }))
      : shifted;
    return target === "vtt" ? toVtt(prepared) : toSrt(prepared);
  }, [shifted, target, stripTags]);

  const sample = () => {
    setSource("1\n00:00:01,000 --> 00:00:04,000\n<i>Hello</i> and welcome.\n\n2\n00:00:05,000 --> 00:00:08,000\nThis is a subtitle file.");
    setShift("250");
  };

  return (
    <MediaShell
      slug={k}
      title={tw(`${k}.title`)}
      icon="Subtitles"
      sampleLabel={tw(`${k}.trySample`)}
      clearLabel={tw(`${k}.clear`)}
      onSample={sample}
      onReset={() => { setSource(""); setShift("0"); }}
      ribbonNote={tw(`${k}.privacyRibbon`)}
      stageTitle={tw(`${k}.stageTitle`)}
      controlTitle={tw(`${k}.controlTitle`)}
      stage={
        <>
          <textarea
            value={source}
            onChange={(event) => setSource(event.target.value)}
            placeholder={tw(`${k}.placeholder`)}
            spellCheck={false}
            className="tp-tool-editor scrollbar-thin"
            style={{ minHeight: 300 }}
            dir="ltr"
          />
          <p className="tp-tool-hint">{cues.length} {tw(`${k}.cuesLabel`)}</p>
        </>
      }
      controls={
        <>
          <label className="tp-tool-label" htmlFor="subtitle-target">{tw(`${k}.targetLabel`)}</label>
          <select id="subtitle-target" className="tp-media-field" value={target} onChange={(e) => setTarget(e.target.value as "srt" | "vtt")}>
            <option value="vtt">WebVTT (.vtt)</option>
            <option value="srt">SubRip (.srt)</option>
          </select>
          <label className="tp-tool-label" htmlFor="subtitle-shift">{tw(`${k}.shiftLabel`)}</label>
          <input id="subtitle-shift" className="tp-media-field" type="number" step="10" value={shift} onChange={(e) => setShift(e.target.value)} />
          <label className="tp-tool-check" htmlFor="subtitle-tags"><input id="subtitle-tags" type="checkbox" checked={stripTags} onChange={(e) => setStripTags(e.target.checked)} /><span>{tw(`${k}.stripLabel`)}</span></label>
          <div className="tp-media-metric"><span>{tw(`${k}.cuesLabel`)}</span><strong>{cues.length}</strong></div>
          <div className="tp-media-metric"><span>{tw(`${k}.firstCueLabel`)}</span><strong>{shifted[0] ? formatTimecode(shifted[0].start, ".") : "-"}</strong></div>
          <pre className="tp-tool-editor scrollbar-thin" style={{ minHeight: 120, whiteSpace: "pre-wrap" }} dir="ltr">{output}</pre>
          <MediaDownload label={tw(`${k}.downloadLabel`)} onClick={() => downloadMedia(new Blob([output], { type: "text/plain;charset=utf-8" }), `subtitles.${target}`)} disabled={!cues.length} />
        </>
      }
    />
  );
}
