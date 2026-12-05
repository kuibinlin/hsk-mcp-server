// A small CSV reader for the dataset files.
//
// Handles what the files use: comma-separated cells, cells in double quotes
// when they contain a comma or a quote, "" for a quote inside such a cell,
// and a byte order mark at the start of the file.

/** Parse CSV text into one object per row, keyed by the header row. */
export function parseCsv(text: string): Record<string, string>[] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;

  const body = text.replace(/^﻿/, "");
  for (let i = 0; i < body.length; i++) {
    const ch = body[i];
    if (quoted) {
      if (ch === '"' && body[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') {
        quoted = false;
      } else {
        cell += ch;
      }
    } else if (ch === '"') {
      quoted = true;
    } else if (ch === "," || ch === "\n") {
      row.push(cell);
      cell = "";
      if (ch === "\n") {
        rows.push(row);
        row = [];
      }
    } else {
      cell += ch;
    }
  }
  // A last line without a line break at its end.
  if (cell !== "" || row.length > 0) rows.push([...row, cell]);

  const [header = [], ...records] = rows;
  return records.map((cells) =>
    Object.fromEntries(header.map((name, i) => [name, cells[i] ?? ""])),
  );
}
