/**
 * A Markdown table builder.
 *
 * The grid is plain data so the spreadsheet editor, the CSV import and the
 * three exporters all work on the same shape.
 */

export type CellAlign = "left" | "center" | "right";

export interface TableGrid {
  /** The rows of the table. The first row is the header. */
  rows: string[][];
  /** The alignment of each column. A null value means the default. */
  aligns: (CellAlign | null)[];
}

/** A small grid with one header row and two body rows. */
export function emptyGrid(): TableGrid {
  return {
    rows: [["Column 1", "Column 2", "Column 3"], ["Value 1", "Value 2", "Value 3"], ["", "", ""]],
    aligns: [null, null, null],
  };
}

/** Makes sure the grid is rectangular and the alignment list matches. */
export function normaliseGrid(grid: TableGrid): TableGrid {
  const width = Math.max(1, ...grid.rows.map((row) => row.length));
  const rows = grid.rows.map((row) => {
    const copy = [...row];
    while (copy.length < width) copy.push("");
    return copy;
  });
  const aligns = [...grid.aligns];
  while (aligns.length < width) aligns.push(null);
  aligns.length = width;
  return { rows, aligns };
}

/**
 * Parses pasted CSV or tab separated text into rows.
 *
 * The delimiter is chosen by looking for the first line that contains a tab,
 * a comma or a semicolon.
 */
export function parseDelimited(text: string): string[][] {
  const clean = text.replace(/\r\n?/gu, "\n").replace(/\n$/u, "");
  if (!clean.trim()) return [];
  const firstLine = clean.split("\n")[0] ?? "";
  const tabs = (firstLine.match(/\t/gu) ?? []).length;
  const commas = (firstLine.match(/,/gu) ?? []).length;
  const semicolons = (firstLine.match(/;/gu) ?? []).length;
  let delimiter = ",";
  if (tabs > commas && tabs >= semicolons) delimiter = "\t";
  else if (semicolons > commas) delimiter = ";";

  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;

  for (let index = 0; index < clean.length; index += 1) {
    const char = clean[index];
    if (quoted) {
      if (char === '"') {
        if (clean[index + 1] === '"') {
          cell += '"';
          index += 1;
        } else {
          quoted = false;
        }
      } else {
        cell += char;
      }
      continue;
    }
    if (char === '"' && cell.length === 0) {
      quoted = true;
      continue;
    }
    if (char === delimiter) {
      row.push(cell);
      cell = "";
      continue;
    }
    if (char === "\n") {
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
      continue;
    }
    cell += char;
  }
  row.push(cell);
  rows.push(row);
  return rows.filter((entry) => entry.some((value) => value.trim().length > 0));
}

/** The alignment markers used in a Markdown separator row. */
export function alignMarker(align: CellAlign | null): string {
  if (align === "center") return ":---:";
  if (align === "right") return "---:";
  if (align === "left") return ":---";
  return "---";
}

/** Escapes the pipe character so a cell cannot break the table. */
export function escapeCell(value: string): string {
  return value.replace(/\|/gu, "\\|");
}

/** Builds the Markdown table. */
export function toMarkdown(grid: TableGrid): string {
  const { rows, aligns } = normaliseGrid(grid);
  if (rows.length === 0) return "";
  const width = aligns.length;
  const lines: string[] = [];
  const header = rows[0] ?? [];
  lines.push(`| ${Array.from({ length: width }, (_, index) => escapeCell(header[index] ?? "")).join(" | ")} |`);
  lines.push(`| ${Array.from({ length: width }, (_, index) => alignMarker(aligns[index] ?? null)).join(" | ")} |`);
  for (const row of rows.slice(1)) {
    lines.push(`| ${Array.from({ length: width }, (_, index) => escapeCell(row[index] ?? "")).join(" | ")} |`);
  }
  return lines.join("\n");
}

/** Builds the HTML table. */
export function toHtml(grid: TableGrid): string {
  const { rows, aligns } = normaliseGrid(grid);
  if (rows.length === 0) return "";
  const width = aligns.length;
  const header = rows[0] ?? [];
  const head = Array.from({ length: width }, (_, index) =>
    `<th${alignAttribute(aligns[index] ?? null)}>${escapeHtml(header[index] ?? "")}</th>`,
  ).join("");
  const body = rows
    .slice(1)
    .map((row) => {
      const cells = Array.from({ length: width }, (_, index) =>
        `<td${alignAttribute(aligns[index] ?? null)}>${escapeHtml(row[index] ?? "")}</td>`,
      ).join("");
      return `  <tr>${cells}</tr>`;
    })
    .join("\n");
  return ["<table>", "  <thead>", `    <tr>${head}</tr>`, "  </thead>", "  <tbody>", body, "  </tbody>", "</table>"].join("\n");
}

function alignAttribute(align: CellAlign | null): string {
  if (!align) return "";
  return ` style="text-align: ${align}"`;
}

const HTML_AMP = String.fromCharCode(38);
const HTML_LT = String.fromCharCode(60);
const HTML_GT = String.fromCharCode(62);

/** Escapes the characters that would otherwise break HTML. */
export function escapeHtml(value: string): string {
  return value
    .split(HTML_AMP).join(`${HTML_AMP}amp;`)
    .split(HTML_LT).join(`${HTML_LT}lt;`)
    .split(HTML_GT).join(`${HTML_GT}gt;`);
}

/** Builds the plain text table drawn with box characters. */
export function toAscii(grid: TableGrid): string {
  const { rows } = normaliseGrid(grid);
  if (rows.length === 0) return "";
  const width = rows[0]?.length ?? 1;
  const widths: number[] = [];
  for (let column = 0; column < width; column += 1) {
    let longest = 0;
    for (const row of rows) longest = Math.max(longest, (row[column] ?? "").length);
    widths.push(Math.max(3, longest));
  }
  const line = (left: string, middle: string, right: string) =>
    left + widths.map((size) => "-".repeat(size + 2)).join(middle) + right;
  const render = (row: string[]) =>
    `| ${widths.map((size, column) => (row[column] ?? "").padEnd(size)).join(" | ")} |`;

  const lines: string[] = [line("+", "+", "+"), render(rows[0] ?? []), line("+", "+", "+")];
  for (const row of rows.slice(1)) {
    lines.push(render(row));
    lines.push(line("+", "+", "+"));
  }
  return lines.join("\n");
}

/** Counts the rows and the columns of a grid. */
export function gridSize(grid: TableGrid): { rows: number; columns: number } {
  const { rows, aligns } = normaliseGrid(grid);
  return { rows: rows.length, columns: aligns.length };
}
