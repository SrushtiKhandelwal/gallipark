// Tiny CSV writer for the NMC exports (PRD N7). RFC 4180 quoting, CRLF line ends and a
// UTF-8 byte-order mark so Excel shows Hindi / Marathi lane names correctly.

export type Cell = string | number | boolean | null | undefined;

function cell(v: Cell): string {
  if (v == null) return "";
  let s = typeof v === "boolean" ? (v ? "yes" : "no") : String(v);
  // Neutralise spreadsheet formulas in free text (CSV injection).
  if (/^[=+\-@]/.test(s) && typeof v === "string") s = `'${s}`;
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function toCsv(header: string[], rows: Cell[][]): string {
  return "\uFEFF" + [header, ...rows].map((r) => r.map(cell).join(",")).join("\r\n") + "\r\n";
}

/** Response that downloads as a .csv file. */
export function csvResponse(filename: string, csv: string) {
  return new Response(csv, {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": `attachment; filename="${filename}"`,
      "cache-control": "no-store",
    },
  });
}

/** "2026-12-18 16:05" in Nagpur time. */
export function istStamp(d: Date): string {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(d);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
  return `${get("year")}-${get("month")}-${get("day")} ${get("hour")}:${get("minute")}`;
}

/** "2026-12-18" in Nagpur time, for file names. */
export function istDate(d: Date): string {
  return istStamp(d).slice(0, 10);
}
