"use client";

// Rujukan KPM dalam Tetapan JPN: pemilih kod Kluster/Fokus/KM/Teras bagi setiap domain, rujukan Kluster & Fokus
// PPK KPM 2027–2035, dan senarai PPK PPP layak dibida (dimuat naik oleh Superadmin).
import { FileUp, Trash2 } from "lucide-react";
import { useRef, useState } from "react";
import { Badge, Button, Callout, Card, Input, Label, Select, Table, TableRoot, Td, Th, TajukBahagian } from "@/components/tremor/ui";
import type { Domain } from "@/lib/ppk/jenis";
import { bacaLayak, kodDomain, KLUSTER, KM, padanLayak, TERAS, type KodKpm, type SenaraiLayak } from "@/lib/ppk/kpm";
import { Info } from "./fahami";

const WARNA_K: Record<string, string> = {
  K1: "bg-blue-50 text-blue-800 ring-blue-600/20",
  K2: "bg-emerald-50 text-emerald-800 ring-emerald-600/20",
  K3: "bg-orange-50 text-orange-800 ring-orange-600/20",
  K4: "bg-violet-50 text-violet-800 ring-violet-600/20",
};
export const kelasKluster = (fokus: string) => WARNA_K[fokus.slice(0, 2)] || "bg-slate-100 text-slate-700 ring-slate-500/15";

// Lencana kod ringkas: K2-F03 · KM02 · T2, T3
export function LencanaKod({ kod, ringkas = false }: { kod: KodKpm; ringkas?: boolean }) {
  if (!kod.fokus) return <span className="text-xs text-slate-400">Tiada kod</span>;
  const f = KLUSTER.find((k) => k.id === kod.fokus.slice(0, 2))?.fokus.find((x) => x.id === kod.fokus.slice(3));
  return (
    <span className="inline-flex flex-wrap items-center gap-1 text-[11px] font-medium" title={f?.label}>
      <span className={`rounded px-1.5 py-0.5 ring-1 ring-inset ${kelasKluster(kod.fokus)}`}>{kod.fokus}</span>
      {!ringkas && kod.km.map((k) => <span key={k} className="rounded bg-slate-100 px-1.5 py-0.5 text-slate-700" title={KM[k]?.label}>{k}</span>)}
      {!ringkas && kod.teras.length > 0 && <span className="rounded bg-slate-100 px-1.5 py-0.5 text-slate-700" title={kod.teras.map((t) => `${t}: ${TERAS[t]}`).join("\n")}>{kod.teras.join(", ")}</span>}
    </span>
  );
}

function Cip({ aktif, onClick, children, tajuk }: { aktif: boolean; onClick: () => void; children: React.ReactNode; tajuk?: string }) {
  return (
    <button type="button" aria-pressed={aktif} title={tajuk} onClick={onClick}
      className={`min-h-7 rounded px-2 py-1 text-[11px] font-medium ring-1 ring-inset ${aktif ? "bg-[#1E40AF] text-white ring-[#1E40AF]" : "bg-white text-slate-600 ring-slate-300 hover:bg-slate-50"}`}>{children}</button>
  );
}

// Pemilih kod KPM bagi satu domain dalam jadual peraturan
export function PilihKod({ d, ubah }: { d: Domain; ubah: (k: KodKpm) => void }) {
  const kod = kodDomain(d);
  const togol = (senarai: string[], v: string) => (senarai.includes(v) ? senarai.filter((x) => x !== v) : [...senarai, v].sort());
  const k = KLUSTER.find((x) => x.id === kod.fokus.slice(0, 2));
  return (
    <div className="min-w-56 space-y-1.5">
      <Select aria-label={`Kluster dan fokus ${d.nama}`} value={kod.fokus} onChange={(e) => {
        const baru = KLUSTER.find((x) => x.id === e.target.value.slice(0, 2));
        // Tukar kluster: isi KM dan Teras paling relevan bagi kluster baharu
        ubah(baru && baru.id !== k?.id ? { fokus: e.target.value, km: [baru.km[0]], teras: [...baru.teras] } : { ...kod, fokus: e.target.value });
      }}>
        {KLUSTER.map((kl) => (
          <optgroup key={kl.id} label={`${kl.id} ${kl.label}`}>
            {kl.fokus.map((f) => <option key={f.id} value={`${kl.id}-${f.id}`}>{kl.id}-{f.id} · {f.label}</option>)}
          </optgroup>
        ))}
      </Select>
      <div className="flex flex-wrap gap-1" role="group" aria-label="Elemen kemampanan">
        {Object.entries(KM).map(([id, m]) => <Cip key={id} aktif={kod.km.includes(id)} tajuk={`${m.label}: ${m.ket}`} onClick={() => ubah({ ...kod, km: togol(kod.km, id) })}>{id}</Cip>)}
      </div>
      <div className="flex flex-wrap gap-1" role="group" aria-label="Teras RPM">
        {Object.keys(TERAS).map((t) => <Cip key={t} aktif={kod.teras.includes(t)} tajuk={TERAS[t]} onClick={() => ubah({ ...kod, teras: togol(kod.teras, t) })}>{t}</Cip>)}
      </div>
    </div>
  );
}

export function RujukanKpm({ domain, layak, ubahLayak, boleh }: { domain: Domain[]; layak: SenaraiLayak | null; ubahLayak: (l: SenaraiLayak | null) => void; boleh: boolean }) {
  const ref = useRef<HTMLInputElement>(null);
  const [tahun, setTahun] = useState(layak?.tahun || "2027");
  const [mesej, setMesej] = useState<{ jenis: "ok" | "ralat"; teks: string } | null>(null);
  async function muat(f: File) {
    setMesej(null);
    try {
      const r = await bacaLayak(f);
      ubahLayak({ ...r, tahun: tahun.trim() || "2027" });
      setMesej({ jenis: "ok", teks: `${r.senarai.length} PPK layak dibida dibaca daripada helaian "${r.helaian}".` });
    } catch (e) { setMesej({ jenis: "ralat", teks: (e as Error).message }); }
  }
  return (
    <div className="space-y-5">
      <Card>
        <TajukBahagian tajuk="Kluster dan Fokus PPK KPM 2027–2035" sub="Setiap domain latihan dipetakan kepada satu fokus (F01–F05) dalam kluster K1–K4, elemen kemampanan (KM01–KM04) dan Teras RPM 2026–2035 (T1–T7). Kod ini digunakan dalam POL dan eksport Templet PPK PPP JPN." />
        <div className="mt-4 grid gap-3 md:grid-cols-2 xl:grid-cols-4">
          {KLUSTER.map((k) => {
            const dipakai = domain.filter((d) => kodDomain(d).fokus.startsWith(k.id));
            return (
              <section key={k.id} className={`rounded-xl p-4 ring-1 ring-inset ${WARNA_K[k.id]}`}>
                <h3 className="text-sm font-semibold"><span className="mr-1.5 font-bold">{k.id}</span>{k.label}</h3>
                <ul className="mt-2 space-y-1 text-xs leading-snug">
                  {k.fokus.map((f) => {
                    const ada = dipakai.filter((d) => kodDomain(d).fokus === `${k.id}-${f.id}`);
                    return <li key={f.id} className="flex gap-1.5"><b className="shrink-0">{f.id}</b><span>{f.label}{ada.length > 0 && <span className="ml-1 font-semibold">← {ada.map((d) => d.nama).join(", ")}</span>}</span></li>;
                  })}
                </ul>
                <p className="mt-2 text-[11px]">KM dominan: {k.km.join(", ")} · Teras: {k.teras.join(", ")} (sokongan {k.sokongan.join(", ")})</p>
              </section>
            );
          })}
        </div>
        <div className="mt-4 grid gap-4 lg:grid-cols-2">
          <div>
            <h3 className="text-xs font-semibold tracking-wide text-slate-500 uppercase">Elemen kemampanan</h3>
            <ul className="mt-1.5 space-y-1 text-sm">{Object.entries(KM).map(([id, m]) => <li key={id}><b>{id} {m.label}</b>: <span className="text-slate-600">{m.ket}</span></li>)}</ul>
          </div>
          <div>
            <h3 className="text-xs font-semibold tracking-wide text-slate-500 uppercase">Teras strategik RPM 2026–2035</h3>
            <ul className="mt-1.5 space-y-1 text-sm">{Object.entries(TERAS).map(([id, t]) => <li key={id}><b>{id}</b> <span className="text-slate-600">{t}</span></li>)}</ul>
          </div>
        </div>
      </Card>

      <Card>
        <TajukBahagian tajuk="PPK PPP layak dibida" info={<Info teks="Senarai kursus peringkat negeri yang telah layak dibida (dokumen JPN). Dalam Penjana POL, kursus daerah yang sama fokus (contoh K2-F03) ditanda Dibida secara lalai; yang lain ditanda Baharu dan perlu justifikasi." label="layak dibida" />}
          sub={layak ? `${layak.senarai.length} kursus · tahun ${layak.tahun} · ${layak.namaFail} (helaian "${layak.helaian}") · dimuat naik ${new Date(layak.t).toLocaleDateString("ms-MY")}` : "Belum dimuat naik. Guna fail \"PPK PPP 2027 YANG LAYAK DIBIDA.xlsx\" atau Templet PPK PPP (helaian PPK YG LAYAK DIBIDA)."}
          kanan={layak && boleh ? <Button variant="ghost" onClick={() => { ubahLayak(null); setMesej(null); }}><Trash2 className="size-4" aria-hidden /> Padam</Button> : undefined} />
        {boleh && (
          <div className="mt-3 flex flex-wrap items-end gap-3">
            <div><Label htmlFor="layak-tahun">Tahun PPK</Label><Input id="layak-tahun" value={tahun} onChange={(e) => setTahun(e.target.value)} className="w-28" /></div>
            <input ref={ref} type="file" accept=".xlsx" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) muat(f); }} />
            <Button variant="secondary" onClick={() => ref.current?.click()}><FileUp className="size-4" aria-hidden /> Muat naik senarai (.xlsx)</Button>
          </div>
        )}
        {mesej && <Callout variant={mesej.jenis === "ok" ? "success" : "error"} className="mt-3">{mesej.teks}</Callout>}
        {layak && (
          <TableRoot className="mt-4">
            <Table>
              <thead><tr><Th>Tajuk teras</Th><Th>Sektor JPN</Th><Th>Kod</Th><Th>KM · Teras</Th><Th className="text-right">Kos rekod (RM)</Th><Th>Domain daerah sepadan</Th></tr></thead>
              <tbody>
                {layak.senarai.map((x, i) => {
                  const sepadan = domain.filter((d) => padanLayak(kodDomain(d), { ...layak, senarai: [x] }).length);
                  return (
                    <tr key={i}>
                      <Td className="max-w-md text-xs">{x.tajukTeras || x.tajuk}</Td>
                      <Td><Badge variant="neutral">{x.sektor || "–"}</Badge></Td>
                      <Td><span className={`rounded px-1.5 py-0.5 text-[11px] font-medium ring-1 ring-inset ${kelasKluster(x.fokus)}`}>{x.fokus || x.kluster}</span></Td>
                      <Td className="text-xs">{x.km} · {x.teras}</Td>
                      <Td className="text-right tabular-nums">{x.kos.toLocaleString("ms-MY")}</Td>
                      <Td className="text-xs">{sepadan.length ? sepadan.map((d) => d.nama).join(", ") : <span className="text-slate-400">–</span>}</Td>
                    </tr>
                  );
                })}
              </tbody>
            </Table>
          </TableRoot>
        )}
      </Card>
    </div>
  );
}
