import { NextResponse, type NextRequest } from "next/server";
import { createHash } from "node:crypto";
import { bacaAwam, bacaSemua, catatAktif, modDemo, tulis, versiStor, type Op } from "@/lib/pelayan/stor";
import { penggunaSemasa, tagBaris, tagBarisSah } from "@/lib/pelayan/sesi";
import { tapisStor } from "@/lib/pelayan/skop-stor";

const TANPA_CACHE = { "Cache-Control": "no-store" };
const REVISI = process.env.K_REVISION || String(Date.now()); // revisi Cloud Run; tempatan: masa pelayan dimulakan
const HAD_BADAN = 12 * 1024 * 1024; // sama dengan src/proxy.ts; baris gilir pelayar dihadkan oleh kuota localStorage

// Stor kongsi bagi pengguna yang log masuk, DITAPIS mengikut skop perananya (lib/pelayan/skop-stor.ts);
// sebelum log masuk hanya maklumat awam (senarai sekolah).
export async function GET(req: NextRequest) {
  const u = await penggunaSemasa(req);
  const asas = { demo: modDemo(), clientId: process.env.GOOGLE_CLIENT_ID || null };
  if (!u) return NextResponse.json({ ...asas, pengguna: null, stor: await bacaAwam() }, { status: 401, headers: TANPA_CACHE });
  catatAktif(u.id).catch(() => {});
  // ETag: segar semula berkala pelayar (setiap 60 s bagi setiap tab) mendapat 304 tanpa membaca/menapis seluruh stor
  // apabila tiada apa-apa berubah. Kandungan bergantung pada pengguna (penapisan skop) dan versi kod (revisi).
  const versi = await versiStor().catch(() => null);
  const etag = versi ? `"${createHash("sha256").update(`${u.id}|${versi}|${REVISI}`).digest("base64url").slice(0, 32)}"` : null;
  if (etag && req.headers.get("if-none-match") === etag) return new Response(null, { status: 304, headers: { ...TANPA_CACHE, ETag: etag } });
  const { stor, ditapis } = tapisStor(u, await bacaSemua());
  return NextResponse.json({ ...asas, pengguna: { id: u.id, tag: tagBaris(u.id) }, ditapis, stor }, { headers: etag ? { ...TANPA_CACHE, ETag: etag } : TANPA_CACHE });
}

export async function POST(req: NextRequest) {
  const u = await penggunaSemasa(req);
  if (!u) return NextResponse.json({ ralat: "Sila log masuk." }, { status: 401, headers: TANPA_CACHE });
  let ops: Op[];
  let tempat = "";
  try {
    const teks = await req.text();
    if (teks.length > HAD_BADAN) return NextResponse.json({ ralat: "Permintaan terlalu besar." }, { status: 413, headers: TANPA_CACHE });
    const b = JSON.parse(teks);
    ops = Array.isArray(b?.ops) ? b.ops : [];
    tempat = String(b?.tempat || "").slice(0, 40);
    // Baris gilir milik pengguna lain (cth. pelayar dikongsi): tolak supaya tidak ditulis atas nama sesi ini
    if (b?.tag !== undefined && !tagBarisSah(u.id, b.tag)) {
      return NextResponse.json({ ralat: "Perubahan tertunggak ini bukan milik pengguna yang log masuk.", bukanMilik: true }, { status: 409, headers: TANPA_CACHE });
    }
  } catch {
    return NextResponse.json({ ralat: "Permintaan tidak sah." }, { status: 400, headers: TANPA_CACHE });
  }
  const ditolak = await tulis(u, ops, tempat);
  return NextResponse.json({ ok: true, ditolak }, { headers: TANPA_CACHE });
}
