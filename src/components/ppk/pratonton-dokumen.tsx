"use client";

// Pratonton dokumen dalam sistem: memaparkan model dokumen yang sama yang digunakan untuk Word/PDF
// sebagai helaian A4, dengan butang muat turun di bawahnya.
import { Download, Loader2 } from "lucide-react";
import { Fragment, useEffect, useState, type ReactNode } from "react";
import { Button, Modal } from "@/components/tremor/ui";
import { muatTurunDok, ORG, type Blok, type Dok, type Format, type Run } from "@/lib/ppk/dokumen-fail";

const teks = (t: string | Run[]): ReactNode =>
  (typeof t === "string" ? [{ t }] : t).map((r, i) => {
    const baris = r.t.split("\n").map((x, j) => <Fragment key={j}>{j > 0 && <br />}{x}</Fragment>);
    return r.b ? <b key={i}>{baris}</b> : <Fragment key={i}>{baris}</Fragment>;
  });

function BlokHtml({ b, padat }: { b: Blok; padat?: boolean }) {
  const sel = "border border-slate-500 px-2 py-1 align-top text-left";
  switch (b.j) {
    case "halaman": return <div className="-mx-6 my-6 border-t-2 border-dashed border-slate-300 sm:-mx-12" role="separator" aria-label="Halaman baharu" />;
    case "sulit": return <p className="text-center text-[0.9em] font-bold tracking-[0.25em]">SULIT</p>;
    case "kepala": return (
      <div className="mb-3 border-b-2 border-slate-900 pb-2 text-center">
        <p className="text-[0.85em] tracking-wide uppercase">{ORG}</p>
        {b.jenis && <p className="mt-0.5 text-[0.8em] text-slate-600">{b.jenis}</p>}
        {b.tajuk && <h3 className="mt-1.5 text-[1.2em] font-bold text-balance uppercase">{b.tajuk}</h3>}
      </div>
    );
    case "h": return <h4 className={`${padat ? "mt-2.5" : "mt-4"} mb-1 text-[0.95em] font-bold uppercase`}>{b.t}</h4>;
    case "p": return <p className={`${b.kecil ? "text-[0.82em] text-slate-600" : ""} ${b.kanan ? "text-right" : "text-justify"}`} style={{ marginTop: `${(b.atas ?? 40) / 40}em` }}>{teks(b.t)}</p>;
    case "senarai": {
      const y = b.y.map((x) => x.trim()).filter(Boolean);
      return y.length ? <ul className="list-disc space-y-0.5 pl-5">{y.map((x, i) => <li key={i}>{x}</li>)}</ul> : <p>–</p>;
    }
    case "kv": return (
      <div className="relative my-1 overflow-x-auto"><table className="w-full border-collapse text-[0.88em]"><tbody>
        {b.b.map(([k, v], i) => <tr key={i}><th className={`${sel} w-[32%] bg-slate-100 font-semibold`}>{k}</th><td className={sel}>{v?.trim() ? v : "–"}</td></tr>)}
      </tbody></table></div>
    );
    case "grid": return (
      <div className="relative my-1 overflow-x-auto"><table className="w-full border-collapse text-[0.88em]">
        <thead><tr>{b.kepala.map((h, i) => <th key={i} className={`${sel} bg-slate-100 font-semibold`} style={{ width: `${b.lebar[i]}%` }}>{h}</th>)}</tr></thead>
        <tbody>
          {b.baris.map((r, i) => <tr key={i}>{r.map((c, j) => <td key={j} className={sel}>{c?.trim() ? c : "–"}</td>)}</tr>)}
          {b.jumlah && <tr>{b.jumlah.map((c, j) => <td key={j} className={`${sel} font-bold`}>{c}</td>)}</tr>}
        </tbody>
      </table></div>
    );
    case "gambar": return (
      <div className="my-1 grid gap-2" style={{ gridTemplateColumns: `repeat(${Math.max(1, b.g.length)}, minmax(0, 1fr))` }}>
        {b.g.map((g, i) => (
          <figure key={i} className="text-center">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={g.data} alt={g.kapsyen || `Gambar aktiviti ${i + 1}`} className={`mx-auto w-auto max-w-full object-contain ${padat ? "max-h-28" : "max-h-48"}`} />
            {g.kapsyen && <figcaption className="mt-0.5 text-[0.75em] text-slate-600">{g.kapsyen}</figcaption>}
          </figure>
        ))}
      </div>
    );
    case "ttd": return (
      <div className={`grid gap-4 ${padat ? "mt-5" : "mt-8"}`} style={{ gridTemplateColumns: `repeat(${b.k.length}, minmax(0, 1fr))` }}>
        {b.k.map((r, i) => <div key={i} className="border-t border-dotted border-slate-700 pt-1 text-[0.85em]">{teks(r)}</div>)}
      </div>
    );
  }
}

// Helaian dokumen (boleh juga digunakan tanpa modal)
export function HelaianDok({ dok }: { dok: Dok }) {
  return (
    <div className="rounded-sm bg-slate-100 p-2 sm:p-4">
      <article className={`mx-auto max-w-[794px] bg-white px-6 py-8 text-slate-900 shadow-md ring-1 ring-slate-200 sm:px-12 sm:py-10 ${dok.padat ? "text-[12.5px] leading-snug" : "text-[13.5px] leading-relaxed"}`}
        style={{ fontFamily: "Arial, Helvetica, sans-serif" }} aria-label={dok.tajuk}>
        {dok.blok.map((b, i) => <BlokHtml key={i} b={b} padat={dok.padat} />)}
      </article>
    </div>
  );
}

// Modal pratonton: `jana` membina model dokumen (boleh async, contohnya memuatkan gambar)
export function PratontonDok({ tajuk, jana, tutup }: { tajuk: string; jana: () => Dok | Promise<Dok>; tutup: () => void }) {
  const [dok, setDok] = useState<Dok | null>(null);
  const [ralat, setRalat] = useState("");
  const [sibuk, setSibuk] = useState<Format | null>(null);
  useEffect(() => {
    let hidup = true;
    Promise.resolve().then(jana).then((d) => { if (hidup) setDok(d); }, (x) => { if (hidup) setRalat((x as Error).message || "Dokumen gagal dijana."); });
    return () => { hidup = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  async function muat(f: Format) {
    if (!dok) return;
    setSibuk(f); setRalat("");
    try { await muatTurunDok(dok, f); } catch (x) { setRalat((x as Error).message || "Fail gagal dijana."); } finally { setSibuk(null); }
  }
  return (
    <Modal buka tutup={tutup} lebar="max-w-4xl" tajuk={tajuk} sub="Pratonton. Muat turun sebagai Word untuk menyunting, atau PDF untuk dihantar.">
      {!dok && !ralat && <p className="flex items-center justify-center gap-2 py-16 text-sm text-slate-600"><Loader2 className="size-4 animate-spin" aria-hidden /> Menyediakan pratonton…</p>}
      {dok && <HelaianDok dok={dok} />}
      {ralat && <p className="mt-2 text-sm text-rose-700" role="alert">{ralat}</p>}
      <div className="sticky -bottom-4 -mx-5 -mb-4 mt-4 flex flex-wrap items-center justify-end gap-2 border-t border-slate-200 bg-white px-5 py-3">
        <Button variant="ghost" onClick={tutup}>Tutup</Button>
        <Button variant="secondary" onClick={() => muat("docx")} disabled={!dok || !!sibuk}>{sibuk === "docx" ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Download className="size-4" aria-hidden />} Word (.docx)</Button>
        <Button onClick={() => muat("pdf")} disabled={!dok || !!sibuk}>{sibuk === "pdf" ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Download className="size-4" aria-hidden />} PDF</Button>
      </div>
    </Modal>
  );
}
