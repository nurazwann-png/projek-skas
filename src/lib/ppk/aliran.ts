// Aliran status Latihan Saya. Tanpa import supaya pelayan (src/lib/pelayan/stor.ts) boleh menyemak peralihan yang sama.
export type Aliran = "draf" | "dihantar" | "dipulangkan" | "diluluskan" | "dilaksana" | "selesai";
export const SEMUA_ALIRAN: Aliran[] = ["draf", "dihantar", "dipulangkan", "diluluskan", "dilaksana", "selesai"];

// Pemilik: draf ↔ dihantar; dipulangkan/diluluskan → draf atau dihantar (pindaan perlu kelulusan semula);
// diluluskan → dilaksana → selesai. Admin Analisis PPK: semua peralihan, termasuk lulus dan pulangkan.
const PEMILIK: Record<Aliran | "baru", Aliran[]> = {
  baru: ["draf", "dihantar"],
  draf: ["draf", "dihantar"],
  dihantar: ["draf", "dihantar"],
  dipulangkan: ["dipulangkan", "draf", "dihantar"],
  diluluskan: ["diluluskan", "draf", "dihantar", "dilaksana"],
  dilaksana: ["dilaksana", "selesai"],
  selesai: ["selesai"],
};
export const bolehPeralihan = (dari: Aliran | undefined, ke: Aliran, admin: boolean) => SEMUA_ALIRAN.includes(ke) && (admin || PEMILIK[dari || "baru"].includes(ke));
export const bolehPadam = (l: { aliran: Aliran }, admin: boolean) => admin || ["draf", "dihantar", "dipulangkan"].includes(l.aliran);
export const bolehUbahIsi = (l: { aliran: Aliran }, admin: boolean) => admin || ["draf", "dipulangkan"].includes(l.aliran);

// Cap kandungan latihan untuk Semakan AI: semakan dianggap lapuk apabila mana-mana medan yang disemak berubah.
// Di sini (tanpa import) supaya pelayan boleh mengesahkan bahawa latihan dihantar dengan semakan terkini.
export interface IsiCap {
  tajukPpk?: string; kpm?: unknown; domainId?: string; kaedah?: string; peringkat?: string; jenisPk?: string; justifikasi?: string;
  sasaran?: string; output?: string; outcome?: string; impak?: string; tarikh?: string; tarikhTamat?: string; peserta?: number;
}
// JSON dengan kunci tersusun: nilai yang disimpan sebagai JSONB kembali dengan susunan kunci berbeza
export function kanon(v: unknown): string {
  if (Array.isArray(v)) return `[${v.map(kanon).join(",")}]`;
  if (v && typeof v === "object") return `{${Object.keys(v).sort().filter((k) => (v as Record<string, unknown>)[k] !== undefined).map((k) => `${JSON.stringify(k)}:${kanon((v as Record<string, unknown>)[k])}`).join(",")}}`;
  return JSON.stringify(v) ?? "null";
}
export function capLatihan(l: IsiCap) {
  const s = kanon([l.tajukPpk, l.kpm, l.domainId, l.kaedah, l.peringkat, l.jenisPk, l.justifikasi, l.sasaran, l.output, l.outcome, l.impak, l.tarikh, l.tarikhTamat, l.peserta]);
  let h = 5381;
  for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0;
  return (h >>> 0).toString(36);
}
