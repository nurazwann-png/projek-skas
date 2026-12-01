// Semakan kualiti data sebelum analisis (tempatan): pendua, nilai luar julat, sel wajib kosong, guru tiada dalam set lain.
import { SET_DATA, type DataSet, type SetId } from "./jenis";

export interface IsuKualiti { set: SetId; tahap: "ralat" | "amaran"; teks: string; contoh: string[] }

const JULAT: Record<string, [number, number]> = {
  Skor_PdPc: [0, 100], SGM_D1: [0, 100], SGM_D2: [0, 100], SGM_D3: [0, 100], SGM_D4: [0, 100],
  Std4_1: [0, 100], Std4_2: [0, 100], Std4_3: [0, 100], Std4_4: [0, 100], Std4_5: [0, 100], Std4_6: [0, 100],
  Std5_1: [0, 100], Std5_2: [0, 100], Std5_3: [0, 100], Std5_4: [0, 100],
  Peratus_Lulus: [0, 100], Peratus_Cemerlang: [0, 100], Peratus_Menguasai: [0, 100], GPMP: [0, 10],
  TP1: [0, 500], TP2: [0, 500], TP3: [0, 500], TP4: [0, 500], TP5: [0, 500], TP6: [0, 500],
};
const KUNCI_PENDUA: Record<SetId, string[]> = { skas541: ["ID_Guru", "Program", "Peringkat"], skas542: ["Kod_Sekolah", "Program", "Peringkat"], pdpc: ["ID_Guru"], sskd: ["ID_Guru"], skas4: ["Kod_Sekolah"], skas5: ["Kod_Sekolah"], spm: ["Kod_Sekolah", "Subjek"], pbd: ["ID_Guru", "Subjek"], updlp: ["ID_Guru", "Subjek_DLP"] };

export function semakKualiti(data: DataSet): IsuKualiti[] {
  const isu: IsuKualiti[] = [];
  for (const t of SET_DATA) {
    const rows = data[t.id]?.baris;
    if (!rows?.length) continue;
    // Pendua
    const kira = new Map<string, number>();
    for (const r of rows) { const k = KUNCI_PENDUA[t.id].map((f) => (r[f] || "").trim().toUpperCase()).join(" · "); kira.set(k, (kira.get(k) || 0) + 1); }
    const dua = [...kira].filter(([, n]) => n > 1);
    // Set pencapaian (satu baris setiap pencapaian): ulangan mungkin rekod berganda, dikira sekali sahaja
    const pencapaian = t.id === "skas541" || t.id === "skas542";
    if (dua.length) isu.push({ set: t.id, tahap: pencapaian ? "amaran" : "ralat", teks: pencapaian ? `${dua.length} pencapaian (${KUNCI_PENDUA[t.id].join(" + ")}) berulang; kemungkinan rekod berganda, dikira sekali sahaja.` : `${dua.length} ${KUNCI_PENDUA[t.id].join(" + ")} berulang; hanya baris terakhir digunakan.`, contoh: dua.slice(0, 5).map(([k, n]) => `${k} (${n}×)`) });
    // Sel wajib kosong
    const kosong = rows.filter((r) => t.lajur.some((l) => !(r[l] || "").trim()));
    if (kosong.length) isu.push({ set: t.id, tahap: "amaran", teks: `${kosong.length} baris ada lajur wajib yang kosong.`, contoh: kosong.slice(0, 5).map((r) => r.ID_Guru || r.Kod_Sekolah || "(tiada ID)") });
    // Luar julat / bukan nombor
    const luar: string[] = [];
    for (const r of rows) for (const [l, [lo, hi]] of Object.entries(JULAT)) {
      if (!(l in r) || r[l] === "") continue;
      const n = parseFloat(String(r[l]).replace(",", ".").replace("%", ""));
      if (!Number.isFinite(n) || n < lo || n > hi) luar.push(`${r.ID_Guru || r.Kod_Sekolah}: ${l}=${r[l]}`);
    }
    if (luar.length) isu.push({ set: t.id, tahap: "ralat", teks: `${luar.length} nilai bukan nombor atau di luar julat sah; nilai itu diabaikan dalam pengiraan.`, contoh: luar.slice(0, 5) });
  }
  // Guru PdPc yang tiada dalam set guru lain
  const ids = new Set((data.pdpc?.baris || []).map((r) => (r.ID_Guru || "").toUpperCase()));
  for (const id of ["sskd", "pbd"] as const) {
    const ada = new Set((data[id]?.baris || []).map((r) => (r.ID_Guru || "").toUpperCase()));
    if (!ada.size) continue;
    const tiada = [...ids].filter((x) => x && !ada.has(x));
    if (tiada.length) isu.push({ set: id, tahap: "amaran", teks: `${tiada.length} guru dalam Pencerapan PdPc tiada dalam set ini; petunjuk berkaitan tidak dikira bagi mereka.`, contoh: tiada.slice(0, 5) });
  }
  return isu;
}
