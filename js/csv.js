/**
 * CSV parsing and export utilities
 */

/**
 * Parses CSV text (simple parser that supports quoted commas/newlines)
 */
export function parseCSV(text) {
  const rows = [];
  let i = 0,
    field = "",
    row = [],
    inQuotes = false;

  while (i < text.length) {
    const c = text[i];

    if (inQuotes) {
      if (c === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i += 2;
          continue;
        }
        inQuotes = false;
        i++;
        continue;
      }
      field += c;
      i++;
      continue;
    } else {
      if (c === '"') {
        inQuotes = true;
        i++;
        continue;
      }
      if (c === ",") {
        row.push(field);
        field = "";
        i++;
        continue;
      }
      if (c === "\r") {
        i++;
        continue;
      }
      if (c === "\n") {
        row.push(field);
        rows.push(row);
        field = "";
        row = [];
        i++;
        continue;
      }
      field += c;
      i++;
      continue;
    }
  }
  row.push(field);
  rows.push(row);
  return rows;
}

/**
 * Converts a CSV grid to an array of objects
 */
export function rowsToObjects(grid) {
  // find first non-empty row as header
  const headerRow = grid.find((r) => r.some((cell) => String(cell).trim() !== ""));
  if (!headerRow) return { headers: [], objects: [] };
  const headers = headerRow.map((h) => String(h).trim());

  const headerIdx = grid.indexOf(headerRow);
  const objects = [];

  for (let r = headerIdx + 1; r < grid.length; r++) {
    const arr = grid[r];
    // skip fully empty rows
    if (!arr || arr.every((cell) => String(cell ?? "").trim() === "")) continue;

    const obj = {};
    for (let c = 0; c < headers.length; c++) {
      const k = headers[c] || `col_${c}`;
      obj[k] = arr[c] ?? "";
    }
    objects.push(obj);
  }

  return { headers, objects };
}

/**
 * Escapes a value for CSV export
 */
export function csvEscape(v) {
  const s = String(v ?? "");
  if (/[",\n\r]/.test(s)) return `"${s.replaceAll('"', '""')}"`;
  return s;
}

/**
 * Exports voucher rows to CSV format
 */
export function exportToCSV(rows) {
  const headers = ["תיאור", "סכום מקורי", "סכום נוכחי", "נוצל", "הודעה מלאה"];
  const lines = [];
  lines.push(headers.map(csvEscape).join(","));

  for (const r of rows) {
    const line = [
      r["תיאור"] ?? "",
      Number.isFinite(r._orig) ? r._orig : r["סכום מקורי"] ?? "",
      Number.isFinite(r._curr) ? r._curr : r["סכום נוכחי"] ?? "",
      Number.isFinite(r._used) ? r._used : "",
      r["הודעה מלאה"] ?? "",
    ];
    lines.push(line.map(csvEscape).join(","));
  }

  return lines.join("\n");
}

/**
 * Downloads a CSV file
 */
export function downloadCSV(content, filename = "vouchers_export.csv") {
  const blob = new Blob([content], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

