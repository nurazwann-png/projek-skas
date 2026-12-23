// Baca fail data PPD (CSV/XLSX/JSON) di pelayar, padankan lajur fail kepada lajur sistem, dan samarkan No. KP.
// Tiada fail dihantar ke pelayan.
import { pecahCSV, selKeTeks } from "@/lib/spm/guru";
import type { Baris, TakrifSet } from "./jenis";

export const TERIMA = ".csv,.xlsx,.json";
export interface Mentah { namaFail: string; tajuk: string[]; baris: string[][] }

export async function bacaMentah(fail: File): Promise<Mentah> {
  const ext = fail.name.split(".").pop()?.toLowerCase();
  let t: string[][];
  if (ext === "csv") t = pecahCSV(await fail.text());
  else if (ext === "json") {
    const j = JSON.parse(await fail.text());
    const arr: Record<string, unknown>[] = Array.isArray(j) ? j : Array.isArray(j?.data) ? j.data : [];
    if (!arr.length) throw new Error("JSON mesti senarai objek (satu objek setiap baris).");
    const lajur = [...new Set(arr.flatMap((o) => Object.keys(o)))];
    t = [lajur, ...arr.map((o) => lajur.map((k) => selKeTeks(o[k])))];
  } else if (ext === "xlsx") {
    const { readSheet } = await import("read-excel-file/browser");
    try {
      t = (await readSheet(fail)).map((r) => r.map(selKeTeks));
    } catch {
      throw new Error("Fail Excel tidak dapat dibaca. Pastikan ia .xlsx yang sah dan tidak dilindungi kata laluan.");
    }
  } else throw new Error("Hanya fail CSV, Excel (.xlsx) atau JSON dibenarkan.");
  t = t.filter((r) => r.some((v) => v));
  if (t.length < 2) throw new Error("Fail tiada baris data.");
  return { namaFail: fail.name, tajuk: t[0].map((h) => h.trim()), baris: t.slice(1) };
}

/* ── Pemetaan lajur: teka daripada nama/sinonim, dan ingat pemetaan terakhir bagi setiap set ── */
const norm = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]/g, "");
const SINONIM: Record<string, string[]> = {
  ID_Guru: ["idguru", "nokpdisulitkan", "idrujukan", "idpegawai", "kodguru", "id"],
  Nama_Guru: ["nama", "namaguru", "namapegawai"],
  Kod_Sekolah: ["kodsekolah", "kodinstitusi", "kod", "schoolcode"],
  Panitia: ["panitia", "bidang", "jabatan"],
  Subjek: ["subjek", "matapelajaran", "mp", "subject"],
  Peranan: ["peranan", "tugas", "jawatantambahan"],
  Skor_PdPc: ["skorpdpc", "skorpencerapan", "markahpencerapan", "skor", "peratuspencerapan"],
  Ulasan_Pencerap: ["ulasan", "ulasanpencerap", "catatan", "komen"],
  Subjek_DLP: ["subjekdlp", "matapelajarandlp", "subjek"],
  Peratus_Menguasai: ["peratusmenguasai", "menguasai", "penguasaan", "peratus"],
  GPMP: ["gpmp", "gpm", "gps"],
  Peratus_Lulus: ["peratuslulus", "lulus"],
  Peratus_Cemerlang: ["peratuscemerlang", "cemerlang"],
};
const kunciIngat = (id: string) => `ppk_pemetaan:${id}`; // localStorage peribadi (tidak disegerak)
export function tekaPemetaan(t: TakrifSet, tajuk: string[]): Record<string, string> {
  let ingat: Record<string, string> = {};
  try { ingat = JSON.parse(localStorage.getItem(kunciIngat(t.id)) || "{}"); } catch {}
  const ada = new Map(tajuk.map((h) => [norm(h), h]));
  const out: Record<string, string> = {};
  for (const l of [...t.lajur, ...(t.pilihan || [])]) {
    if (ingat[l] && tajuk.includes(ingat[l])) { out[l] = ingat[l]; continue; }
    const calon = [norm(l), ...(SINONIM[l] || [])];
    // Lajur bernombor (SGM_D1, Std4_3, TP5): cari nombor yang sama dalam tajuk
    const m = l.match(/^(SGM_D|Std\d_|TP)(\d)$/);
    const padan = calon.map((c) => ada.get(c)).find(Boolean)
      || (m ? tajuk.find((h) => norm(h).includes(norm(m[1]).replace(/d$/, "")) && norm(h).endsWith(m[2])) : undefined);
    out[l] = padan || "";
  }
  return out;
}
export const pemetaanLengkap = (t: TakrifSet, p: Record<string, string>) => t.lajur.every((l) => p[l]);

// No. KP mentah (12 digit) disamarkan secara tempatan dengan SHA-256 sebelum digunakan sebagai ID
const noKP = (v: string) => /^\d{6}-?\d{2}-?\d{4}$/.test(v.trim());
async function samarkan(v: string) {
  const h = await crypto.subtle.digest("SHA-256", new TextEncoder().encode("ppk:" + v.replace(/-/g, "")));
  return "K" + [...new Uint8Array(h)].slice(0, 5).map((b) => b.toString(16).padStart(2, "0")).join("").toUpperCase();
}

export async function terapkanPemetaan(m: Mentah, t: TakrifSet, p: Record<string, string>): Promise<{ baris: Baris[]; amaran: string[] }> {
  const tiada = t.lajur.filter((l) => !p[l]);
  if (tiada.length) throw new Error(`Lajur wajib belum dipadankan: ${tiada.join(", ")}.`);
  try { localStorage.setItem(kunciIngat(t.id), JSON.stringify(p)); } catch {}
  const indeks = Object.entries(p).filter(([, h]) => h).map(([l, h]) => [l, m.tajuk.indexOf(h)] as const);
  let disamar = 0;
  const baris: Baris[] = [];
  for (const r of m.baris) {
    const o: Baris = {};
    for (const [l, i] of indeks) o[l] = (r[i] ?? "").trim();
    if (o.ID_Guru && noKP(o.ID_Guru)) { o.ID_Guru = await samarkan(o.ID_Guru); disamar++; }
    baris.push(o);
  }
  const amaran = disamar ? [`${disamar} No. KP mentah disamarkan secara tempatan (SHA-256).`] : [];
  return { baris, amaran };
}

/* ── Eksport ── */
const namaSelamat = (n: string) => n.replace(/[\\/:*?"<>|]+/g, "").replace(/\s+/g, "_");
export function muatTurunCSV(nama: string, tajuk: string[], baris: (string | number)[][]) {
  const sel = (v: string | number) => {
    let s = String(v ?? "");
    if (typeof v === "string" && /^[=+\-@\t\r]/.test(s)) s = "'" + s; // elak suntikan formula Excel
    return /[",\n;]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const teks = "﻿" + [tajuk, ...baris].map((r) => r.map(sel).join(",")).join("\r\n");
  const url = URL.createObjectURL(new Blob([teks], { type: "text/csv;charset=utf-8" }));
  const a = Object.assign(document.createElement("a"), { href: url, download: `${namaSelamat(nama)}.csv` });
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
export async function muatTurunXlsx(nama: string, tajuk: string[], baris: (string | number)[][]) {
  const { default: tulisXlsx } = await import("write-excel-file/browser");
  const data = [tajuk.map((value) => ({ value, fontWeight: "bold" as const })), ...baris.map((r) => r.map((v) => (typeof v === "number" ? { value: v, type: Number } : v ? { value: v, type: String } : null)))];
  await tulisXlsx(data, { columns: tajuk.map((t) => ({ width: Math.min(60, Math.max(12, t.length + 4)) })), stickyRowsCount: 1 }).toFile(`${namaSelamat(nama)}.xlsx`);
}

/* ── Fail berbilang helaian (format JPN) ── */
export interface Helaian { nama: string; t: string[][] }
export async function bacaSemuaHelaian(fail: File): Promise<Helaian[]> {
  if (!/\.xlsx$/i.test(fail.name)) throw new Error("Hanya fail Excel (.xlsx) format JPN dibenarkan.");
  const { default: bacaXlsx } = await import("read-excel-file/browser");
  try {
    return (await bacaXlsx(fail)).map((h) => ({ nama: h.sheet, t: h.data.map((r) => r.map(selKeTeks)).filter((r) => r.some((v) => v)) }));
  } catch {
    throw new Error("Fail Excel tidak dapat dibaca. Pastikan ia .xlsx yang sah dan tidak dilindungi kata laluan.");
  }
}

// Eksport berbilang helaian dengan baris tajuk (contoh Templet PPK PPP JPN)
export interface HelaianEksport { nama: string; atas?: string[]; tajuk: string[]; baris: (string | number)[][]; lebar?: number[] }
export async function muatTurunTemplet(namaFail: string, helaian: HelaianEksport[]) {
  const { default: tulisXlsx } = await import("write-excel-file/browser");
  const sel = (v: string | number) => (typeof v === "number" ? { value: v, type: Number, format: Number.isInteger(v) ? "#,##0" : "#,##0.00" } : v ? { value: v, type: String, wrap: true } : null);
  const sheets = helaian.map((h) => ({
    sheet: h.nama.slice(0, 31),
    data: [
      ...(h.atas || []).map((t) => [{ value: t, fontWeight: "bold" as const, columnSpan: h.tajuk.length }]),
      h.tajuk.map((value) => ({ value, fontWeight: "bold" as const, wrap: true, backgroundColor: "#DCE6F1", alignVertical: "center" as const })),
      ...h.baris.map((r) => r.map(sel)),
    ],
    columns: h.tajuk.map((t, i) => ({ width: h.lebar?.[i] ?? Math.min(40, Math.max(10, t.length / 2 + 4)) })),
    stickyRowsCount: (h.atas?.length || 0) + 1,
  }));
  await tulisXlsx(sheets).toFile(`${namaSelamat(namaFail)}.xlsx`);
}
