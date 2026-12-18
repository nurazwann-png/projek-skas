import { NextResponse, type NextRequest } from "next/server";
import { penggunaSemasa } from "@/lib/pelayan/sesi";
import { pegawaiPpd } from "@/lib/pelayan/ppk";
import { bacaLatihanStor, bacaPeserta, HARI_SIMPAN_PESERTA, padamPeserta, simpanPeserta, tambahAudit, tamatAksesPeserta } from "@/lib/pelayan/stor";

// Senarai peserta latihan (pilihan B, PDPA): nama + sekolah sahaja, tanpa skor atau ID.
//  - POST/DELETE: Admin Analisis PPK sahaja, bagi latihan yang telah diluluskan.
//  - GET: Admin, atau pegawai yang merancang latihan itu; akses tamat 30 hari selepas latihan Selesai.
//  Setiap pelepasan, paparan dan penarikan direkodkan dalam jejak audit (tanpa nama guru).
const TANPA_CACHE = { "Cache-Control": "no-store" };
const LULUS = new Set(["diluluskan", "dilaksana", "selesai"]);
const MAKS = 400;
const teks = (v: unknown, n: number) => (typeof v === "string" ? v.replace(/[\u0000-\u001f]/g, " ").replace(/\s+/g, " ").trim().slice(0, n) : "");

async function asas(req: NextRequest, id: string | null) {
  const u = await penggunaSemasa(req);
  if (!u) return { ralat: NextResponse.json({ ralat: "Sila log masuk." }, { status: 401, headers: TANPA_CACHE }) };
  if (!(await pegawaiPpd(u))) return { ralat: NextResponse.json({ ralat: "Hanya untuk pegawai PPD." }, { status: 403, headers: TANPA_CACHE }) };
  if (!id || !/^[\w-]{4,40}$/.test(id)) return { ralat: NextResponse.json({ ralat: "Latihan tidak sah." }, { status: 400, headers: TANPA_CACHE }) };
  const l = await bacaLatihanStor(id);
  if (!l) { await padamPeserta(id); return { ralat: NextResponse.json({ ralat: "Latihan tidak ditemui." }, { status: 404, headers: TANPA_CACHE }) }; } // latihan dipadam: buang senarai juga
  const admin = u.roles.includes("superadmin") || u.roles.includes("admin_ppk");
  return { u, l, admin };
}
const audit = (u: { id: string; nama: string }, tindakan: string, latihan: string, bil?: number) =>
  tambahAudit({ t: Date.now(), olehId: u.id, olehNama: u.nama, tempat: "ppk", tindakan, sasaranId: latihan, ...(bil != null ? { bil } : {}) });

export async function GET(req: NextRequest) {
  const id = req.nextUrl.searchParams.get("latihan");
  const a = await asas(req, id);
  if ("ralat" in a) return a.ralat;
  const { u, l, admin } = a;
  if (!admin && l.pemilik !== u.id) return NextResponse.json({ ralat: "Senarai peserta hanya untuk pegawai yang merancang latihan ini." }, { status: 403, headers: TANPA_CACHE });
  if (!LULUS.has(l.aliran || "")) return NextResponse.json({ ralat: "Senarai hanya tersedia selepas latihan diluluskan." }, { status: 403, headers: TANPA_CACHE });
  const tamat = tamatAksesPeserta(l);
  if (tamat && Date.now() > tamat) {
    await padamPeserta(id!); // tempoh simpanan tamat: padam
    return NextResponse.json({ ralat: `Tempoh akses tamat (${HARI_SIMPAN_PESERTA} hari selepas latihan selesai). Senarai telah dipadam.` }, { status: 410, headers: TANPA_CACHE });
  }
  const s = await bacaPeserta(id!);
  if (!s) return NextResponse.json({ ralat: "Admin belum melepaskan senarai peserta bagi latihan ini." }, { status: 404, headers: TANPA_CACHE });
  await audit(u, "ppk-peserta-lihat", id!, s.senarai.length);
  return NextResponse.json({ ...s, tamat, dilihatOleh: u.nama, t2: Date.now() }, { headers: TANPA_CACHE });
}

export async function POST(req: NextRequest) {
  let b: { latihan?: unknown; senarai?: unknown };
  try { b = await req.json(); } catch { return NextResponse.json({ ralat: "Permintaan tidak sah." }, { status: 400, headers: TANPA_CACHE }); }
  const id = typeof b.latihan === "string" ? b.latihan : null;
  const a = await asas(req, id);
  if ("ralat" in a) return a.ralat;
  const { u, l, admin } = a;
  if (!admin) return NextResponse.json({ ralat: "Hanya Admin Analisis PPK boleh melepaskan senarai peserta." }, { status: 403, headers: TANPA_CACHE });
  if (!LULUS.has(l.aliran || "")) return NextResponse.json({ ralat: "Luluskan latihan dahulu." }, { status: 400, headers: TANPA_CACHE });
  // Nama dan sekolah sahaja; medan lain (skor, ID, No. KP) dibuang
  const senarai = (Array.isArray(b.senarai) ? b.senarai : []).slice(0, MAKS)
    .map((x) => ({ nama: teks((x as Record<string, unknown>)?.nama, 120), sekolah: teks((x as Record<string, unknown>)?.sekolah, 120) }))
    .filter((x) => x.nama);
  if (!senarai.length) return NextResponse.json({ ralat: "Senarai kosong." }, { status: 400, headers: TANPA_CACHE });
  await simpanPeserta(id!, { senarai, oleh: u.id, namaOleh: u.nama, t: Date.now() });
  await audit(u, "ppk-peserta-lepas", id!, senarai.length);
  return NextResponse.json({ ok: true, bil: senarai.length }, { headers: TANPA_CACHE });
}

export async function DELETE(req: NextRequest) {
  const id = req.nextUrl.searchParams.get("latihan");
  const a = await asas(req, id);
  if ("ralat" in a) return a.ralat;
  if (!a.admin) return NextResponse.json({ ralat: "Hanya Admin Analisis PPK boleh menarik balik senarai." }, { status: 403, headers: TANPA_CACHE });
  await padamPeserta(id!);
  await audit(a.u, "ppk-peserta-tarik", id!);
  return NextResponse.json({ ok: true }, { headers: TANPA_CACHE });
}
