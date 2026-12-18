// Panggilan bantuan AI Latihan Saya (pelayar). Hanya maklumat peringkat kursus dihantar.
import { SEKTOR } from "./jenis";
import { jadual, type KodKpm } from "./kpm";
import { tajukLatihan, type IsuAi, type Latihan, type PenduaAi } from "./latihan";

export class RalatAi extends Error { constructor(m: string, public tiadaAi = false) { super(m); } }

export async function panggilAi<T>(badan: Record<string, unknown>): Promise<T> {
  let r: Response;
  try {
    r = await fetch("/api/ai/ppk-latihan", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...badan, jadual: jadual() }) });
  } catch {
    throw new RalatAi("Tiada sambungan ke pelayan.", true);
  }
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new RalatAi(j.ralat || "AI tidak dapat dihubungi.", !!j.tiadaAi || r.status >= 500);
  return j as T;
}

export const dataAi = (l: Latihan, kod: KodKpm, kritikal?: number) => ({
  tajuk: l.tajukPpk || "", domain: l.domainNama || "", sektor: SEKTOR.find((s) => s.id === l.sektor)?.label || "", kod,
  kaedah: l.kaedah, peringkat: l.peringkat, jenisPk: l.jenisPk, status: l.status, justifikasi: l.justifikasi, sasaran: l.sasaran, output: l.output, outcome: l.outcome, impak: l.impak,
  tarikh: l.tarikh, tarikhTamat: l.tarikhTamat, peserta: l.peserta, tempat: l.tempat, kritikal,
  laporan: l.laporan && { ...l.laporan, dirancang: l.peserta, tarikh: [l.laporan.tarikhSebenar, l.laporan.tarikhTamatSebenar].filter(Boolean).join(" hingga ") },
});
export const lainAi = (semua: Latihan[], id: string) => semua.filter((x) => x.id !== id && x.aliran !== "draf" && x.aliran !== "dipulangkan").map((x) => ({
  id: x.id, tajuk: tajukLatihan(x), domain: x.domainNama || "", sektor: SEKTOR.find((s) => s.id === x.sektor)?.label || "",
  tarikh: x.tarikh ? `${x.tarikh}${x.tarikhTamat && x.tarikhTamat !== x.tarikh ? ` hingga ${x.tarikhTamat}` : ""}` : "", peserta: x.peserta,
}));

export interface HasilSemak { ringkasan: string; isu: IsuAi[]; pendua: PenduaAi[] }
export interface HasilCadang { fokus: string; km: string[]; teras: string[]; kaedah: string; peringkat: string; jenisPk: string; sebab: string; kluster: string }
export interface Opr { ringkasan: string; objektif: string[]; pencapaian: string[]; isu: string[]; cadangan: string[] }
