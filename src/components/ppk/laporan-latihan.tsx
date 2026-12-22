"use client";

// Laporan pelaksanaan latihan (selepas dilaksana) dan butang dokumen: kertas cadangan, OPR, kalendar.
import { CalendarPlus, Check, Download, FileText, Lock, ImagePlus, Loader2, ScrollText, Trash2, WandSparkles } from "lucide-react";
import { useState } from "react";
import { Button, Input, Label, Textarea } from "@/components/tremor/ui";
import { dataAi, panggilAi, type Opr } from "@/lib/ppk/bantu-ai";
import { dokKertasCadangan, dokOprPenuh, muatTurunIcs, type Format } from "@/lib/ppk/dokumen";
import { PratontonDok } from "./pratonton-dokumen";
import type { KodKpm } from "@/lib/ppk/kpm";
import { ALIRAN_JPN, HAD_GAMBAR, JENIS_BUKTI, semakLaporan, urlGambar, type GambarLaporan, type LaporanLatihan, type Latihan } from "@/lib/ppk/latihan";

// Butang dokumen dengan pilihan format: [ikon Label | Word | PDF]
export function ButangDok({ ikon, label, jana, kecil, disabled }: { ikon: React.ReactNode; label: string; jana: (f: Format) => Promise<void>; kecil?: boolean; disabled?: boolean }) {
  const [sibuk, setSibuk] = useState<Format | null>(null);
  const [ralat, setRalat] = useState("");
  const tekan = async (f: Format) => {
    setSibuk(f); setRalat("");
    try { await jana(f); } catch (x) { setRalat((x as Error).message || "Dokumen gagal dijana."); } finally { setSibuk(null); }
  };
  const btn = `inline-flex items-center gap-1 px-2.5 font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 ${kecil ? "py-1 text-xs" : "py-1.5 text-sm"}`;
  return (
    <span className="inline-flex flex-col">
      <span className="inline-flex items-stretch divide-x divide-slate-200 overflow-hidden rounded-md bg-white shadow-xs ring-1 ring-slate-300 ring-inset" role="group" aria-label={label}>
        <span className={`inline-flex items-center gap-1.5 px-2.5 font-medium text-slate-900 ${kecil ? "text-xs" : "text-sm"}`}>{ikon}{label}</span>
        {(["docx", "pdf"] as const).map((f) => (
          <button key={f} type="button" className={btn} onClick={() => tekan(f)} disabled={disabled || !!sibuk} aria-label={`Muat turun ${label} (${f === "docx" ? "Word" : "PDF"})`}>
            {sibuk === f ? <Loader2 className="size-3.5 animate-spin" aria-hidden /> : <Download className="size-3.5" aria-hidden />}{f === "docx" ? "Word" : "PDF"}
          </button>
        ))}
      </span>
      {ralat && <span className="mt-1 text-xs text-rose-700" role="alert">{ralat}</span>}
    </span>
  );
}

// Dokumen latihan dengan pratonton dalam sistem:
//  - Kertas cadangan: pemilik sebaik sahaja rancangan lengkap diisi; Admin bagi latihan yang dihantar; semua selepas diluluskan.
//  - Laporan OPR: hanya selepas latihan Selesai.
export function TindakanDokumen({ l, kod, kecil, lengkap, admin }: { l: Latihan; kod: KodKpm; kecil?: boolean; lengkap?: boolean; admin?: boolean }) {
  const [ralat, setRalat] = useState("");
  const [lihat, setLihat] = useState<"kertas" | "opr" | null>(null);
  const kertas = ALIRAN_JPN.includes(l.aliran) || !!lengkap || (!!admin && l.aliran !== "draf");
  const opr = l.aliran === "selesai" && !!l.laporan?.opr;
  if (!kertas && !opr && !l.tarikh) return null;
  const kelas = kecil ? "py-1.5 text-xs" : "";
  return (
    <div className="flex flex-wrap items-center gap-2">
      {kertas && <Button variant="secondary" className={kelas} onClick={() => setLihat("kertas")}><FileText className="size-4 text-[#1E40AF]" aria-hidden /> Kertas cadangan</Button>}
      {opr && <Button variant="secondary" className={kelas} onClick={() => setLihat("opr")}><ScrollText className="size-4 text-[#1E40AF]" aria-hidden /> Laporan OPR</Button>}
      {l.tarikh && <Button variant="secondary" className={kelas} onClick={() => { setRalat(""); try { muatTurunIcs(l); } catch (x) { setRalat((x as Error).message); } }}><CalendarPlus className="size-4" aria-hidden /> Tambah ke kalendar</Button>}
      {!kertas && !ALIRAN_JPN.includes(l.aliran) && <span className="text-xs text-slate-500">Kertas cadangan tersedia selepas semua maklumat wajib diisi.</span>}
      {ralat && <span className="text-xs text-rose-700" role="alert">{ralat}</span>}
      {lihat === "kertas" && <PratontonDok tajuk={`Kertas cadangan${ALIRAN_JPN.includes(l.aliran) ? "" : " (draf)"}`} jana={() => dokKertasCadangan(l, kod)} tutup={() => setLihat(null)} />}
      {lihat === "opr" && <PratontonDok tajuk="Laporan OPR" jana={() => dokOprPenuh(l)} tutup={() => setLihat(null)} />}
    </div>
  );
}

export function PanelLaporan({ l, kod, boleh, ubah }: { l: Latihan; kod: KodKpm; boleh: boolean; ubah: (r: LaporanLatihan) => void }) {
  const r = l.laporan || {};
  const [sibuk, setSibuk] = useState(false);
  const [ralat, setRalat] = useState("");
  const set = (u: Partial<LaporanLatihan>) => ubah({ ...r, ...u });
  const isu = semakLaporan(l);
  async function janaOpr() {
    setSibuk(true); setRalat("");
    try {
      const o = await panggilAi<Opr>({ mod: "opr", latihan: dataAi(l, kod) });
      set({ opr: { ...o, t: Date.now() } });
    } catch (x) { setRalat((x as Error).message); } finally { setSibuk(false); }
  }
  const togol = (j: string) => set({ jenisBukti: (r.jenisBukti || []).includes(j) ? (r.jenisBukti || []).filter((x) => x !== j) : [...(r.jenisBukti || []), j] });
  return (
    <fieldset disabled={!boleh} className="space-y-4 [&_input:disabled]:cursor-default [&_input:disabled]:bg-slate-50 [&_input:disabled]:text-slate-700 [&_textarea:disabled]:cursor-default [&_textarea:disabled]:bg-slate-50 [&_textarea:disabled]:text-slate-700">
      {boleh ? (
        <p className="rounded-lg bg-blue-50 px-3 py-2 text-xs text-blue-950 ring-1 ring-blue-600/15 ring-inset">
          Isi laporan selepas latihan dilaksanakan. AI akan menjana laporan satu muka surat (OPR) daripada isian anda. Latihan hanya boleh ditanda <b>Selesai</b> selepas laporan lengkap.
        </p>
      ) : (
        <p className="flex items-start gap-2 rounded-lg bg-slate-100 px-3 py-2 text-xs text-slate-700 ring-1 ring-slate-300 ring-inset">
          <Lock className="mt-0.5 size-3.5 shrink-0" aria-hidden />
          <span>{l.aliran === "selesai" ? "Laporan ini dikunci kerana latihan telah ditanda Selesai. Paparan baca sahaja; muat turun laporan melalui butang Laporan OPR di bawah." : "Laporan boleh diisi oleh pegawai yang merancang latihan ini selepas latihan ditanda Dilaksana."}</span>
        </p>
      )}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
        <div><Label htmlFor={`lh-${l.id}`}>Peserta hadir <span className="text-rose-700">*</span></Label><Input id={`lh-${l.id}`} type="number" min={0} value={r.hadir ?? ""} onChange={(e) => set({ hadir: e.target.value === "" ? undefined : Number(e.target.value) })} placeholder={l.peserta ? `daripada ${l.peserta}` : ""} /></div>
        <div><Label htmlFor={`lt-${l.id}`}>Tarikh sebenar <span className="text-rose-700">*</span></Label><Input id={`lt-${l.id}`} type="date" value={r.tarikhSebenar || ""} onChange={(e) => set({ tarikhSebenar: e.target.value || undefined, tarikhTamatSebenar: r.tarikhTamatSebenar && r.tarikhTamatSebenar < e.target.value ? e.target.value : r.tarikhTamatSebenar })} /></div>
        <div><Label htmlFor={`ltt-${l.id}`}>Hingga</Label><Input id={`ltt-${l.id}`} type="date" min={r.tarikhSebenar} value={r.tarikhTamatSebenar || ""} onChange={(e) => set({ tarikhTamatSebenar: e.target.value || undefined })} /></div>
        <div><Label htmlFor={`lk-${l.id}`}>Kos sebenar (RM)</Label><Input id={`lk-${l.id}`} type="number" min={0} value={r.kos ?? ""} onChange={(e) => set({ kos: e.target.value === "" ? undefined : Number(e.target.value) })} /></div>
      </div>
      <div><Label htmlFor={`la-${l.id}`}>Ringkasan aktiviti <span className="text-rose-700">*</span></Label><Textarea id={`la-${l.id}`} rows={3} value={r.aktiviti || ""} onChange={(e) => set({ aktiviti: e.target.value })} placeholder="Contoh: Ceramah PBD oleh SISC+, bengkel membina instrumen pentaksiran dalam kumpulan, pembentangan hasil." /></div>
      <div><Label htmlFor={`lr-${l.id}`}>Refleksi dan keberkesanan <span className="text-rose-700">*</span></Label><Textarea id={`lr-${l.id}`} rows={3} value={r.refleksi || ""} onChange={(e) => set({ refleksi: e.target.value })} placeholder="Contoh: 90% peserta menilai bengkel sangat berkesan; peserta berjaya menghasilkan 25 instrumen PBD." /></div>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div><Label htmlFor={`lp-${l.id}`}>Isu dan penambahbaikan</Label><Textarea id={`lp-${l.id}`} rows={2} value={r.penambahbaikan || ""} onChange={(e) => set({ penambahbaikan: e.target.value })} /></div>
        <div><Label htmlFor={`ls-${l.id}`}>Tindakan susulan</Label><Textarea id={`ls-${l.id}`} rows={2} value={r.tindakSusul || ""} onChange={(e) => set({ tindakSusul: e.target.value })} placeholder="Contoh: Pemantauan PdPc guru peserta pada Ogos–September." /></div>
      </div>
      <div>
        <span className="mb-1.5 block text-sm font-medium text-slate-900">Bukti yang ada <span className="text-rose-700">*</span></span>
        <div className="flex flex-wrap gap-2">
          {JENIS_BUKTI.map((j) => {
            const auto = j === "Gambar aktiviti" && !!r.gambar?.length; // ditanda automatik apabila ada gambar dimuat naik
            const pilih = auto || (r.jenisBukti || []).includes(j);
            return (
              <label key={j} title={auto ? "Ditanda automatik kerana gambar aktiviti telah dimuat naik" : undefined}
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs ring-1 ring-inset has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-[#1E40AF] ${pilih ? "bg-[#1E40AF] text-white ring-[#1E40AF]" : "bg-white text-slate-700 ring-slate-300"} ${boleh && !auto ? "cursor-pointer hover:ring-[#1E40AF]" : "cursor-default opacity-70"}`}>
                <input type="checkbox" className="sr-only" checked={pilih} disabled={auto} onChange={() => togol(j)} />{pilih && <Check className="size-3" aria-hidden />}{j}
              </label>
            );
          })}
        </div>
        <Label htmlFor={`lb-${l.id}`} className="mt-3">Pautan folder bukti <span className="font-normal text-slate-500">(OneDrive / Google Drive)</span></Label>
        <Input id={`lb-${l.id}`} type="url" value={r.bukti || ""} onChange={(e) => set({ bukti: e.target.value })} placeholder="https://" />
        <p className="mt-1 text-[11px] text-slate-500">Simpan senarai kehadiran bernama dalam folder jabatan yang terhad, bukan dalam aplikasi ini.</p>
      </div>

      <PanelGambar l={l} gambar={r.gambar || []} boleh={boleh} tukar={(gambar) => set({ gambar })} />

      <section className="rounded-lg ring-1 ring-violet-600/20 ring-inset">
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-t-lg bg-violet-50 px-4 py-2.5">
          <h4 className="flex items-center gap-1.5 text-sm font-semibold text-violet-950"><ScrollText className="size-4" aria-hidden /> Laporan OPR</h4>
          {boleh && <Button variant={r.opr ? "secondary" : "primary"} className="py-1.5" onClick={janaOpr} disabled={sibuk || !(r.aktiviti?.trim() && r.refleksi?.trim())}>
            {sibuk ? <><Loader2 className="size-4 animate-spin" aria-hidden /> Menjana…</> : <><WandSparkles className="size-4" aria-hidden /> {r.opr ? "Jana semula" : "Jana dengan AI"}</>}
          </Button>}
        </div>
        <div className="space-y-2 px-4 py-3 text-sm">
          {!r.opr ? <p className="text-slate-600">Isi ringkasan aktiviti dan refleksi, kemudian jana laporan. Anda boleh menyunting ringkasannya selepas dijana.</p> : (
            <>
              <Label htmlFor={`lo-${l.id}`}>Ringkasan</Label>
              <Textarea id={`lo-${l.id}`} rows={3} value={r.opr.ringkasan} onChange={(e) => set({ opr: { ...r.opr!, ringkasan: e.target.value } })} />
              {([["objektif", "Objektif"], ["pencapaian", "Pencapaian dan dapatan"], ["isu", "Isu dan cabaran"], ["cadangan", "Cadangan dan tindakan susulan"]] as const).map(([k, lb]) => (
                <div key={k}>
                  <Label htmlFor={`lo-${k}-${l.id}`}>{lb} <span className="font-normal text-slate-500">(satu perkara setiap baris)</span></Label>
                  <Textarea id={`lo-${k}-${l.id}`} rows={Math.max(2, r.opr![k].length)} value={r.opr![k].join("\n")} onChange={(e) => set({ opr: { ...r.opr!, [k]: e.target.value.split("\n") } })} />
                </div>
              ))}
            </>
          )}
          {ralat && <p className="text-xs text-rose-700" role="alert">{ralat}</p>}
        </div>
      </section>
      {isu.length > 0 && boleh && <p className="text-xs text-amber-800">Sebelum ditanda Selesai: {isu.join(" ")}</p>}
    </fieldset>
  );
}

// Mampatkan gambar di peranti: sisi terpanjang ≤ 1600 px, JPEG (buang metadata EXIF termasuk lokasi GPS)
async function mampat(f: File): Promise<string> {
  const bmp = await createImageBitmap(f, { imageOrientation: "from-image" });
  for (const [maks, q] of [[1600, 0.82], [1280, 0.75], [1024, 0.7]] as const) {
    const k = Math.min(1, maks / Math.max(bmp.width, bmp.height));
    const c = Object.assign(document.createElement("canvas"), { width: Math.round(bmp.width * k), height: Math.round(bmp.height * k) });
    c.getContext("2d")!.drawImage(bmp, 0, 0, c.width, c.height);
    const url = c.toDataURL("image/jpeg", q);
    if (url.length * 0.75 < 850 * 1024) { bmp.close(); return url; }
  }
  bmp.close();
  throw new Error("Gambar terlalu besar.");
}

function PanelGambar({ l, gambar, boleh, tukar }: { l: Latihan; gambar: GambarLaporan[]; boleh: boolean; tukar: (g: GambarLaporan[]) => void }) {
  const [sibuk, setSibuk] = useState("");
  const [ralat, setRalat] = useState("");
  const baki = HAD_GAMBAR - gambar.length;
  async function muatNaik(fail: FileList | null) {
    const senarai = [...(fail || [])].filter((f) => f.type.startsWith("image/")).slice(0, baki);
    if (!senarai.length) return;
    setRalat("");
    const baru: GambarLaporan[] = [];
    try {
      for (const [i, f] of senarai.entries()) {
        setSibuk(`Memuat naik ${i + 1}/${senarai.length}…`);
        const data = await mampat(f);
        const r = await fetch("/api/ppk/gambar", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ latihan: l.id, data }) });
        const j = await r.json().catch(() => ({}));
        if (!r.ok) throw new Error(j.ralat || "Gambar gagal dimuat naik.");
        baru.push({ id: j.id, kapsyen: "" });
      }
    } catch (x) { setRalat((x as Error).message); } finally {
      if (baru.length) tukar([...gambar, ...baru]);
      setSibuk("");
    }
  }
  async function buang(id: string) {
    setRalat("");
    const r = await fetch(urlGambar(l.id, id), { method: "DELETE" });
    if (!r.ok && r.status !== 404) { setRalat((await r.json().catch(() => ({}))).ralat || "Gambar gagal dipadam."); return; }
    tukar(gambar.filter((g) => g.id !== id));
  }
  return (
    <section>
      <div className="mb-1.5 flex flex-wrap items-baseline justify-between gap-2">
        <span className="text-sm font-medium text-slate-900">Gambar aktiviti <span className="text-rose-700">*</span> <span className="font-normal text-slate-500">({gambar.length}/{HAD_GAMBAR}; 4 yang pertama dimasukkan dalam OPR)</span></span>
        {sibuk && <span className="flex items-center gap-1 text-xs text-slate-600"><Loader2 className="size-3.5 animate-spin" aria-hidden /> {sibuk}</span>}
      </div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {gambar.map((g, i) => (
          <figure key={g.id} className="overflow-hidden rounded-lg bg-white ring-1 ring-slate-200">
            <div className="relative aspect-[4/3] bg-slate-100">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={urlGambar(l.id, g.id)} alt={g.kapsyen || `Gambar aktiviti ${i + 1}`} className="size-full object-cover" loading="lazy" />
              {i < 4 && <span className="absolute top-1.5 left-1.5 rounded bg-slate-900/70 px-1.5 py-0.5 text-[10px] font-medium text-white">OPR</span>}
              {boleh && <button type="button" onClick={() => buang(g.id)} className="absolute top-1 right-1 rounded-md bg-white/90 p-2 text-rose-700 shadow-sm hover:bg-white" aria-label={`Padam gambar ${i + 1}`}><Trash2 className="size-4" aria-hidden /></button>}
            </div>
            <input aria-label={`Kapsyen gambar ${i + 1}`} value={g.kapsyen} maxLength={120} onChange={(e) => tukar(gambar.map((x) => (x.id === g.id ? { ...x, kapsyen: e.target.value } : x)))}
              placeholder="Kapsyen, contoh: Sesi bengkel berkumpulan" className="w-full border-t border-slate-100 px-2 py-1.5 text-xs outline-none focus:bg-blue-50/40" />
          </figure>
        ))}
        {boleh && baki > 0 && (
          <label className={`flex aspect-[4/3] cursor-pointer flex-col items-center justify-center gap-1 rounded-lg border-2 border-dashed border-slate-300 bg-slate-50 text-center text-xs text-slate-600 hover:border-[#1E40AF] hover:text-[#1E40AF] ${sibuk ? "pointer-events-none opacity-60" : ""}`}>
            <ImagePlus className="size-6" aria-hidden />
            <span className="font-medium">Tambah gambar</span>
            <span className="text-[11px] text-slate-500">JPEG/PNG, boleh pilih beberapa</span>
            <input type="file" accept="image/jpeg,image/png,image/webp,image/heic" multiple className="sr-only" onChange={(e) => { muatNaik(e.target.files); e.target.value = ""; }} />
          </label>
        )}
      </div>
      <p className="mt-1.5 text-[11px] text-slate-500">Gambar dimampatkan dan maklumat lokasi (EXIF) dibuang sebelum dimuat naik. Elakkan gambar yang menunjukkan dokumen peribadi atau senarai nama.</p>
      {ralat && <p className="mt-1 text-xs text-rose-700" role="alert">{ralat}</p>}
    </section>
  );
}
