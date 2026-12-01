"use client";

// Komponen reka bentuk Analisis PPK (gaya SaaS korporat): lencana tahap, kad KPI dan bar kemajuan.
import { ArrowDownRight, ArrowUpRight, Minus } from "lucide-react";
import type { ReactNode } from "react";
import type { Guru, Sekolah } from "@/lib/ppk/enjin";
import type { Peraturan } from "@/lib/ppk/jenis";
import { cn } from "@/lib/utils";

/* ── Tahap keutamaan: Kritikal / Sederhana / Optimum ── */
export type Tahap = "kritikal" | "sederhana" | "optimum";
export const JULAT_SEDERHANA = 15; // mata di bawah ambang masih dikira "sederhana"
export const tahapSkor = (skor: number | null | undefined, ambang: number): Tahap =>
  skor == null ? "optimum" : skor >= ambang ? "kritikal" : skor >= ambang - JULAT_SEDERHANA ? "sederhana" : "optimum";
export function tahapGuru(g: Guru, p: Peraturan): Tahap {
  if (g.kritikal.length) return "kritikal";
  return p.domain.some((d) => tahapSkor(g.domain[d.id]?.skor, d.ambang) === "sederhana") ? "sederhana" : "optimum";
}
export const tahapSekolah = (s: Sekolah, p: Peraturan): Tahap =>
  s.pctKritikal >= p.ambangSekolah ? "kritikal" : s.pctKritikal >= p.ambangSekolah / 2 ? "sederhana" : "optimum";

const GAYA_TAHAP: Record<Tahap, { label: string; kelas: string; titik: string; bar: string }> = {
  kritikal: { label: "Kritikal", kelas: "bg-rose-50 text-rose-700 ring-rose-600/15", titik: "bg-rose-500", bar: "bg-rose-500" },
  sederhana: { label: "Sederhana", kelas: "bg-amber-50 text-amber-800 ring-amber-600/20", titik: "bg-amber-500", bar: "bg-amber-400" },
  optimum: { label: "Optimum", kelas: "bg-emerald-50 text-emerald-700 ring-emerald-600/15", titik: "bg-emerald-500", bar: "bg-emerald-500" },
};
export function LencanaTahap({ tahap, className }: { tahap: Tahap; className?: string }) {
  const g = GAYA_TAHAP[tahap];
  return <span className={cn("inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap ring-1 ring-inset", g.kelas, className)}><span aria-hidden className={cn("size-1.5 rounded-full", g.titik)} />{g.label}</span>;
}
export const warnaBarTahap = (t: Tahap) => GAYA_TAHAP[t].bar;

/* ── Kad KPI: angka besar, ikon minimalis, perbandingan dengan kitaran lepas ── */
export function KadKpi({ ikon, label, nilai, nota, info, banding }: {
  ikon: ReactNode; label: string; nilai: ReactNode; nota?: ReactNode; info?: ReactNode;
  // perubahan berbanding kitaran lepas; baik = arah yang diingini (contoh: kurang guru kritikal)
  banding?: { teks: string; arah: "naik" | "turun" | "sama"; baik: boolean } | null;
}) {
  return (
    <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-5">
      <div className="flex items-start justify-between gap-3">
        <span className="flex items-center gap-1 text-sm font-medium text-slate-500">{label}{info}</span>
        <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-[#1E40AF]/[0.08] text-[#1E40AF]" aria-hidden>{ikon}</span>
      </div>
      <div className="text-3xl leading-none font-semibold tracking-tight text-slate-900 tabular-nums">{nilai}</div>
      <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
        {banding && (
          <span className={cn("inline-flex items-center gap-0.5 rounded-full px-1.5 py-0.5 font-medium",
            banding.arah === "sama" ? "bg-slate-100 text-slate-600" : banding.baik ? "bg-emerald-50 text-emerald-700" : "bg-rose-50 text-rose-700")}>
            {banding.arah === "naik" ? <ArrowUpRight className="size-3.5" aria-hidden /> : banding.arah === "turun" ? <ArrowDownRight className="size-3.5" aria-hidden /> : <Minus className="size-3.5" aria-hidden />}
            {banding.teks}
          </span>
        )}
        {nota && <span>{nota}</span>}
      </div>
    </div>
  );
}
// Bandingkan nilai semasa dengan kitaran lepas (lebihRendahBaik: contohnya bilangan guru kritikal)
export function bandingKitaran(semasa: number, lepas: number | null | undefined, label: string, lebihRendahBaik = true) {
  if (lepas == null) return null;
  const d = semasa - lepas;
  return { teks: `${d > 0 ? "+" : ""}${d} berbanding ${label}`, arah: d > 0 ? "naik" as const : d < 0 ? "turun" as const : "sama" as const, baik: d === 0 ? true : lebihRendahBaik ? d < 0 : d > 0 };
}

/* ── Bar kemajuan dengan penanda ambang ── */
export function BarKemajuan({ nilai, ambang, tahap, label }: { nilai: number | null; ambang?: number; tahap?: Tahap; label: string }) {
  const v = nilai == null ? 0 : Math.max(0, Math.min(100, nilai));
  return (
    <div className="relative h-2 w-full overflow-visible rounded-full bg-slate-100" role="img" aria-label={`${label}: ${nilai ?? "tiada data"}${ambang != null ? `, ambang ${ambang}` : ""}`}>
      <div className={cn("h-full rounded-full", tahap ? warnaBarTahap(tahap) : "bg-[#1E40AF]")} style={{ width: `${v}%` }} />
      {ambang != null && <span aria-hidden className="absolute -top-1 h-4 w-0.5 rounded bg-slate-700" style={{ left: `calc(${ambang}% - 1px)` }} title={`Ambang ${ambang}`} />}
    </div>
  );
}
