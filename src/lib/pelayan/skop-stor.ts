// Skop data stor kongsi mengikut pengguna (PDPA: setiap pengguna hanya menerima data yang diperlukan perananya).
//
// BACA (GET /api/stor): tapisStor() membuang data di luar skop sebelum dihantar ke pelayar.
//   - Superadmin, Admin aplikasi dan pegawai PPD (pejabat) menerima data daerah bagi aplikasi masing-masing
//     (Analisis PPK memerlukan rekod SK@S, kelas dan markah SPM seluruh daerah untuk analisis keperluan latihan).
//   - Pentadbir Sekolah menerima data sekolahnya bagi aplikasi yang ditadbirnya.
//   - Guru menerima data sendiri (kelas, markah, rekod) dan maklumat asas rakan sekolah.
// TULIS: semakTulisSpm() menghadkan penulisan kelas, markah, peringatan, intervensi dan sejarah GPS kepada skop yang sama.
// Data yang tidak peribadi (senarai sekolah, pengumuman, tetapan, panduan, pencapaian sekolah) dihantar kepada semua.
import type { Pertanyaan } from "./db";

export interface AktorSkop { id: string; kodSekolah: string; org?: string; roles: string[]; belumSah?: number }
export interface OrgSkop { kod: string; nama: string; jenis?: string }
type Peta = Record<string, unknown>;

/* ── Skop akaun Admin aplikasi ───────────────────────────────────────────
   Admin aplikasi yang mempunyai peringkat sekolah (SK@S, e-Fasiliti, Analitik SPM) mengurus akaun pengguna
   sekolah yang boleh menggunakan aplikasinya: daftar, ubah nama/emel, pindah antara sekolah, nyahaktif.
   SK@S dan e-Fasiliti: semua sekolah. SPM: sekolah menengah sahaja. Pejabat PPD dan pemegang peranan
   Admin/Superadmin kekal diurus oleh Superadmin. Admin Analisis PPK dan PBPPP tiada skop akaun (aplikasi pegawai PPD). */
export const APP_AKAUN_SEKOLAH = ["skas", "efasiliti", "spm"] as const;
export const SEKOLAH_MENENGAH = /^(SMK|SMKA|SMA|SM|SMT|SMS|SBP|KOLEJ|MRSM)\b/i;
type AkaunRingkas = { id: string; kodSekolah?: string; roles?: string[]; keluar?: { dari?: string } | unknown };
export function kodDalamSkopAdmin(aktor: { roles?: string[] }, org: OrgSkop[]) {
  const r = aktor.roles || [];
  const sa = r.includes("superadmin");
  const apps = APP_AKAUN_SEKOLAH.filter((a) => r.includes("admin_" + a));
  return (kod?: string) => {
    if (sa) return true;
    const o = org.find((x) => x.kod === kod);
    if (!o || o.jenis === "Pejabat") return false;
    return apps.some((a) => a !== "spm" || SEKOLAH_MENENGAH.test(String(o.nama || "").trim()));
  };
}
export const adaSkopAkaun = (aktor: { roles?: string[] }) => (aktor.roles || []).includes("superadmin") || APP_AKAUN_SEKOLAH.some((a) => (aktor.roles || []).includes("admin_" + a));
const perananTinggiSkop = (x: string) => x === "superadmin" || x.startsWith("admin_");
export function bolehUrusAkaun(aktor: { id: string; roles?: string[] }, sasaran: AkaunRingkas | undefined | null, org: OrgSkop[]) {
  if (!sasaran) return false;
  if ((aktor.roles || []).includes("superadmin")) return true;
  if (sasaran.id === aktor.id || (sasaran.roles || []).some(perananTinggiSkop)) return false;
  const k = sasaran.keluar as { dari?: string } | undefined;
  return kodDalamSkopAdmin(aktor, org)(k ? k.dari : sasaran.kodSekolah);
}
type KelasS = { id?: string; sekolah?: string; kodSekolah?: string; guruId?: string | null; guruAsal?: { id?: string }; pelajar?: { id?: string }[] };

const besar = (s: unknown) => String(s ?? "").trim().toUpperCase();

export function skop(a: AktorSkop, org: OrgSkop[]) {
  const r = new Set(a.roles || []);
  const o = org.find((x) => x.kod === a.kodSekolah);
  const sa = r.has("superadmin");
  const admin = (app: string) => sa || r.has("admin_" + app);
  // Akaun belum disahkan TIDAK dikira pegawai PPD walaupun mendaftar di pejabat (perlu kelulusan Superadmin)
  const pejabat = o?.jenis === "Pejabat" && !a.belumSah;
  return {
    uid: a.id,
    // Akaun belum disahkan: data diri sahaja (tiada rakan sekolah, tiada data sekolah)
    belumSah: !!a.belumSah,
    kod: a.kodSekolah || "",
    namaOrg: besar(o?.nama || a.org),
    sa,
    tinggi: sa || [...r].some((x) => x.startsWith("admin_")),
    pejabat,
    // Daerah: lihat semua bagi aplikasi berkenaan
    spmDaerah: admin("spm") || pejabat,
    skasDaerah: admin("skas") || pejabat,
    efDaerah: admin("efasiliti") || pejabat,
    ppk: admin("ppk") || pejabat,
    profilDaerah: admin("skas") || admin("pbppp") || pejabat,
    // Tulis peringkat daerah (pegawai PPD biasa hanya membaca untuk analisis)
    spmTulisDaerah: admin("spm"),
    // Peringkat sekolah
    spmSekolah: !pejabat && r.has("sekolah_spm"),
    skasSekolah: !pejabat && r.has("sekolah_skas"),
  };
}
export type Skop = ReturnType<typeof skop>;

export const kelasDiSekolah = (k: KelasS, s: Skop) =>
  !!s.kod && (k.kodSekolah ? besar(k.kodSekolah) === besar(s.kod) : !!s.namaOrg && besar(k.sekolah) === s.namaOrg);

// Kelas yang boleh DIBACA: daerah, sekolah (Pentadbir SPM), atau kelas sendiri (guru)
const bacaKelas = (k: KelasS, s: Skop) => s.spmDaerah || (s.spmSekolah && kelasDiSekolah(k, s)) || (!!k.guruId && k.guruId === s.uid);
// Kelas yang boleh DITULIS: Admin SPM, Pentadbir SPM di sekolahnya, atau guru bagi kelas sendiri di sekolah semasa
const tulisKelas = (k: KelasS, s: Skop) => s.spmTulisDaerah || (kelasDiSekolah(k, s) && (s.spmSekolah || (!!k.guruId && k.guruId === s.uid)));

export function tapisStor(a: AktorSkop, semua: Record<string, unknown>): { stor: Record<string, unknown>; ditapis: boolean } {
  const org = (semua.ppd_organisasi as OrgSkop[]) || [];
  const s = skop(a, org);
  const keluar: Record<string, unknown> = { ...semua };
  let ditapis = false;
  const tetap = (k: string, v: unknown) => { keluar[k] = v; ditapis = true; };
  const buang = (k: string) => { if (k in keluar) { delete keluar[k]; ditapis = true; } };

  // ── SPM: kelas, markah, peringatan, intervensi, sejarah/sasaran GPS
  const kelasSemua = (semua.skas_kelas as KelasS[]) || [];
  const kelas = s.spmDaerah ? kelasSemua : kelasSemua.filter((k) => bacaKelas(k, s));
  if (!s.spmDaerah) {
    if ("skas_kelas" in semua) tetap("skas_kelas", kelas);
    const murid = new Set(kelas.flatMap((k) => (k.pelajar || []).map((p) => String(p.id))));
    if ("skas_marks" in semua) tetap("skas_marks", Object.fromEntries(Object.entries((semua.skas_marks as Peta) || {}).filter(([id]) => murid.has(id))));
    const idKelas = new Set(kelas.map((k) => String(k.id)));
    if ("ppd_peringatan" in semua) tetap("ppd_peringatan", ((semua.ppd_peringatan as { kelasId?: string }[]) || []).filter((x) => idKelas.has(String(x.kelasId))));
    if ("ppd_spm_intervensi" in semua) tetap("ppd_spm_intervensi", s.spmSekolah && !s.belumSah ? ((semua.ppd_spm_intervensi as { kodSekolah?: string }[]) || []).filter((x) => besar(x.kodSekolah) === besar(s.kod)) : []);
    for (const k of Object.keys(semua)) {
      if ((k.startsWith("skas_gps_sejarah:") || k.startsWith("skas_gps_sasaran:")) && (s.belumSah || besar(k.slice(k.indexOf(":") + 1)) !== s.namaOrg)) buang(k);
    }
  }

  // ── Pengguna (untuk menentukan sekolah rekod) dan rekod SK@S
  const users = (semua.ppd_users as { id: string; kodSekolah?: string; roles?: string[]; emel?: string; keluar?: unknown }[]) || [];
  const pemilik = new Map(users.map((u) => [u.id, u]));
  const rujukan = new Set<string>(); // pengguna yang dirujuk oleh data dalam skop (nama diperlukan untuk paparan)
  if (!s.skasDaerah) {
    const rek = (semua.ppd_skas_rekod as Record<string, { kodSekolah?: string }[]>) || {};
    const hasil: Record<string, unknown> = {};
    for (const [uid, senarai] of Object.entries(rek)) {
      if (uid === s.uid) { hasil[uid] = senarai; continue; }
      if (!s.skasSekolah) continue;
      const kodPemilik = pemilik.get(uid)?.kodSekolah || "";
      const diSini = (senarai || []).filter((r) => besar(r?.kodSekolah || kodPemilik) === besar(s.kod));
      if (diSini.length) { hasil[uid] = diSini; rujukan.add(uid); }
    }
    if ("ppd_skas_rekod" in semua) tetap("ppd_skas_rekod", hasil);
  }
  for (const k of kelas) { if (k.guruId) rujukan.add(k.guruId); if (k.guruAsal?.id) rujukan.add(k.guruAsal.id); }

  // ── Aduan e-Fasiliti: sekolah sendiri sahaja
  if (!s.efDaerah && "ppd_efasiliti_tiket" in semua) {
    const t = ((semua.ppd_efasiliti_tiket as { kodSekolah?: string; pelaporId?: string }[]) || []).filter((x) => (!s.belumSah && besar(x.kodSekolah) === besar(s.kod)) || x.pelaporId === s.uid);
    tetap("ppd_efasiliti_tiket", t);
    for (const x of t) if (x.pelaporId) rujukan.add(x.pelaporId);
  }

  // ── Profil guru: sendiri dan rakan sekolah
  if (!s.profilDaerah && "ppd_profil" in semua) {
    const p = (semua.ppd_profil as Peta) || {};
    tetap("ppd_profil", Object.fromEntries(Object.entries(p).filter(([uid]) => uid === s.uid || (!s.belumSah && !!s.kod && pemilik.get(uid)?.kodSekolah === s.kod))));
  }

  // ── Maklum balas keputusan AI SK@S: Admin SK@S melihat semua; lain-lain hanya milik sendiri
  if (!(s.sa || a.roles.includes("admin_skas")) && "ppd_skas_maklumbalas_ai" in semua) {
    tetap("ppd_skas_maklumbalas_ai", ((semua.ppd_skas_maklumbalas_ai as { olehId?: string }[]) || []).filter((x) => x.olehId === s.uid));
  }

  // ── Analisis PPK: pegawai PPD, Admin Analisis PPK dan Superadmin sahaja
  if (!s.ppk) for (const k of Object.keys(semua)) if (k.startsWith("ppd_ppk_")) buang(k);

  // ── Log audit: Superadmin dan Admin aplikasi
  if (!s.tinggi) buang("ppd_audit");

  // ── Senarai pengguna
  //   Daerah (Superadmin, Admin, pegawai PPD): semua. Akaun keluar daerah: Superadmin, dan Admin aplikasi bagi
  //   akaun dari sekolah dalam skopnya (untuk diaktifkan semula).
  //   Sekolah: rakan sekolah (lengkap), Admin/Superadmin (hubungan rasmi), dan pengguna yang dirujuk oleh data
  //   dalam skop (nama sahaja, tanpa emel).
  if (!(s.tinggi || s.pejabat)) {
    const senarai = users.flatMap((u) => {
      if (u.id === s.uid) return [u];
      if (u.keluar) return rujukan.has(u.id) ? [{ ...u, emel: "" }] : [];
      if (!s.belumSah && s.kod && u.kodSekolah === s.kod) return [u];
      if ((u.roles || []).some((r) => r === "superadmin" || r.startsWith("admin_"))) return [u];
      if (!s.belumSah && rujukan.has(u.id)) return [{ ...u, emel: "" }];
      return [];
    });
    if ("ppd_users" in semua) tetap("ppd_users", senarai);
  } else if (!s.sa && "ppd_users" in semua) {
    const tanpaKeluar = users.filter((u) => !u.keluar || rujukan.has(u.id) || bolehUrusAkaun(a, u, org));
    if (tanpaKeluar.length !== users.length) tetap("ppd_users", tanpaKeluar);
  }

  return { stor: keluar, ditapis };
}

/* ── Susunan senarai: pelayar yang menerima sebahagian senarai menghantar susunan bahagiannya sahaja.
   Gabungkan ke dalam susunan penuh tanpa mengubah kedudukan item yang tidak dilihat oleh pelayar itu. */
export function gabungTertib(lama: string[], klien: string[]): string[] {
  const dilihat = new Set(klien);
  const baki = klien.filter((id) => lama.includes(id));
  const hasil: string[] = [];
  let i = 0;
  for (const id of lama) hasil.push(dilihat.has(id) ? baki[i++] ?? id : id);
  const ada = new Set(hasil);
  for (const id of klien) if (!ada.has(id)) { hasil.push(id); ada.add(id); }
  return hasil;
}

/* ── Semakan tulis koleksi SPM ── */
const HAD_MURID_KELAS = 150;
// Kelas yang berkaitan sahaja (ikut ID kelas, atau yang mengandungi ID murid tertentu): elak membaca semua kelas
// daerah bagi setiap simpanan markah/kelas (prestasi semasa ramai guru mengisi markah serentak).
async function kelasBerkaitan(q: Pertanyaan, ids: string[], pids: string[]): Promise<Map<string, KelasS>> {
  if (!ids.length && !pids.length) return new Map();
  const r = await q.query<{ id: string; nilai: KelasS }>(
    `SELECT s.id, s.nilai FROM stor_item s
      WHERE s.koleksi = 'skas_kelas'
        AND (s.id = ANY($1::text[])
          OR (jsonb_typeof(s.nilai->'pelajar') = 'array'
              AND EXISTS (SELECT 1 FROM jsonb_array_elements(s.nilai->'pelajar') p WHERE p->>'id' = ANY($2::text[]))))`,
    [ids, pids],
  );
  return new Map(r.rows.map((x) => [x.id, x.nilai]));
}
const pidKelas = (v: unknown) => (Array.isArray((v as KelasS)?.pelajar) ? (v as KelasS).pelajar!.map((p) => String(p?.id ?? "")) : []);
export async function semakTulisSpm(
  q: Pertanyaan, s: Skop, koleksi: string, set: [string, unknown][], del: string[],
): Promise<string | null> {
  if (s.spmTulisDaerah) return null;
  const TOLAK_KELAS = "Anda hanya boleh mengubah kelas anda sendiri, atau kelas di sekolah anda sebagai Pentadbir SPM.";
  if (koleksi === "skas_kelas") {
    const lama = await kelasBerkaitan(q, [...set.map(([id]) => id), ...del], [...new Set(set.flatMap(([, v]) => pidKelas(v)))].slice(0, 5000));
    // Murid yang sudah berada dalam kelas yang TIDAK boleh ditulis oleh pengguna ini (sekolah lain / guru lain):
    // tidak boleh "disalin" ke kelas sendiri, kerana markah dibaca dan ditulis mengikut ID murid.
    const muridLain = new Map<string, string>();
    for (const [kid, k] of lama) {
      if (tulisKelas(k, s)) continue;
      for (const p of k.pelajar || []) muridLain.set(String(p?.id), kid);
    }
    for (const [id, v] of set) {
      const l = lama.get(id);
      const baru = (v || {}) as KelasS;
      if ((l && !tulisKelas(l, s)) || !tulisKelas(baru, s)) return TOLAK_KELAS;
      const pelajar = Array.isArray(baru.pelajar) ? baru.pelajar : [];
      if (pelajar.length > Math.max(HAD_MURID_KELAS, l?.pelajar?.length || 0)) return `Satu kelas dihadkan kepada ${HAD_MURID_KELAS} murid.`;
      const lamaMurid = new Set((l?.pelajar || []).map((p) => String(p?.id)));
      for (const p of pelajar) {
        const pid = String(p?.id ?? "");
        if (!lamaMurid.has(pid) && !/^[\w.:-]{1,80}$/.test(pid)) return "ID murid tidak sah.";
        if (!lamaMurid.has(pid) && muridLain.has(pid) && muridLain.get(pid) !== id)
          return "Murid ini berada dalam kelas guru atau sekolah lain. Minta Pentadbir SPM sekolah memindahkan murid tersebut.";
      }
    }
    for (const id of del) { const l = lama.get(id); if (l && !tulisKelas(l, s)) return TOLAK_KELAS; }
    return null;
  }
  if (koleksi === "skas_marks" || koleksi === "ppd_peringatan") {
    if (koleksi === "skas_marks") {
      const ids = [...set.map(([id]) => id), ...del];
      const kelasM = [...(await kelasBerkaitan(q, [], ids)).values()];
      // Murid dalam lebih daripada satu kelas (data lama): dibenarkan jika SALAH SATU kelasnya boleh ditulis pengguna ini
      const ikutMurid = new Map<string, KelasS[]>();
      for (const k of kelasM) for (const p of k.pelajar || []) { const pid = String(p?.id); ikutMurid.set(pid, [...(ikutMurid.get(pid) || []), k]); }
      const boleh = (pid: string) => (ikutMurid.get(pid) || []).some((k) => tulisKelas(k, s));
      for (const [id] of set) if (!boleh(id)) return "Anda hanya boleh mengisi markah murid dalam kelas anda.";
      for (const id of del) if (ikutMurid.has(id) && !boleh(id)) return "Anda hanya boleh mengubah markah murid dalam kelas anda.";
      return null;
    }
    const kelas = [...(await kelasBerkaitan(q, [...set.map(([id]) => id), ...del], [])).values()];
    // Peringatan pengisian: Pentadbir SPM bagi kelas di sekolahnya
    const ikutId = new Map(kelas.map((k) => [String(k.id), k]));
    for (const id of [...set.map(([id]) => id), ...del]) {
      const k = ikutId.get(id);
      if (k && !(s.spmSekolah && kelasDiSekolah(k, s))) return "Hanya Pentadbir SPM sekolah ini boleh menghantar peringatan.";
    }
    return null;
  }
  if (koleksi === "ppd_spm_intervensi") {
    const ids = [...set.map(([id]) => id), ...del];
    const r = ids.length ? await q.query<{ id: string; nilai: { kodSekolah?: string } }>(`SELECT id, nilai FROM stor_item WHERE koleksi = 'ppd_spm_intervensi' AND id = ANY($1::text[])`, [ids]) : { rows: [] };
    const lama = new Map(r.rows.map((x) => [x.id, x.nilai]));
    const diSini = (v?: { kodSekolah?: string }) => s.spmSekolah && besar(v?.kodSekolah) === besar(s.kod);
    for (const [id, v] of set) { const l = lama.get(id); if ((l && !diSini(l)) || !diSini(v as { kodSekolah?: string })) return "Hanya Admin SPM atau Pentadbir SPM sekolah ini boleh mengurus intervensi."; }
    for (const id of del) { const l = lama.get(id); if (l && !diSini(l)) return "Hanya Admin SPM atau Pentadbir SPM sekolah ini boleh mengurus intervensi."; }
    return null;
  }
  if (koleksi === "skas_gps_sejarah:" || koleksi === "skas_gps_sasaran:") {
    for (const id of [...set.map(([id]) => id), ...del]) if (besar(id) !== s.namaOrg) return "Anda hanya boleh mengubah data GPS sekolah anda.";
    return null;
  }
  return null;
}

// Susunan pemprosesan op: kelas dahulu supaya markah murid baharu dalam kumpulan yang sama boleh disemak
export const SUSUNAN_OP: Record<string, number> = { skas_kelas: 0 };
