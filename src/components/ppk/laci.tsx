"use client";

// Panel sisi (slide-over) profil guru atau sekolah: pecahan skor setiap sumber data dalam bar kemajuan,
// skor domain berbanding ambang, dan nota justifikasi peraturan JPN. Dibuka dengan mengklik nama dalam jadual.
import * as Dialog from "@radix-ui/react-dialog";
import { FileText, School, UserRound, X } from "lucide-react";
import { createContext, useContext, type ReactNode } from "react";
import { notaGuru, notaSekolah, type Hasil } from "@/lib/ppk/enjin";
import { PETUNJUK, type Peraturan, type PetunjukId } from "@/lib/ppk/jenis";
import { BarKemajuan, LencanaTahap, tahapGuru, tahapSekolah, tahapSkor } from "./reka";

export type Sasaran = { jenis: "guru"; id: string } | { jenis: "sekolah"; kod: string } | null;
type Laci = { buka: (s: Sasaran) => void };
const LaciKonteks = createContext<Laci>({ buka: () => {} });
export const useLaci = () => useContext(LaciKonteks);
export const LaciPembekal = ({ buka, children }: { buka: (s: Sasaran) => void; children: ReactNode }) => <LaciKonteks.Provider value={{ buka }}>{children}</LaciKonteks.Provider>;

// Pautan nama yang membuka profil
export function NamaPautan({ sasaran, children, className }: { sasaran: Sasaran; children: ReactNode; className?: string }) {
  const { buka } = useLaci();
  return <button type="button" onClick={() => buka(sasaran)} className={`text-left font-medium text-slate-900 underline-offset-2 hover:text-[#1E40AF] hover:underline focus-visible:outline-2 focus-visible:outline-[#1E40AF] ${className || ""}`}>{children}</button>;
}

const SUMBER: Record<PetunjukId, string> = { pdpc: "Pencerapan PdPc", persepsi: "SSKD / SGMy + SK@S Std 4", inflasi: "PBD + SPM / UPDLP", dlp: "UPDLP", std52: "SK@S Standard 5 (5.2)", std53: "SK@S Standard 5 (5.3)", std54: "SK@S Standard 5 (5.4)", p541: "SK@S 5.4.1", p542: "SK@S 5.4.2" };

function Bahagian({ tajuk, children }: { tajuk: string; children: ReactNode }) {
  return <section className="space-y-3"><h3 className="text-xs font-semibold tracking-wide text-slate-500 uppercase">{tajuk}</h3>{children}</section>;
}

export function LaciProfil({ sasaran, tutup, hasil, peraturan, versi, samar }: { sasaran: Sasaran; tutup: () => void; hasil: Hasil | null; peraturan: Peraturan | null; versi: number | null; samar: boolean }) {
  const guru = sasaran?.jenis === "guru" && hasil ? hasil.guru.find((g) => g.id === sasaran.id) : undefined;
  const sekolah = sasaran?.jenis === "sekolah" && hasil ? hasil.sekolah.find((s) => s.kod === sasaran.kod) : undefined;
  const ada = !!peraturan && (!!guru || !!sekolah);
  return (
    <Dialog.Root open={ada} onOpenChange={(o) => !o && tutup()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[70] bg-slate-900/30 backdrop-blur-[1px]" />
        <Dialog.Content className="fixed inset-y-0 right-0 z-[71] flex w-full max-w-xl flex-col bg-white shadow-2xl outline-none data-[state=open]:animate-[laci-masuk_.22s_ease-out]" style={{ fontFamily: "var(--ppd-font, inherit)" }}>
          <style>{"@keyframes laci-masuk{from{transform:translateX(24px);opacity:.4}to{transform:none;opacity:1}}"}</style>
          {ada && guru && peraturan && (() => {
            const t = tahapGuru(guru, peraturan);
            const petunjuk = Object.entries(guru.petunjuk) as [PetunjukId, { nilai: number; butiran: string }][];
            return (
              <>
                <header className="flex items-start justify-between gap-4 border-b border-slate-200 px-6 py-5">
                  <div className="flex min-w-0 items-start gap-3">
                    <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-[#1E40AF]/[0.08] text-[#1E40AF]"><UserRound className="size-5" aria-hidden /></span>
                    <div className="min-w-0">
                      <Dialog.Title className="truncate text-lg font-semibold text-slate-900">{samar ? "Guru (disembunyikan)" : guru.nama || guru.id}</Dialog.Title>
                      <Dialog.Description className="mt-0.5 text-sm text-slate-500">{samar ? "" : `${guru.id} · `}{guru.sekolah} · {guru.panitia || "–"}{guru.subjek ? ` · ${guru.subjek}` : ""}</Dialog.Description>
                      <div className="mt-2 flex flex-wrap items-center gap-2"><LencanaTahap tahap={t} />{guru.peranan.map((p) => <span key={p} className="rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-600">{p}</span>)}</div>
                    </div>
                  </div>
                  <Dialog.Close className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900" aria-label="Tutup"><X className="size-5" aria-hidden /></Dialog.Close>
                </header>
                <div className="flex-1 space-y-7 overflow-y-auto px-6 py-6">
                  <div className="grid grid-cols-3 gap-3">
                    {[["Skor keutamaan", guru.keutamaan ?? "–"], ["Skor PdPc", guru.pdpc ?? "–"], ["Domain kritikal", guru.kritikal.length]].map(([l, v]) => (
                      <div key={l as string} className="rounded-xl bg-slate-50 p-3"><div className="text-xs text-slate-500">{l}</div><div className="mt-1 text-2xl font-semibold text-slate-900 tabular-nums">{v}</div></div>
                    ))}
                  </div>

                  <Bahagian tajuk={`Pecahan skor ikut sumber data (${petunjuk.length})`}>
                    <p className="text-xs text-slate-500">Nilai keperluan 0–100 bagi setiap petunjuk; lebih tinggi bermaksud lebih perlu latihan.</p>
                    <ul className="space-y-3.5">
                      {petunjuk.map(([pid, v]) => (
                        <li key={pid}>
                          <div className="mb-1.5 flex items-baseline justify-between gap-3 text-sm"><span className="font-medium text-slate-800">{PETUNJUK[pid].label}</span><span className="font-semibold text-slate-900 tabular-nums">{Math.round(v.nilai)}</span></div>
                          <BarKemajuan nilai={v.nilai} label={PETUNJUK[pid].label} tahap={v.nilai >= 60 ? "kritikal" : v.nilai >= 40 ? "sederhana" : "optimum"} />
                          <p className="mt-1 text-xs text-slate-500">{SUMBER[pid]} · {v.butiran}</p>
                        </li>
                      ))}
                      {!petunjuk.length && <li className="text-sm text-slate-500">Tiada petunjuk tersedia bagi guru ini.</li>}
                    </ul>
                  </Bahagian>

                  <Bahagian tajuk="Skor domain berbanding ambang">
                    <ul className="space-y-3.5">
                      {peraturan.domain.filter((d) => guru.domain[d.id]?.skor != null).map((d) => {
                        const s = guru.domain[d.id].skor!;
                        return (
                          <li key={d.id}>
                            <div className="mb-1.5 flex items-baseline justify-between gap-3 text-sm"><span className="font-medium text-slate-800">{d.nama}</span><span className="flex items-center gap-2"><LencanaTahap tahap={tahapSkor(s, d.ambang)} /><span className="font-semibold tabular-nums">{s}</span></span></div>
                            <BarKemajuan nilai={s} ambang={d.ambang} tahap={tahapSkor(s, d.ambang)} label={d.nama} />
                          </li>
                        );
                      })}
                    </ul>
                    <p className="text-xs text-slate-500">Garis menegak = ambang kritikal dalam peraturan.</p>
                  </Bahagian>

                  <section className="rounded-xl border border-[#1E40AF]/20 bg-[#1E40AF]/[0.04] p-4">
                    <h3 className="flex items-center gap-2 text-sm font-semibold text-[#1E40AF]"><FileText className="size-4" aria-hidden /> Nota justifikasi peraturan JPN{versi ? ` (v${versi})` : ""}</h3>
                    <ul className="mt-2 space-y-2 text-sm leading-relaxed text-slate-700">{notaGuru(guru, peraturan).map((n, i) => <li key={i}>{n}</li>)}</ul>
                  </section>
                </div>
              </>
            );
          })()}
          {ada && sekolah && peraturan && hasil && (() => {
            const t = tahapSekolah(sekolah, peraturan);
            const guruSek = hasil.guru.filter((g) => g.kod === sekolah.kod).sort((a, b) => (b.keutamaan ?? 0) - (a.keutamaan ?? 0));
            const std = [["SK@S Standard 4 (purata)", sekolah.std4], ["5.1 Akademik", sekolah.std5.s1], ["5.2 Kokurikulum", sekolah.std5.s2], ["5.3 Sahsiah", sekolah.std5.s3], ["5.4 Nilai & Perpaduan", sekolah.std5.s4], ["Purata PdPc guru", sekolah.purataPdpc]] as const;
            return (
              <>
                <header className="flex items-start justify-between gap-4 border-b border-slate-200 px-6 py-5">
                  <div className="flex min-w-0 items-start gap-3">
                    <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-[#1E40AF]/[0.08] text-[#1E40AF]"><School className="size-5" aria-hidden /></span>
                    <div className="min-w-0">
                      <Dialog.Title className="truncate text-lg font-semibold text-slate-900">{sekolah.nama}</Dialog.Title>
                      <Dialog.Description className="mt-0.5 text-sm text-slate-500">{sekolah.kod} · {sekolah.bilGuru} guru dianalisis</Dialog.Description>
                      <div className="mt-2"><LencanaTahap tahap={t} /></div>
                    </div>
                  </div>
                  <Dialog.Close className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900" aria-label="Tutup"><X className="size-5" aria-hidden /></Dialog.Close>
                </header>
                <div className="flex-1 space-y-7 overflow-y-auto px-6 py-6">
                  <div className="grid grid-cols-3 gap-3">
                    {[["Guru kritikal", `${sekolah.pctKritikal}%`], ["Guru", sekolah.bilGuru], ["Purata PdPc", sekolah.purataPdpc ?? "–"]].map(([l, v]) => (
                      <div key={l as string} className="rounded-xl bg-slate-50 p-3"><div className="text-xs text-slate-500">{l}</div><div className="mt-1 text-2xl font-semibold text-slate-900 tabular-nums">{v}</div></div>
                    ))}
                  </div>
                  <Bahagian tajuk="Skor sekolah ikut sumber data">
                    <ul className="space-y-3.5">
                      {std.map(([l, v]) => (
                        <li key={l}>
                          <div className="mb-1.5 flex justify-between text-sm"><span className="font-medium text-slate-800">{l}</span><span className="font-semibold tabular-nums">{v ?? "–"}</span></div>
                          <BarKemajuan nilai={v} label={l} tahap={v == null ? undefined : v < 50 ? "kritikal" : v < 65 ? "sederhana" : "optimum"} />
                        </li>
                      ))}
                    </ul>
                    <p className="text-xs text-slate-500">Skor 0–100; lebih tinggi lebih baik.</p>
                  </Bahagian>
                  <Bahagian tajuk="% guru kritikal ikut domain">
                    <ul className="space-y-3.5">
                      {peraturan.domain.map((d) => (
                        <li key={d.id}>
                          <div className="mb-1.5 flex justify-between text-sm"><span className="font-medium text-slate-800">{d.nama}</span><span className="font-semibold tabular-nums">{sekolah.pctDomain[d.id] ?? 0}% · {sekolah.bilDomain[d.id] ?? 0} guru</span></div>
                          <BarKemajuan nilai={sekolah.pctDomain[d.id] ?? 0} ambang={peraturan.ambangSekolah} tahap={(sekolah.pctDomain[d.id] ?? 0) >= peraturan.ambangSekolah ? "kritikal" : (sekolah.pctDomain[d.id] ?? 0) >= peraturan.ambangSekolah / 2 ? "sederhana" : "optimum"} label={d.nama} />
                        </li>
                      ))}
                    </ul>
                  </Bahagian>
                  {!samar && guruSek.length > 0 && (
                    <Bahagian tajuk="Guru paling memerlukan latihan">
                      <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200">
                        {guruSek.slice(0, 8).map((g) => (
                          <li key={g.id} className="flex items-center justify-between gap-3 px-3 py-2 text-sm">
                            <span className="min-w-0 truncate"><b className="font-medium">{g.nama || g.id}</b> <span className="text-slate-500">· {g.panitia}</span></span>
                            <span className="flex shrink-0 items-center gap-2"><LencanaTahap tahap={tahapGuru(g, peraturan)} /><span className="w-10 text-right tabular-nums">{g.keutamaan ?? "–"}</span></span>
                          </li>
                        ))}
                      </ul>
                    </Bahagian>
                  )}
                  <section className="rounded-xl border border-[#1E40AF]/20 bg-[#1E40AF]/[0.04] p-4">
                    <h3 className="flex items-center gap-2 text-sm font-semibold text-[#1E40AF]"><FileText className="size-4" aria-hidden /> Nota justifikasi peraturan JPN{versi ? ` (v${versi})` : ""}</h3>
                    <p className="mt-2 text-sm leading-relaxed text-slate-700">{notaSekolah(sekolah, peraturan)}</p>
                  </section>
                </div>
              </>
            );
          })()}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
