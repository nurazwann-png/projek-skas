"use client";

// Analisis PPK (Keperluan Latihan Guru / TNA) untuk pegawai PPD.
// Seni bina hibrid: AI hanya untuk garis panduan JPN dan ulasan tanpa nama; semua data guru/sekolah diproses di pelayar.
import { BookOpen, CircleHelp, ClipboardList, Home, Inbox, Library, PanelLeftClose, PanelLeftOpen, ListTodo, Eye, EyeOff, GraduationCap, LayoutDashboard, Lock, Route, ScrollText, ShieldCheck, TrendingUp, UploadCloud, UsersRound, BookOpenCheck, X } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Button, Callout, Input, RangkaHalaman } from "@/components/tremor/ui";
import { mulaLawatan, type Langkah as LangkahLawatan } from "@/lib/portal/lawatan";
import { semakKualiti } from "@/lib/ppk/kualiti";
import { LaciPembekal, LaciProfil, type Sasaran } from "./laci";
import { muatStorPortal, type PPDAuthApi, type PPDDataApi, type Pengguna } from "@/lib/portal/stor";
import { ButangPengumuman } from "@/components/ui/butang-pengumuman";
import { PilihPeranan } from "@/components/ui/pilih-peranan";
import { analisis, hadkanSektor, skopkanData } from "@/lib/ppk/enjin";
import { domainSektor, PERATURAN_LALAI, SEKTOR, type DataSet, type Peraturan, type SektorId, type SetId, type SumberSet } from "@/lib/ppk/jenis";
import { skas541DariPortal, skas542DariPortal, spmDariPortal, type RekodSkas } from "@/lib/ppk/portal";

// Stor SK@S portal (ppd-data.js), seperti dalam aplikasi Laporan
type DataPortal = PPDDataApi & { skas: { all(): Record<string, RekodSkas[]>; sekolahAll(): Record<string, RekodSkas[]> } };
import { janaSimulasi } from "@/lib/ppk/simulasi";
import { fmtTarikhPanjang, jadual, JADUAL_LALAI, labelTempoh, sahJadual, tetapkanJadual, type Jadual, type SenaraiLayak } from "@/lib/ppk/kpm";
import { PulihPin } from "./pulih-pin";
import { KodPemulihan } from "./kod-pemulihan";
import { PermohonanPin } from "./permohonan-pin";
import { baca, bukaPeti, infoPeti, janaKodPemulihan, K, kunciBaharu, padamPeti, pulihDenganKod, pulihPeti, simpanPeti, tambahPemulihan, tukarPin, tulis, type InfoPeti, type Kehadiran, type KunciPeti, type Kitaran, type RancanganPol, type SkopPegawai, type Snapshot, type VersiPeraturan } from "@/lib/ppk/stor";
import { TabPeraturan } from "./tab-peraturan";
import { TabData } from "./tab-data";
import { TabPapan } from "./tab-papan";
import { TabPol } from "./tab-pol";
import { TabImpak } from "./tab-impak";
import { TabLatihan } from "./tab-latihan";
import { TabSemak } from "./tab-semak";
import { TabRekod } from "./tab-rekod";
import { TabUtama } from "./tab-utama";
import { latihanBaharu, PenyuntingLatihan, semakLengkap, type KonteksLatihan } from "./penyunting-latihan";
import { ALIRAN_JPN, rancanganIkutDomain, type Latihan, type PetaLatihan } from "@/lib/ppk/latihan";
import { Glosari } from "./fahami";
import { jalankanAlat, type KonteksEjen } from "@/lib/ppk/ejen";

type TabId = "utama" | "peraturan" | "data" | "strategik" | "pembelajaran" | "pembangunan" | "latihan" | "rekod" | "semak" | "pol" | "impak";
const TAB_RINGKAS: TabId[] = ["utama", "latihan", "rekod"];
const KUNCI_RINGKAS = "ppk_paparan_ringkas"; // pilihan Admin (setempat, tidak disegerak)

// Pada telefon, cip modul hanya dipaparkan bagi kumpulan aktif; jika tiada, serlahkan butang kumpulannya
const altM = (id: string, kumpulan: string) => () => {
  const cip = document.querySelector(`[data-tab-m="${id}"]`), r = cip?.getBoundingClientRect();
  return cip && r && r.right <= innerWidth && r.left >= 0 ? cip : document.querySelector(`[data-kumpulan-m="${kumpulan}"]`);
};
// Lawatan berpandu kali pertama (sekali bagi setiap pengguna; butang ? membukanya semula)
const LAWATAN: LangkahLawatan[] = [
  { tajuk: "Selamat datang ke Analisis PPK", teks: "Aplikasi ini mengenal pasti keperluan latihan guru (TNA) daripada data PPD mengikut peraturan JPN. Semua data guru diproses dalam pelayar anda sahaja." },
  { sel: '[data-tab="peraturan"]', alt: altM("peraturan", "Persediaan"), tajuk: "Tetapan JPN", teks: "Domain latihan, pemberat dan ambang daripada garis panduan JPN. Superadmin menyemak dan mengesahkannya, dan menetapkan sektor pegawai; versi disimpan untuk audit." },
  { sel: '[data-tab="data"]', alt: altM("data", "Persediaan"), tajuk: "Muat Naik Data", teks: "Muat naik fail data PPD (CSV atau Excel). Data simulasi dipaparkan sehingga anda memuat naik fail sebenar. Simpan dengan PIN supaya tidak perlu muat naik semula." },
  { sel: '[data-nav-analisis]', alt: altM("strategik", "Analisis"), tajuk: "Analisis", teks: "<b>Papan Pemuka Strategik</b> dan halaman sektor anda: sekolah berkeperluan tinggi, domain utama dan guru sasaran. Klik nama guru atau sekolah untuk profil lengkap." },
  { sel: '[data-tab="utama"]', alt: altM("utama", "Analisis"), tajuk: "Papan Pemuka", teks: "Keperluan latihan utama sektor anda, status latihan anda dan latihan PPD yang akan datang. Tekan Rancang pada mana-mana keperluan untuk mula." },
  { sel: '[data-tab="latihan"]', alt: altM("latihan", "Tindakan"), tajuk: "Latihan Saya", teks: "Rancang latihan anda sendiri dalam 4 langkah: Apa, Bila & siapa, Kos, Semak & hantar (langkah Laporan dibuka selepas latihan dilaksanakan). AI mencadangkan kod dan membantu menulis justifikasi. Semakan AI wajib sebelum dihantar kepada Admin." },
  { sel: '[data-tab="rekod"]', alt: altM("rekod", "Tindakan"), tajuk: "Rekod PPD", teks: "Semua latihan yang telah dihantar di seluruh PPD, dalam senarai atau kalendar. Semak dahulu supaya tidak merancang latihan yang sama." },
  { sel: '[data-tab="semak"]', alt: altM("semak", "Tindakan"), tajuk: "Semak & Gabung", teks: "Admin menyemak latihan semua pegawai, meluluskan atau memulangkan dengan komen, melihat amaran pertindihan dan mengeksport Templet JPN gabungan." },
  { sel: '[data-tab="pol"]', alt: altM("pol", "Tindakan"), tajuk: "Penjana POL", teks: "Keperluan latihan daripada analisis dengan senarai peserta ikut kumpulan, untuk surat panggilan. Klik baris untuk melihat butiran, kemudian tekan <b>Rancang latihan</b>." },
  { sel: '.pb-btn', tajuk: "Tanya Pembantu", teks: "Tanya cara menggunakan aplikasi, atau minta analisis seperti “Sekolah mana paling perlu latihan?” atau “Ambang apa jika kami hanya mampu melatih 150 guru?”. Analisis dijalankan di pelayar ini; AI hanya melihat agregat, bukan data individu." },
  { sel: '[data-pembentangan]', tajuk: "Mod pembentangan", teks: "Sembunyikan nama dan ID guru apabila memaparkan skrin dalam mesyuarat." },
  { sel: '[data-bantuan]', tajuk: "Faham setiap angka", teks: "Tekan ⓘ di sebelah mana-mana angka atau lajur untuk penerangan ringkas. Glosari istilah dan panduan ini ada dalam menu bantuan. Kebanyakan paparan analisis juga ada ringkasan “Apa maksudnya”." },
];

type Keadaan = { status: "memuat" } | { status: "ralat"; mesej: string } | { status: "sedia"; auth: PPDAuthApi; data: PPDDataApi; pengguna: Pengguna; level: string };
export interface Peti {
  ada: InfoPeti | null; kunci: KunciPeti | null; disimpan: number | null;
  simpanDengan(pin: string): Promise<void>; buka(pin: string): Promise<void>; padam(): Promise<void>;
  tukarPin(pinBaru: string): Promise<void>;
  /** Pulihkan dengan kunci daripada pelayan (selepas kelulusan Admin) dan tetapkan PIN baharu. */
  pulih(kunciPulih: string, pinBaru: string): Promise<void>;
  /** Pulihkan dengan kod pemulihan; kod baharu dipaparkan selepas berjaya. */
  pulihKod(kod: string, pinBaru: string): Promise<void>;
  /** Jana kod pemulihan baharu (kod lama tidak sah lagi) dan paparkannya. */
  janaKod(): Promise<void>;
  /** Cuba aktifkan pemulihan PIN jika belum (contohnya pelayan tidak dapat dihubungi semasa PIN ditetapkan). */
  aktifkanPemulihan(): Promise<boolean>;
}

const infoDari = (k: KunciPeti | null): InfoPeti => ({ t: Date.now(), bolehPulih: !!k?.pulih, kid: k?.pulih?.kid, adaKod: !!k?.kod, lama: false });

export function PpkApp() {
  const [k, setK] = useState<Keadaan>({ status: "memuat" });
  const [tab, setTab] = useState<TabId>("peraturan");
  const [versiStor, setVersiStor] = useState(0); // dinaikkan apabila tetapan kongsi berubah
  const [data, setData] = useState<DataSet>({});
  const [kehadiran, setKehadiran] = useState<Kehadiran>({});
  const [snapshot, setSnapshot] = useState<Snapshot[]>([]);
  const [privasi, setPrivasi] = useState(false);
  const [samar, setSamar] = useState(false); // mod pembentangan
  const [ringkasAdmin, setRingkasAdmin] = useState(() => { try { return typeof window !== "undefined" && localStorage.getItem(KUNCI_RINGKAS) === "1"; } catch { return false; } });
  const [tutupPeti, setTutupPeti] = useState(false);
  const [glosari, setGlosari] = useState(false);
  const [menuBantuan, setMenuBantuan] = useState(false);
  // Menu Bantuan ditutup dengan Escape atau sentuhan di luar (tiada hover pada skrin sentuh)
  const kotakBantuan = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!menuBantuan) return;
    const luar = (e: PointerEvent) => { if (!kotakBantuan.current?.contains(e.target as Node)) setMenuBantuan(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") setMenuBantuan(false); };
    document.addEventListener("pointerdown", luar); document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("pointerdown", luar); document.removeEventListener("keydown", esc); };
  }, [menuBantuan]);
  const [laci, setLaci] = useState<Sasaran>(null);
  // Hantar soalan terus kepada Pembantu Portal (butang "Tanya Pembantu tentang ini" dan "Minta Pembantu isi draf")
  const tanyaEjen = useCallback((teks: string) => { window.PPDPembantu?.buka(teks); }, []);
  const [peti, setPeti] = useState<{ ada: InfoPeti | null; kunci: KunciPeti | null; disimpan: number | null }>({ ada: null, kunci: null, disimpan: null });
  const [lupaPin, setLupaPin] = useState(false);
  const [kodBaru, setKodBaru] = useState<string | null>(null);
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
        // Halaman utama ikut peranan: Admin ke papan pemuka, pegawai lain terus ke Latihan Saya
        // Ikut peranan aktif yang dipilih di portal (Guna peranan): Superadmin/Admin yang memilih Pengguna melihat paparan pegawai biasa
        const admin = auth.appRoleFor(pengguna, sesi.level, "ppk") === "ppd_admin";
        if (!admin) setTab("utama");
        else if (baca<Peraturan | null>(K.peraturan, null)?.disahkan) setTab("strategik");
        setK({ status: "sedia", auth, data: d, pengguna, level: sesi.level });
      })
      .catch((e: Error) => !batal && setK({ status: "ralat", mesej: e.message }));
    const segar = (e: StorageEvent) => {
      if (e.key?.startsWith("ppd_ppk_")) setVersiStor((v) => v + 1);
      if (e.key === "ppd_sesi") location.reload(); // peranan ditukar di tab portal lain
    };
    addEventListener("storage", segar);
    return () => { batal = true; removeEventListener("storage", segar); };
  }, []);

  const sedia = k.status === "sedia";
  const uid = sedia ? k.pengguna.id : "";
  // Peranan aktif (bukan semua peranan akaun): Superadmin hanya pada tahap Superadmin; Admin PPK pada tahap Admin
  const superadmin = sedia && k.level === "superadmin" && k.pengguna.roles.includes("superadmin");
  const adminPpk = sedia && k.auth.appRoleFor(k.pengguna, k.level as Parameters<PPDAuthApi["appRoleFor"]>[1], "ppk") === "ppd_admin";
  // Paparan ringkas: wajib bagi pegawai biasa; pilihan bagi Admin
  const ringkas = sedia && (!adminPpk || ringkasAdmin);
  const tukarRingkas = useCallback(() => setRingkasAdmin((v) => { try { localStorage.setItem(KUNCI_RINGKAS, v ? "0" : "1"); } catch { /* abaikan */ } setTab(v ? "strategik" : "utama"); return !v; }), []);
  // Tetapan JPN (peraturan, versi, sektor pegawai) hanya untuk Superadmin
  const lawatan = useMemo(() => LAWATAN.filter((l) => {
    const m = l.sel?.match(/data-tab="(\w+)"/)?.[1] as TabId | undefined;
    if (l.sel === "[data-nav-analisis]" || l.sel === "[data-pembentangan]") return !ringkas;
    if (!m) return true;
    if (ringkas) return TAB_RINGKAS.includes(m);
    return m !== "utama" && (superadmin || m !== "peraturan") && (adminPpk || m !== "semak");
  }), [superadmin, adminPpk, ringkas]);

  /* ── Tetapan kongsi (disegerak) ── */
  const kongsi = useMemo(() => {
    void versiStor;
    // Dibaca hanya selepas stor portal dimuat di pelayar (elak ketidakpadanan hidrasi dengan HTML pelayan)
    if (k.status !== "sedia") return { disahkan: null, versi: [] as VersiPeraturan[], skop: {} as Record<string, SkopPegawai>, pol: {} as RancanganPol, kitaran: [] as Kitaran[], layak: null as SenaraiLayak | null, latihan: [] as Latihan[], jadual: JADUAL_LALAI };
    const p = baca<Peraturan | null>(K.peraturan, null);
    const jd = sahJadual(baca<unknown>(K.jadual, null));
    tetapkanJadual(jd); // jadual aktif untuk semua paparan (dirender semula bersama kongsi)
    return {
      jadual: jd,
      disahkan: p?.disahkan ? p : null,
      versi: baca<VersiPeraturan[]>(K.versi, []).sort((a, b) => b.versi - a.versi),
      skop: baca<Record<string, SkopPegawai>>(K.skop, {}),
      pol: baca<RancanganPol>(K.pol, {}),
      kitaran: baca<Kitaran[]>(K.kitaran, []).sort((a, b) => a.t - b.t),
      layak: baca<SenaraiLayak | null>(K.layak, null),
      latihan: Object.values(baca<PetaLatihan>(K.latihan, {})).filter((l) => l && l.id),
    };
  }, [versiStor, k.status]);
  const ubahKongsi = useCallback((kunci: string, nilai: unknown) => { tulis(kunci, nilai); setVersiStor((v) => v + 1); }, []);
  // Jadual kitaran disimpan: umumkan di kad Pengumuman dashboard (pengguna Analisis PPK; satu rekod, dikemas kini)
  const simpanJadual = useCallback((j: Jadual) => {
    ubahKongsi(K.jadual, j);
    if (k.status !== "sedia") return;
    k.data.umumkan?.({
      id: "auto_ppk_jadual", tag: "Analisis PPK", app: "ppk", url: "/ppk", tarikhAkhir: j.tarikhAkhir,
      dari: `Admin Analisis PPK · ${k.pengguna.nama}`,
      teks: `Jadual ${j.label} ditetapkan: perancangan latihan PPD dihantar kepada JPN sebelum ${fmtTarikhPanjang(j.tarikhAkhir)}. Tempoh pelaksanaan kursus ${labelTempoh(j.mula, j.tamat)}.`,
    });
  }, [ubahKongsi, k]);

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

  // Sebab Ejen PPK tidak dapat digunakan: sebut syarat yang belum dipenuhi dan siapa yang perlu bertindak
  const sebabEjen = !kongsi.disahkan
    ? superadmin
      ? { tajuk: "Peraturan JPN belum disahkan", teks: "Buka \u201cTetapan JPN\u201d di bahagian Persediaan, semak domain, pemberat dan ambang, kemudian sahkan. Analisis oleh Pembantu akan berfungsi selepas itu." }
      : { tajuk: "Peraturan JPN belum disahkan", teks: "Analisis memerlukan peraturan yang disahkan oleh Superadmin dalam \u201cTetapan JPN\u201d. Sila maklumkan kepada Superadmin portal." }
    : tanpaSektor
      ? { tajuk: "Sektor anda belum ditetapkan", teks: "Analisis hanya meliputi sektor anda (Pembelajaran, Pembangunan Murid atau Strategik). Superadmin menetapkan sektor pegawai dalam \u201cTetapan JPN\u201d. Sila hubungi Superadmin atau Admin Analisis PPK." }
      : null;

  /* ── Latihan Saya ── */
  const [sunting, setSunting] = useState<{ id: string; langkah?: number } | null>(null);
  // Domain sektor pegawai (tidak bergantung pada data di peranti)
  const peraturanSektor = useMemo(() => {
    if (!kongsi.disahkan || tanpaSektor) return null;
    if (adminPpk) return kongsi.disahkan;
    const ids = domainSektor(kongsi.disahkan, sektorSaya);
    return { ...kongsi.disahkan, domain: kongsi.disahkan.domain.filter((d) => ids.has(d.id)) };
  }, [kongsi.disahkan, tanpaSektor, adminPpk, sektorSaya]);
  // Bilangan guru kritikal: paparan ringkas guna agregat kitaran terkini yang disimpan Admin (tiada data individu);
  // jika tiada kitaran, guna analisis di peranti
  const kitaranTerkini = kongsi.kitaran.length ? kongsi.kitaran[kongsi.kitaran.length - 1] : null;
  const { kritikalPeta, medianPeta, sumberKritikal } = useMemo(() => {
    const dom = peraturanSektor?.domain || [];
    if (ringkas && kitaranTerkini) return {
      kritikalPeta: Object.fromEntries(dom.map((d) => [d.id, kitaranTerkini.domain[d.nama] ?? 0])),
      medianPeta: Object.fromEntries(dom.map((d) => [d.id, kitaranTerkini.median?.[d.nama] ?? null])),
      sumberKritikal: `analisis daerah ${kitaranTerkini.label}`,
    };
    return {
      kritikalPeta: Object.fromEntries(dom.map((d) => [d.id, hasil ? hasil.guru.filter((g) => g.domain[d.id]?.kritikal).length : 0])),
      medianPeta: {} as Record<string, number | null>,
      sumberKritikal: "analisis semasa",
    };
  }, [peraturanSektor, ringkas, kitaranTerkini, hasil]);
  // Pegawai: latihan sendiri, serta latihan pegawai lain yang telah diluluskan/dilaksana/selesai di seluruh PPD. Admin: semua.
  const latihanLihat = useMemo(() => kongsi.latihan.filter((l) => adminPpk || l.pemilik === uid || ALIRAN_JPN.includes(l.aliran)), [kongsi.latihan, adminPpk, uid]);
  const ctxLatihan: KonteksLatihan = useMemo(() => ({
    peraturan: peraturanSektor, hasil: ringkas ? null : hasil, kritikal: kritikalPeta, median: medianPeta, rekod: latihanLihat,
    layak: kongsi.layak, sektorSaya, admin: adminPpk,
    pengguna: { id: uid, nama: sedia ? k.pengguna.nama : "" },
  }), [peraturanSektor, ringkas, hasil, kritikalPeta, medianPeta, latihanLihat, kongsi.layak, sektorSaya, adminPpk, uid, sedia, k]);
  const simpanLatihan = useCallback((l: Latihan) => ubahKongsi(K.latihan, { ...baca<PetaLatihan>(K.latihan, {}), [l.id]: l }), [ubahKongsi]);
  const padamLatihan = useCallback((id: string) => { const m = { ...baca<PetaLatihan>(K.latihan, {}) }; delete m[id]; ubahKongsi(K.latihan, m); }, [ubahKongsi]);
  const bukaLatihan = useCallback((l: Latihan, langkah?: number) => setSunting({ id: l.id, langkah }), []);
  const rancangDomain = useCallback((domainId?: string) => { const l = latihanBaharu(ctxLatihan, domainId ? { domainId } : {}); simpanLatihan(l); setSunting({ id: l.id }); }, [ctxLatihan, simpanLatihan]);
  const rancanganBerkesan = useMemo(() => rancanganIkutDomain(kongsi.latihan, kongsi.pol), [kongsi.latihan, kongsi.pol]);
  // Bersihkan draf kosong sendiri yang tertinggal (contohnya halaman ditutup semasa borang baharu dibuka)
  const dibersihkan = useRef(false);
  useEffect(() => {
    if (!sedia || dibersihkan.current || !kongsi.latihan.length) return;
    dibersihkan.current = true;
    const had = Date.now() - 10 * 60_000;
    const m = baca<PetaLatihan>(K.latihan, {});
    const kosong = Object.values(m).filter((l) => l.pemilik === uid && l.aliran === "draf" && !l.tajukPpk?.trim() && l.dikemas < had);
    if (!kosong.length) return;
    for (const l of kosong) delete m[l.id];
    setTimeout(() => ubahKongsi(K.latihan, m), 0); // sekali sahaja (dibersihkan.current)
  }, [sedia, kongsi.latihan, uid, ubahKongsi]);
  const latihanSunting = sunting ? kongsi.latihan.find((l) => l.id === sunting.id) : undefined;
  const konteksEjenPenuh: KonteksEjen | null = useMemo(() => konteksEjen && {
    ...konteksEjen,
    latihan: { senarai: () => latihanLihat, ciptaDraf: (x) => { const l = latihanBaharu(ctxLatihan, x); simpanLatihan(l); return l; }, semak: (l) => semakLengkap(l, ctxLatihan), uid },
  }, [konteksEjen, latihanLihat, ctxLatihan, simpanLatihan, uid]);

  // Jambatan untuk Pembantu Portal: alat analisis dijalankan di sini (pelayar); hanya agregat dihantar ke AI
  const jambatan = useRef({ konteks: konteksEjenPenuh, sebab: sebabEjen });
  useEffect(() => { jambatan.current = { konteks: konteksEjenPenuh, sebab: sebabEjen }; });
  useEffect(() => {
    if (!sedia) return;
    window.PPDEjenPpk = {
      ringkas: () => {
        const { konteks: c, sebab } = jambatan.current;
        return {
          sedia: !!c, sebab: c ? "" : sebab ? `${sebab.tajuk}. ${sebab.teks}` : "Data analisis belum sedia.",
          sektor: c?.sektor || [], versi: c?.versi ?? null, domain: c?.peraturan.domain.map((d) => d.nama) || [], jadual: jadual(),
        };
      },
      jalankan: (nama, input) => {
        const c = jambatan.current.konteks;
        if (!c) return JSON.stringify({ ralat: "Analisis belum sedia." });
        try { return JSON.stringify(jalankanAlat(nama, input, c)); } catch (e) { return JSON.stringify({ ralat: (e as Error).message }); }
      },
      bukaLatihan: (id) => { setTab("latihan"); setSunting({ id }); },
    };
    return () => { delete window.PPDEjenPpk; };
  }, [sedia]);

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
    const saya = kongsi.latihan.filter((l) => l.pemilik === uid);
    const drafSaya = saya.filter((l) => l.aliran === "draf").length, pulangSaya = saya.filter((l) => l.aliran === "dipulangkan").length;
    const menunggu = kongsi.latihan.filter((l) => l.aliran === "dihantar").length;
    const ppdDihantar = kongsi.latihan.filter((l) => (adminPpk && !ringkas ? l.aliran !== "draf" : ALIRAN_JPN.includes(l.aliran))).length;
    const itemLatihan: ItemNav = { id: "latihan", kumpulan: "Tindakan", label: "Latihan Saya", ikon: ListTodo, status: muat ? "…" : `${saya.length} latihan${drafSaya ? ` · ${drafSaya} draf` : ""}${pulangSaya ? ` · ${pulangSaya} dipulangkan` : ""}`, amaran: pulangSaya > 0 };
    const itemRekod: ItemNav = { id: "rekod", kumpulan: "Tindakan", label: "Rekod PPD", ikon: Library, status: `${ppdDihantar} latihan ${adminPpk && !ringkas ? "dihantar" : "diluluskan"}` };
    if (muat) return []; // peranan belum diketahui
    if (ringkas) return [
      { id: "utama", kumpulan: "Analisis", label: "Papan Pemuka", ikon: Home, status: "Ringkasan sektor anda" },
      itemLatihan, itemRekod,
    ];
    const senarai: ItemNav[] = [
      { id: "peraturan", kumpulan: "Persediaan", label: "Tetapan JPN", ikon: ScrollText, status: muat ? "…" : kongsi.disahkan ? `Disahkan v${versiSemasa ?? "–"}` : "Perlu disahkan", amaran: !muat && !kongsi.disahkan },
      { id: "data", kumpulan: "Persediaan", label: "Muat Naik Data", ikon: UploadCloud, status: muat ? "…" : isuKualiti ? `${set.length} set · ${isuKualiti} isu` : `${set.length} set${simulasiAda ? " · simulasi" : ""}`, amaran: isuKualiti > 0 },
      { id: "strategik", kumpulan: "Analisis", label: "Papan Pemuka Strategik", ikon: LayoutDashboard, status: hasil ? `${kritikal} guru kritikal` : "–" },
      { id: "pembelajaran", kumpulan: "Analisis", label: "Sektor Pembelajaran", ikon: BookOpenCheck, status: "SISC+ · Pedagogi, PBD, DLP" },
      { id: "pembangunan", kumpulan: "Analisis", label: "Sektor Pembangunan Murid", ikon: UsersRound, status: "Disiplin, kokurikulum, nilai" },
      itemLatihan, itemRekod,
      { id: "semak", kumpulan: "Tindakan", label: "Semak & Gabung", ikon: Inbox, status: `${menunggu} menunggu semakan`, amaran: menunggu > 0 },
      { id: "pol", kumpulan: "Tindakan", label: "Penjana POL", ikon: ClipboardList, status: hasil ? `${tempat} tempat kursus` : "–" },
      { id: "impak", kumpulan: "Tindakan", label: "Impak & Trend", ikon: TrendingUp, status: `${kongsi.kitaran.length} kitaran` },
    ];
    // Halaman sektor hanya bagi sektor pegawai (Superadmin/Admin: semua)
    return senarai.filter((x) => (x.id !== "peraturan" || superadmin) && (x.id !== "semak" || adminPpk) && (!["strategik", "pembelajaran", "pembangunan"].includes(x.id) || sektorSaya.includes(x.id as SektorId)));
  }, [sedia, ringkas, dataBerkesan, isuKualiti, hasil, peraturanPaparan, kongsi.disahkan, kongsi.kitaran.length, kongsi.latihan, uid, versiSemasa, superadmin, adminPpk, sektorSaya]);
  // Jika halaman semasa bukan sektor pegawai, beralih ke halaman analisis pertama yang dibenarkan
  useEffect(() => {
    if (!sedia || nav.some((x) => x.id === tab)) return;
    const t = setTimeout(() => setTab(nav.find((x) => x.kumpulan === "Analisis")?.id ?? "data"), 0);
    return () => clearTimeout(t);
  }, [sedia, nav, tab]);
  const JUDUL: Record<TabId, { tajuk: string; ket: string }> = {
    utama: { tajuk: "Papan Pemuka", ket: "Keperluan latihan sektor anda, status latihan anda dan latihan PPD akan datang." },
    rekod: { tajuk: "Rekod PPD", ket: "Semua latihan yang dihantar di seluruh PPD. Semak sebelum merancang supaya tiada pertindihan." },
    peraturan: { tajuk: "Tetapan JPN", ket: "Domain latihan, pemberat dan ambang yang disahkan daripada garis panduan JPN." },
    data: { tajuk: "Muat Naik Data", ket: "Set data PPD, semakan kualiti, diagnosis silang dan nota justifikasi." },
    strategik: { tajuk: "Papan Pemuka Strategik", ket: "Gambaran keperluan latihan seluruh daerah." },
    pembelajaran: { tajuk: "Sektor Pembelajaran / SISC+", ket: "Guru sasaran bimbingan, jurang pentaksiran dan tema ulasan pencerap." },
    pembangunan: { tajuk: "Sektor Pembangunan Murid", ket: "Keperluan latihan guru penasihat kokurikulum, disiplin dan program nilai." },
    latihan: { tajuk: "Latihan Saya", ket: "Rancang latihan anda, simpan sebagai draf dan hantar kepada Admin untuk kelulusan." },
    semak: { tajuk: "Semak & Gabung", ket: "Semak latihan semua pegawai, luluskan atau pulangkan, dan eksport Templet JPN gabungan." },
    pol: { tajuk: "Penjana POL", ket: "Pelan Operasi Latihan: kursus, peserta, kumpulan dan kos." },
    impak: { tajuk: "Impak & Trend", ket: "Kitaran TNA, trend daerah dan kesan latihan." },
  };
  const kitaranLepas = kongsi.kitaran.length ? kongsi.kitaran[kongsi.kitaran.length - 1] : null;
  const peranan = sedia ? (adminPpk ? (superadmin ? "Superadmin · semua sektor" : "Admin Analisis PPK · semua sektor") : sektorSaya.length ? SEKTOR.filter((s) => sektorSaya.includes(s.id)).map((s) => s.label).join(" · ") : "Pegawai PPD") : "";
  const ketSkop = terhad ? ` · skop: ${skopSaya!.sekolah.length ? `${skopSaya!.sekolah.length} sekolah` : "semua sekolah"}${skopSaya!.panitia.length ? `, ${skopSaya!.panitia.join(", ")}` : ""}` : "";

  /* ── Peti tempatan bersulit: simpan automatik selepas dibuka atau dicipta ── */
  const isiRef = useRef({ data, kehadiran, snapshot });
  useEffect(() => {
    isiRef.current = { data, kehadiran, snapshot };
    if (!peti.kunci || !uid) return;
    const t = setTimeout(async () => {
      await simpanPeti(uid, peti.kunci!, isiRef.current);
      setPeti((p) => ({ ...p, ada: infoDari(p.kunci), disimpan: Date.now() }));
    }, 800);
    return () => clearTimeout(t);
  }, [data, kehadiran, snapshot, peti.kunci, uid]);
  // Kunci baharu disimpan segera (bukan menunggu simpan automatik) supaya bungkusan PIN/pemulihan tidak hilang
  const pasangKunci = async (k: KunciPeti) => {
    await simpanPeti(uid, k, isiRef.current);
    setPeti({ ada: infoDari(k), kunci: k, disimpan: Date.now() });
  };
  const petiApi: Peti = {
    ada: peti.ada, kunci: peti.kunci, disimpan: peti.disimpan,
    async simpanDengan(pin) {
      const { k, kod } = await janaKodPemulihan(await kunciBaharu(pin));
      await pasangKunci(k);
      setKodBaru(kod);
    },
    async buka(pin) {
      const r = await bukaPeti(uid, pin);
      setData(r.isi.data); setKehadiran(r.isi.kehadiran); setSnapshot(r.isi.snapshot);
      isiRef.current = r.isi;
      let k = r.k;
      if (!k.pulih) k = (await tambahPemulihan(k)) || k; // peti lama atau pendaftaran yang gagal sebelum ini
      let kod: string | null = null;
      if (!k.kod) ({ k, kod } = await janaKodPemulihan(k)); // peti sebelum kod pemulihan wujud
      await pasangKunci(k);
      if (kod) setKodBaru(kod);
    },
    async padam() {
      await padamPeti(uid);
      setPeti({ ada: null, kunci: null, disimpan: null });
    },
    async tukarPin(pinBaru) {
      if (!peti.kunci) throw new Error("Buka data tersimpan dahulu.");
      await pasangKunci(await tukarPin(peti.kunci, pinBaru));
    },
    async pulih(kunciPulih, pinBaru) {
      const r = await pulihPeti(uid, kunciPulih, pinBaru);
      setData(r.isi.data); setKehadiran(r.isi.kehadiran); setSnapshot(r.isi.snapshot);
      isiRef.current = r.isi;
      setPeti({ ada: infoDari(r.k), kunci: r.k, disimpan: Date.now() });
    },
    async pulihKod(kod, pinBaru) {
      const r = await pulihDenganKod(uid, kod, pinBaru);
      setData(r.isi.data); setKehadiran(r.isi.kehadiran); setSnapshot(r.isi.snapshot);
      isiRef.current = r.isi;
      setPeti({ ada: infoDari(r.k), kunci: r.k, disimpan: Date.now() });
      setKodBaru(r.kodBaru);
    },
    async janaKod() {
      if (!peti.kunci) throw new Error("Buka data tersimpan dahulu.");
      const { k, kod } = await janaKodPemulihan(peti.kunci);
      await pasangKunci(k);
      setKodBaru(kod);
    },
    async aktifkanPemulihan() {
      if (!peti.kunci) return false;
      const k = await tambahPemulihan(peti.kunci);
      if (!k) return false;
      await pasangKunci(k);
      return true;
    },
  };

  const kumpulanNav = (["Persediaan", "Analisis", "Tindakan"] as const).map((k) => ({ k, item: nav.filter((x) => x.kumpulan === k) })).filter((g) => g.item.length);
  const halamanAnalisis = tab === "strategik" || tab === "pembelajaran" || tab === "pembangunan";

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-slate-900" style={{ fontFamily: "var(--ppd-font, system-ui, sans-serif)", ["--aksen" as string]: "#13406e", ["--aksen-gelap" as string]: "#0b2a4a", ["--kad-radius" as string]: "0.75rem", ["--kad-sempadan" as string]: "#e2e8f0" }}>
      <link rel="stylesheet" href="/assets/ppd-theme.css" precedence="default" />
      <div className="ppd-strip">
        <div className="ppd-strip-l">
          <a href="/ppd-dalat.html"><svg viewBox="0 0 24 24" aria-hidden><polyline points="15 18 9 12 15 6" /></svg>Portal PPD Dalat</a>
          <span className="ppd-strip-sep">|</span>
          <span className="ppd-strip-app">Analisis PPK</span>
        </div>
        <div className="ppd-strip-r"></div>
      </div>

      <LaciPembekal buka={setLaci}>
      <div className="flex">
        {/* ── Sidebar kiri ── */}
        <aside className="sticky top-0 hidden h-screen w-72 shrink-0 flex-col border-r border-slate-200 bg-white lg:flex" aria-label="Navigasi Analisis PPK">
          <div className="flex items-center gap-3 px-5 pt-5 pb-4">
            <span className="grid size-9 place-items-center rounded-lg bg-primer text-white"><GraduationCap className="size-5" aria-hidden /></span>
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
                          className={`group flex w-full items-center gap-3 rounded-lg px-2.5 py-2 text-left transition-colors focus-visible:outline-2 focus-visible:outline-primer ${on ? "bg-primer/[0.08]" : "hover:bg-slate-50"}`}>
                          <Ikon className={`size-[18px] shrink-0 ${on ? "text-primer" : "text-slate-400 group-hover:text-slate-600"}`} aria-hidden />
                          <span className="min-w-0">
                            <span className={`block truncate text-sm ${on ? "font-semibold text-primer" : "font-medium text-slate-700"}`}>{x.label}</span>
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
                <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-primer text-white lg:hidden"><GraduationCap className="size-5" aria-hidden /></span>
                <div className="min-w-0">
                  <h1 className="truncate text-lg leading-tight font-semibold text-slate-900">{sedia ? JUDUL[tab].tajuk : "Analisis PPK"}</h1>
                  <p className="hidden truncate text-sm text-slate-500 sm:block">{sedia ? JUDUL[tab].ket : "Memuatkan…"}</p>
                </div>
              </div>
              {sedia && (
                <div className="flex shrink-0 items-center gap-1.5">
                  <PilihPeranan label={superadmin ? "Superadmin" : adminPpk ? "Admin Analisis PPK" : "Pegawai PPD"} />
                  {adminPpk && !ringkas && <ButangPengumuman app="ppk" />}
                  {adminPpk && (
                    <button type="button" onClick={tukarRingkas} aria-pressed={ringkas} title={ringkas ? "Kembali ke paparan penuh Admin" : "Paparan ringkas (seperti pegawai biasa)"}
                      className={`grid size-9 place-items-center rounded-lg border ${ringkas ? "border-primer/40 bg-blue-50 text-primer" : "border-slate-200 text-slate-600 hover:bg-slate-50"}`}>
                      {ringkas ? <PanelLeftOpen className="size-4" aria-hidden /> : <PanelLeftClose className="size-4" aria-hidden />}<span className="sr-only">{ringkas ? "Paparan penuh" : "Paparan ringkas"}</span>
                    </button>
                  )}
                  {!ringkas && <button type="button" data-pembentangan onClick={() => setSamar((v) => !v)} aria-pressed={samar} title={samar ? "Mod pembentangan aktif: nama dan ID guru disembunyikan" : "Mod pembentangan: sembunyikan nama dan ID guru"}
                    className={`grid size-9 place-items-center rounded-lg border ${samar ? "border-amber-300 bg-amber-50 text-amber-800" : "border-slate-200 text-slate-600 hover:bg-slate-50"}`}>
                    {samar ? <EyeOff className="size-4" aria-hidden /> : <Eye className="size-4" aria-hidden />}<span className="sr-only">Mod pembentangan</span>
                  </button>}
                  <div className="relative" ref={kotakBantuan}>
                    <button type="button" data-bantuan onClick={() => setMenuBantuan((v) => !v)} aria-expanded={menuBantuan} aria-haspopup="menu" title="Bantuan" className="grid size-9 place-items-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50">
                      <CircleHelp className="size-4" aria-hidden /><span className="sr-only">Bantuan</span>
                    </button>
                    {menuBantuan && (
                      <div role="menu" className="absolute right-0 z-50 mt-2 w-64 rounded-xl border border-slate-200 bg-white p-1.5 text-sm shadow-lg" onMouseLeave={() => setMenuBantuan(false)}>
                        <button type="button" role="menuitem" onClick={() => { setMenuBantuan(false); mulaLawatan("ppk-utama", lawatan, true); }} className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left hover:bg-slate-50"><Route className="size-4 text-primer" aria-hidden /> Panduan langkah demi langkah</button>
                        <button type="button" role="menuitem" onClick={() => { setMenuBantuan(false); setGlosari(true); }} className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left hover:bg-slate-50"><BookOpen className="size-4 text-primer" aria-hidden /> Glosari istilah</button>
                        <button type="button" role="menuitem" onClick={() => { setMenuBantuan(false); setPrivasi(true); }} className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left hover:bg-slate-50"><ShieldCheck className="size-4 text-emerald-700" aria-hidden /> Bagaimana data dilindungi</button>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
            {/* Navigasi mudah alih: kumpulan (Persediaan · Analisis · Tindakan), kemudian modul dalam kumpulan aktif */}
            {kumpulanNav.length > 1 && (
              <div className="px-4 pb-2 lg:hidden">
                <div className="grid grid-flow-col auto-cols-fr gap-1 rounded-lg bg-slate-100 p-1" role="group" aria-label="Kumpulan modul">
                  {kumpulanNav.map((g) => {
                    const on = g.item.some((x) => x.id === tab);
                    return (
                      <button key={g.k} type="button" data-kumpulan-m={g.k} aria-pressed={on} onClick={() => { if (!on) setTab(g.item[0].id); }}
                        className={`min-h-9 rounded-md px-2 text-sm ${on ? "bg-white font-semibold text-primer shadow-sm" : "text-slate-600"}`}>
                        {g.k}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
            <nav className="flex gap-1.5 overflow-x-auto px-4 pb-3 [scrollbar-width:none] lg:hidden" aria-label="Modul">
              {(kumpulanNav.length > 1 ? kumpulanNav.find((g) => g.item.some((x) => x.id === tab))?.item ?? nav : nav).map((x) => {
                const Ikon = x.ikon;
                return (
                  <button key={x.id} type="button" data-tab-m={x.id} onClick={() => setTab(x.id)} aria-current={tab === x.id}
                    className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm ${tab === x.id ? "border-primer bg-primer font-semibold text-white" : "border-slate-200 bg-white text-slate-700"}`}>
                    <Ikon className="size-4" aria-hidden />{x.label}
                  </button>
                );
              })}
            </nav>
            {samar && <div className="bg-amber-50 py-1 text-center text-xs font-medium text-amber-800">Mod pembentangan aktif · nama dan ID guru disembunyikan</div>}
          </header>

          <main className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
            {k.status === "memuat" && <RangkaHalaman />}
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
              <form className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-xl border border-primer/20 bg-primer/[0.05] px-4 py-3 text-sm text-slate-800"
                onSubmit={async (e) => { e.preventDefault(); setRalatPin(""); try { await petiApi.buka(pinBuka); setPinBuka(""); } catch (err) { setRalatPin((err as Error).message); } }}>
                <Lock className="size-4 shrink-0 text-primer" aria-hidden />
                <span className="min-w-0 basis-[calc(100%-2rem)] sm:flex-1 sm:basis-auto">Data tersimpan anda ({new Date(peti.ada.t).toLocaleDateString("ms-MY")}) dikunci. Masukkan PIN untuk membukanya.</span>
                <span className="flex shrink-0 items-center gap-2">
                  <Input type="password" inputMode="numeric" autoComplete="off" aria-label="PIN" placeholder="PIN" value={pinBuka} onChange={(e) => setPinBuka(e.target.value)} className="h-9 w-32" />
                  <Button type="submit" disabled={pinBuka.length < 4} className="h-9">Buka</Button>
                  <button type="button" onClick={() => setLupaPin(true)} className="text-xs font-semibold text-primer underline-offset-2 hover:underline">Lupa PIN?</button>
                </span>
                {ralatPin && <span className="font-medium text-rose-700" role="alert">{ralatPin}</span>}
                <button type="button" onClick={() => setTutupPeti(true)} className="grid size-8 place-items-center rounded-lg text-slate-500 hover:bg-white" title="Teruskan dengan data simulasi"><X className="size-4" aria-hidden /><span className="sr-only">Tutup</span></button>
              </form>
            )}
            {sedia && lupaPin && <PulihPin tutup={() => setLupaPin(false)} peti={petiApi} />}
            {sedia && kodBaru && <KodPemulihan kod={kodBaru} tutup={() => setKodBaru(null)} />}
            {sedia && adminPpk && <PermohonanPin />}
            {sedia && superadmin && tab === "peraturan" && (
              <TabPeraturan disahkan={kongsi.disahkan} lalai={PERATURAN_LALAI} bolehSahkan={superadmin} sahkan={sahkan} versi={kongsi.versi}
                domainSektor={!adminPpk && peraturanPaparan ? new Set(peraturanPaparan.domain.map((d) => d.id)) : tanpaSektor ? new Set<string>() : null}
                dataUji={dataSkop} namaSekolah={namaSekolah} auth={k.auth} adminPpk={adminPpk} skop={kongsi.skop} ubahSkop={(x) => ubahKongsi(K.skop, x)} layak={kongsi.layak} ubahLayak={(x) => ubahKongsi(K.layak, x)} />
            )}
            {sedia && tab !== "peraturan" && tab !== "data" && tanpaSektor && (
              <Callout variant="warning" tajuk="Sektor anda belum ditetapkan">
                Pegawai PPD melihat analisis bagi sektor masing-masing sahaja. Hubungi Superadmin untuk menetapkan sektor anda. Anda masih boleh memuat naik dan menyemak data.
              </Callout>
            )}
            {sedia && !ringkas && !["peraturan", "latihan", "rekod", "semak", "utama"].includes(tab) && !kongsi.disahkan && (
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
              <TabPol hasil={hasil} peraturan={peraturanPaparan} versi={versiSemasa} samar={samar}
                rancangan={rancanganBerkesan} layak={kongsi.layak} kehadiran={kehadiran} setKehadiran={setKehadiran}
                latihan={latihanLihat} ctx={ctxLatihan} rancang={rancangDomain} bukaLatihan={(l) => bukaLatihan(l)}
                audit={(e) => k.auth.logAudit(e)} tanya={tanyaEjen} />
            )}
            {sedia && tab === "utama" && <TabUtama ctx={ctxLatihan} latihan={latihanLihat} sumber={sumberKritikal} buka={bukaLatihan} rancang={rancangDomain} keTab={setTab} />}
            {sedia && tab === "latihan" && <TabLatihan ctx={ctxLatihan} latihan={latihanLihat} simpan={simpanLatihan} buka={bukaLatihan} tanya={tanyaEjen} keRekod={() => setTab("rekod")} />}
            {sedia && tab === "rekod" && <TabRekod ctx={kongsi.disahkan ? { ...ctxLatihan, peraturan: kongsi.disahkan } : ctxLatihan} latihan={latihanLihat} buka={bukaLatihan} semua={adminPpk && !ringkas} />}
            {sedia && tab === "semak" && adminPpk && <TabSemak jadual={kongsi.jadual} simpanJadual={simpanJadual} ctx={ctxLatihan} latihan={kongsi.latihan} simpan={simpanLatihan} buka={bukaLatihan} versi={versiSemasa} audit={(e) => k.auth.logAudit(e)} polLama={kongsi.pol} padamPolLama={() => ubahKongsi(K.pol, {})} />}
            {sedia && tab === "impak" && hasil && peraturanPaparan && (
              <TabImpak rancangan={rancanganBerkesan} hasil={hasil} versi={versiSemasa} adminPpk={adminPpk} kitaran={kongsi.kitaran} simpanKitaran={(x) => ubahKongsi(K.kitaran, [...baca<Kitaran[]>(K.kitaran, []), x])}
                snapshot={snapshot} setSnapshot={setSnapshot} kehadiran={kehadiran} setKehadiran={setKehadiran} petiDibuka={!!peti.kunci} keData={() => setTab("data")} samar={samar} tanya={tanyaEjen} />
            )}
          </main>
        </div>
      </div>
      </LaciPembekal>
      <LaciProfil sasaran={laci} tutup={() => setLaci(null)} hasil={hasil} peraturan={peraturanPaparan} versi={versiSemasa} samar={samar} />
      {sedia && latihanSunting && <PenyuntingLatihan key={latihanSunting.id} salin={(x) => { simpanLatihan(x); setSunting({ id: x.id, langkah: 2 }); }} asal={latihanSunting} ctx={ctxLatihan} simpan={simpanLatihan} padam={padamLatihan} tutup={() => setSunting(null)} langkahAwal={sunting?.langkah} />}
      <Glosari buka={glosari} tutup={() => setGlosari(false)} />
    </div>
  );
}
