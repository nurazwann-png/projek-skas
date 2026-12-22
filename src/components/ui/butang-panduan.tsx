"use client";

import { CircleHelp } from "lucide-react";
import { lawatanSemasa, mulaLawatan } from "@/lib/portal/lawatan";

// Butang Panduan yang seragam di hujung kanan kepala setiap aplikasi React.
// Membuka semula lawatan berpandu paparan semasa; jika tiada, membuka Pembantu AI.
export function ButangPanduan({ className = "" }: { className?: string }) {
  const buka = () => {
    const l = lawatanSemasa();
    if (l) mulaLawatan(l.id, l.langkah, true);
    else window.PPDPembantu?.buka?.();
  };
  return (
    <button type="button" data-panduan onClick={buka} title="Tunjukkan panduan" aria-label="Tunjukkan panduan"
      className={`grid size-9 shrink-0 place-items-center rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#13406e] ${className}`}>
      <CircleHelp className="size-4" aria-hidden />
    </button>
  );
}
