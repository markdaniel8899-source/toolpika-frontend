"use client";

import { useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { Binary } from "lucide-react";
import { PairWorkspace } from "./pair-workspace-ui";
import { SegmentedControl, ToolBadge } from "@/components/tools/workspace-ui";
import {
  TEXT_SAMPLE,
  decodeBinary,
  decodeDecimal,
  decodeHex,
  decodeUnicodeEscapes,
  textToEncodings,
} from "./ascii-hex-converter.logic";

type View = "hex" | "decimal" | "binary" | "unicode";

export default function AsciiHexConverter() {
  const tw = useTranslations("tools");
  const [source, setSource] = useState("");
  const [view, setView] = useState<View>("hex");

  const encodings = useMemo(() => textToEncodings(source), [source]);

  const decoded = useMemo(() => {
    if (!source.trim()) return { text: "", error: "" };
    switch (view) {
      case "hex":
        return decodeHex(source);
      case "decimal":
        return decodeDecimal(source);
      case "binary":
        return decodeBinary(source);
      default:
        return decodeUnicodeEscapes(source);
    }
  }, [source, view]);

  const activeOutput =
    view === "hex"
      ? encodings.hex
      : view === "decimal"
        ? encodings.decimal
        : view === "binary"
          ? encodings.binary
          : encodings.unicode;

  return (
    <PairWorkspace
      slug="ascii-hex-converter"
      title={tw("ascii-hex-converter.title")}
      icon="Binary"
      sampleLabel={tw("ascii-hex-converter.trySample")}
      resetLabel={tw("ascii-hex-converter.clear")}
      onSample={() => setSource(TEXT_SAMPLE)}
      onReset={() => setSource("")}
      inputLabel={tw("ascii-hex-converter.inputLabel")}
      inputHint={tw("ascii-hex-converter.inputHint")}
      inputValue={source}
      onInputChange={setSource}
      inputPlaceholder={tw("ascii-hex-converter.inputPlaceholder")}
      outputLabel={tw("ascii-hex-converter.outputLabel")}
      outputHint={tw("ascii-hex-converter.outputHint")}
      outputCode={activeOutput}
      outputLanguage="text"
      outputFileName={`ascii-${view}.txt`}
      outputEmptyTitle={tw("ascii-hex-converter.emptyTitle")}
      outputEmptyHint={tw("ascii-hex-converter.emptyHint")}
      outputEmptyIcon={<Binary aria-hidden="true" />}
      notice={decoded.error || undefined}
      noticeTone="danger"
      tabs={
        <SegmentedControl<View>
          label={tw("ascii-hex-converter.viewLabel")}
          value={view}
          options={[
            { value: "hex", label: tw("ascii-hex-converter.viewHex") },
            { value: "decimal", label: tw("ascii-hex-converter.viewDecimal") },
            { value: "binary", label: tw("ascii-hex-converter.viewBinary") },
            { value: "unicode", label: tw("ascii-hex-converter.viewUnicode") },
          ]}
          onChange={setView}
        />
      }
      outputFooter={
        source ? (
          <div className="flex flex-wrap items-center gap-2">
            <ToolBadge tone="neutral">
              {tw("ascii-hex-converter.bytesLabel")}: {encodings.byteLength}
            </ToolBadge>
            <ToolBadge tone="neutral">
              {tw("ascii-hex-converter.charsLabel")}: {encodings.charLength}
            </ToolBadge>
            {decoded.text ? (
              <ToolBadge tone="success">{tw("ascii-hex-converter.decodedLabel")}</ToolBadge>
            ) : null}
          </div>
        ) : null
      }
      outputChildren={
        decoded.text ? (
          <p className="tp-tool-hint" style={{ marginBottom: 10 }} aria-live="polite">
            {tw("ascii-hex-converter.decodedPrefix")} {decoded.text}
          </p>
        ) : null
      }
    />
  );
}
