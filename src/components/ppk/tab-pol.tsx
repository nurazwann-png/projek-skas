"use client";

import { CalendarDays, ChevronDown, ClipboardList, Download, Save, UsersRound, Wallet } from "lucide-react";
import { Fragment, useMemo, useState } from "react";
import { Button, Input, Label, Select, Table, TableRoot, Td, Th } from "@/components/tremor/ui";
import { janaPol, type Hasil } from "@/lib/ppk/enjin";
import { muatTurunCSV, muatTurunXlsx } from "@/lib/ppk/fail";
import type { Peraturan } from "@/lib/ppk/jenis";
import type { Kehadiran, RancanganKursus, RancanganPol } from "@/lib/ppk/stor";
import { Info, RingkasanMudah } from "./fahami";
import { NamaPautan } from "./laci";
import { KadKpi } from "./reka";

const TAJUK = ["Versi_Peraturan", "Kursus", "Domain", "Kumpulan", "Tarikh", "Tempat", "Fasilitator", "ID_Guru", "Nama_Guru", "Kod_Sekolah", "Sekolah", "Panitia", "Subjek", "Skor_Keperluan", "Ambang", "Klausa_JPN", "Hadir"];
const RM = (n: number) => `RM ${n.toLocaleString("ms-MY", { maximumFractionDigits: 0 })}`;

function BorangKursus({ nilai, simpan, boleh }: { nilai: RancanganKursus; simpan: (r: RancanganKursus) => void; boleh: boolean }) {
  const [r, setR] = useState<RancanganKursus>(nilai);
  const ubah = (k: keyof RancanganKursus, v: string) => setR((x) => ({ ...x, [k]: k === "kos" || k === "kapasiti" ? (v === "" ? undefined : Number(v)) : v }));
  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
      <div><Label>Tarikh</Label><Input type="date" value={r.tarikh || ""} onChange={(e) => ubah("tarikh", e.target.value)} disabled={!boleh} /></div>
      <div className="lg:col-span-2"><Label>Tempat</Label><Input value={r.tempat || ""} onChange={(e) => ubah("tempat", e.target.value)} disabled={!boleh} placeholder="Contoh: Dewan PPD Dalat" /></div>
      <div><Label>Fasilitator</Label><Input value={r.fasilitator || ""} onChange={(e) => ubah("fasilitator", e.target.value)} disabled={!boleh} /></div>
      <div><Label>Kos seorang (RM)</Label><Input type="number" min={0} value={r.kos ?? ""} onChange={(e) => ubah("kos", e.target.value)} disabled={!boleh} /></div>
      <div><Label>Kapasiti sekumpulan</Label><Input type="number" min={1} max={200} value={r.kapasiti ?? ""} onChange={(e) => ubah("kapasiti", e.target.value)} disabled={!boleh} /></div>
      {boleh && <div className="sm:col-span-2 lg:col-span-6"><Button variant="secondary" onClick={() => simpan(r)}><Save className="size-4" aria-hidden /> Simpan perancangan</Button></div>}
    </div>
  );
}

export function TabPol({ hasil, peraturan, versi, samar, adminPpk, rancangan, ubahRancangan, kehadiran, setKehadiran, audit, tanya }: {
  tanya: (q: string) => void;
  hasil: Hasil; peraturan: Peraturan; versi: number | null; samar: boolean; adminPpk: boolean;
  rancangan: RancanganPol; ubahRancangan: (r: RancanganPol) => void; kehadiran: Kehadiran; setKehadiran: (f: (k: Kehadiran) => Kehadiran) => void;
  audit: (e: Record<string, unknown>) => void;
}) {
  const [saiz, setSaiz] = useState(30);
  const [sekolah, setSekolah] = useState("");
  const [buka, setBuka] = useState<string | null>(null);
  const kapasiti = useMemo(() => Object.fromEntries(Object.entries(rancangan).map(([k, r]) => [k, r.kapasiti])), [rancangan]);
  const pol = useMemo(() => janaPol(hasil, Math.max(5, Math.min(100, saiz || 30)), sekolah || null, kapasiti), [hasil, saiz, sekolah, kapasiti]);
  const tarikh = new Date().toISOString().slice(0, 10);
  const v = versi ? `v${versi}` : "tanpa-versi";
  const perDomain = peraturan.domain.map((d) => ({ d, kumpulan: pol.filter((k) => k.domain.id === d.id) })).filter((x) => x.kumpulan.length);
  const jumlahKos = perDomain.reduce((a, { d, kumpulan }) => a + (rancangan[d.nama]?.kos || 0) * kumpulan.reduce((n, k) => n + k.peserta.length, 0), 0);

  const baris = () => pol.flatMap((k) => {
    const r = rancangan[k.domain.nama] || {};
    return k.peserta.map((g) => [v, k.domain.kursus, k.domain.nama, k.kumpulan, r.tarikh || "", r.tempat || "", r.fasilitator || "", g.id, g.nama, g.kod, g.sekolah, g.panitia, g.subjek, g.domain[k.domain.id].skor ?? "", k.domain.ambang, k.domain.klausa, kehadiran[k.domain.nama]?.[g.id] ? "Ya" : ""]);
  });
  // Senarai ikut sekolah: untuk surat panggilan kepada setiap sekolah
  const barisSekolah = () => baris().sort((a, b) => String(a[10]).localeCompare(String(b[10])) || String(a[1]).localeCompare(String(b[1])));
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
  const terbesar = perDomain.map(({ d, kumpulan }) => ({ d, n: kumpulan.reduce((a, k) => a + k.peserta.length, 0), kumpulan: kumpulan.length })).sort((a, b) => b.n - a.n)[0];
  const ayatPol = [
    <><b>{perDomain.length} kursus</b> diperlukan, dengan <b>{tempatJumlah} tempat</b> untuk {guruUnik} guru. Seorang guru boleh berada dalam lebih daripada satu kursus.</>,
    ...(terbesar ? [<>Kursus terbesar: <b>{terbesar.d.kursus}</b> ({terbesar.n} peserta dalam {terbesar.kumpulan} kumpulan).</>] : []),
    jumlahKos ? <>Anggaran kos bagi kursus yang sudah dirancang: <b>{RM(jumlahKos)}</b>.</> : <>Kos belum dikira: masukkan kos seorang bagi setiap kursus{adminPpk ? "" : " (oleh Admin)"}.</>,
  ];
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KadKpi ikon={<ClipboardList className="size-[18px]" />} label="Kursus diperlukan" nilai={perDomain.length} nota={`peraturan ${v}`} />
        <KadKpi ikon={<UsersRound className="size-[18px]" />} label="Tempat kursus" info={<Info k="tempatKursus" />} nilai={tempatJumlah.toLocaleString("ms-MY")} nota={`${guruUnik} guru unik`} />
        <KadKpi ikon={<CalendarDays className="size-[18px]" />} label="Kursus dirancang" nilai={`${perDomain.filter(({ d }) => rancangan[d.nama]?.tarikh).length} / ${perDomain.length}`} nota="ada tarikh" />
        <KadKpi ikon={<Wallet className="size-[18px]" />} label="Anggaran kos" nilai={RM(jumlahKos)} nota="kursus yang ada kos seorang" />
      </div>
      <RingkasanMudah ayat={ayatPol} tanya={tanya} soalan="Bantu saya faham Pelan Operasi Latihan ini: kursus mana patut didahulukan dan bagaimana mengurangkan kos?" />

      <section className="rounded-xl border border-slate-200 bg-white">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 p-5 sm:p-6">
          <div className="flex flex-wrap items-end gap-3">
            <div><Label htmlFor="pol-saiz">Saiz kumpulan lalai</Label><Input id="pol-saiz" type="number" min={5} max={100} value={saiz} onChange={(e) => setSaiz(Number(e.target.value))} className="w-32" /></div>
            <div><Label htmlFor="pol-sek">Sekolah</Label><Select id="pol-sek" value={sekolah} onChange={(e) => setSekolah(e.target.value)} className="w-64"><option value="">Seluruh daerah</option>{hasil.sekolah.map((s) => <option key={s.kod} value={s.kod}>{s.nama}</option>)}</Select></div>
          </div>
          {!samar && (
            <div className="flex flex-wrap gap-2">
              <Button variant="secondary" onClick={() => eksport("csv", false)} disabled={!pol.length}><Download className="size-4" aria-hidden /> CSV</Button>
              <Button variant="secondary" onClick={() => eksport("xlsx", false)} disabled={!pol.length}><Download className="size-4" aria-hidden /> Excel</Button>
              <Button onClick={() => eksport("xlsx", true)} disabled={!pol.length}><Download className="size-4" aria-hidden /> Excel ikut sekolah</Button>
            </div>
          )}
        </div>
        {samar && <p className="border-b border-slate-200 bg-amber-50 px-6 py-2 text-xs text-amber-800">Mod pembentangan: senarai peserta dan eksport disembunyikan.</p>}

        <TableRoot>
          <table className="w-full min-w-[860px] text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold tracking-wide text-slate-500 uppercase">
              <tr>
                <th className="py-2.5 pr-3 pl-6">Kursus</th>
                <th className="px-3 py-2.5 text-right">Peserta</th>
                <th className="px-3 py-2.5 text-right">Kumpulan</th>
                <th className="px-3 py-2.5 text-right">Sekolah</th>
                <th className="px-3 py-2.5">Tarikh &amp; tempat</th>
                <th className="px-3 py-2.5 text-right">Kos</th>
                <th className="px-3 py-2.5">Status</th>
                <th className="py-2.5 pr-6 pl-3"><span className="sr-only">Butiran</span></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {perDomain.map(({ d, kumpulan }) => {
                const jumlah = kumpulan.reduce((a, k) => a + k.peserta.length, 0);
                const sekolahTerlibat = new Set(kumpulan.flatMap((k) => k.peserta.map((g) => g.kod))).size;
                const r = rancangan[d.nama] || {};
                const hadir = kumpulan.reduce((a, k) => a + k.peserta.filter((g) => kehadiran[d.nama]?.[g.id]).length, 0);
                const dibuka = buka === d.id;
                const status = hadir ? { t: `${hadir} hadir`, k: "bg-emerald-50 text-emerald-700 ring-emerald-600/15" } : r.tarikh ? { t: "Dirancang", k: "bg-blue-50 text-blue-700 ring-blue-600/15" } : { t: "Belum dirancang", k: "bg-slate-100 text-slate-600 ring-slate-500/15" };
                return (
                  <Fragment key={d.id}>
                    <tr className={`cursor-pointer align-middle ${dibuka ? "bg-[#1E40AF]/[0.03]" : "hover:bg-slate-50/70"}`} onClick={() => setBuka(dibuka ? null : d.id)}>
                      <td className="py-4 pr-3 pl-6">
                        <div className="font-semibold text-slate-900">{d.kursus}</div>
                        <div className="mt-0.5 text-xs text-slate-500">{d.nama} · ambang {d.ambang}</div>
                      </td>
                      <td className="px-3 py-4 text-right font-semibold tabular-nums">{jumlah}</td>
                      <td className="px-3 py-4 text-right tabular-nums">{kumpulan.length}</td>
                      <td className="px-3 py-4 text-right tabular-nums">{sekolahTerlibat}</td>
                      <td className="px-3 py-4 text-xs text-slate-600">{r.tarikh ? <><div className="font-medium text-slate-800">{new Date(r.tarikh).toLocaleDateString("ms-MY", { day: "numeric", month: "short", year: "numeric" })}</div>{r.tempat && <div className="truncate">{r.tempat}</div>}</> : <span className="text-slate-400">–</span>}</td>
                      <td className="px-3 py-4 text-right whitespace-nowrap tabular-nums">{r.kos ? RM(r.kos * jumlah) : <span className="text-slate-400">–</span>}</td>
                      <td className="px-3 py-4"><span className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap ring-1 ring-inset ${status.k}`}>{status.t}</span></td>
                      <td className="py-4 pr-6 pl-3 text-right">
                        <button type="button" aria-expanded={dibuka} aria-label={`${dibuka ? "Tutup" : "Buka"} butiran ${d.kursus}`} onClick={(e) => { e.stopPropagation(); setBuka(dibuka ? null : d.id); }} className="rounded-lg p-1 text-slate-500 hover:bg-slate-100">
                          <ChevronDown className={`size-4 transition ${dibuka ? "rotate-180" : ""}`} aria-hidden />
                        </button>
                      </td>
                    </tr>
                    {dibuka && (
                      <tr>
                        <td colSpan={8} className="bg-slate-50/60 px-6 pt-2 pb-6">
                          <div className="space-y-5">
                            <div className="rounded-xl border border-slate-200 bg-white p-4">
                              <h4 className="mb-3 text-sm font-semibold text-slate-900">Perancangan kursus</h4>
                              <BorangKursus key={JSON.stringify(r)} nilai={r} boleh={adminPpk} simpan={(x) => ubahRancangan({ ...rancangan, [d.nama]: x })} />
                              {!adminPpk && <p className="mt-2 text-xs text-slate-500">Perancangan kursus diurus oleh Admin Analisis PPK.</p>}
                            </div>
                            {!samar && kumpulan.map((k) => (
                              <div key={k.kumpulan}>
                                <h4 className="mb-2 text-xs font-semibold tracking-wide text-slate-500 uppercase">Kumpulan {k.kumpulan} · {k.peserta.length} peserta</h4>
                                <TableRoot className="rounded-lg border border-slate-200 bg-white">
                                  <Table>
                                    <thead className="bg-slate-50"><tr><Th>Guru</Th><Th>Sekolah</Th><Th>Panitia</Th><Th className="text-right">Skor keperluan <Info k="skorKeperluan" /></Th><Th className="text-center">Hadir <Info teks="Tandakan selepas guru menghadiri kursus. Kehadiran digunakan di Impak & Trend untuk mengukur kesan latihan, dan disimpan dalam pelayar ini sahaja." label="hadir" /></Th></tr></thead>
                                    <tbody>{k.peserta.map((g) => (
                                      <tr key={g.id}>
                                        <Td><NamaPautan sasaran={{ jenis: "guru", id: g.id }}>{g.nama || g.id}</NamaPautan><div className="text-xs text-slate-500">{g.id}</div></Td>
                                        <Td className="text-xs"><NamaPautan sasaran={{ jenis: "sekolah", kod: g.kod }} className="font-normal">{g.sekolah}</NamaPautan></Td>
                                        <Td className="text-xs">{g.panitia}</Td>
                                        <Td className="text-right tabular-nums">{g.domain[d.id].skor}</Td>
                                        <Td className="text-center"><input type="checkbox" className="size-4 accent-[#1E40AF]" aria-label={`${g.id} hadir ${d.kursus}`} checked={!!kehadiran[d.nama]?.[g.id]} onChange={() => togolHadir(d.nama, g.id)} /></Td>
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
        {!pol.length && <p className="p-6 text-sm text-slate-500">Tiada guru mencapai ambang kritikal bagi penapis ini.</p>}
        {!samar && pol.length > 0 && <p className="border-t border-slate-200 px-6 py-3 text-xs text-slate-500">Fail eksport mengandungi ID dan nama guru untuk surat panggilan dan rekod SPLKPM; setiap eksport direkod dalam Log Audit. Klik baris kursus untuk perancangan dan senarai peserta.</p>}
      </section>
    </div>
  );
}
