// Rujukan KPM/JPN Sarawak untuk Perancangan PPK PPP 2027:
// Kluster & Fokus PPK KPM 2027–2035, Elemen Kemampanan, Teras RPM 2026–2035, Pendekatan 3P, 5 peringkat
// pembangunan kompetensi, garis masa JPN, pustaka cadangan latihan, serta format Templet PPK PPP.
// Senarai PPK layak dibida dan POL tahun lepas TIDAK dibenamkan di sini: ia dimuat naik oleh pegawai
// (dokumen dalaman JPN) dan disimpan sebagai tetapan kongsi tanpa data guru.
import { bacaSemuaHelaian, type Helaian } from "./fail";
import type { Domain, KategoriId } from "./jenis";

/* ── Kluster dan Fokus PPK KPM 2027–2035 ── */
export interface Kluster { id: string; label: string; ringkas: string; km: string[]; teras: string[]; sokongan: string[]; fokus: { id: string; label: string }[] }
export const KLUSTER: Kluster[] = [
  {
    id: "K1", label: "Tadbir Urus, Dasar Pendidikan dan Kemampanan", ringkas: "Tadbir urus & dasar", km: ["KM01", "KM02", "KM03", "KM04"], teras: ["T1", "T7"], sokongan: ["T4", "T6"],
    fokus: [
      { id: "F01", label: "Pematuhan standard profesional, integriti dan akauntabiliti" },
      { id: "F02", label: "Kesiapsiagaan pelaksanaan kurikulum dan dasar pendidikan" },
      { id: "F03", label: "Pengurusan organisasi, sumber dan perancangan strategik" },
      { id: "F04", label: "Pengurusan perubahan, risiko dan autonomi terimpin" },
      { id: "F05", label: "Pendidikan untuk pembangunan mampan dan kelestarian" },
    ],
  },
  {
    id: "K2", label: "Kecemerlangan Akademik, Pedagogi, Digital dan Inovasi", ringkas: "PdP & inovasi", km: ["KM01", "KM02", "KM03"], teras: ["T2", "T3"], sokongan: ["T4", "T6"],
    fokus: [
      { id: "F01", label: "Penguasaan asas (literasi, numerasi dan bahasa)" },
      { id: "F02", label: "Pemerkasaan pedagogi STEM, TVET dan integrasi AI" },
      { id: "F03", label: "Amalan instruksional kontemporari dan pentaksiran bersepadu" },
      { id: "F04", label: "Intervensi akademik berasaskan jurang pencapaian murid" },
      { id: "F05", label: "Pendigitalan dan inovasi PdP" },
    ],
  },
  {
    id: "K3", label: "Akses Inklusif, Pendidikan Awal dan Pembangunan Bakat", ringkas: "Akses, inklusif & bakat", km: ["KM02", "KM03", "KM01"], teras: ["T1", "T2", "T5"], sokongan: ["T6"],
    fokus: [
      { id: "F01", label: "Pendidikan awal dan akses pendidikan berkualiti" },
      { id: "F02", label: "Pendidikan inklusif dan sokongan MBPK" },
      { id: "F03", label: "Pemerkasaan bakat TVET, kokurikulum, sukan dan seni" },
      { id: "F04", label: "Jaringan ibu bapa, komuniti dan rakan strategik" },
      { id: "F05", label: "Kewarganegaraan global dan kelestarian" },
    ],
  },
  {
    id: "K4", label: "Kesejahteraan, Pembinaan Karakter dan Profesionalisme Pendidik", ringkas: "Kesejahteraan & profesionalisme", km: ["KM02", "KM04"], teras: ["T3", "T7"], sokongan: ["T2", "T6"],
    fokus: [
      { id: "F01", label: "Kesejahteraan holistik (fizikal, mental, sosial) dan pembentukan karakter murid" },
      { id: "F02", label: "Kesejahteraan pendidik dan pembangunan karakter" },
      { id: "F03", label: "Pembangunan profesionalisme berterusan (PPB)" },
      { id: "F04", label: "Kepimpinan transformatif dan perancangan pelapis" },
      { id: "F05", label: "Etika, refleksi dan nilai profesional pendidik" },
    ],
  },
];
export const KM: Record<string, { label: string; ket: string }> = {
  KM01: { label: "Alam Sekitar", ket: "Kelestarian alam dan penggunaan sumber secara bertanggungjawab" },
  KM02: { label: "Sosial", ket: "Kesejahteraan, keterangkuman, kesaksamaan dan hubungan sosial" },
  KM03: { label: "Ekonomi", ket: "Kecekapan sumber, daya maju dan keberkesanan penggunaan peruntukan" },
  KM04: { label: "Institusi & Tadbir Urus", ket: "Integriti, akauntabiliti dan keberkesanan institusi" },
};
export const TERAS: Record<string, string> = {
  T1: "Memastikan Sistem Pendidikan Malaysia yang Terangkum, Dinamik dan Relevan",
  T2: "Mengoptimumkan Potensi Setiap Murid Melalui Pengalaman Pembelajaran yang Bermakna untuk Menjadi Warganegara Global",
  T3: "Mentransformasikan Pendidik agar Berkeupayaan Tinggi dan Berorientasikan Masa Hadapan",
  T4: "Memantapkan Prasarana Fizikal dan Digital di Semua Institusi Pendidikan KPM",
  T5: "Mempergiat Sinergi Antara Institusi Pendidikan KPM dengan Semua Pihak Berkepentingan",
  T6: "Membudayakan Kemampanan dalam Ekosistem Pendidikan",
  T7: "Meningkatkan Kecekapan Tadbir Urus dan Sistem Penyampaian",
};
// Senarai 20 fokus (kod "K2-F03") untuk pilihan
export const SEMUA_FOKUS = KLUSTER.flatMap((k) => k.fokus.map((f) => ({ kod: `${k.id}-${f.id}`, kluster: k, label: f.label })));
export const cariFokus = (kod: string) => SEMUA_FOKUS.find((f) => f.kod === kod);

export interface KodKpm { fokus: string; km: string[]; teras: string[] }
// Pemetaan lalai kategori data → kluster/fokus (boleh diubah oleh Superadmin dalam Tetapan JPN)
export const KOD_KATEGORI: Record<KategoriId, KodKpm> = {
  pedagogi: { fokus: "K2-F03", km: ["KM02"], teras: ["T2", "T3"] },
  pentaksiran: { fokus: "K2-F03", km: ["KM02"], teras: ["T2", "T3"] },
  dlp: { fokus: "K2-F02", km: ["KM02"], teras: ["T2", "T3"] },
  pengurusanMurid: { fokus: "K4-F01", km: ["KM02"], teras: ["T3", "T7"] },
  kokurikulum: { fokus: "K3-F03", km: ["KM02"], teras: ["T2", "T5"] },
  nilai: { fokus: "K4-F01", km: ["KM02"], teras: ["T3", "T7"] },
  profesionalisme: { fokus: "K4-F03", km: ["KM02"], teras: ["T3", "T7"] },
};
export const kodDomain = (d: Pick<Domain, "kategori" | "kpm">): KodKpm => d.kpm || KOD_KATEGORI[d.kategori] || { fokus: "", km: [], teras: [] };
// Kod penuh seperti dalam Templet PPK PPP: K2-F03-KM02
export const kodPenuh = (k: KodKpm) => [k.fokus, k.km[0]].filter(Boolean).join("-");

/* ── Pendekatan 3P, 5 peringkat pembangunan kompetensi dan jenis PK ── */
export const KAEDAH_3P = {
  Pendidikan: "Latihan formal dan berstruktur (kursus, bengkel) oleh jurulatih utama, JPN atau PPD.",
  Pendedahan: "Ilmu dan kemahiran melalui program pendedahan, PLC atau pemantauan berfokus.",
  Pengalaman: "Penerapan secara langsung di bilik darjah: coaching, mentoring dan bimbingan di sekolah.",
} as const;
export type Kaedah3P = keyof typeof KAEDAH_3P;
export const PERINGKAT = {
  Pendedahan: "Pengenalan kompetensi asas bagi penempatan baharu atau pertukaran jawatan.",
  Penerapan: "Penguasaan asas kompetensi yang diperlukan bagi jawatan.",
  Pembangunan: "Peningkatan keupayaan memahami, merancang dan melaksanakan tugasan mengikut standard.",
  Peningkatan: "Peningkatan keberkesanan dan kemahiran lanjutan secara berterusan.",
  Pengukuhan: "Pengukuhan kompetensi kepimpinan, membuat keputusan dan membimbing pembangunan prestasi.",
} as const;
export type Peringkat = keyof typeof PERINGKAT;
export const JENIS_PK = ["Pengayaan", "Pemulihan", "Bimbingan", "Pendidikan", "Pemantapan", "Pembangunan"] as const;

export interface Cadangan { kaedah: Kaedah3P; peringkat: Peringkat; jenis: (typeof JENIS_PK)[number]; tahap: "besar" | "sederhana" | "kecil"; sebab: string; median: number | null }
// Cadangan kaedah 3P, peringkat dan jenis PK ikut saiz jurang: median skor keperluan peserta berbanding ambang
export function cadanganLatihan(skor: number[], ambang: number): Cadangan {
  const s = skor.filter((x) => Number.isFinite(x)).sort((a, b) => a - b);
  const median = s.length ? (s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2) : null;
  const lebih = median == null ? 0 : median - ambang;
  const m = median == null ? "–" : Math.round(median);
  if (lebih >= 25) return { kaedah: "Pendidikan", peringkat: "Penerapan", jenis: "Pemulihan", tahap: "besar", median, sebab: `Jurang besar: median skor keperluan peserta ${m}, iaitu ${Math.round(lebih)} mata melebihi ambang ${ambang}. Kompetensi asas perlu dibina melalui latihan formal.` };
  if (lebih >= 10) return { kaedah: "Pendidikan", peringkat: "Pembangunan", jenis: "Bimbingan", tahap: "sederhana", median, sebab: `Jurang sederhana: median ${m}, ${Math.round(lebih)} mata melebihi ambang ${ambang}. Latihan berstruktur dengan bimbingan susulan.` };
  return { kaedah: "Pengalaman", peringkat: "Peningkatan", jenis: "Pengayaan", tahap: "kecil", median, sebab: `Jurang kecil: median ${m}, hampir dengan ambang ${ambang}. Perkukuh melalui coaching, mentoring atau PLC di sekolah.` };
}

// Tajuk ikut arahan JPN: mesti mengandungi kompetensi dan intervensi pembangunan kompetensi
export function janaTajuk(d: Pick<Domain, "nama">, peringkat: Peringkat, jenis: "Bengkel" | "Kursus" | "Program" = "Bengkel") {
  const kata: Record<Peringkat, string> = { Pendedahan: "Pendedahan", Penerapan: "Penerapan", Pembangunan: "Pembangunan", Peningkatan: "Peningkatan", Pengukuhan: "Pengukuhan" };
  return `${jenis} ${kata[peringkat]} Kompetensi Profesionalisme Guru dalam ${d.nama.trim()} Peringkat PPD Dalat`;
}

/* ── Garis masa Perancangan PPK PPP 2027 (JPN Sarawak) ── */
export const GARIS_MASA = [
  { mula: "2026-12-01", tamat: "2026-12-01", tajuk: "Sesi libat urus JPN & PPD", ket: "Taklimat penyelarasan perancangan PPK PPP 2027." },
  { mula: "2026-12-02", tamat: "2026-12-10", tajuk: "Hantar perancangan PPD", ket: "Tarikh akhir 10 Disember 2026 melalui Google Form JPN." },
  { mula: "2026-12-16", tamat: "2026-12-16", tajuk: "Defend & Challenge", ket: "Bersama SPPD, SPb, SSM dan PPS (kelulusan)." },
  { mula: "2027-01-01", tamat: "2027-03-31", tajuk: "Kertas cadangan & LPO", ket: "Penyediaan kertas cadangan dan dokumentasi kewangan." },
  { mula: "2027-04-01", tamat: "2027-07-31", tajuk: "Pelaksanaan bengkel", ket: "Bengkel (Pendidikan) kepada guru sasaran, mematuhi Dasar MMI." },
  { mula: "2027-08-01", tamat: "2027-11-30", tajuk: "Pemantauan", ket: "Pemantauan (Pendedahan) oleh pegawai JPN & PPD ke sekolah terlibat." },
  { mula: "2027-12-01", tamat: "2027-12-31", tajuk: "Laporan & penilaian", ket: "Laporan bengkel dan analisis penilaian program." },
] as const;

/* ── Jadual kitaran (ditetapkan oleh Admin Analisis PPK sebagai PIC PPD) ── */
export interface LangkahJadual { mula: string; tamat: string; tajuk: string; ket: string }
export interface Jadual {
  label: string; // contoh "PPK PPP 2027"
  tarikhAkhir: string; // hantar perancangan PPD kepada JPN
  mula: string; tamat: string; // tempoh pelaksanaan kursus
  langkah: LangkahJadual[];
  oleh?: string; nama?: string; t?: number;
}
export const JADUAL_LALAI: Jadual = { label: "PPK PPP 2027", tarikhAkhir: "2026-12-10", mula: "2027-04-01", tamat: "2027-07-31", langkah: GARIS_MASA.map((g) => ({ ...g })) };
const BULAN_PENUH = ["Januari", "Februari", "Mac", "April", "Mei", "Jun", "Julai", "Ogos", "September", "Oktober", "November", "Disember"];
export function labelTempoh(mula: string, tamat: string) {
  const [y0, m0] = mula.split("-").map(Number), [y1, m1] = tamat.split("-").map(Number);
  if (!y0 || !y1) return "–";
  return y0 === y1 ? `${BULAN_PENUH[m0 - 1]} – ${BULAN_PENUH[m1 - 1]} ${y1}` : `${BULAN_PENUH[m0 - 1]} ${y0} – ${BULAN_PENUH[m1 - 1]} ${y1}`;
}
export const fmtTarikhPanjang = (t: string) => { const [y, m, d] = t.split("-").map(Number); return y ? `${d} ${BULAN_PENUH[m - 1]} ${y}` : "–"; };
const TARIKH_RE = /^\d{4}-\d{2}-\d{2}$/;
// Sahkan jadual daripada stor kongsi (bentuk mungkin tidak lengkap); jika tidak sah guna lalai
export function sahJadual(v: unknown): Jadual {
  const j = (v && typeof v === "object" ? v : {}) as Partial<Jadual>;
  const tr = (x: unknown, lalai: string) => (typeof x === "string" && TARIKH_RE.test(x) ? x : lalai);
  const mula = tr(j.mula, JADUAL_LALAI.mula), tamat = tr(j.tamat, JADUAL_LALAI.tamat);
  return {
    ...j,
    label: typeof j.label === "string" && j.label.trim() ? j.label.trim().slice(0, 60) : JADUAL_LALAI.label,
    tarikhAkhir: tr(j.tarikhAkhir, JADUAL_LALAI.tarikhAkhir),
    mula, tamat: tamat < mula ? mula : tamat,
    langkah: Array.isArray(j.langkah) ? j.langkah.filter((x) => x && TARIKH_RE.test(x.mula) && TARIKH_RE.test(x.tamat) && x.tajuk).slice(0, 12) : JADUAL_LALAI.langkah,
  };
}
// Jadual aktif: dikemas kini oleh aplikasi apabila tetapan kongsi berubah (komponen dirender semula pada masa yang sama)
let aktif: Jadual = JADUAL_LALAI;
export const jadual = () => aktif;
export function tetapkanJadual(j: Jadual) { aktif = j; }
export const tetingkap = () => ({ mula: aktif.mula, tamat: aktif.tamat, label: labelTempoh(aktif.mula, aktif.tamat) });
export const dalamTetingkap = (t?: string) => !t || (t >= aktif.mula && t <= aktif.tamat);

/* ── Pustaka cadangan latihan (JPN Sarawak: Fungsional & Generik) ── */
export const PUSTAKA: { jenis: "Fungsional" | "Generik"; bidang: string; item: string[] }[] = [
  { jenis: "Fungsional", bidang: "Perancangan Pengajaran", item: ["Penyediaan RPH berkualiti", "Perancangan pengajaran berasaskan DSKP"] },
  { jenis: "Fungsional", bidang: "Pedagogi dan Strategi PdP", item: ["Pembelajaran Abad Ke-21", "Pembelajaran Berasaskan Projek", "Pembelajaran Berasaskan Inkuiri", "Pembelajaran Teradun", "Pembelajaran Berasaskan Masalah", "Kemahiran Berfikir Aras Tinggi (KBAT)"] },
  { jenis: "Fungsional", bidang: "Pentaksiran", item: ["Pentaksiran Bilik Darjah (PBD)", "Pembinaan item pentaksiran berkualiti", "Penyediaan pentaksiran autentik", "Analisis data pentaksiran", "Analisis item"] },
  { jenis: "Fungsional", bidang: "Intervensi Murid", item: ["Intervensi literasi dan numerasi", "Program pemulihan dan pengayaan", "Intervensi murid berisiko cicir", "Intervensi akademik berasaskan data"] },
  { jenis: "Fungsional", bidang: "Kurikulum", item: ["Pelaksanaan DSKP", "Penataran Kurikulum Persekolahan 2027 (KPS2027)", "Penjajaran kurikulum", "Penyusunan mata pelajaran"] },
  { jenis: "Fungsional", bidang: "Teknologi Digital dalam Pendidikan", item: ["Kemahiran AI dalam pendidikan", "Penghasilan bahan digital interaktif", "e-Guru"] },
  { jenis: "Fungsional", bidang: "STEM", item: ["Pedagogi STEM", "Robotik dan kod pengaturcaraan", "Reka bentuk kejuruteraan", "Pedagogi TVET"] },
  { jenis: "Fungsional", bidang: "Pendidikan Inklusif", item: ["Pengajaran murid berkeperluan pendidikan khas (MBPK)"] },
  { jenis: "Fungsional", bidang: "Pengurusan Bilik Darjah", item: ["Pengurusan tingkah laku murid", "Disiplin positif", "Pengurusan iklim bilik darjah"] },
  { jenis: "Fungsional", bidang: "Professional Learning Community (PLC)", item: ["Budaya mengamalkan PSH (lesson study)", "Sesi perkongsian guru (teacher sharing session)", "Komuniti pembelajaran profesional"] },
  { jenis: "Fungsional", bidang: "Coaching dan Mentoring", item: ["Bimbingan instruksional", "Coaching guru", "Mentoring guru baharu", "Refleksi pengajaran"] },
  { jenis: "Fungsional", bidang: "Penyelidikan dan Inovasi", item: ["Kajian tindakan", "Penyelidikan pendidikan", "Inovasi pengajaran dan pembelajaran (PdP)"] },
  { jenis: "Fungsional", bidang: "Nilai dan Sahsiah", item: ["Pendidikan sivik", "Pendidikan karakter", "Pendidikan kelestarian (ESD)", "Pendidikan MADANI"] },
  { jenis: "Generik", bidang: "Profesionalisme Guru", item: ["Etika dan integriti penjawat awam", "Nilai profesionalisme keguruan", "Tatakelakuan pegawai awam", "Akauntabiliti dan tadbir urus"] },
  { jenis: "Generik", bidang: "Kepimpinan", item: ["Kepimpinan instruksional", "Kepimpinan pertengahan (MLT)", "Kepimpinan berimpak tinggi", "Kepimpinan perubahan"] },
  { jenis: "Generik", bidang: "Komunikasi", item: ["Komunikasi berkesan", "Pengucapan awam", "Kemahiran pembentangan", "Komunikasi digital"] },
  { jenis: "Generik", bidang: "Pengurusan Organisasi", item: ["Pengurusan projek", "Pengurusan program", "Pengurusan mesyuarat", "Pengurusan risiko"] },
  { jenis: "Generik", bidang: "Pengurusan Kualiti", item: ["Pengurusan kualiti perkhidmatan", "Inovasi perkhidmatan awam", "Kreativiti dalam organisasi"] },
  { jenis: "Generik", bidang: "Pengurusan Kewangan", item: ["Tatacara pengurusan kewangan kerajaan", "Pengurusan perolehan", "Pengurusan aset alih kerajaan"] },
  { jenis: "Generik", bidang: "Perundangan dan Dasar", item: ["Perintah Am", "Pekeliling perkhidmatan", "Akta Pendidikan 1996", "Dasar pendidikan semasa"] },
  { jenis: "Generik", bidang: "Kesejahteraan", item: ["Pengurusan stres", "Kesihatan mental", "Keseimbangan kerja dan kehidupan", "Kecerdasan emosi (EQ)"] },
  { jenis: "Generik", bidang: "Inovasi dan Kreativiti", item: ["Design thinking", "Kreativiti dalam amalan penyampaian perkhidmatan", "Pengurusan idea inovasi"] },
  { jenis: "Generik", bidang: "Kelestarian", item: ["Pendidikan kelestarian (ESD)", "Amalan hijau", "Pembangunan mampan (SDG)", "Pendidikan MADANI"] },
];

/* ── Kos ikut Templet PPK PPP (OS21 dan OS29) ── */
export interface KosKursus { tarikh?: string; tarikhTamat?: string; kos?: number; os21?: number; os29Makan?: number; os29Pakej?: number; os29Lain?: number; jam?: number }
export function bilHari(r: Pick<KosKursus, "tarikh" | "tarikhTamat">) {
  if (!r.tarikh || !r.tarikhTamat) return 1;
  const h = Math.round((Date.parse(r.tarikhTamat) - Date.parse(r.tarikh)) / 864e5) + 1;
  return h >= 1 && h <= 60 ? h : 1;
}
export const JAM_SEHARI = 6;
export const jamKursus = (r: KosKursus) => r.jam ?? bilHari(r) * JAM_SEHARI;
// OS21 = peserta × kos seunit; OS29 = peserta × hari × makan minum + peserta × pakej + lain-lain (jumlah)
export function kiraKos(r: KosKursus, peserta: number) {
  const hari = bilHari(r);
  const os21Unit = r.os21 ?? r.kos ?? 0;
  const os21 = peserta * os21Unit;
  const os29 = peserta * hari * (r.os29Makan || 0) + peserta * (r.os29Pakej || 0) + (r.os29Lain || 0);
  return { hari, os21Unit, os21, os29, jumlah: os21 + os29 };
}

/* ── PPK yang layak dibida (dimuat naik) ── */
export interface PpkLayak { tajuk: string; tajukTeras: string; sektor: string; kluster: string; fokus: string; km: string; teras: string; kos: number }
export interface SenaraiLayak { tahun: string; namaFail: string; helaian: string; t: number; senarai: PpkLayak[] }

const nombor = (v: string) => { const n = Number(String(v || "").replace(/[^\d.-]/g, "")); return Number.isFinite(n) ? n : 0; };
const tajukNorm = (s: string) => s.toUpperCase().replace(/\s+/g, " ").trim();

// Cari jadual (helaian + baris tajuk) yang mengandungi lajur tertentu; utamakan helaian yang namanya sepadan
function cariJadual(helaian: Helaian[], ujiTajuk: (t: string[]) => boolean, utamakan?: RegExp) {
  const calon: { h: Helaian; i: number }[] = [];
  for (const h of helaian) {
    const i = h.t.slice(0, 15).findIndex((r) => ujiTajuk(r.map(tajukNorm)));
    if (i >= 0) calon.push({ h, i });
  }
  const pilih = (utamakan && calon.find((c) => utamakan.test(c.h.nama))) || calon[0];
  if (!pilih) return null;
  return { helaian: pilih.h.nama, tajuk: pilih.h.t[pilih.i].map(tajukNorm), baris: pilih.h.t.slice(pilih.i + 1) };
}
const lajur = (tajuk: string[], re: RegExp) => tajuk.findIndex((t) => re.test(t));

export async function bacaLayak(fail: File): Promise<Omit<SenaraiLayak, "tahun">> {
  const j = cariJadual(await bacaSemuaHelaian(fail), (t) => t.some((x) => x.includes("TAJUK ASAL PEMBIDAAN")), /LAYAK/i);
  if (!j) throw new Error("Lajur \"Tajuk Asal Pembidaan\" tidak dijumpai. Guna fail \"PPK PPP yang layak dibida\" format JPN.");
  const c = { tajuk: lajur(j.tajuk, /TAJUK ASAL/), teras2: lajur(j.tajuk, /TAJUK TERAS/), sektor: lajur(j.tajuk, /^SEKTOR/), kluster: lajur(j.tajuk, /^KLUSTER/), fokus: lajur(j.tajuk, /^FOKUS/), km: lajur(j.tajuk, /DIMENSI KM|^KM/), teras: lajur(j.tajuk, /TERAS RPM/), kos: lajur(j.tajuk, /JUMLAH KOS/) };
  const senarai = j.baris.map((r) => ({
    tajuk: (r[c.tajuk] || "").trim(), tajukTeras: (r[c.teras2] || "").trim(), sektor: (r[c.sektor] || "").trim(), kluster: (r[c.kluster] || "").trim().toUpperCase(),
    fokus: (r[c.fokus] || "").trim().toUpperCase().replace(/\s+/g, ""), km: (r[c.km] || "").trim().toUpperCase(), teras: (r[c.teras] || "").trim().toUpperCase(), kos: nombor(r[c.kos]),
  })).filter((x) => x.tajuk && !/^0(\.0)?$/.test(x.tajuk));
  if (!senarai.length) throw new Error("Tiada kursus dalam senarai.");
  return { namaFail: fail.name, helaian: j.helaian, t: Date.now(), senarai };
}

// PPK layak dibida yang sama fokus (Kx-Fyy) dengan domain: status lalai "Dibida"
export const padanLayak = (kod: KodKpm, layak: SenaraiLayak | null) => (layak?.senarai || []).filter((x) => x.fokus === kod.fokus);

