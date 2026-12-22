// Ringkasan data portal di pelayan, mengikut skop peranan pengguna. Digunakan oleh Pembantu AI (alat baca sahaja)
// dan laporan. Semua angka dikira daripada stor sebenar dalam PostgreSQL.
import { bacaSemua, type PenggunaStor } from "./stor";

// Peperiksaan semasa: ditetapkan oleh Admin SPM (ppd_spm_tetapan). Mesti sepadan dengan peperiksaanSemasa() dalam public/assets/ppd-data.js
type KunciUjian = "ar1" | "ar2" | "percubaan";
export interface Peperiksaan { key: KunciUjian; label: string; buka: string; tarikhAkhir: string }
export const PEPERIKSAAN: Peperiksaan = { key: "percubaan", label: "Percubaan SPM 2026", buka: "2026-10-28", tarikhAkhir: "2026-11-13" };
const LABEL_UJIAN: Record<KunciUjian, string> = { ar1: "AR1", ar2: "AR2", percubaan: "Percubaan SPM" };
const TARIKH = /^\d{4}-\d{2}-\d{2}$/;
export function peperiksaanDari(tetapan: unknown): Peperiksaan {
  const p = (tetapan as { peperiksaan?: { key?: string; tahun?: number; buka?: string; tarikhAkhir?: string } } | undefined)?.peperiksaan;
  if (!p || !(p.key && p.key in LABEL_UJIAN) || !TARIKH.test(p.buka || "") || !TARIKH.test(p.tarikhAkhir || "")) return PEPERIKSAAN;
  const key = p.key as KunciUjian, tahun = Number(p.tahun) || Number(p.tarikhAkhir!.slice(0, 4));
  return { key, label: `${LABEL_UJIAN[key]} ${tahun}`, buka: p.buka!, tarikhAkhir: p.tarikhAkhir! };
}

type Markah = { ar1?: number | null; ar2?: number | null; percubaan?: number | null; sasaran?: number };
type Pelajar = { id: string; muridId?: string; nama: string };
type Kelas = { id: string; sekolah: string; kodSekolah?: string; subjek: string; tingkatan: string; kelas: string; guru: string; guruId?: string | null; pelajar: Pelajar[] };
type Tiket = { id: string; sekolah: string; kodSekolah?: string; tajuk: string; kategori?: string; keutamaan?: string; status: string; tarikh: string; pelaporId?: string };
type Rekod = { id?: string; kodSekolah?: string; program?: string; tarikh?: string; status?: string; level?: string };
type Org = { kod: string; nama: string; jenis?: string };

export type Skop = { jenis: "daerah" } | { jenis: "sekolah"; kod: string; nama: string } | { jenis: "sendiri"; kod: string; nama: string } | { jenis: "tiada"; sebab: string };
export type App = "spm" | "skas" | "efasiliti";
export type Tahap = "pengguna" | "sekolah" | "admin" | "superadmin";
const TERTIB_TAHAP: Tahap[] = ["pengguna", "sekolah", "admin", "superadmin"];
const SEKOLAH_MENENGAH = /^(SMK|SMKA|SMA|SM|SMT|SMS|SBP|KOLEJ|MRSM)\b/;

// Tahap tertinggi yang benar-benar dimiliki pengguna (daripada peranan di pelayan)
export function tahapMaks(aktor: PenggunaStor): Tahap {
  if (aktor.roles.includes("superadmin")) return "superadmin";
  if (aktor.roles.some((r) => r.startsWith("admin_"))) return "admin";
  if (aktor.roles.some((r) => r.startsWith("sekolah_"))) return "sekolah";
  return "pengguna";
}

const num = (v: unknown): v is number => typeof v === "number";
const GPS = (m: number) => (m >= 90 ? 1 : m >= 80 ? 2 : m >= 70 ? 3 : m >= 65 ? 4 : m >= 60 ? 5 : m >= 55 ? 6 : m >= 50 ? 7 : m >= 45 ? 8 : m >= 40 ? 9 : 10);
const akhir = (m: Markah | undefined) => (m ? (num(m.percubaan) ? m.percubaan : num(m.ar2) ? m.ar2 : num(m.ar1) ? m.ar1 : null) : null);
const hariSejak = (t: string) => Math.floor((Date.now() - new Date(t).getTime()) / 86400000);
const bundar = (n: number) => Math.round(n * 100) / 100;

export interface Data {
  aktor: PenggunaStor;
  tahap: Tahap;
  skop: Record<App, Skop>;
  pengguna: PenggunaStor[];
  kelas: Kelas[];
  marks: Record<string, Markah>;
  tiket: Tiket[];
  rekod: Record<string, Rekod[]>;
  peperiksaan: Peperiksaan;
}

// Skop data ditentukan SETIAP aplikasi mengikut peranan aktif pengguna dan peranannya dalam aplikasi itu:
// Admin aplikasi (atau Superadmin) = seluruh daerah; Pentadbir Sekolah aplikasi = sekolahnya; selain itu = data sendiri.
// Peranan aktif yang dihantar pelayar hanya boleh MENGECILKAN skop, tidak membesarkannya.
export async function muatData(aktor: PenggunaStor, tahapDiminta?: unknown): Promise<Data> {
  const s = await bacaSemua();
  const org = (s.ppd_organisasi as Org[]) || [];
  const pengguna = ((s.ppd_users as PenggunaStor[]) || []).map((u) => ({ ...u, roles: u.roles || [] }));
  const o = org.find((x) => x.kod === aktor.kodSekolah);
  const namaSekolah = (o?.nama || aktor.org || "").toUpperCase();
  const maks = tahapMaks(aktor);
  const minta = TERTIB_TAHAP.includes(tahapDiminta as Tahap) ? (tahapDiminta as Tahap) : maks;
  const tahap = TERTIB_TAHAP.indexOf(minta) <= TERTIB_TAHAP.indexOf(maks) ? minta : maks;

  const skopApp = (app: App): Skop => {
    if (aktor.apps?.length && !aktor.apps.includes(app)) return { jenis: "tiada", sebab: "Akaun ini hanya untuk aplikasi " + aktor.apps.join(", ").toUpperCase().replace("SKAS", "SK@S") + "." };
    // Sepadan dengan aksesApp() dalam public/assets/ppd-auth.js: SK@S untuk warga sekolah, SPM untuk warga SMK
    // (selain Superadmin dan admin aplikasi itu). Pegawai PPD biasa tidak menggunakan kedua-duanya.
    const adminApp = (tahap === "superadmin" && aktor.roles.includes("superadmin")) || (tahap === "admin" && aktor.roles.includes(`admin_${app}`));
    const pejabat = o ? o.jenis === "Pejabat" : /^(PPD|JPN)\b/.test(namaSekolah);
    if (!adminApp && (app === "spm" || app === "skas") && pejabat)
      return { jenis: "tiada", sebab: `${app === "spm" ? "Analitik SPM" : "SK@S"} untuk warga sekolah; pegawai PPD tanpa peranan admin aplikasi ini tidak menggunakannya.` };
    if (!adminApp && app === "spm" && !SEKOLAH_MENENGAH.test(namaSekolah))
      return { jenis: "tiada", sebab: "Analitik SPM hanya untuk sekolah menengah (SMK). Sekolah pengguna ini tidak menggunakan Analitik SPM." };
    if (tahap === "superadmin" && aktor.roles.includes("superadmin")) return { jenis: "daerah" };
    if (tahap === "admin" && aktor.roles.includes(`admin_${app}`)) return { jenis: "daerah" };
    if ((tahap === "admin" || tahap === "sekolah") && aktor.roles.includes(`sekolah_${app}`)) return { jenis: "sekolah", kod: aktor.kodSekolah, nama: namaSekolah };
    return { jenis: "sendiri", kod: aktor.kodSekolah, nama: namaSekolah };
  };
  const skop: Record<App, Skop> = { spm: skopApp("spm"), skas: skopApp("skas"), efasiliti: skopApp("efasiliti") };

  const diSekolah = (kod?: string, nama?: string) => (kod && kod === aktor.kodSekolah) || (!!nama && nama.toUpperCase() === namaSekolah);
  const ahli = new Set(pengguna.filter((u) => u.kodSekolah === aktor.kodSekolah).map((u) => u.id));

  const semuaKelas = (s.skas_kelas as Kelas[]) || [];
  const kelas =
    skop.spm.jenis === "daerah" ? semuaKelas
      : skop.spm.jenis === "sekolah" ? semuaKelas.filter((k) => diSekolah(k.kodSekolah, k.sekolah))
        : skop.spm.jenis === "sendiri" ? semuaKelas.filter((k) => k.guruId === aktor.id) : [];
  const semuaTiket = (s.ppd_efasiliti_tiket as Tiket[]) || [];
  const tiket =
    skop.efasiliti.jenis === "daerah" ? semuaTiket
      : skop.efasiliti.jenis === "sekolah" ? semuaTiket.filter((t) => diSekolah(t.kodSekolah, t.sekolah))
        : skop.efasiliti.jenis === "sendiri" ? semuaTiket.filter((t) => t.pelaporId === aktor.id) : [];
  const semuaRekod = (s.ppd_skas_rekod as Record<string, Rekod[]>) || {};
  const rekod =
    skop.skas.jenis === "daerah" ? semuaRekod
      // Rekod dikira untuk sekolah yang dicop padanya; rekod belum dicop ikut sekolah semasa guru
      : skop.skas.jenis === "sekolah" ? Object.fromEntries(Object.entries(semuaRekod)
        .map(([uid, ls]) => [uid, (ls || []).filter((r) => (r.kodSekolah ? r.kodSekolah === aktor.kodSekolah : ahli.has(uid)))] as const)
        .filter(([, ls]) => ls.length))
        : skop.skas.jenis === "sendiri" && semuaRekod[aktor.id] ? { [aktor.id]: semuaRekod[aktor.id] } : {};

  // Markah hanya bagi murid dalam kelas yang berada dalam skop
  const semuaMarks = (s.skas_marks as Record<string, Markah>) || {};
  const idMurid = new Set(kelas.flatMap((k) => (k.pelajar || []).map((p) => p.id)));
  const marks = Object.fromEntries(Object.entries(semuaMarks).filter(([id]) => idMurid.has(id)));
  // Senarai pengguna hanya yang relevan (untuk nama guru dalam rekod SK@S)
  const uidRekod = new Set(Object.keys(rekod));
  return { aktor, tahap, skop, pengguna: pengguna.filter((u) => uidRekod.has(u.id) || u.id === aktor.id), kelas, marks, tiket, rekod, peperiksaan: peperiksaanDari(s.ppd_spm_tetapan) };
}

const belumIsi = (k: Kelas, marks: Record<string, Markah>, key: KunciUjian) => (k.pelajar || []).filter((p) => !marks[p.id] || marks[p.id][key] === undefined).length;

export function statusPengisian(d: Data, sekolah?: string) {
  const ks = d.kelas.filter((k) => !sekolah || k.sekolah.toUpperCase().includes(sekolah.toUpperCase()));
  const ikut = new Map<string, { jumlah: number; belum: number; kelas: number; kelasBelum: number }>();
  const belumLengkap = [];
  for (const k of ks) {
    const b = belumIsi(k, d.marks, d.peperiksaan.key), n = (k.pelajar || []).length;
    const s = ikut.get(k.sekolah) || { jumlah: 0, belum: 0, kelas: 0, kelasBelum: 0 };
    s.jumlah += n; s.belum += b; s.kelas++; if (b) s.kelasBelum++;
    ikut.set(k.sekolah, s);
    if (b) belumLengkap.push({ kelasId: k.id, sekolah: k.sekolah, subjek: k.subjek, kelas: `${k.tingkatan} ${k.kelas}`, guru: k.guru, belumDiisi: b, jumlahMurid: n });
  }
  return {
    peperiksaan: d.peperiksaan.label,
    tarikhAkhir: d.peperiksaan.tarikhAkhir,
    bakiHari: -hariSejak(d.peperiksaan.tarikhAkhir),
    sekolah: [...ikut].map(([nama, s]) => ({ sekolah: nama, peratusDiisi: s.jumlah ? Math.round(((s.jumlah - s.belum) / s.jumlah) * 100) : 0, kelasBelumLengkap: s.kelasBelum, jumlahKelas: s.kelas })),
    kelasBelumLengkap: belumLengkap.sort((a, b) => b.belumDiisi - a.belumDiisi).slice(0, 60),
  };
}

export function prestasiSpm(d: Data) {
  const ikut = new Map<string, Kelas[]>();
  for (const k of d.kelas) (ikut.get(k.sekolah) || ikut.set(k.sekolah, []).get(k.sekolah)!).push(k);
  return {
    nota: "GPS berskala 1.00 hingga 10.00; nilai lebih rendah lebih baik. Dikira daripada markah terkini (Percubaan, jika tiada AR2, jika tiada AR1).",
    sekolah: [...ikut].map(([nama, ks]) => {
      const perMurid = new Map<string, { s: number; n: number; d: number }>();
      const subjek = new Map<string, { g: number; n: number }>();
      let g = 0, n = 0, gagal = 0;
      for (const k of ks) for (const p of k.pelajar || []) {
        const m = d.marks[p.id], a = akhir(m);
        if (a === null) continue;
        g += GPS(a); n++; if (a < 40) gagal++;
        const sj = subjek.get(k.subjek) || { g: 0, n: 0 }; sj.g += GPS(a); sj.n++; subjek.set(k.subjek, sj);
        const id = p.muridId || p.id, o = perMurid.get(id) || { s: 0, n: 0, d: 0 };
        o.s += a; o.n++; o.d += num(m?.ar1) ? m!.ar1! - a : 0; perMurid.set(id, o);
      }
      const risiko = [...perMurid.values()].filter((o) => o.s / o.n < 45 || o.d / o.n > 5).length;
      return {
        sekolah: nama,
        gps: n ? bundar(g / n) : null,
        bilanganMurid: perMurid.size,
        muridBerisiko: risiko,
        peratusGagal: n ? Math.round((gagal / n) * 100) : null,
        gpsSubjek: Object.fromEntries([...subjek].map(([s, v]) => [s, bundar(v.g / v.n)])),
      };
    }),
  };
}

export function rekodSkas(d: Data) {
  const nama = new Map(d.pengguna.map((u) => [u.id, u]));
  const semua = Object.entries(d.rekod).flatMap(([uid, senarai]) => (senarai || []).map((r) => ({ uid, r })));
  // Rekod guru disimpan terus tanpa kelulusan; evidens disimpan guru dalam Google Drive untuk MoEIS
  const sekolahGuru = (uid: string) => nama.get(uid)?.org || nama.get(uid)?.kodSekolah || "";
  const ikutSekolah: Record<string, number> = {};
  for (const x of semua) { const s = sekolahGuru(x.uid) || "Tidak diketahui"; ikutSekolah[s] = (ikutSekolah[s] || 0) + 1; }
  return {
    jumlah: semua.length,
    bilanganGuru: Object.values(d.rekod).filter((s) => (s || []).length).length,
    ikutSekolah,
    senaraiTerkini: [...semua].sort((a, b) => (b.r.tarikh || "").localeCompare(a.r.tarikh || "")).slice(0, 40).map((x) => ({
      guru: nama.get(x.uid)?.nama || x.uid,
      sekolah: sekolahGuru(x.uid),
      program: x.r.program || "",
      peringkat: x.r.level || "",
      tarikh: x.r.tarikh || "",
    })),
  };
}

export function aduanFasiliti(d: Data, status?: string) {
  const aktif = (t: Tiket) => !["Selesai", "Ditolak"].includes(t.status);
  const ts = d.tiket.filter((t) => !status || t.status.toLowerCase() === status.toLowerCase());
  const ikutStatus: Record<string, number> = {};
  for (const t of d.tiket) ikutStatus[t.status] = (ikutStatus[t.status] || 0) + 1;
  return {
    jumlah: d.tiket.length,
    aktif: d.tiket.filter(aktif).length,
    ikutStatus,
    senarai: ts
      .map((t) => ({ id: t.id, sekolah: t.sekolah, tajuk: t.tajuk, kategori: t.kategori || "", keutamaan: t.keutamaan || "", status: t.status, tarikhLapor: t.tarikh, hariTerbuka: aktif(t) ? hariSejak(t.tarikh) : null }))
      .sort((a, b) => (b.hariTerbuka ?? -1) - (a.hariTerbuka ?? -1))
      .slice(0, 50),
  };
}

// Kelas yang boleh diberi peringatan pengisian markah oleh pengguna ini
export function kelasBolehDiingatkan(d: Data, ids: string[]) {
  // Skop SPM "daerah" atau "sekolah" hanya diberi kepada Admin SPM/Superadmin atau Pentadbir Sekolah SPM
  const boleh = d.skop.spm.jenis === "daerah" || d.skop.spm.jenis === "sekolah";
  if (!boleh) return [];
  const set = new Set(ids);
  return d.kelas.filter((k) => set.has(k.id) && belumIsi(k, d.marks, d.peperiksaan.key) > 0).map((k) => ({ kelasId: k.id, label: `${k.subjek} · ${k.tingkatan} ${k.kelas} · ${k.sekolah} (${k.guru})`, belumDiisi: belumIsi(k, d.marks, d.peperiksaan.key) }));
}
