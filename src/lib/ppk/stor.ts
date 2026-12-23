// Storan Analisis PPK.
// (a) Tetapan kongsi tanpa data individu (peraturan, versi, skop pegawai, perancangan POL, agregat kitaran):
//     ditulis ke localStorage dan disegerak ke pelayan oleh ppd-segerak.js (Admin Analisis PPK sahaja).
// (b) Peti tempatan: data 7 set, kehadiran kursus dan snapshot kitaran individu, DISULITKAN dengan PIN
//     (PBKDF2 + AES-GCM) dan disimpan dalam IndexedDB pelayar ini sahaja. Data tidak pernah dihantar ke pelayan;
//     hanya kunci pemulihan (tanpa data) disimpan di pelayan untuk pemulihan PIN dengan kelulusan Admin.
import type { DataSet, Peraturan, SektorId } from "./jenis";
import type { Kaedah3P, Peringkat } from "./kpm";

/* ── (a) Tetapan kongsi ── */
export const K = { peraturan: "ppd_ppk_peraturan", versi: "ppd_ppk_versi", skop: "ppd_ppk_skop", pol: "ppd_ppk_pol", kitaran: "ppd_ppk_kitaran", layak: "ppd_ppk_layak", latihan: "ppd_ppk_latihan", jadual: "ppd_ppk_jadual" } as const;
export function baca<T>(k: string, lalai: T): T {
  try {
    const v = JSON.parse(localStorage.getItem(k) || "null");
    return v ?? lalai;
  } catch {
    return lalai;
  }
}
export const tulis = (k: string, v: unknown) => localStorage.setItem(k, JSON.stringify(v));

export interface VersiPeraturan { id: string; versi: number; peraturan: Peraturan; oleh: string; nama: string; t: number }
export interface SkopPegawai { sekolah: string[]; panitia: string[]; sektor?: SektorId[] }
export interface RancanganKursus {
  tarikh?: string; tarikhTamat?: string; tempat?: string; fasilitator?: string; kapasiti?: number; jam?: number;
  kos?: number; // lama: kos seorang (dianggap OS21 seunit)
  // Templet PPK PPP JPN
  tajukPpk?: string; status?: "Dibida" | "Baharu"; jenisPk?: string; kaedah?: Kaedah3P; peringkat?: Peringkat;
  os21?: number; os29Makan?: number; os29Pakej?: number; os29Lain?: number; perkhidmatanLain?: string;
  // 5 langkah perancangan: sasaran dan pengukuran impak
  sasaran?: string; output?: string; outcome?: string; impak?: string;
}
export type RancanganPol = Record<string, RancanganKursus>; // ikut nama domain
export interface Kitaran { id: string; label: string; t: number; versi: number | null; bilGuru: number; bilKritikal: number; sekolahTinggi: number; domain: Record<string, number>; median?: Record<string, number | null> }

/* ── (b) Peti tempatan bersulit ── */
export interface SnapshotGuru { id: string; pdpc: number | null; sgm: number | null; keutamaan: number | null; domain: Record<string, number | null>; kritikal: string[] }
export interface Snapshot { id: string; label: string; t: number; versi: number | null; guru: SnapshotGuru[] }
export type Kehadiran = Record<string, Record<string, number>>; // nama domain → id guru → masa ditanda
export interface IsiPeti { data: DataSet; kehadiran: Kehadiran; snapshot: Snapshot[] }

const DB = "ppd-ppk", STOR = "peti";
function bukaDb(): Promise<IDBDatabase> {
  return new Promise((ok, gagal) => {
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(STOR);
    r.onsuccess = () => ok(r.result);
    r.onerror = () => gagal(r.error);
  });
}
async function idb<T>(mod: IDBTransactionMode, f: (s: IDBObjectStore) => IDBRequest): Promise<T> {
  const db = await bukaDb();
  return new Promise((ok, gagal) => {
    const r = f(db.transaction(STOR, mod).objectStore(STOR));
    r.onsuccess = () => ok(r.result as T);
    r.onerror = () => gagal(r.error);
  });
}
// v1 (lama): data disulitkan terus dengan kunci daripada PIN (tidak boleh dipulihkan).
// v2: data disulitkan dengan kunci data (DK) rawak. DK dibungkus dengan:
//     - PIN pegawai;
//     - kod pemulihan sekali papar (disimpan sendiri oleh pegawai; tiada salinan di pelayan);
//     - kunci pemulihan di pelayan (/api/ppk/pulih), yang hanya dikeluarkan kepada pemilik selepas kelulusan Admin.
//     Pelayan tidak pernah menerima data, jadi kunci pemulihan sahaja tidak membuka apa-apa.
type RekodV1 = { salt: ArrayBuffer; iv: ArrayBuffer; ct: ArrayBuffer; t: number; v?: undefined };
type Bungkus = { iv: ArrayBuffer; bk: ArrayBuffer };
type BungkusSalt = Bungkus & { salt: ArrayBuffer };
type RekodV2 = { v: 2; iv: ArrayBuffer; ct: ArrayBuffer; t: number; pin: BungkusSalt; kod?: BungkusSalt; pulih?: Bungkus & { kid: string } };
type Rekod = RekodV1 | RekodV2;

async function terbitKunci(pin: string, salt: ArrayBuffer) {
  const asas = await crypto.subtle.importKey("raw", new TextEncoder().encode(pin), "PBKDF2", false, ["deriveKey"]);
  return crypto.subtle.deriveKey({ name: "PBKDF2", salt, iterations: 250_000, hash: "SHA-256" }, asas, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
}
const kunciAes = (raw: ArrayBuffer) => crypto.subtle.importKey("raw", raw, { name: "AES-GCM" }, false, ["encrypt", "decrypt"]);
const rawak = (n: number) => crypto.getRandomValues(new Uint8Array(n)).buffer;
const keB64 = (b: ArrayBuffer) => btoa(String.fromCharCode(...new Uint8Array(b)));
const dariB64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0)).buffer;
const hex = (b: ArrayBuffer) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join("");
async function bungkus(kunci: CryptoKey, dk: ArrayBuffer): Promise<Bungkus> {
  const iv = rawak(12);
  return { iv, bk: await crypto.subtle.encrypt({ name: "AES-GCM", iv }, kunci, dk) };
}
const buka = (kunci: CryptoKey, b: Bungkus) => crypto.subtle.decrypt({ name: "AES-GCM", iv: b.iv }, kunci, b.bk);

/** Kunci peti yang sedang dibuka (dalam memori sahaja). dk: kunci data mentah, untuk membungkus semula apabila PIN ditukar. */
export interface KunciPeti { kunci: CryptoKey; dk: ArrayBuffer; pin: BungkusSalt; kod?: BungkusSalt; pulih?: RekodV2["pulih"] }

/** Daftar kunci pemulihan di pelayan. Gagal (luar talian, dsb.) tidak menghalang penyimpanan; pemulihan dicuba semula kemudian. */
async function daftarPulih(): Promise<{ kunci: CryptoKey; kid: string } | null> {
  const raw = rawak(32), kid = hex(rawak(8));
  try {
    const r = await fetch("/api/ppk/pulih", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ tindakan: "simpan", kid, kunci: keB64(raw) }) });
    if (!r.ok) return null;
    return { kunci: await kunciAes(raw), kid };
  } catch {
    return null;
  }
}
/** Tambah (atau ganti) bungkusan pemulihan bagi kunci peti yang terbuka. Pulangkan kunci baharu, atau null jika gagal. */
export async function tambahPemulihan(k: KunciPeti): Promise<KunciPeti | null> {
  const p = await daftarPulih();
  if (!p) return null;
  return { ...k, pulih: { kid: p.kid, ...(await bungkus(p.kunci, k.dk)) } };
}
async function kunciDenganPin(dk: ArrayBuffer, pin: string): Promise<BungkusSalt> {
  const salt = rawak(16);
  return { salt, ...(await bungkus(await terbitKunci(pin, salt), dk)) };
}

/* Kod pemulihan: 20 aksara (100 bit) daripada abjad tanpa aksara yang mengelirukan (0/O, 1/I/L), dalam 4 kumpulan. */
const ABJAD_KOD = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
export const normalKod = (s: string) => s.toUpperCase().replace(/[^A-Z0-9]/g, "");
function janaTeksKod() {
  const b = new Uint8Array(20);
  let s = "";
  while (s.length < 20) {
    crypto.getRandomValues(b);
    for (const x of b) if (x < 248 && s.length < 20) s += ABJAD_KOD[x % 31]; // elak bias modulo
  }
  return s.match(/.{5}/g)!.join("-");
}
/** Jana kod pemulihan baharu bagi kunci peti yang terbuka (kod lama tidak lagi sah selepas disimpan). */
export async function janaKodPemulihan(k: KunciPeti): Promise<{ k: KunciPeti; kod: string }> {
  const kod = janaTeksKod();
  return { k: { ...k, kod: await kunciDenganPin(k.dk, normalKod(kod)) }, kod };
}

export interface InfoPeti { t: number; bolehPulih: boolean; kid?: string; adaKod: boolean; lama: boolean }
export async function infoPeti(uid: string): Promise<InfoPeti | null> {
  try {
    const r = await idb<Rekod | undefined>("readonly", (s) => s.get(uid));
    if (!r) return null;
    return r.v === 2 ? { t: r.t, bolehPulih: !!r.pulih, kid: r.pulih?.kid, adaKod: !!r.kod, lama: false } : { t: r.t, bolehPulih: false, adaKod: false, lama: true };
  } catch {
    return null;
  }
}
/** Peti baharu: kunci data rawak, dibungkus dengan PIN dan (jika pelayan dapat dihubungi) dengan kunci pemulihan. */
export async function kunciBaharu(pin: string): Promise<KunciPeti> {
  const dk = rawak(32);
  const k: KunciPeti = { kunci: await kunciAes(dk), dk, pin: await kunciDenganPin(dk, pin) };
  return (await tambahPemulihan(k)) || k;
}
/** Tukar PIN: kunci data dan data kekal; hanya bungkusan PIN diganti. */
export async function tukarPin(k: KunciPeti, pinBaru: string): Promise<KunciPeti> {
  return { ...k, pin: await kunciDenganPin(k.dk, pinBaru) };
}
export async function simpanPeti(uid: string, k: KunciPeti, isi: IsiPeti) {
  const iv = rawak(12);
  const ct = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, k.kunci, new TextEncoder().encode(JSON.stringify(isi)));
  await idb("readwrite", (s) => s.put({ v: 2, iv, ct, t: Date.now(), pin: k.pin, ...(k.kod ? { kod: k.kod } : {}), ...(k.pulih ? { pulih: k.pulih } : {}) } satisfies RekodV2, uid));
}
function bacaIsi(teks: string): IsiPeti {
  const isi = JSON.parse(teks) as IsiPeti;
  return { data: isi.data || {}, kehadiran: isi.kehadiran || {}, snapshot: isi.snapshot || [] };
}
/** Buka dengan PIN. Peti lama (v1) ditukar kepada v2 (boleh dipulihkan) dengan PIN yang sama dan disimpan semula. */
export async function bukaPeti(uid: string, pin: string): Promise<{ isi: IsiPeti; k: KunciPeti }> {
  const r = await idb<Rekod | undefined>("readonly", (s) => s.get(uid));
  if (!r) throw new Error("Tiada data tersimpan dalam pelayar ini.");
  if (r.v === 2) {
    let dk: ArrayBuffer;
    try { dk = await buka(await terbitKunci(pin, r.pin.salt), r.pin); } catch { throw new Error("PIN salah."); }
    const kunci = await kunciAes(dk);
    const isi = bacaIsi(new TextDecoder().decode(await crypto.subtle.decrypt({ name: "AES-GCM", iv: r.iv }, kunci, r.ct)));
    return { isi, k: { kunci, dk, pin: r.pin, kod: r.kod, pulih: r.pulih } };
  }
  let isi: IsiPeti;
  try {
    isi = bacaIsi(new TextDecoder().decode(await crypto.subtle.decrypt({ name: "AES-GCM", iv: r.iv }, await terbitKunci(pin, r.salt), r.ct)));
  } catch {
    throw new Error("PIN salah.");
  }
  const k = await kunciBaharu(pin);
  await simpanPeti(uid, k, isi);
  return { isi, k };
}
/** Pulihkan dengan kunci pemulihan daripada pelayan, kemudian tetapkan PIN baharu dan tukar kunci pemulihan. */
export async function pulihPeti(uid: string, kunciPulihB64: string, pinBaru: string): Promise<{ isi: IsiPeti; k: KunciPeti }> {
  const r = await idb<Rekod | undefined>("readonly", (s) => s.get(uid));
  if (!r || r.v !== 2 || !r.pulih) throw new Error("Data tersimpan ini tidak boleh dipulihkan.");
  let dk: ArrayBuffer;
  try { dk = await buka(await kunciAes(dariB64(kunciPulihB64)), r.pulih); } catch { throw new Error("Kunci pemulihan tidak sepadan dengan data tersimpan ini."); }
  const kunci = await kunciAes(dk);
  const isi = bacaIsi(new TextDecoder().decode(await crypto.subtle.decrypt({ name: "AES-GCM", iv: r.iv }, kunci, r.ct)));
  let k: KunciPeti = { kunci, dk, pin: await kunciDenganPin(dk, pinBaru), kod: r.kod, pulih: r.pulih };
  k = (await tambahPemulihan(k)) || k; // kunci pemulihan baharu; yang lama kekal sah jika pendaftaran gagal
  await simpanPeti(uid, k, isi);
  return { isi, k };
}
/** Pulihkan dengan kod pemulihan, tetapkan PIN baharu dan jana kod pemulihan baharu (kod lama sudah digunakan). */
export async function pulihDenganKod(uid: string, kod: string, pinBaru: string): Promise<{ isi: IsiPeti; k: KunciPeti; kodBaru: string }> {
  const r = await idb<Rekod | undefined>("readonly", (s) => s.get(uid));
  if (!r || r.v !== 2 || !r.kod) throw new Error("Data tersimpan ini tiada kod pemulihan.");
  let dk: ArrayBuffer;
  try { dk = await buka(await terbitKunci(normalKod(kod), r.kod.salt), r.kod); } catch { throw new Error("Kod pemulihan salah."); }
  const kunci = await kunciAes(dk);
  const isi = bacaIsi(new TextDecoder().decode(await crypto.subtle.decrypt({ name: "AES-GCM", iv: r.iv }, kunci, r.ct)));
  const asas: KunciPeti = { kunci, dk, pin: await kunciDenganPin(dk, pinBaru), pulih: r.pulih };
  const { k, kod: kodBaru } = await janaKodPemulihan(asas);
  await simpanPeti(uid, k, isi);
  return { isi, k, kodBaru };
}
export async function padamPeti(uid: string) {
  await idb("readwrite", (s) => s.delete(uid));
}
