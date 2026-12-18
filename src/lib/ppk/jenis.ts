// Analisis PPK (Keperluan Latihan Guru / TNA): jenis data, peraturan lalai dan takrif 7 set data PPD.
// Seni bina hibrid: AI hanya membaca garis panduan JPN dan ulasan pencerap tanpa nama; SEMUA rekod guru/sekolah
// diproses di pelayar dengan formula deterministik di bawah (lib/ppk/enjin.ts).
import type { KodKpm } from "./kpm";

/* ── Petunjuk keperluan (0–100, lebih tinggi = lebih perlu latihan) yang dikira enjin tempatan ── */
export const PETUNJUK = {
  pdpc: { label: "Skor PdPc rendah", sumber: "Pencerapan PdPc", formula: "100 − Skor_PdPc" },
  persepsi: { label: "Jurang persepsi SSKD vs SK@S Std 4", sumber: "SSKD/SGMy + SK@S Std 4", formula: "max(0, purata SGM D1–D4 − purata Std 4.1–4.6) × 2" },
  inflasi: { label: "Inflasi TP PBD", sumber: "PBD + SPM/UPDLP", formula: "max(0, %TP5–6 − %Cemerlang SPM atau %Menguasai UPDLP) × 2" },
  dlp: { label: "Penguasaan DLP rendah", sumber: "UPDLP", formula: "100 − Peratus_Menguasai" },
  std52: { label: "SK@S 5.2 Kokurikulum rendah", sumber: "SK@S Standard 5", formula: "100 − Std5_2 (guru penasihat kokurikulum)" },
  std53: { label: "SK@S 5.3 Sahsiah rendah", sumber: "SK@S Standard 5", formula: "100 − Std5_3 (guru disiplin/kelas)" },
  std54: { label: "SK@S 5.4 Nilai & Perpaduan rendah", sumber: "SK@S Standard 5", formula: "100 − Std5_4" },
  p541: { label: "Pencapaian guru 5.4.1 rendah", sumber: "SK@S 5.4.1", formula: "100 − peringkat tertinggi layak (Antarabangsa 100, Kebangsaan 90, Negeri/Bahagian 70, Daerah 40, tiada 0)" },
  p542: { label: "Pencapaian sekolah 5.4.2 rendah", sumber: "SK@S 5.4.2", formula: "max(0, 100 − 20 × bilangan pencapaian sekolah layak)" },
} as const;
export type PetunjukId = keyof typeof PETUNJUK;

/* ── Kategori domain: menentukan petunjuk data yang digunakan bagi sesuatu domain latihan ── */
export const KATEGORI: Record<string, { label: string; petunjuk: Partial<Record<PetunjukId, number>> }> = {
  pedagogi: { label: "Pedagogi & PdPc", petunjuk: { pdpc: 70, persepsi: 30 } },
  pentaksiran: { label: "Pentaksiran (PBD)", petunjuk: { inflasi: 70, pdpc: 30 } },
  dlp: { label: "Pengajaran DLP", petunjuk: { dlp: 100 } },
  pengurusanMurid: { label: "Pengurusan murid & disiplin", petunjuk: { std53: 80, pdpc: 20 } },
  kokurikulum: { label: "Kokurikulum", petunjuk: { std52: 100 } },
  nilai: { label: "Nilai & perpaduan", petunjuk: { std54: 100 } },
  profesionalisme: { label: "Profesionalisme & pencapaian (SK@S 5.4.1/5.4.2)", petunjuk: { p541: 70, p542: 30 } },
};
export type KategoriId = keyof typeof KATEGORI;

export interface Domain {
  id: string;
  nama: string;
  kategori: KategoriId;
  pemberat: number; // % dalam skor keutamaan keseluruhan (jumlah semua domain = 100)
  ambang: number; // skor keperluan ≥ ambang = keperluan kritikal
  klausa: string; // petikan/klausa garis panduan JPN untuk nota justifikasi
  kursus: string; // cadangan tajuk kursus/bengkel daerah
  kpm?: KodKpm; // Kluster/Fokus PPK KPM 2027–2035, elemen kemampanan dan Teras RPM (lalai ikut kategori)
}
export interface Peraturan {
  sumber: string;
  domain: Domain[];
  ambangSekolah: number; // % guru berkeperluan kritikal → sekolah berkeperluan tinggi
  ambangJurangPersepsi: number; // mata (SSKD − SK@S Std 4)
  ambangInflasiPBD: number; // mata peratus (%TP5–6 − %Cemerlang/Menguasai)
  disahkan?: { oleh: string; nama: string; t: number } | null;
}

// Peraturan contoh: BUKAN daripada JPN. Disemak dan disahkan oleh pegawai sebelum analisis.
export const PERATURAN_LALAI: Peraturan = {
  sumber: "Peraturan contoh sistem (belum daripada garis panduan JPN)",
  ambangSekolah: 30,
  ambangJurangPersepsi: 15,
  ambangInflasiPBD: 25,
  disahkan: null,
  domain: [
    { id: "d1", nama: "Pedagogi & Strategi PdPc", kategori: "pedagogi", pemberat: 25, ambang: 40, klausa: "[Klausa JPN: pedagogi]", kursus: "Bengkel Pedagogi Abad ke-21 & Strategi PdPc Berkesan", kpm: { fokus: "K2-F03", km: ["KM02"], teras: ["T2", "T3"] } },
    { id: "d2", nama: "Pentaksiran Bilik Darjah", kategori: "pentaksiran", pemberat: 20, ambang: 40, klausa: "[Klausa JPN: pentaksiran]", kursus: "Bengkel Kalibrasi Pentaksiran Bilik Darjah (PBD)", kpm: { fokus: "K2-F03", km: ["KM02"], teras: ["T2", "T3"] } },
    { id: "d3", nama: "Pengajaran DLP", kategori: "dlp", pemberat: 15, ambang: 45, klausa: "[Klausa JPN: DLP]", kursus: "Bengkel Pedagogi Dual Language Programme", kpm: { fokus: "K2-F02", km: ["KM02"], teras: ["T2", "T3"] } },
    { id: "d4", nama: "Pengurusan Murid & Disiplin", kategori: "pengurusanMurid", pemberat: 15, ambang: 40, klausa: "[Klausa JPN: sahsiah/disiplin]", kursus: "Kursus Pengurusan Bilik Darjah & Disiplin Murid", kpm: { fokus: "K4-F01", km: ["KM02"], teras: ["T3", "T7"] } },
    { id: "d5", nama: "Kepimpinan Kokurikulum", kategori: "kokurikulum", pemberat: 10, ambang: 40, klausa: "[Klausa JPN: kokurikulum]", kursus: "Kursus Guru Penasihat Kokurikulum", kpm: { fokus: "K3-F03", km: ["KM02"], teras: ["T2", "T5"] } },
    { id: "d6", nama: "Penghayatan Nilai & Perpaduan", kategori: "nilai", pemberat: 5, ambang: 40, klausa: "[Klausa JPN: nilai & perpaduan]", kursus: "Bengkel Penerapan Nilai & Perpaduan dalam PdPc", kpm: { fokus: "K4-F01", km: ["KM02"], teras: ["T3", "T7"] } },
    { id: "d7", nama: "Pembangunan Profesionalisme & Inovasi", kategori: "profesionalisme", pemberat: 10, ambang: 60, klausa: "[Klausa JPN: pembangunan profesionalisme]", kursus: "Bengkel Inovasi & Penyediaan Evidens Pencapaian Guru (SKPM 5.4)", kpm: { fokus: "K4-F03", km: ["KM02"], teras: ["T3", "T7"] } },
  ],
};

export const jumlahPemberat = (p: Peraturan) => p.domain.reduce((a, d) => a + (Number(d.pemberat) || 0), 0);

// Semakan sebelum pengesahan
export function semakPeraturan(p: Peraturan): string[] {
  const r: string[] = [];
  if (!p.domain.length) r.push("Sekurang-kurangnya satu domain diperlukan.");
  const j = jumlahPemberat(p);
  if (Math.abs(j - 100) > 0.01) r.push(`Jumlah pemberat mesti 100% (sekarang ${j}%).`);
  for (const d of p.domain) {
    if (!d.nama.trim()) r.push("Setiap domain perlu nama.");
    if (!(d.ambang >= 0 && d.ambang <= 100)) r.push(`Ambang "${d.nama}" mesti antara 0 dan 100.`);
    if (!(d.pemberat >= 0)) r.push(`Pemberat "${d.nama}" tidak sah.`);
    if (!KATEGORI[d.kategori]) r.push(`Kategori data "${d.nama}" tidak dikenali.`);
  }
  return [...new Set(r)];
}

/* ── 7 set data operasi PPD ── */
export type SetId = "pdpc" | "sskd" | "skas4" | "skas5" | "skas541" | "skas542" | "spm" | "pbd" | "updlp";
// Set yang boleh dipautkan terus kepada data portal (SK@S dan Analitik SPM) apabila sistem digunakan secara langsung
export const SET_PORTAL: SetId[] = ["skas541", "skas542", "spm"];
export type SumberSet = "fail" | "portal";
export interface TakrifSet {
  id: SetId;
  tajuk: string;
  peringkat: "guru" | "sekolah";
  lajur: string[]; // lajur wajib
  pilihan?: string[]; // lajur pilihan
  nota: string;
}
export const SET_DATA: TakrifSet[] = [
  { id: "pdpc", tajuk: "Pencerapan PdPc", peringkat: "guru", lajur: ["ID_Guru", "Kod_Sekolah", "Panitia", "Subjek", "Skor_PdPc"], pilihan: ["Nama_Guru", "Emel", "Peranan", "Ulasan_Pencerap"], nota: "Skor 0–100. Emel (pilihan) memautkan guru kepada rekod SK@S 5.4.1 dalam portal. Peranan: Guru Disiplin; Guru Kelas; Penasihat Kokurikulum (dipisah ;). Ulasan dianalisis tanpa nama." },
  { id: "sskd", tajuk: "SSKD / SGMy", peringkat: "guru", lajur: ["ID_Guru", "Kod_Sekolah", "SGM_D1", "SGM_D2", "SGM_D3", "SGM_D4"], nota: "Penilaian kendiri 4 domain SGM 2.0, skala 0–100." },
  { id: "skas4", tajuk: "SK@S Standard 4", peringkat: "sekolah", lajur: ["Kod_Sekolah", "Std4_1", "Std4_2", "Std4_3", "Std4_4", "Std4_5", "Std4_6"], nota: "Skor Aspek 4.1 hingga 4.6, skala 0–100." },
  { id: "skas5", tajuk: "SK@S Standard 5", peringkat: "sekolah", lajur: ["Kod_Sekolah", "Std5_1", "Std5_2", "Std5_3", "Std5_4"], nota: "5.1 Akademik, 5.2 Kokurikulum, 5.3 Sahsiah, 5.4 Penghayatan Nilai & Perpaduan (0–100)." },
  { id: "skas541", tajuk: "SK@S 5.4.1 Pencapaian Guru", peringkat: "guru", lajur: ["ID_Guru", "Kod_Sekolah", "Program", "Peringkat"], pilihan: ["Tahap", "Tarikh"], nota: "Satu baris setiap pencapaian. Peringkat: Antarabangsa, Kebangsaan, Negeri, Bahagian, Daerah atau Sekolah (atau INT/NAT/NEG/BAH/DAE/SKL)." },
  { id: "skas542", tajuk: "SK@S 5.4.2 Pencapaian Sekolah", peringkat: "sekolah", lajur: ["Kod_Sekolah", "Program", "Peringkat"], pilihan: ["Tahap", "Kategori", "Tarikh"], nota: "Satu baris setiap pencapaian sekolah. Peringkat seperti 5.4.1." },
  { id: "spm", tajuk: "Keputusan SPM", peringkat: "sekolah", lajur: ["Kod_Sekolah", "Subjek", "GPMP", "Peratus_Lulus", "Peratus_Cemerlang"], nota: "Sekolah menengah sahaja, satu baris setiap subjek." },
  { id: "pbd", tajuk: "PBD", peringkat: "guru", lajur: ["ID_Guru", "Kod_Sekolah", "Subjek", "TP1", "TP2", "TP3", "TP4", "TP5", "TP6"], nota: "Bilangan murid bagi setiap TP, satu baris setiap guru-subjek." },
  { id: "updlp", tajuk: "UPDLP", peringkat: "guru", lajur: ["ID_Guru", "Kod_Sekolah", "Subjek_DLP", "Peratus_Menguasai"], nota: "Guru kelas DLP sahaja: peratus murid menguasai." },
];

export type Baris = Record<string, string>;
export type DataSet = Partial<Record<SetId, { baris: Baris[]; sumber: "simulasi" | "fail" | "portal"; namaFail?: string }>>;

export const SEKTOR = [
  { id: "strategik", label: "Strategik Daerah" },
  { id: "pembelajaran", label: "Sektor Pembelajaran & SISC+" },
  { id: "pembangunan", label: "Sektor Pembangunan Murid" },
] as const;
export type SektorId = (typeof SEKTOR)[number]["id"];

// Domain yang dilihat setiap sektor (ikut kategori data). Strategik Daerah melihat semua domain (paparan daerah).
export const KATEGORI_SEKTOR: Record<SektorId, KategoriId[] | "semua"> = {
  strategik: "semua",
  pembelajaran: ["pedagogi", "pentaksiran", "dlp", "profesionalisme"],
  pembangunan: ["pengurusanMurid", "kokurikulum", "nilai"],
};
export function domainSektor(p: Peraturan, sektor: SektorId[]): Set<string> {
  const semua = sektor.some((s) => KATEGORI_SEKTOR[s] === "semua");
  const kat = new Set(sektor.flatMap((s) => (KATEGORI_SEKTOR[s] === "semua" ? [] : (KATEGORI_SEKTOR[s] as KategoriId[]))));
  return new Set(p.domain.filter((d) => semua || kat.has(d.kategori)).map((d) => d.id));
}
