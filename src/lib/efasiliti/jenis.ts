// Jenis data e-Fasiliti. Bentuk tiket MESTI sama dengan public/assets/ppd-data.js kerana stor (localStorage)
// dikongsi dengan aplikasi HTML asal sepanjang tempoh penghijrahan ke React.
import type { Amaran, Pengguna, PerananApp, SekolahInduk } from "@/lib/portal/stor";

// "Menunggu Pengesahan": kerja siap menurut PPD, menunggu sekolah mengesahkan (atau membuka semula)
export const STATUS = ["Baru", "Disemak PJ", "Lulus Bajet", "Dalam Kerja", "Menunggu Pengesahan", "Selesai", "Ditolak"] as const;
export type StatusTiket = (typeof STATUS)[number];

export const KEUTAMAAN = ["Kritikal", "Tinggi", "Sederhana", "Rendah"] as const;
export type Keutamaan = (typeof KEUTAMAAN)[number];

export const KATEGORI = ["Elektrik", "Paip & Sanitasi", "Bumbung", "Struktur & Pagar", "Cat & Kemasan", "Tandas", "Lain-lain"] as const;

export const MAKS_GAMBAR = 3;
// PPD boleh menutup aduan tanpa pengesahan sekolah selepas tempoh ini (hari)
export const HARI_TUTUP_AUTO = 14;

export interface EntriGarisMasa {
  tarikh: string;
  tindakan: string;
  oleh: string;
  status: StatusTiket;
}

export interface Tiket {
  id: string;
  tajuk: string;
  kategori: string;
  butiran: string;
  sekolah: string;
  kodSekolah?: string;
  zon: string;
  tarikh: string; // YYYY-MM-DD
  pelaporId: string | null;
  status: StatusTiket;
  keutamaan: Keutamaan;
  // Baharu (React): gambar kerosakan sebagai data URL JPEG. Aplikasi asal menulis null.
  gambar?: string[] | null;
  notaPJ: string | null;
  notaPPD: string | null;
  timeline: EntriGarisMasa[];
  // Baharu (aliran kerja bajet & pengesahan). Semua pilihan: tiket lama tidak mempunyainya.
  anggaranKos?: number | null; // RM, anggaran PJ semasa pengesahan aduan
  kosLulus?: number | null; // RM, bajet diluluskan PPD
  kontraktor?: string | null;
  jangkaSiap?: string | null; // YYYY-MM-DD
  tarikhSiap?: string | null; // YYYY-MM-DD, kerja ditanda siap oleh PPD
  gambarSiap?: string[] | null; // gambar selepas pembaikan (dimuat naik sekolah semasa pengesahan)
  pengesahan?: Pengesahan | null;
  bukaSemula?: number; // bilangan kali sekolah membuka semula
}

export interface Pengesahan {
  oleh: string;
  tarikh: string; // cap masa garis masa
  penilaian: number; // 1–5
  ulasan: string;
  auto?: boolean; // ditutup PPD tanpa pengesahan sekolah
}

export interface SekolahPeta extends SekolahInduk {
  x: number;
  y: number;
}

export interface AmaranTiket extends Amaran {
  tiket: string;
}

// Bahagian window.PPDData yang digunakan oleh e-Fasiliti
export interface DataEfasiliti {
  sekolahList(): SekolahPeta[];
  efasiliti: {
    tiket(): Tiket[];
    save(senarai: Tiket[]): boolean;
    bukaHari(t: Tiket): number;
    aktif(t: Tiket): boolean;
  };
  amaranEfasiliti(): AmaranTiket[];
  sekolahUser(u: Pengguna | null): SekolahPeta | null;
}

export interface BorangAduan {
  tajuk: string;
  kategori: string;
  keutamaan: Keutamaan;
  butiran: string;
  gambar: string[];
}

// Admin e-Fasiliti: sah, tolak (PJ); lulus, mula, siap, tutup (PPD). Sekolah: sahkan, buka.
export type TindakanTiket = "sah" | "tolak" | "lulus" | "mula" | "siap" | "tutup" | "sahkan" | "buka";
export interface InputTindakan {
  nota?: string;
  kos?: number;
  kontraktor?: string;
  jangkaSiap?: string;
  penilaian?: number;
  gambar?: string[];
}
export type ModDialog = "lihat" | "semak";
export type JenisMakluman = "ok" | "ralat";

export interface PropPaparan {
  tiket: Tiket[]; // tiket dalam skop peranan pengguna
  data: DataEfasiliti;
  pengguna: Pengguna;
  peranan: PerananApp;
  sekolahSaya: string;
  buka(id: string, mod?: ModDialog): void;
  laksana(id: string, tindakan: TindakanTiket, input?: InputTindakan): boolean;
  makluman(mesej: string, jenis?: JenisMakluman): void;
  cetak(senarai: Tiket[], keterangan: string): void;
}
