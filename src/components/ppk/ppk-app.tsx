"use client";

// Analisis PPK (Keperluan Latihan Guru / TNA) untuk pegawai PPD.
// Seni bina hibrid: AI hanya untuk garis panduan JPN dan ulasan tanpa nama; semua data guru/sekolah diproses di pelayar.
import { BookOpen, Bot, CircleHelp, ClipboardList, Eye, EyeOff, GraduationCap, LayoutDashboard, Lock, Route, ScrollText, ShieldCheck, TrendingUp, UploadCloud, UsersRound, BookOpenCheck, X } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Button, Callout, Input } from "@/components/tremor/ui";
import { mulaLawatan, type Langkah as LangkahLawatan } from "@/lib/portal/lawatan";
import { semakKualiti } from "@/lib/ppk/kualiti";
import { LaciPembekal, LaciProfil, type Sasaran } from "./laci";
import { muatStorPortal, type PPDAuthApi, type PPDDataApi, type Pengguna } from "@/lib/portal/stor";
import { analisis, hadkanSektor, skopkanData } from "@/lib/ppk/enjin";
import { domainSektor, PERATURAN_LALAI, SEKTOR, type DataSet, type Peraturan, type SektorId, type SetId, type SumberSet } from "@/lib/ppk/jenis";
import { skas541DariPortal, skas542DariPortal, spmDariPortal, type RekodSkas } from "@/lib/ppk/portal";

// Stor SK@S portal (ppd-data.js), seperti dalam aplikasi Laporan
type DataPortal = PPDDataApi & { skas: { all(): Record<string, RekodSkas[]>; sekolahAll(): Record<string, RekodSkas[]> } };
import { janaSimulasi } from "@/lib/ppk/simulasi";
import { baca, bukaPeti, infoPeti, K, kunciBaharu, padamPeti, simpanPeti, tulis, type Kehadiran, type KunciPeti, type Kitaran, type RancanganPol, type SkopPegawai, type Snapshot, type VersiPeraturan } from "@/lib/ppk/stor";
import { TabPeraturan } from "./tab-peraturan";
import { TabData } from "./tab-data";
import { TabPapan } from "./tab-papan";
import { TabPol } from "./tab-pol";
import { TabImpak } from "./tab-impak";
import { EjenPpk } from "./ejen-ppk";
import { Glosari } from "./fahami";
import type { KonteksEjen } from "@/lib/ppk/ejen";

type TabId = "peraturan" | "data" | "strategik" | "pembelajaran" | "pembangunan" | "pol" | "impak";

// Lawatan berpandu kali pertama (sekali bagi setiap pengguna; butang ? membukanya semula)
const LAWATAN: LangkahLawatan[] = [
  { tajuk: "Selamat datang ke Analisis PPK", teks: "Aplikasi ini mengenal pasti keperluan latihan guru (TNA) daripada data PPD mengikut peraturan JPN. Semua data guru diproses dalam pelayar anda sahaja." },
  { sel: '[data-tab="peraturan"]', alt: '[data-tab-m="peraturan"]', tajuk: "Tetapan JPN", teks: "Domain latihan, pemberat dan ambang daripada garis panduan JPN. Superadmin menyemak dan mengesahkannya, dan menetapkan sektor pegawai; versi disimpan untuk audit." },
  { sel: '[data-tab="data"]', alt: '[data-tab-m="data"]', tajuk: "Muat Naik Data", teks: "Muat naik fail data PPD (CSV atau Excel). Data simulasi dipaparkan sehingga anda memuat naik fail sebenar. Simpan dengan PIN supaya tidak perlu muat naik semula." },
  { sel: '[data-nav-analisis]', alt: '[data-tab-m="strategik"]', tajuk: "Papan pemuka", teks: "Strategik Daerah dan sektor anda: sekolah berkeperluan tinggi, domain utama dan guru sasaran. Klik nama guru atau sekolah untuk profil lengkap." },
  { sel: '[data-tab="pol"]', alt: '[data-tab-m="pol"]', tajuk: "Penjana POL", teks: "Senarai peserta ikut kursus, tarikh dan kos, sedia dieksport untuk surat panggilan." },
  { sel: '[data-ejen]', tajuk: "Tanya Ejen PPK", teks: "Tanya soalan seperti “Sekolah mana paling perlu latihan?” atau “Ambang apa jika kami hanya mampu melatih 150 guru?”. Ejen hanya melihat agregat, bukan data individu." },
  { sel: '[data-pembentangan]', tajuk: "Mod pembentangan", teks: "Sembunyikan nama dan ID guru apabila memaparkan skrin dalam mesyuarat." },
  { sel: '[data-bantuan]', tajuk: "Faham setiap angka", teks: "Tekan ⓘ di sebelah mana-mana angka atau lajur untuk penerangan ringkas. Glosari istilah dan panduan ini ada dalam menu bantuan. Setiap paparan juga ada ringkasan “Apa maksudnya”." },
];

type Keadaan = { status: "memuat" } | { status: "ralat"; mesej: string } | { status: "sedia"; auth: PPDAuthApi; data: PPDDataApi; pengguna: Pengguna };
export interface Peti { ada: { t: number } | null; kunci: KunciPeti | null; simpanDengan(pin: string): Promise<void>; buka(pin: string): Promise<void>; padam(): Promise<void>; disimpan: number | null }

export function PpkApp() {
  const [k, setK] = useState<Keadaan>({ status: "memuat" });
  const [tab, setTab] = useState<TabId>("peraturan");
  const [versiStor, setVersiStor] = useState(0); // dinaikkan apabila tetapan kongsi berubah
  const [data, setData] = useState<DataSet>({});
  const [kehadiran, setKehadiran] = useState<Kehadiran>({});
  const [snapshot, setSnapshot] = useState<Snapshot[]>([]);
  const [privasi, setPrivasi] = useState(false);
  const [samar, setSamar] = useState(false); // mod pembentangan
  const [ejen, setEjen] = useState(false);
  const [tutupPeti, setTutupPeti] = useState(false);
  const [glosari, setGlosari] = useState(false);
  const [menuBantuan, setMenuBantuan] = useState(false);
  const [laci, setLaci] = useState<Sasaran>(null);
  const [soalanEjen, setSoalanEjen] = useState<{ teks: string; n: number } | null>(null);
  // Buka Ejen dengan soalan sedia ada (butang "Tanya Ejen tentang ini")
  const tanyaEjen = useCallback((teks: string) => { setEjen(true); setSoalanEjen({ teks, n: Date.now() }); }, []);
  const [peti, setPeti] = useState<{ ada: { t: number } | null; kunci: KunciPeti | null; disimpan: number | null }>({ ada: null, kunci: null, disimpan: null });
  const [pinBuka, setPinBuka] = useState("");
  // Sumber SK@S 5.4.1, 5.4.2 dan SPM: fail dimuat naik (lalai, sebelum sistem digunakan secara langsung) atau portal
  const [sumber, setSumberState] = useState<Partial<Record<SetId, SumberSet>>>(() => {
    try { return JSON.parse(localStorage.getItem("ppk_sumber") || "{}"); } catch { return {}; }
  });
  const setSumber = (id: SetId, v: SumberSet) => setSumberState((s) => { const n = { ...s, [id]: v }; try { localStorage.setItem("ppk_sumber", JSON.stringify(n)); } catch {} return n; });
  const [ralatPin, setRalatPin] = useState("");

  useEffect(() => {
    let batal = false;
    muatStorPortal()
      .then(async ({ auth, data: d }) => {
        if (batal) return;
        const sesi = auth.session();
        const pengguna = sesi && auth.findById(sesi.uid);
        if (!sesi || !pengguna) return location.replace("/welcome.html");
        if (!auth.aksesApp(pengguna, "ppk")) return location.replace("/ppd-dalat.html");
        // Data simulasi dimuat dahulu; data tersimpan (bersulit) dibuka dengan PIN
        setData(janaSimulasi(d.sekolahList().map((s) => ({ kod: s.kod, nama: s.nama }))));
        const ada = await infoPeti(pengguna.id);
        setPeti((p) => ({ ...p, ada }));
        if (baca<Peraturan | null>(K.peraturan, null)?.disahkan) setTab("strategik");
        setK({ status: "sedia", auth, data: d, pengguna });
      })
      .catch((e: Error) => !batal && setK({ status: "ralat", mesej: e.message }));
    const segar = (e: StorageEvent) => { if (e.key?.startsWith("ppd_ppk_")) setVersiStor((v) => v + 1); };
    addEventListener("storage", segar);
    return () => { batal = true; removeEventListener("storage", segar); };
  }, []);

  const sedia = k.status === "sedia";
  const uid = sedia ? k.pengguna.id : "";
  const superadmin = sedia && k.pengguna.roles.includes("superadmin");
  const adminPpk = superadmin || (sedia && k.pengguna.roles.includes("admin_ppk"));
  // Tetapan JPN (peraturan, versi, sektor pegawai) hanya untuk Superadmin
  const lawatan = useMemo(() => (superadmin ? LAWATAN : LAWATAN.filter((l) => l.sel !== '[data-tab="peraturan"]')), [superadmin]);

  /* ── Tetapan kongsi (disegerak) ── */
  const kongsi = useMemo(() => {
    void versiStor;
    // Dibaca hanya selepas stor portal dimuat di pelayar (elak ketidakpadanan hidrasi dengan HTML pelayan)
    if (k.status !== "sedia") return { disahkan: null, versi: [] as VersiPeraturan[], skop: {} as Record<string, SkopPegawai>, pol: {} as RancanganPol, kitaran: [] as Kitaran[] };
    const p = baca<Peraturan | null>(K.peraturan, null);
    return {
      disahkan: p?.disahkan ? p : null,
      versi: baca<VersiPeraturan[]>(K.versi, []).sort((a, b) => b.versi - a.versi),
      skop: baca<Record<string, SkopPegawai>>(K.skop, {}),
      pol: baca<RancanganPol>(K.pol, {}),
      kitaran: baca<Kitaran[]>(K.kitaran, []).sort((a, b) => a.t - b.t),
    };
  }, [versiStor, k.status]);
  const ubahKongsi = useCallback((kunci: string, nilai: unknown) => { tulis(kunci, nilai); setVersiStor((v) => v + 1); }, []);

  // Pegawai yang ditugaskan skop (SISC+) melihat sekolah/panitianya sahaja; Admin dan pegawai tanpa skop melihat daerah
  const skopSaya = !adminPpk && uid ? kongsi.skop[uid] || null : null;
  const terhad = !!skopSaya && (skopSaya.sekolah.length > 0 || skopSaya.panitia.length > 0);
  const namaSekolah = useMemo(() => new Map(sedia ? k.data.sekolahList().map((s) => [s.kod.toUpperCase(), s.nama] as [string, string]) : []), [sedia, k]);
  // Data berkesan: set bersumberkan portal dibina daripada stor SK@S dan Analitik SPM di pelayar ini
  const pautanPortal = useMemo(() => {
    if (k.status !== "sedia") return null;
    const d = k.data as DataPortal;
    const a = skas541DariPortal(d.skas.all(), k.auth.users(), data.pdpc?.baris || []);
    return { skas541: a.baris, skas542: skas542DariPortal(d.skas.sekolahAll()), spm: spmDariPortal(d.spm.kelas(), d.spm.marks()), dipadan: a.dipadan, tanpaPadanan: a.tanpaPadanan };
  }, [k, data.pdpc]);
  const dataBerkesan = useMemo(() => {
    if (!pautanPortal) return data;
    const d: DataSet = { ...data };
    for (const id of ["skas541", "skas542", "spm"] as const) if (sumber[id] === "portal") d[id] = { baris: pautanPortal[id], sumber: "portal" };
    return d;
  }, [data, sumber, pautanPortal]);
  const dataSkop = useMemo(() => skopkanData(dataBerkesan, terhad ? skopSaya : null), [dataBerkesan, terhad, skopSaya]);
  const hasilPenuh = useMemo(() => (kongsi.disahkan ? analisis(dataSkop, kongsi.disahkan, namaSekolah) : null), [dataSkop, kongsi.disahkan, namaSekolah]);

  // Sektor: Superadmin dan Admin Analisis PPK melihat analisis menyeluruh; pegawai lain hanya sektor yang ditetapkan Admin
  const sektorSaya: SektorId[] = useMemo(() => (adminPpk ? SEKTOR.map((s) => s.id) : (uid && kongsi.skop[uid]?.sektor) || []), [adminPpk, uid, kongsi.skop]);
  const tanpaSektor = sedia && !adminPpk && sektorSaya.length === 0;
  const { hasil, peraturanPaparan } = useMemo(() => {
    if (!hasilPenuh || !kongsi.disahkan || tanpaSektor) return { hasil: null, peraturanPaparan: null };
    if (adminPpk) return { hasil: hasilPenuh, peraturanPaparan: kongsi.disahkan };
    const ids = domainSektor(kongsi.disahkan, sektorSaya);
    const strategik = sektorSaya.includes("strategik");
    return {
      hasil: hadkanSektor(hasilPenuh, ids, strategik || sektorSaya.includes("pembelajaran"), strategik || sektorSaya.includes("pembangunan")),
      peraturanPaparan: { ...kongsi.disahkan, domain: kongsi.disahkan.domain.filter((d) => ids.has(d.id)) },
    };
  }, [hasilPenuh, kongsi.disahkan, tanpaSektor, adminPpk, sektorSaya]);

  // Konteks Ejen PPK: data dan hasil yang SUDAH dihadkan ikut skop dan sektor pegawai
  const konteksEjen: KonteksEjen | null = useMemo(() => {
    if (!hasil || !peraturanPaparan || !kongsi.disahkan) return null;
    const strategik = adminPpk || sektorSaya.includes("strategik");
    return {
      hasil, peraturan: peraturanPaparan, peraturanPenuh: kongsi.disahkan, data: dataSkop, namaSekolah,
      idDomain: new Set(peraturanPaparan.domain.map((d) => d.id)),
      isyaratDibenar: { pembelajaran: strategik || sektorSaya.includes("pembelajaran"), pembangunan: strategik || sektorSaya.includes("pembangunan") },
      versi: (kongsi.disahkan as Peraturan & { versi?: number }).versi ?? null,
      sektor: SEKTOR.filter((s) => sektorSaya.includes(s.id)).map((s) => s.label),
    };
  }, [hasil, peraturanPaparan, kongsi.disahkan, dataSkop, namaSekolah, adminPpk, sektorSaya]);

  const sahkan = useCallback((p: Peraturan) => {
    if (k.status !== "sedia") return;
    const versi = Math.max(0, ...kongsi.versi.map((v) => v.versi)) + 1;
    const disahkan = { oleh: k.pengguna.id, nama: k.pengguna.nama, t: Date.now() };
    const v: Peraturan & { versi: number } = { ...p, disahkan, versi };
    ubahKongsi(K.peraturan, v);
    ubahKongsi(K.versi, [...baca<VersiPeraturan[]>(K.versi, []), { id: `v${versi}`, versi, peraturan: v, oleh: k.pengguna.id, nama: k.pengguna.nama, t: disahkan.t }]);
  }, [k, kongsi.versi, ubahKongsi]);
  const simulasi = useCallback(() => { if (k.status === "sedia") setData(janaSimulasi(k.data.sekolahList().map((s) => ({ kod: s.kod, nama: s.nama })))); }, [k]);
  const versiSemasa = (kongsi.disahkan as (Peraturan & { versi?: number }) | null)?.versi ?? null;

  useEffect(() => {
    if (!sedia) return;
    const t = setTimeout(() => mulaLawatan("ppk-utama", lawatan), 900);
    return () => clearTimeout(t);
  }, [sedia, lawatan]);

  // Status setiap langkah untuk navigasi
  const isuKualiti = useMemo(() => (sedia ? semakKualiti(dataBerkesan).length : 0), [sedia, dataBerkesan]);
  type ItemNav = { id: TabId; label: string; ikon: typeof ScrollText; status: string; amaran?: boolean; kumpulan: "Persediaan" | "Analisis" | "Tindakan" };
  const nav: ItemNav[] = useMemo(() => {
    const set = Object.values(dataBerkesan).filter(Boolean);
    const simulasiAda = set.some((x) => x!.sumber === "simulasi");
    const tempat = hasil && peraturanPaparan ? peraturanPaparan.domain.reduce((a, d) => a + hasil.guru.filter((g) => g.domain[d.id]?.kritikal).length, 0) : 0;
    const kritikal = hasil ? hasil.guru.filter((g) => g.kritikal.length).length : 0;
    const muat = !sedia;
    const senarai: ItemNav[] = [
      { id: "peraturan", kumpulan: "Persediaan", label: "Tetapan JPN", ikon: ScrollText, status: muat ? "…" : kongsi.disahkan ? `Disahkan v${versiSemasa ?? "–"}` : "Perlu disahkan", amaran: !muat && !kongsi.disahkan },
      { id: "data", kumpulan: "Persediaan", label: "Muat Naik Data", ikon: UploadCloud, status: muat ? "…" : isuKualiti ? `${set.length} set · ${isuKualiti} isu` : `${set.length} set${simulasiAda ? " · simulasi" : ""}`, amaran: isuKualiti > 0 },
      { id: "strategik", kumpulan: "Analisis", label: "Papan Pemuka Strategik", ikon: LayoutDashboard, status: hasil ? `${kritikal} guru kritikal` : "–" },
      { id: "pembelajaran", kumpulan: "Analisis", label: "Sektor Pembelajaran", ikon: BookOpenCheck, status: "SISC+ · Pedagogi, PBD, DLP" },
      { id: "pembangunan", kumpulan: "Analisis", label: "Sektor Pembangunan Murid", ikon: UsersRound, status: "Disiplin, kokurikulum, nilai" },
      { id: "pol", kumpulan: "Tindakan", label: "Penjana POL", ikon: ClipboardList, status: hasil ? `${tempat} tempat kursus` : "–" },
      { id: "impak", kumpulan: "Tindakan", label: "Impak & Trend", ikon: TrendingUp, status: `${kongsi.kitaran.length} kitaran` },
    ];
    // Halaman sektor hanya bagi sektor pegawai (Superadmin/Admin: semua)
    return senarai.filter((x) => (x.id !== "peraturan" || superadmin) && (!["strategik", "pembelajaran", "pembangunan"].includes(x.id) || sektorSaya.includes(x.id as SektorId)));
  }, [sedia, dataBerkesan, isuKualiti, hasil, peraturanPaparan, kongsi.disahkan, kongsi.kitaran.length, versiSemasa, superadmin, sektorSaya]);
  // Jika halaman semasa bukan sektor pegawai, beralih ke halaman analisis pertama yang dibenarkan
  useEffect(() => {
    if (!sedia || nav.some((x) => x.id === tab)) return;
    const t = setTimeout(() => setTab(nav.find((x) => x.kumpulan === "Analisis")?.id ?? "data"), 0);
    return () => clearTimeout(t);
  }, [sedia, nav, tab]);
  const JUDUL: Record<TabId, { tajuk: string; ket: string }> = {
    peraturan: { tajuk: "Tetapan JPN", ket: "Domain latihan, pemberat dan ambang yang disahkan daripada garis panduan JPN." },
    data: { tajuk: "Muat Naik Data", ket: "Set data PPD, semakan kualiti, diagnosis silang dan nota justifikasi." },
    strategik: { tajuk: "Papan Pemuka Strategik", ket: "Gambaran keperluan latihan seluruh daerah." },
    pembelajaran: { tajuk: "Sektor Pembelajaran / SISC+", ket: "Guru sasaran bimbingan, jurang pentaksiran dan tema ulasan pencerap." },
    pembangunan: { tajuk: "Sektor Pembangunan Murid", ket: "Keperluan latihan guru penasihat kokurikulum, disiplin dan program nilai." },
    pol: { tajuk: "Penjana POL", ket: "Pelan Operasi Latihan: kursus, peserta, kumpulan dan kos." },
    impak: { tajuk: "Impak & Trend", ket: "Kitaran TNA, trend daerah dan kesan latihan." },
  };
  const kitaranLepas = kongsi.kitaran.length ? kongsi.kitaran[kongsi.kitaran.length - 1] : null;
  const peranan = sedia ? (adminPpk ? (k.pengguna.roles.includes("superadmin") ? "Superadmin · semua sektor" : "Admin Analisis PPK · semua sektor") : sektorSaya.length ? SEKTOR.filter((s) => sektorSaya.includes(s.id)).map((s) => s.label).join(" · ") : "Pegawai PPD") : "";
  const ketSkop = terhad ? ` · skop: ${skopSaya!.sekolah.length ? `${skopSaya!.sekolah.length} sekolah` : "semua sekolah"}${skopSaya!.panitia.length ? `, ${skopSaya!.panitia.join(", ")}` : ""}` : "";

  /* ── Peti tempatan bersulit: simpan automatik selepas dibuka atau dicipta ── */
  const isiRef = useRef({ data, kehadiran, snapshot });
  useEffect(() => {
    isiRef.current = { data, kehadiran, snapshot };
    if (!peti.kunci || !uid) return;
    const t = setTimeout(async () => {
      await simpanPeti(uid, peti.kunci!, isiRef.current);
      setPeti((p) => ({ ...p, ada: { t: Date.now() }, disimpan: Date.now() }));
    }, 800);
    return () => clearTimeout(t);
  }, [data, kehadiran, snapshot, peti.kunci, uid]);
  const petiApi: Peti = {
    ada: peti.ada, kunci: peti.kunci, disimpan: peti.disimpan,
    async simpanDengan(pin) {
      const kunci = await kunciBaharu(pin);
      await simpanPeti(uid, kunci, isiRef.current);
      setPeti({ ada: { t: Date.now() }, kunci, disimpan: Date.now() });
    },
    async buka(pin) {
      const r = await bukaPeti(uid, pin);
      setData(r.isi.data); setKehadiran(r.isi.kehadiran); setSnapshot(r.isi.snapshot);
      setPeti((p) => ({ ...p, kunci: r.k }));
    },
    async padam() {
      await padamPeti(uid);
      setPeti({ ada: null, kunci: null, disimpan: null });
    },
  };

  const kumpulanNav = (["Persediaan", "Analisis", "Tindakan"] as const).map((k) => ({ k, item: nav.filter((x) => x.kumpulan === k) })).filter((g) => g.item.length);
  const halamanAnalisis = tab === "strategik" || tab === "pembelajaran" || tab === "pembangunan";

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-slate-900" style={{ fontFamily: "var(--ppd-font, system-ui, sans-serif)", ["--aksen" as string]: "#1E40AF", ["--aksen-gelap" as string]: "#1E3A8A", ["--kad-radius" as string]: "0.75rem", ["--kad-sempadan" as string]: "#e2e8f0" }}>
      <link rel="stylesheet" href="/assets/ppd-theme.css" precedence="default" />
      <div className="ppd-strip">
        <div className="ppd-strip-l">
          <a href="/ppd-dalat.html"><svg viewBox="0 0 24 24" aria-hidden><polyline points="15 18 9 12 15 6" /></svg>Portal PPD Dalat</a>
          <span className="ppd-strip-sep">|</span>
          <span className="ppd-strip-app">Analisis PPK</span>
        </div>
        <div className="ppd-strip-r"><span className="ppd-flag" /><span>Portal rasmi KPM</span></div>
      </div>

      <LaciPembekal buka={setLaci}>
      <div className="flex">
        {/* ── Sidebar kiri ── */}
        <aside className="sticky top-0 hidden h-screen w-72 shrink-0 flex-col border-r border-slate-200 bg-white lg:flex" aria-label="Navigasi Analisis PPK">
          <div className="flex items-center gap-3 px-5 pt-5 pb-4">
            <span className="grid size-9 place-items-center rounded-lg bg-[#1E40AF] text-white"><GraduationCap className="size-5" aria-hidden /></span>
            <div className="min-w-0"><div className="text-sm font-semibold text-slate-900">Analisis PPK</div><div className="truncate text-xs text-slate-500">Keperluan Latihan Guru</div></div>
          </div>
          <nav className="flex-1 space-y-5 overflow-y-auto px-3 pb-4" role="tablist" aria-label="Modul">
            {kumpulanNav.map((g) => (
              <div key={g.k} {...(g.k === "Analisis" ? { "data-nav-analisis": "" } : {})}>
                <div className="px-2 pb-1.5 text-[11px] font-semibold tracking-wider text-slate-400 uppercase">{g.k}</div>
                <ul className="space-y-0.5">
                  {g.item.map((x) => {
                    const on = tab === x.id;
                    const Ikon = x.ikon;
                    return (
                      <li key={x.id}>
                        <button type="button" role="tab" aria-selected={on} data-tab={x.id} onClick={() => setTab(x.id)}
                          className={`group flex w-full items-center gap-3 rounded-lg px-2.5 py-2 text-left transition-colors focus-visible:outline-2 focus-visible:outline-[#1E40AF] ${on ? "bg-[#1E40AF]/[0.08]" : "hover:bg-slate-50"}`}>
                          <Ikon className={`size-[18px] shrink-0 ${on ? "text-[#1E40AF]" : "text-slate-400 group-hover:text-slate-600"}`} aria-hidden />
                          <span className="min-w-0">
                            <span className={`block truncate text-sm ${on ? "font-semibold text-[#1E40AF]" : "font-medium text-slate-700"}`}>{x.label}</span>
                            <span className={`block truncate text-[11px] ${x.amaran ? "text-amber-700" : "text-slate-400"}`}>{x.status}</span>
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
          </nav>
          <div className="border-t border-slate-200 p-4">
            <div className="text-xs font-medium text-slate-900">{sedia ? k.pengguna.nama : ""}</div>
            <div className="truncate text-[11px] text-slate-500">{peranan}{ketSkop}</div>
          </div>
        </aside>

        {/* ── Kandungan ── */}
        <div className="min-w-0 flex-1">
          <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/90 backdrop-blur">
            <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3.5 sm:px-6 lg:px-8">
              <div className="flex min-w-0 items-center gap-3">
                <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-[#1E40AF] text-white lg:hidden"><GraduationCap className="size-5" aria-hidden /></span>
                <div className="min-w-0">
                  <h1 className="truncate text-lg leading-tight font-semibold text-slate-900">{JUDUL[tab].tajuk}</h1>
                  <p className="hidden truncate text-sm text-slate-500 sm:block">{JUDUL[tab].ket}</p>
                </div>
              </div>
              {sedia && (
                <div className="flex shrink-0 items-center gap-1.5">
                  <button type="button" data-ejen onClick={() => setEjen((v) => !v)} aria-expanded={ejen} className="inline-flex min-h-9 min-w-9 items-center justify-center gap-1.5 rounded-lg bg-[#1E40AF] px-2.5 text-sm font-semibold text-white hover:bg-[#1E3A8A] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E40AF] sm:px-3.5">
                    <Bot className="size-4" aria-hidden /> <span className="sr-only sm:not-sr-only">Tanya Ejen PPK</span>
                  </button>
                  <button type="button" data-pembentangan onClick={() => setSamar((v) => !v)} aria-pressed={samar} title={samar ? "Mod pembentangan aktif: nama dan ID guru disembunyikan" : "Mod pembentangan: sembunyikan nama dan ID guru"}
                    className={`grid size-9 place-items-center rounded-lg border ${samar ? "border-amber-300 bg-amber-50 text-amber-800" : "border-slate-200 text-slate-600 hover:bg-slate-50"}`}>
                    {samar ? <EyeOff className="size-4" aria-hidden /> : <Eye className="size-4" aria-hidden />}<span className="sr-only">Mod pembentangan</span>
                  </button>
                  <div className="relative">
                    <button type="button" data-bantuan onClick={() => setMenuBantuan((v) => !v)} aria-expanded={menuBantuan} aria-haspopup="menu" title="Bantuan" className="grid size-9 place-items-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50">
                      <CircleHelp className="size-4" aria-hidden /><span className="sr-only">Bantuan</span>
                    </button>
                    {menuBantuan && (
                      <div role="menu" className="absolute right-0 z-50 mt-2 w-64 rounded-xl border border-slate-200 bg-white p-1.5 text-sm shadow-lg" onMouseLeave={() => setMenuBantuan(false)}>
                        <button type="button" role="menuitem" onClick={() => { setMenuBantuan(false); mulaLawatan("ppk-utama", lawatan, true); }} className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left hover:bg-slate-50"><Route className="size-4 text-[#1E40AF]" aria-hidden /> Panduan langkah demi langkah</button>
                        <button type="button" role="menuitem" onClick={() => { setMenuBantuan(false); setGlosari(true); }} className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left hover:bg-slate-50"><BookOpen className="size-4 text-[#1E40AF]" aria-hidden /> Glosari istilah</button>
                        <button type="button" role="menuitem" onClick={() => { setMenuBantuan(false); setPrivasi(true); }} className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left hover:bg-slate-50"><ShieldCheck className="size-4 text-emerald-700" aria-hidden /> Bagaimana data dilindungi</button>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
            {/* Navigasi mudah alih */}
            <nav className="flex gap-1.5 overflow-x-auto px-4 pb-3 [scrollbar-width:none] lg:hidden" aria-label="Modul">
              {nav.map((x) => {
                const Ikon = x.ikon;
                return (
                  <button key={x.id} type="button" data-tab-m={x.id} onClick={() => setTab(x.id)} aria-current={tab === x.id}
                    className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm ${tab === x.id ? "border-[#1E40AF] bg-[#1E40AF] font-semibold text-white" : "border-slate-200 bg-white text-slate-700"}`}>
                    <Ikon className="size-4" aria-hidden />{x.label}
                  </button>
                );
              })}
            </nav>
            {samar && <div className="bg-amber-50 py-1 text-center text-xs font-medium text-amber-800">Mod pembentangan aktif · nama dan ID guru disembunyikan</div>}
          </header>

          <main className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
            {k.status === "memuat" && <div className="h-64 animate-pulse rounded-xl bg-slate-200/60" />}
            {k.status === "ralat" && <Callout variant="error" tajuk="Data portal tidak dapat dimuatkan">{k.mesej}</Callout>}
            {sedia && privasi && (
              <Callout variant="success" tajuk="Seni bina hibrid: privasi data dan ketepatan pengiraan">
                <ul className="mt-1 list-disc space-y-1 pl-5">
                  <li><b>Lapisan AI</b> hanya menerima (1) teks garis panduan JPN, dan (2) ulasan pencerap dengan ID rujukan rawak (R001…) selepas nama dan No. KP dibuang. Tiada ID guru, skor atau kod sekolah dihantar.</li>
                  <li><b>Enjin tempatan</b>: fail data dibaca dan dikira di pelayar ini. Jika anda memilih untuk menyimpannya, data disulitkan dengan PIN anda (AES-256) dalam pelayar ini sahaja, tidak di pelayan. No. KP mentah disamarkan (SHA-256).</li>
                  <li><b>Dikongsi ke pelayan</b>: hanya peraturan JPN, sejarah versi, skop pegawai, perancangan kursus dan agregat daerah setiap kitaran (tiada data individu).</li>
                  <li><b>Ketepatan</b>: skor dikira dengan formula tetap daripada peraturan yang disahkan pegawai; setiap nota justifikasi memetik klausa, ambang dan versi peraturan.</li>
                </ul>
              </Callout>
            )}
            {sedia && peti.ada && !peti.kunci && !tutupPeti && (
              <form className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-xl border border-[#1E40AF]/20 bg-[#1E40AF]/[0.05] px-4 py-3 text-sm text-slate-800"
                onSubmit={async (e) => { e.preventDefault(); setRalatPin(""); try { await petiApi.buka(pinBuka); setPinBuka(""); } catch (err) { setRalatPin((err as Error).message); } }}>
                <Lock className="size-4 shrink-0 text-[#1E40AF]" aria-hidden />
                <span className="min-w-0 basis-[calc(100%-2rem)] sm:flex-1 sm:basis-auto">Data tersimpan anda ({new Date(peti.ada.t).toLocaleDateString("ms-MY")}) dikunci. Masukkan PIN untuk membukanya.</span>
                <span className="flex shrink-0 items-center gap-2">
                  <Input type="password" inputMode="numeric" autoComplete="off" aria-label="PIN" placeholder="PIN" value={pinBuka} onChange={(e) => setPinBuka(e.target.value)} className="h-9 w-32" />
                  <Button type="submit" disabled={pinBuka.length < 4} className="h-9">Buka</Button>
                </span>
                {ralatPin && <span className="font-medium text-rose-700" role="alert">{ralatPin}</span>}
                <button type="button" onClick={() => setTutupPeti(true)} className="grid size-8 place-items-center rounded-lg text-slate-500 hover:bg-white" title="Teruskan dengan data simulasi"><X className="size-4" aria-hidden /><span className="sr-only">Tutup</span></button>
              </form>
            )}
            {sedia && superadmin && tab === "peraturan" && (
              <TabPeraturan disahkan={kongsi.disahkan} lalai={PERATURAN_LALAI} bolehSahkan={superadmin} sahkan={sahkan} versi={kongsi.versi}
                domainSektor={!adminPpk && peraturanPaparan ? new Set(peraturanPaparan.domain.map((d) => d.id)) : tanpaSektor ? new Set<string>() : null}
                dataUji={dataSkop} namaSekolah={namaSekolah} auth={k.auth} adminPpk={adminPpk} skop={kongsi.skop} ubahSkop={(x) => ubahKongsi(K.skop, x)} />
            )}
            {sedia && tab !== "peraturan" && tab !== "data" && tanpaSektor && (
              <Callout variant="warning" tajuk="Sektor anda belum ditetapkan">
                Pegawai PPD melihat analisis bagi sektor masing-masing sahaja. Hubungi Superadmin untuk menetapkan sektor anda. Anda masih boleh memuat naik dan menyemak data.
              </Callout>
            )}
            {sedia && tab !== "peraturan" && !kongsi.disahkan && (
              <Callout variant="warning" tajuk="Peraturan JPN belum disahkan">
                Analisis dijalankan hanya selepas peraturan disahkan. {superadmin ? "Semak jadual pemberat dan tekan Sahkan Peraturan." : "Hubungi Superadmin untuk mengesahkan peraturan."}
                {superadmin && <button type="button" className="ml-2 font-semibold underline" onClick={() => setTab("peraturan")}>Ke Tetapan JPN</button>}
              </Callout>
            )}
            {sedia && tab === "data" && <TabData data={dataBerkesan} setData={setData} simulasi={simulasi} hasil={hasil} peraturan={peraturanPaparan} namaSekolah={namaSekolah} peti={petiApi} samar={samar}
                jenisIsyarat={adminPpk || sektorSaya.includes("strategik") ? ["persepsi", "inflasi", "sahsiah"] : [...(sektorSaya.includes("pembelajaran") ? ["persepsi", "inflasi"] as const : []), ...(sektorSaya.includes("pembangunan") ? ["sahsiah"] as const : [])]}
                tanya={tanyaEjen} sumber={sumber} setSumber={setSumber} padananPortal={pautanPortal ? { dipadan: pautanPortal.dipadan, tanpaPadanan: pautanPortal.tanpaPadanan } : null} />}
            {sedia && halamanAnalisis && hasil && peraturanPaparan && <TabPapan hasil={hasil} peraturan={peraturanPaparan} samar={samar} paparan={tab as SektorId} tanya={tanyaEjen} lepas={kitaranLepas} />}
            {sedia && tab === "pol" && hasil && peraturanPaparan && (
              <TabPol hasil={hasil} peraturan={peraturanPaparan} versi={versiSemasa} samar={samar} adminPpk={adminPpk}
                rancangan={kongsi.pol} ubahRancangan={(r) => ubahKongsi(K.pol, r)} kehadiran={kehadiran} setKehadiran={setKehadiran}
                audit={(e) => k.auth.logAudit(e)} tanya={tanyaEjen} />
            )}
            {sedia && tab === "impak" && hasil && peraturanPaparan && (
              <TabImpak hasil={hasil} versi={versiSemasa} adminPpk={adminPpk} kitaran={kongsi.kitaran} simpanKitaran={(x) => ubahKongsi(K.kitaran, [...baca<Kitaran[]>(K.kitaran, []), x])}
                snapshot={snapshot} setSnapshot={setSnapshot} kehadiran={kehadiran} setKehadiran={setKehadiran} petiDibuka={!!peti.kunci} keData={() => setTab("data")} samar={samar} tanya={tanyaEjen} />
            )}
          </main>
        </div>
      </div>
      </LaciPembekal>
      <LaciProfil sasaran={laci} tutup={() => setLaci(null)} hasil={hasil} peraturan={peraturanPaparan} versi={versiSemasa} samar={samar} />
      {sedia && ejen && <EjenPpk konteks={konteksEjen} tutup={() => setEjen(false)} soalanAwal={soalanEjen} />}
      <Glosari buka={glosari} tutup={() => setGlosari(false)} />
    </div>
  );
}
