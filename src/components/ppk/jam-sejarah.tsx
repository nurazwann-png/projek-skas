"use client";

// Impak & Trend: jam latihan ke arah sasaran 40 jam setahun (Pekeliling MyKOMPETENSI 2026)
import { useMemo } from "react";
import { Card, TajukBahagian } from "@/components/tremor/ui";
import type { Hasil } from "@/lib/ppk/enjin";
import { jamKursus } from "@/lib/ppk/kpm";
import type { Kehadiran, RancanganPol } from "@/lib/ppk/stor";
import { Info } from "./fahami";

const SASARAN_JAM = 40;

export function JamLatihan({ hasil, kehadiran, rancangan }: { hasil: Hasil; kehadiran: Kehadiran; rancangan: RancanganPol }) {
  const { kumpulan, purata, adaRekod } = useMemo(() => {
    const jam = hasil.guru.map((g) => hasil.domain.reduce((a, d) => a + (kehadiran[d.nama]?.[g.id] ? jamKursus(rancangan[d.nama] || {}) : 0), 0));
    const k = [
      { label: "Belum ada rekod (0 jam)", n: jam.filter((j) => j === 0).length, warna: "bg-slate-300" },
      { label: "1 – 19 jam", n: jam.filter((j) => j > 0 && j < 20).length, warna: "bg-rose-500" },
      { label: "20 – 39 jam", n: jam.filter((j) => j >= 20 && j < SASARAN_JAM).length, warna: "bg-amber-500" },
      { label: `${SASARAN_JAM} jam atau lebih`, n: jam.filter((j) => j >= SASARAN_JAM).length, warna: "bg-emerald-500" },
    ];
    const ada = jam.filter((j) => j > 0);
    return { kumpulan: k, purata: ada.length ? Math.round(ada.reduce((a, j) => a + j, 0) / ada.length) : 0, adaRekod: ada.length };
  }, [hasil, kehadiran, rancangan]);
  const jumlah = hasil.guru.length || 1;
  return (
    <Card>
      <TajukBahagian tajuk="Jam latihan guru (sasaran 40 jam setahun)" info={<Info teks="Pekeliling Perkhidmatan KPM Bil. 1/2026 (MyKOMPETENSI): setiap pegawai perlu mengikuti program pembangunan kompetensi sekurang-kurangnya 40 jam setahun. Di sini hanya kursus POL yang direkod kehadirannya dalam app ini dikira; jam setiap kursus ditetapkan dalam perancangan kursus (lalai 6 jam sehari)." label="40 jam" />}
        sub={adaRekod ? `${adaRekod} guru mempunyai rekod kehadiran; purata ${purata} jam bagi mereka.` : "Belum ada rekod kehadiran kursus. Tandakan kehadiran di Penjana POL atau import daripada SPLKPM di bawah."} />
      <div className="mt-4 flex h-3 w-full overflow-hidden rounded-full bg-slate-100" role="img" aria-label={kumpulan.map((k) => `${k.label}: ${k.n} guru`).join("; ")}>
        {kumpulan.map((k) => k.n > 0 && <div key={k.label} className={k.warna} style={{ width: `${(k.n / jumlah) * 100}%` }} />)}
      </div>
      <ul className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
        {kumpulan.map((k) => (
          <li key={k.label} className="flex items-center gap-2 rounded-lg bg-slate-50 px-3 py-2 text-sm ring-1 ring-slate-200 ring-inset">
            <span className={`size-2.5 shrink-0 rounded-full ${k.warna}`} aria-hidden />
            <span className="min-w-0 flex-1 text-slate-600">{k.label}</span>
            <b className="tabular-nums">{k.n}</b>
          </li>
        ))}
      </ul>
      <p className="mt-2 text-xs text-slate-500">Guru dalam data semasa{hasil.domain.length < 7 ? " (sektor anda)" : ""}: {hasil.guru.length}. Latihan di luar POL daerah (contoh kursus JPN atau dalam talian) tidak termasuk.</p>
    </Card>
  );
}
