// Semakan hak penulisan aduan e-Fasiliti (koleksi ppd_efasiliti_tiket) di pelayan.
// Aplikasi pelayar menulis seluruh senarai tiket; pelayan menyemak setiap tiket yang berubah:
//  - Tiket baharu: dihantar oleh pengguna untuk sekolahnya sendiri, status Baru, tiada keputusan PJ/PPD.
//  - Admin e-Fasiliti (atau Superadmin): peralihan PJ/PPD mengikut aliran kerja, dengan medan wajib.
//  - Sekolah (Pentadbir e-Fasiliti sekolah itu, atau guru pelapor): hanya mengesahkan atau membuka semula kerja siap.
//  - Garis masa hanya boleh ditambah. Memadam tiket: Admin e-Fasiliti sahaja.
import { kanon } from "@/lib/ppk/aliran";

export interface AktorTiket {
  id: string;
  nama?: string;
  kodSekolah: string;
  roles: string[];
  apps?: string[];
}

type Status = "Baru" | "Disemak PJ" | "Lulus Bajet" | "Dalam Kerja" | "Menunggu Pengesahan" | "Selesai" | "Ditolak";
interface Garis { tarikh?: string; tindakan?: string; oleh?: string; status?: string }
export interface TiketStor {
  id?: string;
  status?: Status;
  kodSekolah?: string;
  pelaporId?: string | null;
  tarikh?: string;
  timeline?: Garis[];
  notaPJ?: string | null;
  notaPPD?: string | null;
  anggaranKos?: number | null;
  kosLulus?: number | null;
  kontraktor?: string | null;
  jangkaSiap?: string | null;
  tarikhSiap?: string | null;
  gambarSiap?: unknown[] | null;
  pengesahan?: { oleh?: string; penilaian?: number; ulasan?: string; auto?: boolean } | null;
  bukaSemula?: number;
  [k: string]: unknown;
}

export const HARI_TUTUP_AUTO = 14;
const HARI_MS = 86400000;
const MAKS_GAMBAR = 3;

// Peralihan yang dibenarkan bagi Admin e-Fasiliti (PJ dan PPD)
const ADMIN: Partial<Record<Status, Status[]>> = {
  Baru: ["Disemak PJ", "Ditolak"],
  "Disemak PJ": ["Lulus Bajet"],
  "Lulus Bajet": ["Dalam Kerja"],
  "Dalam Kerja": ["Menunggu Pengesahan"],
  "Menunggu Pengesahan": ["Selesai"], // tutup tanpa pengesahan selepas tempoh menunggu sahaja
};

// Medan yang hanya boleh diubah oleh sekolah semasa pengesahan / buka semula
const MEDAN_SEKOLAH = new Set(["status", "timeline", "pengesahan", "gambarSiap", "bukaSemula", "tarikhSiap"]);
// Medan yang tidak berubah selepas aduan dihantar (sesiapa pun)
const MEDAN_TETAP = ["id", "kodSekolah", "pelaporId", "tarikh"];

export const adminEfasiliti = (roles: string[]) => roles.includes("superadmin") || roles.includes("admin_efasiliti");

// Bentuk perbandingan: buang nilai kosong (null/undefined setara), nama sekolah (dinormalkan pelayar),
// dan seragamkan huruf besar "oleh" dalam garis masa
function teras(t: TiketStor | undefined, buang: Iterable<string> = []): string {
  const o: Record<string, unknown> = {};
  const skip = new Set(["sekolah", ...buang]);
  for (const [k, v] of Object.entries(t || {})) if (!skip.has(k) && v != null) o[k] = k === "timeline" ? garis(v as Garis[]) : v;
  return kanon(o);
}
const garis = (g: Garis[] | undefined) => (g || []).map((x) => ({ ...x, oleh: String(x.oleh ?? "").toUpperCase() }));

const kosSah = (n: unknown) => typeof n === "number" && Number.isFinite(n) && n > 0 && n < 10_000_000;
const teks = (s: unknown) => typeof s === "string" && s.trim().length > 0;
const hariSejak = (iso: string | null | undefined, kini: number) => {
  const t = iso ? Date.parse(iso) : NaN;
  return Number.isFinite(t) ? Math.floor((kini - t) / HARI_MS) : null;
};

function semakGarisMasa(lama: TiketStor, baru: TiketStor): string | null {
  const a = garis(lama.timeline).map(kanon), b = garis(baru.timeline).map(kanon);
  if (b.length < a.length || a.some((x, i) => x !== b[i])) return "Garis masa aduan tidak boleh diubah atau dipadam.";
  const tambah = (baru.timeline || []).slice(a.length);
  if (lama.status !== baru.status && (tambah.length !== 1 || tambah[0].status !== baru.status)) return "Setiap perubahan status mesti direkodkan dalam garis masa.";
  if (lama.status === baru.status && tambah.length) return "Garis masa hanya ditambah apabila status berubah.";
  return null;
}

function semakBaharu(aktor: AktorTiket, t: TiketStor): string | null {
  if (t.status !== "Baru") return "Aduan baharu mesti berstatus Baru.";
  if (!t.kodSekolah || t.kodSekolah !== aktor.kodSekolah) return "Aduan hanya boleh dihantar untuk sekolah anda sendiri.";
  if (t.pelaporId !== aktor.id) return "Pelapor aduan mesti akaun anda sendiri.";
  if ((t.timeline || []).length !== 1 || t.timeline![0].status !== "Baru") return "Aduan baharu mesti bermula dengan satu entri garis masa.";
  for (const k of ["notaPJ", "notaPPD", "anggaranKos", "kosLulus", "kontraktor", "jangkaSiap", "tarikhSiap", "gambarSiap", "pengesahan", "bukaSemula"]) {
    if (t[k] != null) return "Aduan baharu tidak boleh mengandungi keputusan PJ atau PPD.";
  }
  if (!teks(t.tajuk) || !teks(t.butiran)) return "Tajuk dan butiran aduan wajib diisi.";
  if (Array.isArray(t.gambar) && t.gambar.length > MAKS_GAMBAR) return `Maksimum ${MAKS_GAMBAR} gambar bagi setiap aduan.`;
  return null;
}

function semakAdmin(lama: TiketStor, baru: TiketStor, kini: number): string | null {
  const dari = lama.status!, ke = baru.status!;
  if (dari === ke) return null; // pembetulan maklumat oleh Admin dibenarkan
  if (!ADMIN[dari]?.includes(ke)) return `Peralihan status ${dari} → ${ke} tidak dibenarkan.`;
  if (ke === "Disemak PJ" && (!teks(baru.notaPJ) || !kosSah(baru.anggaranKos))) return "Pengesahan PJ memerlukan nota siasatan dan anggaran kos.";
  if (ke === "Lulus Bajet" && !kosSah(baru.kosLulus)) return "Kelulusan bajet memerlukan jumlah bajet yang sah.";
  if (ke === "Dalam Kerja" && (!teks(baru.kontraktor) || !/^\d{4}-\d{2}-\d{2}$/.test(String(baru.jangkaSiap ?? "")))) return "Kerja dimulakan memerlukan kontraktor dan tarikh jangka siap.";
  if (ke === "Menunggu Pengesahan" && !baru.tarikhSiap) return "Kerja siap memerlukan tarikh siap.";
  if (dari === "Menunggu Pengesahan" && ke === "Selesai") {
    if (!baru.pengesahan?.auto) return "Hanya sekolah boleh mengesahkan kerja pembaikan selesai.";
    if ((hariSejak(lama.tarikhSiap, kini) ?? 0) < HARI_TUTUP_AUTO) return `Aduan hanya boleh ditutup tanpa pengesahan selepas ${HARI_TUTUP_AUTO} hari menunggu.`;
  }
  return null;
}

function semakSekolah(aktor: AktorTiket, lama: TiketStor, baru: TiketStor): string | null {
  const milik = aktor.id === lama.pelaporId || (aktor.roles.includes("sekolah_efasiliti") && aktor.kodSekolah === lama.kodSekolah);
  if (!milik) return "Anda hanya boleh mengesahkan aduan sekolah anda sendiri.";
  if (lama.status !== "Menunggu Pengesahan") return "Status aduan hanya boleh diubah oleh Admin e-Fasiliti.";
  if (teras(lama, MEDAN_SEKOLAH) !== teras(baru, MEDAN_SEKOLAH)) return "Sekolah hanya boleh mengesahkan atau membuka semula aduan.";
  if (baru.status === "Selesai") {
    const p = baru.pengesahan;
    if (!p || p.auto || !Number.isInteger(p.penilaian) || p.penilaian! < 1 || p.penilaian! > 5) return "Pengesahan memerlukan penilaian 1 hingga 5.";
    if (Array.isArray(baru.gambarSiap) && baru.gambarSiap.length > MAKS_GAMBAR) return `Maksimum ${MAKS_GAMBAR} gambar selepas pembaikan.`;
    if ((baru.bukaSemula ?? 0) !== (lama.bukaSemula ?? 0) || (baru.tarikhSiap ?? null) !== (lama.tarikhSiap ?? null)) return "Sekolah hanya boleh mengesahkan atau membuka semula aduan.";
    return null;
  }
  if (baru.status === "Dalam Kerja") {
    if ((baru.bukaSemula ?? 0) !== (lama.bukaSemula ?? 0) + 1) return "Buka semula mesti dikira sekali.";
    if (baru.pengesahan != null || (Array.isArray(baru.gambarSiap) && baru.gambarSiap.length)) return "Aduan yang dibuka semula tidak boleh mempunyai pengesahan.";
    return null;
  }
  return "Sekolah hanya boleh mengesahkan atau membuka semula aduan.";
}

// Pulangkan sebab penolakan, atau null jika semua perubahan dibenarkan
export function semakTiket(aktor: AktorTiket, lamaPeta: Map<string, TiketStor>, set: [string, unknown][], del: string[], kini = Date.now()): string | null {
  if (aktor.apps?.length && !aktor.apps.includes("efasiliti")) return "Akaun ini tiada akses e-Fasiliti.";
  const admin = adminEfasiliti(aktor.roles);
  if (del.length && !admin) return "Aduan hanya boleh dipadam oleh Admin e-Fasiliti.";
  for (const [id, v] of set) {
    const baru = (v || {}) as TiketStor;
    if (baru.id !== id) return "ID aduan tidak sepadan.";
    // ID dipaparkan tanpa pelarian dalam halaman lama (e-fasiliti.html?lama=1): format tetap sahaja
    if (!/^[A-Za-z0-9_-]{1,40}$/.test(String(id))) return "ID aduan tidak sah.";
    const lama = lamaPeta.get(id);
    if (!lama) {
      const sebab = semakBaharu(aktor, baru);
      if (sebab) return sebab;
      continue;
    }
    if (teras(lama) === teras(baru)) continue; // tiada perubahan (contohnya penormalan nama oleh pelayar)
    for (const k of MEDAN_TETAP) if ((lama[k] ?? null) !== (baru[k] ?? null)) return "Maklumat asas aduan tidak boleh diubah.";
    const gm = semakGarisMasa(lama, baru);
    if (gm) return gm;
    // Admin yang juga pelapor/pentadbir sekolah itu boleh mengesahkan atau membuka semula seperti sekolah
    const ikutSekolah = !admin || (lama.status === "Menunggu Pengesahan" && (baru.status === "Dalam Kerja" || (baru.status === "Selesai" && !baru.pengesahan?.auto)));
    const sebab = ikutSekolah ? semakSekolah(aktor, lama, baru) : semakAdmin(lama, baru, kini);
    if (sebab) return sebab;
  }
  return null;
}
