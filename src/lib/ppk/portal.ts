// Pautan terus kepada data portal (apabila sistem digunakan secara langsung): SK@S 5.4.1/5.4.2 dan Analitik SPM.
// Data dibaca daripada stor portal di pelayar ini dan ditukar kepada bentuk set PPK; tiada data dihantar ke pelayan.
import type { Kelas, Marks, Pengguna } from "@/lib/portal/stor";
import { gpsBagi, LULUS_MIN } from "@/lib/spm/analitik";
import type { Baris } from "./jenis";

export type RekodSkas = { kodSekolah?: string; program?: string; level?: string; tahap?: string; tarikh?: string; kategori?: string };
const LEVEL: Record<string, string> = { INT: "Antarabangsa", NAT: "Kebangsaan", NEG: "Negeri", BAH: "Bahagian", DAE: "Daerah", SKL: "Sekolah" };
const kunci = (v: unknown) => String(v ?? "").trim().toUpperCase();

// 5.4.1: rekod portal disimpan ikut id akaun portal. Guru dipautkan kepada ID_Guru dalam Pencerapan PdPc melalui emel
// (lajur Emel pilihan); jika tiada padanan, id akaun portal digunakan dan dilaporkan sebagai tidak dipadankan.
export function skas541DariPortal(rekod: Record<string, RekodSkas[]>, pengguna: Pengguna[], pdpc: Baris[]): { baris: Baris[]; dipadan: number; tanpaPadanan: number } {
  const ikutEmel = new Map(pdpc.filter((r) => r.Emel).map((r) => [r.Emel.trim().toLowerCase(), r.ID_Guru]));
  const akaun = new Map(pengguna.map((u) => [u.id, u]));
  const baris: Baris[] = [];
  let dipadan = 0, tanpaPadanan = 0;
  for (const [uid, senarai] of Object.entries(rekod)) {
    const u = akaun.get(uid);
    if (!u || !senarai?.length) continue;
    const id = ikutEmel.get(u.emel.toLowerCase());
    if (id) dipadan++; else tanpaPadanan++;
    for (const r of senarai) {
      baris.push({ ID_Guru: id || uid, Kod_Sekolah: kunci(r.kodSekolah || u.kodSekolah), Program: r.program || "", Peringkat: LEVEL[r.level || ""] || r.level || "", Tahap: r.tahap || "", Tarikh: r.tarikh || "" });
    }
  }
  return { baris, dipadan, tanpaPadanan };
}

export function skas542DariPortal(rekod: Record<string, RekodSkas[]>): Baris[] {
  return Object.entries(rekod).flatMap(([kod, senarai]) =>
    (senarai || []).map((r) => ({ Kod_Sekolah: kunci(kod), Program: r.program || "", Peringkat: LEVEL[r.level || ""] || r.level || "", Tahap: r.tahap || "", Kategori: r.kategori || "", Tarikh: r.tarikh || "" })));
}

// SPM: GPMP, % lulus dan % cemerlang (A+ hingga A-) setiap subjek setiap sekolah daripada markah terkini Analitik SPM
export function spmDariPortal(kelas: Kelas[], marks: Marks): Baris[] {
  const ikut = new Map<string, { kod: string; subjek: string; gps: number[]; lulus: number; cem: number }>();
  for (const k of kelas) {
    const kod = kunci(k.kodSekolah);
    if (!kod) continue;
    const kunciSub = `${kod}|${k.subjek}`;
    const x = ikut.get(kunciSub) || { kod, subjek: k.subjek, gps: [], lulus: 0, cem: 0 };
    for (const p of k.pelajar || []) {
      const m = marks[p.id];
      const v = m ? (typeof m.percubaan === "number" ? m.percubaan : typeof m.ar2 === "number" ? m.ar2 : typeof m.ar1 === "number" ? m.ar1 : null) : null;
      if (v == null) continue;
      x.gps.push(gpsBagi(v));
      if (v >= LULUS_MIN) x.lulus++;
      if (v >= 70) x.cem++;
    }
    ikut.set(kunciSub, x);
  }
  return [...ikut.values()].filter((x) => x.gps.length).map((x) => ({
    Kod_Sekolah: x.kod, Subjek: x.subjek,
    GPMP: (x.gps.reduce((a, b) => a + b, 0) / x.gps.length).toFixed(2),
    Peratus_Lulus: String(Math.round((x.lulus / x.gps.length) * 100)),
    Peratus_Cemerlang: String(Math.round((x.cem / x.gps.length) * 100)),
  }));
}
