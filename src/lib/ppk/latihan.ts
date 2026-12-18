// Latihan yang dirancang oleh setiap pegawai PPD (Latihan Saya) dan disemak oleh Admin Analisis PPK.
// Disimpan dalam koleksi "peta" ppd_ppk_latihan (satu baris bagi setiap latihan), jadi dua pegawai yang mengisi
// serentak tidak saling menimpa. Hanya maklumat peringkat kursus: tiada nama atau ID guru.
import type { Domain, Peraturan, SektorId } from "./jenis";
import { cariFokus, dalamTetingkap, jadual, kiraKos, kodDomain, kodPenuh, padanLayak, type KodKpm, type SenaraiLayak } from "./kpm";
import type { RancanganKursus, RancanganPol } from "./stor";
import { capLatihan, kanon, type Aliran } from "./aliran";
export { SEMUA_ALIRAN, bolehPadam, bolehPeralihan, bolehUbahIsi, capLatihan, type Aliran } from "./aliran";

export const K_LATIHAN = "ppd_ppk_latihan";

export const ALIRAN: Record<Aliran, { label: string; ket: string; kelas: string }> = {
  draf: { label: "Draf", ket: "Belum dihantar. Hanya anda dan Admin boleh melihatnya dalam senarai semakan.", kelas: "bg-slate-100 text-slate-700 ring-slate-500/20" },
  dihantar: { label: "Menunggu semakan", ket: "Telah dihantar kepada Admin Analisis PPK.", kelas: "bg-blue-50 text-blue-700 ring-blue-600/20" },
  dipulangkan: { label: "Dipulangkan", ket: "Admin memulangkan dengan komen. Kemas kini dan hantar semula.", kelas: "bg-amber-50 text-amber-800 ring-amber-600/25" },
  diluluskan: { label: "Diluluskan", ket: "Masuk ke Templet PPK PPP JPN.", kelas: "bg-emerald-50 text-emerald-700 ring-emerald-600/20" },
  dilaksana: { label: "Dilaksana", ket: "Kursus sedang atau telah dijalankan.", kelas: "bg-violet-50 text-violet-700 ring-violet-600/20" },
  selesai: { label: "Selesai", ket: "Laporan dan penilaian selesai.", kelas: "bg-emerald-100 text-emerald-800 ring-emerald-700/20" },
};
export const ALIRAN_JPN: Aliran[] = ["diluluskan", "dilaksana", "selesai"]; // masuk Templet JPN

export interface LogLatihan { t: number; oleh: string; nama: string; aliran: Aliran; komen?: string }
export interface Latihan extends RancanganKursus {
  id: string;
  pemilik: string;
  pemilikNama: string;
  sektor?: SektorId;
  domainId?: string; // daripada analisis TNA; kosong = latihan di luar dapatan analisis
  domainNama?: string;
  kpm?: KodKpm; // wajib bagi latihan luar analisis; jika kosong guna kod domain
  justifikasi?: string;
  peserta?: number;
  sumber?: "analisis" | "luar" | "sejarah" | "ejen" | "pindahan";
  aliran: Aliran;
  komen?: string; // komen Admin terkini
  semakanAi?: SemakanAi; // wajib dan terkini sebelum dihantar
  // Kod KPM diisi automatik oleh AI berdasarkan isian pegawai; manual = pegawai memilih sendiri
  kpmAuto?: { sebab: string; asas: string; t: number; lalai?: boolean };
  kpmManual?: boolean;
  laporan?: LaporanLatihan; // laporan pelaksanaan (wajib sebelum Selesai)
  // Peserta (PDPA): kuota bilangan setiap sekolah sahaja disimpan di sini; nama guru TIDAK disimpan dalam latihan
  kuota?: { kod: string; nama: string; bil: number }[];
  kuotaT?: number;
  pesertaDilepas?: { t: number; nama: string; bil: number }; // senarai nama dilepaskan oleh Admin (dibaca melalui /api/ppk/peserta)
  log: LogLatihan[];
  dicipta: number;
  dikemas: number;
}
export type PetaLatihan = Record<string, Latihan>;

/* ── Laporan pelaksanaan (selepas latihan dilaksana) ── */
export const JENIS_BUKTI = ["Senarai kehadiran", "Gambar aktiviti", "Borang penilaian peserta", "Bahan kursus", "Sijil / surat panggilan"] as const;
export interface LaporanLatihan {
  hadir?: number; tarikhSebenar?: string; tarikhTamatSebenar?: string; kos?: number;
  aktiviti?: string; refleksi?: string; penambahbaikan?: string; tindakSusul?: string;
  bukti?: string; jenisBukti?: string[]; // pautan folder bukti (contoh OneDrive/Google Drive) dan jenis bukti yang ada
  opr?: { ringkasan: string; objektif: string[]; pencapaian: string[]; isu: string[]; cadangan: string[]; t: number };
  gambar?: GambarLaporan[]; // gambar aktiviti (fail disimpan berasingan; dibaca melalui /api/ppk/gambar)
}
export interface GambarLaporan { id: string; kapsyen: string }
export const HAD_GAMBAR = 6;
// Jenis bukti termasuk "Gambar aktiviti" secara automatik apabila ada gambar dimuat naik
export const jenisBuktiLaporan = (r: LaporanLatihan) => [...new Set([...(r.jenisBukti || []), ...(r.gambar?.length ? ["Gambar aktiviti"] : [])])];
export const urlGambar = (latihan: string, id: string) => `/api/ppk/gambar?latihan=${encodeURIComponent(latihan)}&id=${encodeURIComponent(id)}`;
export function semakLaporan(l: Latihan): string[] {
  const r = l.laporan || {}, isu: string[] = [];
  if (!r.hadir || r.hadir <= 0) isu.push("Bilangan peserta hadir belum diisi.");
  if (!r.tarikhSebenar) isu.push("Tarikh pelaksanaan sebenar belum diisi.");
  if (!r.aktiviti?.trim()) isu.push("Ringkasan aktiviti belum diisi.");
  if (!r.refleksi?.trim()) isu.push("Refleksi dan keberkesanan belum diisi.");
  if (!r.jenisBukti?.length && !r.gambar?.length) isu.push("Tandakan sekurang-kurangnya satu jenis bukti.");
  if (!r.gambar?.length) isu.push("Muat naik sekurang-kurangnya satu gambar aktiviti.");
  if (!r.opr?.ringkasan) isu.push("Laporan OPR belum dijana.");
  return isu;
}

/* ── Semakan AI (wajib sebelum dihantar) ── */
export const MEDAN_AI = ["tajukPpk", "kpm", "kaedah", "peringkat", "jenisPk", "justifikasi", "sasaran", "output", "outcome", "impak", "umum"] as const;
export type MedanAi = (typeof MEDAN_AI)[number];
export interface IsuAi { medan: MedanAi; tahap: "perlu" | "saranan"; mesej: string; cadangan?: string }
export interface PenduaAi { id: string; tahap: "sama" | "hampir"; sebab: string }
export interface SemakanAi { t: number; cap: string; ringkasan: string; isu: IsuAi[]; pendua: PenduaAi[]; tiadaAi?: boolean; diguna?: number }
// Cap kandungan: semakan dianggap lapuk apabila mana-mana medan yang disemak berubah
export const semakanTerkini = (l: Latihan) => !!l.semakanAi && l.semakanAi.cap === capLatihan(l);

export const idLatihan = () => `L${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

/* ── Nilai berkesan ── */
export function kodLatihan(l: Latihan, peraturan: Peraturan | null): KodKpm {
  if (l.kpm?.fokus) return l.kpm;
  const d = peraturan?.domain.find((x) => x.id === l.domainId);
  return d ? kodDomain(d) : { fokus: "", km: [], teras: [] };
}
export const statusPeruntukan = (l: Latihan, kod: KodKpm, layak: SenaraiLayak | null): "Dibida" | "Baharu" => l.status || (padanLayak(kod, layak).length ? "Dibida" : "Baharu");
export const kosLatihan = (l: Latihan) => kiraKos(l, l.peserta || 0);
export const tajukLatihan = (l: Latihan) => l.tajukPpk?.trim() || "(Tanpa tajuk)";

// Perancangan ikut nama domain (untuk kapasiti kumpulan POL dan jam latihan): latihan diluluskan dahulu
export function rancanganIkutDomain(latihan: Latihan[], lama: RancanganPol): RancanganPol {
  const keluar: RancanganPol = { ...lama };
  const tertib = (l: Latihan) => (ALIRAN_JPN.includes(l.aliran) ? 0 : l.aliran === "dihantar" ? 1 : 2);
  for (const l of [...latihan].filter((x) => x.domainNama && x.aliran !== "dipulangkan").sort((a, b) => tertib(b) - tertib(a))) keluar[l.domainNama!] = l;
  return keluar;
}

/* ── Tarikh akhir ── */
export const tarikhAkhir = () => jadual().tarikhAkhir; // hantar perancangan PPD kepada JPN (tetapan Admin)
export function hariLagi(tarikh: string, hariIni = new Date().toISOString().slice(0, 10)) {
  return Math.round((Date.parse(tarikh) - Date.parse(hariIni)) / 86_400_000);
}

/* ── Amaran untuk semakan Admin ── */
export interface Amaran { tahap: "tinggi" | "sederhana"; jenis: "bertindih" | "berlaga" | "kos" | "tetingkap" | "justifikasi" | "kosong"; teks: string; id: string[] }
const bertindihTarikh = (a: Latihan, b: Latihan) => !!a.tarikh && !!b.tarikh && a.tarikh <= (b.tarikhTamat || b.tarikh) && b.tarikh <= (a.tarikhTamat || a.tarikh);

// Purata kos seorang daripada latihan PPD dalam sistem (diluluskan, dilaksana, selesai):
//  rancang = kos dirancang ÷ peserta dirancang; sebenar = kos sebenar laporan ÷ peserta hadir (latihan selesai)
export function purataKosSistem(senarai: Latihan[], kecuali?: string) {
  const asas = senarai.filter((l) => l.id !== kecuali && ALIRAN_JPN.includes(l.aliran) && (l.peserta || 0) > 0 && kosLatihan(l).jumlah > 0);
  const p = asas.reduce((a, l) => a + (l.peserta || 0), 0);
  if (!p) return null;
  const jum = (f: (k: ReturnType<typeof kosLatihan>) => number) => Math.round(asas.reduce((a, l) => a + f(kosLatihan(l)), 0) / p);
  const siap = asas.filter((l) => l.aliran === "selesai" && (l.laporan?.kos || 0) > 0 && (l.laporan?.hadir || 0) > 0);
  const hadir = siap.reduce((a, l) => a + (l.laporan!.hadir || 0), 0);
  return {
    os21: jum((k) => k.os21), os29: jum((k) => k.os29), jumlah: jum((k) => k.jumlah), latihan: asas.length,
    sebenar: hadir ? Math.round(siap.reduce((a, l) => a + (l.laporan!.kos || 0), 0) / hadir) : null, selesai: siap.length,
  };
}

export function semakAmaran(senarai: Latihan[], o: { peraturan: Peraturan | null; kritikal: Record<string, number>; layak: SenaraiLayak | null }): Amaran[] {
  const aktif = senarai.filter((l) => l.aliran !== "dipulangkan" && l.aliran !== "draf");
  const keluar: Amaran[] = [];
  // Domain sama: jumlah peserta melebihi guru kritikal → kemungkinan guru sama dipanggil dua kali
  const ikutDomain = new Map<string, Latihan[]>();
  for (const l of aktif) if (l.domainId) (ikutDomain.get(l.domainId) || ikutDomain.set(l.domainId, []).get(l.domainId)!).push(l);
  for (const [id, ls] of ikutDomain) {
    if (ls.length < 2) continue;
    const n = ls.reduce((a, l) => a + (l.peserta || 0), 0), had = o.kritikal[id] ?? 0;
    const nama = ls[0].domainNama || id;
    keluar.push(n > had && had > 0
      ? { tahap: "tinggi", jenis: "bertindih", teks: `${ls.length} latihan untuk ${nama} dengan ${n} peserta, melebihi ${had} guru kritikal. Kemungkinan guru yang sama dipanggil dua kali.`, id: ls.map((l) => l.id) }
      : { tahap: "sederhana", jenis: "bertindih", teks: `${ls.length} latihan untuk domain yang sama (${nama}) oleh ${new Set(ls.map((l) => l.pemilikNama)).size} pegawai. Pastikan sasaran peserta berbeza.`, id: ls.map((l) => l.id) });
  }
  // Tarikh berlaga: tempat atau fasilitator yang sama pada tarikh bertindih
  for (let i = 0; i < aktif.length; i++) for (let j = i + 1; j < aktif.length; j++) {
    const a = aktif[i], b = aktif[j];
    if (!bertindihTarikh(a, b)) continue;
    const sama = a.tempat && b.tempat && a.tempat.trim().toLowerCase() === b.tempat.trim().toLowerCase() ? `tempat (${a.tempat})` : a.fasilitator && b.fasilitator && a.fasilitator.trim().toLowerCase() === b.fasilitator.trim().toLowerCase() ? `fasilitator (${a.fasilitator})` : "";
    if (sama) keluar.push({ tahap: "tinggi", jenis: "berlaga", teks: `Tarikh berlaga dengan ${sama} yang sama: "${tajukLatihan(a)}" dan "${tajukLatihan(b)}".`, id: [a.id, b.id] });
  }
  for (const l of aktif) {
    const k = kosLatihan(l), purata = purataKosSistem(senarai, l.id); // bandingan dengan latihan PPD lain dalam sistem
    if (purata && purata.latihan >= 3 && l.peserta && k.jumlah / l.peserta > purata.jumlah * 1.5) keluar.push({ tahap: "sederhana", jenis: "kos", teks: `"${tajukLatihan(l)}": RM ${Math.round(k.jumlah / l.peserta)} seorang, melebihi 1.5× purata PPD (RM ${purata.jumlah} seorang, ${purata.latihan} latihan diluluskan).`, id: [l.id] });
    if (l.tarikh && (!dalamTetingkap(l.tarikh) || !dalamTetingkap(l.tarikhTamat))) keluar.push({ tahap: "sederhana", jenis: "tetingkap", teks: `"${tajukLatihan(l)}": tarikh di luar tempoh pelaksanaan.`, id: [l.id] });
    const kod = kodLatihan(l, o.peraturan);
    if (statusPeruntukan(l, kod, o.layak) === "Baharu" && !l.justifikasi?.trim()) keluar.push({ tahap: "sederhana", jenis: "justifikasi", teks: `"${tajukLatihan(l)}": status Baharu tanpa justifikasi.`, id: [l.id] });
  }
  // Domain kritikal tanpa sebarang latihan
  for (const d of o.peraturan?.domain || []) {
    const n = o.kritikal[d.id] ?? 0;
    if (n > 0 && !senarai.some((l) => l.domainId === d.id)) keluar.push({ tahap: "tinggi", jenis: "kosong", teks: `${d.nama}: ${n} guru kritikal tetapi belum ada latihan dirancang.`, id: [] });
  }
  return keluar.sort((a, b) => (a.tahap === b.tahap ? 0 : a.tahap === "tinggi" ? -1 : 1));
}

/* ── Baris Templet PPK PPP JPN dan ABM ── */
export function barisTemplet(senarai: Latihan[], peraturan: Peraturan | null, layak: SenaraiLayak | null, fmtTarikh: (a?: string, b?: string) => string) {
  return senarai.map((l, i) => {
    const kod = kodLatihan(l, peraturan);
    const k = kosLatihan(l);
    const fokus = cariFokus(kod.fokus);
    return {
      jpn: [i + 1, kodPenuh(kod), (fokus?.label || l.domainNama || "").toUpperCase(), l.domainNama || fokus?.label || "", tajukLatihan(l), kod.teras.join(","), statusPeruntukan(l, kod, layak).toUpperCase(), (l.jenisPk || "").toUpperCase(),
        fmtTarikh(l.tarikh, l.tarikhTamat).toUpperCase(), l.peserta || 0, k.os21Unit, k.os21, l.os29Makan || 0, l.os29Pakej || 0, l.os29Lain || 0, k.os29, l.perkhidmatanLain || "", k.jumlah],
      abm: [i + 1, tajukLatihan(l), l.domainNama || fokus?.label || "", kod.fokus.slice(0, 2), kod.fokus, kod.km.join(", "), kod.teras.join(", "), k.os21, 0, 0, k.os29 - (l.os29Lain || 0), l.os29Lain || 0, k.jumlah],
      butiran: [i + 1, kodPenuh(kod), fokus?.label || "", tajukLatihan(l), l.pemilikNama, l.sektor || "", l.domainNama || "Luar analisis", l.kaedah || "", l.peringkat || "", l.jenisPk || "", l.tarikh || "", l.tarikhTamat || "", k.hari, l.jam ?? k.hari * 6, l.tempat || "", l.fasilitator || "",
        l.sasaran || "", l.output || "", l.outcome || "", l.impak || "", l.justifikasi || "", ALIRAN[l.aliran].label],
    };
  });
}
export const TAJUK_JPN = ["Bil", "KOD (KLUSTER+FOKUS)", "FOKUS", "Tajuk PPK", "TAJUK (Pastikan tajuk mengandungi kompetensi dan intervensi pembangunan kompetensi)", "Teras RPM", "Status Peruntukan (Dibida/ Baharu)", "JENIS PK (PENGAYAAN/ PEMULIHAN/ BIMBINGAN / PENDIDIKAN)", "Tarikh Pelaksanaan", "Bilangan Peserta", "Kos Per Unit (OS21)", "Jumlah Kos OS21 (RM)", "Kos Per Unit Makan Minum (OS29)", "Kos Per Unit Pakej (OS29)", "Kos Per Unit Lain-lain (OS29)", "Jumlah Kos OS29 (RM)", "Jenis Perkhidmatan Lain-Lain", "Jumlah Kos Keseluruhan (RM)"];
export const LEBAR_JPN = [6, 16, 22, 34, 48, 10, 14, 16, 18, 11, 11, 13, 12, 12, 12, 13, 18, 15];
export const TAJUK_ABM = ["Bil", "Tajuk Asal Pembidaan", "Tajuk Teras (dedup)", "Kluster", "Fokus", "Dimensi KM", "Teras RPM", "OS21 (RM)", "OS24 (RM)", "OS27 (RM)", "OS29 Pakej (RM)", "OS29 LL (RM)", "Jumlah Kos Rekod (RM)"];
export const LEBAR_ABM = [6, 48, 40, 9, 10, 12, 12, 12, 10, 10, 14, 12, 16];
export const TAJUK_BUTIRAN = ["Bil", "Kod", "Fokus", "Tajuk", "Pegawai (PIC)", "Sektor", "Domain TNA", "Kaedah (3P)", "Peringkat", "Jenis PK", "Tarikh mula", "Tarikh tamat", "Hari", "Jam", "Tempat", "Fasilitator", "Sasaran", "Output", "Outcome", "Impak", "Justifikasi", "Status"];
export const LEBAR_BUTIRAN = [6, 14, 30, 44, 26, 12, 26, 12, 13, 12, 12, 12, 6, 6, 20, 18, 30, 30, 30, 30, 36, 14];

// Pseudo-domain untuk pemilih kod KPM bagi latihan luar analisis
export const domainUntukKod = (l: Latihan, d?: Domain): Domain => d ? { ...d, kpm: l.kpm || d.kpm } : { id: l.id, nama: tajukLatihan(l), kategori: "profesionalisme", pemberat: 0, ambang: 0, klausa: "", kursus: "", kpm: l.kpm || { fokus: "K4-F03", km: ["KM02"], teras: ["T3", "T7"] } };

// Asas pengelasan Kod KPM: medan isian yang mempengaruhi pemilihan kod
export const asasKod = (l: Latihan) => kanon([l.tajukPpk?.trim() || "", l.domainId || "", l.sasaran?.trim() || "", l.justifikasi?.trim() || ""]);

/* ── Latihan serupa (semasa menaip, tanpa AI) ── */
// Kata umum format tajuk JPN yang tidak membezakan latihan
const KATA_UMUM = new Set(("bengkel kursus program latihan siri sesi guru guru-guru kompetensi profesionalisme profesional dalam peringkat ppd dalat daerah " +
  "pendedahan penerapan pembangunan peningkatan pengukuhan pemantapan dan untuk bagi di ke dengan secara serta kepada yang abad 21 ke-21 baharu novis").split(" "));
const SINONIM: Record<string, string> = { pbd: "pentaksiran", pentaksiran: "pentaksiran", pdpc: "pedagogi", pdp: "pedagogi", pedagogi: "pedagogi", dlp: "dlp", kokurikulum: "kokurikulum", koku: "kokurikulum", disiplin: "disiplin", sahsiah: "disiplin" };
function kataKunci(s: string) {
  return new Set(s.toLowerCase().replace(/[^a-z0-9\s-]/g, " ").split(/\s+/).filter((w) => w.length > 2 && !KATA_UMUM.has(w)).map((w) => SINONIM[w] || w.replace(/^(pe[mn]?|ber|me[mn]?)(?=\w{4})/, "")));
}
export function latihanSerupa(l: Latihan, senarai: Latihan[], had = 3) {
  const a = kataKunci(`${l.tajukPpk || ""}`);
  if (a.size < 2) return [];
  return senarai
    .filter((x) => x.id !== l.id && x.tajukPpk)
    .map((x) => {
      const b = kataKunci(x.tajukPpk!);
      const sama = [...a].filter((w) => b.has(w)).length;
      const skor = sama / Math.max(1, Math.min(a.size, b.size)) + (l.domainId && l.domainId === x.domainId ? 0.25 : 0);
      return { x, sama, skor };
    })
    .filter((r) => r.sama >= 2 && r.skor >= 0.5)
    .sort((p, q) => q.skor - p.skor)
    .slice(0, had)
    .map((r) => r.x);
}
