"use client";

// Semak & Gabung (Admin Analisis PPK): semak latihan semua pegawai, lulus atau pulangkan dengan komen,
// lihat amaran automatik, dan eksport Templet PPK PPP JPN gabungan seluruh daerah.
import type { Jadual } from "@/lib/ppk/kpm";
import { JadualKitaran } from "./jadual-kitaran";
import { AlertTriangle, Check, ClipboardList, FileSpreadsheet, Inbox, Undo2, UsersRound, Wallet } from "lucide-react";
import { Fragment, useMemo, useState } from "react";
import { Button, Callout, Input, Kosong, Label, Select, Table, TableRoot, Td, Th } from "@/components/tremor/ui";
import { muatTurunTemplet } from "@/lib/ppk/fail";
import { SEKTOR } from "@/lib/ppk/jenis";
import {
  ALIRAN, ALIRAN_JPN, barisTemplet, kodLatihan, kosLatihan, LEBAR_ABM, LEBAR_BUTIRAN, LEBAR_JPN, semakAmaran, TAJUK_ABM, TAJUK_BUTIRAN, TAJUK_JPN, tajukLatihan,
  type Aliran, type Latihan,
} from "@/lib/ppk/latihan";
import type { RancanganPol } from "@/lib/ppk/stor";
import { kritikalDomain, latihanBaharu, semakLengkap, tukarAliran, type KonteksLatihan } from "./penyunting-latihan";
import { KadKpi } from "./reka";
import { LencanaKod } from "./rujukan-kpm";
import { LencanaAi } from "./tab-latihan";
import { fmtTarikh } from "./tab-pol";

const RM = (n: number) => `RM ${Math.round(n).toLocaleString("ms-MY")}`;

export function TabSemak({ ctx, latihan, simpan, buka, versi, audit, polLama, padamPolLama, jadual, simpanJadual }: {
  jadual: Jadual; simpanJadual: (j: Jadual) => void;
  ctx: KonteksLatihan; latihan: Latihan[]; simpan: (l: Latihan) => void; buka: (l: Latihan, langkah?: number) => void; versi: number | null;
  audit: (e: Record<string, unknown>) => void; polLama: RancanganPol; padamPolLama: () => void;
}) {
  const [sektor, setSektor] = useState("");
  const [status, setStatus] = useState<"" | Aliran | "aktif">("aktif");
  const [pemilik, setPemilik] = useState("");
  const [cari, setCari] = useState("");
  const [pulang, setPulang] = useState<{ id: string; komen: string } | null>(null);
  const [sorot, setSorot] = useState<Set<string> | null>(null);

  const kritikal = useMemo(() => Object.fromEntries((ctx.peraturan?.domain || []).map((d) => [d.id, kritikalDomain(ctx, d.id)])), [ctx]);
  const amaran = useMemo(() => semakAmaran(latihan, { peraturan: ctx.peraturan, kritikal, layak: ctx.layak }), [latihan, ctx, kritikal]);
  const pegawai = [...new Map(latihan.map((l) => [l.pemilik, l.pemilikNama])).entries()].sort((a, b) => a[1].localeCompare(b[1]));
  const tapis = latihan
    .filter((l) => !sektor || l.sektor === sektor)
    .filter((l) => (status === "aktif" ? l.aliran !== "draf" : !status || l.aliran === status))
    .filter((l) => !pemilik || l.pemilik === pemilik)
    .filter((l) => !cari || `${tajukLatihan(l)} ${l.domainNama || ""} ${l.pemilikNama}`.toLowerCase().includes(cari.toLowerCase()))
    .filter((l) => !sorot || sorot.has(l.id))
    .sort((a, b) => (a.aliran === "dihantar" ? -1 : 0) - (b.aliran === "dihantar" ? -1 : 0) || (a.tarikh || "9").localeCompare(b.tarikh || "9"));
  const menunggu = latihan.filter((l) => l.aliran === "dihantar");
  const lulus = latihan.filter((l) => ALIRAN_JPN.includes(l.aliran));
  const kosLulus = lulus.reduce((a, l) => a + kosLatihan(l).jumlah, 0);
  const v = versi ? `v${versi}` : "tanpa-versi";
  const tarikh = new Date().toISOString().slice(0, 10);
  const adaLama = Object.values(polLama).some((r) => r && Object.keys(r).length);

  const lulusKan = (l: Latihan) => simpan(tukarAliran(l, "diluluskan", ctx.pengguna));
  function hantarPulang() {
    const l = latihan.find((x) => x.id === pulang?.id);
    if (!l || !pulang?.komen.trim()) return;
    simpan(tukarAliran(l, "dipulangkan", ctx.pengguna, pulang.komen.trim()));
    setPulang(null);
  }
  const sediaLulus = menunggu.filter((l) => !semakLengkap(l, ctx).length);

  async function eksport(jenis: "jpn" | "abm") {
    const senarai = [...lulus].sort((a, b) => (a.tarikh || "9").localeCompare(b.tarikh || "9"));
    const bar = barisTemplet(senarai, ctx.peraturan, ctx.layak, fmtTarikh);
    if (jenis === "jpn") {
      const jumlah = (i: number) => bar.reduce((a, r) => a + (Number(r.jpn[i]) || 0), 0);
      await muatTurunTemplet(`Perancangan_PPK_PPP_2027_PPD_Dalat_${v}_${tarikh}`, [
        { nama: "DALAT", atas: ["PERANCANGAN PPK PPP", "TAHUN 2027", "PPD DALAT"], tajuk: TAJUK_JPN, baris: [...bar.map((r) => r.jpn), ["", "", "", "", "JUMLAH", "", "", "", "", jumlah(9), "", jumlah(11), "", "", "", jumlah(15), "", jumlah(17)]], lebar: LEBAR_JPN },
        { nama: "Butiran perancangan", tajuk: TAJUK_BUTIRAN, baris: barisTemplet(latihan.filter((l) => l.aliran !== "draf"), ctx.peraturan, ctx.layak, fmtTarikh).map((r) => r.butiran), lebar: LEBAR_BUTIRAN },
      ]);
    } else {
      await muatTurunTemplet(`ABM_PPK_PPP_PPD_Dalat_${v}_${tarikh}`, [{ nama: "DALAT", atas: ["ABM 2028 PPK PPP", "TAHUN 2027"], tajuk: TAJUK_ABM, baris: bar.map((r) => r.abm), lebar: LEBAR_ABM }]);
    }
    audit({ tindakan: "ppk-eksport-pol", sasaranNama: `${jenis === "jpn" ? "Templet PPK PPP JPN" : "Format ABM"} gabungan (${senarai.length} latihan diluluskan, peraturan ${v})` });
  }

  // Pindahkan perancangan lama (satu kursus bagi setiap domain) kepada Latihan Saya sebagai latihan diluluskan
  function pindah() {
    for (const [nama, r] of Object.entries(polLama)) {
      if (!r || !Object.keys(r).length) continue;
      const d = ctx.peraturan?.domain.find((x) => x.nama === nama);
      const l = latihanBaharu(ctx, { ...r, domainId: d?.id, domainNama: nama, sumber: "pindahan", os21: r.os21 ?? r.kos, tajukPpk: r.tajukPpk || d?.kursus || nama });
      simpan(tukarAliran(l, "diluluskan", ctx.pengguna, "Dipindahkan daripada perancangan POL lama."));
    }
    padamPolLama();
  }

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KadKpi ikon={<Inbox className="size-[18px]" />} label="Menunggu semakan" nilai={menunggu.length} nota={sediaLulus.length ? `${sediaLulus.length} lengkap` : "–"} />
        <KadKpi ikon={<ClipboardList className="size-[18px]" />} label="Diluluskan" nilai={lulus.length} nota={`${latihan.filter((l) => l.aliran === "draf").length} masih draf`} />
        <KadKpi ikon={<Wallet className="size-[18px]" />} label="Kos diluluskan" nilai={RM(kosLulus)} nota="OS21 + OS29" />
        <KadKpi ikon={<UsersRound className="size-[18px]" />} label="Pegawai merancang" nilai={pegawai.length} nota={`${latihan.length} latihan`} />
      </div>

      <JadualKitaran jadual={jadual} simpan={simpanJadual} pengguna={ctx.pengguna} />

      {adaLama && (
        <Callout variant="default" tajuk="Perancangan POL lama ditemui">
          Perancangan kursus yang diisi sebelum ini (satu kursus bagi setiap domain) boleh dipindahkan ke senarai ini sebagai latihan diluluskan atas nama anda.
          <div className="mt-2"><Button variant="secondary" onClick={pindah}>Pindahkan sekarang</Button></div>
        </Callout>
      )}

      {/* Amaran automatik */}
      <section className="rounded-xl border border-slate-200 bg-white p-5">
        <div className="flex items-baseline justify-between gap-2">
          <h2 className="text-base font-semibold text-slate-900">Amaran automatik <span className="font-normal text-slate-500">({amaran.length})</span></h2>
          {sorot && <button type="button" className="text-sm font-medium text-primer underline" onClick={() => setSorot(null)}>Papar semua latihan</button>}
        </div>
        {amaran.length ? (
          <ul className="mt-3 space-y-1.5">
            {amaran.map((a, i) => (
              <li key={i} className={`flex flex-wrap items-start gap-2 rounded-lg px-3 py-2 text-sm ring-1 ring-inset ${a.tahap === "tinggi" ? "bg-rose-50 text-rose-950 ring-rose-600/15" : "bg-amber-50 text-amber-950 ring-amber-600/15"}`}>
                <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden />
                <span className="min-w-0 flex-1">{a.teks}</span>
                {a.id.length > 0 && <button type="button" className="text-xs font-semibold underline" onClick={() => { setSorot(new Set(a.id)); setStatus(""); }}>Lihat</button>}
              </li>
            ))}
          </ul>
        ) : <p className="mt-2 text-sm text-slate-500">Tiada pertindihan, tarikh berlaga atau kos luar biasa dikesan.</p>}
      </section>

      {/* Senarai */}
      <section className="rounded-xl border border-slate-200 bg-white">
        <div className="flex flex-wrap items-end justify-between gap-3 border-b border-slate-200 p-5">
          <div className="flex flex-wrap items-end gap-3">
            <div><Label htmlFor="sm-cari">Cari</Label><Input id="sm-cari" value={cari} onChange={(e) => setCari(e.target.value)} placeholder="Tajuk, domain, pegawai" className="w-56" /></div>
            <div><Label htmlFor="sm-status">Status</Label><Select id="sm-status" value={status} onChange={(e) => setStatus(e.target.value as Aliran | "" | "aktif")} className="w-44"><option value="aktif">Semua kecuali draf</option><option value="">Semua</option>{(Object.keys(ALIRAN) as Aliran[]).map((a) => <option key={a} value={a}>{ALIRAN[a].label}</option>)}</Select></div>
            <div><Label htmlFor="sm-sektor">Sektor</Label><Select id="sm-sektor" value={sektor} onChange={(e) => setSektor(e.target.value)} className="w-52"><option value="">Semua</option>{SEKTOR.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}</Select></div>
            <div><Label htmlFor="sm-pem">Pegawai</Label><Select id="sm-pem" value={pemilik} onChange={(e) => setPemilik(e.target.value)} className="w-52"><option value="">Semua</option>{pegawai.map(([id, n]) => <option key={id} value={id}>{n}</option>)}</Select></div>
          </div>
          <div className="flex flex-wrap gap-2">
            {sediaLulus.length > 1 && <Button variant="secondary" onClick={() => sediaLulus.forEach(lulusKan)}><Check className="size-4" aria-hidden /> Luluskan {sediaLulus.length} yang lengkap</Button>}
            <Button onClick={() => eksport("jpn")} disabled={!lulus.length} title="Latihan diluluskan sahaja"><FileSpreadsheet className="size-4" aria-hidden /> Templet JPN</Button>
            <Button variant="secondary" onClick={() => eksport("abm")} disabled={!lulus.length}><FileSpreadsheet className="size-4" aria-hidden /> Format ABM</Button>
          </div>
        </div>
        <TableRoot>
          <Table className="min-w-[900px]">
            <thead className="bg-slate-50"><tr><Th className="pl-5">Latihan</Th><Th>Pegawai</Th><Th>Tarikh</Th><Th className="text-right">Peserta</Th><Th className="text-right">Kos</Th><Th>Status</Th><Th className="pr-5 text-right">Tindakan</Th></tr></thead>
            <tbody>
              {tapis.map((l) => {
                const isu = semakLengkap(l, ctx);
                return (
                  <Fragment key={l.id}>
                    <tr className="align-top">
                      <Td className="pl-5">
                        <button type="button" className="text-left font-semibold text-slate-900 hover:text-primer hover:underline" onClick={() => buka(l, 4)}>{tajukLatihan(l)}</button>
                        <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-slate-500"><LencanaKod kod={kodLatihan(l, ctx.peraturan)} />{l.domainNama || "Luar analisis"}{l.semakanAi && <LencanaAi l={l} />}</div>
                        {isu.length > 0 && l.aliran === "dihantar" && <div className="mt-1 text-xs text-amber-700">{isu[0]}</div>}
                      </Td>
                      <Td className="text-xs">{l.pemilikNama}<div className="text-slate-500">{SEKTOR.find((s) => s.id === l.sektor)?.label || ""}</div></Td>
                      <Td className="text-xs whitespace-nowrap">{fmtTarikh(l.tarikh, l.tarikhTamat) || "–"}</Td>
                      <Td className="text-right tabular-nums">{l.peserta || "–"}</Td>
                      <Td className="text-right whitespace-nowrap tabular-nums">{kosLatihan(l).jumlah ? RM(kosLatihan(l).jumlah) : "–"}</Td>
                      <Td><span className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap ring-1 ring-inset ${ALIRAN[l.aliran].kelas}`}>{ALIRAN[l.aliran].label}</span></Td>
                      <Td className="pr-5 text-right whitespace-nowrap">
                        {["dihantar", "dipulangkan", "draf"].includes(l.aliran) && <Button className="mr-1.5 py-1.5" onClick={() => lulusKan(l)} disabled={isu.length > 0} title={isu.length ? isu.join(" ") : "Luluskan"}><Check className="size-4" aria-hidden /> Lulus</Button>}
                        {["dihantar", "diluluskan"].includes(l.aliran) && <Button variant="secondary" className="py-1.5" onClick={() => setPulang({ id: l.id, komen: "" })}><Undo2 className="size-4" aria-hidden /> Pulangkan</Button>}
                      </Td>
                    </tr>
                    {pulang?.id === l.id && (
                      <tr><td colSpan={7} className="bg-amber-50/60 px-5 py-3">
                        <form className="flex flex-wrap items-end gap-2" onSubmit={(e) => { e.preventDefault(); hantarPulang(); }}>
                          <div className="min-w-64 flex-1"><Label htmlFor={`pk-${l.id}`}>Komen kepada {l.pemilikNama}</Label><Input id={`pk-${l.id}`} autoFocus value={pulang.komen} onChange={(e) => setPulang({ id: l.id, komen: e.target.value })} placeholder="Contoh: Sila pinda tarikh supaya tidak berlaga dengan Bengkel PBD." /></div>
                          <Button type="submit" disabled={!pulang.komen.trim()}>Pulangkan</Button>
                          <Button variant="ghost" onClick={() => setPulang(null)}>Batal</Button>
                        </form>
                      </td></tr>
                    )}
                  </Fragment>
                );
              })}
            </tbody>
          </Table>
        </TableRoot>
        {!tapis.length && <Kosong ikon={Inbox} tajuk="Tiada latihan bagi penapis ini" teks="Latihan yang dihantar oleh pegawai untuk semakan akan dipaparkan di sini." className="m-4" />}
        <p className="border-t border-slate-200 px-5 py-3 text-xs text-slate-500">Templet JPN dan Format ABM mengandungi latihan berstatus Diluluskan, Dilaksana dan Selesai sahaja. Helaian &quot;Butiran perancangan&quot; menyenaraikan semua latihan yang telah dihantar beserta PIC.</p>
      </section>
    </div>
  );
}
