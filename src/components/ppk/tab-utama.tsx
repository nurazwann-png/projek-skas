"use client";

// Papan Pemuka ringkas untuk pegawai PPD: keperluan latihan utama sektor, status latihan sendiri,
// dan latihan PPD yang akan datang. Menggunakan agregat daerah (tiada data individu guru).
import { CalendarClock, CheckCircle2, ClipboardCheck, FilePlus2, Inbox, ListTodo, Target } from "lucide-react";
import { Button } from "@/components/tremor/ui";
import { SEKTOR } from "@/lib/ppk/jenis";
import { fmtTarikhPanjang } from "@/lib/ppk/kpm";
import { ALIRAN, hariLagi, tarikhAkhir, tajukLatihan, type Aliran, type Latihan } from "@/lib/ppk/latihan";
import { kritikalDomain, type KonteksLatihan } from "./penyunting-latihan";
import { fmtTarikh } from "./tab-pol";

function Kpi({ ikon: Ikon, label, nilai, ket, nada }: { ikon: typeof Target; label: string; nilai: React.ReactNode; ket?: React.ReactNode; nada?: "amaran" | "baik" }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4">
      <div className="flex items-center justify-between gap-2 text-sm text-slate-600">{label}<Ikon className={`size-4 ${nada === "amaran" ? "text-rose-600" : nada === "baik" ? "text-emerald-600" : "text-[#1E40AF]"}`} aria-hidden /></div>
      <div className="mt-2 text-2xl font-semibold text-slate-900 tabular-nums">{nilai}</div>
      {ket && <div className="mt-0.5 text-xs text-slate-500">{ket}</div>}
    </div>
  );
}

export function TabUtama({ ctx, latihan, sumber, buka, rancang, keTab }: {
  ctx: KonteksLatihan; latihan: Latihan[]; sumber: string;
  buka: (l: Latihan) => void; rancang: (domainId?: string) => void; keTab: (t: "latihan" | "rekod") => void;
}) {
  const saya = latihan.filter((l) => l.pemilik === ctx.pengguna.id);
  const dihantarPpd = latihan.filter((l) => l.aliran !== "draf");
  const kira = (a: Aliran[]) => saya.filter((l) => a.includes(l.aliran)).length;
  const domain = (ctx.peraturan?.domain || []).map((d) => {
    const ada = dihantarPpd.filter((l) => l.domainId === d.id).concat(saya.filter((l) => l.aliran === "draf" && l.domainId === d.id));
    return { d, n: kritikalDomain(ctx, d.id), ada };
  }).filter((x) => x.n > 0).sort((a, b) => b.n - a.n);
  const maks = Math.max(1, ...domain.map((x) => x.n));
  const dirancang = domain.filter((x) => x.ada.length).length;
  const hari = hariLagi(tarikhAkhir());
  const hariIni = new Date().toISOString().slice(0, 10);
  const akanDatang = dihantarPpd.filter((l) => ["diluluskan", "dilaksana"].includes(l.aliran) && (l.tarikhTamat || l.tarikh || "") >= hariIni).sort((a, b) => (a.tarikh || "9").localeCompare(b.tarikh || "9")).slice(0, 6);
  const sektor = SEKTOR.filter((s) => ctx.sektorSaya.includes(s.id)).map((s) => s.label).join(", ");

  return (
    <div className="space-y-6">
      <section className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Kpi ikon={ListTodo} label="Latihan saya" nilai={saya.length} ket={`${kira(["draf"])} draf · ${kira(["dihantar"])} menunggu · ${kira(["diluluskan", "dilaksana", "selesai"])} diluluskan`} />
        <Kpi ikon={Inbox} label="Perlu tindakan" nilai={kira(["dipulangkan"])} ket="Dipulangkan oleh Admin" nada={kira(["dipulangkan"]) ? "amaran" : undefined} />
        <Kpi ikon={Target} label="Keperluan sektor dirancang" nilai={`${dirancang}/${domain.length}`} ket={sektor || "Sektor anda"} nada={domain.length && dirancang === domain.length ? "baik" : undefined} />
        <Kpi ikon={CalendarClock} label="Tarikh akhir JPN" nilai={hari > 0 ? `${hari} hari` : hari === 0 ? "Hari ini" : "Telah lepas"} ket={fmtTarikhPanjang(tarikhAkhir())} nada={hari >= 0 && hari <= 7 ? "amaran" : undefined} />
      </section>

      <section className="rounded-xl border border-slate-200 bg-white p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900">Keperluan latihan utama sektor anda</h2>
            <p className="mt-0.5 text-sm text-slate-500">Bilangan guru kritikal bagi setiap keperluan. Sumber: {sumber}.</p>
          </div>
          <Button onClick={() => rancang()}><FilePlus2 className="size-4" aria-hidden /> Latihan baharu</Button>
        </div>
        {domain.length ? (
          <ul className="mt-4 divide-y divide-slate-100">
            {domain.map(({ d, n, ada }) => (
              <li key={d.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-3">
                <div className="min-w-0 flex-1 basis-60">
                  <div className="flex items-baseline justify-between gap-2"><span className="font-medium text-slate-900">{d.nama}</span><span className="text-sm text-slate-600 tabular-nums">{n} guru</span></div>
                  <div className="mt-1.5 h-2 rounded-full bg-slate-100" aria-hidden><div className="h-2 rounded-full bg-[#1E40AF]" style={{ width: `${(n / maks) * 100}%` }} /></div>
                </div>
                <div className="flex w-full items-center justify-between gap-2 sm:w-64">
                  {ada.length
                    ? <button type="button" onClick={() => buka(ada[0])} className="inline-flex min-w-0 items-center gap-1.5 text-left text-xs text-emerald-800 hover:underline"><CheckCircle2 className="size-4 shrink-0" aria-hidden /><span className="truncate">{ada.length} latihan dirancang</span></button>
                    : <span className="text-xs font-medium text-amber-800">Belum ada latihan</span>}
                  <Button variant="secondary" className="py-1.5" onClick={() => rancang(d.id)}>Rancang</Button>
                </div>
              </li>
            ))}
          </ul>
        ) : <p className="mt-4 rounded-lg bg-slate-50 p-4 text-sm text-slate-600">{ctx.peraturan ? "Tiada guru kritikal dalam analisis terkini bagi sektor anda." : "Analisis daerah belum tersedia. Anda masih boleh merancang latihan sendiri."}</p>}
      </section>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section className="min-w-0 rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between gap-2"><h2 className="text-base font-semibold text-slate-900">Status latihan saya</h2><Button variant="ghost" onClick={() => keTab("latihan")}>Lihat semua</Button></div>
          {saya.length ? (
            <ul className="mt-3 space-y-2">
              {[...saya].sort((a, b) => b.dikemas - a.dikemas).slice(0, 5).map((l) => (
                <li key={l.id}><button type="button" onClick={() => buka(l)} className="flex w-full items-center gap-3 rounded-lg px-2 py-2 text-left hover:bg-slate-50">
                  <span className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset ${ALIRAN[l.aliran].kelas}`}>{ALIRAN[l.aliran].label}</span>
                  <span className="min-w-0 flex-1 truncate text-sm text-slate-800">{tajukLatihan(l)}</span>
                </button></li>
              ))}
            </ul>
          ) : <p className="mt-3 text-sm text-slate-500">Belum ada latihan. Tekan <b>Rancang</b> pada keperluan di atas.</p>}
        </section>
        <section className="min-w-0 rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between gap-2"><h2 className="text-base font-semibold text-slate-900">Latihan PPD akan datang</h2><Button variant="ghost" onClick={() => keTab("rekod")}>Rekod PPD</Button></div>
          {akanDatang.length ? (
            <ul className="mt-3 space-y-2">
              {akanDatang.map((l) => (
                <li key={l.id}><button type="button" onClick={() => buka(l)} className="flex w-full items-start gap-3 rounded-lg px-2 py-2 text-left hover:bg-slate-50">
                  <ClipboardCheck className="mt-0.5 size-4 shrink-0 text-emerald-600" aria-hidden />
                  <span className="min-w-0 flex-1"><span className="block truncate text-sm text-slate-800">{tajukLatihan(l)}</span><span className="text-xs text-slate-500">{fmtTarikh(l.tarikh, l.tarikhTamat) || "Tarikh belum ditetapkan"} · {l.pemilikNama}</span></span>
                </button></li>
              ))}
            </ul>
          ) : <p className="mt-3 text-sm text-slate-500">Belum ada latihan diluluskan dalam PPD.</p>}
        </section>
      </div>
    </div>
  );
}
