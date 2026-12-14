"use client";

import { useMemo, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Shuffle } from "lucide-react";
import {
  CodeOutput,
  CopyButton,
  DownloadButton,
  ToolBadge,
  ToolEmpty,
  ToolPane,
  ToolShell,
} from "@/components/tools/workspace-ui";
import { SegmentedControl } from "@/components/tools/workspace-ui";
import {
  RANDOM_SAMPLE,
  balanceTeams,
  pickWinners,
  shuffle,
} from "./list-randomizer.logic";

type Mode = "shuffle" | "teams" | "winners";

type Draw =
  | { kind: "list"; items: string[] }
  | { kind: "teams"; teams: string[][] };

export default function ListRandomizer() {
  const tw = useTranslations("tools");
  const sourceRef = useRef<HTMLTextAreaElement | null>(null);
  const [source, setSource] = useState("");
  const [mode, setMode] = useState<Mode>("shuffle");
  const [teamCount, setTeamCount] = useState("2");
  const [winnerCount, setWinnerCount] = useState("3");
  const [ignoreBlanks, setIgnoreBlanks] = useState(true);
  const [draw, setDraw] = useState<Draw | null>(null);

  const names = useMemo(() => {
    const lines = source.split(/\r?\n/u);
    const cleaned = ignoreBlanks ? lines.map((line) => line.trim()).filter(Boolean) : lines;
    return cleaned;
  }, [source, ignoreBlanks]);

  const output = useMemo(() => {
    if (!draw) return "";
    if (draw.kind === "list") return draw.items.join("\n");
    return draw.teams
      .map((team, index) => `${tw("list-randomizer.teamLabel")} ${index + 1}\n${team.join("\n")}`)
      .join("\n\n");
  }, [draw, tw]);

  const run = () => {
    if (names.length === 0) return;
    if (mode === "shuffle") {
      setDraw({ kind: "list", items: shuffle(names) });
      return;
    }
    if (mode === "winners") {
      const count = Math.max(1, Math.floor(Number(winnerCount) || 1));
      setDraw({ kind: "list", items: pickWinners(names, count) });
      return;
    }
    const count = Math.max(2, Math.floor(Number(teamCount) || 2));
    setDraw({ kind: "teams", teams: balanceTeams(names, count) });
  };

  return (
    <ToolShell
      slug="list-randomizer"
      title={tw("list-randomizer.title")}
      icon="Shuffle"
      sampleLabel={tw("list-randomizer.trySample")}
      resetLabel={tw("list-randomizer.clear")}
      onSample={() => {
        setSource(RANDOM_SAMPLE.join("\n"));
        setDraw(null);
        sourceRef.current?.focus();
      }}
      onReset={() => {
        setSource("");
        setDraw(null);
        sourceRef.current?.focus();
      }}
      ribbonNote={tw("list-randomizer.privacyRibbon")}
      input={
        <ToolPane
          id="list-randomizer-input-title"
          title={tw("list-randomizer.inputLabel")}
          hint={tw("list-randomizer.inputHint")}
          footer={
            source ? (
              <div className="flex flex-wrap items-center gap-2">
                <ToolBadge tone="neutral">
                  {names.length} {tw("list-randomizer.entriesLabel")}
                </ToolBadge>
              </div>
            ) : null
          }
        >
          <textarea
            id="list-randomizer-source"
            ref={sourceRef}
            value={source}
            onChange={(event) => {
              setSource(event.target.value);
              setDraw(null);
            }}
            aria-label={tw("list-randomizer.inputLabel")}
            placeholder={tw("list-randomizer.inputPlaceholder")}
            spellCheck={false}
            dir="ltr"
            rows={12}
            className="tp-tool-editor scrollbar-thin !mt-2 !min-h-[240px]"
          />
        </ToolPane>
      }
      result={
        <ToolPane
          id="list-randomizer-result-title"
          title={tw("list-randomizer.outputLabel")}
          result
          actions={
            <>
              <CopyButton
                text={output}
                label={tw("list-randomizer.copyLabel")}
                copiedLabel={tw("list-randomizer.copiedLabel")}
              />
              <DownloadButton
                content={output || null}
                fileName="random-result.txt"
                label={tw("list-randomizer.downloadLabel")}
                variant="primary"
              />
            </>
          }
          footer={
            draw ? (
              <div className="flex flex-wrap items-center gap-2">
                <ToolBadge tone="success">{tw("list-randomizer.drawnLabel")}</ToolBadge>
                {draw.kind === "teams"
                  ? draw.teams.map((team, index) => (
                      <ToolBadge key={index} tone="neutral">
                        {tw("list-randomizer.teamLabel")} {index + 1}: {team.length}
                      </ToolBadge>
                    ))
                  : null}
              </div>
            ) : null
          }
        >
          {names.length === 0 ? (
            <ToolEmpty
              icon={<Shuffle className="h-5 w-5" aria-hidden="true" />}
              title={tw("list-randomizer.emptyTitle")}
              hint={tw("list-randomizer.emptyHint")}
            />
          ) : !draw ? (
            <ToolEmpty
              icon={<Shuffle className="h-5 w-5" aria-hidden="true" />}
              title={tw("list-randomizer.readyTitle")}
              hint={tw("list-randomizer.readyHint")}
            />
          ) : (
            <CodeOutput
              code={output}
              language="text"
              label={tw("list-randomizer.outputLabel")}
              fileName="random-result.txt"
              mimeType="text/plain;charset=utf-8"
              downloadTone="primary"
              bodyClassName="scrollbar-thin"
            />
          )}
        </ToolPane>
      }
      tabs={
        <SegmentedControl<Mode>
          label={tw("list-randomizer.modeLabel")}
          value={mode}
          options={[
            { value: "shuffle", label: tw("list-randomizer.modeShuffle") },
            { value: "teams", label: tw("list-randomizer.modeTeams") },
            { value: "winners", label: tw("list-randomizer.modeWinners") },
          ]}
          onChange={(value) => {
            setMode(value);
            setDraw(null);
          }}
        />
      }
      options={
        <div className="tp-tool-options-grid tp-tool-options-grid--two">
          {mode === "teams" ? (
            <div className="tp-tool-group tp-tool-group--flush">
              <label className="tp-tool-label" htmlFor="list-randomizer-teams">
                {tw("list-randomizer.teamCountLabel")}
              </label>
              <input
                id="list-randomizer-teams"
                type="number"
                min={2}
                max={50}
                value={teamCount}
                onChange={(event) => setTeamCount(event.target.value)}
                className="tp-tool-field"
              />
              <p className="tp-tool-hint !mt-1.5">{tw("list-randomizer.teamCountHint")}</p>
            </div>
          ) : null}

          {mode === "winners" ? (
            <div className="tp-tool-group tp-tool-group--flush">
              <label className="tp-tool-label" htmlFor="list-randomizer-winners">
                {tw("list-randomizer.winnerCountLabel")}
              </label>
              <input
                id="list-randomizer-winners"
                type="number"
                min={1}
                max={100}
                value={winnerCount}
                onChange={(event) => setWinnerCount(event.target.value)}
                className="tp-tool-field"
              />
              <p className="tp-tool-hint !mt-1.5">{tw("list-randomizer.winnerCountHint")}</p>
            </div>
          ) : null}

          <div className="tp-tool-group tp-tool-group--flush">
            <label className="tp-tool-check" htmlFor="list-randomizer-ignore-blanks">
              <input
                id="list-randomizer-ignore-blanks"
                type="checkbox"
                checked={ignoreBlanks}
                onChange={(event) => setIgnoreBlanks(event.target.checked)}
              />
              <span>{tw("list-randomizer.ignoreBlanksLabel")}</span>
            </label>
            <p className="tp-tool-hint !mt-1">{tw("list-randomizer.ignoreBlanksHint")}</p>
          </div>

          <div className="tp-tool-group tp-tool-group--flush">
            <button
              type="button"
              className="tp-btn tp-btn-primary"
              onClick={run}
              disabled={names.length === 0}
            >
              {mode === "shuffle"
                ? tw("list-randomizer.runShuffleLabel")
                : mode === "teams"
                  ? tw("list-randomizer.runTeamsLabel")
                  : tw("list-randomizer.runWinnersLabel")}
            </button>
            <p className="tp-tool-hint !mt-1.5">{tw("list-randomizer.runHint")}</p>
          </div>
        </div>
      }
    />
  );
}
