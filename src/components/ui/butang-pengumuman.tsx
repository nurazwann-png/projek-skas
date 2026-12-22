"use client";

// Butang "Pengumuman" untuk Admin aplikasi: membuka borang bersama (public/assets/ppd-umum.js) yang menerbitkan
// pengumuman ke kad Pengumuman dashboard Portal PPD Dalat.
import { Megaphone } from "lucide-react";
import { useState } from "react";
import { muatSkrip } from "@/lib/portal/stor";

type AppUmum = "spm" | "efasiliti" | "ppk";
declare global { interface Window { PPDUmum?: { buka(o: { app: AppUmum }): void } } }

export function ButangPengumuman({ app, className = "" }: { app: AppUmum; className?: string }) {
  const [ralat, setRalat] = useState(false);
  const buka = async () => {
    try { await muatSkrip("/assets/ppd-umum.js"); window.PPDUmum?.buka({ app }); setRalat(false); } catch { setRalat(true); }
  };
  return (
    <button type="button" data-pengumuman onClick={buka} title={ralat ? "Borang pengumuman tidak dapat dimuatkan. Cuba lagi." : "Terbitkan pengumuman di dashboard portal"}
      className={`inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#13406e] ${className}`}>
      <Megaphone className="size-4" aria-hidden /> <span className="sr-only sm:not-sr-only">Pengumuman</span>
    </button>
  );
}
