"use client";

// Papan pemuka Analisis PPK (gaya SaaS korporat): kad KPI dengan perbandingan kitaran, carta Recharts bertooltip,
// lencana tahap keutamaan, dan nama guru/sekolah yang membuka panel profil (slide-over).
import { AlertTriangle, BookOpenCheck, Languages, MessageSquareText, School, Sparkles, Target, UsersRound } from "lucide-react";
import { useMemo, useState } from "react";
import { BarChart } from "@/components/tremor/charts";
import { Button, Callout, CategoryBar, Modal, Select, Table, TableRoot, Td, Th, TajukBahagian } from "@/components/tremor/ui";
import { temaTempatan, ulasanTanpaNama, type Guru, type Hasil } from "@/lib/ppk/enjin";
import type { Peraturan, SektorId } from "@/lib/ppk/jenis";
import type { Kitaran } from "@/lib/ppk/stor";
import { Info, RingkasanMudah } from "./fahami";
import { NamaPautan } from "./laci";
import { bandingKitaran, KadKpi, LencanaTahap, tahapGuru, tahapSekolah } from "./reka";

// Warna peta haba ikut % guru kritikal (beza kecerahan, bukan rona sahaja)
const haba = (v: number) => (v >= 50 ? "bg-[#1E3A8A] text-white" : v >= 30 ? "bg-[#3B63D4] text-white" : v >= 15 ? "bg-[#A5B8F0] text-slate-900" : v > 0 ? "bg-[#E4EAFB] text-slate-800" : "bg-slate-50 text-slate-300");
const PENDEK: Record<string, string> = { pedagogi: "Pedagogi", pentaksiran: "Pentaksiran", dlp: "DLP", pengurusanMurid: "Disiplin", kokurikulum: "Kokurikulum", nilai: "Nilai", profesionalisme: "Profesional" };
const singkat = (d: { nama: string; kategori: string }, semua: { kategori: string }[]) =>
  semua.filter((x) => x.kategori === d.kategori).length === 1 && PENDEK[d.kategori] ? PENDEK[d.kategori] : d.nama.split(/\s+/).slice(0, 2).join(" ");
// Mod pembentangan: sekolah dengan kurang daripada 5 guru dianalisis digabungkan supaya individu tidak dapat dikenal pasti
const MIN_GURU = 5;
const pct = (n: number, d: number) => (d ? Math.round((n / d) * 100) : 0);

function KadCartaRingkas({ tajuk, sub, info, children, className }: { tajuk: string; sub?: string; info?: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <section className={`min-w-0 rounded-xl border border-slate-200 bg-white p-5 sm:p-6 ${className || ""}`}>
      <h2 className="flex items-center gap-1.5 text-base font-semibold text-slate-900">{tajuk}{info}</h2>
      {sub && <p className="mt-0.5 text-sm text-slate-500">{sub}</p>}
      <div className="mt-4">{children}</div>
    </section>
  );
}

function JadualGuru({ guru, peraturan, samar }: { guru: Guru[]; peraturan: Peraturan; samar: boolean }) {
  const nama = new Map(peraturan.domain.map((d) => [d.id, d.nama]));
  return (
    <TableRoot className="max-h-[620px] overflow-y-auto rounded-lg border border-slate-200">
      <Table>
        <thead className="sticky top-0 z-[1] bg-slate-50">
          <tr><Th>Guru</Th><Th>Sekolah</Th><Th>Panitia / subjek</Th><Th>Tahap <Info k="kritikal" label="tahap" /></Th><Th>Domain kritikal</Th><Th className="text-right">PdPc <Info k="pdpc" /></Th><Th className="text-right">Keutamaan <Info k="keutamaan" /></Th></tr>
        </thead>
        <tbody>
          {guru.slice(0, 250).map((g, i) => (
            <tr key={g.id} className="hover:bg-slate-50/70">
              <Td>{samar ? <span className="text-slate-400">Guru {i + 1}</span> : <><NamaPautan sasaran={{ jenis: "guru", id: g.id }}>{g.nama || g.id}</NamaPautan><div className="text-xs text-slate-500">{g.id}</div></>}</Td>
              <Td className="text-xs"><NamaPautan sasaran={{ jenis: "sekolah", kod: g.kod }} className="font-normal">{g.sekolah}</NamaPautan></Td>
              <Td className="text-xs">{g.panitia}<div className="text-slate-500">{g.subjek}{g.dlpSubjek ? " · DLP" : ""}</div></Td>
              <Td><LencanaTahap tahap={tahapGuru(g, peraturan)} /></Td>
              <Td><div className="flex max-w-xs flex-wrap gap-1">{g.kritikal.map((d) => <span key={d} className="rounded-md bg-slate-100 px-1.5 py-0.5 text-xs text-slate-700">{nama.get(d)}</span>)}{!g.kritikal.length && <span className="text-xs text-slate-400">–</span>}</div></Td>
              <Td className="text-right tabular-nums">{g.pdpc ?? "–"}</Td>
              <Td className="text-right font-semibold tabular-nums">{g.keutamaan ?? "–"}</Td>
            </tr>
          ))}
        </tbody>
      </Table>
      {guru.length > 250 && <p className="p-3 text-xs text-slate-500">Memaparkan 250 daripada {guru.length}. Gunakan penapis, atau eksport di Penjana POL.</p>}
    </TableRoot>
  );
}

export function TabPapan({ hasil, peraturan, samar, paparan, tanya, lepas }: { hasil: Hasil; peraturan: Peraturan; samar: boolean; paparan: SektorId; tanya: (q: string) => void; lepas: Kitaran | null }) {
  // Penapis Sektor Pembelajaran
  const [sekolah, setSekolah] = useState("");
  const [panitia, setPanitia] = useState("");
  const [dlp, setDlp] = useState("");
  const [jurang, setJurang] = useState(false);
  const [kritikal, setKritikal] = useState(true);
  const [ai, setAi] = useState<{ sibuk?: boolean; ralat?: string; tema?: { tema: string; penerangan: string; bilangan: number; fokusLatihan: string }[]; rumusan?: string } | null>(null);
  const [sahHantar, setSahHantar] = useState(false);

  const kiraDomain = useMemo(() => peraturan.domain.map((d) => ({ d, nilai: hasil.guru.filter((g) => g.domain[d.id]?.kritikal).length })).sort((a, b) => b.nilai - a.nilai), [hasil, peraturan]);
  const top5 = kiraDomain.slice(0, 5);
  const inflasi = useMemo(() => new Set(hasil.isyarat.filter((x) => x.jenis === "inflasi").map((x) => x.id)), [hasil]);
  const pilihanPanitia = useMemo(() => [...new Set(hasil.guru.map((g) => g.panitia).filter(Boolean))].sort(), [hasil]);
  const pilihanDlp = useMemo(() => [...new Set(hasil.guru.map((g) => g.dlpSubjek).filter((x): x is string => !!x))].sort(), [hasil]);
  const sasaran = useMemo(() => hasil.guru.filter((g) =>
    (!sekolah || g.kod === sekolah) && (!panitia || g.panitia === panitia) &&
    (!dlp || (dlp === "*" ? !!g.dlpSubjek : g.dlpSubjek === dlp)) && (!jurang || inflasi.has(g.id)) && (!kritikal || g.kritikal.length > 0)), [hasil, sekolah, panitia, dlp, jurang, kritikal, inflasi]);
  const skopUlasan = useMemo(() => sasaran.filter((g) => g.ulasan), [sasaran]);
  const tema = useMemo(() => temaTempatan(skopUlasan), [skopUlasan]);
  const tahapKira = useMemo(() => {
    const t = { kritikal: 0, sederhana: 0, optimum: 0 };
    for (const g of hasil.guru) t[tahapGuru(g, peraturan)]++;
    return t;
  }, [hasil, peraturan]);

  async function temaAi() {
    setSahHantar(false);
    setAi({ sibuk: true });
    try {
      const r = await fetch("/api/ai/ppk-ulasan", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ulasan: ulasanTanpaNama(skopUlasan) }) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(j.ralat || "Analisis tema gagal.");
      setAi({ tema: j.tema, rumusan: j.rumusan });
    } catch (e) {
      setAi({ ralat: (e as Error).message });
    }
  }

  // Peta haba: dalam mod pembentangan, sekolah kecil digabungkan menjadi satu baris
  const sekolahPeta = useMemo(() => {
    if (!samar) return hasil.sekolah;
    const besar = hasil.sekolah.filter((s) => s.bilGuru >= MIN_GURU);
    const kecil = hasil.sekolah.filter((s) => s.bilGuru < MIN_GURU && s.bilGuru > 0);
    if (!kecil.length) return besar;
    const n = kecil.reduce((a, s) => a + s.bilGuru, 0);
    const p = (f: (s: (typeof kecil)[number]) => number) => Math.round((kecil.reduce((a, s) => a + f(s), 0) / n) * 100);
    return [...besar, { ...kecil[0], kod: "_kecil", nama: `${kecil.length} sekolah kecil (digabung)`, bilGuru: n, tinggi: false,
      pctKritikal: p((s) => (s.pctKritikal / 100) * s.bilGuru), pctDomain: Object.fromEntries(peraturan.domain.map((d) => [d.id, p((s) => s.bilDomain[d.id])])) }];
  }, [hasil, samar, peraturan]);
  const guruKritikal = hasil.guru.filter((g) => g.kritikal.length).length;
  const sekolahTinggi = hasil.sekolah.filter((s) => s.tinggi).length;
  const labelLepas = lepas ? lepas.label : "";

  const pembangunan = [
    { std: "s2" as const, label: "SK@S 5.2 Kokurikulum", pendek: "Kokurikulum", kat: "kokurikulum", sasaran: "Guru penasihat kokurikulum" },
    { std: "s3" as const, label: "SK@S 5.3 Sahsiah", pendek: "Sahsiah", kat: "pengurusanMurid", sasaran: "Guru disiplin dan guru kelas" },
    { std: "s4" as const, label: "SK@S 5.4 Penghayatan Nilai & Perpaduan", pendek: "Nilai & perpaduan", kat: "nilai", sasaran: "Semua guru (program nilai/perpaduan)" },
  ];

  return (
    <div className="space-y-6">
      {paparan === "strategik" && (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <KadKpi ikon={<UsersRound className="size-[18px]" />} label="Guru dianalisis" info={<Info k="pemautan" label="guru dianalisis" />} nilai={hasil.guru.length.toLocaleString("ms-MY")} nota={`${hasil.sekolah.length} sekolah`} banding={bandingKitaran(hasil.guru.length, lepas?.bilGuru, labelLepas, false)} />
            <KadKpi ikon={<AlertTriangle className="size-[18px]" />} label="Guru berkeperluan kritikal" info={<Info k="kritikal" />} nilai={guruKritikal.toLocaleString("ms-MY")} nota={`${pct(guruKritikal, hasil.guru.length)}% daripada guru`} banding={bandingKitaran(guruKritikal, lepas?.bilKritikal, labelLepas)} />
            <KadKpi ikon={<School className="size-[18px]" />} label="Sekolah berkeperluan tinggi" info={<Info k="sekolahTinggi" />} nilai={sekolahTinggi} nota={`≥ ${peraturan.ambangSekolah}% guru kritikal`} banding={bandingKitaran(sekolahTinggi, lepas?.sekolahTinggi, labelLepas)} />
            <KadKpi ikon={<Target className="size-[18px]" />} label="Domain utama" info={<Info teks="Domain latihan dengan bilangan guru kritikal paling ramai: petunjuk kursus yang paling banyak diperlukan." label="domain utama" />}
              nilai={<span className="line-clamp-2 block text-lg leading-snug font-semibold">{top5[0]?.d.nama || "–"}</span>} nota={top5[0] ? `${top5[0].nilai} guru` : undefined}
              banding={top5[0] ? bandingKitaran(top5[0].nilai, lepas?.domain[top5[0].d.nama], labelLepas) : null} />
          </div>

          <RingkasanMudah tanya={tanya} soalan="Terangkan dapatan Strategik Daerah ini dan apa yang patut PPD utamakan dahulu."
            ayat={[
              <>Daripada <b>{hasil.guru.length}</b> guru di {hasil.sekolah.length} sekolah, <b>{guruKritikal} guru ({pct(guruKritikal, hasil.guru.length)}%)</b> memerlukan latihan dalam sekurang-kurangnya satu domain.</>,
              ...(top5.length ? [<>Keperluan paling ketara ialah <b>{top5[0].d.nama}</b> ({top5[0].nilai} guru){top5[1] ? <>, diikuti {top5[1].d.nama} ({top5[1].nilai}){top5[2] ? <> dan {top5[2].d.nama} ({top5[2].nilai})</> : null}</> : null}.</>] : []),
              <>{sekolahTinggi ? <><b>{sekolahTinggi} sekolah</b> berkeperluan tinggi ({peraturan.ambangSekolah}% guru atau lebih kritikal). Klik nama sekolah dalam peta haba untuk profil lengkap.</> : <>Tiada sekolah mencapai ambang berkeperluan tinggi ({peraturan.ambangSekolah}%).</>}</>,
              ...(lepas ? [<>Perbandingan pada kad di atas ialah berbanding kitaran <b>{lepas.label}</b>.</>] : []),
            ]} />

          <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
            <KadCartaRingkas tajuk="Top 5 domain latihan" sub="Bilangan guru yang mencapai ambang kritikal" info={<Info k="domain" />} className="xl:col-span-2">
              <BarChart data={top5.map((x) => ({ domain: x.d.nama, "Guru kritikal": x.nilai }))} index="domain" categories={["Guru kritikal"]} colors={["navy"]} layout="horizontal" labelNilai lebarLabel={190} className="h-64" />
            </KadCartaRingkas>
            <KadCartaRingkas tajuk="Taburan tahap guru" sub="Tahap keutamaan setiap guru" info={<Info teks="Kritikal: sekurang-kurangnya satu domain mencapai ambang. Sederhana: tiada domain kritikal tetapi ada domain dalam lingkungan 15 mata di bawah ambang. Optimum: selebihnya." label="tahap guru" />}>
              <CategoryBar data={[{ label: "Kritikal", nilai: tahapKira.kritikal, warna: "rose" }, { label: "Sederhana", nilai: tahapKira.sederhana, warna: "amber" }, { label: "Optimum", nilai: tahapKira.optimum, warna: "emerald" }]} />
              <dl className="mt-5 space-y-2.5 text-sm">
                {([["kritikal", tahapKira.kritikal], ["sederhana", tahapKira.sederhana], ["optimum", tahapKira.optimum]] as const).map(([t, n]) => (
                  <div key={t} className="flex items-center justify-between"><dt><LencanaTahap tahap={t} /></dt><dd className="tabular-nums"><b>{n}</b> <span className="text-slate-500">guru · {pct(n, hasil.guru.length)}%</span></dd></div>
                ))}
              </dl>
            </KadCartaRingkas>
          </div>

          <KadCartaRingkas tajuk="Peta haba sekolah × domain latihan" sub="% guru setiap sekolah yang kritikal bagi domain itu. Klik nama sekolah untuk profil." info={<Info k="haba" />}>
            <TableRoot className="max-h-[620px] overflow-y-auto rounded-lg border border-slate-200">
              <Table>
                <thead className="sticky top-0 z-10 bg-slate-50"><tr><Th className="sticky left-0 z-10 min-w-48 bg-slate-50">Sekolah</Th><Th>Tahap</Th>{peraturan.domain.map((d) => <Th key={d.id} title={d.nama} className="min-w-20 text-center text-[11px] leading-tight normal-case">{singkat(d, peraturan.domain)}</Th>)}<Th className="text-right">Semua</Th></tr></thead>
                <tbody>
                  {sekolahPeta.map((s) => (
                    <tr key={s.kod}>
                      <Td className="sticky left-0 z-[1] bg-white py-2 text-xs whitespace-nowrap">{s.kod === "_kecil" ? <span className="font-medium">{s.nama}</span> : <NamaPautan sasaran={{ jenis: "sekolah", kod: s.kod }}>{s.nama}</NamaPautan>}<span className="ml-1.5 text-slate-400">{s.bilGuru}</span></Td>
                      <Td><LencanaTahap tahap={tahapSekolah(s, peraturan)} /></Td>
                      {peraturan.domain.map((d) => <Td key={d.id} className="p-0.5"><span title={`${s.nama} · ${d.nama}: ${s.pctDomain[d.id]}%`} className={`block rounded-md py-1.5 text-center text-xs font-semibold tabular-nums ${haba(s.pctDomain[d.id])}`}>{s.pctDomain[d.id] ? `${s.pctDomain[d.id]}%` : "–"}</span></Td>)}
                      <Td className="text-right text-xs font-semibold tabular-nums">{s.pctKritikal}%</Td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            </TableRoot>
            <div className="mt-3 flex flex-wrap items-center gap-3 text-xs text-slate-500">
              <span>Skala:</span>{[["1–14%", "bg-[#E4EAFB]"], ["15–29%", "bg-[#A5B8F0]"], ["30–49%", "bg-[#3B63D4]"], ["≥ 50%", "bg-[#1E3A8A]"]].map(([l, c]) => <span key={l} className="inline-flex items-center gap-1.5"><span className={`size-3 rounded ${c}`} aria-hidden />{l}</span>)}
              {samar && <span>· Sekolah dengan kurang daripada {MIN_GURU} guru dianalisis digabungkan.</span>}
            </div>
          </KadCartaRingkas>
        </>
      )}

      {paparan === "pembelajaran" && (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <KadKpi ikon={<UsersRound className="size-[18px]" />} label="Guru sasaran" info={<Info k="kritikal" />} nilai={sasaran.length} nota="ikut penapis semasa" />
            <KadKpi ikon={<BookOpenCheck className="size-[18px]" />} label="Jurang PBD–SPM/UPDLP" info={<Info k="inflasiPBD" />} nilai={inflasi.size} nota="guru dengan inflasi TP" />
            <KadKpi ikon={<Languages className="size-[18px]" />} label="Guru DLP kritikal" info={<Info k="updlp" />} nilai={hasil.guru.filter((g) => g.dlpSubjek && g.kritikal.some((id) => peraturan.domain.find((d) => d.id === id)?.kategori === "dlp")).length} nota={`${hasil.guru.filter((g) => g.dlpSubjek).length} guru DLP`} />
            <KadKpi ikon={<MessageSquareText className="size-[18px]" />} label="Ulasan pencerap" info={<Info teks="Ulasan bertulis pencerap bagi guru dalam penapis semasa. Tema kelemahan dikesan secara tempatan; analisis AI menggunakan teks tanpa nama." label="ulasan pencerap" />} nilai={skopUlasan.length} nota={tema[0] ? `tema utama: ${tema[0].tema.toLowerCase()}` : "dalam penapis"} />
          </div>
          <RingkasanMudah tanya={tanya} soalan="Terangkan dapatan Sektor Pembelajaran ini dan guru atau panitia mana yang patut dibimbing SISC+ dahulu."
            ayat={[
              <><b>{sasaran.length} guru</b> sepadan dengan penapis semasa{kritikal ? " dan mempunyai sekurang-kurangnya satu domain kritikal" : ""}, disusun mengikut skor keutamaan.</>,
              ...(inflasi.size ? [<><b>{inflasi.size} guru</b> memberi TP5–6 jauh melebihi keputusan SPM atau UPDLP; mereka mungkin memerlukan kalibrasi pentaksiran.</>] : []),
              ...(tema.length ? [<>Kelemahan paling kerap dalam ulasan pencerap: <b>{tema[0].tema}</b> ({tema[0].bilangan} ulasan).</>] : []),
              <>Klik nama guru untuk profil, pecahan skor setiap sumber data dan nota justifikasi JPN.</>,
            ]} />
          <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div><h2 className="text-base font-semibold text-slate-900">Guru sasaran bimbingan SISC+</h2><p className="mt-0.5 text-sm text-slate-500">{sasaran.length} guru sepadan dengan penapis</p></div>
            </div>
            <div className="mt-4 grid gap-3 rounded-lg bg-slate-50 p-3 sm:grid-cols-2 lg:grid-cols-5">
              <Select aria-label="Sekolah" value={sekolah} onChange={(e) => setSekolah(e.target.value)}><option value="">Semua sekolah</option>{hasil.sekolah.map((s) => <option key={s.kod} value={s.kod}>{s.nama}</option>)}</Select>
              <Select aria-label="Panitia" value={panitia} onChange={(e) => setPanitia(e.target.value)}><option value="">Semua panitia</option>{pilihanPanitia.map((p) => <option key={p}>{p}</option>)}</Select>
              <Select aria-label="Subjek DLP" value={dlp} onChange={(e) => setDlp(e.target.value)}><option value="">DLP atau bukan</option><option value="*">Guru DLP sahaja</option>{pilihanDlp.map((p) => <option key={p} value={p}>DLP {p}</option>)}</Select>
              <label className="flex items-center gap-2 text-sm text-slate-700"><input type="checkbox" checked={jurang} onChange={(e) => setJurang(e.target.checked)} className="size-4 accent-[#1E40AF]" /> Jurang PBD–SPM/UPDLP</label>
              <label className="flex items-center gap-2 text-sm text-slate-700"><input type="checkbox" checked={kritikal} onChange={(e) => setKritikal(e.target.checked)} className="size-4 accent-[#1E40AF]" /> Kritikal sahaja</label>
            </div>
            <div className="mt-4"><JadualGuru guru={sasaran} peraturan={peraturan} samar={samar} /></div>
          </section>
          <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
            <TajukBahagian tajuk="Tema ulasan pencerap" info={<Info teks="Kata kunci kelemahan dikesan secara tempatan daripada ulasan. Analisis AI (pilihan) menghantar teks ulasan sahaja dengan ID rujukan rawak, selepas nama dan No. KP dibuang." label="tema ulasan" />} sub={`${skopUlasan.length} ulasan dalam penapis semasa`}
              kanan={<Button variant="secondary" onClick={() => setSahHantar(true)} disabled={skopUlasan.length < 3 || ai?.sibuk}><Sparkles className="size-4" aria-hidden /> Analisis tema dengan AI</Button>} />
            <div className="mt-4 grid gap-6 lg:grid-cols-2">
              <div className="min-w-0">
                <h3 className="text-sm font-semibold text-slate-700">Kata kunci (tempatan)</h3>
                {tema.length ? <BarChart data={tema.map((t) => ({ tema: t.tema, Ulasan: t.bilangan }))} index="tema" categories={["Ulasan"]} colors={["teal"]} layout="horizontal" labelNilai lebarLabel={170} className="mt-2 h-72" /> : <p className="mt-2 text-sm text-slate-500">Tiada kelemahan dikesan dalam ulasan.</p>}
              </div>
              <div className="min-w-0">
                <h3 className="text-sm font-semibold text-slate-700">Tema AI</h3>
                {!ai && <p className="mt-2 text-sm text-slate-500">Belum dijalankan.</p>}
                {ai?.sibuk && <p className="mt-2 animate-pulse text-sm text-slate-600">AI sedang menganalisis ulasan tanpa nama…</p>}
                {ai?.ralat && <Callout variant="error" className="mt-2">{ai.ralat}</Callout>}
                {ai?.rumusan && <p className="mt-2 text-sm text-slate-700">{ai.rumusan}</p>}
                <ul className="mt-2 space-y-2">{ai?.tema?.map((t) => <li key={t.tema} className="rounded-lg border border-slate-200 p-3 text-sm"><b>{t.tema}</b> <span className="text-slate-500">({t.bilangan})</span><p className="text-slate-600">{t.penerangan}</p>{t.fokusLatihan && <p className="mt-1 text-xs text-[#1E40AF]">Fokus latihan: {t.fokusLatihan}</p>}</li>)}</ul>
              </div>
            </div>
          </section>
        </>
      )}

      {paparan === "pembangunan" && (() => {
        const baris = pembangunan.map((p) => {
          const dm = peraturan.domain.find((d) => d.kategori === p.kat);
          const senarai = hasil.sekolah.filter((s) => s.std5[p.std] != null && (!samar || s.bilGuru >= MIN_GURU)).sort((a, b) => (a.std5[p.std] ?? 0) - (b.std5[p.std] ?? 0));
          const bil = dm ? hasil.guru.filter((g) => g.domain[dm.id]?.kritikal).length : 0;
          const purata = senarai.length ? Math.round(senarai.reduce((a, s) => a + (s.std5[p.std] ?? 0), 0) / senarai.length) : null;
          return { ...p, dm, senarai, bil, purata };
        });
        return (
          <>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              {baris.map((b) => (
                <KadKpi key={b.std} ikon={<UsersRound className="size-[18px]" />} label={`Guru kritikal · ${b.pendek}`} info={<Info k="skas5" />} nilai={b.bil} nota={`purata skor sekolah ${b.purata ?? "–"}`}
                  banding={b.dm ? bandingKitaran(b.bil, lepas?.domain[b.dm.nama], labelLepas) : null} />
              ))}
            </div>
            <RingkasanMudah tanya={tanya} soalan="Terangkan dapatan Sektor Pembangunan Murid ini dan sekolah mana yang patut diberi perhatian dahulu."
              ayat={baris.map((b) => <><b>{b.label}</b>: {b.bil} guru ({b.sasaran.toLowerCase()}) perlu latihan{b.senarai[0] ? <>; skor sekolah paling rendah ialah {b.senarai[0].nama} ({b.senarai[0].std5[b.std]})</> : null}.</>)} />
            {baris.map((b) => (
              <KadCartaRingkas key={b.std} tajuk={b.label} sub={`${b.sasaran}. ${b.dm ? `${b.bil} guru kritikal dalam "${b.dm.nama}".` : "Tiada domain berkategori ini dalam peraturan."}`} info={<Info k="skas5" />}>
                <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                  <div className="min-w-0">
                    <h3 className="text-sm font-semibold text-slate-700">10 skor sekolah terendah</h3>
                    <BarChart data={b.senarai.slice(0, 10).map((s) => ({ sekolah: s.nama, Skor: s.std5[b.std] ?? 0 }))} index="sekolah" categories={["Skor"]} colors={["blue"]} layout="horizontal" domain={[0, 100]} labelNilai lebarLabel={150} className="mt-2 h-80" />
                  </div>
                  <TableRoot className="max-h-[360px] overflow-y-auto rounded-lg border border-slate-200">
                    <Table>
                      <thead className="sticky top-0 bg-slate-50"><tr><Th>Sekolah</Th><Th className="text-right">Skor</Th><Th>Tahap</Th><Th className="text-right">Guru kritikal</Th></tr></thead>
                      <tbody>
                        {b.senarai.map((s) => {
                          const v = s.std5[b.std] ?? 0;
                          return (
                            <tr key={s.kod}>
                              <Td className="text-xs"><NamaPautan sasaran={{ jenis: "sekolah", kod: s.kod }}>{s.nama}</NamaPautan></Td>
                              <Td className="text-right tabular-nums">{v}</Td>
                              <Td><LencanaTahap tahap={v < 50 ? "kritikal" : v < 65 ? "sederhana" : "optimum"} /></Td>
                              <Td className="text-right tabular-nums">{b.dm ? s.bilDomain[b.dm.id] : "–"}</Td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </Table>
                  </TableRoot>
                </div>
              </KadCartaRingkas>
            ))}
          </>
        );
      })()}

      <Modal buka={sahHantar} tutup={() => setSahHantar(false)} tajuk="Hantar ulasan tanpa nama kepada AI?" sub="Hanya teks ulasan dengan ID rujukan rawak dihantar">
        <div className="space-y-3 text-sm">
          <p>{skopUlasan.length} ulasan akan dihantar sebagai R001, R002 dan seterusnya. ID guru, nama, No. KP, skor dan kod sekolah <b>tidak</b> dihantar; nama guru yang muncul dalam teks diganti dengan [GURU].</p>
          <div className="max-h-40 overflow-y-auto rounded-md bg-slate-50 p-2 font-mono text-xs ring-1 ring-slate-200 ring-inset">{ulasanTanpaNama(skopUlasan).slice(0, 5).map((u) => <div key={u.ref}>{u.ref}: {u.teks}</div>)}{skopUlasan.length > 5 && <div>…</div>}</div>
          <div className="flex justify-end gap-2"><Button variant="secondary" onClick={() => setSahHantar(false)}>Batal</Button><Button onClick={temaAi}>Hantar dan analisis</Button></div>
        </div>
      </Modal>
    </div>
  );
}
