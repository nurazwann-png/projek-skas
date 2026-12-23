import type { NextRequest } from "next/server";

// Penerima laporan pelanggaran CSP (Content-Security-Policy-Report-Only dalam next.config.ts).
// Tiada data disimpan: ringkasan dicatat ke log pelayan supaya dasar boleh diketatkan kemudian.
// Dihadkan setiap instance supaya log tidak dibanjiri.
let tetingkap = 0, bil = 0;
const HAD_SEMINIT = 60;

export async function POST(req: NextRequest) {
  const kini = Math.floor(Date.now() / 60_000);
  if (kini !== tetingkap) { tetingkap = kini; bil = 0; }
  if (++bil > HAD_SEMINIT) return new Response(null, { status: 204 });
  try {
    const teks = (await req.text()).slice(0, 4000);
    const j = JSON.parse(teks) as { "csp-report"?: Record<string, unknown> } | Record<string, unknown>[];
    const r = (Array.isArray(j) ? (j[0]?.body as Record<string, unknown>) : j["csp-report"]) || {};
    const pilih = (k: string, k2: string) => String(r[k] ?? r[k2] ?? "").slice(0, 300);
    console.warn("CSP", JSON.stringify({
      arahan: pilih("violated-directive", "effectiveDirective"),
      disekat: pilih("blocked-uri", "blockedURL"),
      halaman: pilih("document-uri", "documentURL").replace(/[?#].*$/, ""),
      baris: r["line-number"] ?? r.lineNumber ?? null,
    }));
  } catch { /* laporan rosak: abaikan */ }
  return new Response(null, { status: 204 });
}
