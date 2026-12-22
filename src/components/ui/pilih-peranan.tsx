"use client";

// Lencana peranan aktif dalam kepala aplikasi. Jika pengguna mempunyai lebih daripada satu peranan, lencana menjadi
// butang yang membuka senarai peranan (public/assets/ppd-peranan.js); pilihan memuat semula aplikasi ikut peranan baharu.
import { ChevronDown } from "lucide-react";
import { useEffect, useState } from "react";
import { muatSkrip } from "@/lib/portal/stor";

declare global { interface Window { PPDPeranan?: { buka(b: HTMLElement): void; bilangan(): number } } }

const GAYA = "min-h-8 rounded-full bg-[#13406e]/10 px-2.5 py-1.5 text-xs font-semibold text-[#13406e]";

export function PilihPeranan({ label, className = "" }: { label: string; className?: string }) {
  const [boleh, setBoleh] = useState(false);
  useEffect(() => {
    let hidup = true;
    muatSkrip("/assets/ppd-peranan.js").then(() => { if (hidup) setBoleh((window.PPDPeranan?.bilangan() || 0) > 1); }).catch(() => {});
    return () => { hidup = false; };
  }, []);
  if (!boleh) return <span className={`${GAYA} ${className}`}>{label}</span>;
  return (
    <button type="button" aria-haspopup="true" aria-expanded="false" title="Tukar peranan" onClick={(e) => window.PPDPeranan?.buka(e.currentTarget)}
      className={`${GAYA} inline-flex items-center gap-1 hover:bg-[#13406e]/15 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#13406e] ${className}`}>
      {label} <ChevronDown className="size-3.5" aria-hidden /><span className="sr-only">, tukar peranan</span>
    </button>
  );
}
