"use client";

// Tetapan Peperiksaan (Admin SPM): peperiksaan semasa dan tempoh pengisian markah. Digunakan oleh kad Fokus Semasa
// dashboard, Tugasan Saya guru, amaran pengisian, Analitik SPM dan Pembantu AI. Disimpan dalam ppd_spm_tetapan.
import { CalendarCog } from "lucide-react";
import { useState } from "react";
import { Button, Input, Label, Modal, Select } from "@/components/tremor/ui";
import type { PPDDataApi, UjianKey } from "@/lib/portal/stor";

const LABEL: Record<UjianKey, string> = { ar1: "AR1 (Ujian Pertengahan Tahun)", ar2: "AR2 (Ujian Akhir Tahun)", percubaan: "Percubaan SPM" };
const fmt = (t: string) => new Date(`${t}T00:00:00`).toLocaleDateString("ms-MY", { day: "numeric", month: "long", year: "numeric" });

export function ButangTetapanPeperiksaan({ data, pengguna, selepas }: { data: PPDDataApi; pengguna: { id: string; nama: string }; selepas: (mesej: string) => void }) {
  const [buka, setBuka] = useState(false);
  const pe = data.PEPERIKSAAN_SEMASA;
  const [borang, setBorang] = useState({ key: pe.key, tahun: String(pe.tahun || pe.tarikhAkhir.slice(0, 4)), buka: pe.buka, tarikhAkhir: pe.tarikhAkhir });
  const [ralat, setRalat] = useState("");
  const tempoh = data.tempohPeperiksaan?.();

  const mula = () => {
    const p = data.PEPERIKSAAN_SEMASA;
    setBorang({ key: p.key, tahun: String(p.tahun || p.tarikhAkhir.slice(0, 4)), buka: p.buka, tarikhAkhir: p.tarikhAkhir });
    setRalat(""); setBuka(true);
  };
  const simpan = () => {
    const tahun = Number(borang.tahun);
    if (!Number.isInteger(tahun) || tahun < 2024 || tahun > 2100) return setRalat("Tahun tidak sah.");
    if (!borang.buka || !borang.tarikhAkhir) return setRalat("Isi tarikh buka dan tarikh akhir.");
    if (borang.tarikhAkhir < borang.buka) return setRalat("Tarikh akhir mesti selepas tarikh buka.");
    const ok = data.spm.saveTetapan?.({ peperiksaan: { key: borang.key, tahun, buka: borang.buka, tarikhAkhir: borang.tarikhAkhir }, oleh: pengguna.id, t: Date.now() });
    if (!ok) return setRalat("Tetapan tidak dapat disimpan. Cuba lagi.");
    const label = `${LABEL[borang.key].replace(/ \(.*\)/, "")} ${tahun}`;
    // Umumkan di kad Pengumuman dashboard (semua pengguna SPM)
    data.umumkan?.({
      id: "auto_spm_peperiksaan", tag: "SPM", app: "spm", url: "/spm", tarikhAkhir: borang.tarikhAkhir, dari: `Admin SPM · ${pengguna.nama}`,
      teks: `Pengisian markah ${label} dibuka mulai ${fmt(borang.buka)}. Tarikh akhir ${fmt(borang.tarikhAkhir)}.`,
    });
    setBuka(false);
    selepas(`Peperiksaan semasa ditetapkan: ${label}.`);
  };

  return (
    <>
      <button type="button" data-tetapan-peperiksaan onClick={mula} title={`Peperiksaan semasa: ${pe.label}${tempoh === "tamat" ? " (tempoh tamat)" : tempoh === "belum" ? " (belum dibuka)" : ""}`}
        className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#13406e]">
        <CalendarCog className="size-4" aria-hidden /> <span className="sr-only sm:not-sr-only">Peperiksaan</span>
        {tempoh === "tamat" && <span className="size-2 rounded-full bg-amber-500" aria-label="Tempoh tamat" />}
      </button>
      <Modal buka={buka} tutup={() => setBuka(false)} tajuk="Tetapan Peperiksaan Semasa" lebar="max-w-lg"
        sub="Peperiksaan yang markahnya sedang diisi oleh guru. Dipaparkan dalam Fokus Semasa dashboard, Tugasan Saya guru dan amaran pengisian.">
        <div className="grid gap-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div><Label htmlFor="tp-key">Peperiksaan</Label>
              <Select id="tp-key" value={borang.key} onChange={(e) => setBorang({ ...borang, key: e.target.value as UjianKey })}>
                {(Object.keys(LABEL) as UjianKey[]).map((k) => <option key={k} value={k}>{LABEL[k]}</option>)}
              </Select></div>
            <div><Label htmlFor="tp-tahun">Tahun</Label><Input id="tp-tahun" type="number" min={2024} max={2100} value={borang.tahun} onChange={(e) => setBorang({ ...borang, tahun: e.target.value })} /></div>
            <div><Label htmlFor="tp-buka">Pengisian dibuka</Label><Input id="tp-buka" type="date" value={borang.buka} onChange={(e) => setBorang({ ...borang, buka: e.target.value })} /></div>
            <div><Label htmlFor="tp-akhir">Tarikh akhir</Label><Input id="tp-akhir" type="date" value={borang.tarikhAkhir} onChange={(e) => setBorang({ ...borang, tarikhAkhir: e.target.value })} /></div>
          </div>
          <p className="text-xs text-slate-500">Selepas tarikh akhir, pengisian dipaparkan sebagai lewat selama {data.LEWAT_HARI ?? 7} hari, kemudian disembunyikan daripada dashboard sehingga peperiksaan seterusnya ditetapkan. Markah yang telah diisi tidak terjejas.</p>
          {ralat && <p className="text-sm font-semibold text-red-700" role="alert">{ralat}</p>}
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setBuka(false)}>Batal</Button>
            <Button onClick={simpan}>Simpan &amp; umumkan</Button>
          </div>
        </div>
      </Modal>
    </>
  );
}
