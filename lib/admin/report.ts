// Monthly store report as CSV or PDF, for answering a store's support request.
// The PDF is a plain one-page text document written by hand, so no PDF library is needed.
import type { StoreMonth } from "./api";

export type Report = { store_name: string; kind: string; month: string; stats: StoreMonth };

function lines(r: Report): string[][] {
  const s = r.stats;
  return [
    ["Store", r.store_name],
    ["Type", r.kind === "integration" ? "Store website (Munshi Konnect / external search)" : "Munshi Mart store"],
    ["Month", r.month.slice(0, 7)],
    ["Searches the store appeared in", String(s.searches_appeared ?? 0)],
    ["Impressions (times shown in results)", String(s.impressions ?? 0)],
    ["Clicks (selected in results)", String(s.clicks ?? 0)],
    ["Product page views", String(s.views ?? 0)],
    ["Outbound clicks (sent to the store's website)", String(s.outbound_clicks ?? 0)],
    ["Orders", String(s.orders ?? 0)],
    ...(s.utm || []).map((u) => [`utm tags (${u.outbound_clicks} clicks)`, `utm_source=${u.utm_source}&utm_medium=${u.utm_medium}&utm_campaign=${u.utm_campaign}`]),
    ["Figures", s.final ? "Final (built after the month ended)" : "Provisional (counted so far; the month is not finished)"],
  ];
}

// A cell a spreadsheet would run as a formula (also after a tab or carriage return) starts with an apostrophe.
const csvCell = (v: string) => (/[",\n\r]/.test(v) || /^[=+\-@\t\r]/.test(v) ? `"${(/^[=+\-@\t\r]/.test(v) ? `'${v}` : v).replace(/"/g, '""')}"` : v);
export function reportCsv(r: Report): string {
  return ["Field,Value", ...lines(r).map(([k, v]) => `${csvCell(k)},${csvCell(v)}`)].join("\r\n") + "\r\n";
}

// PDF strings: a backslash and both brackets get a backslash in front.
export const pdfText = (v: string) => v.replace(/[^\x20-\x7e]/g, "?").replace(/([\\()])/g, "\\$1");
export function reportPdf(r: Report): Uint8Array {
  const rows = [["Munshi monthly store report", ""], ["", ""], ...lines(r), ["", ""], ["Prepared by Munshi from its own traffic records. Compare outbound clicks with the utm tags in your analytics.", ""]];
  const ops = rows.map(([k, v], i) => {
    const y = 790 - i * 22;
    const size = i === 0 ? 16 : 10;
    return `BT /F1 ${size} Tf 50 ${y} Td (${pdfText(k)}) Tj ET${v ? ` BT /F1 10 Tf 330 ${y} Td (${pdfText(v.length > 60 ? `${v.slice(0, 57)}...` : v)}) Tj ET` : ""}`;
  }).join("\n");
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 5 0 R >> >> /Contents 4 0 R >>",
    `<< /Length ${ops.length} >>\nstream\n${ops}\nendstream`,
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
  ];
  let out = "%PDF-1.4\n";
  const offsets: number[] = [];
  objects.forEach((body, i) => { offsets.push(out.length); out += `${i + 1} 0 obj\n${body}\nendobj\n`; });
  const xref = out.length;
  out += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${offsets.map((o) => `${String(o).padStart(10, "0")} 00000 n \n`).join("")}`;
  out += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return new TextEncoder().encode(out);
}
