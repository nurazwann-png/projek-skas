import { NextResponse, type NextRequest } from "next/server";
import { penggunaSemasa } from "@/lib/pelayan/sesi";
import { pegawaiPpd } from "@/lib/pelayan/ppk";
import { bacaGambar, bacaLatihanStor, HAD_GAMBAR, kiraGambar, padamGambar, simpanGambar } from "@/lib/pelayan/stor";

// Gambar aktiviti untuk laporan OPR.
//  - GET: pegawai PPD yang boleh melihat latihan (pemilik, Admin, atau latihan yang telah diluluskan).
//  - POST / DELETE: pemilik latihan atau Admin, semasa laporan diisi (dilaksana); Admin pada bila-bila masa.
// Gambar dimampatkan di pelayar (JPEG, sisi terpanjang ≤ 1600 px) sebelum dihantar.
const TANPA_CACHE = { "Cache-Control": "no-store" };
const MAKS_BAIT = 900 * 1024;
const JENIS = new Set(["image/jpeg", "image/png", "image/webp"]);
const LIHAT = new Set(["diluluskan", "dilaksana", "selesai"]);
const sahId = (v: string | null) => (v && /^[\w-]{4,40}$/.test(v) ? v : null);
const ralat = (mesej: string, status: number) => NextResponse.json({ ralat: mesej }, { status, headers: TANPA_CACHE });

async function asas(req: NextRequest, latihan: string | null) {
  const u = await penggunaSemasa(req);
  if (!u) return { r: ralat("Sila log masuk.", 401) };
  if (!(await pegawaiPpd(u))) return { r: ralat("Hanya untuk pegawai PPD.", 403) };
  if (!latihan) return { r: ralat("Latihan tidak sah.", 400) };
  const l = await bacaLatihanStor(latihan);
  if (!l) return { r: ralat("Latihan tidak ditemui.", 404) };
  const admin = u.roles.includes("superadmin") || u.roles.includes("admin_ppk");
  return { u, l, admin, milik: l.pemilik === u.id };
}

export async function GET(req: NextRequest) {
  const latihan = sahId(req.nextUrl.searchParams.get("latihan")), id = sahId(req.nextUrl.searchParams.get("id"));
  const a = await asas(req, latihan);
  if ("r" in a) return a.r;
  if (!a.admin && !a.milik && !LIHAT.has(a.l.aliran || "")) return ralat("Tiada akses.", 403);
  const g = id ? await bacaGambar(latihan!, id) : undefined;
  if (!g) return ralat("Gambar tidak ditemui.", 404);
  return new NextResponse(Buffer.from(g.data, "base64"), {
    headers: { "Content-Type": g.jenis, "Cache-Control": "private, max-age=86400, immutable", "X-Content-Type-Options": "nosniff" },
  });
}

export async function POST(req: NextRequest) {
  let b: { latihan?: unknown; data?: unknown };
  try { b = await req.json(); } catch { return ralat("Permintaan tidak sah.", 400); }
  const latihan = sahId(typeof b.latihan === "string" ? b.latihan : null);
  const a = await asas(req, latihan);
  if ("r" in a) return a.r;
  if (!a.admin && !(a.milik && a.l.aliran === "dilaksana")) return ralat("Gambar hanya boleh dimuat naik oleh pegawai yang merancang latihan semasa mengisi laporan.", 403);
  const m = typeof b.data === "string" ? b.data.match(/^data:(image\/[a-z]+);base64,([A-Za-z0-9+/=]+)$/) : null;
  if (!m || !JENIS.has(m[1])) return ralat("Format gambar tidak disokong (JPEG, PNG atau WebP sahaja).", 400);
  const bait = Buffer.from(m[2], "base64");
  // Semak tandatangan fail sebenar, bukan hanya label jenis
  const jpeg = bait[0] === 0xff && bait[1] === 0xd8, png = bait.subarray(0, 4).toString("hex") === "89504e47", webp = bait.subarray(8, 12).toString("ascii") === "WEBP";
  if (!(jpeg || png || webp)) return ralat("Fail bukan gambar yang sah.", 400);
  if (bait.length > MAKS_BAIT) return ralat("Gambar terlalu besar.", 413);
  if ((await kiraGambar(latihan!)) >= HAD_GAMBAR) return ralat(`Had ${HAD_GAMBAR} gambar bagi setiap latihan.`, 400);
  const id = `g${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
  await simpanGambar(latihan!, id, { data: bait.toString("base64"), jenis: jpeg ? "image/jpeg" : png ? "image/png" : "image/webp", saiz: bait.length, oleh: a.u.id, t: Date.now() });
  return NextResponse.json({ ok: true, id }, { headers: TANPA_CACHE });
}

export async function DELETE(req: NextRequest) {
  const latihan = sahId(req.nextUrl.searchParams.get("latihan")), id = sahId(req.nextUrl.searchParams.get("id"));
  const a = await asas(req, latihan);
  if ("r" in a) return a.r;
  if (!a.admin && !(a.milik && a.l.aliran === "dilaksana")) return ralat("Tiada kebenaran memadam gambar ini.", 403);
  if (!id) return ralat("Gambar tidak sah.", 400);
  await padamGambar(latihan!, id);
  return NextResponse.json({ ok: true }, { headers: TANPA_CACHE });
}
