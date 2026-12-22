"use client";

// Panel Ejen PPK (Fasa 1, baca sahaja). Gelung agen dijalankan di pelayar: Claude memilih alat, pelayar menjalankan
// alat pada data tempatan dan menghantar HANYA hasil agregat. Pegawai boleh melihat setiap data yang dihantar.
import { jadual } from "@/lib/ppk/kpm";
import { Bot, ChevronDown, RotateCcw, Send, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Button, Callout, Textarea } from "@/components/tremor/ui";
import { jalankanAlat, type KonteksEjen } from "@/lib/ppk/ejen";

type Blok = { type: string; text?: string; id?: string; name?: string; input?: Record<string, unknown>; tool_use_id?: string; content?: string };
type Mesej = { role: "user" | "assistant"; content: string | Blok[] };
type Jejak = { alat: string; input: Record<string, unknown>; hasil: string };
type Giliran = { soalan: string; jawapan?: string; jejak: Jejak[]; ralat?: string };

const LABEL_ALAT: Record<string, string> = { ringkasan_sektor: "Ringkasan sektor", cari_sekolah: "Cari sekolah/panitia", simulasi_ambang: "Simulasi ambang", semak_kualiti: "Semakan kualiti data", senarai_latihan: "Senarai latihan", isi_draf_latihan: "Isi draf latihan" };
const CADANGAN = [
  "Ringkaskan keperluan latihan utama dalam sektor saya.",
  "Sekolah mana paling memerlukan latihan, dan dalam domain apa?",
  "Kami hanya mampu melatih 150 guru tahun ini. Ambang apa yang sesuai?",
  "Adakah data saya cukup baik untuk dianalisis?",
  "Rancang draf bengkel untuk domain paling kritikal dalam sektor saya pada bulan Mei 2027.",
];
const MAKS_PUSINGAN = 8;

// Paparan teks ringkas: perenggan dan senarai '-'
function Teks({ teks }: { teks: string }) {
  const bersih = teks.replace(/\*\*|__|^#+\s*/gm, "");
  return (
    <div className="space-y-2">
      {bersih.split(/\n{2,}/).map((p, i) => {
        const baris = p.split("\n");
        return baris.every((b) => /^\s*[-•]\s/.test(b))
          ? <ul key={i} className="list-disc space-y-0.5 pl-5">{baris.map((b, j) => <li key={j}>{b.replace(/^\s*[-•]\s/, "")}</li>)}</ul>
          : <p key={i} className="whitespace-pre-line">{p}</p>;
      })}
    </div>
  );
}

export function EjenPpk({ konteks, sebab, tutup, soalanAwal, bukaLatihan }: { konteks: KonteksEjen | null; sebab?: { tajuk: string; teks: string } | null; tutup: () => void; soalanAwal?: { teks: string; n: number } | null; bukaLatihan?: (id: string) => void }) {
  const [sejarah, setSejarah] = useState<Mesej[]>([]);
  const [giliran, setGiliran] = useState<Giliran[]>([]);
  const [soalan, setSoalan] = useState("");
  const [sibuk, setSibuk] = useState(false);
  const bawah = useRef<HTMLDivElement>(null);
  const skrol = () => setTimeout(() => bawah.current?.scrollIntoView({ behavior: "smooth", block: "end" }), 50);

  async function tanya(q: string) {
    if (!konteks || !q.trim() || sibuk) return;
    setSibuk(true); setSoalan("");
    const g: Giliran = { soalan: q.trim(), jejak: [] };
    setGiliran((x) => [...x, g]); skrol();
    // Kekalkan beberapa giliran terakhir sahaja; potong pada soalan pengguna supaya pasangan alat kekal lengkap
    let hist: Mesej[] = [...sejarah, { role: "user", content: q.trim() }];
    const mula = hist.map((m, i) => (m.role === "user" && typeof m.content === "string" ? i : -1)).filter((i) => i >= 0);
    if (mula.length > 5) hist = hist.slice(mula[mula.length - 5]);
    const kemas = (u: Partial<Giliran>) => setGiliran((x) => x.map((y, i) => (i === x.length - 1 ? { ...y, ...u } : y)));
    try {
      for (let p = 0; p < MAKS_PUSINGAN; p++) {
        const r = await fetch("/api/ai/ppk-ejen", {
          method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ mesej: hist, konteks: { sektor: konteks.sektor, versi: konteks.versi, domain: konteks.peraturan.domain.map((d) => d.nama), jadual: jadual() } }),
        });
        const j = await r.json().catch(() => ({}));
        if (!r.ok) throw new Error(j.ralat || "Ejen tidak dapat dihubungi.");
        const blok = (j.content || []) as Blok[];
        hist = [...hist, { role: "assistant", content: blok }];
        if (j.stop_reason === "pause_turn") continue;
        const guna = blok.filter((b) => b.type === "tool_use");
        if (j.stop_reason !== "tool_use" || !guna.length) {
          kemas({ jawapan: blok.filter((b) => b.type === "text").map((b) => b.text).join("\n").trim() || "Tiada jawapan." });
          break;
        }
        // Alat dijalankan di pelayar ini; hanya hasil agregat dihantar semula
        const hasil = guna.map((t) => {
          let isi: string;
          try { isi = JSON.stringify(jalankanAlat(t.name || "", t.input || {}, konteks)); }
          catch (e) { isi = JSON.stringify({ ralat: (e as Error).message }); }
          g.jejak.push({ alat: t.name || "", input: t.input || {}, hasil: isi });
          return { type: "tool_result", tool_use_id: t.id, content: isi } as Blok;
        });
        kemas({ jejak: [...g.jejak] }); skrol();
        hist = [...hist, { role: "user", content: hasil }];
        if (p === MAKS_PUSINGAN - 1) kemas({ jawapan: "Soalan ini memerlukan terlalu banyak langkah. Cuba soalan yang lebih khusus." });
      }
      setSejarah(hist);
    } catch (e) {
      kemas({ ralat: (e as Error).message });
    } finally {
      setSibuk(false); skrol();
    }
  }

  // Soalan daripada butang "Tanya Ejen tentang ini"
  const terakhir = useRef(0);
  useEffect(() => {
    if (!soalanAwal || soalanAwal.n === terakhir.current || !konteks) return;
    // Ditanda hanya apabila benar-benar dihantar (kesan boleh dijalankan dua kali dalam mod pembangunan)
    const t = setTimeout(() => { terakhir.current = soalanAwal.n; tanya(soalanAwal.teks); }, 0);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [soalanAwal, konteks]);

  return (
    <aside className="fixed inset-y-0 right-0 z-50 flex w-full max-w-md flex-col border-l border-gray-200 bg-white shadow-2xl" aria-label="Ejen PPK">
      <div className="flex items-center justify-between gap-2 border-b border-gray-200 px-4 py-3">
        <div className="flex items-center gap-2">
          <span className="grid size-8 place-items-center rounded-lg bg-[#6941c6]/10 text-[#6941c6]"><Bot className="size-4" aria-hidden /></span>
          <div><h2 className="text-sm font-semibold text-gray-900">Ejen PPK</h2><p className="text-[11px] text-gray-500">Agregat sektor anda · boleh isi draf latihan</p></div>
        </div>
        <div className="flex items-center gap-1">
          <Button variant="ghost" aria-label="Perbualan baharu" onClick={() => { setSejarah([]); setGiliran([]); }} disabled={sibuk}><RotateCcw className="size-4" aria-hidden /></Button>
          <Button variant="ghost" aria-label="Tutup" onClick={tutup}><X className="size-4" aria-hidden /></Button>
        </div>
      </div>

      <div className="flex-1 space-y-4 overflow-y-auto px-4 py-4 text-sm">
        {!konteks && (
          <Callout variant="warning">
            <b className="block">{sebab?.tajuk || "Ejen PPK belum boleh digunakan"}</b>
            {sebab?.teks || "Data analisis untuk sektor anda belum tersedia. Hubungi Admin Analisis PPK."}
          </Callout>
        )}
        {konteks && !giliran.length && (
          <div className="space-y-3">
            <p className="text-gray-600">Ejen menjawab soalan tentang keperluan latihan dalam sektor anda. Ia hanya menerima <b>agregat</b> (bilangan dan peratus) yang dikira di pelayar ini; tiada nama atau ID guru dihantar.</p>
            <div className="flex flex-col gap-2">{CADANGAN.map((c) => <button key={c} type="button" onClick={() => tanya(c)} className="rounded-lg px-3 py-2 text-left text-sm text-gray-800 ring-1 ring-gray-200 ring-inset hover:bg-gray-50">{c}</button>)}</div>
          </div>
        )}
        {giliran.map((g, i) => (
          <div key={i} className="space-y-2">
            <div className="ml-8 rounded-lg bg-[#13406e] px-3 py-2 text-white">{g.soalan}</div>
            {g.jejak.length > 0 && (
              <details className="rounded-lg bg-gray-50 px-3 py-2 text-xs ring-1 ring-gray-200 ring-inset">
                <summary className="flex cursor-pointer list-none items-center gap-1.5 font-medium text-gray-700"><ChevronDown className="size-3.5" aria-hidden /> {g.jejak.length} alat dijalankan di pelayar · lihat data yang dihantar</summary>
                <ol className="mt-2 space-y-2">
                  {g.jejak.map((j, k) => (
                    <li key={k}>
                      <b>{LABEL_ALAT[j.alat] || j.alat}</b>{Object.keys(j.input).length > 0 && <span className="text-gray-500"> {JSON.stringify(j.input)}</span>}
                      <pre className="mt-1 max-h-40 overflow-auto rounded bg-white p-2 font-mono text-[10.5px] leading-snug whitespace-pre-wrap text-gray-600 ring-1 ring-gray-200">{JSON.stringify(JSON.parse(j.hasil), null, 1)}</pre>
                    </li>
                  ))}
                </ol>
              </details>
            )}
            {g.jawapan && <div className="mr-4 text-gray-800"><Teks teks={g.jawapan} /></div>}
            {bukaLatihan && g.jejak.filter((j) => j.alat === "isi_draf_latihan").map((j, k) => {
              let id = "", tajuk = "";
              try { const h = JSON.parse(j.hasil); id = h.id || ""; tajuk = h.tajuk || ""; } catch {}
              return id ? <Button key={k} variant="secondary" className="w-full justify-start" onClick={() => bukaLatihan(id)}>Buka draf: {tajuk}</Button> : null;
            })}
            {g.ralat && <Callout variant="error">{g.ralat}</Callout>}
            {!g.jawapan && !g.ralat && sibuk && i === giliran.length - 1 && <p className="animate-pulse text-gray-500" aria-live="polite">Ejen sedang menganalisis…</p>}
          </div>
        ))}
        <div ref={bawah} />
      </div>

      <form className="border-t border-gray-200 p-3" onSubmit={(e) => { e.preventDefault(); tanya(soalan); }}>
        <div className="flex items-end gap-2">
          <Textarea rows={2} value={soalan} onChange={(e) => setSoalan(e.target.value)} placeholder="Tanya tentang keperluan latihan sektor anda…" aria-label="Soalan kepada Ejen PPK"
            onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); tanya(soalan); } }} disabled={!konteks || sibuk} />
          <Button type="submit" aria-label="Hantar" disabled={!konteks || sibuk || !soalan.trim()}><Send className="size-4" aria-hidden /></Button>
        </div>
        <p className="mt-1.5 text-[11px] text-gray-500">Jawapan AI berdasarkan agregat; semak angka di Papan Pemuka sebelum membuat keputusan.</p>
      </form>
    </aside>
  );
}
