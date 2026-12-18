// Storan Analisis PPK.
// (a) Tetapan kongsi tanpa data individu (peraturan, versi, skop pegawai, perancangan POL, agregat kitaran):
//     ditulis ke localStorage dan disegerak ke pelayan oleh ppd-segerak.js (Admin Analisis PPK sahaja).
// (b) Peti tempatan: data 7 set, kehadiran kursus dan snapshot kitaran individu, DISULITKAN dengan PIN
//     (PBKDF2 + AES-GCM) dan disimpan dalam IndexedDB pelayar ini sahaja. Tidak pernah dihantar ke pelayan.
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
type Rekod = { salt: ArrayBuffer; iv: ArrayBuffer; ct: ArrayBuffer; t: number };

async function terbitKunci(pin: string, salt: ArrayBuffer) {
  const asas = await crypto.subtle.importKey("raw", new TextEncoder().encode(pin), "PBKDF2", false, ["deriveKey"]);
  return crypto.subtle.deriveKey({ name: "PBKDF2", salt, iterations: 250_000, hash: "SHA-256" }, asas, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
}
export interface KunciPeti { kunci: CryptoKey; salt: ArrayBuffer }

export async function infoPeti(uid: string): Promise<{ t: number } | null> {
  try {
    const r = await idb<Rekod | undefined>("readonly", (s) => s.get(uid));
    return r ? { t: r.t } : null;
  } catch {
    return null;
  }
}
export async function kunciBaharu(pin: string): Promise<KunciPeti> {
  const salt = crypto.getRandomValues(new Uint8Array(16)).buffer;
  return { kunci: await terbitKunci(pin, salt), salt };
}
export async function simpanPeti(uid: string, k: KunciPeti, isi: IsiPeti) {
  const iv = crypto.getRandomValues(new Uint8Array(12)).buffer;
  const ct = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, k.kunci, new TextEncoder().encode(JSON.stringify(isi)));
  await idb("readwrite", (s) => s.put({ salt: k.salt, iv, ct, t: Date.now() } satisfies Rekod, uid));
}
export async function bukaPeti(uid: string, pin: string): Promise<{ isi: IsiPeti; k: KunciPeti }> {
  const r = await idb<Rekod | undefined>("readonly", (s) => s.get(uid));
  if (!r) throw new Error("Tiada data tersimpan dalam pelayar ini.");
  const kunci = await terbitKunci(pin, r.salt);
  try {
    const teks = new TextDecoder().decode(await crypto.subtle.decrypt({ name: "AES-GCM", iv: r.iv }, kunci, r.ct));
    const isi = JSON.parse(teks) as IsiPeti;
    return { isi: { data: isi.data || {}, kehadiran: isi.kehadiran || {}, snapshot: isi.snapshot || [] }, k: { kunci, salt: r.salt } };
  } catch {
    throw new Error("PIN salah.");
  }
}
export async function padamPeti(uid: string) {
  await idb("readwrite", (s) => s.delete(uid));
}
