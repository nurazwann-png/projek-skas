"use client";

import { CalendarDays, CheckCircle2, ChevronDown, ClipboardList, Download, FilePlus2, UsersRound, Wallet } from "lucide-react";
import { Fragment, useMemo, useState } from "react";
import { Button, Input, Kosong, Label, Select, Table, TableRoot, Td, Th } from "@/components/tremor/ui";
import { janaPol, type Hasil, type KumpulanPol } from "@/lib/ppk/enjin";
import { muatTurunCSV, muatTurunXlsx } from "@/lib/ppk/fail";
import type { Domain, Peraturan } from "@/lib/ppk/jenis";
import { cadanganLatihan, dalamTetingkap, jadual, kodDomain, kodPenuh, padanLayak, tetingkap, type Cadangan, type Kaedah3P, type Peringkat, type SenaraiLayak } from "@/lib/ppk/kpm";
import { ALIRAN_JPN, kosLatihan, type Latihan } from "@/lib/ppk/latihan";
import type { Kehadiran, RancanganKursus, RancanganPol } from "@/lib/ppk/stor";
import { Info, RingkasanMudah } from "./fahami";
import { NamaPautan } from "./laci";
import { KadKpi } from "./reka";
import { LencanaKod } from "./rujukan-kpm";
import type { KonteksLatihan } from "./penyunting-latihan";
import { KadLatihan } from "./tab-latihan";

const TAJUK = ["Versi_Peraturan", "Kursus", "Domain", "Kod_KPM", "Kumpulan", "Tarikh", "Tempat", "Fasilitator", "ID_Guru", "Nama_Guru", "Kod_Sekolah", "Sekolah", "Panitia", "Subjek", "Skor_Keperluan", "Ambang", "Klausa_JPN", "Hadir"];
const RM = (n: number) => `RM ${n.toLocaleString("ms-MY", { maximumFractionDigits: 0 })}`;
const BULAN = ["Januari", "Februari", "Mac", "April", "Mei", "Jun", "Julai", "Ogos", "September", "Oktober", "November", "Disember"];
// "20 April 2027" atau "7 – 9 April 2027"
export function fmtTarikh(a?: string, b?: string) {
  if (!a) return "";
  const [y1, m1, d1] = a.split("-").map(Number);
  if (!b || b === a) return `${d1} ${BULAN[m1 - 1]} ${y1}`;
  const [y2, m2, d2] = b.split("-").map(Number);
  if (y1 === y2 && m1 === m2) return `${d1} – ${d2} ${BULAN[m1 - 1]} ${y1}`;
  return `${d1} ${BULAN[m1 - 1]}${y1 === y2 ? "" : ` ${y1}`} – ${d2} ${BULAN[m2 - 1]} ${y2}`;
}

/* ── Nilai berkesan sesuatu kursus: perancangan tersimpan, atau cadangan/padanan lalai ── */
interface Berkesan { r: RancanganKursus; cad: Cadangan; padan: ReturnType<typeof padanLayak>; status: "Dibida" | "Baharu"; kaedah: Kaedah3P; peringkat: Peringkat; jenisPk: string; tajuk: string }
function berkesan(d: Domain, r: RancanganKursus, kumpulan: KumpulanPol[], layak: SenaraiLayak | null): Berkesan {
  const cad = cadanganLatihan(kumpulan.flatMap((k) => k.peserta.map((g) => g.domain[d.id]?.skor)).filter((x): x is number => typeof x === "number"), d.ambang);
  const padan = padanLayak(kodDomain(d), layak);
  return { r, cad, padan, status: r.status || (padan.length ? "Dibida" : "Baharu"), kaedah: r.kaedah || cad.kaedah, peringkat: r.peringkat || cad.peringkat, jenisPk: r.jenisPk || cad.jenis, tajuk: r.tajukPpk || d.kursus };
}

/* ── Garis masa JPN Sarawak ── */
function GarisMasa({ hariIni }: { hariIni: string }) {
  return (
    <section className="rounded-xl border border-slate-200 bg-white p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="text-sm font-semibold text-slate-900">Garis masa Perancangan {jadual().label} <Info teks={`Ditetapkan oleh Admin Analisis PPK (PIC PPD) dalam Semak & Gabung. Tarikh pelaksanaan kursus perlu dalam tempoh ${tetingkap().label}.`} label="garis masa" /></h3>
        <span className="text-xs text-slate-500">Pelaksanaan: <b>{tetingkap().label}</b></span>
      </div>
      <ol className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-7">
        {jadual().langkah.map((g, i) => {
          const ada = jadual().langkah.some((x) => hariIni >= x.mula && hariIni <= x.tamat);
          const seterusnya = !ada && jadual().langkah.findIndex((x) => x.mula > hariIni) === i;
          const keadaan = hariIni > g.tamat ? "lepas" : hariIni >= g.mula ? "kini" : seterusnya ? "seterusnya" : "akan";
          return (
            <li key={g.tajuk} aria-current={keadaan === "kini" ? "step" : undefined}
              className={`rounded-lg p-3 ring-1 ring-inset ${keadaan === "kini" ? "bg-primer text-white ring-primer" : keadaan === "seterusnya" ? "bg-blue-50 text-blue-900 ring-2 ring-primer" : keadaan === "lepas" ? "bg-slate-50 text-slate-500 ring-slate-200" : "bg-white text-slate-700 ring-slate-200"}`}>
              <div className="flex items-center gap-1 text-[11px] font-semibold tracking-wide uppercase">{keadaan === "lepas" && <CheckCircle2 className="size-3.5" aria-hidden />}{keadaan === "seterusnya" ? "Seterusnya · " : ""}{fmtTarikh(g.mula, g.tamat)}</div>
              <div className="mt-1 text-sm font-semibold leading-snug">{g.tajuk}</div>
              <div className={`mt-0.5 text-xs leading-snug ${keadaan === "kini" ? "text-white/85" : "text-slate-500"}`}>{g.ket}</div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

export function TabPol({ hasil, peraturan, versi, samar, rancangan, kehadiran, setKehadiran, audit, tanya, layak, latihan, ctx, rancang, bukaLatihan }: {
  tanya: (q: string) => void;
  hasil: Hasil; peraturan: Peraturan; versi: number | null; samar: boolean;
  rancangan: RancanganPol; kehadiran: Kehadiran; setKehadiran: (f: (k: Kehadiran) => Kehadiran) => void;
  audit: (e: Record<string, unknown>) => void; layak: SenaraiLayak | null;
  latihan: Latihan[]; ctx: KonteksLatihan; rancang: (domainId: string) => void; bukaLatihan: (l: Latihan) => void;
}) {
  const [saiz, setSaiz] = useState(30);
  const [sekolah, setSekolah] = useState("");
  const [buka, setBuka] = useState<string | null>(null);
  const kapasiti = useMemo(() => Object.fromEntries(Object.entries(rancangan).map(([k, r]) => [k, r.kapasiti])), [rancangan]);
  const pol = useMemo(() => janaPol(hasil, Math.max(5, Math.min(100, saiz || 30)), sekolah || null, kapasiti), [hasil, saiz, sekolah, kapasiti]);
  const tarikh = new Date().toISOString().slice(0, 10);
  const v = versi ? `v${versi}` : "tanpa-versi";
  const perDomain = peraturan.domain.map((d) => {
    const kumpulan = pol.filter((k) => k.domain.id === d.id);
    const peserta = kumpulan.reduce((a, k) => a + k.peserta.length, 0);
    return { d, kumpulan, peserta, b: berkesan(d, rancangan[d.nama] || {}, kumpulan, layak) };
  }).filter((x) => x.kumpulan.length);
  const latihanDomain = (id: string) => latihan.filter((l) => l.domainId === id && l.aliran !== "dipulangkan");
  const jumlahKos = perDomain.reduce((a, { d }) => a + latihanDomain(d.id).reduce((x, l) => x + kosLatihan(l).jumlah, 0), 0);

  const baris = () => pol.flatMap((k) => {
    const r = rancangan[k.domain.nama] || {};
    return k.peserta.map((g) => [v, r.tajukPpk || k.domain.kursus, k.domain.nama, kodPenuh(kodDomain(k.domain)), k.kumpulan, fmtTarikh(r.tarikh, r.tarikhTamat), r.tempat || "", r.fasilitator || "", g.id, g.nama, g.kod, g.sekolah, g.panitia, g.subjek, g.domain[k.domain.id].skor ?? "", k.domain.ambang, k.domain.klausa, kehadiran[k.domain.nama]?.[g.id] ? "Ya" : ""]);
  });
  // Senarai ikut sekolah: untuk surat panggilan kepada setiap sekolah
  const barisSekolah = () => baris().sort((a, b) => String(a[11]).localeCompare(String(b[11])) || String(a[1]).localeCompare(String(b[1])));
  async function eksport(jenis: "csv" | "xlsx", ikutSekolah: boolean) {
    const data = ikutSekolah ? barisSekolah() : baris();
    const nama = `POL_PPD_Dalat_${ikutSekolah ? "ikut_sekolah_" : ""}${v}_${tarikh}`;
    if (jenis === "csv") muatTurunCSV(nama, TAJUK, data); else await muatTurunXlsx(nama, TAJUK, data);
    // Setiap eksport senarai guru direkod dalam Log Audit portal
    audit({ tindakan: "ppk-eksport-pol", sasaranNama: `${nama}.${jenis} (${data.length} baris, peraturan ${v})` });
  }

  const togolHadir = (dom: string, id: string) => setKehadiran((k) => {
    const d = { ...(k[dom] || {}) };
    if (d[id]) delete d[id]; else d[id] = Date.now();
    return { ...k, [dom]: d };
  });

  const guruUnik = new Set(pol.flatMap((k) => k.peserta.map((g) => g.id))).size;
  const tempatJumlah = pol.reduce((a, k) => a + k.peserta.length, 0);
  const terbesar = [...perDomain].sort((a, b) => b.peserta - a.peserta)[0];
  const dibida = perDomain.filter((x) => x.b.status === "Dibida").length;
  const dirancang = perDomain.filter(({ d }) => latihanDomain(d.id).length).length;
  const ayatPol = [
    <><b>{perDomain.length} kursus</b> diperlukan, dengan <b>{tempatJumlah} tempat</b> untuk {guruUnik} guru. Seorang guru boleh berada dalam lebih daripada satu kursus.</>,
    ...(terbesar ? [<>Kursus terbesar: <b>{terbesar.b.tajuk}</b> ({terbesar.peserta} peserta dalam {terbesar.kumpulan.length} kumpulan).</>] : []),
    layak ? <><b>{dibida}</b> kursus sama fokus dengan PPK layak dibida; <b>{perDomain.length - dibida}</b> kursus baharu perlu justifikasi.</> : <>Senarai PPK layak dibida belum dimuat naik (Tetapan JPN → Rujukan KPM), jadi semua kursus ditanda Baharu.</>,
    <><b>{dirancang} daripada {perDomain.length}</b> keperluan sudah ada latihan dirancang oleh pegawai{jumlahKos ? <>, anggaran kos <b>{RM(jumlahKos)}</b></> : ""}. Klik baris untuk merancang latihan.</>,
  ];
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KadKpi ikon={<ClipboardList className="size-[18px]" />} label="Kursus diperlukan" nilai={perDomain.length} nota={`${dibida} dibida · ${perDomain.length - dibida} baharu`} />
        <KadKpi ikon={<UsersRound className="size-[18px]" />} label="Tempat kursus" info={<Info k="tempatKursus" />} nilai={tempatJumlah.toLocaleString("ms-MY")} nota={`${guruUnik} guru unik`} />
        <KadKpi ikon={<CalendarDays className="size-[18px]" />} label="Keperluan dirancang" nilai={`${dirancang} / ${perDomain.length}`} nota={`ada latihan · ${tetingkap().label}`} />
        <KadKpi ikon={<Wallet className="size-[18px]" />} label="Anggaran kos" nilai={RM(jumlahKos)} nota="OS21 + OS29" />
      </div>
      <GarisMasa hariIni={tarikh} />
      <RingkasanMudah ayat={ayatPol} tanya={tanya} soalan="Bantu saya faham Pelan Operasi Latihan ini: kursus mana patut didahulukan, mana yang layak dibida, dan bagaimana mengurangkan kos?" />

      <section className="rounded-xl border border-slate-200 bg-white">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 p-5 sm:p-6">
          <div className="flex flex-wrap items-end gap-3">
            <div><Label htmlFor="pol-saiz">Saiz kumpulan lalai</Label><Input id="pol-saiz" type="number" min={5} max={100} value={saiz} onChange={(e) => setSaiz(Number(e.target.value))} className="w-32" /></div>
            <div><Label htmlFor="pol-sek">Sekolah</Label><Select id="pol-sek" value={sekolah} onChange={(e) => setSekolah(e.target.value)} className="w-64"><option value="">Seluruh daerah</option>{hasil.sekolah.map((s) => <option key={s.kod} value={s.kod}>{s.nama}</option>)}</Select></div>
          </div>
          <div className="flex flex-wrap gap-2">
            {!samar && <>
              <Button variant="secondary" onClick={() => eksport("csv", false)} disabled={!pol.length}><Download className="size-4" aria-hidden /> CSV</Button>
              <Button variant="secondary" onClick={() => eksport("xlsx", false)} disabled={!pol.length}><Download className="size-4" aria-hidden /> Excel</Button>
              <Button variant="secondary" onClick={() => eksport("xlsx", true)} disabled={!pol.length}><Download className="size-4" aria-hidden /> Excel ikut sekolah</Button>
            </>}
          </div>
        </div>
        {samar && <p className="border-b border-slate-200 bg-amber-50 px-6 py-2 text-xs text-amber-800">Mod pembentangan: senarai peserta dan eksport senarai guru disembunyikan.</p>}

        <TableRoot>
          <table className="w-full min-w-[960px] text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold tracking-wide text-slate-500 uppercase">
              <tr>
                <th className="py-2.5 pr-3 pl-6">Kursus</th>
                <th className="px-3 py-2.5">Kaedah · peringkat <Info teks="Cadangan ikut saiz jurang peserta (Pendekatan 3P dan 5 peringkat pembangunan kompetensi JPN). Boleh diubah dalam perancangan kursus." label="kaedah dan peringkat" /></th>
                <th className="px-3 py-2.5 text-right">Peserta</th>
                <th className="px-3 py-2.5 text-right">Kumpulan</th>
                <th className="px-3 py-2.5">Tarikh &amp; tempat</th>
                <th className="px-3 py-2.5 text-right">Kos</th>
                <th className="px-3 py-2.5">Status</th>
                <th className="py-2.5 pr-6 pl-3"><span className="sr-only">Butiran</span></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {perDomain.map(({ d, kumpulan, peserta, b }) => {
                const r = b.r;
                const hadir = kumpulan.reduce((a, k) => a + k.peserta.filter((g) => kehadiran[d.nama]?.[g.id]).length, 0);
                const dibuka = buka === d.id;
                const ls = latihanDomain(d.id);
                const kos = { jumlah: ls.reduce((a, l) => a + kosLatihan(l).jumlah, 0) };
                const lulus = ls.filter((l) => ALIRAN_JPN.includes(l.aliran)).length, tunggu = ls.filter((l) => l.aliran === "dihantar").length;
                const status = hadir ? { t: `${hadir} hadir`, k: "bg-emerald-50 text-emerald-700 ring-emerald-600/15" } : lulus ? { t: `${lulus} diluluskan`, k: "bg-emerald-50 text-emerald-700 ring-emerald-600/15" } : tunggu ? { t: `${tunggu} menunggu`, k: "bg-blue-50 text-blue-700 ring-blue-600/15" } : ls.length ? { t: `${ls.length} draf`, k: "bg-slate-100 text-slate-700 ring-slate-500/15" } : { t: "Belum dirancang", k: "bg-amber-50 text-amber-800 ring-amber-600/20" };
                const luar = r.tarikh && (!dalamTetingkap(r.tarikh) || !dalamTetingkap(r.tarikhTamat));
                return (
                  <Fragment key={d.id}>
                    <tr className={`cursor-pointer align-middle ${dibuka ? "bg-primer/[0.03]" : "hover:bg-slate-50/70"}`} onClick={() => setBuka(dibuka ? null : d.id)}>
                      <td className="py-4 pr-3 pl-6">
                        <div className="font-semibold text-slate-900">{b.tajuk}</div>
                        <div className="mt-1 flex flex-wrap items-center gap-1.5">
                          <LencanaKod kod={kodDomain(d)} />
                          <span className={`rounded px-1.5 py-0.5 text-[11px] font-medium ring-1 ring-inset ${b.status === "Dibida" ? "bg-emerald-50 text-emerald-700 ring-emerald-600/20" : "bg-amber-50 text-amber-800 ring-amber-600/20"}`}>{b.status}</span>
                          <span className="text-xs text-slate-500">{d.nama} · ambang {d.ambang}</span>
                        </div>
                      </td>
                      <td className="px-3 py-4 text-xs"><div className="font-medium text-slate-800">{b.kaedah}</div><div className="text-slate-500">{b.peringkat} · {b.jenisPk}</div></td>
                      <td className="px-3 py-4 text-right font-semibold tabular-nums">{peserta}</td>
                      <td className="px-3 py-4 text-right tabular-nums">{kumpulan.length}</td>
                      <td className="px-3 py-4 text-xs text-slate-600">{r.tarikh ? <><div className={`font-medium ${luar ? "text-amber-700" : "text-slate-800"}`}>{fmtTarikh(r.tarikh, r.tarikhTamat)}{luar ? " ⚠" : ""}</div>{r.tempat && <div className="truncate">{r.tempat}</div>}</> : <span className="text-slate-400">–</span>}</td>
                      <td className="px-3 py-4 text-right whitespace-nowrap tabular-nums">{kos.jumlah ? RM(kos.jumlah) : <span className="text-slate-400">–</span>}</td>
                      <td className="px-3 py-4"><span className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap ring-1 ring-inset ${status.k}`}>{status.t}</span></td>
                      <td className="py-4 pr-6 pl-3 text-right">
                        <button type="button" aria-expanded={dibuka} aria-label={`${dibuka ? "Tutup" : "Buka"} butiran ${b.tajuk}`} onClick={(e) => { e.stopPropagation(); setBuka(dibuka ? null : d.id); }} className="-m-1 rounded-lg p-2 text-slate-500 hover:bg-slate-100">
                          <ChevronDown className={`size-4 transition ${dibuka ? "rotate-180" : ""}`} aria-hidden />
                        </button>
                      </td>
                    </tr>
                    {dibuka && (
                      <tr>
                        <td colSpan={8} className="bg-slate-50/60 px-6 pt-2 pb-6">
                          {/* Kekal dalam paparan apabila jadual lebar ditatal mendatar pada skrin sempit */}
                          <div className="sticky left-6 max-w-[calc(100vw-5rem)] space-y-5 lg:max-w-[calc(100vw-24rem)]">
                            <div className="rounded-xl border border-slate-200 bg-white p-4">
                              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                                <h4 className="text-sm font-semibold text-slate-900">Latihan dirancang untuk keperluan ini ({ls.length})</h4>
                                <Button onClick={() => rancang(d.id)}><FilePlus2 className="size-4" aria-hidden /> Rancang latihan</Button>
                              </div>
                              {ls.length ? <div className="grid grid-cols-1 gap-2 xl:grid-cols-2">{ls.map((l) => <KadLatihan key={l.id} l={l} ctx={ctx} buka={() => bukaLatihan(l)} tunjukPemilik />)}</div>
                                : <p className="text-sm text-slate-500">Belum ada latihan. Cadangan sistem: <b>{b.cad.kaedah} · {b.cad.peringkat} · {b.cad.jenis}</b>. {b.cad.sebab}</p>}
                            </div>
                            {!samar && kumpulan.map((k) => (
                              <div key={k.kumpulan}>
                                <h4 className="mb-2 text-xs font-semibold tracking-wide text-slate-500 uppercase">Kumpulan {k.kumpulan} · {k.peserta.length} peserta</h4>
                                <TableRoot className="rounded-lg border border-slate-200 bg-white">
                                  <Table>
                                    <thead className="bg-slate-50"><tr><Th>Guru</Th><Th>Sekolah</Th><Th>Panitia</Th><Th className="text-right">Skor keperluan <Info k="skorKeperluan" /></Th><Th className="text-center">Hadir <Info teks="Tandakan selepas guru menghadiri kursus. Kehadiran digunakan di Impak & Trend untuk mengukur kesan latihan dan jam latihan, dan disimpan dalam pelayar ini sahaja." label="hadir" /></Th></tr></thead>
                                    <tbody>{k.peserta.map((g) => (
                                      <tr key={g.id}>
                                        <Td><NamaPautan sasaran={{ jenis: "guru", id: g.id }}>{g.nama || g.id}</NamaPautan><div className="text-xs text-slate-500">{g.id}</div></Td>
                                        <Td className="text-xs"><NamaPautan sasaran={{ jenis: "sekolah", kod: g.kod }} className="font-normal">{g.sekolah}</NamaPautan></Td>
                                        <Td className="text-xs">{g.panitia}</Td>
                                        <Td className="text-right tabular-nums">{g.domain[d.id].skor}</Td>
                                        <Td className="text-center"><input type="checkbox" className="size-4 accent-primer" aria-label={`${g.id} hadir ${b.tajuk}`} checked={!!kehadiran[d.nama]?.[g.id]} onChange={() => togolHadir(d.nama, g.id)} /></Td>
                                      </tr>
                                    ))}</tbody>
                                  </Table>
                                </TableRoot>
                              </div>
                            ))}
                          </div>
                        </td>
                      </tr>
                    )}
                  </Fragment>
                );
              })}
            </tbody>
          </table>
        </TableRoot>
        {!pol.length && <Kosong ikon={UsersRound} tajuk="Tiada guru mencapai ambang kritikal" teks="Ubah penapis sektor atau domain, atau semak ambang dalam Tetapan JPN." className="m-4" />}
        {pol.length > 0 && <p className="border-t border-slate-200 px-6 py-3 text-xs text-slate-500">{!samar && "Eksport CSV/Excel mengandungi ID dan nama guru untuk surat panggilan dan rekod SPLKPM. "}Setiap eksport direkod dalam Log Audit. Klik baris untuk merancang latihan dan melihat senarai peserta. Templet JPN gabungan dieksport oleh Admin di Semak &amp; Gabung.</p>}
      </section>
    </div>
  );
}
