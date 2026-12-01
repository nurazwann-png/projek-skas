// Takrif alat Ejen PPK (Fasa 1: baca sahaja). Dikongsi oleh pelayan (dihantar kepada Claude) dan pelayar
// (yang MENJALANKAN alat pada data tempatan). Alat hanya memulangkan agregat: tiada ID, nama atau skor individu.

export const MIN_KUMPULAN = 5; // sekolah dengan kurang daripada 5 guru digabungkan supaya individu tidak dikenal pasti

export const ALAT_EJEN = [
  {
    name: "ringkasan_sektor",
    description:
      "Ringkasan analisis keperluan latihan bagi sektor pegawai: versi peraturan, bilangan guru dan sekolah, guru berkeperluan kritikal, bilangan kritikal setiap domain latihan (dengan ambang dan cadangan kursus), sekolah berkeperluan tinggi, dan bilangan isyarat diagnosis silang. Guna dahulu untuk gambaran keseluruhan.",
    input_schema: { type: "object", properties: {}, additionalProperties: false },
  },
  {
    name: "cari_sekolah",
    description:
      "Senarai sekolah (atau panitia) mengikut keperluan latihan, agregat sahaja. Boleh ditapis kepada satu domain latihan. Sekolah dengan kurang daripada 5 guru dianalisis digabungkan.",
    input_schema: {
      type: "object",
      properties: {
        domain: { type: "string", description: "Nama domain latihan seperti dalam ringkasan_sektor (pilihan; tanpa ini, ikut peratus guru kritikal keseluruhan)" },
        pecahan: { type: "string", enum: ["sekolah", "panitia"], description: "Kumpulkan ikut sekolah (lalai) atau panitia" },
        had: { type: "integer", minimum: 1, maximum: 30, description: "Bilangan baris maksimum (lalai 10)" },
      },
      additionalProperties: false,
    },
  },
  {
    name: "simulasi_ambang",
    description:
      "Simulasi: kira semula bilangan guru kritikal dan tempat kursus jika ambang domain atau ambang sekolah diubah, dibandingkan dengan peraturan semasa. Tidak mengubah peraturan sebenar. Guna untuk menyesuaikan ambang dengan kapasiti latihan.",
    input_schema: {
      type: "object",
      properties: {
        perubahan: {
          type: "array",
          description: "Senarai perubahan ambang domain",
          items: { type: "object", properties: { domain: { type: "string" }, ambang: { type: "number", minimum: 0, maximum: 100 } }, required: ["domain", "ambang"] },
        },
        ambangSekolah: { type: "number", minimum: 0, maximum: 100, description: "Ambang % guru kritikal untuk sekolah berkeperluan tinggi (pilihan)" },
      },
      additionalProperties: false,
    },
  },
  {
    name: "semak_kualiti",
    description: "Semakan kualiti data yang dimuat naik (pendua, nilai luar julat, sel kosong, guru tiada dalam set lain) dan laporan pemautan setiap set data. Tiada contoh rekod individu.",
    input_schema: { type: "object", properties: {}, additionalProperties: false },
  },
] as const;

export type NamaAlat = (typeof ALAT_EJEN)[number]["name"];
