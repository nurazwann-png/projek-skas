// Fungsi tulen e-Fasiliti: skop peranan, tapisan, peralihan status, ringkasan peta.
import type { PerananApp } from "@/lib/portal/stor";
import { HARI_TUTUP_AUTO, type BorangAduan, type InputTindakan, type SekolahPeta, type StatusTiket, type Tiket, type TindakanTiket } from "./jenis";

const HARI_MS = 86400000;

export const aktif = (t: Tiket) => t.status !== "Selesai" && t.status !== "Ditolak";

// Sama seperti PPDData.hari(): bilangan hari penuh sejak tarikh
export function hariSejak(tarikh: string, kini: Date = new Date()): number | null {
  const n = Math.floor((kini.getTime() - new Date(tarikh).getTime()) / HARI_MS);
  return Number.isFinite(n) ? n : null;
}

// Cap masa garis masa: data benih "YYYY-MM-DD HH:mm", rekod baharu "DD/MM/YYYY HH:mm" (ms-MY)
export function tarikhGarisMasa(s: string): Date | null {
  const iso = /^(\d{4})-(\d{2})-(\d{2})/.exec(s);
  const my = /^(\d{1,2})\/(\d{1,2})\/(\d{4})/.exec(s);
  const d = iso ? new Date(Date.UTC(+iso[1], +iso[2] - 1, +iso[3])) : my ? new Date(Date.UTC(+my[3], +my[2] - 1, +my[1])) : null;
  return d && Number.isFinite(d.getTime()) ? d : null;
}

// Aduan aktif: hari sejak dilaporkan. Aduan selesai/ditolak: hari dari laporan hingga ditutup (jika tarikh tutup boleh dibaca).
export function hariTerbuka(t: Tiket, kini: Date = new Date()): number | null {
  if (aktif(t)) return hariSejak(t.tarikh, kini);
  const tutup = [...(t.timeline || [])].reverse().find((x) => x.status === t.status);
  const d = tutup && tarikhGarisMasa(tutup.tarikh);
  const mula = new Date(t.tarikh).getTime();
  if (!d || !Number.isFinite(mula)) return null;
  return Math.max(0, Math.floor((d.getTime() - mula) / HARI_MS));
}

export function fmtTarikh(iso: string): string {
  const d = new Date(iso);
  return Number.isFinite(d.getTime()) ? d.toLocaleDateString("ms-MY", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }) : iso;
}

// Cap masa garis masa — format yang sama dengan aplikasi asal
export function sekarang(): string {
  return new Date().toLocaleString("ms-MY", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" }).replace(",", "");
}

export function tarikhHariIni(): string {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

/* ── Skop peranan (sama seperti aplikasi asal) ── */
// Guru: aduan sendiri di sekolahnya; Pentadbir Sekolah: semua aduan sekolahnya; Admin PPD: seluruh daerah
export function skopTiket(tiket: Tiket[], peranan: PerananApp, sekolahSaya: string, uid: string): Tiket[] {
  if (peranan === "ppd_admin") return tiket;
  return tiket.filter((t) => t.sekolah === sekolahSaya && (peranan !== "teacher" || t.pelaporId === uid));
}

// Pautan terus ?tiket=: Admin PPD semua tiket; yang lain tiket sekolah sendiri sahaja
export function bolehLihat(t: Tiket, peranan: PerananApp, sekolahSaya: string): boolean {
  return peranan === "ppd_admin" || t.sekolah === sekolahSaya;
}

/* ── Tapisan senarai ── */
export interface Tapisan {
  cari: string;
  status: string;
  keutamaan: string;
  zon: string;
}
export const TAPISAN_KOSONG: Tapisan = { cari: "", status: "", keutamaan: "", zon: "" };

export function tapisTiket(tiket: Tiket[], f: Tapisan): Tiket[] {
  const q = f.cari.trim().toLowerCase();
  return tiket.filter(
    (t) =>
      (!f.status || t.status === f.status) &&
      (!f.keutamaan || t.keutamaan === f.keutamaan) &&
      (!f.zon || t.zon === f.zon) &&
      (!q || [t.id, t.tajuk, t.sekolah, t.kategori].some((v) => String(v ?? "").toLowerCase().includes(q))),
  );
}

export function keteranganTapisan(f: Tapisan): string {
  const b = [f.status && `status ${f.status}`, f.keutamaan && `keutamaan ${f.keutamaan}`, f.zon, f.cari.trim() && `carian "${f.cari.trim()}"`].filter(Boolean);
  return b.length ? `Tapisan: ${b.join(" · ")}` : "Semua aduan";
}

/* ── Aduan baharu ── */
export function idBaharu(tiket: Tiket[], tahun: string): string {
  const maks = tiket.reduce((m, t) => Math.max(m, +(/(\d+)$/.exec(t.id)?.[1] ?? 0)), 0);
  return `TKT-${tahun}-${String(maks + 1).padStart(3, "0")}`;
}

export function binaTiket(tiket: Tiket[], b: BorangAduan, pelapor: { id: string; nama: string }, sekolah: string, zon: string): Tiket {
  const tarikh = tarikhHariIni();
  return {
    id: idBaharu(tiket, tarikh.slice(0, 4)),
    tajuk: b.tajuk,
    kategori: b.kategori,
    butiran: b.butiran,
    sekolah,
    zon,
    tarikh,
    pelaporId: pelapor.id,
    status: "Baru",
    keutamaan: b.keutamaan,
    gambar: b.gambar.length ? b.gambar : null,
    notaPJ: null,
    notaPPD: null,
    timeline: [{ tarikh: sekarang(), tindakan: `Aduan dihantar oleh ${pelapor.nama}`, oleh: sekolah, status: "Baru" }],
  };
}

/* ── Peralihan status ── */
// Status yang mesti dimiliki tiket sebelum tindakan dibenarkan
export const STATUS_PRASYARAT: Record<TindakanTiket, StatusTiket> = {
  sah: "Baru",
  tolak: "Baru",
  lulus: "Disemak PJ",
  mula: "Lulus Bajet",
  siap: "Dalam Kerja",
  tutup: "Menunggu Pengesahan",
  sahkan: "Menunggu Pengesahan",
  buka: "Menunggu Pengesahan",
};
export const TINDAKAN_SEKOLAH: TindakanTiket[] = ["sahkan", "buka"];

export const fmtRM = (n: number | null | undefined) => (n == null || !Number.isFinite(n) ? "—" : `RM ${n.toLocaleString("ms-MY", { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`);

// Anggaran kos PJ: medan baharu, atau dibaca daripada nota PJ lama ("Anggaran kos RM 1,200")
export function anggaranKos(t: Tiket): number | null {
  if (typeof t.anggaranKos === "number") return t.anggaranKos;
  const m = /RM\s*([\d,]+(?:\.\d+)?)/i.exec(t.notaPJ || "");
  const n = m ? Number(m[1].replace(/,/g, "")) : NaN;
  return Number.isFinite(n) ? n : null;
}

// Kerja melepasi tarikh jangka siap
export function lewatSiap(t: Tiket, kini: Date = new Date()): number | null {
  if (t.status !== "Dalam Kerja" || !t.jangkaSiap) return null;
  const h = hariSejak(t.jangkaSiap, kini);
  return h != null && h > 0 ? h : null;
}

// Hari sejak kerja ditanda siap (menunggu pengesahan sekolah)
export function hariMenunggu(t: Tiket, kini: Date = new Date()): number | null {
  if (t.status !== "Menunggu Pengesahan") return null;
  if (t.tarikhSiap) return hariSejak(t.tarikhSiap, kini);
  const e = [...(t.timeline || [])].reverse().find((x) => x.status === "Menunggu Pengesahan");
  const d = e && tarikhGarisMasa(e.tarikh);
  return d ? Math.floor((kini.getTime() - d.getTime()) / HARI_MS) : null;
}
export const bolehTutup = (t: Tiket, kini: Date = new Date()) => (hariMenunggu(t, kini) ?? 0) >= HARI_TUTUP_AUTO;

// Siapa boleh mengesahkan kerja siap: Pentadbir Sekolah bagi sekolahnya, atau guru yang melaporkan aduan
export function bolehSahkan(t: Tiket, peranan: PerananApp, sekolahSaya: string, uid: string): boolean {
  if (t.status !== "Menunggu Pengesahan" || t.sekolah !== sekolahSaya) return false;
  return peranan === "school_admin" || (peranan === "teacher" && t.pelaporId === uid);
}

// Semakan input sebelum peralihan; pulangkan mesej ralat atau null
export function semakInput(t: Tiket, tindakan: TindakanTiket, i: InputTindakan = {}, kini: Date = new Date()): string | null {
  const kosSah = (n?: number) => typeof n === "number" && Number.isFinite(n) && n > 0 && n < 10_000_000;
  switch (tindakan) {
    case "sah":
      if (!i.nota?.trim()) return "Masukkan nota siasatan teknikal.";
      if (!kosSah(i.kos)) return "Masukkan anggaran kos yang sah (RM).";
      return null;
    case "lulus":
      return kosSah(i.kos) ? null : "Masukkan jumlah bajet yang diluluskan (RM).";
    case "mula":
      if (!i.kontraktor?.trim()) return "Masukkan nama kontraktor atau pelaksana kerja.";
      if (!i.jangkaSiap || !/^\d{4}-\d{2}-\d{2}$/.test(i.jangkaSiap)) return "Pilih tarikh jangka siap.";
      if ((hariSejak(i.jangkaSiap, kini) ?? 0) > 0) return "Tarikh jangka siap tidak boleh sebelum hari ini.";
      return null;
    case "tutup":
      return bolehTutup(t, kini) ? null : `Aduan hanya boleh ditutup tanpa pengesahan selepas ${HARI_TUTUP_AUTO} hari menunggu.`;
    case "sahkan":
      return i.penilaian && i.penilaian >= 1 && i.penilaian <= 5 ? null : "Pilih penilaian kerja pembaikan (1 hingga 5).";
    case "buka":
      return i.nota?.trim() ? null : "Nyatakan sebab aduan dibuka semula.";
    default:
      return null;
  }
}

export function kenaTindakan(t: Tiket, tindakan: TindakanTiket, i: InputTindakan = {}, olehNama = ""): Tiket {
  const nota = i.nota?.trim() || "";
  const tambah = (status: StatusTiket, teks: string, oleh: string, lain: Partial<Tiket> = {}): Tiket => ({
    ...t,
    ...lain,
    status,
    timeline: [...(t.timeline || []), { tarikh: sekarang(), tindakan: teks, oleh, status }],
  });
  switch (tindakan) {
    case "sah":
      return tambah("Disemak PJ", `Aduan disahkan oleh PJ. Anggaran kos ${fmtRM(i.kos)}. ${nota}`, "Penolong Jurutera", { notaPJ: nota, anggaranKos: i.kos ?? null });
    case "tolak":
      return tambah("Ditolak", `Aduan ditolak oleh PJ.${nota ? ` Sebab: ${nota}` : ""}`, "Penolong Jurutera");
    case "lulus":
      return tambah("Lulus Bajet", `Bajet ${fmtRM(i.kos)} diluluskan oleh PPD Dalat.${nota ? ` ${nota}` : ""}`, "PPD Dalat", { kosLulus: i.kos ?? null, notaPPD: nota || t.notaPPD });
    case "mula":
      return tambah("Dalam Kerja", `Kerja pembaikan dimulakan oleh ${i.kontraktor!.trim()}. Jangka siap ${fmtTarikh(i.jangkaSiap!)}.`, "PPD Dalat", { kontraktor: i.kontraktor!.trim(), jangkaSiap: i.jangkaSiap });
    case "siap":
      return tambah("Menunggu Pengesahan", `Kerja pembaikan siap menurut PPD. Menunggu pengesahan sekolah.${nota ? ` ${nota}` : ""}`, "PPD Dalat", { tarikhSiap: tarikhHariIni() });
    case "tutup":
      return tambah("Selesai", `Aduan ditutup oleh PPD tanpa pengesahan sekolah selepas ${HARI_TUTUP_AUTO} hari.`, "PPD Dalat", { pengesahan: { oleh: "PPD Dalat", tarikh: sekarang(), penilaian: 0, ulasan: "", auto: true } });
    case "sahkan":
      return tambah("Selesai", `Kerja pembaikan disahkan selesai oleh sekolah. Penilaian ${i.penilaian}/5.${nota ? ` "${nota}"` : ""}`, t.sekolah, {
        pengesahan: { oleh: olehNama, tarikh: sekarang(), penilaian: i.penilaian!, ulasan: nota },
        gambarSiap: i.gambar?.length ? i.gambar : null,
      });
    case "buka":
      return tambah("Dalam Kerja", `Sekolah membuka semula aduan. Sebab: ${nota}`, t.sekolah, { tarikhSiap: null, bukaSemula: (t.bukaSemula || 0) + 1 });
  }
}

export function mesejTindakan(id: string, tindakan: TindakanTiket): string {
  return {
    sah: `Aduan ${id} disahkan dan dihantar ke PPD.`,
    tolak: `Aduan ${id} ditolak.`,
    lulus: `Bajet untuk ${id} diluluskan.`,
    mula: `Kerja pembaikan ${id} direkodkan sebagai Dalam Kerja.`,
    siap: `${id} ditanda siap. Sekolah akan diminta mengesahkan.`,
    tutup: `Aduan ${id} ditutup tanpa pengesahan sekolah.`,
    sahkan: `Terima kasih. Aduan ${id} disahkan selesai.`,
    buka: `Aduan ${id} dibuka semula dan dikembalikan kepada PPD.`,
  }[tindakan];
}

// Tindakan seterusnya bagi Admin e-Fasiliti (label butang dalam senarai)
export function tindakanAdmin(t: Tiket, kini: Date = new Date()): string | null {
  if (t.status === "Disemak PJ") return "Luluskan bajet";
  if (t.status === "Lulus Bajet") return "Mula kerja";
  if (t.status === "Dalam Kerja") return "Kerja siap";
  if (t.status === "Menunggu Pengesahan" && bolehTutup(t, kini)) return "Tutup aduan";
  return null;
}

/* ── Peta aduan aktif ── */
export interface TitikPeta {
  kod: string;
  nama: string;
  x: number;
  y: number;
  saiz: number; // 0–1 mengikut bilangan aduan aktif
  tahap: "hijau" | "kuning" | "merah";
  nilai: string;
  sub: string;
}

// Saiz ikut bilangan aduan aktif; warna ikut usia aduan tertua (ambang sama seperti aplikasi asal)
export function titikPeta(sekolah: SekolahPeta[], tiket: Tiket[], kini: Date = new Date()): TitikPeta[] {
  const a = tiket.filter(aktif);
  const bil = (nama: string) => a.filter((t) => t.sekolah === nama);
  const maks = Math.max(1, ...sekolah.map((s) => bil(s.nama).length));
  return sekolah.map((s) => {
    const milik = bil(s.nama);
    const tertua = Math.max(0, ...milik.map((t) => hariSejak(t.tarikh, kini) ?? 0));
    const kritikal = milik.filter((t) => t.keutamaan === "Kritikal").length;
    return {
      kod: s.kod,
      nama: s.nama,
      x: s.x,
      y: s.y,
      saiz: milik.length / maks,
      tahap: tertua > 30 ? "merah" : milik.length && (kritikal || tertua > 14) ? "kuning" : "hijau",
      nilai: `${milik.length} aduan aktif${kritikal ? ` · ${kritikal} kritikal` : ""}`,
      sub: milik.length ? `tertua ${tertua} hari` : "tiada tunggakan",
    };
  });
}

// Hanya data URL imej dibenarkan dipaparkan (stor boleh diubah oleh aplikasi lain)
export function gambarTiket(t: Tiket, medan: "gambar" | "gambarSiap" = "gambar"): string[] {
  const g = t[medan];
  return Array.isArray(g) ? g.filter((x) => typeof x === "string" && x.startsWith("data:image/")) : [];
}
