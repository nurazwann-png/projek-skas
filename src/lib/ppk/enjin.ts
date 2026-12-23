// Enjin deterministik Analisis PPK: berjalan 100% di pelayar. Tiada rekod guru/sekolah dihantar ke pelayan.
// Setiap angka boleh diaudit: formula petunjuk (jenis.ts PETUNJUK), pemberat dan ambang daripada peraturan JPN yang disahkan.
import { KATEGORI, PETUNJUK, type Baris, type DataSet, type Domain, type Peraturan, type PetunjukId } from "./jenis";
import { tapisSensitif } from "@/lib/pelayan/tapis-sensitif";

const nombor = (v: unknown): number | null => {
  const n = parseFloat(String(v ?? "").replace(",", ".").replace("%", ""));
  return Number.isFinite(n) ? n : null;
};
// Skor/peratus mesti 0–100; nilai luar julat diabaikan (selaras dengan Semakan kualiti data)
const skor = (v: unknown): number | null => {
  const n = nombor(v);
  return n != null && n >= 0 && n <= 100 ? n : null;
};
const had = (v: number) => Math.max(0, Math.min(100, v));
const purata = (a: number[]) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : null);
const bulat = (v: number | null, d = 0) => (v == null ? null : Math.round(v * 10 ** d) / 10 ** d);
const kunci = (v: unknown) => String(v ?? "").trim().toUpperCase();
const subjekSama = (a: string, b: string) => kunci(a) === kunci(b);

export interface Penyumbang { petunjuk: PetunjukId; nilai: number; pemberat: number; butiran: string }
export interface SkorDomain { skor: number | null; kritikal: boolean; penyumbang: Penyumbang[] }
export interface Guru {
  id: string;
  nama: string;
  kod: string;
  sekolah: string;
  panitia: string;
  subjek: string;
  peranan: string[];
  pdpc: number | null;
  sgm: number | null;
  ulasan: string;
  dlpSubjek: string | null;
  petunjuk: Partial<Record<PetunjukId, { nilai: number; butiran: string }>>;
  domain: Record<string, SkorDomain>;
  keutamaan: number | null;
  kritikal: string[]; // id domain
}
export interface Sekolah {
  kod: string;
  nama: string;
  menengah: boolean;
  std4: number | null;
  std5: { s1: number | null; s2: number | null; s3: number | null; s4: number | null };
  purataPdpc: number | null;
  bilGuru: number;
  pctKritikal: number;
  tinggi: boolean;
  pctDomain: Record<string, number>; // % guru kritikal bagi setiap domain
  bilDomain: Record<string, number>;
}
export interface Isyarat { jenis: "persepsi" | "inflasi" | "sahsiah"; peringkat: "guru" | "sekolah"; id: string; kod: string; teks: string }
export interface LaporanPadanan { set: string; baris: number; padan: number; tidakPadan: string[] }
export interface Hasil {
  guru: Guru[];
  sekolah: Sekolah[];
  isyarat: Isyarat[];
  padanan: LaporanPadanan[];
  korelasiSahsiahPdpc: number | null;
  domain: Domain[];
}

// Peringkat pencapaian SK@S 5.4: skor 0–100 (Sekolah/Zon tidak layak dikira dalam SKPM 5.4)
export function skorPeringkat(v: string): number {
  const t = kunci(v);
  if (/^INT|ANTARABANGSA/.test(t)) return 100;
  if (/^NAT|KEBANGSAAN/.test(t)) return 90;
  if (/^NEG|^BAH|NEGERI|BAHAGIAN/.test(t)) return 70;
  if (/^DAE|DAERAH/.test(t)) return 40;
  return 0;
}

function pearson(x: number[], y: number[]): number | null {
  if (x.length < 4) return null;
  const mx = purata(x)!, my = purata(y)!;
  let a = 0, b = 0, c = 0;
  for (let i = 0; i < x.length; i++) { a += (x[i] - mx) * (y[i] - my); b += (x[i] - mx) ** 2; c += (y[i] - my) ** 2; }
  return b && c ? a / Math.sqrt(b * c) : null;
}

export function analisis(data: DataSet, p: Peraturan, namaSekolah: Map<string, string>): Hasil {
  const b = (id: keyof DataSet): Baris[] => data[id]?.baris || [];
  const padanan: LaporanPadanan[] = [];

  /* ── Data sekolah ── */
  const std4 = new Map<string, number | null>();
  for (const r of b("skas4")) std4.set(kunci(r.Kod_Sekolah), bulat(purata([1, 2, 3, 4, 5, 6].map((i) => skor(r[`Std4_${i}`])).filter((v): v is number => v != null)), 1));
  const std5 = new Map<string, Sekolah["std5"]>();
  for (const r of b("skas5")) std5.set(kunci(r.Kod_Sekolah), { s1: skor(r.Std5_1), s2: skor(r.Std5_2), s3: skor(r.Std5_3), s4: skor(r.Std5_4) });
  // SK@S 5.4.2: bilangan pencapaian sekolah yang layak (peringkat Daerah ke atas)
  const p542 = new Map<string, number>();
  const ada542 = b("skas542").length > 0;
  const unik542 = new Set<string>(); // rekod berganda (sekolah + program + peringkat) dikira sekali
  for (const r of b("skas542")) {
    const u = [kunci(r.Kod_Sekolah), kunci(r.Program), kunci(r.Peringkat)].join("|");
    if (skorPeringkat(r.Peringkat) > 0 && !unik542.has(u)) { unik542.add(u); p542.set(kunci(r.Kod_Sekolah), (p542.get(kunci(r.Kod_Sekolah)) || 0) + 1); }
  }
  const spm = new Map<string, { subjek: string; cemerlang: number | null; gpmp: number | null }[]>();
  for (const r of b("spm")) {
    const k = kunci(r.Kod_Sekolah);
    (spm.get(k) || spm.set(k, []).get(k)!).push({ subjek: r.Subjek, cemerlang: skor(r.Peratus_Cemerlang), gpmp: nombor(r.GPMP) });
  }

  /* ── Senarai induk guru (pencerapan PdPc), dipaut dengan set guru lain melalui ID_Guru ── */
  const guruMap = new Map<string, Guru>();
  const tambahGuru = (r: Baris) => {
    const id = kunci(r.ID_Guru);
    if (!id) return null;
    let g = guruMap.get(id);
    if (!g) {
      const kod = kunci(r.Kod_Sekolah);
      g = { id, nama: (r.Nama_Guru || "").trim(), kod, sekolah: namaSekolah.get(kod) || kod, panitia: "", subjek: "", peranan: [], pdpc: null, sgm: null, ulasan: "", dlpSubjek: null, petunjuk: {}, domain: {}, keutamaan: null, kritikal: [] };
      guruMap.set(id, g);
    }
    return g;
  };
  for (const r of b("pdpc")) {
    const g = tambahGuru(r);
    if (!g) continue;
    g.panitia = r.Panitia || g.panitia;
    g.subjek = r.Subjek || g.subjek;
    g.peranan = String(r.Peranan || "").split(/[;,]/).map((s) => s.trim()).filter(Boolean);
    g.pdpc = skor(r.Skor_PdPc);
    g.ulasan = (r.Ulasan_Pencerap || "").trim();
    if (r.Nama_Guru) g.nama = r.Nama_Guru.trim();
  }
  const sudahAda = new Set(guruMap.keys());
  const lapor = (set: string, baris: Baris[], ada: (r: Baris) => boolean, label: (r: Baris) => string) => {
    const tidak = baris.filter((r) => !ada(r)).map(label);
    padanan.push({ set, baris: baris.length, padan: baris.length - tidak.length, tidakPadan: [...new Set(tidak)].slice(0, 30) });
  };
  lapor("pdpc", b("pdpc"), (r) => namaSekolah.has(kunci(r.Kod_Sekolah)), (r) => `${r.ID_Guru} (Kod_Sekolah ${r.Kod_Sekolah} tiada dalam senarai sekolah)`);

  for (const r of b("sskd")) {
    const g = guruMap.get(kunci(r.ID_Guru));
    if (g) g.sgm = bulat(purata([1, 2, 3, 4].map((i) => skor(r[`SGM_D${i}`])).filter((v): v is number => v != null)), 1);
  }
  lapor("sskd", b("sskd"), (r) => sudahAda.has(kunci(r.ID_Guru)), (r) => String(r.ID_Guru));

  const pbdGuru = new Map<string, { subjek: string; pct56: number; n: number }[]>();
  for (const r of b("pbd")) {
    const tp = [1, 2, 3, 4, 5, 6].map((i) => { const n = nombor(r[`TP${i}`]); return n != null && n >= 0 ? n : 0; });
    const n = tp.reduce((a, x) => a + x, 0);
    if (!n) continue;
    const id = kunci(r.ID_Guru);
    (pbdGuru.get(id) || pbdGuru.set(id, []).get(id)!).push({ subjek: r.Subjek, pct56: ((tp[4] + tp[5]) / n) * 100, n });
  }
  lapor("pbd", b("pbd"), (r) => sudahAda.has(kunci(r.ID_Guru)), (r) => String(r.ID_Guru));

  // SK@S 5.4.1: peringkat tertinggi pencapaian layak bagi setiap guru
  const p541 = new Map<string, { skor: number; bil: number; tertinggi: string }>();
  const ada541 = b("skas541").length > 0;
  const unik541 = new Set<string>();
  for (const r of b("skas541")) {
    const id = kunci(r.ID_Guru), sk = skorPeringkat(r.Peringkat);
    const x = p541.get(id) || { skor: 0, bil: 0, tertinggi: "" };
    const u = [id, kunci(r.Program), kunci(r.Peringkat)].join("|");
    if (sk > 0 && !unik541.has(u)) { unik541.add(u); x.bil++; }
    if (sk > x.skor) { x.skor = sk; x.tertinggi = r.Peringkat; }
    p541.set(id, x);
  }
  lapor("skas541", b("skas541"), (r) => sudahAda.has(kunci(r.ID_Guru)), (r) => String(r.ID_Guru));

  const dlp = new Map<string, { subjek: string; pct: number }>();
  for (const r of b("updlp")) {
    const v = skor(r.Peratus_Menguasai);
    if (v != null) dlp.set(kunci(r.ID_Guru), { subjek: r.Subjek_DLP, pct: v });
  }
  lapor("updlp", b("updlp"), (r) => sudahAda.has(kunci(r.ID_Guru)), (r) => String(r.ID_Guru));
  for (const [set, rows] of [["skas4", b("skas4")], ["skas5", b("skas5")], ["skas542", b("skas542")], ["spm", b("spm")]] as const) {
    lapor(set, rows, (r) => namaSekolah.has(kunci(r.Kod_Sekolah)), (r) => String(r.Kod_Sekolah));
  }

  /* ── Petunjuk setiap guru ── */
  const isyarat: Isyarat[] = [];
  for (const g of guruMap.values()) {
    const s4 = std4.get(g.kod) ?? null;
    const s5 = std5.get(g.kod);
    const peranan = g.peranan.map((x) => x.toLowerCase());
    if (g.pdpc != null) g.petunjuk.pdpc = { nilai: had(100 - g.pdpc), butiran: `Skor PdPc ${g.pdpc}` };
    if (g.sgm != null && s4 != null) {
      const jurang = g.sgm - s4;
      g.petunjuk.persepsi = { nilai: had(Math.max(0, jurang) * 2), butiran: `SSKD ${g.sgm} berbanding SK@S Std 4 sekolah ${s4} (${jurang >= 0 ? "+" : ""}${bulat(jurang, 1)})` };
      if (jurang >= p.ambangJurangPersepsi) isyarat.push({ jenis: "persepsi", peringkat: "guru", id: g.id, kod: g.kod, teks: `Penilaian kendiri SSKD (${g.sgm}) melebihi skor SK@S Std 4 sekolah (${s4}) sebanyak ${bulat(jurang, 1)} mata (ambang ${p.ambangJurangPersepsi}).` });
    }
    // Inflasi PBD: %TP5–6 berbanding %Cemerlang SPM subjek sama (SMK), jika tiada, %Menguasai UPDLP guru
    const pb = pbdGuru.get(g.id) || [];
    let terbesar: { nilai: number; butiran: string; jurang: number } | null = null;
    for (const x of pb) {
      const rujuk = (spm.get(g.kod) || []).find((s) => subjekSama(s.subjek, x.subjek) && s.cemerlang != null);
      const d = dlp.get(g.id);
      const asas = rujuk ? { v: rujuk.cemerlang!, l: `%Cemerlang SPM ${x.subjek} ${rujuk.cemerlang}%` } : d && subjekSama(d.subjek, x.subjek) ? { v: d.pct, l: `%Menguasai UPDLP ${d.pct}%` } : null;
      if (!asas) continue;
      const jurang = x.pct56 - asas.v;
      if (!terbesar || jurang > terbesar.jurang) terbesar = { jurang, nilai: had(Math.max(0, jurang) * 2), butiran: `PBD ${x.subjek}: ${bulat(x.pct56, 1)}% murid TP5–6 berbanding ${asas.l}` };
    }
    if (terbesar) {
      g.petunjuk.inflasi = { nilai: terbesar.nilai, butiran: terbesar.butiran };
      if (terbesar.jurang >= p.ambangInflasiPBD) isyarat.push({ jenis: "inflasi", peringkat: "guru", id: g.id, kod: g.kod, teks: `${terbesar.butiran}: jurang ${bulat(terbesar.jurang, 1)} mata peratus (ambang ${p.ambangInflasiPBD}).` });
    }
    const d = dlp.get(g.id);
    if (d) { g.dlpSubjek = d.subjek; g.petunjuk.dlp = { nilai: had(100 - d.pct), butiran: `Penguasaan UPDLP ${d.subjek} ${d.pct}%` }; }
    if (s5?.s2 != null && peranan.some((x) => x.includes("kokurikulum"))) g.petunjuk.std52 = { nilai: had(100 - s5.s2), butiran: `Penasihat kokurikulum; SK@S 5.2 sekolah ${s5.s2}` };
    if (s5?.s3 != null && peranan.some((x) => x.includes("disiplin") || x.includes("kelas"))) g.petunjuk.std53 = { nilai: had(100 - s5.s3), butiran: `${g.peranan.filter((x) => /disiplin|kelas/i.test(x)).join(", ")}; SK@S 5.3 sekolah ${s5.s3}` };
    if (s5?.s4 != null) g.petunjuk.std54 = { nilai: had(100 - s5.s4), butiran: `SK@S 5.4 sekolah ${s5.s4}` };
    // Hanya jika set 5.4.1/5.4.2 dibekalkan: guru tanpa rekod dikira tiada pencapaian layak
    if (ada541) {
      const x = p541.get(g.id);
      g.petunjuk.p541 = { nilai: had(100 - (x?.skor ?? 0)), butiran: x?.bil ? `${x.bil} pencapaian 5.4.1 layak, tertinggi peringkat ${x.tertinggi}` : "Tiada pencapaian 5.4.1 layak direkodkan" };
    }
    if (ada542) {
      const n = p542.get(g.kod) || 0;
      g.petunjuk.p542 = { nilai: had(100 - 20 * n), butiran: `${n} pencapaian sekolah 5.4.2 layak` };
    }

    /* ── Skor domain: purata berpemberat petunjuk yang tersedia; domain tanpa petunjuk = tidak berkaitan ── */
    let jum = 0, berat = 0;
    for (const dm of p.domain) {
      const kat = KATEGORI[dm.kategori];
      const penyumbang: Penyumbang[] = [];
      for (const [pid, w] of Object.entries(kat?.petunjuk || {}) as [PetunjukId, number][]) {
        const v = g.petunjuk[pid];
        if (v) penyumbang.push({ petunjuk: pid, nilai: bulat(v.nilai, 1)!, pemberat: w, butiran: v.butiran });
      }
      // Domain peranan (disiplin/kokurikulum) hanya jika petunjuk utamanya ada
      const utama = Object.keys(kat?.petunjuk || {})[0] as PetunjukId | undefined;
      const sah = penyumbang.length && (!utama || ["pedagogi", "nilai"].includes(dm.kategori) || g.petunjuk[utama]);
      if (!sah) { g.domain[dm.id] = { skor: null, kritikal: false, penyumbang: [] }; continue; }
      const w = penyumbang.reduce((a, x) => a + x.pemberat, 0);
      const skor = bulat(penyumbang.reduce((a, x) => a + x.nilai * x.pemberat, 0) / w, 1)!;
      const kritikal = skor >= dm.ambang;
      g.domain[dm.id] = { skor, kritikal, penyumbang };
      if (kritikal) g.kritikal.push(dm.id);
      jum += skor * dm.pemberat; berat += dm.pemberat;
    }
    g.keutamaan = berat ? bulat(jum / berat, 1) : null;
  }
  const guru = [...guruMap.values()].sort((a, c) => (c.keutamaan ?? -1) - (a.keutamaan ?? -1));

  /* ── Agregat sekolah ── */
  const kodSemua = new Set<string>([...namaSekolah.keys()].filter((k) => guru.some((g) => g.kod === k) || std4.has(k) || std5.has(k)));
  const sekolah: Sekolah[] = [...kodSemua].map((kod) => {
    const gs = guru.filter((g) => g.kod === kod);
    const pctDomain: Record<string, number> = {}, bilDomain: Record<string, number> = {};
    for (const dm of p.domain) {
      const n = gs.filter((g) => g.domain[dm.id]?.kritikal).length;
      bilDomain[dm.id] = n;
      pctDomain[dm.id] = gs.length ? Math.round((n / gs.length) * 100) : 0;
    }
    const pctKritikal = gs.length ? Math.round((gs.filter((g) => g.kritikal.length).length / gs.length) * 100) : 0;
    const nama = namaSekolah.get(kod) || kod;
    return {
      kod, nama, menengah: /^(SMK|SM|SBP|KOLEJ|MRSM)\b/.test(nama), std4: std4.get(kod) ?? null,
      std5: std5.get(kod) || { s1: null, s2: null, s3: null, s4: null },
      purataPdpc: bulat(purata(gs.map((g) => g.pdpc).filter((v): v is number => v != null)), 1),
      bilGuru: gs.length, pctKritikal, tinggi: pctKritikal >= p.ambangSekolah, pctDomain, bilDomain,
    };
  }).sort((a, c) => c.pctKritikal - a.pctKritikal);

  // Korelasi SK@S 5.3 (sahsiah) dengan purata PdPc sekolah; sekolah yang kedua-duanya rendah ditanda
  const pasangan = sekolah.filter((s) => s.std5.s3 != null && s.purataPdpc != null);
  const korelasi = bulat(pearson(pasangan.map((s) => s.std5.s3!), pasangan.map((s) => s.purataPdpc!)), 2);
  for (const s of pasangan) {
    if (s.std5.s3! < 60 && s.purataPdpc! < 60) isyarat.push({ jenis: "sahsiah", peringkat: "sekolah", id: s.kod, kod: s.kod, teks: `SK@S 5.3 (${s.std5.s3}) dan purata PdPc (${s.purataPdpc}) kedua-duanya di bawah 60.` });
  }
  return { guru, sekolah, isyarat, padanan, korelasiSahsiahPdpc: korelasi, domain: p.domain };
}

/* ── Paparan ikut sektor: hanya domain sektor pegawai; isyarat ikut sektor yang berkaitan ── */
export function hadkanSektor(h: Hasil, idDomain: Set<string>, pembelajaran: boolean, pembangunan: boolean): Hasil {
  return {
    ...h,
    domain: h.domain.filter((d) => idDomain.has(d.id)),
    guru: h.guru.map((g) => ({ ...g, kritikal: g.kritikal.filter((id) => idDomain.has(id)) })),
    isyarat: h.isyarat.filter((x) => (x.jenis === "sahsiah" ? pembangunan : pembelajaran)),
  };
}

/* ── Nota justifikasi automatik (memetik klausa dan ambang peraturan JPN) ── */
export function notaGuru(g: Guru, p: Peraturan): string[] {
  const out: string[] = [];
  for (const dm of p.domain) {
    if (!g.kritikal.includes(dm.id)) continue;
    const s = g.domain[dm.id];
    if (!s?.kritikal) continue;
    const sebab = s.penyumbang.map((x) => `${PETUNJUK[x.petunjuk].label} (${x.butiran}; nilai keperluan ${x.nilai}, pemberat ${x.pemberat}%)`).join("; ");
    out.push(`${dm.nama}: skor keperluan ${s.skor} mencapai ambang ${dm.ambang}. Rujukan peraturan: "${dm.klausa}". Penyumbang: ${sebab}. Cadangan: ${dm.kursus}.`);
  }
  return out.length ? out : ["Tiada domain mencapai ambang keperluan kritikal mengikut peraturan yang disahkan."];
}
export function notaSekolah(s: Sekolah, p: Peraturan): string {
  const top = p.domain.filter((d) => s.pctDomain[d.id]).sort((a, c) => s.pctDomain[c.id] - s.pctDomain[a.id]).slice(0, 3);
  const asas = `${s.pctKritikal}% guru (${s.bilGuru} dianalisis) mempunyai sekurang-kurangnya satu domain kritikal; ambang sekolah berkeperluan tinggi ialah ${p.ambangSekolah}%.`;
  return `${s.tinggi ? "Sekolah berkeperluan tinggi. " : ""}${asas}${top.length ? ` Domain utama: ${top.map((d) => `${d.nama} ${s.pctDomain[d.id]}%`).join(", ")}.` : ""}`;
}

/* ── Tema ulasan pencerap (tempatan, berasaskan kata kunci) ── */
// Hanya frasa KELEMAHAN dipadankan, supaya ulasan positif ("pengurusan masa baik") tidak dikira
const TEMA: { tema: string; kata: RegExp }[] = [
  { tema: "Pengurusan masa PdPc", kata: /masa (kurang|tidak)|tidak sempat|lewat|tergesa/i },
  { tema: "Penglibatan murid rendah", kata: /penglibatan murid (rendah|kurang)|pasif|kurang aktif|tidak melibatkan|berpusatkan guru|banyak syarahan/i },
  { tema: "Penyoalan & KBAT", kata: /aras rendah|belum menerapkan|kurang (soalan|penyoalan)|tiada soalan|tanpa kbat/i },
  { tema: "Pentaksiran dalam PdPc", kata: /tiada (semakan|maklum balas|pentaksiran)|kurang (maklum balas|semakan)/i },
  { tema: "Pengurusan bilik darjah", kata: /kawalan kelas (lemah|kurang)|bising|disiplin murid (lemah|kurang)/i },
  { tema: "Bahan bantu & teknologi", kata: /(bbm|bahan bantu mengajar) (terhad|kurang|tiada)|belum memanfaatkan teknologi|tiada bbm/i },
  { tema: "Pembezaan pengajaran", kata: /tidak dibezakan|tiada pembezaan|ketinggalan/i },
  { tema: "Bahasa pengantar DLP", kata: /(bahasa inggeris|istilah|english)[^.]*(belum|tidak|kurang)|dlp (belum|kurang)/i },
];
export function temaTempatan(guru: Guru[]): { tema: string; bilangan: number; contoh: string[] }[] {
  const ada = guru.filter((g) => g.ulasan);
  return TEMA.map((t) => {
    const padan = ada.filter((g) => t.kata.test(g.ulasan));
    return { tema: t.tema, bilangan: padan.length, contoh: padan.slice(0, 2).map((g) => g.ulasan) };
  }).filter((t) => t.bilangan).sort((a, c) => c.bilangan - a.bilangan);
}

// Ulasan untuk AI: ID rujukan rawak (bukan ID guru), nama guru/No. KP dibuang daripada teks
// Kata penghubung/gelaran dalam nama Malaysia yang bukan pengenal diri (tidak ditapis bersendirian)
const BUKAN_NAMA = new Set(["BIN", "BINTI", "BT", "BTE", "B", "A/L", "A/P", "AL", "AP", "ANAK", "AK", "ANAK.", "MOHD", "MOHAMAD", "MOHAMMAD", "MUHAMMAD", "MUHD", "NUR", "NOR", "SITI", "HAJI", "HAJAH", "HJ", "HJH", "DR", "DATU", "DAYANG", "AWANG", "ABANG", "SYED", "SHARIFAH", "WAN", "NIK", "TUAN", "PUAN", "ENCIK", "CIK"]);
const escRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&");
// Gelaran sebelum nama orang dalam ulasan pencerap (BM/BI): nama selepasnya (hingga 3 perkataan berhuruf besar) dibuang
export const POLA_GELARAN = /\b(Cikgu|Cg\.?|Encik|En\.?|Puan|Pn\.?|Cik|Ustaz|Ustazah|Ust\.?|Tuan|Haji|Hj\.?|Hajah|Hjh\.?|Dr\.?|Sir|Madam|Mr\.?|Mrs\.?|Ms\.?|Miss|Teacher|guru\s+bernama|nama\s+guru)\s+((?:[A-Z][\w'@/-]*\.?\s*){1,3})/g;
export function ulasanTanpaNama(guru: Guru[]): { ref: string; teks: string }[] {
  // Nama penuh dahulu (paling panjang), kemudian setiap perkataan nama yang khusus (>= 4 huruf, bukan bin/binti/gelaran),
  // tanpa mengira huruf besar/kecil: pencerap sering menulis nama pendek ("Cikgu Aminah", "Rosli")
  const penuh = [...new Set(guru.map((g) => g.nama.trim()).filter((n) => n.length > 3))].sort((a, b) => b.length - a.length);
  const bahagian = new Set<string>();
  for (const n of penuh) for (const w of n.split(/[\s,.@()]+/)) if (w.length >= 4 && !BUKAN_NAMA.has(w.toUpperCase())) bahagian.add(w.toUpperCase());
  const rePenuh = penuh.length ? new RegExp(penuh.map(escRe).join("|"), "gi") : null;
  const reBahagian = bahagian.size ? new RegExp(`\\b(?:${[...bahagian].map(escRe).join("|")})\\b`, "gi") : null;
  const ganti = (t: string) => {
    let s = tapisSensitif(t.replace(/\b\d{6}-?\d{2}-?\d{4}\b/g, "[NO.KP]")).teks;
    if (rePenuh) s = s.replace(rePenuh, "[GURU]");
    if (reBahagian) s = s.replace(reBahagian, "[GURU]");
    s = s.replace(POLA_GELARAN, "$1 [GURU] ");
    return s.replace(/(\[GURU\]\s*)+/g, "[GURU] ").replace(/\s{2,}/g, " ").trim();
  };
  return guru.filter((g) => g.ulasan).map((g, i) => ({ ref: `R${String(i + 1).padStart(3, "0")}`, teks: ganti(g.ulasan).slice(0, 600) }));
}

/* ── Pelan Operasi Latihan: kumpulan peserta ikut kursus ── */
export interface KumpulanPol { domain: Domain; kumpulan: number; peserta: Guru[] }
// Kapasiti kursus (perancangan POL) mengatasi saiz kumpulan lalai
export function janaPol(h: Hasil, saizMaks: number, sekolahPilih: string | null, kapasiti: Record<string, number | undefined> = {}): KumpulanPol[] {
  const out: KumpulanPol[] = [];
  for (const dm of h.domain) {
    const saiz = Math.max(1, Math.min(200, kapasiti[dm.nama] || saizMaks));
    const peserta = h.guru
      .filter((g) => g.domain[dm.id]?.kritikal && (!sekolahPilih || g.kod === sekolahPilih))
      .sort((a, c) => (c.domain[dm.id].skor ?? 0) - (a.domain[dm.id].skor ?? 0));
    for (let i = 0; i < peserta.length; i += saiz) out.push({ domain: dm, kumpulan: i / saiz + 1, peserta: peserta.slice(i, i + saiz) });
  }
  return out;
}

/* ── Skop pegawai (SISC+): hadkan data kepada sekolah/panitia yang ditugaskan sebelum analisis ── */
export function skopkanData(data: DataSet, skop: { sekolah: string[]; panitia: string[] } | null): DataSet {
  if (!skop || (!skop.sekolah.length && !skop.panitia.length)) return data;
  const sek = new Set(skop.sekolah.map(kunci)), pan = new Set(skop.panitia.map(kunci));
  const pdpc = (data.pdpc?.baris || []).filter((r) => (!sek.size || sek.has(kunci(r.Kod_Sekolah))) && (!pan.size || pan.has(kunci(r.Panitia))));
  const ids = new Set(pdpc.map((r) => kunci(r.ID_Guru)));
  const kods = new Set(pdpc.map((r) => kunci(r.Kod_Sekolah)));
  const out: DataSet = {};
  for (const [id, set] of Object.entries(data) as [keyof DataSet, NonNullable<DataSet[keyof DataSet]>][]) {
    if (!set) continue;
    const baris = id === "pdpc" ? pdpc
      : ["sskd", "pbd", "updlp"].includes(id) ? set.baris.filter((r) => ids.has(kunci(r.ID_Guru)))
        : set.baris.filter((r) => (sek.size ? sek : kods).has(kunci(r.Kod_Sekolah)));
    out[id] = { ...set, baris };
  }
  return out;
}
