import { NextResponse, type NextRequest } from "next/server";

// Pertahanan pusat bagi semua laluan API yang mengubah data (POST/PUT/PATCH/DELETE):
//  1. CSRF: tolak permintaan pelayar dari laman lain (Origin berbeza, atau Sec-Fetch-Site: cross-site).
//     Kuki sesi SameSite=Lax sudah menghalang kebanyakan kes; ini lapisan kedua yang juga meliputi log masuk.
//  2. Saiz badan: tolak awal (413) sebelum JSON dibaca ke dalam memori.
// Semakan Origin dalam setiap laluan dikekalkan (pertahanan berlapis).

const MB = 1024 * 1024;
// Semak Pencapaian menerima sijil sehingga 10MB dalam base64 (~13.4MB); laluan lain jauh lebih kecil.
const HAD_KHAS: [RegExp, number][] = [
  [/^\/api\/ai\/semak-pencapaian/, 16 * MB],
  [/^\/api\/ai\/pembantu$/, 9 * MB],
  [/^\/api\/(skas\/pps|skas\/panduan|ai\/ppk-peraturan|ppk\/gambar)/, 8 * MB],
  [/^\/api\/stor$/, 12 * MB], // baris gilir pelayar dihadkan oleh kuota localStorage (~5MB)
];
const HAD_LALAI = 2 * MB;
const DIKECUALIKAN = new Set(["/api/csp-laporan"]);

export function proxy(req: NextRequest) {
  const m = req.method;
  if (m === "GET" || m === "HEAD" || m === "OPTIONS") return NextResponse.next();
  const path = req.nextUrl.pathname;
  if (DIKECUALIKAN.has(path)) return NextResponse.next();

  const asal = req.headers.get("origin");
  if (asal) {
    let hos = "";
    try { hos = new URL(asal).host; } catch { /* Origin rosak */ }
    if (hos !== req.headers.get("host")) return NextResponse.json({ ralat: "Permintaan tidak dibenarkan." }, { status: 403 });
  } else if (req.headers.get("sec-fetch-site") === "cross-site") {
    return NextResponse.json({ ralat: "Permintaan tidak dibenarkan." }, { status: 403 });
  }

  const had = HAD_KHAS.find(([re]) => re.test(path))?.[1] ?? HAD_LALAI;
  const panjang = Number(req.headers.get("content-length") || 0);
  if (panjang > had) return NextResponse.json({ ralat: "Permintaan terlalu besar." }, { status: 413 });
  return NextResponse.next();
}

export const config = { matcher: "/api/:path*" };
