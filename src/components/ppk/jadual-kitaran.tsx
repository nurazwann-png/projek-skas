"use client";

// Jadual kitaran PPK: ditetapkan oleh Admin Analisis PPK (PIC PPD). Digunakan untuk tarikh akhir, had tarikh borang,
// amaran tarikh di luar tempoh, kalendar Rekod PPD, garis masa dan arahan AI.
import { CalendarCog, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { Button, Input, Label } from "@/components/tremor/ui";
import { fmtTarikhPanjang, JADUAL_LALAI, labelTempoh, sahJadual, type Jadual } from "@/lib/ppk/kpm";
import { hariLagi } from "@/lib/ppk/latihan";

export function JadualKitaran({ jadual, simpan, pengguna }: { jadual: Jadual; simpan: (j: Jadual) => void; pengguna: { id: string; nama: string } }) {
  const [sunting, setSunting] = useState<Jadual | null>(null);
  const hari = hariLagi(jadual.tarikhAkhir);
  if (!sunting) return (
    <section className="rounded-xl border border-slate-200 bg-white p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-base font-semibold text-slate-900"><CalendarCog className="size-5 text-[#1E40AF]" aria-hidden /> Jadual kitaran {jadual.label}</h2>
          <p className="mt-0.5 text-sm text-slate-500">Tarikh ini dipaparkan kepada semua pegawai dan digunakan untuk had tarikh borang serta amaran.{jadual.nama ? ` Dikemas kini oleh ${jadual.nama}${jadual.t ? `, ${new Date(jadual.t).toLocaleDateString("ms-MY")}` : ""}.` : " Nilai lalai daripada taklimat JPN."}</p>
        </div>
        <Button variant="secondary" onClick={() => setSunting(structuredClone(jadual))}>Ubah jadual</Button>
      </div>
      <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-3">
        <div className="rounded-lg bg-slate-50 p-3"><dt className="text-xs text-slate-500">Tarikh akhir hantar kepada JPN</dt><dd className="font-semibold text-slate-900">{fmtTarikhPanjang(jadual.tarikhAkhir)}</dd><dd className={`text-xs ${hari < 0 ? "text-slate-500" : hari <= 7 ? "text-rose-700" : "text-slate-500"}`}>{hari > 0 ? `${hari} hari lagi` : hari === 0 ? "Hari ini" : "Telah lepas"}</dd></div>
        <div className="rounded-lg bg-slate-50 p-3"><dt className="text-xs text-slate-500">Tempoh pelaksanaan kursus</dt><dd className="font-semibold text-slate-900">{labelTempoh(jadual.mula, jadual.tamat)}</dd><dd className="text-xs text-slate-500">{fmtTarikhPanjang(jadual.mula)} – {fmtTarikhPanjang(jadual.tamat)}</dd></div>
        <div className="rounded-lg bg-slate-50 p-3"><dt className="text-xs text-slate-500">Garis masa</dt><dd className="font-semibold text-slate-900">{jadual.langkah.length} langkah</dd><dd className="text-xs text-slate-500">Dipaparkan dalam Penjana POL</dd></div>
      </dl>
    </section>
  );

  const j = sunting;
  const set = (u: Partial<Jadual>) => setSunting({ ...j, ...u });
  const setLangkah = (i: number, u: Partial<Jadual["langkah"][number]>) => set({ langkah: j.langkah.map((x, k) => (k === i ? { ...x, ...u } : x)) });
  const ralat = [
    !j.label.trim() && "Label kitaran kosong.",
    !j.tarikhAkhir && "Tarikh akhir kosong.",
    (!j.mula || !j.tamat) && "Tempoh pelaksanaan tidak lengkap.",
    j.mula && j.tamat && j.tamat < j.mula && "Tarikh tamat pelaksanaan sebelum tarikh mula.",
    j.langkah.some((x) => !x.tajuk.trim() || !x.mula || !x.tamat || x.tamat < x.mula) && "Setiap langkah garis masa perlu tajuk dan tarikh yang sah.",
  ].filter(Boolean) as string[];
  return (
    <section className="rounded-xl border border-[#1E40AF]/30 bg-white p-5 ring-2 ring-[#1E40AF]/10">
      <h2 className="flex items-center gap-2 text-base font-semibold text-slate-900"><CalendarCog className="size-5 text-[#1E40AF]" aria-hidden /> Ubah jadual kitaran</h2>
      <div className="mt-4 grid gap-3 sm:grid-cols-4">
        <div><Label htmlFor="jd-label">Label kitaran</Label><Input id="jd-label" value={j.label} onChange={(e) => set({ label: e.target.value })} placeholder="PPK PPP 2028" /></div>
        <div><Label htmlFor="jd-akhir">Tarikh akhir hantar kepada JPN</Label><Input id="jd-akhir" type="date" value={j.tarikhAkhir} onChange={(e) => set({ tarikhAkhir: e.target.value })} /></div>
        <div><Label htmlFor="jd-mula">Pelaksanaan mula</Label><Input id="jd-mula" type="date" value={j.mula} onChange={(e) => set({ mula: e.target.value })} /></div>
        <div><Label htmlFor="jd-tamat">Pelaksanaan tamat</Label><Input id="jd-tamat" type="date" min={j.mula} value={j.tamat} onChange={(e) => set({ tamat: e.target.value })} /></div>
      </div>
      <h3 className="mt-5 mb-2 text-sm font-semibold text-slate-900">Garis masa</h3>
      <div className="space-y-2">
        {j.langkah.map((x, i) => (
          <div key={i} className="grid grid-cols-1 items-end gap-2 rounded-lg bg-slate-50 p-2 sm:grid-cols-[9rem_9rem_minmax(0,1fr)_minmax(0,1.4fr)_auto]">
            <div><Label htmlFor={`jl-m${i}`} className="text-xs">Mula</Label><Input id={`jl-m${i}`} type="date" value={x.mula} onChange={(e) => setLangkah(i, { mula: e.target.value, tamat: x.tamat < e.target.value ? e.target.value : x.tamat })} /></div>
            <div><Label htmlFor={`jl-t${i}`} className="text-xs">Tamat</Label><Input id={`jl-t${i}`} type="date" min={x.mula} value={x.tamat} onChange={(e) => setLangkah(i, { tamat: e.target.value })} /></div>
            <div><Label htmlFor={`jl-j${i}`} className="text-xs">Tajuk</Label><Input id={`jl-j${i}`} value={x.tajuk} onChange={(e) => setLangkah(i, { tajuk: e.target.value })} /></div>
            <div><Label htmlFor={`jl-k${i}`} className="text-xs">Keterangan</Label><Input id={`jl-k${i}`} value={x.ket} onChange={(e) => setLangkah(i, { ket: e.target.value })} /></div>
            <Button variant="ghost" onClick={() => set({ langkah: j.langkah.filter((_, k) => k !== i) })} aria-label={`Buang langkah ${x.tajuk}`}><Trash2 className="size-4" aria-hidden /></Button>
          </div>
        ))}
        <Button variant="secondary" onClick={() => { const akhir = j.langkah[j.langkah.length - 1]?.tamat || j.tamat; set({ langkah: [...j.langkah, { mula: akhir, tamat: akhir, tajuk: "", ket: "" }] }); }}><Plus className="size-4" aria-hidden /> Tambah langkah</Button>
      </div>
      {ralat.length > 0 && <ul className="mt-3 list-disc pl-5 text-xs text-rose-700">{ralat.map((r) => <li key={r}>{r}</li>)}</ul>}
      <div className="mt-4 flex flex-wrap justify-between gap-2">
        <Button variant="ghost" onClick={() => setSunting(structuredClone({ ...JADUAL_LALAI, label: j.label }))}>Set semula kepada lalai JPN</Button>
        <div className="flex gap-2">
          <Button variant="secondary" onClick={() => setSunting(null)}>Batal</Button>
          <Button disabled={ralat.length > 0} onClick={() => { simpan(sahJadual({ ...j, langkah: [...j.langkah].sort((a, b) => a.mula.localeCompare(b.mula)), oleh: pengguna.id, nama: pengguna.nama, t: Date.now() })); setSunting(null); }}>Simpan jadual</Button>
        </div>
      </div>
    </section>
  );
}
