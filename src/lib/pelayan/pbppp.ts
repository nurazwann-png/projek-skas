import {
  bacaKoleksi, semuaInfoPegawai, semuaPemimpinSekolah, semuaPenetapanPp, senaraiPengguna, type PemimpinSekolah, type PenetapanPp, type PenggunaStor,
} from "@/lib/pelayan/stor";

// MyKeberhasilan PBPPP (/pbppp/): pegawai di pejabat PPD Dalat (bukan pengguna sekolah, walaupun berperanan admin), dan Superadmin.
// Akaun terhad kepada aplikasi lain juga ditolak. Sepadan dengan aksesApp(u, 'pbppp') dalam public/assets/ppd-auth.js.
type Org = { kod: string; nama: string; jenis?: string };
const semuaOrg = async () => (await bacaKoleksi<Org[]>("ppd_organisasi")) || [];
async function orgPejabat(): Promise<Set<string>> {
  return new Set((await semuaOrg()).filter((o) => o.jenis === "Pejabat").map((o) => o.kod));
}
/** Sekolah seliaan (untuk rekod pemimpin sekolah). */
export async function sekolahPbppp(): Promise<{ kod: string; nama: string }[]> {
  return (await semuaOrg()).filter((o) => o.jenis !== "Pejabat").map((o) => ({ kod: o.kod, nama: o.nama }));
}
/** Nama pengguna portal di sekolah ini (cadangan semasa admin menaip nama pemimpin sekolah). */
export async function namaDiSekolah(kod: string): Promise<string[]> {
  return (await senaraiPengguna()).filter((u) => u.kodSekolah === kod).map((u) => u.nama).sort((a, b) => a.localeCompare(b, "ms"));
}
const bolehApp = (u: PenggunaStor) => !(Array.isArray(u.apps) && u.apps.length && !u.apps.includes("pbppp"));

export async function aksesPbppp(u: PenggunaStor): Promise<boolean> {
  if (!bolehApp(u) || u.belumSah) return false;
  return u.roles.includes("superadmin") || (await orgPejabat()).has(u.kodSekolah);
}
export const adminPbppp = (u: PenggunaStor) => u.roles.includes("superadmin") || u.roles.includes("admin_pbppp");

/** Semua pegawai PPD yang boleh menggunakan PBPPP (calon PYD, PP1 dan PP2). */
export async function pegawaiPbppp(): Promise<{ id: string; nama: string; jawatan: string; gred: string }[]> {
  const [pejabat, pengguna, info, profil] = await Promise.all([
    orgPejabat(), senaraiPengguna(), semuaInfoPegawai(), bacaKoleksi<Record<string, { jawatan?: string; gred?: string }>>("ppd_profil"),
  ]);
  // Profil Saya (ppd_profil) ialah sumber utama; nilai yang diisi Admin PBPPP (pbppp_pegawai) mengatasinya
  return pengguna
    .filter((u) => bolehApp(u) && !u.belumSah && pejabat.has(u.kodSekolah))
    .map((u) => ({
      id: u.id, nama: u.nama,
      jawatan: info[u.id]?.jawatan || teks(profil?.[u.id]?.jawatan, 80),
      gred: bersihGred(info[u.id]?.gred || profil?.[u.id]?.gred),
    }));
}
/** Gred lama pegawai perkhidmatan pendidikan → gred baharu (DG41→DG9, DG44→DG10, DG48→DG12, DG52→DG13, DG54→DG14). */
const GRED_BAHARU: Record<string, string> = { DG41: "DG9", DG44: "DG10", DG48: "DG12", DG52: "DG13", DG54: "DG14" };
/** Gred dinormalkan: huruf besar tanpa ruang dan ditukar ke gred baharu, contoh "dg 48" → "DG12". */
export const bersihGred = (v: unknown) => {
  const g = teks(v, 20).toLocaleUpperCase("ms-MY").replace(/\s+/g, "");
  return GRED_BAHARU[g] ?? g;
};

/* ── Tetapan pusat (koleksi ppd_pbppp_tetapan, disegerakkan ke pelayar portal) ── */
export const FASA = ["FASA_1_PENETAPAN", "FASA_2_PENILAIAN_1", "FASA_3_SEMAKAN", "FASA_4_PENILAIAN_AKHIR"] as const;
export interface Hebahan { id: string; tajuk: string; teks: string; mula?: string; tamat?: string; t: number; oleh: string }
export interface TetapanPbppp { takwim: Record<string, Partial<Record<(typeof FASA)[number], string>>>; hebahan: Hebahan[] }

export async function bacaTetapanPbppp(): Promise<TetapanPbppp> {
  const v = (await bacaKoleksi<Partial<TetapanPbppp>>("ppd_pbppp_tetapan")) || {};
  return { takwim: v.takwim && typeof v.takwim === "object" ? v.takwim : {}, hebahan: Array.isArray(v.hebahan) ? v.hebahan : [] };
}

const teks = (v: unknown, had: number) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, had) : "");
const tarikh = (v: unknown) => (typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : undefined);

/** Takwim satu tahun: teks julat tarikh bagi setiap fasa (kosong = tarikh lalai KPM). */
export function bersihTakwim(v: unknown): Partial<Record<(typeof FASA)[number], string>> {
  const o = (v && typeof v === "object" ? v : {}) as Record<string, unknown>;
  return Object.fromEntries(FASA.map((f) => [f, teks(o[f], 80)]).filter(([, x]) => x));
}

export function bersihHebahan(v: unknown, olehId: string): Hebahan | null {
  const o = (v && typeof v === "object" ? v : {}) as Record<string, unknown>;
  const tajuk = teks(o.tajuk, 120);
  if (!tajuk) return null;
  const id = typeof o.id === "string" && /^[\w-]{4,40}$/.test(o.id) ? o.id : `hb_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
  return { id, tajuk, teks: teks(o.teks, 500), mula: tarikh(o.mula), tamat: tarikh(o.tamat), t: Date.now(), oleh: olehId };
}

/* ── PP1/PP2: id pegawai PPD dalam portal, atau nama yang ditaip (luar PPD) ── */
export interface PilihanPp { id: string; nama: string; jawatan?: string; gred?: string }
const KOSONG: PilihanPp = { id: "", nama: "" };

/** Sahkan satu PP daripada pelayar. Pulangkan ralat (teks) atau pilihan yang bersih. */
export function bersihPp(v: unknown, pegawai: Set<string>, label: string): PilihanPp | string {
  const o = (v && typeof v === "object" ? v : {}) as Record<string, unknown>;
  const id = typeof o.id === "string" ? o.id : "";
  if (id) return pegawai.has(id) ? { id, nama: "" } : `${label} mesti pegawai PPD dalam senarai.`;
  const nama = teks(o.nama, 100);
  if (nama && nama.length < 3) return `Nama ${label} terlalu pendek.`;
  return nama ? { id: "", nama: nama.toLocaleUpperCase("ms-MY"), jawatan: teks(o.jawatan, 80), gred: bersihGred(o.gred) } : KOSONG;
}
export const ppKosong = (p: PilihanPp) => !p.id && !p.nama;
export const samaPp = (a: PilihanPp, b: PilihanPp) => !ppKosong(a) && (a.id ? a.id === b.id : !b.id && a.nama === b.nama);

/** Bentuk storan daripada dua pilihan PP. */
export const ppKeStor = (pp1: PilihanPp, pp2: PilihanPp) => ({
  pp1: pp1.id || undefined, pp1Nama: pp1.nama || undefined, pp2: pp2.id || undefined, pp2Nama: pp2.nama || undefined,
  pp1Jawatan: (!pp1.id && pp1.jawatan) || undefined, pp1Gred: (!pp1.id && pp1.gred) || undefined,
  pp2Jawatan: (!pp2.id && pp2.jawatan) || undefined, pp2Gred: (!pp2.id && pp2.gred) || undefined,
});
/** Bentuk pelayar daripada storan. */
export const ppDariStor = (v?: Partial<PenetapanPp>) => ({
  pp1: { id: v?.pp1 || "", nama: v?.pp1Nama || "", jawatan: v?.pp1Jawatan || "", gred: bersihGred(v?.pp1Gred) },
  pp2: { id: v?.pp2 || "", nama: v?.pp2Nama || "", jawatan: v?.pp2Jawatan || "", gred: bersihGred(v?.pp2Gred) },
});

/* ── Pemimpin sekolah daripada sistem: jawatan dalam profil pengguna (ppd_profil) ── */
const JAWATAN_PEMIMPIN = /\b(PENGETUA|GURU BESAR|PENOLONG KANAN|GPK)\b|^PK\b/;
export const pemimpinKah = (jawatan: string) => JAWATAN_PEMIMPIN.test(jawatan.toLocaleUpperCase("ms-MY").replace(/\s+/g, " ").trim());
const kunciNama = (kod: string, nama: string) => `${kod}|${nama.toLocaleUpperCase("ms-MY").replace(/\s+/g, " ").trim()}`;

/** Rekod pemimpin sedia ada yang sepadan (ikut pengguna portal, atau nama + sekolah). */
export function cariPemimpin(semua: PemimpinSekolah[], x: { pydId?: string; kodSekolah: string; nama: string }) {
  return semua.find((p) => (x.pydId && p.pydId === x.pydId) || kunciNama(p.kodSekolah, p.nama) === kunciNama(x.kodSekolah, x.nama));
}

export interface CalonPemimpin { pydId: string; kodSekolah: string; nama: string; jawatan: string; gred: string; ada: boolean; /** Rekod sedia ada tetapi gred dalam profil berbeza */ gredBaharu: boolean }
/** Pengetua/Guru Besar dan Penolong Kanan yang berdaftar dalam portal (ikut jawatan profil). */
export async function calonPemimpinSistem(): Promise<CalonPemimpin[]> {
  const [pengguna, profil, sekolah, sedia] = await Promise.all([
    senaraiPengguna(),
    bacaKoleksi<Record<string, { jawatan?: string; gred?: string }>>("ppd_profil"),
    sekolahPbppp(),
    semuaPemimpinSekolah(),
  ]);
  const kodSekolah = new Set(sekolah.map((s) => s.kod));
  const rekod = Object.values(sedia);
  return pengguna
    .filter((u) => kodSekolah.has(u.kodSekolah) && pemimpinKah(profil?.[u.id]?.jawatan || ""))
    .map((u) => {
      const x = { pydId: u.id, kodSekolah: u.kodSekolah, nama: u.nama, jawatan: teks(profil?.[u.id]?.jawatan, 60), gred: bersihGred(profil?.[u.id]?.gred) };
      const ada = cariPemimpin(rekod, x);
      return { ...x, ada: Boolean(ada), gredBaharu: Boolean(ada && x.gred && bersihGred(ada.gred) !== x.gred) };
    });
}

/* ── PYD di bawah seliaan seorang PP (notis kepada pegawai PPD) ── */
export interface PydSeliaan { kunci: string; nama: string; jawatan: string; gred: string; tempat: string; peranan: "PP1" | "PP2" }
export async function seliaanUntuk(uid: string): Promise<PydSeliaan[]> {
  const [pp, pemimpin, pengguna, sekolah, pegawai] = await Promise.all([semuaPenetapanPp(), semuaPemimpinSekolah(), senaraiPengguna(), sekolahPbppp(), pegawaiPbppp()]);
  const info = Object.fromEntries(pegawai.map((p) => [p.id, p]));
  const nama = new Map(pengguna.map((u) => [u.id, u.nama]));
  const namaSekolah = new Map(sekolah.map((s) => [s.kod, s.nama]));
  const out: PydSeliaan[] = [];
  const peranan = (v: PenetapanPp) => (v.pp1 === uid ? "PP1" : v.pp2 === uid ? "PP2" : null);
  for (const [id, v] of Object.entries(pp)) {
    const r = peranan(v);
    if (r && nama.has(id)) out.push({ kunci: `ppd:${id}:${r}`, nama: nama.get(id)!, jawatan: info[id]?.jawatan || "Pegawai PPD", gred: bersihGred(info[id]?.gred), tempat: "PPD Dalat", peranan: r });
  }
  for (const v of Object.values(pemimpin)) {
    const r = peranan(v);
    if (r) out.push({ kunci: `sek:${v.id}:${r}`, nama: v.nama, jawatan: v.jawatan, gred: bersihGred(v.gred), tempat: namaSekolah.get(v.kodSekolah) || v.kodSekolah, peranan: r });
  }
  return out.sort((a, b) => a.peranan.localeCompare(b.peranan) || a.tempat.localeCompare(b.tempat, "ms") || a.nama.localeCompare(b.nama, "ms"));
}
