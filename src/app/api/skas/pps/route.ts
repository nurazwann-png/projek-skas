import Anthropic from "@anthropic-ai/sdk";
import { semakHad } from "@/lib/pelayan/had-kadar";
import { NextResponse, type NextRequest } from "next/server";
import { adminPps, aksesPps } from "@/lib/pelayan/pps-akses";
import { penggunaSemasa } from "@/lib/pelayan/sesi";
import { aiSedia, klienAI, MODEL_AI } from "@/lib/pelayan/ai";
import { bacaKoleksi, bacaPps, padamPps, semuaPps, senaraiPengguna, simpanPps, tambahAudit } from "@/lib/pelayan/stor";
import { agihMengikutPeraturan, ASPEK, ASPEK_UNIT, KOD_ASPEK, ringkasanAgihan, type AgihanPps, type GuruPps, type Tugasan } from "@/lib/skas/pps";

/** Ralat yang mesejnya selamat dipaparkan kepada pengguna. */
class RalatPengguna extends Error {}

// Agihan Aspek Kepada PPS (SK@S, Komponen Pengurusan Kami).
//  POST { mod: "analisis", namaFail, data (base64) }: baca senarai guru (.xlsx/.csv), jana cadangan; TIDAK disimpan.
//  POST { mod: "analisis", senarai: [{nama, jawatan}] }: sama, daripada senarai guru sistem (disemak pentadbir)
//  GET ?mod=sistem: senarai guru sekolah dalam sistem (nama + jawatan profil)
//  GET ?mod=pantau: semua sekolah dan agihan masing-masing (Admin SK@S / Superadmin, baca sahaja)
//  PUT  { kod?, agihan }: simpan agihan yang telah disemak.   GET ?kod=   DELETE ?kod=
// Akses: Pentadbir SK@S sekolah itu (baca dan tulis), Admin SK@S / Superadmin (baca sahaja; lihat pps-akses.ts).
// AI hanya menerima teks tugas yang tidak dikenali (tanpa nama guru).
export const maxDuration = 60;
const TANPA_CACHE = { "Cache-Control": "no-store" };
const MAKS_GURU = 300;
const MAKS_FAIL = 2_000_000;
const teks = (v: unknown, n: number) => (typeof v === "string" ? v.replace(/[\u0000-\u001f]/g, " ").replace(/\s+/g, " ").trim().slice(0, n) : "");
const jawab = (b: unknown, status = 200) => NextResponse.json(b, { status, headers: TANPA_CACHE });


/* ── Baca fail senarai guru ─────────────────────────────────────────── */
function csvKeBaris(t: string): string[][] {
  const pemisah = (t.split("\n")[0].match(/;/g) || []).length > (t.split("\n")[0].match(/,/g) || []).length ? ";" : ",";
  const baris: string[][] = []; let r: string[] = [], sel = "", petik = false;
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (petik) { if (c === '"' && t[i + 1] === '"') { sel += '"'; i++; } else if (c === '"') petik = false; else sel += c; continue; }
    if (c === '"') petik = true;
    else if (c === pemisah) { r.push(sel); sel = ""; }
    else if (c === "\n") { r.push(sel); baris.push(r); r = []; sel = ""; }
    else if (c !== "\r") sel += c;
  }
  r.push(sel); baris.push(r);
  return baris;
}
async function bacaFail(namaFail: string, buf: Buffer): Promise<string[][]> {
  if (/\.csv$/i.test(namaFail)) return csvKeBaris(buf.toString("utf8").replace(/^﻿/, ""));
  if (!/\.xlsx$/i.test(namaFail)) throw new RalatPengguna("Hanya fail Excel (.xlsx) atau CSV dibenarkan.");
  const { default: bacaXlsx } = await import("read-excel-file/node");
  const helaian = await bacaXlsx(buf);
  // Pilih helaian yang ada lajur Nama dan Jawatan/Tugas; jika tiada, helaian pertama
  const semua = helaian.map((h) => h.data.map((r) => r.map((v) => (v == null ? "" : v instanceof Date ? v.toISOString().slice(0, 10) : String(v)))));
  return semua.find((t) => cariTajuk(t)) || semua[0] || [];
}
const RE_NAMA = /^(NAMA|NAMA GURU|NAMA PENUH|NAMA PEGAWAI|NAMA STAF)\b/;
const RE_JAWATAN = /(JAWATAN|TUGAS|PERANAN|PORTFOLIO|AJK|TANGGUNGJAWAB|BIDANG TUGAS|UNIT)/;
function cariTajuk(t: string[][]) {
  for (let i = 0; i < Math.min(15, t.length); i++) {
    const r = t[i].map((x) => String(x).toUpperCase().trim());
    const nama = r.findIndex((x) => RE_NAMA.test(x));
    const jaw = r.map((x, j) => (RE_JAWATAN.test(x) && j !== nama ? j : -1)).filter((j) => j >= 0);
    if (nama >= 0 && jaw.length) return { i, nama, jaw };
  }
  return null;
}
function keGuru(t: string[][]): GuruPps[] {
  const tj = cariTajuk(t);
  if (!tj) throw new RalatPengguna('Lajur "Nama" dan "Jawatan/Tugas" tidak dijumpai. Guna templat yang disediakan.');
  const guru: GuruPps[] = [];
  for (const r of t.slice(tj.i + 1)) {
    const nama = teks(r[tj.nama], 120).toUpperCase();
    if (!nama || /^(JUMLAH|BIL|NAMA)$/i.test(nama)) continue;
    const jawatan = tj.jaw.map((j) => teks(r[j], 600)).filter(Boolean).join("; ");
    guru.push({ id: `g${guru.length + 1}`, nama, jawatan });
    if (guru.length >= MAKS_GURU) break;
  }
  if (!guru.length) throw new RalatPengguna("Tiada staf dalam fail.");
  return guru;
}

/* ── AI untuk tugas yang tidak dikenali ─────────────────────────────── */
const ALAT: Anthropic.Tool = {
  name: "padankan_tugas",
  description: "Padankan setiap tugas guru dengan aspek SKPM Kualiti@Sekolah Standard 1 hingga 3.3 yang berkaitan.",
  input_schema: {
    type: "object",
    properties: {
      padanan: {
        type: "array",
        items: {
          type: "object",
          properties: {
            tugas: { type: "string", description: "Teks tugas tepat seperti diberi" },
            aspek: { type: "array", items: { type: "string" }, description: "Kod aspek (contoh 2.4.1, 3.2.2.1). Kosong jika tiada yang berkaitan." },
            sebab: { type: "string", description: "Sebab ringkas (satu ayat)" },
          },
          required: ["tugas", "aspek", "sebab"],
        },
      },
    },
    required: ["padanan"],
  },
};
async function padanAi(tugas: string[]) {
  const senarai = ASPEK.map((a) => `${a.kod} [${a.kumpulan}] ${a.nama}`).join("\n");
  const res = await klienAI().messages.create({
    model: MODEL_AI,
    max_tokens: 4000,
    system: "Anda membantu Pentadbir Sekolah menetapkan Pasukan Pelaksana Standard (PPS) mengikut Panduan Pelaksanaan SKPM Kualiti@Sekolah 2026. Padankan tugas guru dengan aspek yang tugas itu urus secara langsung sahaja. Jangan padankan tugas umum. Standard 1 hanya untuk Guru Penolong Kanan. Aspek 3.2.2, 3.2.3 dan 3.2.4 hanya untuk Guru Penasihat dan ditetapkan berasingan; jangan padankan tugas dengan aspek itu. Jawab dalam Bahasa Melayu.",
    tools: [ALAT],
    messages: [{ role: "user", content: `SENARAI ASPEK:\n${senarai}\n\nTUGAS GURU (${tugas.length}):\n${tugas.map((t, i) => `${i + 1}. ${t}`).join("\n")}\n\nJawab dengan memanggil alat padankan_tugas sekali sahaja.` }],
  });
  const blok = res.content.find((x): x is Anthropic.ToolUseBlock => x.type === "tool_use");
  const p = (blok?.input as { padanan?: unknown })?.padanan;
  return (Array.isArray(p) ? p : []).map((x: Record<string, unknown>) => ({
    tugas: teks(x.tugas, 120), sebab: teks(x.sebab, 300),
    aspek: (Array.isArray(x.aspek) ? x.aspek : []).map((k) => teks(k, 10)).filter((k) => KOD_ASPEK.has(k) && !k.startsWith("1.") && !ASPEK_UNIT.includes(k)).slice(0, 4),
  }));
}

/* ── Laluan ─────────────────────────────────────────────────────────── */
export async function GET(req: NextRequest) {
  const mod = req.nextUrl.searchParams.get("mod");
  if (mod === "pantau") {
    const u = await penggunaSemasa(req);
    if (!u) return jawab({ ralat: "Sila log masuk." }, 401);
    if (!adminPps(u.roles)) return jawab({ ralat: "Pemantauan Agihan PPS hanya untuk Admin SK@S." }, 403);
    const [org, semua] = await Promise.all([bacaKoleksi<{ kod: string; nama: string; jenis?: string }[]>("ppd_organisasi"), semuaPps<AgihanPps>()]);
    const sekolah = (org || []).filter((o) => o.jenis !== "Pejabat" && o.kod).map((o) => ({ kod: o.kod.toUpperCase(), nama: o.nama, agihan: semua[o.kod.toUpperCase()] || null }));
    await tambahAudit({ t: Date.now(), olehId: u.id, olehNama: u.nama, tempat: "skas", tindakan: "skas-pps-pantau", bil: sekolah.filter((x) => x.agihan).length });
    return jawab({ sekolah, aspek: ASPEK });
  }
  const tulis = mod === "sistem"; // senarai guru sistem hanya untuk menyediakan agihan (sekolah sendiri)
  const a = await aksesPps(req, req.nextUrl.searchParams.get("kod"), tulis);
  if ("ralat" in a) return a.ralat;
  if (tulis) {
    const [u, profil] = await Promise.all([senaraiPengguna(), bacaKoleksi<Record<string, { jawatan?: string; mataPelajaran?: string }>>("ppd_profil")]);
    const guru = u.filter((x) => (x.kodSekolah || "").toUpperCase() === a.kod).slice(0, MAKS_GURU)
      .map((x) => ({ nama: teks(x.nama, 120).toUpperCase(), jawatan: teks(profil?.[x.id]?.jawatan, 120) || "Guru", mp: teks(profil?.[x.id]?.mataPelajaran, 80) }))
      .filter((g) => g.nama);
    const pgb = (j: string) => (/pengetua|guru besar/i.test(j) && !/penolong/i.test(j) ? 0 : /penolong kanan/i.test(j) ? 1 : 2);
    guru.sort((x, y) => pgb(x.jawatan) - pgb(y.jawatan) || x.nama.localeCompare(y.nama, "ms"));
    return jawab({ kod: a.kod, guru });
  }
  const v = await bacaPps<AgihanPps>(a.kod);
  return jawab({ kod: a.kod, agihan: v || null, aspek: ASPEK });
}

export async function POST(req: NextRequest) {
  let b: { mod?: unknown; namaFail?: unknown; data?: unknown; kod?: unknown; senarai?: unknown };
  try { b = await req.json(); } catch { return jawab({ ralat: "Permintaan tidak sah." }, 400); }
  const a = await aksesPps(req, typeof b.kod === "string" ? b.kod : null, true);
  if ("ralat" in a) return a.ralat;
  if (b.mod !== "analisis") return jawab({ ralat: "Mod tidak sah." }, 400);
  const namaFail = teks(b.namaFail, 160);
  let guru: GuruPps[];
  if (Array.isArray(b.senarai)) {
    // Senarai guru sistem yang telah disemak dan ditambah tugas oleh pentadbir
    guru = (b.senarai as Record<string, unknown>[]).slice(0, MAKS_GURU)
      .map((g) => ({ nama: teks(g?.nama, 120).toUpperCase(), jawatan: teks(g?.jawatan, 600) }))
      .filter((g) => g.nama).map((g, i) => ({ id: `g${i + 1}`, ...g }));
    if (!guru.length) return jawab({ ralat: "Senarai staf kosong." }, 400);
  } else {
    const data = typeof b.data === "string" ? b.data : "";
    if (!data || data.length > (MAKS_FAIL * 4) / 3 + 8) return jawab({ ralat: "Fail tiada atau melebihi 2 MB." }, 400);
    try { guru = keGuru(await bacaFail(namaFail, Buffer.from(data, "base64"))); }
    catch (e) {
      // Mesej pustaka (cth. ralat nyahzip) tidak didedahkan; hanya mesej yang ditulis untuk pengguna
      if (!(e instanceof RalatPengguna)) console.warn("skas-pps: fail tidak dapat dibaca", e instanceof Error ? e.message : e);
      return jawab({ ralat: e instanceof RalatPengguna ? e.message : "Fail tidak dapat dibaca. Pastikan fail Excel (.xlsx) atau CSV yang sah." }, 400);
    }
  }

  const { agihan, pgb, pencerap, takDikenali } = agihMengikutPeraturan(guru);
  let ai: "ok" | "tiada" | "gagal" | "tidak-perlu" = takDikenali.size ? "tiada" : "tidak-perlu";
  // AI hanya untuk jawatan yang tidak dikenali; dikira dalam had kadar (jika had dicapai, kekal tanpa AI)
  if (takDikenali.size && aiSedia() && !(await semakHad("skas-pps", a.u.id))) {
    try {
      const hasil = await padanAi([...takDikenali.keys()].slice(0, 150));
      for (const h of hasil) for (const id of takDikenali.get(h.tugas) || []) for (const k of h.aspek) {
        if (pgb.includes(id) || agihan[k].some((x) => x.guru === id)) continue;
        agihan[k].push({ guru: id, sumber: "ai", sebab: `${h.tugas}: ${h.sebab}` } satisfies Tugasan);
      }
      ai = "ok";
    } catch (err) {
      console.error("skas-pps: ralat AI", err instanceof Error ? err.message : err);
      ai = "gagal";
    }
  }
  const hasil: AgihanPps = { tahun: new Date().getFullYear(), guru, agihan, pgb, pencerap, namaFail };
  await tambahAudit({ t: Date.now(), olehId: a.u.id, olehNama: a.u.nama, tempat: "skas", tindakan: "skas-pps-analisis", sasaranId: a.kod, bil: guru.length });
  return jawab({ kod: a.kod, cadangan: hasil, ringkasan: ringkasanAgihan(hasil), ai, tugasDisemakAi: takDikenali.size });
}

export async function PUT(req: NextRequest) {
  let b: { kod?: unknown; agihan?: Partial<AgihanPps> };
  try { b = await req.json(); } catch { return jawab({ ralat: "Permintaan tidak sah." }, 400); }
  const a = await aksesPps(req, typeof b.kod === "string" ? b.kod : null, true);
  if ("ralat" in a) return a.ralat;
  const x = b.agihan || {};
  // Sahkan bentuk: guru (nama + jawatan sahaja), aspek sah, rujukan guru wujud
  const guru: GuruPps[] = (Array.isArray(x.guru) ? x.guru : []).slice(0, MAKS_GURU)
    .map((g) => ({ id: teks(g?.id, 12), nama: teks(g?.nama, 120).toUpperCase(), jawatan: teks(g?.jawatan, 600) }))
    .filter((g) => /^g\w{1,10}$/.test(g.id) && g.nama);
  if (!guru.length) return jawab({ ralat: "Senarai staf kosong." }, 400);
  const id = new Set(guru.map((g) => g.id));
  const agihan: Record<string, Tugasan[]> = {};
  for (const asp of ASPEK) {
    const s = Array.isArray(x.agihan?.[asp.kod]) ? x.agihan![asp.kod] : [];
    agihan[asp.kod] = s.filter((t) => id.has(t?.guru)).slice(0, 40).map((t) => ({ guru: t.guru, sumber: (["peraturan", "ai", "manual", "lengkap"] as const).includes(t.sumber) ? t.sumber : "manual", sebab: teks(t.sebab, 300), ...((asp.kod.startsWith("3.1.2.") || ASPEK_UNIT.includes(asp.kod)) && teks(t.mp, 80) ? { mp: teks(t.mp, 80).toUpperCase() } : {}) }));
  }
  const senaraiId = (v: unknown) => (Array.isArray(v) ? v.filter((g): g is string => typeof g === "string" && id.has(g)) : []);
  const v: AgihanPps = { tahun: Number(x.tahun) || new Date().getFullYear(), guru, agihan, pgb: senaraiId(x.pgb), pencerap: senaraiId(x.pencerap), namaFail: teks(x.namaFail, 160), ...(x.peringkat === "rendah" || x.peringkat === "menengah" ? { peringkat: x.peringkat } : {}), ...(typeof x.besar === "boolean" ? { besar: x.besar } : {}), oleh: a.u.id, namaOleh: a.u.nama, t: Date.now() };
  await simpanPps(a.kod, v, a.u.id);
  await tambahAudit({ t: Date.now(), olehId: a.u.id, olehNama: a.u.nama, tempat: "skas", tindakan: "skas-pps-simpan", sasaranId: a.kod, bil: guru.length });
  return jawab({ ok: true, agihan: v, ringkasan: ringkasanAgihan(v) });
}

export async function DELETE(req: NextRequest) {
  const a = await aksesPps(req, req.nextUrl.searchParams.get("kod"), true);
  if ("ralat" in a) return a.ralat;
  await padamPps(a.kod);
  await tambahAudit({ t: Date.now(), olehId: a.u.id, olehNama: a.u.nama, tempat: "skas", tindakan: "skas-pps-padam", sasaranId: a.kod });
  return jawab({ ok: true });
}
