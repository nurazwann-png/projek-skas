"use client";

// Penyunting Latihan Saya: borang berpandu 3 langkah (Apa → Bila & siapa → Kos) dan semakan sebelum dihantar.
// Disimpan automatik sebagai draf; pegawai menghantar kepada Admin Analisis PPK untuk kelulusan.
import { ArrowLeft, ArrowRight, Check, CheckCircle2, CircleAlert, Copy, Loader2, Send, ShieldCheck, Sparkles, Trash2, Undo2, WandSparkles } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { Button, Callout, Input, Label, Modal, Select, Textarea } from "@/components/tremor/ui";
import type { Hasil } from "@/lib/ppk/enjin";
import { domainSektor, SEKTOR, type Domain, type Peraturan, type SektorId } from "@/lib/ppk/jenis";
import {
  bilHari, cadanganLatihan, cariFokus, jamKursus, janaTajuk, JENIS_PK, KAEDAH_3P, kodPenuh, padanLayak, PERINGKAT, PUSTAKA, tetingkap,
  type Kaedah3P, type Peringkat, type SenaraiLayak,
} from "@/lib/ppk/kpm";
import {
  ALIRAN, asasKod, capLatihan, purataKosSistem, latihanSerupa, semakLaporan, semakanTerkini, type IsuAi, bolehPadam, bolehPeralihan, bolehUbahIsi, domainUntukKod, idLatihan, kodLatihan, kosLatihan, statusPeruntukan, tajukLatihan,
  type Aliran, type Latihan,
  ALIRAN_JPN,
} from "@/lib/ppk/latihan";
import { Info } from "./fahami";
import { PanelLaporan, TindakanDokumen } from "./laporan-latihan";
import { PanelPeserta } from "./peserta-latihan";
import { dataAi, lainAi, panggilAi, RalatAi, type HasilCadang, type HasilSemak } from "@/lib/ppk/bantu-ai";
import { KLUSTER, KM, TERAS, type KodKpm } from "@/lib/ppk/kpm";
import { LencanaKod, PilihKod } from "./rujukan-kpm";

export interface KonteksLatihan {
  peraturan: Peraturan | null; // domain dalam sektor pegawai
  hasil: Hasil | null; // data analisis penuh (Admin); null dalam paparan ringkas pegawai
  kritikal: Record<string, number>; // guru kritikal ikut id domain (analisis atau agregat kitaran terkini)
  median: Record<string, number | null>; // median skor guru kritikal ikut id domain
  rekod: Latihan[]; // latihan seluruh PPD yang boleh dilihat (untuk semakan pertindihan)
  layak: SenaraiLayak | null;
  sektorSaya: SektorId[];
  admin: boolean;
  pengguna: { id: string; nama: string };
}

const RM = (n: number) => `RM ${Math.round(n).toLocaleString("ms-MY")}`;
const num = (v: string) => (v === "" ? undefined : Number(v));

export function bilKritikal(hasil: Hasil | null, id: string) {
  return hasil ? hasil.guru.filter((g) => g.domain[id]?.kritikal).length : 0;
}
// Sektor PPD yang paling sesuai bagi sesuatu domain (utamakan sektor khusus berbanding Strategik)
function sektorDomain(ctx: KonteksLatihan, d?: Domain): SektorId | undefined {
  const pilihan = ctx.admin ? SEKTOR.map((s) => s.id) : ctx.sektorSaya;
  if (!d || !ctx.peraturan) return pilihan.find((s) => s !== "strategik") || pilihan[0];
  return pilihan.find((s) => s !== "strategik" && domainSektor(ctx.peraturan!, [s]).has(d.id)) || pilihan[0];
}
export const kritikalDomain = (ctx: KonteksLatihan, id: string) => ctx.kritikal[id] ?? 0;
// Skor untuk cadangan 3P: skor guru kritikal (data penuh) atau median agregat (paparan ringkas)
function skorDomain(ctx: KonteksLatihan, d: Domain): number[] {
  if (ctx.hasil) return ctx.hasil.guru.map((g) => g.domain[d.id]).filter((x) => x?.kritikal && typeof x.skor === "number").map((x) => x!.skor as number);
  const m = ctx.median[d.id];
  return m == null ? [] : [m];
}
export function cadanganDomain(ctx: KonteksLatihan, d: Domain) { return cadanganLatihan(skorDomain(ctx, d), d.ambang); }
export function isiDariDomain(d: Domain, ctx: KonteksLatihan): Partial<Latihan> {
  const cad = cadanganDomain(ctx, d);
  return { domainId: d.id, domainNama: d.nama, kaedah: cad.kaedah, peringkat: cad.peringkat, jenisPk: cad.jenis, tajukPpk: janaTajuk(d, cad.peringkat), peserta: kritikalDomain(ctx, d.id) || undefined, sektor: sektorDomain(ctx, d), sumber: "analisis" };
}
const KOD_LALAI = { fokus: "K4-F03", km: ["KM02"], teras: ["T3", "T7"] }; // Profesionalisme guru
export function latihanBaharu(ctx: KonteksLatihan, sebahagian: Partial<Latihan> = {}): Latihan {
  const t = Date.now();
  const d = sebahagian.domainId ? ctx.peraturan?.domain.find((x) => x.id === sebahagian.domainId) : undefined;
  return {
    id: idLatihan(), pemilik: ctx.pengguna.id, pemilikNama: ctx.pengguna.nama, sektor: sektorDomain(ctx, d), sumber: d ? "analisis" : "luar",
    kapasiti: 30, ...(d ? isiDariDomain(d, ctx) : { kpm: KOD_LALAI }), ...sebahagian,
    aliran: "draf", log: [{ t, oleh: ctx.pengguna.id, nama: ctx.pengguna.nama, aliran: "draf" }], dicipta: t, dikemas: t,
  };
}
// Salinan sebagai draf baharu milik pengguna semasa: isi dikekalkan; tarikh, tempat, status, laporan,
// kuota dan Semakan AI tidak disalin. Keperluan di luar sektor pengguna dijadikan "luar analisis".
export function salinanLatihan(ctx: KonteksLatihan, l: Latihan): Latihan {
  const d = l.domainId ? ctx.peraturan?.domain.find((x) => x.id === l.domainId) : undefined;
  const sektor = ctx.admin || !l.sektor || ctx.sektorSaya.includes(l.sektor) ? l.sektor : ctx.sektorSaya[0];
  return latihanBaharu(ctx, {
    domainId: d?.id, domainNama: d?.nama, sektor, sumber: d ? l.sumber : "luar", tajukPpk: l.tajukPpk, kpm: l.kpm || kodLatihan(l, ctx.peraturan), kpmAuto: l.kpmAuto, kpmManual: l.kpmManual,
    kaedah: l.kaedah, peringkat: l.peringkat, jenisPk: l.jenisPk, justifikasi: l.justifikasi, sasaran: l.sasaran, output: l.output, outcome: l.outcome, impak: l.impak,
    peserta: l.peserta, kapasiti: l.kapasiti, jam: l.jam, fasilitator: l.fasilitator, os21: l.os21, os29Makan: l.os29Makan, os29Pakej: l.os29Pakej, os29Lain: l.os29Lain, perkhidmatanLain: l.perkhidmatanLain,
  });
}
export function tukarAliran(l: Latihan, ke: Aliran, oleh: { id: string; nama: string }, komen?: string): Latihan {
  const t = Date.now();
  return { ...l, aliran: ke, komen: ke === "dipulangkan" ? komen : ke === "diluluskan" ? undefined : l.komen, dikemas: t, log: [...(l.log || []), { t, oleh: oleh.id, nama: oleh.nama, aliran: ke, ...(komen ? { komen } : {}) }] };
}

/* ── Semakan sebelum dihantar ── */
export function semakLengkap(l: Latihan, ctx: KonteksLatihan): string[] {
  const kod = kodLatihan(l, ctx.peraturan);
  const isu: string[] = [];
  if (!l.tajukPpk?.trim()) isu.push("Tajuk PPK belum diisi.");
  if (!kod.fokus) isu.push("Kod KPM (kluster dan fokus) belum dipilih.");
  if (!l.sektor) isu.push("Sektor belum dipilih.");
  if (!l.tarikh) isu.push("Tarikh mula belum diisi.");
  if (!l.peserta) isu.push("Bilangan peserta belum diisi.");
  if ((statusPeruntukan(l, kod, ctx.layak) === "Baharu" || !l.domainId) && !l.justifikasi?.trim()) isu.push(!l.domainId ? "Latihan di luar dapatan analisis perlu justifikasi." : "Status Baharu perlu justifikasi.");
  return isu;
}

const LANGKAH = [{ id: 1, label: "Apa" }, { id: 2, label: "Bila & siapa" }, { id: 3, label: "Kos" }, { id: 4, label: "Semak & hantar" }, { id: 5, label: "Laporan" }] as const;

// Kod KPM: diisi automatik oleh sistem (AI) berserta justifikasi; pegawai boleh menukar kepada pilihan manual
function KotakKod({ l, kod, d, boleh, sibuk, lapuk, ralat, manual, auto, ubahKod }: {
  l: Latihan; kod: KodKpm; d?: Domain; boleh: boolean; sibuk: boolean; lapuk: boolean; ralat: string;
  manual: () => void; auto: () => void; ubahKod: (k: KodKpm) => void;
}) {
  const fokus = cariFokus(kod.fokus);
  const kl = KLUSTER.find((k) => k.id === kod.fokus.slice(0, 2));
  return (
    <div className="rounded-lg ring-1 ring-slate-200 ring-inset">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-3 py-2">
        <span className="flex items-center gap-1.5 text-sm font-medium text-slate-900">Kod KPM <Info teks="Kluster dan fokus PPK KPM 2027–2035, elemen kemampanan (KM) dan Teras RPM. Sistem menentukan kod secara automatik berdasarkan tajuk, keperluan latihan, sasaran dan justifikasi yang anda isi." label="kod KPM" /></span>
        <span className="flex items-center gap-2 text-xs">
          {sibuk ? <span className="flex items-center gap-1 text-slate-500"><Loader2 className="size-3.5 animate-spin" aria-hidden /> Menentukan kod…</span>
            : l.kpmManual ? <span className="rounded-full bg-slate-100 px-2 py-0.5 text-slate-700">Dipilih manual</span>
            : l.kpmAuto ? <span className={`flex items-center gap-1 rounded-full px-2 py-0.5 ${lapuk ? "bg-amber-50 text-amber-800" : "bg-violet-50 text-violet-800"}`}><WandSparkles className="size-3" aria-hidden />{lapuk ? "Dikemas kini selepas isian berubah…" : "Diisi automatik"}</span>
            : <span className="text-slate-500">{(l.tajukPpk || "").trim().length < 12 ? "Isi tajuk untuk penentuan automatik" : "Kod lalai"}</span>}
          {boleh && (l.kpmManual
            ? <button type="button" onClick={auto} className="font-medium text-[#1E40AF] underline">Guna automatik</button>
            : <button type="button" onClick={manual} className="font-medium text-[#1E40AF] underline">Ubah manual</button>)}
        </span>
      </div>
      <div className="space-y-2 px-3 py-3 text-sm">
        {l.kpmManual && boleh ? (
          <div className="flex flex-wrap items-end gap-3">
            <PilihKod d={domainUntukKod({ ...l, kpm: kod.fokus ? kod : undefined }, d)} ubah={ubahKod} />
            <LencanaKod kod={kod} />
          </div>
        ) : (
          <>
            <div className="flex flex-wrap items-center gap-2"><LencanaKod kod={kod} /></div>
            {fokus && <p className="text-slate-900"><b>{kod.fokus}</b> · {fokus.label}<span className="block text-xs text-slate-500">{kl?.label}</span></p>}
            {(kod.km.length > 0 || kod.teras.length > 0) && (
              <p className="text-xs text-slate-600">{kod.km.map((k) => `${k} ${KM[k as keyof typeof KM]?.label || ""}`).join(", ")}{kod.km.length && kod.teras.length ? " · " : ""}{kod.teras.map((t) => `${t} ${TERAS[t as keyof typeof TERAS] || ""}`).join(", ")}</p>
            )}
          </>
        )}
        {!l.kpmManual && l.kpmAuto?.sebab && (
          <p className="rounded-md bg-violet-50 px-3 py-2 text-xs text-violet-950 ring-1 ring-violet-600/15 ring-inset"><b>Justifikasi pemilihan kod:</b> {l.kpmAuto.sebab}</p>
        )}
        {!l.kpmManual && !l.kpmAuto && (l.tajukPpk || "").trim().length >= 12 && !sibuk && (
          <p className="text-xs text-slate-500">{d ? `Kod lalai bagi keperluan ${d.nama} digunakan sehingga penentuan automatik selesai.` : "Kod lalai (Pembangunan profesionalisme berterusan) digunakan sehingga penentuan automatik selesai."}</p>
        )}
        {ralat && !l.kpmManual && <p className="text-xs text-rose-700" role="alert">Penentuan automatik gagal: {ralat} Kod lalai dikekalkan; anda boleh tekan <b>Ubah manual</b>.</p>}
      </div>
    </div>
  );
}

export function PenyuntingLatihan({ asal, ctx, simpan, padam, tutup, langkahAwal, salin }: {
  asal: Latihan; ctx: KonteksLatihan; simpan: (l: Latihan) => void; padam: (id: string) => void; tutup: () => void; langkahAwal?: number;
  salin: (l: Latihan) => void; // cipta salinan sebagai draf baharu dan bukanya
}) {
  const [l, setL] = useState<Latihan>(asal);
  const adaLaporan = asal.aliran === "dilaksana" || asal.aliran === "selesai";
  const [langkah, setLangkah] = useState(langkahAwal ?? (adaLaporan ? 5 : 1));
  const [disimpan, setDisimpan] = useState<number | null>(null);
  const [sahPadam, setSahPadam] = useState(false);
  const milik = l.pemilik === ctx.pengguna.id;
  const boleh = (milik || ctx.admin) && bolehUbahIsi(l, ctx.admin);
  const bolehLaporan = (milik || ctx.admin) && l.aliran === "dilaksana"; // laporan diisi selepas dilaksana
  const d = ctx.peraturan?.domain.find((x) => x.id === l.domainId);
  const kod = kodLatihan(l, ctx.peraturan);
  const padan = padanLayak(kod, ctx.layak);
  const status = statusPeruntukan(l, kod, ctx.layak);
  const kos = kosLatihan(l);
  const lepas = useMemo(() => purataKosSistem(ctx.rekod, l.id), [ctx.rekod, l.id]); // panduan kos daripada latihan PPD dalam sistem
  const isu = semakLengkap(l, ctx);
  const cad = useMemo(() => (d ? cadanganDomain(ctx, d) : null), [d, ctx]);
  const pilihanSektor = ctx.admin ? SEKTOR : SEKTOR.filter((s) => ctx.sektorSaya.includes(s.id));

  // Simpan automatik (draf) setiap kali isi berubah
  const pertama = useRef(true);
  useEffect(() => {
    if (pertama.current) { pertama.current = false; return; }
    if (!boleh && !bolehLaporan) return;
    const t = setTimeout(() => { simpan({ ...l, dikemas: Date.now() }); setDisimpan(Date.now()); }, 600);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [l]);

  const ubah = (u: Partial<Latihan>) => setL((x) => ({ ...x, ...u }));
  const langkahAda = LANGKAH.filter((x) => x.id < 5 || l.aliran === "dilaksana" || l.aliran === "selesai");
  const langkahAkhir = langkahAda[langkahAda.length - 1].id;
  const serupa = useMemo(() => (boleh ? latihanSerupa(l, ctx.rekod) : []), [boleh, l, ctx.rekod]);
  function buatSalinan() { salin(salinanLatihan(ctx, l)); }
  function pilihDomain(id: string) {
    if (id === "") return ubah({ domainId: undefined, domainNama: undefined, kpm: l.kpm || kodLatihan(l, ctx.peraturan), sumber: l.sumber === "analisis" ? "luar" : l.sumber });
    const dm = ctx.peraturan?.domain.find((x) => x.id === id);
    if (!dm) return;
    const isi = isiDariDomain(dm, ctx);
    // Kekalkan isian pegawai; isi yang kosong sahaja
    setL((x) => ({ ...x, domainId: dm.id, domainNama: dm.nama, kpm: undefined, sektor: x.sektor || isi.sektor, kaedah: x.kaedah || isi.kaedah, peringkat: x.peringkat || isi.peringkat, jenisPk: x.jenisPk || isi.jenisPk, tajukPpk: x.tajukPpk || isi.tajukPpk, peserta: x.peserta || isi.peserta }));
  }
  function tukar(ke: Aliran, komen?: string) {
    let baru = tukarAliran({ ...l, status: l.status || status }, ke, ctx.pengguna, komen);
    // Dihantar tanpa semakan terkini (perkhidmatan AI tidak tersedia): rekodkan supaya Admin tahu
    if (ke === "dihantar" && !semakanTerkini(l)) baru = { ...baru, semakanAi: { t: baru.dikemas, cap: capLatihan(baru), ringkasan: `Semakan AI tidak tersedia semasa dihantar (${aiRalat || "perkhidmatan tidak dapat dihubungi"}).`, isu: [], pendua: [], tiadaAi: true } };
    setL(baru); simpan(baru); pertama.current = true; setDisimpan(baru.dikemas);
    if (ke === "dihantar" || ke === "diluluskan") tutup();
    if (ke === "dilaksana") setLangkah(5);
  }
  const idSenarai = `pustaka-${l.id}`;

  /* ── Bantuan AI ── */
  const [aiSibuk, setAiSibuk] = useState<string | null>(null); // "semak" | "cadang" | nama medan
  const [aiRalat, setAiRalat] = useState("");
  const [aiTiada, setAiTiada] = useState(false); // perkhidmatan AI tidak tersedia: benarkan hantar tanpa semakan
    const kritikalIni = d ? kritikalDomain(ctx, d.id) : undefined;
  async function jalankanSemak() {
    setAiSibuk("semak"); setAiRalat("");
    try {
      const h = await panggilAi<HasilSemak>({ mod: "semak", latihan: dataAi(l, kod, kritikalIni), lain: lainAi(ctx.rekod, l.id) });
      setL((x) => ({ ...x, semakanAi: { t: Date.now(), cap: capLatihan(x), ringkasan: h.ringkasan, isu: h.isu, pendua: h.pendua } }));
      setAiTiada(false);
    } catch (e) {
      setAiRalat((e as Error).message); setAiTiada(e instanceof RalatAi && e.tiadaAi);
    } finally { setAiSibuk(null); }
  }
  // Kod KPM automatik: dikelaskan semula oleh AI apabila tajuk, keperluan, sasaran atau justifikasi berubah
  const asas = asasKod(l);
  const [kodRalat, setKodRalat] = useState("");
  useEffect(() => {
    if (!boleh || l.kpmManual || (l.tajukPpk || "").trim().length < 12 || l.kpmAuto?.asas === asas) return;
    let batal = false;
    const t = setTimeout(async () => {
      setAiSibuk("cadang"); setKodRalat("");
      try {
        const c = await panggilAi<HasilCadang>({ mod: "cadang", latihan: dataAi(l, kod, kritikalIni) });
        if (batal || !c.fokus) return;
        const kl = KLUSTER.find((k) => k.id === c.fokus.slice(0, 2));
        setL((x) => x.kpmManual ? x : ({
          ...x, kpm: { fokus: c.fokus, km: c.km.length ? c.km : ["KM02"], teras: c.teras.length ? c.teras : kl?.teras || [] },
          kpmAuto: { sebab: c.sebab, asas, t: Date.now() },
          // Kaedah, peringkat dan jenis PK diisi jika masih kosong sahaja
          kaedah: x.kaedah || (c.kaedah as Kaedah3P) || undefined, peringkat: x.peringkat || (c.peringkat as Peringkat) || undefined, jenisPk: x.jenisPk || c.jenisPk || undefined,
        }));
      } catch (e) {
        if (!batal) setKodRalat((e as Error).message);
      } finally { if (!batal) setAiSibuk(null); }
    }, 1200);
    return () => { batal = true; clearTimeout(t); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [asas, boleh, l.kpmManual]);
  const kodLapuk = !l.kpmManual && !!l.kpmAuto && l.kpmAuto.asas !== asas;
  async function tulisMedan(medan: "justifikasi" | "sasaran" | "output" | "outcome" | "impak") {
    setAiSibuk(medan); setAiRalat("");
    try { const r = await panggilAi<{ teks: string }>({ mod: "tulis", medan, latihan: dataAi(l, kod, kritikalIni) }); if (r.teks) ubah({ [medan]: r.teks }); }
    catch (e) { setAiRalat((e as Error).message); } finally { setAiSibuk(null); }
  }
  // Guna cadangan semakan: kemas kini medan, buang isu itu, dan kekalkan semakan sebagai terkini
  function gunaCadangan(i: IsuAi) {
    if (!i.cadangan) return;
    const kl = KLUSTER.find((k) => k.id === i.cadangan!.slice(0, 2));
    const u: Partial<Latihan> = i.medan === "kpm" ? { kpm: { fokus: i.cadangan, km: kod.km.length ? kod.km : ["KM02"], teras: kod.fokus.slice(0, 2) === i.cadangan.slice(0, 2) ? kod.teras : kl?.teras || [] } }
      : i.medan === "kaedah" ? { kaedah: i.cadangan as Kaedah3P } : i.medan === "peringkat" ? { peringkat: i.cadangan as Peringkat } : i.medan === "umum" ? {} : { [i.medan]: i.cadangan };
    setL((x) => {
      const y = { ...x, ...u };
      return x.semakanAi ? { ...y, semakanAi: { ...x.semakanAi, isu: x.semakanAi.isu.filter((z) => z !== i), cap: capLatihan(y), diguna: (x.semakanAi.diguna || 0) + 1 } } : y;
    });
  }
  const btnTulis = (medan: "justifikasi" | "sasaran" | "output" | "outcome" | "impak") => boleh ? (
    <button type="button" onClick={() => tulisMedan(medan)} disabled={!!aiSibuk} className="ml-1.5 inline-flex min-h-7 items-center gap-1 rounded px-2 py-1 text-[11px] font-medium text-[#1E40AF] ring-1 ring-[#1E40AF]/25 ring-inset hover:bg-blue-50 disabled:opacity-50">
      {aiSibuk === medan ? <Loader2 className="size-3 animate-spin" aria-hidden /> : <WandSparkles className="size-3" aria-hidden />} Tulis dengan AI
    </button>
  ) : null;
  const terkini = semakanTerkini(l);
  const bolehHantar = isu.length === 0 && (terkini || aiTiada);
  const tutupDraf = () => { if (!l.tajukPpk?.trim() && l.aliran === "draf" && milik) padam(l.id); tutup(); };

  return (
    <Modal buka tutup={tutupDraf} lebar="max-w-3xl" tajuk={l.tajukPpk?.trim() ? tajukLatihan(l) : "Latihan baharu"}
      sub={<span className="flex flex-wrap items-center gap-2"><span className={`rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset ${ALIRAN[l.aliran].kelas}`}>{ALIRAN[l.aliran].label}</span>{l.pemilik !== ctx.pengguna.id && <span>Dirancang oleh {l.pemilikNama}</span>}{boleh && disimpan && <span className="text-xs text-emerald-700">Disimpan automatik</span>}</span>}>
      {/* Langkah */}
      <ol className={`mb-5 grid gap-1.5 ${langkahAda.length === 5 ? "grid-cols-5" : "grid-cols-4"}`} aria-label="Langkah">
        {langkahAda.map((x) => (
          <li key={x.id}>
            <button type="button" onClick={() => setLangkah(x.id)} aria-current={langkah === x.id ? "step" : undefined}
              className={`flex w-full flex-col items-start rounded-lg px-2.5 py-2 text-left ring-1 ring-inset ${langkah === x.id ? "bg-[#1E40AF] text-white ring-[#1E40AF]" : "bg-white text-slate-600 ring-slate-200 hover:bg-slate-50"}`}>
              <span className="text-[11px] font-semibold opacity-80"><span className="sr-only sm:not-sr-only">Langkah </span>{x.id}</span>
              <span className="text-sm font-semibold leading-tight">{x.label}</span>
            </button>
          </li>
        ))}
      </ol>

      {l.aliran === "dipulangkan" && l.komen && <Callout variant="warning" tajuk="Komen Admin" className="mb-4">{l.komen}</Callout>}
      {!boleh && (
        <Callout variant="default" className="mb-4">
          {ALIRAN[l.aliran].ket} {milik && l.aliran === "dihantar" && "Tarik balik jika anda perlu mengubahnya."}{milik && l.aliran === "diluluskan" && "Pindaan memerlukan kelulusan semula."}
          {!milik && !ctx.admin && " Hanya pegawai yang merancang boleh mengubahnya."}
        </Callout>
      )}

      <fieldset disabled={!boleh} className="space-y-4">
        {langkah === 1 && (
          <>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <Label htmlFor={`dm-${l.id}`}>Keperluan latihan <Info teks="Pilih domain daripada analisis TNA sektor anda supaya sistem mencadangkan kaedah, peringkat, tajuk dan bilangan peserta. Pilih 'Latihan sendiri' untuk program sektor yang bukan daripada dapatan analisis (perlu justifikasi)." label="keperluan latihan" /></Label>
                <Select id={`dm-${l.id}`} value={l.domainId || ""} onChange={(e) => pilihDomain(e.target.value)}>
                  <option value="">Latihan sendiri (di luar dapatan analisis)</option>
                  {(ctx.peraturan?.domain || []).map((x) => <option key={x.id} value={x.id}>{x.nama} · {kritikalDomain(ctx, x.id)} guru kritikal</option>)}
                </Select>
              </div>
              <div>
                <Label htmlFor={`sk-${l.id}`}>Sektor</Label>
                <Select id={`sk-${l.id}`} value={l.sektor || ""} onChange={(e) => ubah({ sektor: (e.target.value || undefined) as SektorId | undefined })}>
                  <option value="">Pilih sektor</option>
                  {pilihanSektor.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
                </Select>
              </div>
            </div>
            <div>
              <Label htmlFor={`tj-${l.id}`}>Tajuk PPK <span className="font-normal text-slate-500">(kompetensi + intervensi)</span></Label>
              <div className="flex flex-wrap gap-2">
                <Input id={`tj-${l.id}`} list={idSenarai} value={l.tajukPpk || ""} onChange={(e) => ubah({ tajukPpk: e.target.value })} placeholder="Taip atau pilih daripada senarai" className="min-w-0 flex-1" />
                {d && <Button variant="secondary" onClick={() => ubah({ tajukPpk: janaTajuk(d, l.peringkat || cad?.peringkat || "Peningkatan") })}><Sparkles className="size-4" aria-hidden /> Format JPN</Button>}
              </div>
              <datalist id={idSenarai}>
                {(ctx.layak?.senarai || []).map((x, i) => <option key={`l${i}`} value={x.tajukTeras || x.tajuk}>Layak dibida · {x.fokus}</option>)}
                {PUSTAKA.flatMap((p) => p.item.map((it) => <option key={`${p.bidang}-${it}`} value={`Bengkel ${it}`}>{p.jenis} · {p.bidang}</option>))}
              </datalist>
              {serupa.length > 0 && (
                <div className="mt-2 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-950 ring-1 ring-amber-600/20 ring-inset">
                  <b>Latihan serupa dalam Rekod PPD.</b> Semak dahulu supaya tidak bertindih:
                  <ul className="mt-1 list-disc space-y-0.5 pl-4">{serupa.map((x) => <li key={x.id}>{tajukLatihan(x)} <span className="text-amber-800">({x.pemilikNama}{x.tarikh ? `, ${new Date(`${x.tarikh}T00:00:00`).toLocaleDateString("ms-MY", { day: "numeric", month: "short", year: "numeric" })}` : ""} · {ALIRAN[x.aliran].label})</span></li>)}</ul>
                </div>
              )}
            </div>
            <KotakKod l={l} kod={kod} d={d} boleh={boleh} sibuk={aiSibuk === "cadang"} lapuk={kodLapuk} ralat={kodRalat}
              manual={() => ubah({ kpmManual: true })} auto={() => ubah({ kpmManual: false, kpmAuto: undefined })} ubahKod={(k) => ubah({ kpm: k })} />
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div><Label htmlFor={`m335-${l.id}`}>Kaedah (3P) <Info teks={<>{Object.entries(KAEDAH_3P).map(([k, v]) => <span key={k} className="block"><b>{k}</b>: {v}</span>)}</>} label="kaedah 3P" /></Label><Select id={`m335-${l.id}`} value={l.kaedah || ""} onChange={(e) => ubah({ kaedah: (e.target.value || undefined) as Kaedah3P })}><option value="">Pilih</option>{Object.keys(KAEDAH_3P).map((k) => <option key={k}>{k}</option>)}</Select></div>
              <div><Label htmlFor={`m336-${l.id}`}>Peringkat <Info teks={<>{Object.entries(PERINGKAT).map(([k, v]) => <span key={k} className="block"><b>{k}</b>: {v}</span>)}</>} label="peringkat" /></Label><Select id={`m336-${l.id}`} value={l.peringkat || ""} onChange={(e) => ubah({ peringkat: (e.target.value || undefined) as Peringkat })}><option value="">Pilih</option>{Object.keys(PERINGKAT).map((k) => <option key={k}>{k}</option>)}</Select></div>
              <div><Label htmlFor={`m337-${l.id}`}>Jenis PK</Label><Select id={`m337-${l.id}`} value={l.jenisPk || ""} onChange={(e) => ubah({ jenisPk: e.target.value || undefined })}><option value="">Pilih</option>{JENIS_PK.map((j) => <option key={j}>{j}</option>)}</Select></div>
            </div>
            {cad && <p className="rounded-lg bg-blue-50 px-3 py-2 text-xs text-blue-900 ring-1 ring-blue-600/15 ring-inset"><b>Cadangan sistem:</b> {cad.kaedah} · {cad.peringkat} · {cad.jenis}. {cad.sebab}</p>}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-[12rem_minmax(0,1fr)]">
              <div>
                <Label htmlFor={`sp-${l.id}`}>Status peruntukan</Label>
                <Select id={`sp-${l.id}`} value={l.status || status} onChange={(e) => ubah({ status: e.target.value as "Dibida" | "Baharu" })}><option>Dibida</option><option>Baharu</option></Select>
                <p className="mt-1 text-[11px] leading-snug text-slate-500">{padan.length ? `${padan.length} PPK layak dibida sama fokus.` : "Tiada PPK layak dibida sama fokus."}</p>
              </div>
              <div>
                <Label htmlFor={`js-${l.id}`}>Justifikasi {(status === "Baharu" || !l.domainId) ? <span className="text-rose-700">*</span> : <span className="font-normal text-slate-500">(pilihan)</span>}{btnTulis("justifikasi")}</Label>
                <Textarea id={`js-${l.id}`} rows={2} value={l.justifikasi || ""} onChange={(e) => ubah({ justifikasi: e.target.value })} placeholder="Mengapa latihan ini diperlukan? Contoh: dapatan pencerapan, dasar baharu, keperluan sekolah." />
              </div>
            </div>
            <details className="rounded-lg ring-1 ring-slate-200 ring-inset" open={!!(l.sasaran || l.output || l.outcome || l.impak)}>
              <summary className="cursor-pointer px-3 py-2 text-sm font-medium text-slate-700">Sasaran dan pengukuran impak <span className="font-normal text-slate-500">(pilihan)</span></summary>
              <div className="grid grid-cols-1 gap-3 px-3 pb-3 sm:grid-cols-2">
                {([["sasaran", "Sasaran peserta", "Guru yang dikenal pasti memerlukan intervensi…"], ["output", "Output", "Contoh: rancangan pengajaran dan bahan PdP…"], ["outcome", "Outcome", "Contoh: peningkatan keupayaan guru…"], ["impak", "Impak", "Contoh: peningkatan penguasaan murid…"]] as const).map(([k, lb, ph]) => (
                  <div key={k}><Label htmlFor={`f-${String(k)}-${l.id}`}>{lb}{btnTulis(k)}</Label><Textarea id={`f-${String(k)}-${l.id}`} rows={2} value={l[k] || ""} onChange={(e) => ubah({ [k]: e.target.value })} placeholder={ph} /></div>
                ))}
              </div>
            </details>
          </>
        )}

        {langkah === 2 && (
          <>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div><Label htmlFor={`tm-${l.id}`}>Tarikh mula</Label><Input id={`tm-${l.id}`} type="date" min={tetingkap().mula} max={tetingkap().tamat} value={l.tarikh || ""} onChange={(e) => ubah({ tarikh: e.target.value, tarikhTamat: l.tarikhTamat && l.tarikhTamat < e.target.value ? e.target.value : l.tarikhTamat })} /></div>
              <div><Label htmlFor={`tt-${l.id}`}>Tarikh tamat</Label><Input id={`tt-${l.id}`} type="date" min={l.tarikh || tetingkap().mula} max={tetingkap().tamat} value={l.tarikhTamat || ""} onChange={(e) => ubah({ tarikhTamat: e.target.value })} /></div>
            </div>
            <p className="-mt-2 text-xs text-slate-500">Tempoh pelaksanaan: <b>{tetingkap().label}</b>. {l.tarikh ? `${bilHari(l)} hari.` : ""}</p>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div><Label htmlFor={`m370-${l.id}`}>Tempat</Label><Input id={`m370-${l.id}`} value={l.tempat || ""} onChange={(e) => ubah({ tempat: e.target.value })} placeholder="Contoh: Dewan PPD Dalat" /></div>
              <div><Label htmlFor={`m371-${l.id}`}>Fasilitator</Label><Input id={`m371-${l.id}`} value={l.fasilitator || ""} onChange={(e) => ubah({ fasilitator: e.target.value })} placeholder="Contoh: SISC+ Sains" /></div>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <Label htmlFor={`bp-${l.id}`}>Bilangan peserta</Label>
                <Input id={`bp-${l.id}`} type="number" min={1} max={2000} value={l.peserta ?? ""} onChange={(e) => ubah({ peserta: num(e.target.value) })} />
                {d && <p className="mt-1 text-[11px] text-slate-500">{kritikalDomain(ctx, d.id)} guru kritikal{ctx.admin ? " dalam skop anda. Senarai nama di Penjana POL." : " (analisis daerah terkini)."}</p>}
              </div>
              <div><Label htmlFor={`m379-${l.id}`}>Kapasiti sekumpulan</Label><Input id={`m379-${l.id}`} type="number" min={5} max={200} value={l.kapasiti ?? ""} onChange={(e) => ubah({ kapasiti: num(e.target.value) })} /></div>
              <div><Label htmlFor={`m380-${l.id}`}>Jam latihan <Info teks="Dikira ke arah sasaran 40 jam setahun (MyKOMPETENSI). Lalai: bilangan hari × 6 jam." label="jam latihan" /></Label><Input id={`m380-${l.id}`} type="number" min={1} max={200} value={l.jam ?? ""} placeholder={String(jamKursus({ ...l, jam: undefined }))} onChange={(e) => ubah({ jam: num(e.target.value) })} /></div>
            </div>
          </>
        )}

        {langkah === 3 && (
          <>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div><Label htmlFor={`m388-${l.id}`}>OS21 seorang (RM) <Info teks="Perjalanan dan sara hidup peserta (OS21)." label="OS21" /></Label><Input id={`m388-${l.id}`} type="number" min={0} value={l.os21 ?? ""} onChange={(e) => ubah({ os21: num(e.target.value) })} placeholder={lepas ? `Purata lepas: ${lepas.os21}` : ""} /></div>
              <div><Label htmlFor={`m389-${l.id}`}>Makan minum OS29 (seorang sehari)</Label><Input id={`m389-${l.id}`} type="number" min={0} value={l.os29Makan ?? ""} onChange={(e) => ubah({ os29Makan: num(e.target.value) })} /></div>
              <div><Label htmlFor={`m390-${l.id}`}>Pakej OS29 (seorang)</Label><Input id={`m390-${l.id}`} type="number" min={0} value={l.os29Pakej ?? ""} onChange={(e) => ubah({ os29Pakej: num(e.target.value) })} /></div>
              <div><Label htmlFor={`m391-${l.id}`}>Lain-lain OS29 (jumlah)</Label><Input id={`m391-${l.id}`} type="number" min={0} value={l.os29Lain ?? ""} onChange={(e) => ubah({ os29Lain: num(e.target.value) })} /></div>
              <div className="sm:col-span-2"><Label htmlFor={`m392-${l.id}`}>Jenis perkhidmatan lain-lain</Label><Input id={`m392-${l.id}`} value={l.perkhidmatanLain || ""} onChange={(e) => ubah({ perkhidmatanLain: e.target.value })} placeholder="Contoh: Penceramah" /></div>
            </div>
            <div className="rounded-lg bg-slate-50 p-3 text-sm ring-1 ring-slate-200 ring-inset">
              {l.peserta || 0} peserta × {kos.hari} hari: OS21 <b>{RM(kos.os21)}</b> + OS29 <b>{RM(kos.os29)}</b> = <b>{RM(kos.jumlah)}</b>
              {l.peserta ? <> ({RM(kos.jumlah / l.peserta)} seorang)</> : null}
              <div className="mt-1 text-xs text-slate-500">
                {lepas ? (
                  <>
                    Panduan PPD: purata kos dirancang {RM(lepas.jumlah)} seorang (OS21 {RM(lepas.os21)} + OS29 {RM(lepas.os29)}) daripada {lepas.latihan} latihan yang diluluskan
                    {lepas.sebenar != null ? <>; kos sebenar {RM(lepas.sebenar)} seorang hadir ({lepas.selesai} latihan selesai)</> : null}.
                  </>
                ) : "Panduan kos akan dipaparkan selepas ada latihan PPD yang diluluskan dalam sistem."}
              </div>
            </div>
          </>
        )}
      </fieldset>

      {langkah === 4 && (
        <div className="space-y-4">
          <dl className="grid grid-cols-1 gap-x-6 gap-y-2 rounded-lg bg-slate-50 p-4 text-sm ring-1 ring-slate-200 ring-inset sm:grid-cols-2">
            {[
              ["Tajuk", tajukLatihan(l)], ["Kod KPM", `${kodPenuh(kod) || "–"} · ${cariFokus(kod.fokus)?.label || ""}`],
              ["Keperluan", l.domainNama || "Latihan sendiri (luar analisis)"], ["Sektor", SEKTOR.find((s) => s.id === l.sektor)?.label || "–"],
              ["Kaedah · peringkat", [l.kaedah, l.peringkat, l.jenisPk].filter(Boolean).join(" · ") || "–"], ["Status peruntukan", l.status || status],
              ["Tarikh", l.tarikh ? `${l.tarikh}${l.tarikhTamat && l.tarikhTamat !== l.tarikh ? ` hingga ${l.tarikhTamat}` : ""}` : "–"], ["Tempat · fasilitator", [l.tempat, l.fasilitator].filter(Boolean).join(" · ") || "–"],
              ["Peserta", String(l.peserta || "–")], ["Anggaran kos", RM(kos.jumlah)],
            ].map(([k, v]) => <div key={k} className="min-w-0"><dt className="text-xs text-slate-500">{k}</dt><dd className="font-medium break-words text-slate-900">{v}</dd></div>)}
            {(l.kpmAuto?.sebab || l.kpmManual) && <div className="min-w-0 sm:col-span-2"><dt className="text-xs text-slate-500">Justifikasi kod KPM</dt><dd className="text-slate-800">{l.kpmManual ? "Dipilih secara manual oleh pegawai." : l.kpmAuto!.sebab}</dd></div>}
          </dl>
          {isu.length ? (
            <Callout variant="warning" tajuk={`${isu.length} perkara perlu dilengkapkan sebelum dihantar`} ikon={<CircleAlert className="size-4" />}>
              <ul className="list-disc pl-5">{isu.map((x) => <li key={x}>{x}</li>)}</ul>
            </Callout>
          ) : <Callout variant="success" tajuk="Lengkap dan sedia dihantar" ikon={<CheckCircle2 className="size-4" />}>Selepas dihantar, Admin Analisis PPK akan menyemak dan meluluskan, atau memulangkan dengan komen.</Callout>}
          {/* Semakan AI (wajib sebelum dihantar) */}
          <section className="rounded-lg ring-1 ring-violet-600/20 ring-inset">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-t-lg bg-violet-50 px-4 py-2.5">
              <h4 className="flex items-center gap-1.5 text-sm font-semibold text-violet-950"><ShieldCheck className="size-4" aria-hidden /> Semakan AI {terkini ? <span className="font-normal text-violet-800">· {new Date(l.semakanAi!.t).toLocaleString("ms-MY")}</span> : null}</h4>
              {boleh && <Button variant={terkini ? "secondary" : "primary"} className="py-1.5" onClick={jalankanSemak} disabled={!!aiSibuk}>
                {aiSibuk === "semak" ? <><Loader2 className="size-4 animate-spin" aria-hidden /> Menyemak…</> : <><Sparkles className="size-4" aria-hidden /> {l.semakanAi ? "Semak semula" : "Semak dengan AI"}</>}
              </Button>}
            </div>
            <div className="space-y-2 px-4 py-3 text-sm">
              {!l.semakanAi && <p className="text-slate-600">{boleh ? "Wajib sebelum dihantar. AI menyemak format tajuk JPN, kod KPM, kaedah dan peringkat, justifikasi, serta latihan lain dalam PPD yang sama atau hampir sama." : "Belum disemak."}</p>}
              {l.semakanAi && !terkini && <p className="text-amber-800">Latihan telah diubah selepas semakan terakhir. {boleh ? "Semak semula sebelum dihantar." : ""}</p>}
              {l.semakanAi && (
                <>
                  <p className="text-slate-800">{l.semakanAi.ringkasan}</p>
                  {!!l.semakanAi.diguna && <p className="flex items-center gap-1.5 text-xs text-emerald-800"><Check className="size-3.5" aria-hidden /> {l.semakanAi.diguna} cadangan AI telah digunakan selepas semakan ini.</p>}
                  {l.semakanAi.isu.length > 0 && (
                    <ul className="space-y-1.5">
                      {l.semakanAi.isu.map((x, i) => (
                        <li key={i} className={`rounded-md px-3 py-2 text-xs ring-1 ring-inset ${x.tahap === "perlu" ? "bg-rose-50 text-rose-950 ring-rose-600/15" : "bg-slate-50 text-slate-800 ring-slate-200"}`}>
                          <div><b>{x.tahap === "perlu" ? "Perlu dibetulkan" : "Saranan"}</b> · {x.mesej}</div>
                          {x.cadangan && <div className="mt-1 flex flex-wrap items-center gap-2"><span className="min-w-0 flex-1 italic">Cadangan: {x.cadangan}</span>{boleh && <Button variant="secondary" className="py-1 text-xs" onClick={() => gunaCadangan(x)}>Guna cadangan</Button>}</div>}
                        </li>
                      ))}
                    </ul>
                  )}
                  {l.semakanAi.pendua.length > 0 && (
                    <div className="rounded-md bg-amber-50 px-3 py-2 text-xs text-amber-950 ring-1 ring-amber-600/20 ring-inset">
                      <b>Kemungkinan pertindihan dengan latihan lain dalam PPD:</b>
                      <ul className="mt-1 list-disc space-y-0.5 pl-4">{l.semakanAi.pendua.map((p) => { const x = ctx.rekod.find((r) => r.id === p.id); return <li key={p.id}><b>{x ? tajukLatihan(x) : "Latihan lain"}</b>{x ? ` (${x.pemilikNama}${x.tarikh ? `, ${new Date(`${x.tarikh}T00:00:00`).toLocaleDateString("ms-MY", { day: "numeric", month: "short", year: "numeric" })}` : ""})` : ""}: {p.sebab}</li>; })}</ul>
                    </div>
                  )}
                  {!l.semakanAi.isu.length && !l.semakanAi.pendua.length && !l.semakanAi.tiadaAi && <p className="flex items-center gap-1.5 text-emerald-800"><CheckCircle2 className="size-4" aria-hidden /> Tiada isu ditemui.</p>}
                </>
              )}
              {boleh && terkini && (() => { const n = l.semakanAi!.isu.filter((x) => x.tahap === "perlu").length + l.semakanAi!.pendua.length; return n ? <p className="text-xs text-slate-600">Anda masih boleh menghantar, tetapi {n} perkara yang belum diselesaikan akan dipaparkan kepada Admin. Betulkan dahulu, kemudian tekan <b>Semak semula</b>.</p> : null; })()}
              {aiRalat && <p className="text-xs text-rose-700" role="alert">{aiRalat}{aiTiada ? " Anda masih boleh menghantar; Admin akan dimaklumkan bahawa semakan AI tidak dapat dijalankan." : ""}</p>}
            </div>
          </section>
          {(l.log || []).length > 1 && (
            <details className="text-xs text-slate-600"><summary className="cursor-pointer font-medium">Sejarah status ({l.log.length})</summary>
              <ol className="mt-2 space-y-1">{[...l.log].reverse().map((x, i) => <li key={i}>{new Date(x.t).toLocaleString("ms-MY")} · <b>{ALIRAN[x.aliran].label}</b> oleh {x.nama}{x.komen ? `: "${x.komen}"` : ""}</li>)}</ol>
            </details>
          )}
        </div>
      )}

      {langkah === 5 && <PanelLaporan l={l} kod={kod} boleh={bolehLaporan} ubah={(r) => ubah({ laporan: r })} />}
      {(langkah === 4 || langkah === 5) && <div className="mt-4"><TindakanDokumen l={l} kod={kod} lengkap={isu.length === 0} admin={ctx.admin} /></div>}
      {(langkah === 4 || langkah === 5) && ALIRAN_JPN.includes(l.aliran) && (ctx.admin || milik) && <div className="mt-4"><PanelPeserta l={l} ctx={ctx} ubah={ubah} /></div>}

      {/* Butang tindakan */}
      <div className="sticky bottom-0 -mx-5 mt-6 flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 bg-white px-5 pt-3">
        <div className="flex gap-2">
          {langkah > 1 && <Button variant="secondary" onClick={() => setLangkah(langkah - 1)}><ArrowLeft className="size-4" aria-hidden /> Kembali</Button>}
          {(milik || ctx.admin) && bolehPadam(l, ctx.admin) && (sahPadam
            ? <Button variant="danger" onClick={() => { padam(l.id); tutup(); }}>Sah padam?</Button>
            : <Button variant="ghost" onClick={() => setSahPadam(true)}><Trash2 className="size-4" aria-hidden /> Padam</Button>)}
        </div>
        <div className="flex flex-wrap gap-2">
          {(milik || ctx.admin) && langkah === langkahAkhir && <Button variant="ghost" onClick={buatSalinan} title="Cipta draf baharu dengan isian yang sama (tanpa tarikh)"><Copy className="size-4" aria-hidden /> Salin</Button>}
          {langkah < langkahAkhir && <Button onClick={() => setLangkah(langkah + 1)}>Seterusnya <ArrowRight className="size-4" aria-hidden /></Button>}
          {langkah === 4 && milik && boleh && bolehPeralihan(l.aliran, "dihantar", false) && <Button onClick={() => tukar("dihantar")} disabled={!bolehHantar} title={!terkini && !aiTiada ? "Jalankan Semakan AI dahulu" : undefined}><Send className="size-4" aria-hidden /> {terkini || !aiTiada ? "Hantar kepada Admin" : "Hantar tanpa semakan AI"}</Button>}
          {langkah === 4 && ctx.admin && l.aliran !== "diluluskan" && ALIRAN_TERBUKA.includes(l.aliran) && <Button variant={milik ? "secondary" : "primary"} onClick={() => tukar("diluluskan")} disabled={isu.length > 0}><Check className="size-4" aria-hidden /> Luluskan</Button>}
          {milik && l.aliran === "dihantar" && <Button variant="secondary" onClick={() => tukar("draf")}><Undo2 className="size-4" aria-hidden /> Tarik balik untuk ubah</Button>}
          {milik && l.aliran === "diluluskan" && <><Button variant="secondary" onClick={() => tukar("draf")}><Undo2 className="size-4" aria-hidden /> Minta pindaan</Button><Button onClick={() => { tukar("dilaksana"); }}>Tandakan dilaksana</Button></>}
          {(milik || ctx.admin) && l.aliran === "dilaksana" && <Button onClick={() => tukar("selesai")} disabled={semakLaporan(l).length > 0} title={semakLaporan(l).length ? "Lengkapkan laporan dahulu" : undefined}>Tandakan selesai</Button>}
          {langkah === 4 && boleh && <Button variant="secondary" onClick={() => { simpan({ ...l, dikemas: Date.now() }); tutup(); }}>Simpan & tutup</Button>}
        </div>
      </div>
    </Modal>
  );
}
const ALIRAN_TERBUKA: Aliran[] = ["draf", "dihantar", "dipulangkan"];
