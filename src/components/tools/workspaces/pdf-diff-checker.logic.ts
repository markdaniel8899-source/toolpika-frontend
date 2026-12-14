/**
 * Pure text diffing for the PDF difference checker.
 *
 * The workspace component extracts the text of both documents. Everything
 * that decides what changed and how much it changed lives here so it can be
 * tested without a browser.
 */

export type DiffKind = "same" | "added" | "removed";

export interface DiffLine {
  kind: DiffKind;
  text: string;
}

/**
 * Compares two lists of lines using a longest common subsequence.
 *
 * The table is built with the classic dynamic programming approach. It keeps
 * the order of both documents, so a moved paragraph shows up as one removal
 * and one addition rather than as a rewrite of everything after it.
 */
export function diffLines(left: string[], right: string[]): DiffLine[] {
  const rows = left.length;
  const columns = right.length;

  // The table holds the length of the longest common subsequence for every
  // pair of prefixes.
  const table: number[][] = Array.from({ length: rows + 1 }, () => new Array<number>(columns + 1).fill(0));

  for (let row = rows - 1; row >= 0; row -= 1) {
    for (let column = columns - 1; column >= 0; column -= 1) {
      table[row][column] =
        left[row] === right[column]
          ? table[row + 1][column + 1] + 1
          : Math.max(table[row + 1][column], table[row][column + 1]);
    }
  }

  const result: DiffLine[] = [];
  let row = 0;
  let column = 0;

  while (row < rows && column < columns) {
    if (left[row] === right[column]) {
      result.push({ kind: "same", text: left[row] });
      row += 1;
      column += 1;
      continue;
    }
    if (table[row + 1][column] >= table[row][column + 1]) {
      result.push({ kind: "removed", text: left[row] });
      row += 1;
      continue;
    }
    result.push({ kind: "added", text: right[column] });
    column += 1;
  }

  while (row < rows) {
    result.push({ kind: "removed", text: left[row] });
    row += 1;
  }
  while (column < columns) {
    result.push({ kind: "added", text: right[column] });
    column += 1;
  }

  return result;
}

/**
 * Scores how alike two texts are, from 0 to 100.
 *
 * The score is the share of lines that survived the diff, so a document that
 * only changed one sentence still scores high.
 */
export function similarityScore(left: string, right: string): number {
  const leftLines = left.split("\n").map((line) => line.trim()).filter(Boolean);
  const rightLines = right.split("\n").map((line) => line.trim()).filter(Boolean);

  if (leftLines.length === 0 && rightLines.length === 0) return 100;
  if (leftLines.length === 0 || rightLines.length === 0) return 0;

  const diff = diffLines(leftLines, rightLines);
  const same = diff.filter((line) => line.kind === "same").length;
  const total = Math.max(leftLines.length, rightLines.length);
  return Math.round((same / total) * 100);
}

export interface DiffSummary {
  added: number;
  removed: number;
  unchanged: number;
  changed: boolean;
}

/** Counts what the diff added, removed and left alone. */
export function summarise(diff: DiffLine[]): DiffSummary {
  const added = diff.filter((line) => line.kind === "added").length;
  const removed = diff.filter((line) => line.kind === "removed").length;
  const unchanged = diff.filter((line) => line.kind === "same").length;
  return { added, removed, unchanged, changed: added > 0 || removed > 0 };
}

/** Splits extracted page text into trimmed, non-empty lines. */
export function toLines(text: string): string[] {
  return text
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line.length > 0);
}

/** A short sentence that describes the score in plain language. */
export function describeScore(score: number): string {
  if (score === 100) return "The two documents are identical.";
  if (score >= 90) return "The two documents are almost identical.";
  if (score >= 70) return "The two documents are similar with a few differences.";
  if (score >= 40) return "The two documents differ in several places.";
  return "The two documents are mostly different.";
}
