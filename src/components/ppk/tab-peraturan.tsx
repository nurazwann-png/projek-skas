"use client";

import { CheckCircle2, ChevronDown, FileUp, History, Plus, Sparkles, Trash2 } from "lucide-react";
import { useDeferredValue, useMemo, useRef, useState } from "react";
import { Badge, Button, Callout, Card, Input, Label, Metrik, Select, Table, TableRoot, TabPil, Td, Textarea, Th, TajukBahagian } from "@/components/tremor/ui";
import { muatSkrip, type PPDAuthApi } from "@/lib/portal/stor";
import { analisis, type Hasil } from "@/lib/ppk/enjin";
import { jumlahPemberat, KATEGORI, PETUNJUK, semakPeraturan, type DataSet, type Domain, type KategoriId, type Peraturan, type PetunjukId } from "@/lib/ppk/jenis";
import type { SkopPegawai, VersiPeraturan } from "@/lib/ppk/stor";
import { SkopPegawaiKad } from "./skop-pegawai";
import { PilihKod, RujukanKpm } from "./rujukan-kpm";
import type { SenaraiLayak } from "@/lib/ppk/kpm";
import { Info } from "./fahami";

const PDFJS = "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/";
type PdfJs = { GlobalWorkerOptions: { workerSrc: string }; getDocument(o: { data: ArrayBuffer }): { promise: Promise<{ numPages: number; getPage(n: number): Promise<{ getTextContent(): Promise<{ items: { str?: string }[] }> }> }> } };

// Teks PDF diekstrak di pelayar (dengan penanda muka surat); hanya teks garis panduan dihantar ke AI
async function teksPdf(fail: File): Promise<string> {
  await muatSkrip(PDFJS + "pdf.min.js");
  const lib = (window as unknown as { pdfjsLib: PdfJs }).pdfjsLib;
  lib.GlobalWorkerOptions.workerSrc = PDFJS + "pdf.worker.min.js";
  const doc = await lib.getDocument({ data: await fail.arrayBuffer() }).promise;
  const bahagian: string[] = [];
  for (let i = 1; i <= doc.numPages; i++) {
    const c = await (await doc.getPage(i)).getTextContent();
    bahagian.push(`=== Muka surat ${i} ===\n${c.items.map((x) => x.str || "").join(" ")}`);
  }
  return bahagian.join("\n\n");
}

// Ringkasan kesan peraturan: bilangan guru kritikal, sekolah tinggi dan tempat kursus diperlukan
function ringkas(h: Hasil | null) {
  if (!h) return null;
  const domain = Object.fromEntries(h.domain.map((d) => [d.nama, h.guru.filter((g) => g.domain[d.id]?.kritikal).length]));
  return { guru: h.guru.filter((g) => g.kritikal.length).length, sekolah: h.sekolah.filter((s) => s.tinggi).length, tempat: Object.values(domain).reduce((a, n) => a + n, 0), domain, jumlahGuru: h.guru.length };
}
const beza = (a: number, b?: number) => (b == null ? "" : a === b ? " (tiada perubahan)" : ` (${a > b ? "+" : ""}${a - b} berbanding semasa)`);

export function TabPeraturan({ disahkan, lalai, bolehSahkan, sahkan, versi, dataUji, namaSekolah, auth, adminPpk, skop, ubahSkop, domainSektor, layak, ubahLayak }: {
  layak: SenaraiLayak | null; ubahLayak: (l: SenaraiLayak | null) => void;
  domainSektor?: Set<string> | null; // pegawai: domain dalam sektornya sahaja
  disahkan: Peraturan | null; lalai: Peraturan; bolehSahkan: boolean; sahkan: (p: Peraturan) => void; versi: VersiPeraturan[];
  dataUji: DataSet; namaSekolah: Map<string, string>; auth: PPDAuthApi; adminPpk: boolean; skop: Record<string, SkopPegawai>; ubahSkop: (s: Record<string, SkopPegawai>) => void;
}) {
  const [draf, setDraf] = useState<Peraturan>(() => structuredClone(disahkan || lalai));
  const [teks, setTeks] = useState("");
  const [namaFail, setNamaFail] = useState("");
  const [sibuk, setSibuk] = useState<string | null>(null);
  const [ralat, setRalat] = useState("");
  const [catatan, setCatatan] = useState<string[]>([]);
  const [berjaya, setBerjaya] = useState(false);
  const [bahagian, setBahagian] = useState<"peraturan" | "rujukan" | "versi" | "pegawai">("peraturan");
  const failRef = useRef<HTMLInputElement>(null);

  const isu = semakPeraturan(draf);
  const jumlah = jumlahPemberat(draf);
  // Simulasi kesan sebelum pengesahan (dikira di pelayar dengan data semasa)
  const drafTangguh = useDeferredValue(draf);
  const kini = useMemo(() => ringkas(semakPeraturan(drafTangguh).length ? null : analisis(dataUji, drafTangguh, namaSekolah)), [drafTangguh, dataUji, namaSekolah]);
  const asal = useMemo(() => ringkas(disahkan ? analisis(dataUji, disahkan, namaSekolah) : null), [disahkan, dataUji, namaSekolah]);
  const ubahDomain = (i: number, ubah: Partial<Domain>) => { setBerjaya(false); setDraf((p) => ({ ...p, domain: p.domain.map((d, j) => (j === i ? { ...d, ...ubah } : d)) })); };
  const ubahGlobal = (ubah: Partial<Peraturan>) => { setBerjaya(false); setDraf((p) => ({ ...p, ...ubah })); };

  async function bacaFail(f: File) {
    setRalat("");
    setNamaFail(f.name);
    try {
      setSibuk("Membaca dokumen…");
      setTeks(f.name.toLowerCase().endsWith(".pdf") ? await teksPdf(f) : await f.text());
    } catch {
      setRalat("Dokumen tidak dapat dibaca. Pastikan PDF mengandungi teks (bukan imej imbasan), atau tampal teksnya.");
    } finally {
      setSibuk(null);
    }
  }
  async function jana() {
    setRalat(""); setCatatan([]); setSibuk("AI sedang mengekstrak domain, pemberat dan ambang…");
    try {
      const r = await fetch("/api/ai/ppk-peraturan", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ teks, namaFail }) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(j.ralat || "Pengekstrakan gagal.");
      setDraf(j.peraturan);
      setCatatan(j.catatan || []);
      setBerjaya(false);
    } catch (e) {
      setRalat((e as Error).message);
    } finally {
      setSibuk(null);
    }
  }

  // Pegawai biasa: ringkasan peraturan yang disahkan (baca sahaja)
  if (!bolehSahkan) {
    return (
      <Card>
        <TajukBahagian tajuk="Peraturan JPN yang digunakan" sub={disahkan?.disahkan ? <>Versi aktif disahkan oleh {disahkan.disahkan.nama} pada {new Date(disahkan.disahkan.t).toLocaleDateString("ms-MY")} · {disahkan.sumber}</> : "Belum ada peraturan disahkan. Superadmin akan menyemak dan mengesahkannya."} />
        {disahkan && (
          <div className="mt-4 rounded-xl bg-[#6941c6]/[0.06] p-4 text-sm leading-relaxed text-gray-700 ring-1 ring-[#6941c6]/15 ring-inset">
            <b className="text-[#13406e]">Cara peraturan ini berfungsi:</b> setiap guru diberi <b>skor keperluan</b> 0–100 bagi setiap domain daripada data (contohnya skor PdPc rendah menaikkan keperluan Pedagogi). Jika skor itu mencapai <b>ambang</b>, domain itu <b>kritikal</b> dan guru dicadangkan untuk kursus berkaitan. <b>Pemberat</b> menentukan kepentingan domain dalam skor keutamaan keseluruhan. Tekan ⓘ di mana-mana bahagian aplikasi untuk penerangan lanjut.
          </div>
        )}
        {disahkan && (
          <ul className="mt-4 grid gap-3 sm:grid-cols-2">
            {disahkan.domain.filter((d) => !domainSektor || domainSektor.has(d.id)).map((d) => (
              <li key={d.id} className="rounded-xl p-4 ring-1 ring-gray-200 ring-inset">
                <div className="flex items-start justify-between gap-3"><h3 className="text-sm font-semibold text-gray-900">{d.nama}</h3><span className="flex items-center gap-0.5"><Badge variant="neutral">Pemberat {d.pemberat}%</Badge><Info k="pemberat" /></span></div>
                <p className="mt-1 text-xs text-gray-500">Kritikal apabila skor keperluan ≥ <b className="text-gray-800">{d.ambang}</b> · {KATEGORI[d.kategori]?.label}</p>
                <p className="mt-2 text-sm text-gray-700">{d.kursus}</p>
                {d.klausa && <p className="mt-2 border-l-2 border-[#c8962a] pl-2 text-xs text-gray-500 italic">{d.klausa}</p>}
              </li>
            ))}
          </ul>
        )}
      </Card>
    );
  }

  return (
    <div className="space-y-5">
      <TabPil tab={[{ id: "peraturan", label: "Peraturan" }, { id: "rujukan", label: "Rujukan KPM & layak dibida" }, { id: "versi", label: `Sejarah versi (${versi.length})` }, { id: "pegawai", label: "Sektor & pegawai" }]} aktif={bahagian} pilih={setBahagian} label="Bahagian peraturan" />
      {bahagian === "peraturan" && <>
      <details className="group rounded-xl border border-gray-200 bg-white shadow-xs" open={!disahkan}>
        <summary className="flex cursor-pointer list-none items-center justify-between gap-3 p-5">
          <span className="flex items-center gap-3">
            <span className="grid size-9 place-items-center rounded-lg bg-[#6941c6]/10 text-[#6941c6]"><Sparkles className="size-4" aria-hidden /></span>
            <span><span className="block text-sm font-semibold text-gray-900">Import daripada garis panduan JPN (AI)</span><span className="block text-xs text-gray-500">Muat naik PDF atau tampal teks; AI menjana draf jadual di bawah untuk anda semak.</span></span>
          </span>
          <ChevronDown className="size-4 text-gray-500 transition group-open:rotate-180" aria-hidden />
        </summary>
      <div className="border-t border-gray-100 p-5">
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_260px]">
          <div className="min-w-0">
            <Label htmlFor="ppk-teks">Teks garis panduan JPN</Label>
            <Textarea id="ppk-teks" rows={7} value={teks} onChange={(e) => setTeks(e.target.value)} placeholder="Tampal teks garis panduan, matriks pemberatan, definisi domain latihan dan syarat ambang di sini…" />
            <p className="mt-1 text-xs text-gray-500">{teks ? `${teks.length.toLocaleString("ms-MY")} aksara${namaFail ? ` daripada ${namaFail}` : ""}` : "Hanya teks dokumen dihantar ke AI. Tiada data guru atau sekolah."}</p>
          </div>
          <div className="flex flex-col gap-2">
            <input ref={failRef} type="file" accept=".pdf,.txt,.md" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) bacaFail(f); e.target.value = ""; }} />
            <Button variant="secondary" onClick={() => failRef.current?.click()} disabled={!!sibuk}><FileUp className="size-4" aria-hidden /> Muat naik PDF / teks</Button>
            <Button onClick={jana} disabled={!!sibuk || teks.trim().length < 200}><Sparkles className="size-4" aria-hidden /> Jana jadual dengan AI</Button>
            <Button variant="ghost" onClick={() => { setDraf(structuredClone(lalai)); setCatatan([]); setBerjaya(false); }} disabled={!!sibuk}>Guna peraturan contoh</Button>
            {sibuk && <p className="animate-pulse text-xs text-gray-600" aria-live="polite">{sibuk}</p>}
          </div>
        </div>
        {ralat && <Callout variant="error" className="mt-3">{ralat}</Callout>}
        {catatan.length > 0 && (
          <Callout variant="warning" tajuk="Catatan AI: semak sebelum mengesahkan" className="mt-3">
            <ul className="list-disc space-y-0.5 pl-5">{catatan.map((c, i) => <li key={i}>{c}</li>)}</ul>
          </Callout>
        )}
      </div>
      </details>

      <Card>
        <TajukBahagian
          tajuk="Jadual domain latihan, pemberat dan ambang"
          sub={<>Sumber: {draf.sumber}{disahkan?.disahkan && <> · Disahkan oleh {disahkan.disahkan.nama} pada {new Date(disahkan.disahkan.t).toLocaleString("ms-MY")}</>}</>}
          kanan={<Badge variant={Math.abs(jumlah - 100) < 0.01 ? "success" : "error"}>Jumlah pemberat {jumlah}%</Badge>}
        />
        <TableRoot className="mt-4">
          <Table>
            <thead>
              <tr><Th>Domain latihan <Info k="domain" /></Th><Th>Kategori data <Info k="kategori" /></Th><Th>Kod KPM <Info teks="Kluster dan fokus PPK KPM 2027–2035, elemen kemampanan (KM01–KM04) dan Teras RPM (T1–T7). Lalai ikut kategori data; laraskan ikut kandungan sebenar kursus. Lihat tab Rujukan KPM." label="kod KPM" /></Th><Th className="w-24">Pemberat % <Info k="pemberat" /></Th><Th className="w-24">Ambang <Info k="ambang" /></Th><Th>Klausa JPN <Info k="klausa" /></Th><Th>Cadangan kursus</Th><Th className="w-10"><span className="sr-only">Buang</span></Th></tr>
            </thead>
            <tbody>
              {draf.domain.map((d, i) => (
                <tr key={d.id} className="align-top">
                  <Td><Textarea aria-label="Nama domain" rows={2} value={d.nama} onChange={(e) => ubahDomain(i, { nama: e.target.value })} className="min-w-48 font-medium" /></Td>
                  <Td>
                    <Select aria-label="Kategori data" value={d.kategori} onChange={(e) => ubahDomain(i, { kategori: e.target.value as KategoriId })} className="min-w-44">
                      {Object.entries(KATEGORI).map(([id, k]) => <option key={id} value={id}>{k.label}</option>)}
                    </Select>
                    <p className="mt-1 text-[11px] leading-snug text-gray-500">{Object.entries(KATEGORI[d.kategori]?.petunjuk || {}).map(([pid, w]) => `${PETUNJUK[pid as PetunjukId].label} ${w}%`).join(" + ")}</p>
                  </Td>
                  <Td><PilihKod d={d} ubah={(kpm) => ubahDomain(i, { kpm })} /></Td>
                  <Td><Input aria-label="Pemberat" type="number" min={0} max={100} value={d.pemberat} onChange={(e) => ubahDomain(i, { pemberat: Number(e.target.value) })} /></Td>
                  <Td><Input aria-label="Ambang kritikal" type="number" min={0} max={100} value={d.ambang} onChange={(e) => ubahDomain(i, { ambang: Number(e.target.value) })} /></Td>
                  <Td><Textarea aria-label="Klausa JPN" rows={2} value={d.klausa} onChange={(e) => ubahDomain(i, { klausa: e.target.value })} className="min-w-52" /></Td>
                  <Td><Textarea aria-label="Cadangan kursus" rows={2} value={d.kursus} onChange={(e) => ubahDomain(i, { kursus: e.target.value })} className="min-w-52" /></Td>
                  <Td><Button variant="ghost" aria-label={`Buang ${d.nama}`} onClick={() => ubahGlobal({ domain: draf.domain.filter((_, j) => j !== i) })}><Trash2 className="size-4" aria-hidden /></Button></Td>
                </tr>
              ))}
            </tbody>
          </Table>
        </TableRoot>
        <Button variant="secondary" className="mt-3" onClick={() => ubahGlobal({ domain: [...draf.domain, { id: `d${Date.now().toString(36)}`, nama: "", kategori: "pedagogi", pemberat: 0, ambang: 40, klausa: "", kursus: "" }] })}><Plus className="size-4" aria-hidden /> Tambah domain</Button>

        <div className="mt-5 grid gap-4 sm:grid-cols-3">
          <div><Label htmlFor="ppk-as">Ambang sekolah berkeperluan tinggi (% guru kritikal)</Label><Input id="ppk-as" type="number" min={0} max={100} value={draf.ambangSekolah} onChange={(e) => ubahGlobal({ ambangSekolah: Number(e.target.value) })} /></div>
          <div><Label htmlFor="ppk-ap">Ambang jurang persepsi SSKD vs SK@S Std 4 (mata)</Label><Input id="ppk-ap" type="number" min={0} max={100} value={draf.ambangJurangPersepsi} onChange={(e) => ubahGlobal({ ambangJurangPersepsi: Number(e.target.value) })} /></div>
          <div><Label htmlFor="ppk-ai">Ambang inflasi TP PBD (mata peratus)</Label><Input id="ppk-ai" type="number" min={0} max={100} value={draf.ambangInflasiPBD} onChange={(e) => ubahGlobal({ ambangInflasiPBD: Number(e.target.value) })} /></div>
        </div>

        <p className="mt-4 text-xs leading-relaxed text-gray-500">Skor keperluan 0–100 (lebih tinggi = lebih perlu latihan) = purata berpemberat petunjuk dalam kategori data domain. Domain kritikal apabila skor ≥ ambang. Skor keutamaan guru = purata berpemberat skor domain yang berkaitan, mengikut pemberat di atas.</p>

        <div className="mt-5 rounded-lg bg-gray-50 p-4 ring-1 ring-gray-200 ring-inset">
          <h3 className="text-sm font-semibold text-gray-900">Simulasi kesan peraturan ini</h3>
          <p className="text-xs text-gray-500">Dikira serta-merta dengan data di Tab 2{asal ? ", dibandingkan dengan peraturan yang sedang disahkan" : ""}. Laraskan ambang ikut kapasiti latihan sebelum mengesahkan.</p>
          {kini ? (
            <>
              <div className="mt-3 grid gap-3 sm:grid-cols-3">
                <Metrik label="Guru berkeperluan kritikal" info={<Info k="kritikal" />} nilai={`${kini.guru} / ${kini.jumlahGuru}`} nota={beza(kini.guru, asal?.guru).trim() || undefined} />
                <Metrik label="Tempat kursus diperlukan" info={<Info k="tempatKursus" />} nilai={kini.tempat} nota={beza(kini.tempat, asal?.tempat).trim() || undefined} />
                <Metrik label="Sekolah berkeperluan tinggi" info={<Info k="sekolahTinggi" />} nilai={kini.sekolah} nota={beza(kini.sekolah, asal?.sekolah).trim() || undefined} />
              </div>
              <ul className="mt-3 grid gap-x-6 gap-y-1 text-sm sm:grid-cols-2">
                {Object.entries(kini.domain).map(([n, v]) => <li key={n} className="flex justify-between gap-3"><span className="truncate">{n}</span><span className="tabular-nums">{v} guru{asal?.domain[n] != null && asal.domain[n] !== v ? <span className="text-gray-500"> (semasa {asal.domain[n]})</span> : null}</span></li>)}
              </ul>
            </>
          ) : <p className="mt-2 text-sm text-gray-500">Betulkan isu di bawah untuk melihat simulasi.</p>}
        </div>

        {isu.length > 0 && <Callout variant="warning" className="mt-4"><ul className="list-disc space-y-0.5 pl-5">{isu.map((x) => <li key={x}>{x}</li>)}</ul></Callout>}
        {berjaya && <Callout variant="success" className="mt-4" tajuk="Peraturan disahkan">Analisis di Tab 2, 3 dan 4 kini menggunakan peraturan ini.</Callout>}
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <Button onClick={() => { sahkan(draf); setBerjaya(true); }} disabled={!bolehSahkan || isu.length > 0}><CheckCircle2 className="size-4" aria-hidden /> Sahkan Peraturan</Button>
          {!bolehSahkan && <span className="text-xs text-gray-500">Hanya Superadmin boleh mengesahkan peraturan.</span>}
        </div>
      </Card>

      </>}

      {bahagian === "versi" && <Card>
        <TajukBahagian tajuk="Sejarah versi peraturan" sub="Setiap pengesahan disimpan sebagai versi baharu. Versi digunakan dalam eksport POL dan kitaran TNA untuk audit." />
        {versi.length ? (
          <TableRoot className="mt-3">
            <Table>
              <thead><tr><Th>Versi</Th><Th>Disahkan</Th><Th>Oleh</Th><Th>Sumber</Th><Th className="text-right">Domain</Th><Th><span className="sr-only">Tindakan</span></Th></tr></thead>
              <tbody>
                {versi.map((v, i) => (
                  <tr key={v.id}>
                    <Td><b>v{v.versi}</b>{i === 0 && <Badge variant="success" className="ml-2">Aktif</Badge>}</Td>
                    <Td className="text-xs">{new Date(v.t).toLocaleString("ms-MY")}</Td>
                    <Td className="text-xs">{v.nama}</Td>
                    <Td className="max-w-xs truncate text-xs">{v.peraturan.sumber}</Td>
                    <Td className="text-right tabular-nums">{v.peraturan.domain.length}</Td>
                    <Td><Button variant="ghost" onClick={() => { setDraf(structuredClone({ ...v.peraturan, disahkan: null })); setBerjaya(false); setBahagian("peraturan"); window.scrollTo({ top: 0, behavior: "smooth" }); }}><History className="size-4" aria-hidden /> Muat sebagai draf</Button></Td>
                  </tr>
                ))}
              </tbody>
            </Table>
          </TableRoot>
        ) : <p className="mt-3 text-sm text-gray-500">Belum ada versi disahkan.</p>}
      </Card>}

      {bahagian === "rujukan" && <RujukanKpm domain={draf.domain} layak={layak} ubahLayak={ubahLayak} boleh={bolehSahkan} />}
      {bahagian === "pegawai" && adminPpk && <SkopPegawaiKad auth={auth} skop={skop} ubahSkop={ubahSkop} namaSekolah={namaSekolah} dataUji={dataUji} />}
    </div>
  );
}
