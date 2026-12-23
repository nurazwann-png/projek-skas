// Stor kongsi portal dalam PostgreSQL.
// Aplikasi (HTML asal dan React) masih membaca/menulis kunci localStorage yang sama; public/assets/ppd-segerak.js
// menyegerakkan kunci-kunci itu dengan jadual stor_item, satu baris bagi setiap item supaya dua pengguna yang
// mengubah item berlainan (cth. markah murid berlainan) tidak saling menimpa.
import { db, type Pertanyaan } from "./db";
import benihOrganisasi from "./benih-organisasi.json";
import { AKAUN_DEMO_SKAS, janaDataUjian } from "./benih-ujian";
import { bersihNama } from "./nama";
import { bolehPadam, bolehPeralihan, capLatihan, kanon, type Aliran } from "@/lib/ppk/aliran";
import { semakTiket, type TiketStor } from "./efasiliti-hak";
import { bolehUrusAkaun, gabungTertib, kodDalamSkopAdmin, semakTulisSpm, skop as skopAktor, SUSUNAN_OP, type OrgSkop } from "./skop-stor";

export type JenisKoleksi = "senarai" | "peta" | "nilai";
export interface TakrifKoleksi {
  jenis: JenisKoleksi;
  id?: string[]; // medan pengenal bagi "senarai" (digabung dengan ":")
}

// Mesti sepadan dengan apa yang ditulis oleh aplikasi ke localStorage
export const KOLEKSI: Record<string, TakrifKoleksi> = {
  ppd_users: { jenis: "senarai", id: ["id"] },
  ppd_organisasi: { jenis: "senarai", id: ["kod"] },
  ppd_audit: { jenis: "senarai", id: ["t", "olehId"] },
  ppd_pengumuman: { jenis: "senarai", id: ["id"] },
  skas_kelas: { jenis: "senarai", id: ["id"] },
  skas_marks: { jenis: "peta" },
  ppd_skas_rekod: { jenis: "peta" },
  ppd_efasiliti_tiket: { jenis: "senarai", id: ["id"] },
  ppd_peringatan: { jenis: "senarai", id: ["kelasId"] },
  ppd_spm_intervensi: { jenis: "senarai", id: ["id"] },
  ppd_spm_tetapan: { jenis: "nilai" }, // Analitik SPM: peperiksaan semasa dan tarikh pengisian markah (Admin SPM)
  ppd_skas_maklumbalas_ai: { jenis: "senarai", id: ["t", "olehId"] },
  ppd_skas_sekolah: { jenis: "peta" }, // Pencapaian Sekolah 5.4.2, ikut kod sekolah
  ppd_skas_panduan: { jenis: "senarai", id: ["id"] }, // Panduan SKPM yang dimuat naik (peraturan + rujukan)
  ppd_skas_tetapan: { jenis: "nilai" }, // { tahunPenilaian, panduanAktif }
  ppd_profil: { jenis: "peta" }, // profil guru ikut id pengguna: jawatan, mata pelajaran, tahun mula
  ppd_profil_sekolah: { jenis: "peta" },
  ppd_ppk_peraturan: { jenis: "nilai" }, // Analisis PPK: peraturan JPN yang disahkan (tiada data guru)
  ppd_ppk_versi: { jenis: "senarai", id: ["id"] }, // sejarah versi peraturan yang disahkan
  ppd_ppk_skop: { jenis: "peta" }, // skop pegawai SISC+ ikut id pengguna: sekolah, panitia, subjek
  ppd_ppk_pol: { jenis: "nilai" }, // perancangan kursus POL: tarikh, tempat, fasilitator, kos, kapasiti
  ppd_ppk_layak: { jenis: "nilai" }, // senarai PPK PPP layak dibida (muat naik Superadmin; tiada data guru)
  ppd_ppk_sejarah: { jenis: "nilai" }, // POL tahun lepas format JPN (peringkat kursus; tanpa nama PIC)
  ppd_ppk_latihan: { jenis: "peta" }, // Latihan Saya: satu latihan setiap baris (pemilik menulis sendiri; Admin PPK meluluskan)
  ppd_ppk_jadual: { jenis: "nilai" }, // jadual kitaran: tarikh akhir JPN dan tempoh pelaksanaan (Admin PPK)
  ppd_pbppp_tetapan: { jenis: "nilai" }, // MyKeberhasilan PBPPP: takwim PPD dan hebahan fasa (Admin PBPPP; tiada data PYD)
  ppd_ppk_kitaran: { jenis: "senarai", id: ["id"] }, // agregat daerah setiap kitaran TNA (tiada data individu) // profil sekolah ikut kod: alamat, hubungan, gred, bilangan
};
// Kunci berawalan (satu nilai bagi setiap akhiran)
export const AWALAN: Record<string, TakrifKoleksi> = {
  "skas_gps_sejarah:": { jenis: "nilai" },
  "skas_gps_sasaran:": { jenis: "nilai" },
};
const TERTIB = "__tertib";

export interface PenggunaStor {
  id: string;
  nama: string;
  emel: string;
  kodSekolah: string;
  org?: string;
  roles: string[];
  apps?: string[]; // akaun terhad: hanya aplikasi ini (contohnya akaun demo SK@S)
  utama?: boolean; // akaun demo yang dipaparkan pada halaman log masuk
  /** Telah keluar dari Daerah Dalat: akaun tidak boleh log masuk (Superadmin boleh mengaktifkan semula melalui Pindah). */
  keluar?: { t: number; dari: string; ke?: string };
  /** Daftar sendiri dan belum disahkan oleh Pentadbir sekolah / Admin / Superadmin (masa daftar). Akses data diri sahaja. */
  belumSah?: number;
  disahkan?: { oleh: string; t: number };
}

export const DOMAIN_RASMI = ["moe.gov.my", "moe-dl.edu.my"];
export const DOMAIN_ADMIN = "moe.gov.my"; // Admin PPD & Superadmin mesti menggunakan emel @moe.gov.my
export const domain = (emel: string) => emel.trim().toLowerCase().split("@")[1] || "";
export const perananTinggi = (r: string) => r === "superadmin" || r.startsWith("admin_");
export const modDemo = () => process.env.MOD_DEMO === "1";

const DEMO_PENGGUNA: PenggunaStor[] = [
  { id: "u_norliza", nama: "NORLIZA BINTI AHMAD", emel: "norliza.ahmad@moe.gov.my", kodSekolah: "PPDDLT", roles: ["superadmin"] },
  { id: "u_azlan", nama: "AZLAN BIN HAMID", emel: "azlan.hamid@moe.gov.my", kodSekolah: "PPDDLT", roles: ["admin_skas", "admin_spm", "admin_efasiliti"] },
  { id: "u_razif", nama: "RAZIF BIN OTHMAN", emel: "razif.othman@moe-dl.edu.my", kodSekolah: "YEA6101", roles: ["sekolah_skas", "sekolah_spm", "sekolah_efasiliti"] },
  { id: "u_salmah", nama: "SALMAH BINTI JALIL", emel: "salmah.jalil@moe-dl.edu.my", kodSekolah: "YEA6102", roles: ["sekolah_efasiliti"] },
  { id: "u_azman", nama: "AZMAN BIN HARUN", emel: "azman.harun@moe-dl.edu.my", kodSekolah: "YEA6101", roles: [] },
];
const DEMO_ORGANISASI = [
  { kod: "YEA6101", nama: "SMK DALAT", lokasi: "Bandar", jenis: "Sekolah" },
  { kod: "YEA6102", nama: "SMK OYA", lokasi: "Luar Bandar", jenis: "Sekolah" },
  { kod: "YEA6103", nama: "SMK BATANG IGAN", lokasi: "Pedalaman", jenis: "Sekolah" },
  { kod: "YEA6104", nama: "SMK AGAMA IGAN", lokasi: "Luar Bandar", jenis: "Sekolah" },
  { kod: "PPDDLT", nama: "PPD DALAT", lokasi: "Bandar", jenis: "Pejabat" },
];

function takrif(kunci: string): { t: TakrifKoleksi; koleksi: string; idTetap?: string } | null {
  // Object.hasOwn: kunci seperti "__proto__" atau "constructor" tidak boleh dianggap koleksi sah
  if (Object.hasOwn(KOLEKSI, kunci)) return { t: KOLEKSI[kunci], koleksi: kunci, idTetap: KOLEKSI[kunci].jenis === "nilai" ? "_" : undefined };
  for (const a of Object.keys(AWALAN)) {
    if (kunci.startsWith(a) && kunci.length > a.length) return { t: AWALAN[a], koleksi: a, idTetap: kunci.slice(a.length) };
  }
  return null;
}

async function upsert(q: Pertanyaan, koleksi: string, id: string, nilai: unknown, oleh: string | null) {
  await q.query(
    `INSERT INTO stor_item (koleksi, id, nilai, oleh) VALUES ($1, $2, $3::jsonb, $4)
     ON CONFLICT (koleksi, id) DO UPDATE SET nilai = EXCLUDED.nilai, oleh = EXCLUDED.oleh, dikemas = now()`,
    [koleksi, id, JSON.stringify(nilai), oleh],
  );
}

// Ganti keseluruhan koleksi (data ujian, MOD_DEMO sahaja). Bentuk id sama dengan bentuk() dalam ppd-segerak.js.
export async function gantiKoleksi(data: Record<string, unknown>, oleh: string | null) {
  const p = await db();
  await p.transaksi(async (q) => {
    for (const [kunci, nilai] of Object.entries(data)) {
      const td = takrif(kunci);
      if (!td) throw new Error(`Koleksi tidak dikenali: ${kunci}`);
      if (td.idTetap !== undefined) {
        await q.query(`DELETE FROM stor_item WHERE koleksi = $1 AND id = $2`, [td.koleksi, td.idTetap]);
        await upsert(q, td.koleksi, td.idTetap, nilai, oleh);
        continue;
      }
      await q.query(`DELETE FROM stor_item WHERE koleksi = $1 OR (koleksi = $2 AND id = $1)`, [kunci, TERTIB]);
      if (td.t.jenis === "peta") {
        for (const [id, v] of Object.entries(nilai as Record<string, unknown>)) await upsert(q, kunci, id, v, oleh);
      } else {
        const tertib: string[] = [];
        for (const x of nilai as Record<string, unknown>[]) {
          const id = (td.t.id || []).map((f) => (x[f] == null ? "" : String(x[f]))).join(":");
          if (!tertib.includes(id)) tertib.push(id);
          await upsert(q, kunci, id, x, oleh);
        }
        await upsert(q, TERTIB, kunci, tertib, oleh);
      }
    }
  });
}

// Benih kali pertama: senarai sekolah (sebenar, atau contoh dalam mod demo) dan akaun demo
let benihSiap: Promise<void> | null = null;
function pastikanBenih() {
  if (!benihSiap) {
    benihSiap = (async () => {
      const p = await db();
      // Mod demo dengan pangkalan data kosong: terus muat data ujian penuh (29 sekolah EMIS)
      if (modDemo()) {
        const ada = await p.query<{ n: number }>(`SELECT count(*)::int AS n FROM stor_item WHERE koleksi IN ('ppd_organisasi','ppd_users')`);
        if (!ada.rows[0]?.n) return gantiKoleksi(janaDataUjian(), null);
        // Pangkalan data demo sedia ada: tambah akaun demo SK@S jika belum wujud (data lain tidak disentuh)
        const { pengguna: u, profil, rekod } = AKAUN_DEMO_SKAS;
        const wujud = await p.query(`SELECT 1 FROM stor_item WHERE koleksi = 'ppd_users' AND id = $1`, [u.id]);
        if (!wujud.rows.length) {
          await p.transaksi(async (q) => {
            await upsert(q, "ppd_users", u.id, u, null);
            const t = await q.query<{ nilai: string[] }>(`SELECT nilai FROM stor_item WHERE koleksi = $1 AND id = 'ppd_users'`, [TERTIB]);
            await upsert(q, TERTIB, "ppd_users", [u.id, ...(t.rows[0]?.nilai || []).filter((x) => x !== u.id)], null);
            await q.query(`INSERT INTO stor_item (koleksi, id, nilai) VALUES ('ppd_profil', $1, $2::jsonb) ON CONFLICT DO NOTHING`, [u.id, JSON.stringify(profil)]);
            await q.query(`INSERT INTO stor_item (koleksi, id, nilai) VALUES ('ppd_skas_rekod', $1, $2::jsonb) ON CONFLICT DO NOTHING`, [u.id, JSON.stringify(rekod)]);
          });
        }
      }
      await p.transaksi(async (q) => {
        const ada = await q.query<{ koleksi: string }>(`SELECT DISTINCT koleksi FROM stor_item WHERE koleksi IN ('ppd_organisasi','ppd_users')`);
        const set = new Set(ada.rows.map((r) => r.koleksi));
        if (!set.has("ppd_organisasi")) {
          const senarai = modDemo() ? DEMO_ORGANISASI : (benihOrganisasi as typeof DEMO_ORGANISASI);
          for (const o of senarai) await upsert(q, "ppd_organisasi", o.kod, o, null);
          await upsert(q, TERTIB, "ppd_organisasi", senarai.map((o) => o.kod), null);
        }
        if (!set.has("ppd_users") && modDemo()) {
          for (const u of DEMO_PENGGUNA) await upsert(q, "ppd_users", u.id, u, null);
          await upsert(q, TERTIB, "ppd_users", DEMO_PENGGUNA.map((u) => u.id), null);
        }
      });
    })().catch((e) => { benihSiap = null; throw e; });
  }
  return benihSiap;
}

type Baris = { koleksi: string; id: string; nilai: unknown };

function bina(baris: Baris[]): Record<string, unknown> {
  const ikut = new Map<string, Baris[]>();
  for (const b of baris) (ikut.get(b.koleksi) || ikut.set(b.koleksi, []).get(b.koleksi)!).push(b);
  const tertib = new Map((ikut.get(TERTIB) || []).map((b) => [b.id, b.nilai as string[]]));
  const keluar: Record<string, unknown> = {};
  for (const [kunci, t] of Object.entries(KOLEKSI)) {
    const b = ikut.get(kunci);
    if (!b || !b.length) continue;
    if (kunci === "ppd_users") {
      // Nama Google kadangkala berlabel ("PPD Dalat - …", "… (Guru)"); pulangkan nama sahaja
      const susun = tertib.get(kunci) || [];
      const kedudukan = new Map(susun.map((id, i) => [id, i]));
      keluar[kunci] = [...b]
        .sort((a, c) => (kedudukan.get(a.id) ?? 1e9) - (kedudukan.get(c.id) ?? 1e9))
        .map((x) => { const u = x.nilai as PenggunaStor; return { ...u, nama: bersihNama(u.nama) }; });
    } else if (t.jenis === "peta") keluar[kunci] = Object.fromEntries(b.map((x) => [x.id, x.nilai]));
    else if (t.jenis === "nilai") keluar[kunci] = b[0].nilai;
    else if (kunci === "ppd_audit") {
      keluar[kunci] = b.map((x) => x.nilai as { t: number }).sort((a, c) => c.t - a.t).slice(0, 500);
    } else {
      const susun = tertib.get(kunci) || [];
      const kedudukan = new Map(susun.map((id, i) => [id, i]));
      keluar[kunci] = [...b]
        .sort((a, c) => (kedudukan.get(a.id) ?? 1e9) - (kedudukan.get(c.id) ?? 1e9))
        .map((x) => x.nilai);
    }
  }
  for (const a of Object.keys(AWALAN)) for (const b of ikut.get(a) || []) keluar[a + b.id] = b.nilai;
  return keluar;
}

export async function bacaSemua(): Promise<Record<string, unknown>> {
  await pastikanBenih();
  const p = await db();
  const r = await p.query<Baris>(`SELECT koleksi, id, nilai FROM stor_item ORDER BY dikemas`);
  return bina(r.rows);
}

/** Versi ringkas seluruh stor (tanpa membaca jsonb): berubah apabila mana-mana baris ditambah, diubah atau dipadam.
 *  Cincang setiap (koleksi, id, dikemas) dijumlahkan, jadi tidak bergantung pada susunan commit transaksi.
 *  ppd_aktif dikecualikan kerana dikemas kini setiap kali pengguna aktif dan tidak dihantar ke pelayar. */
export async function versiStor(): Promise<string> {
  await pastikanBenih();
  const p = await db();
  const r = await p.query<{ n: number; h: string | null }>(
    `SELECT count(*)::int AS n, sum(hashtextextended(koleksi || chr(1) || id || chr(1) || dikemas::text, 0)::numeric)::text AS h
       FROM stor_item WHERE koleksi <> 'ppd_aktif'`,
  );
  return `${r.rows[0]?.n ?? 0}.${r.rows[0]?.h ?? 0}`;
}

export async function bacaKoleksi<T = unknown>(kunci: string): Promise<T | undefined> {
  await pastikanBenih();
  const p = await db();
  const r = await p.query<Baris>(`SELECT koleksi, id, nilai FROM stor_item WHERE koleksi = $1 OR (koleksi = $2 AND id = $1) ORDER BY dikemas`, [kunci, TERTIB]);
  return bina(r.rows)[kunci] as T | undefined;
}

// Maklumat yang boleh dilihat sebelum log masuk: senarai sekolah (untuk pendaftaran); akaun demo dalam mod demo sahaja
export async function bacaAwam() {
  const semua = await bacaSemua();
  return {
    ppd_organisasi: semua.ppd_organisasi ?? [],
    ...(modDemo() ? { ppd_users: semua.ppd_users ?? [] } : {}),
  };
}

export async function senaraiPengguna(): Promise<PenggunaStor[]> {
  return ((await bacaKoleksi<PenggunaStor[]>("ppd_users")) || []).map((u) => ({ ...u, roles: u.roles || [] }));
}
// Satu baris sahaja (dipanggil pada setiap permintaan API melalui penggunaSemasa): jangan baca semua pengguna.
// Hasil sama dengan senaraiPengguna(): roles lalai [] dan nama dibersihkan.
const pengguna1 = (u: PenggunaStor | undefined) => (u ? { ...u, roles: u.roles || [], nama: bersihNama(u.nama) } : null);
/** Senarai organisasi dalam bentuk OrgSkop (untuk semakan skop admin). */
export async function senaraiOrgSkop(q?: Pertanyaan): Promise<OrgSkop[]> {
  const p = q || (await db());
  const r = await p.query<{ id: string; nilai: { kod?: string; nama?: string; jenis?: string } }>(`SELECT id, nilai FROM stor_item WHERE koleksi = 'ppd_organisasi'`);
  return r.rows.map((x) => ({ kod: String(x.nilai?.kod || x.id), nama: String(x.nilai?.nama || ""), jenis: x.nilai?.jenis }));
}
export async function cariPengguna(id: string) {
  await pastikanBenih();
  const p = await db();
  const r = await p.query<{ nilai: PenggunaStor }>(`SELECT nilai FROM stor_item WHERE koleksi = 'ppd_users' AND id = $1`, [id]);
  return pengguna1(r.rows[0]?.nilai);
}
export async function cariPenggunaEmel(emel: string) {
  const e = emel.trim().toLowerCase();
  if (!e) return null;
  await pastikanBenih();
  const p = await db();
  const r = await p.query<{ nilai: PenggunaStor }>(
    `SELECT nilai FROM stor_item WHERE koleksi = 'ppd_users' AND lower(trim(nilai->>'emel')) = $1 ORDER BY dikemas LIMIT 1`, [e]);
  return pengguna1(r.rows[0]?.nilai);
}
export async function tambahPengguna(u: PenggunaStor, oleh: string | null) {
  const p = await db();
  await p.transaksi(async (q) => {
    await upsert(q, "ppd_users", u.id, u, oleh);
    const t = await q.query<{ nilai: string[] }>(`SELECT nilai FROM stor_item WHERE koleksi = $1 AND id = 'ppd_users'`, [TERTIB]);
    await upsert(q, TERTIB, "ppd_users", [...(t.rows[0]?.nilai || []), u.id], oleh);
  });
}
export async function tambahAudit(e: Record<string, unknown> & { t: number; olehId: string | null }) {
  const p = await db();
  await upsert(p, "ppd_audit", `${e.t}:${e.olehId ?? ""}`, e, e.olehId);
}

/* ── Penulisan daripada pelayar ─────────────────────────────────────────── */
const ID_SAH = /^[\w.:-]{1,80}$/;
const AKSARA_HTML = /[<>"`]/;
const teksDalam = (v: unknown, keluar = new Set<string>(), d = 0): Set<string> => {
  if (d > 6) return keluar;
  if (typeof v === "string") keluar.add(v);
  else if (Array.isArray(v)) v.forEach((y) => teksDalam(y, keluar, d + 1));
  else if (v && typeof v === "object") Object.values(v).forEach((y) => teksDalam(y, keluar, d + 1));
  return keluar;
};
/** Kelas SPM: ID kelas/murid berformat selamat dan tiada aksara penanda HTML dalam teks BAHARU.
 *  Teks yang sudah wujud dalam kelas itu dikekalkan supaya data lama masih boleh disunting. */
function semakTeksKelas(id: string, v: unknown, lama?: unknown): string | null {
  const sedia = lama ? teksDalam(lama) : new Set<string>();
  if (!ID_SAH.test(String(id)) && !lama) return "ID kelas tidak sah.";
  let salah = false;
  const jalan = (x: unknown, d: number) => {
    if (salah || d > 6) return;
    if (typeof x === "string") { if (AKSARA_HTML.test(x) && !sedia.has(x)) salah = true; }
    else if (Array.isArray(x)) x.forEach((y) => jalan(y, d + 1));
    else if (x && typeof x === "object") Object.values(x).forEach((y) => jalan(y, d + 1));
  };
  jalan(v, 0);
  if (salah) return "Teks kelas atau nama murid tidak boleh mengandungi aksara < > \" atau `.";
  for (const p of ((v as { pelajar?: { id?: unknown }[] })?.pelajar || [])) {
    const pid = String(p?.id ?? "");
    if (!ID_SAH.test(pid) && !sedia.has(pid)) return "ID murid tidak sah.";
  }
  return null;
}

// Tindakan audit yang boleh dihantar oleh pelayar (selainnya ditulis oleh pelayan sahaja).
const AUDIT_PELAYAR: Record<string, (aktor: PenggunaStor, e: Record<string, unknown>) => boolean> = {
  "daftar-sendiri": (aktor, e) => e.sasaranId === aktor.id,
  "sekolah-tambah": (aktor) => aktor.roles.includes("superadmin"),
  "sekolah-ubah": (aktor) => aktor.roles.includes("superadmin"),
  "sekolah-padam": (aktor) => aktor.roles.includes("superadmin"),
};
export interface Op {
  k: string;
  set?: Record<string, unknown>;
  del?: string[];
  tertib?: string[];
}
export interface Ditolak { k: string; id?: string; sebab: string }

const sama = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
const tanpa = (u: PenggunaStor | undefined) => (u ? { ...u, roles: undefined, org: undefined } : undefined);

// Bentuk rekod pengguna daripada pelayar (elak ralat 500 dan medan berbahaya sebelum semakan kebenaran)
function bentukPenggunaSalah(id: string, v: unknown, lama?: PenggunaStor): string | null {
  const u = v as Partial<PenggunaStor> | null;
  if (!u || typeof u !== "object" || Array.isArray(u)) return "Data pengguna tidak sah.";
  if ((!lama && !/^[\w.:-]{1,80}$/.test(id)) || u.id !== id) return "ID pengguna tidak sah.";
  if (typeof u.nama !== "string" || typeof u.emel !== "string" || u.emel.length > 200 || u.nama.length > 200) return "Nama atau emel pengguna tidak sah.";
  if ((/[<>"`]/.test(u.nama) && u.nama !== lama?.nama) || (u.emel !== lama?.emel && !/^[^\s@<>"']+@[^\s@<>"']+$/.test(u.emel.trim()))) return "Nama atau emel pengguna tidak sah.";
  if (u.roles !== undefined && (!Array.isArray(u.roles) || u.roles.length > 30 || u.roles.some((r) => typeof r !== "string"))) return "Peranan pengguna tidak sah.";
  if (u.kodSekolah !== undefined && typeof u.kodSekolah !== "string") return "Kod sekolah tidak sah.";
  return null;
}

// Siapa boleh mengubah akaun & peranan: Superadmin semua; Admin X hanya Pentadbir Sekolah X bagi orang lain.
function semakPengguna(aktor: PenggunaStor, lama: PenggunaStor | undefined, baru: PenggunaStor | undefined, org: OrgSkop[]): string | null {
  if (baru) {
    const tinggi = (baru.roles || []).filter(perananTinggi);
    const tinggiLama = new Set((lama?.roles || []).filter(perananTinggi));
    // Peranan Admin/Superadmin BAHARU hanya untuk emel @moe.gov.my (yang sedia ada tidak ditarik secara senyap)
    if (tinggi.some((r) => !tinggiLama.has(r)) && domain(baru.emel) !== DOMAIN_ADMIN) {
      return `Peranan Admin dan Superadmin hanya untuk emel @${DOMAIN_ADMIN}.`;
    }
  }
  if (aktor.roles.includes("superadmin")) return null;
  // Admin aplikasi (SK@S, e-Fasiliti, SPM): akaun pengguna sekolah dalam skop aplikasinya (lihat skop-stor.ts)
  const emelRasmi = (e: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(e || "").trim()) && DOMAIN_RASMI.includes(domain(e));
  if (!lama && baru) {
    if (baru.keluar || baru.belumSah || !kodDalamSkopAdmin(aktor, org)(baru.kodSekolah)) return "Anda hanya boleh mendaftar pengguna di sekolah dalam skop aplikasi anda.";
    if (bersihNama(baru.nama).length < 3) return "Masukkan nama penuh pengguna.";
    if (!emelRasmi(baru.emel)) return `Hanya emel rasmi KPM (${DOMAIN_RASMI.map((d) => "@" + d).join(" atau ")}) boleh didaftarkan.`;
  } else if (lama && !baru) {
    return bolehUrusAkaun(aktor, lama, org) ? null : "Hanya Superadmin boleh memadam pengguna ini.";
  } else if (!lama || !baru) {
    return "Hanya Superadmin boleh mendaftar atau memadam pengguna.";
  } else if (!sama(tanpa(lama), tanpa(baru))) {
    // Pengguna boleh membetulkan NAMA sendiri sahaja (emel, sekolah dan peranan kekal)
    const tanpaNama = (u: PenggunaStor) => ({ ...tanpa(u), nama: undefined });
    const namaSahaja = lama.id === aktor.id && sama(tanpaNama(lama), tanpaNama(baru))
      && sama([...(lama.roles || [])].sort(), [...(baru.roles || [])].sort()) && bersihNama(baru.nama).length >= 3;
    // Admin aplikasi: NAMA pengguna sekolah dalam skopnya sahaja. Emel ialah identiti log masuk; menukarnya boleh
    // mengambil alih akaun (dan peranan dalam aplikasi lain), jadi hanya Superadmin boleh menukar emel.
    const adminUbah = bolehUrusAkaun(aktor, lama, org) && sama(tanpaNama(lama), tanpaNama(baru))
      && sama([...(lama.roles || [])].sort(), [...(baru.roles || [])].sort()) && bersihNama(baru.nama).length >= 3;
    if (!namaSahaja && !adminUbah) {
      if (String(lama.emel || "").toLowerCase() !== String(baru.emel || "").toLowerCase()) return "Hanya Superadmin boleh menukar emel pengguna.";
      return "Hanya Superadmin boleh mengubah maklumat pengguna ini.";
    }
  }
  const appAdmin = new Set(aktor.roles.filter((r) => r.startsWith("admin_")).map((r) => r.slice(6)));
  const a = new Set(lama?.roles || []), b = new Set(baru?.roles || []);
  const beza = [...a].filter((r) => !b.has(r)).concat([...b].filter((r) => !a.has(r)));
  if (!beza.length) return null;
  if (lama?.id === aktor.id) return "Anda tidak boleh mengubah peranan sendiri.";
  for (const r of beza) {
    if (!r.startsWith("sekolah_") || !appAdmin.has(r.slice(8))) return "Anda tiada kebenaran untuk menetapkan peranan ini.";
  }
  return null;
}

type LatihanStor = { pemilik?: string; aliran?: Aliran; kuota?: unknown; pesertaDilepas?: unknown; log?: unknown[]; semakanAi?: { cap?: string }; laporan?: { hadir?: number; aktiviti?: string; refleksi?: string; opr?: { ringkasan?: string }; gambar?: unknown[] } };
async function semakLatihan(q: Pertanyaan, aktor: PenggunaStor, set: [string, unknown][], del: string[]): Promise<string | null> {
  if (aktor.belumSah) return "Akaun anda belum disahkan.";
  if (aktor.apps?.length && !aktor.apps.includes("ppk")) return "Akaun ini tiada akses Analisis PPK.";
  const admin = aktor.roles.includes("superadmin") || aktor.roles.includes("admin_ppk");
  if (!admin) {
    // Pegawai PPD sahaja (pejabat, bukan sekolah)
    const o = await q.query<{ nilai: { jenis?: string } }>(`SELECT nilai FROM stor_item WHERE koleksi = 'ppd_organisasi' AND id = $1`, [aktor.kodSekolah]);
    if (o.rows[0]?.nilai?.jenis !== "Pejabat" && !aktor.roles.some(perananTinggi)) return "Latihan hanya boleh dirancang oleh pegawai PPD.";
  }
  const ids = [...set.map(([id]) => id), ...del];
  if (!ids.length) return null;
  const r = await q.query<{ id: string; nilai: LatihanStor }>(`SELECT id, nilai FROM stor_item WHERE koleksi = 'ppd_ppk_latihan' AND id = ANY($1::text[])`, [ids]);
  const lama = new Map(r.rows.map((x) => [x.id, x.nilai]));
  for (const [id, v] of set) {
    const baru = (v || {}) as LatihanStor;
    const l = lama.get(id);
    if (!baru.aliran || !bolehPeralihan(l?.aliran, baru.aliran, admin)) return "Status latihan ini hanya boleh diubah oleh Admin Analisis PPK.";
    if (admin) continue;
    if ((l && l.pemilik !== aktor.id) || baru.pemilik !== aktor.id) return "Anda hanya boleh mengubah latihan yang anda rancang sendiri.";
    // Sejarah status hanya boleh ditambah, tidak diubah
    // (JSONB menyusun semula kunci objek, jadi banding setiap entri dalam bentuk kanonik)
    const logLama = (l?.log || []).map(kanon), logBaru = (baru.log || []).map(kanon);
    if (logBaru.length < logLama.length || logLama.some((x, i) => x !== logBaru[i])) return "Sejarah status latihan tidak boleh diubah.";
    // Kuota sekolah dan status senarai peserta hanya diurus oleh Admin
    if (kanon(baru.kuota ?? null) !== kanon(l?.kuota ?? null) || kanon(baru.pesertaDilepas ?? null) !== kanon(l?.pesertaDilepas ?? null)) return "Kuota dan senarai peserta hanya diurus oleh Admin Analisis PPK.";
    // Selesai hanya selepas laporan pelaksanaan lengkap
    if (baru.aliran === "selesai" && l?.aliran !== "selesai") {
      const r = baru.laporan;
      if (!r || !(Number(r.hadir) > 0) || !r.aktiviti?.trim() || !r.refleksi?.trim() || !r.opr?.ringkasan?.trim()) return "Lengkapkan laporan pelaksanaan dan jana laporan OPR sebelum menandakan latihan selesai.";
      if (!Array.isArray(r.gambar) || !r.gambar.length) return "Muat naik sekurang-kurangnya satu gambar aktiviti untuk laporan OPR sebelum menandakan latihan selesai.";
    }
    // Semakan AI wajib dan mesti sepadan dengan kandungan yang dihantar
    if (baru.aliran === "dihantar" && l?.aliran !== "dihantar") {
      const sa = baru.semakanAi;
      if (!sa || typeof sa !== "object" || sa.cap !== capLatihan(baru as Parameters<typeof capLatihan>[0])) return "Jalankan Semakan AI pada versi terkini latihan ini sebelum dihantar.";
    }
  }
  for (const id of del) {
    const l = lama.get(id);
    if (!l) continue;
    if (!admin && (l.pemilik !== aktor.id || !bolehPadam({ aliran: l.aliran || "draf" }, false))) return "Latihan yang telah diluluskan hanya boleh dipadam oleh Admin Analisis PPK.";
  }
  return null;
}

const TEMPAT_SAH = new Set(["ppd-dalat", "skas-preview", "spm-analytics", "e-fasiliti", "spm", "ppk", "laporan", "e-fasiliti-app", "pbppp"]);
export async function tulis(aktor: PenggunaStor, ops: Op[], tempatAsal = ""): Promise<Ditolak[]> {
  const tempat = TEMPAT_SAH.has(tempatAsal) ? tempatAsal : "ppd-dalat";
  await pastikanBenih();
  const p = await db();
  const ditolak: Ditolak[] = [];
  const adminApa = aktor.roles.some(perananTinggi);
  const superadmin = aktor.roles.includes("superadmin");
  // Kelas diproses dahulu supaya markah bagi murid baharu dalam kumpulan yang sama dapat disemak
  const tertibOp = (o: Op) => SUSUNAN_OP[o.k] ?? 1;
  ops = [...ops].sort((a, b) => tertibOp(a) - tertibOp(b));

  await p.transaksi(async (q) => {
    const orgSkop = (await q.query<{ nilai: OrgSkop }>(`SELECT nilai FROM stor_item WHERE koleksi = 'ppd_organisasi'`)).rows.map((r) => r.nilai);
    const sk = skopAktor(aktor, orgSkop);
    for (const op of ops) {
      const tk = takrif(op.k);
      if (!tk) { ditolak.push({ k: op.k, sebab: "Kunci tidak dikenali." }); continue; }
      const { koleksi, idTetap } = tk;
      let set = Object.entries(op.set || {});
      let del = op.del || [];
      if (idTetap !== undefined) {
        set = set.filter(([id]) => id === "_").map(([, v]) => [idTetap, v]);
        del = del.includes("_") ? [idTetap] : [];
      }

      if (koleksi === "ppd_organisasi" && !superadmin) { ditolak.push({ k: op.k, sebab: "Hanya Superadmin boleh mengurus senarai sekolah." }); continue; }
      if (koleksi === "ppd_pengumuman" && !adminApa) { ditolak.push({ k: op.k, sebab: "Hanya Admin PPD boleh mengurus pengumuman." }); continue; }
      // Pautan pengumuman: http(s) atau laluan portal sahaja (javascript:, data: dsb. ditolak)
      if (koleksi === "ppd_pengumuman" && set.some(([, v]) => { const u = (v as { url?: unknown })?.url; return u != null && u !== "" && !/^(https?:\/\/|\/(?!\/))/i.test(String(u).trim()); })) {
        ditolak.push({ k: op.k, sebab: "Pautan pengumuman mesti bermula dengan https:// atau /." }); continue;
      }
      // Tetapan JPN (peraturan, versi, sektor pegawai): Superadmin sahaja
      if ((koleksi === "ppd_ppk_peraturan" || koleksi === "ppd_ppk_versi" || koleksi === "ppd_ppk_skop" || koleksi === "ppd_ppk_layak") && !superadmin) { ditolak.push({ k: op.k, sebab: "Hanya Superadmin boleh mengubah Tetapan JPN." }); continue; }
      // Latihan Saya: setiap pegawai PPD menulis latihan sendiri; hanya Admin Analisis PPK boleh meluluskan/memulangkan
      if (koleksi === "ppd_ppk_latihan") {
        const sebab = await semakLatihan(q, aktor, set, del);
        if (sebab) { ditolak.push({ k: op.k, sebab }); continue; }
      }
      if (koleksi.startsWith("ppd_ppk_") && koleksi !== "ppd_ppk_latihan" && !superadmin && !aktor.roles.includes("admin_ppk")) { ditolak.push({ k: op.k, sebab: "Hanya Admin Analisis PPK boleh mengubah tetapan Analisis PPK." }); continue; }
      // Aduan e-Fasiliti: aliran kerja PJ/PPD untuk Admin e-Fasiliti; sekolah menghantar dan mengesahkan sahaja
      if (koleksi === "ppd_efasiliti_tiket") {
        const ids = [...set.map(([id]) => id), ...del];
        const r = ids.length ? await q.query<{ id: string; nilai: TiketStor }>(`SELECT id, nilai FROM stor_item WHERE koleksi = 'ppd_efasiliti_tiket' AND id = ANY($1::text[])`, [ids]) : { rows: [] };
        const sebab = semakTiket(aktor, new Map(r.rows.map((x) => [x.id, x.nilai])), set, del);
        if (sebab) { ditolak.push({ k: op.k, sebab }); continue; }
      }
      // Akaun belum disahkan: tidak boleh menambah data sekolah (kelas/markah SPM, aduan fasiliti)
      if (aktor.belumSah && ["skas_kelas", "skas_marks", "ppd_peringatan", "ppd_spm_intervensi", "ppd_efasiliti_tiket", "skas_gps_sejarah:", "skas_gps_sasaran:"].includes(koleksi)) {
        ditolak.push({ k: op.k, sebab: "Akaun anda belum disahkan oleh Pentadbir sekolah. Fungsi ini boleh digunakan selepas disahkan." }); continue;
      }
      // Kelas SPM (nama murid, guru, kelas dan sekolah dipaparkan dalam banyak halaman): tolak aksara penanda HTML
      // dan ID yang tidak sah. Berlaku kepada semua pengguna termasuk Admin SPM.
      if (koleksi === "skas_kelas") {
        const r = set.length ? await q.query<{ id: string; nilai: unknown }>(`SELECT id, nilai FROM stor_item WHERE koleksi = 'skas_kelas' AND id = ANY($1::text[])`, [set.map(([id]) => id)]) : { rows: [] };
        const lamaK = new Map(r.rows.map((x) => [x.id, x.nilai]));
        const salah = set.map(([id, v]) => semakTeksKelas(id, v, lamaK.get(id))).find(Boolean);
        if (salah) { ditolak.push({ k: op.k, sebab: salah }); continue; }
      }
      // Kelas, markah, peringatan, intervensi dan GPS: dalam skop pengguna sahaja
      if (["skas_kelas", "skas_marks", "ppd_peringatan", "ppd_spm_intervensi", "skas_gps_sejarah:", "skas_gps_sasaran:"].includes(koleksi)) {
        const sebab = await semakTulisSpm(q, sk, koleksi, set, del);
        if (sebab) { ditolak.push({ k: op.k, sebab }); continue; }
      }
      // Maklum balas AI SK@S: tambah atas nama sendiri; padam oleh Admin SK@S sahaja
      if (koleksi === "ppd_skas_maklumbalas_ai" && !superadmin && !aktor.roles.includes("admin_skas")) {
        set = set.filter(([, v]) => (v as { olehId?: string })?.olehId === aktor.id);
        // Baris sedia ada milik pengguna lain tidak boleh ditimpa walaupun olehId baharu ialah diri sendiri
        if (set.length) {
          const ada = await q.query<{ id: string; nilai: { olehId?: string } }>(`SELECT id, nilai FROM stor_item WHERE koleksi = 'ppd_skas_maklumbalas_ai' AND id = ANY($1::text[])`, [set.map(([id]) => id)]);
          const pemilik = new Map(ada.rows.map((x) => [x.id, x.nilai?.olehId]));
          set = set.filter(([id]) => !pemilik.has(id) || pemilik.get(id) === aktor.id);
        }
        del = [];
      }
      if (koleksi === "ppd_spm_tetapan" && !superadmin && !aktor.roles.includes("admin_spm")) { ditolak.push({ k: op.k, sebab: "Hanya Admin SPM boleh menetapkan peperiksaan semasa." }); continue; }
      if (koleksi === "ppd_pbppp_tetapan" && !superadmin && !aktor.roles.includes("admin_pbppp")) { ditolak.push({ k: op.k, sebab: "Hanya Admin PBPPP boleh mengubah takwim dan hebahan PBPPP." }); continue; }
      const adminSkas = superadmin || aktor.roles.includes("admin_skas");
      if ((koleksi === "ppd_skas_panduan" || koleksi === "ppd_skas_tetapan") && !adminSkas) { ditolak.push({ k: op.k, sebab: "Hanya Admin SK@S boleh mengurus panduan dan tahun penilaian." }); continue; }
      // Rekod guru: setiap guru hanya menulis rekod sendiri (kunci = id pengguna)
      if (koleksi === "ppd_skas_rekod" && !adminSkas) {
        const lain = [...set.map(([id]) => id), ...del].filter((id) => id !== aktor.id);
        if (lain.length) { ditolak.push({ k: op.k, sebab: "Anda hanya boleh mengubah rekod pencapaian sendiri." }); continue; }
      }
      // Profil guru: diri sendiri, atau Pentadbir SK@S bagi guru di sekolahnya
      if (koleksi === "ppd_profil" && !adminSkas) {
        const ids = [...set.map(([id]) => id), ...del].filter((id) => id !== aktor.id);
        if (ids.length) {
          const r = await q.query<{ id: string; nilai: PenggunaStor }>(`SELECT id, nilai FROM stor_item WHERE koleksi = 'ppd_users' AND id = ANY($1::text[])`, [ids]);
          const sekolahSama = aktor.roles.includes("sekolah_skas") && r.rows.length === ids.length && r.rows.every((x) => x.nilai.kodSekolah === aktor.kodSekolah);
          if (!sekolahSama) { ditolak.push({ k: op.k, sebab: "Anda hanya boleh mengubah profil sendiri." }); continue; }
        }
      }
      // Profil sekolah dan Pencapaian Sekolah: Pentadbir SK@S sekolah hanya menulis sekolah sendiri (kunci = kod sekolah)
      if (koleksi === "ppd_profil_sekolah" && !adminSkas) {
        const lain = [...set.map(([id]) => id), ...del].filter((id) => id !== aktor.kodSekolah);
        if (!aktor.roles.includes("sekolah_skas") || lain.length) { ditolak.push({ k: op.k, sebab: "Hanya Pentadbir SK@S sekolah ini boleh mengubah profil sekolah." }); continue; }
      }
      if (koleksi === "ppd_skas_sekolah" && !adminSkas) {
        const boleh = aktor.roles.includes("sekolah_skas");
        const lain = [...set.map(([id]) => id), ...del].filter((id) => id !== aktor.kodSekolah);
        if (!boleh || lain.length) { ditolak.push({ k: op.k, sebab: "Hanya Pentadbir SK@S sekolah ini boleh mengubah pencapaian sekolah." }); continue; }
      }

      if (koleksi === "ppd_users") {
        const sedia = await q.query<{ id: string; nilai: PenggunaStor }>(`SELECT id, nilai FROM stor_item WHERE koleksi = 'ppd_users'`);
        // Bandingkan dengan nama yang telah dibersihkan, sama seperti yang dihantar kepada pelayar
        const lama = new Map(sedia.rows.map((r) => [r.id, { ...r.nilai, nama: bersihNama(r.nilai.nama) }]));
        let gagal = false;
        // Pentadbir Sekolah SPM hanya untuk sekolah menengah (SMK dan setaraf); SK dan SJK tidak menduduki SPM
        const org = await q.query<{ id: string; nilai: { nama?: string; jenis?: string } }>(`SELECT id, nilai FROM stor_item WHERE koleksi = 'ppd_organisasi'`);
        const orgKod = new Map(org.rows.map((r) => [r.id, r.nilai]));
        const orgSenarai: OrgSkop[] = org.rows.map((r) => ({ kod: String((r.nilai as { kod?: string }).kod || r.id), nama: String(r.nilai.nama || ""), jenis: r.nilai.jenis }));
        const bolehSpm = (kod?: string) => {
          const o = kod ? orgKod.get(kod) : undefined;
          return !o || o.jenis === "Pejabat" || /^(SMK|SMKA|SMA|SM|SMT|SMS|SBP|KOLEJ|MRSM)\b/i.test(String(o.nama || "").trim());
        };
        for (const [id, v] of set) {
          const baru = v as PenggunaStor;
          const salahBentuk = bentukPenggunaSalah(id, v, lama.get(id));
          if (salahBentuk) { ditolak.push({ k: op.k, id, sebab: salahBentuk }); gagal = true; continue; }
          // Nama organisasi (org) sentiasa diterbitkan daripada kodSekolah: tidak boleh ditetapkan bebas oleh pelayar
          // (semakPengguna tidak membandingkan org, jadi tanpa ini sesiapa boleh menukar org pengguna lain)
          const oBaru = orgSenarai.find((o) => o.kod === baru.kodSekolah);
          if (oBaru?.nama) baru.org = oBaru.nama;
          else if (!superadmin) baru.org = lama.get(id)?.org ?? baru.org;
          if ((baru.roles || []).includes("sekolah_spm") && !(lama.get(id)?.roles || []).includes("sekolah_spm") && !bolehSpm(baru.kodSekolah)) {
            ditolak.push({ k: op.k, id, sebab: "Analitik SPM hanya untuk sekolah menengah (SMK)." }); gagal = true; continue;
          }
          // Admin PBPPP: pegawai di pejabat PPD sahaja (aplikasi PBPPP bukan untuk pengguna sekolah)
          if ((baru.roles || []).includes("admin_pbppp") && !(lama.get(id)?.roles || []).includes("admin_pbppp") && orgKod.get(baru.kodSekolah)?.jenis !== "Pejabat") {
            ditolak.push({ k: op.k, id, sebab: "Admin PBPPP hanya untuk pegawai PPD." }); gagal = true; continue;
          }
          const sebab = semakPengguna(aktor, lama.get(id), baru, orgSenarai);
          if (sebab) { ditolak.push({ k: op.k, id, sebab }); gagal = true; }
        }
        for (const id of del) {
          let sebab = id === aktor.id ? "Anda tidak boleh memadam akaun sendiri." : semakPengguna(aktor, lama.get(id), undefined, orgSenarai);
          // Akaun yang mempunyai data tidak dipadam: nyahaktif (Pindah > Keluar daerah) supaya rekod kekal dikaitkan
          if (!sebab && await adaDataPengguna(q, id)) sebab = "Akaun ini mempunyai rekod SK@S, kelas SPM atau aduan. Gunakan Nyahaktif supaya rekod kekal; padam hanya untuk akaun tanpa data.";
          if (sebab) { ditolak.push({ k: op.k, id, sebab }); gagal = true; }
        }
        // Emel mesti unik (pendaftaran baharu atau emel yang diubah)
        if (!gagal) {
          const emelLain = new Map<string, string>();
          for (const [id, u] of lama) if (!del.includes(id) && !set.some(([x]) => x === id)) emelLain.set(String(u.emel || "").trim().toLowerCase(), id);
          for (const [id, v] of set) {
            const e = String((v as PenggunaStor).emel || "").trim().toLowerCase();
            if (e && emelLain.has(e) && emelLain.get(e) !== id) { ditolak.push({ k: op.k, id, sebab: "Emel ini sudah digunakan oleh pengguna lain." }); gagal = true; break; }
            emelLain.set(e, id);
          }
        }
        // Mesti kekal sekurang-kurangnya seorang Superadmin
        if (!gagal && superadmin) {
          const akhir = new Map(lama);
          for (const [id, v] of set) akhir.set(id, v as PenggunaStor);
          for (const id of del) akhir.delete(id);
          const adaSuper = [...akhir.values()].some((u) => (u.roles || []).includes("superadmin"));
          if (!adaSuper && [...lama.values()].some((u) => (u.roles || []).includes("superadmin"))) {
            ditolak.push({ k: op.k, sebab: "Sekurang-kurangnya seorang Superadmin diperlukan." }); gagal = true;
          }
        }
        if (gagal) continue; // seluruh op pengguna ditolak supaya pelayar memuat semula keadaan sebenar
        // Log audit ditulis oleh pelayan (bukan pelayar) supaya setiap perubahan akaun dan peranan pasti direkod
        const audit: Record<string, unknown>[] = [];
        for (const [id, v] of set) {
          const l = lama.get(id), b = v as PenggunaStor;
          if (!l) { audit.push({ tindakan: "daftar", sasaranId: id, sasaranNama: bersihNama(b.nama), kodSekolah: b.kodSekolah }); continue; }
          // Nama atau emel diubah oleh orang lain (Superadmin / Admin aplikasi)
          const namaB = bersihNama(b.nama), emelL = String(l.emel || "").trim().toLowerCase(), emelB = String(b.emel || "").trim().toLowerCase();
          if (id !== aktor.id && (namaB !== l.nama || emelB !== emelL)) {
            audit.push({ tindakan: "ubah-akaun", sasaranId: id, sasaranNama: namaB, ...(namaB !== l.nama ? { namaLama: l.nama } : {}), ...(emelB !== emelL ? { emelLama: l.emel, emelBaru: b.emel } : {}) });
          }
          const a = new Set(l.roles || []), bb = new Set(b.roles || []);
          for (const r of bb) if (!a.has(r)) audit.push({ tindakan: "beri", role: r, sasaranId: id, sasaranNama: l.nama });
          for (const r of a) if (!bb.has(r)) audit.push({ tindakan: "tarik", role: r, sasaranId: id, sasaranNama: l.nama });
        }
        for (const id of del) if (lama.get(id)) audit.push({ tindakan: "padam", sasaranId: id, sasaranNama: lama.get(id)!.nama });
        const t0 = Date.now();
        for (const [i, e] of audit.entries()) {
          const t = t0 + i;
          await upsert(q, "ppd_audit", `${t}:${aktor.id}`, { t, olehId: aktor.id, olehNama: aktor.nama, olehTahap: superadmin ? "superadmin" : "admin", tempat, ...e }, aktor.id);
        }
        set = set.map(([id, v]) => [id, { ...(v as PenggunaStor), nama: bersihNama((v as PenggunaStor).nama) }]);
      }

      if (koleksi === "ppd_audit") {
        // Log audit: kebanyakan entri ditulis oleh pelayan sendiri. Daripada pelayar hanya tindakan dalam senarai
        // AUDIT_PELAYAR diterima, dan pelaku, masa serta medan dibina semula di pelayan (tidak boleh dipalsukan).
        for (const [, v] of set) {
          const e = (v && typeof v === "object" ? v : {}) as Record<string, unknown>;
          const tindakan = String(e.tindakan || "");
          const syarat = AUDIT_PELAYAR[tindakan];
          if (!syarat || !syarat(aktor, e)) continue;
          const kini = Date.now();
          const t = Math.abs(Number(e.t) - kini) < 86400000 ? Math.trunc(Number(e.t)) : kini;
          const teks = (x: unknown, n: number) => (typeof x === "string" ? x.slice(0, n) : undefined);
          const entri = {
            t, olehId: aktor.id, olehNama: aktor.nama, olehTahap: superadmin ? "superadmin" : aktor.roles.some(perananTinggi) ? "admin" : "pengguna",
            tempat: (teks(e.tempat, 30) || "").replace(/[^a-z0-9-]/gi, ""), tindakan,
            sasaranId: teks(e.sasaranId, 80), sasaranNama: teks(e.sasaranNama, 200), kodSekolah: teks(e.kodSekolah, 20),
          };
          await q.query(`INSERT INTO stor_item (koleksi, id, nilai, oleh) VALUES ($1, $2, $3::jsonb, $4) ON CONFLICT DO NOTHING`, [koleksi, `${t}:${aktor.id}`, JSON.stringify(entri), aktor.id]);
        }
        continue;
      }

      for (const [id, v] of set) await upsert(q, koleksi, String(id), v, aktor.id);
      if (del.length) await q.query(`DELETE FROM stor_item WHERE koleksi = $1 AND id = ANY($2::text[])`, [koleksi, del]);
      if (del.length && koleksi === "ppd_ppk_latihan") {
        // senarai peserta dan gambar laporan ikut dipadam
        await q.query(`DELETE FROM stor_item WHERE koleksi = 'ppk_peserta' AND id = ANY($1::text[])`, [del]);
        await q.query(`DELETE FROM stor_item WHERE koleksi = 'ppk_gambar' AND split_part(id, '/', 1) = ANY($1::text[])`, [del]);
      }
      if (Array.isArray(op.tertib) && op.tertib.length && tk.t.jenis === "senarai") {
        // Pelayar mungkin hanya melihat sebahagian senarai (skop pengguna): gabung, jangan ganti.
        // Hanya ID yang benar-benar wujud dalam koleksi ini diterima (tiada ID rekaan / senarai tanpa had).
        const diminta = [...new Set(op.tertib.slice(0, 20_000).map(String))];
        const wujud = await q.query<{ id: string }>(`SELECT id FROM stor_item WHERE koleksi = $1 AND id = ANY($2::text[])`, [koleksi, diminta]);
        const sah = new Set(wujud.rows.map((x) => x.id));
        const klien = diminta.filter((id) => sah.has(id));
        const tr = await q.query<{ nilai: string[] }>(`SELECT nilai FROM stor_item WHERE koleksi = $1 AND id = $2`, [TERTIB, koleksi]);
        const dimintaSet = new Set(diminta);
        const lamaT = (tr.rows[0]?.nilai || []).filter((id) => sah.has(id) || !dimintaSet.has(id));
        if (klien.length) await upsert(q, TERTIB, koleksi, gabungTertib(lamaT, klien), aktor.id);
      }
    }
  });
  return ditolak;
}

/* ── Senarai peserta latihan (PDPA: nama + sekolah sahaja, akses terhad) ───────────────
   Disimpan dalam koleksi "ppk_peserta" yang TIDAK tersenarai dalam KOLEKSI, jadi tidak pernah
   dipulangkan oleh GET /api/stor. Hanya laluan /api/ppk/peserta membacanya dengan semakan akses. */
const K_PESERTA = "ppk_peserta";
export const HARI_SIMPAN_PESERTA = 30; // selepas latihan Selesai
export interface PesertaLatihan { nama: string; sekolah: string }
export interface SenaraiPesertaStor { senarai: PesertaLatihan[]; oleh: string; namaOleh: string; t: number }
type LatihanAkses = { pemilik?: string; aliran?: Aliran; log?: { t: number; aliran?: string }[] };

export async function bacaLatihanStor(id: string) {
  const p = await db();
  const r = await p.query<{ nilai: LatihanAkses }>(`SELECT nilai FROM stor_item WHERE koleksi = 'ppd_ppk_latihan' AND id = $1`, [id]);
  return r.rows[0]?.nilai;
}
// Tarikh tamat akses senarai: 30 hari selepas Selesai (null = masih aktif tanpa had)
export function tamatAksesPeserta(l: LatihanAkses): number | null {
  if (l.aliran !== "selesai") return null;
  const t = [...(l.log || [])].reverse().find((x) => x.aliran === "selesai")?.t ?? Date.now();
  return t + HARI_SIMPAN_PESERTA * 86_400_000;
}
export async function simpanPeserta(id: string, v: SenaraiPesertaStor) {
  const p = await db();
  await upsert(p, K_PESERTA, id, v, v.oleh);
}
export async function bacaPeserta(id: string): Promise<SenaraiPesertaStor | undefined> {
  const p = await db();
  const r = await p.query<{ nilai: SenaraiPesertaStor }>(`SELECT nilai FROM stor_item WHERE koleksi = $1 AND id = $2`, [K_PESERTA, id]);
  return r.rows[0]?.nilai;
}
export async function padamPeserta(id: string) {
  const p = await db();
  await p.query(`DELETE FROM stor_item WHERE koleksi = $1 AND id = $2`, [K_PESERTA, id]);
}

/* ── Gambar laporan latihan ──────────────────────────────────────────────
   Disimpan dalam koleksi "ppk_gambar" (TIDAK dalam KOLEKSI, jadi tidak dimuat turun bersama data kongsi).
   id baris = `${idLatihan}/${idGambar}`; nilai = { data (base64), jenis, saiz, oleh, t }. */
const K_GAMBAR = "ppk_gambar";
export const HAD_GAMBAR = 6;
export interface GambarStor { data: string; jenis: string; saiz: number; oleh: string; t: number }
export async function simpanGambar(latihan: string, id: string, v: GambarStor) {
  const p = await db();
  await upsert(p, K_GAMBAR, `${latihan}/${id}`, v, v.oleh);
}
export async function bacaGambar(latihan: string, id: string): Promise<GambarStor | undefined> {
  const p = await db();
  const r = await p.query<{ nilai: GambarStor }>(`SELECT nilai FROM stor_item WHERE koleksi = $1 AND id = $2`, [K_GAMBAR, `${latihan}/${id}`]);
  return r.rows[0]?.nilai;
}
export async function kiraGambar(latihan: string) {
  const p = await db();
  const r = await p.query<{ n: string | number }>(`SELECT count(*) AS n FROM stor_item WHERE koleksi = $1 AND id LIKE $2`, [K_GAMBAR, `${latihan}/%`]);
  return Number(r.rows[0]?.n || 0);
}
export async function padamGambar(latihan: string, id?: string) {
  const p = await db();
  if (id) await p.query(`DELETE FROM stor_item WHERE koleksi = $1 AND id = $2`, [K_GAMBAR, `${latihan}/${id}`]);
  else await p.query(`DELETE FROM stor_item WHERE koleksi = $1 AND id LIKE $2`, [K_GAMBAR, `${latihan}/%`]);
}

/* ── Agihan PPS SK@S (nama dan jawatan guru sekolah) ─────────────────────
   Koleksi "skas_pps" TIDAK tersenarai dalam KOLEKSI, jadi tidak dimuat turun bersama data kongsi.
   Hanya /api/skas/pps membacanya: Pentadbir SK@S sekolah itu (baca/tulis), atau Admin SK@S/Superadmin (baca sahaja). id = kod sekolah. */
// PBPPP: penetapan PP1/PP2 ikut id PYD (pegawai PPD), dan rekod pemimpin sekolah (Pengetua/Guru Besar, Penolong Kanan)
// yang PP-nya dilantik dalam kalangan pegawai PPD. Tidak disegerakkan ke semua pelayar (hanya melalui /api/pbppp).
// Setiap PP ialah id pengguna portal (pegawai PPD) ATAU nama yang ditaip (pegawai di luar PPD, contohnya JPN).
const K_PBPPP_PP = "pbppp_pp";
const K_PBPPP_PEMIMPIN = "pbppp_pemimpin";
const K_PBPPP_PEGAWAI = "pbppp_pegawai";
export interface PenetapanPp {
  pp1?: string; pp2?: string; pp1Nama?: string; pp2Nama?: string;
  /** Jawatan dan gred PP yang ditaip (luar PPD); PP pegawai PPD guna rekod pbppp_pegawai. */
  pp1Jawatan?: string; pp1Gred?: string; pp2Jawatan?: string; pp2Gred?: string;
  oleh: string; t: number;
}
/** Jawatan dan gred pegawai PPD (untuk penentuan PP), diisi oleh Admin PBPPP. */
export interface InfoPegawaiPbppp { jawatan?: string; gred?: string; oleh: string; t: number }
export interface PemimpinSekolah extends PenetapanPp { id: string; kodSekolah: string; jawatan: string; nama: string; gred?: string; pydId?: string /* pengguna portal jika diambil daripada sistem */ }
async function semuaDalam<T>(koleksi: string): Promise<Record<string, T>> {
  const p = await db();
  const r = await p.query<{ id: string; nilai: T }>(`SELECT id, nilai FROM stor_item WHERE koleksi = $1`, [koleksi]);
  return Object.fromEntries(r.rows.map((x) => [x.id, x.nilai]));
}
async function simpanDalam(koleksi: string, id: string, v: { oleh: string } | null) {
  const p = await db();
  if (v) await upsert(p, koleksi, id, v, v.oleh);
  else await p.query(`DELETE FROM stor_item WHERE koleksi = $1 AND id = $2`, [koleksi, id]);
}
export const semuaPenetapanPp = () => semuaDalam<PenetapanPp>(K_PBPPP_PP);

/* ── Analisis PPK: kunci pemulihan PIN (pelayan sahaja; TIDAK disegerak ke pelayar) ──
 * Kunci rawak 256-bit yang dijana di pelayar pegawai dan membungkus kunci data peti bersulitnya.
 * Data guru individu kekal dalam pelayar pegawai sahaja, jadi kunci ini sahaja tidak membuka apa-apa.
 * Dikeluarkan hanya kepada pemiliknya selepas log masuk semula Google (lihat /api/ppk/pulih).
 * id baris: "<uid>:<kid>"; beberapa kunci terkini disimpan supaya peralihan kunci tidak memutuskan pemulihan. */
const K_PPK_PULIH = "ppk_pulih";
export interface KunciPulihPpk { uid: string; kid: string; kunci: string; oleh: string; t: number }
export async function bacaKunciPulihPpk(uid: string, kid: string): Promise<KunciPulihPpk | undefined> {
  const p = await db();
  const r = await p.query<{ nilai: KunciPulihPpk }>(`SELECT nilai FROM stor_item WHERE koleksi = $1 AND id = $2`, [K_PPK_PULIH, `${uid}:${kid}`]);
  return r.rows[0]?.nilai;
}
/** Permohonan pemulihan PIN (satu bagi setiap pengguna). Kunci dikeluarkan sekali sahaja selepas diluluskan, dalam tempoh terhad. */
export interface MohonPulihPpk {
  uid: string; kid: string; status: "menunggu" | "lulus" | "tolak" | "selesai";
  t: number; oleh: string; olehKeputusan?: string; namaKeputusan?: string; tKeputusan?: number; tamat?: number; sebab?: string;
}
export const semuaMohonPulihPpk = () => semuaDalam<MohonPulihPpk>("ppk_pulih_mohon");
export async function bacaMohonPulihPpk(uid: string): Promise<MohonPulihPpk | undefined> {
  return (await semuaDalam<MohonPulihPpk>("ppk_pulih_mohon"))[uid];
}
export const simpanMohonPulihPpk = (uid: string, v: MohonPulihPpk | null) => simpanDalam("ppk_pulih_mohon", uid, v);
export async function simpanKunciPulihPpk(v: KunciPulihPpk, simpan = 3) {
  const p = await db();
  await upsert(p, K_PPK_PULIH, `${v.uid}:${v.kid}`, v, v.oleh);
  // Simpan beberapa kunci terkini sahaja bagi pengguna ini
  await p.query(
    `DELETE FROM stor_item WHERE koleksi = $1 AND id LIKE $2 ESCAPE '\\' AND id NOT IN (
       SELECT id FROM stor_item WHERE koleksi = $1 AND id LIKE $2 ESCAPE '\\' ORDER BY dikemas DESC LIMIT $3)`,
    [K_PPK_PULIH, `${v.uid.replace(/[\\%_]/g, (m) => "\\" + m)}:%`, simpan],
  );
}

/* ── Pembantu Portal: maklum balas pengguna dan nota pembaikan (pelayan sahaja; tidak disegerak ke pelayar) ── */
export interface MaklumBalasPembantu {
  nilai: 1 | -1; sebab?: string; komen?: string; soalan: string; jawapan: string; halaman: string; tahap: string; oleh: string; t: number;
}
export interface NotaPembantu {
  teks: string; aktif: boolean; sumber: "ai" | "manual"; asas?: string; oleh: string; namaOleh: string; t: number;
}
export const semuaMaklumBalas = () => semuaDalam<MaklumBalasPembantu>("pembantu_mb");
export const simpanMaklumBalas = (id: string, v: MaklumBalasPembantu | null) => simpanDalam("pembantu_mb", id, v);
export const semuaNotaPembantu = () => semuaDalam<NotaPembantu>("pembantu_nota");
export const simpanNotaPembantu = (id: string, v: NotaPembantu | null) => simpanDalam("pembantu_nota", id, v);
export async function bacaPenetapanPp(id: string): Promise<PenetapanPp | undefined> {
  const p = await db();
  const r = await p.query<{ nilai: PenetapanPp }>(`SELECT nilai FROM stor_item WHERE koleksi = $1 AND id = $2`, [K_PBPPP_PP, id]);
  return r.rows[0]?.nilai;
}
export const simpanPenetapanPp = (id: string, v: PenetapanPp | null) => simpanDalam(K_PBPPP_PP, id, v);
export const semuaPemimpinSekolah = () => semuaDalam<PemimpinSekolah>(K_PBPPP_PEMIMPIN);
export const simpanPemimpinSekolah = (id: string, v: PemimpinSekolah | null) => simpanDalam(K_PBPPP_PEMIMPIN, id, v);
export const semuaInfoPegawai = () => semuaDalam<InfoPegawaiPbppp>(K_PBPPP_PEGAWAI);
export const simpanInfoPegawai = (id: string, v: InfoPegawaiPbppp | null) => simpanDalam(K_PBPPP_PEGAWAI, id, v);
export async function simpanTetapanPbppp(v: unknown, oleh: string) {
  const p = await db();
  await upsert(p, "ppd_pbppp_tetapan", "_", v, oleh);
}

const K_PPS = "skas_pps";
export async function simpanPps(kod: string, v: unknown, oleh: string) {
  const p = await db();
  await upsert(p, K_PPS, kod, v, oleh);
}
export async function bacaPps<T>(kod: string): Promise<T | undefined> {
  const p = await db();
  const r = await p.query<{ nilai: T }>(`SELECT nilai FROM stor_item WHERE koleksi = $1 AND id = $2`, [K_PPS, kod]);
  return r.rows[0]?.nilai;
}
export async function semuaPps<T>(): Promise<Record<string, T>> {
  const p = await db();
  const r = await p.query<{ id: string; nilai: T }>(`SELECT id, nilai FROM stor_item WHERE koleksi = $1`, [K_PPS]);
  return Object.fromEntries(r.rows.map((x) => [x.id, x.nilai]));
}
export async function padamPps(kod: string) {
  const p = await db();
  await p.query(`DELETE FROM stor_item WHERE koleksi = $1 AND id = $2`, [K_PPS, kod]);
}

/* ── Pengumuman automatik di dashboard portal (ppd_pengumuman) ──
   Tindakan Admin dalam aplikasi (hebahan, takwim, pelantikan PP) diumumkan di kad Pengumuman supaya semua
   pengguna nampak. Satu rekod bagi setiap sumber (id tetap): kemas kini menggantikan rekod lama dan naik ke atas. */
export interface PengumumanStor {
  id: string; hari: string; bulan: string; tag: string; teks: string; tarikhAkhir: string;
  mula?: string; app?: string; url?: string; dari?: string; auto?: boolean; t?: number;
}
const BULAN_MS = ["Jan", "Feb", "Mac", "Apr", "Mei", "Jun", "Jul", "Ogo", "Sep", "Okt", "Nov", "Dis"];
const tarikhMy = (d = new Date()) => new Date(d.getTime() + 8 * 3600_000); // waktu Malaysia (UTC+8)
export const hariIniMy = () => tarikhMy().toISOString().slice(0, 10);
export function tambahHariMy(n: number) { return tarikhMy(new Date(Date.now() + n * 86400_000)).toISOString().slice(0, 10); }

export async function umumkan(v: Omit<PengumumanStor, "hari" | "bulan" | "auto" | "t"> & { tarikh?: string }, oleh: string) {
  const d = v.tarikh ? new Date(`${v.tarikh}T00:00:00Z`) : tarikhMy();
  const { tarikh: _t, ...isi } = v;
  void _t;
  const item: PengumumanStor = { ...isi, hari: String(d.getUTCDate()), bulan: BULAN_MS[d.getUTCMonth()], auto: true, t: Date.now() };
  const p = await db();
  await p.transaksi(async (q) => {
    await upsert(q, "ppd_pengumuman", item.id, item, oleh);
    const t = await q.query<{ nilai: string[] }>(`SELECT nilai FROM stor_item WHERE koleksi = $1 AND id = 'ppd_pengumuman'`, [TERTIB]);
    await upsert(q, TERTIB, "ppd_pengumuman", [item.id, ...(t.rows[0]?.nilai || []).filter((x) => x !== item.id)], oleh);
  });
}
export async function tarikPengumuman(id: string) {
  const p = await db();
  await p.transaksi(async (q) => {
    await q.query(`DELETE FROM stor_item WHERE koleksi = 'ppd_pengumuman' AND id = $1`, [id]);
    const t = await q.query<{ nilai: string[] }>(`SELECT nilai FROM stor_item WHERE koleksi = $1 AND id = 'ppd_pengumuman'`, [TERTIB]);
    if (t.rows[0]) await upsert(q, TERTIB, "ppd_pengumuman", t.rows[0].nilai.filter((x) => x !== id), null);
  });
}


/* ── Pertukaran sekolah / pejabat ─────────────────────────────────────────
   Dilaksanakan di pelayan dalam satu transaksi supaya semua kesan berlaku serentak:
   1. Sekolah pengguna ditukar (atau ditandakan keluar daerah).
   2. Peranan Pentadbir Sekolah (sekolah_*) ditarik: ia sah di sekolah lama sahaja.
      Ke sekolah: peranan Admin aplikasi juga ditarik (peranan daerah untuk pegawai PPD).
      Keluar daerah: semua peranan ditarik.
   3. Rekod SK@S sedia ada dicop dengan sekolah lama, supaya kekal dikira untuk sekolah itu.
   4. Kelas SPM di sekolah lama dilepaskan (guruId kosong) untuk diserahkan oleh Pentadbir sekolah lama.
   5. Meninggalkan PPD: skop pegawai Analisis PPK dibuang.
   6. Log audit. Permohonan pengguna (jika ada) ditandakan diluluskan.
   Koleksi permohonan "ppd_mohon_pindah" TIDAK tersenarai dalam KOLEKSI (pelayan sahaja). */
export const KELUAR_DAERAH = "__keluar";
export interface PermohonanPindah {
  uid: string; nama: string; emel: string; dari: string; ke: string; keTeks?: string; sebab: string;
  status: "menunggu" | "lulus" | "tolak"; t: number; olehKeputusan?: string; tKeputusan?: number; ulasan?: string;
  /** Dilaporkan oleh Pentadbir sekolah (guru telah berpindah tanpa memohon). ke = "" jika destinasi tidak diketahui. */
  dilapor?: { id: string; nama: string };
}
export interface HasilPindah { ok: true; dari: string; ke: string; perananDitarik: string[]; perananKekal: string[]; rekodDicop: number; kelasDilepas: number; ppPbppp: number }

type OrgRingkas = { kod: string; nama: string; jenis?: string };
export async function pindahPengguna(aktor: PenggunaStor, uid: string, ke: string, o: { keTeks?: string; sebab?: string } = {}): Promise<HasilPindah | { ok: false; mesej: string }> {
  const p = await db();
  return p.transaksi(async (q) => {
    const ur = await q.query<{ nilai: PenggunaStor }>(`SELECT nilai FROM stor_item WHERE koleksi = 'ppd_users' AND id = $1`, [uid]);
    const u = ur.rows[0]?.nilai;
    if (!u) return { ok: false as const, mesej: "Pengguna tidak dijumpai." };
    const org = (await q.query<{ nilai: OrgRingkas }>(`SELECT nilai FROM stor_item WHERE koleksi = 'ppd_organisasi'`)).rows.map((r) => r.nilai);
    const keluar = ke === KELUAR_DAERAH;
    const oBaru = keluar ? null : org.find((x) => x.kod === ke);
    if (!keluar && !oBaru) return { ok: false as const, mesej: "Sekolah atau pejabat baharu tidak dijumpai dalam senarai induk." };
    const dari = u.kodSekolah || "";
    if (!keluar && dari === ke && !u.keluar) return { ok: false as const, mesej: "Pengguna sudah berada di sekolah atau pejabat ini." };
    const oLama = org.find((x) => x.kod === dari);
    const pejabatLama = oLama?.jenis === "Pejabat", pejabatBaru = oBaru?.jenis === "Pejabat";
    const roles = u.roles || [];
    const tarik = roles.filter((r) => keluar || r.startsWith("sekolah_") || (!pejabatBaru && r.startsWith("admin_")));
    const kekal = roles.filter((r) => !tarik.includes(r));
    // Mesti kekal sekurang-kurangnya seorang Superadmin yang aktif
    if (tarik.includes("superadmin")) {
      const lain = (await q.query<{ nilai: PenggunaStor }>(`SELECT nilai FROM stor_item WHERE koleksi = 'ppd_users'`)).rows
        .some((r) => r.nilai.id !== uid && !r.nilai.keluar && (r.nilai.roles || []).includes("superadmin"));
      if (!lain) return { ok: false as const, mesej: "Pengguna ini Superadmin terakhir. Lantik Superadmin lain dahulu." };
    }
    const baru: PenggunaStor = { ...u, roles: kekal, kodSekolah: keluar ? "" : ke, org: keluar ? "" : oBaru!.nama };
    if (keluar) baru.keluar = { t: Date.now(), dari, ...(o.keTeks ? { ke: o.keTeks.slice(0, 120) } : {}) };
    else delete baru.keluar;
    await upsert(q, "ppd_users", uid, baru, aktor.id);

    // Rekod SK@S: cop sekolah lama pada rekod yang belum dicop
    let rekodDicop = 0;
    if (dari) {
      const rr = await q.query<{ nilai: Record<string, unknown>[] }>(`SELECT nilai FROM stor_item WHERE koleksi = 'ppd_skas_rekod' AND id = $1`, [uid]);
      const senarai = rr.rows[0]?.nilai;
      if (Array.isArray(senarai) && senarai.length) {
        const dicop = senarai.map((r) => (r && !r.kodSekolah ? (rekodDicop++, { ...r, kodSekolah: dari }) : r));
        if (rekodDicop) await upsert(q, "ppd_skas_rekod", uid, dicop, aktor.id);
      }
    }
    // Kelas SPM di sekolah lama: lepaskan untuk diserahkan kepada guru lain
    let kelasDilepas = 0;
    const kr = await q.query<{ id: string; nilai: Record<string, unknown> }>(`SELECT id, nilai FROM stor_item WHERE koleksi = 'skas_kelas'`);
    for (const r of kr.rows) {
      const k = r.nilai;
      if (k.guruId !== uid) continue;
      const diLama = k.kodSekolah ? k.kodSekolah === dari : !!oLama && String(k.sekolah || "").toUpperCase() === oLama.nama;
      if (!diLama && !(!k.kodSekolah && !oLama)) continue;
      await upsert(q, "skas_kelas", r.id, { ...k, guruId: null, guruAsal: { id: uid, nama: u.nama }, berpindah: Date.now() }, aktor.id);
      kelasDilepas++;
    }
    // Meninggalkan PPD: skop pegawai PPK dibuang; kira PYD yang PP1/PP2nya ialah pegawai ini (untuk tindakan Admin PBPPP)
    let ppPbppp = 0;
    if (pejabatLama && !pejabatBaru) {
      await q.query(`DELETE FROM stor_item WHERE koleksi = 'ppd_ppk_skop' AND id = $1`, [uid]);
      const pp = await q.query<{ nilai: PenetapanPp }>(`SELECT nilai FROM stor_item WHERE koleksi = $1`, [K_PBPPP_PP]);
      ppPbppp = pp.rows.filter((r) => r.nilai.pp1 === uid || r.nilai.pp2 === uid).length;
    }
    // Permohonan pengguna (jika ada) diselesaikan
    const mr = await q.query<{ nilai: PermohonanPindah }>(`SELECT nilai FROM stor_item WHERE koleksi = 'ppd_mohon_pindah' AND id = $1`, [uid]);
    const mohon = mr.rows[0]?.nilai;
    if (mohon && mohon.status === "menunggu") await upsert(q, "ppd_mohon_pindah", uid, { ...mohon, status: "lulus", olehKeputusan: aktor.nama, tKeputusan: Date.now() }, aktor.id);

    const namaOrg = (kod: string) => org.find((x) => x.kod === kod)?.nama || kod || (u.keluar ? `luar Daerah Dalat${u.keluar.ke ? ` (${u.keluar.ke})` : ""}` : "-");
    const keNama = keluar ? `keluar Daerah Dalat${o.keTeks ? ` (${o.keTeks.slice(0, 120)})` : ""}` : oBaru!.nama;
    const t = Date.now();
    await upsert(q, "ppd_audit", `${t}:${aktor.id}`, {
      t, olehId: aktor.id, olehNama: aktor.nama, olehTahap: aktor.roles.includes("superadmin") ? "superadmin" : "admin", tempat: "dashboard", tindakan: keluar ? "keluar-daerah" : "pindah-sekolah",
      sasaranId: uid, sasaranNama: u.nama, dari: namaOrg(dari), ke: keNama, peranan: tarik, ...(o.sebab ? { sebab: o.sebab.slice(0, 300) } : {}),
    }, aktor.id);
    return { ok: true as const, dari: namaOrg(dari), ke: keNama, perananDitarik: tarik, perananKekal: kekal, rekodDicop, kelasDilepas, ppPbppp };
  });
}

export const semuaPermohonanPindah = () => semuaDalam<PermohonanPindah>("ppd_mohon_pindah");
export async function bacaPermohonanPindah(uid: string): Promise<PermohonanPindah | undefined> {
  const p = await db();
  const r = await p.query<{ nilai: PermohonanPindah }>(`SELECT nilai FROM stor_item WHERE koleksi = 'ppd_mohon_pindah' AND id = $1`, [uid]);
  return r.rows[0]?.nilai;
}
export async function simpanPermohonanPindah(uid: string, v: PermohonanPindah | null, oleh: string) {
  const p = await db();
  if (v) await upsert(p, "ppd_mohon_pindah", uid, v, oleh);
  else await p.query(`DELETE FROM stor_item WHERE koleksi = 'ppd_mohon_pindah' AND id = $1`, [uid]);
}

/* ── Data milik pengguna (padam dibenarkan hanya jika tiada) ── */
async function adaDataPengguna(q: Pertanyaan, uid: string): Promise<boolean> {
  const r = await q.query<{ n: number }>(
    `SELECT count(*)::int AS n FROM stor_item WHERE
       (koleksi = 'ppd_skas_rekod' AND id = $1 AND jsonb_typeof(nilai) = 'array' AND jsonb_array_length(nilai) > 0)
       OR (koleksi = 'skas_kelas' AND (nilai->>'guruId' = $1 OR nilai->'guruAsal'->>'id' = $1))
       OR (koleksi = 'ppd_efasiliti_tiket' AND nilai->>'pelaporId' = $1)`, [uid]);
  return (r.rows[0]?.n || 0) > 0;
}

/* ── Pengesahan pendaftaran sendiri ──────────────────────────────────────
   Pengguna yang mendaftar sendiri bermula "belum disahkan" (akses data diri sahaja). Disahkan oleh Pentadbir
   Sekolah (mana-mana aplikasi) di sekolah yang sama, Admin aplikasi atau Superadmin. Ditolak = akaun dibuang
   (hanya jika belum ada data; jika sudah ada, gunakan Pindah). */
/** Siapa boleh mengesahkan/menolak pendaftaran atau melaporkan pertukaran seseorang:
 *  Superadmin; Admin aplikasi bagi pengguna sekolah dalam skop aplikasinya (sama seperti Urus Pengguna,
 *  bukan pegawai berperanan tinggi); atau Pentadbir sekolah yang sama. */
export function bolehUrusSekolah(aktor: PenggunaStor, sasaran: PenggunaStor, org: OrgSkop[]) {
  if (aktor.roles.includes("superadmin")) return true;
  if (aktor.belumSah) return false;
  if (aktor.roles.some(perananTinggi) && bolehUrusAkaun(aktor, sasaran, org)) return true;
  return !!aktor.kodSekolah && aktor.kodSekolah === sasaran.kodSekolah && aktor.roles.some((r) => r.startsWith("sekolah_")) && !aktor.belumSah;
}
export async function sahkanPendaftaran(aktor: PenggunaStor, uid: string, terima: boolean, ulasan = ""): Promise<{ ok: true } | { ok: false; mesej: string }> {
  const p = await db();
  return p.transaksi(async (q) => {
    const r = await q.query<{ nilai: PenggunaStor }>(`SELECT nilai FROM stor_item WHERE koleksi = 'ppd_users' AND id = $1`, [uid]);
    const u = r.rows[0]?.nilai;
    if (!u) return { ok: false as const, mesej: "Pengguna tidak dijumpai." };
    if (!u.belumSah) return { ok: false as const, mesej: "Pengguna ini sudah disahkan." };
    if (!bolehUrusSekolah(aktor, u, await senaraiOrgSkop(q))) return { ok: false as const, mesej: "Hanya Pentadbir sekolah ini, Admin atau Superadmin boleh mengesahkan pendaftaran." };
    // Pendaftaran di pejabat PPD memberi akses data seluruh daerah: Superadmin sahaja yang boleh mengesahkan
    const o = await q.query<{ nilai: { jenis?: string } }>(`SELECT nilai FROM stor_item WHERE koleksi = 'ppd_organisasi' AND (id = $1 OR nilai->>'kod' = $1) LIMIT 1`, [u.kodSekolah]);
    if (terima && o.rows[0]?.nilai?.jenis === "Pejabat" && !aktor.roles.includes("superadmin"))
      return { ok: false as const, mesej: "Pendaftaran di pejabat PPD hanya boleh disahkan oleh Superadmin." };
    const t = Date.now();
    if (terima) {
      const { belumSah: _b, ...baki } = u;
      void _b;
      await upsert(q, "ppd_users", uid, { ...baki, disahkan: { oleh: aktor.nama, t } }, aktor.id);
    } else {
      if (await adaDataPengguna(q, uid)) return { ok: false as const, mesej: "Pengguna ini sudah mempunyai data. Minta Superadmin memindahkannya ke sekolah yang betul." };
      await q.query(`DELETE FROM stor_item WHERE (koleksi IN ('ppd_users','ppd_profil','ppd_skas_rekod') AND id = $1)`, [uid]);
    }
    await upsert(q, "ppd_audit", `${t}:${aktor.id}`, {
      t, olehId: aktor.id, olehNama: aktor.nama, tempat: "ppd-dalat", tindakan: terima ? "sah-daftar" : "tolak-daftar",
      sasaranId: uid, sasaranNama: u.nama, kodSekolah: u.kodSekolah, ...(ulasan ? { ulasan: ulasan.slice(0, 300) } : {}),
    }, aktor.id);
    return { ok: true as const };
  });
}

/* ── Aktiviti terakhir (koleksi pelayan sahaja; tidak disegerak ke pelayar) ── */
const SELANG_AKTIF = 6 * 3600 * 1000;
const aktifCache = new Map<string, number>();
export async function catatAktif(uid: string) {
  const kini = Date.now();
  if (kini - (aktifCache.get(uid) || 0) < SELANG_AKTIF) return;
  aktifCache.set(uid, kini);
  const p = await db();
  // Tarikh penjejakan bermula: pengguna tanpa rekod dianggap tidak aktif hanya selepas tempoh penuh berlalu
  await p.query(`INSERT INTO stor_item (koleksi, id, nilai, oleh) VALUES ('ppd_aktif', '__mula', $1::jsonb, NULL) ON CONFLICT DO NOTHING`, [JSON.stringify(kini)]);
  await upsert(p, "ppd_aktif", uid, kini, uid);
}
export async function bacaAktif(): Promise<Record<string, number>> {
  const p = await db();
  const r = await p.query<{ id: string; nilai: number }>(`SELECT id, nilai FROM stor_item WHERE koleksi = 'ppd_aktif'`);
  return Object.fromEntries(r.rows.map((x) => [x.id, Number(x.nilai)]));
}
