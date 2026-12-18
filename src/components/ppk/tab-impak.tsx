"use client";

import { Save, Upload } from "lucide-react";
import { useMemo, useRef, useState } from "react";
import { LineChart, Legenda } from "@/components/tremor/charts";
import { Badge, Button, Callout, Card, Input, Label, Select, Table, TableRoot, Td, Th, TajukBahagian, type Warna } from "@/components/tremor/ui";
import type { Hasil } from "@/lib/ppk/enjin";
import { bacaMentah } from "@/lib/ppk/fail";
import { janaKitaran, janaSnapshot, kiraImpak } from "@/lib/ppk/impak";
import type { Kehadiran, Kitaran, RancanganPol, Snapshot } from "@/lib/ppk/stor";
import { Info, RingkasanMudah } from "./fahami";
import { JamLatihan } from "./jam-sejarah";

const WARNA: Warna[] = ["violet", "blue", "amber", "emerald", "rose", "cyan", "pink", "teal"];
const tanda = (v: number | null, songsang = false) => (v == null ? "–" : `${v > 0 ? "+" : ""}${v}${songsang ? "" : ""}`);

export function TabImpak({ hasil, versi, adminPpk, kitaran, simpanKitaran, snapshot, setSnapshot, kehadiran, setKehadiran, petiDibuka, keData, samar, tanya, rancangan }: {
  rancangan: RancanganPol;
  tanya: (q: string) => void;
  hasil: Hasil; versi: number | null; adminPpk: boolean; kitaran: Kitaran[]; simpanKitaran: (k: Kitaran) => void;
  snapshot: Snapshot[]; setSnapshot: (f: (s: Snapshot[]) => Snapshot[]) => void; kehadiran: Kehadiran; setKehadiran: (f: (k: Kehadiran) => Kehadiran) => void;
  petiDibuka: boolean; keData: () => void; samar: boolean;
}) {
  const [label, setLabel] = useState(`TNA ${new Date().getFullYear()}`);
  const [mesej, setMesej] = useState("");
  const [asasId, setAsasId] = useState("");
  const failRef = useRef<HTMLInputElement>(null);

  // Trend: kitaran tersimpan (agregat pelayan) + keadaan semasa
  const semasa = useMemo(() => janaKitaran(hasil, { id: "semasa", label: "Semasa", t: 0, versi, guru: [] }), [hasil, versi]);
  const siri = [...kitaran, semasa];
  const bolehLihat = new Set(hasil.domain.map((d) => d.nama)); // domain sektor pegawai sahaja
  const domain = [...new Set(siri.flatMap((k) => Object.keys(k.domain)))].filter((d) => bolehLihat.has(d));
  const dataTrend = siri.map((k) => ({ kitaran: k.label, ...Object.fromEntries(domain.map((d) => [d, k.domain[d] ?? null])) }));

  const asas = snapshot.find((s) => s.id === asasId) || snapshot[snapshot.length - 1] || null;
  const impak = useMemo(() => (asas ? kiraImpak(asas, hasil, kehadiran).filter((b) => hasil.domain.some((d) => d.nama === b.domain)) : []), [asas, hasil, kehadiran]);
  const jumlahHadir = Object.values(kehadiran).reduce((a, d) => a + Object.keys(d).length, 0);

  function simpan() {
    setMesej("");
    const s = janaSnapshot(hasil, label.trim() || "Kitaran", versi);
    setSnapshot((x) => [...x, s]);
    if (adminPpk) simpanKitaran(janaKitaran(hasil, s));
    setMesej(`Kitaran "${s.label}" disimpan.${adminPpk ? " Agregat daerah dikongsi untuk trend." : " Agregat daerah hanya boleh dikongsi oleh Admin Analisis PPK."}${petiDibuka ? "" : " Snapshot individu hanya dalam memori: simpan data dengan PIN di Tab 2 supaya ia kekal."}`);
  }
  async function importHadir(f: File) {
    setMesej("");
    try {
      const m = await bacaMentah(f);
      const iId = m.tajuk.findIndex((h) => /id_?guru|no_?kp/i.test(h));
      const iK = m.tajuk.findIndex((h) => /kursus|domain|program/i.test(h));
      if (iId < 0 || iK < 0) throw new Error("Fail perlu lajur ID_Guru dan Kursus (atau Domain).");
      const cari = (t: string) => hasil.domain.find((d) => [d.kursus, d.nama].some((x) => x.toLowerCase() === t.toLowerCase()))?.nama;
      let n = 0, tidak = 0;
      const tambah: Kehadiran = {};
      for (const r of m.baris) {
        const dom = cari((r[iK] || "").trim());
        const id = (r[iId] || "").trim().toUpperCase();
        if (!dom || !id) { tidak++; continue; }
        (tambah[dom] ||= {})[id] = Date.now();
        n++;
      }
      setKehadiran((k) => Object.fromEntries([...new Set([...Object.keys(k), ...Object.keys(tambah)])].map((d) => [d, { ...(k[d] || {}), ...(tambah[d] || {}) }])));
      setMesej(`${n} rekod kehadiran diimport${tidak ? `; ${tidak} baris tidak sepadan dengan kursus/domain dalam peraturan` : ""}.`);
    } catch (e) {
      setMesej((e as Error).message);
    }
  }

  const terbaik = impak.filter((b) => b.hadir.n > 0 && b.hadir.perubahan != null).sort((a, b) => (a.hadir.perubahan ?? 0) - (b.hadir.perubahan ?? 0))[0];
  const ayatImpak = [
    <>{kitaran.length ? <><b>{kitaran.length} kitaran</b> tersimpan untuk perbandingan trend{kitaran.length < 2 ? "; trend bermakna mulai kitaran kedua" : ""}.</> : <>Belum ada kitaran disimpan. Simpan kitaran pertama sebagai titik asas.</>}</>,
    jumlahHadir ? <><b>{jumlahHadir} rekod kehadiran</b> kursus direkodkan.</> : <>Belum ada rekod kehadiran. Tandakan di Tab 4 atau import daripada SPLKPM.</>,
    ...(terbaik ? [<>Perubahan paling baik dalam kalangan peserta: <b>{terbaik.domain}</b>, skor keperluan berubah {terbaik.hadir.perubahan} (yang tidak hadir: {terbaik.tidakHadir.perubahan ?? "–"}). Negatif bermaksud keperluan berkurang.</>] : []),
    <>Impak paling bermakna apabila data semasa ialah pencerapan atau SSKD <b>selepas</b> kursus. Kumpulan kecil (kurang 10 guru) perlu ditafsir dengan berhati-hati.</>,
  ];

  return (
    <div className="space-y-5">
      <RingkasanMudah ayat={ayatImpak} tanya={tanya} soalan="Terangkan impak latihan dan trend ini dalam bahasa mudah. Adakah kursus yang dijalankan memberi kesan?" />
      <Card>
        <TajukBahagian tajuk="Simpan kitaran TNA" info={<Info k="kitaran" />} sub="Rekod keputusan semasa sebagai satu kitaran untuk trend tahunan dan pengukuran impak latihan." />
        <div className="mt-3 flex flex-wrap items-end gap-3">
          <div><Label htmlFor="kit-label">Label kitaran</Label><Input id="kit-label" value={label} onChange={(e) => setLabel(e.target.value)} className="w-56" /></div>
          <Button onClick={simpan}><Save className="size-4" aria-hidden /> Simpan kitaran</Button>
        </div>
        {!petiDibuka && <Callout variant="warning" className="mt-3">Snapshot individu (untuk impak) disimpan dalam peti bersulit pelayar. <button type="button" className="font-semibold underline" onClick={keData}>Tetapkan PIN di Tab 2</button> supaya ia tidak hilang apabila halaman ditutup.</Callout>}
        {mesej && <p className="mt-3 text-sm text-gray-700" role="status">{mesej}</p>}
      </Card>

      <Card>
        <TajukBahagian tajuk="Trend daerah ikut kitaran" sub="Bilangan guru berkeperluan kritikal bagi setiap domain. Kitaran ialah agregat daerah sahaja (tiada data individu)." />
        {kitaran.length ? (
          <>
            <Legenda className="mt-3" item={domain.map((d, i) => ({ nama: d, warna: WARNA[i % WARNA.length] }))} />
            <LineChart className="mt-3 h-72" data={dataTrend} index="kitaran" categories={domain} colors={domain.map((_, i) => WARNA[i % WARNA.length])} fmt={(v) => String(Math.round(v))} />
            <TableRoot className="mt-4">
              <Table>
                <thead><tr><Th>Kitaran</Th><Th className="text-right">Guru</Th><Th className="text-right">Kritikal</Th><Th className="text-right">Sekolah tinggi</Th><Th>Peraturan</Th></tr></thead>
                <tbody>{siri.map((k) => <tr key={k.id}><Td className="font-medium">{k.label}</Td><Td className="text-right tabular-nums">{k.bilGuru}</Td><Td className="text-right tabular-nums">{k.bilKritikal}</Td><Td className="text-right tabular-nums">{k.sekolahTinggi}</Td><Td className="text-xs">{k.versi ? `v${k.versi}` : "–"}</Td></tr>)}</tbody>
              </Table>
            </TableRoot>
            {new Set(siri.map((k) => k.versi)).size > 1 && <p className="mt-2 text-xs text-amber-700">Kitaran menggunakan versi peraturan yang berbeza; bandingkan dengan berhati-hati.</p>}
          </>
        ) : <p className="mt-3 text-sm text-gray-500">Belum ada kitaran tersimpan. Simpan kitaran pertama di atas; trend dipaparkan mulai kitaran kedua.</p>}
      </Card>

      <Card>
        <TajukBahagian tajuk="Impak latihan" sub="Guru yang kritikal pada kitaran asas: yang hadir kursus dibandingkan dengan yang tidak hadir, berdasarkan data semasa."
          kanan={<><input ref={failRef} type="file" accept=".csv,.xlsx,.json" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) importHadir(f); }} /><Button variant="secondary" onClick={() => failRef.current?.click()}><Upload className="size-4" aria-hidden /> Import kehadiran (SPLKPM)</Button></>} />
        <p className="mt-2 text-xs text-gray-500">Kehadiran: {jumlahHadir} rekod. Tandakan di Tab 4, atau import fail dengan lajur ID_Guru dan Kursus/Domain.</p>
        {snapshot.length ? (
          <>
            <div className="mt-3 max-w-xs"><Label htmlFor="kit-asas">Kitaran asas</Label><Select id="kit-asas" value={asas?.id || ""} onChange={(e) => setAsasId(e.target.value)}>{snapshot.map((s) => <option key={s.id} value={s.id}>{s.label} ({new Date(s.t).toLocaleDateString("ms-MY")})</option>)}</Select></div>
            <TableRoot className="mt-4">
              <Table>
                <thead>
                  <tr><Th rowSpan={2}>Domain</Th><Th colSpan={4} className="text-center">Hadir kursus</Th><Th colSpan={4} className="text-center">Tidak hadir</Th></tr>
                  <tr><Th className="text-right">Guru</Th><Th className="text-right">Δ skor keperluan <Info k="deltaSkor" /></Th><Th className="text-right">Tidak lagi kritikal <Info k="pulih" /></Th><Th className="text-right">Δ PdPc <Info k="deltaPdpc" /></Th><Th className="text-right">Guru</Th><Th className="text-right">Δ skor keperluan</Th><Th className="text-right">Tidak lagi kritikal</Th><Th className="text-right">Δ PdPc</Th></tr>
                </thead>
                <tbody>
                  {impak.map((b) => (
                    <tr key={b.domain}>
                      <Td className="font-medium">{b.domain}</Td>
                      {[b.hadir, b.tidakHadir].map((x, i) => [
                        <Td key={`n${i}`} className="text-right tabular-nums">{x.n}</Td>,
                        <Td key={`u${i}`} className={`text-right tabular-nums ${x.perubahan != null && x.perubahan < 0 ? "text-emerald-700" : ""}`}>{tanda(x.perubahan)}</Td>,
                        <Td key={`p${i}`} className="text-right tabular-nums">{x.n ? `${x.pulih} (${Math.round((x.pulih / x.n) * 100)}%)` : "–"}</Td>,
                        <Td key={`d${i}`} className="text-right tabular-nums">{tanda(x.pdpc)}</Td>,
                      ])}
                    </tr>
                  ))}
                </tbody>
              </Table>
            </TableRoot>
            <p className="mt-2 text-xs text-gray-500">Δ skor keperluan negatif (hijau) bermaksud keperluan latihan berkurang. Impak paling bermakna apabila data semasa ialah pencerapan/SSKD selepas kursus.{samar ? "" : " Perbandingan ini dikira di pelayar ini sahaja."}</p>
            {!impak.length && <Badge variant="neutral" className="mt-2">Tiada guru kritikal pada kitaran asas yang masih wujud dalam data semasa.</Badge>}
          </>
        ) : <p className="mt-3 text-sm text-gray-500">Simpan kitaran dahulu untuk dijadikan asas perbandingan.</p>}
      </Card>

      <JamLatihan hasil={hasil} kehadiran={kehadiran} rancangan={rancangan} />
    </div>
  );
}
