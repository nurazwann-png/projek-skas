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
  {
    name: "senarai_latihan",
    description:
      "Senarai latihan yang dirancang dalam Latihan Saya: latihan pegawai sendiri dan latihan yang telah dihantar oleh pegawai lain dalam sektor yang sama. Peringkat kursus sahaja (tajuk, domain, status, tarikh, bilangan peserta, kos). Guna sebelum mencadangkan latihan baharu supaya tiada pertindihan.",
    input_schema: { type: "object", properties: {}, additionalProperties: false },
  },
  {
    name: "isi_draf_latihan",
    description:
      "Cipta SATU DRAF latihan dalam Latihan Saya atas nama pegawai, apabila pegawai meminta Ejen merancang atau mengisi latihan. Draf tidak dihantar kepada Admin; pegawai menyemak dan menghantarnya sendiri. Jika domain diberi, sistem mengisi kaedah 3P, peringkat, jenis PK, tajuk format JPN dan bilangan peserta daripada analisis; medan yang anda beri menggantikan cadangan itu. Tarikh pelaksanaan mesti dalam April hingga Julai 2027 (format YYYY-MM-DD).",
    input_schema: {
      type: "object",
      properties: {
        domain: { type: "string", description: "Nama domain latihan seperti dalam ringkasan_sektor. Kosongkan untuk latihan di luar dapatan analisis (perlu justifikasi)." },
        tajuk: { type: "string", description: "Tajuk PPK yang mengandungi kompetensi dan intervensi (pilihan jika domain diberi)" },
        kaedah: { type: "string", enum: ["Pendidikan", "Pendedahan", "Pengalaman"] },
        peringkat: { type: "string", enum: ["Pendedahan", "Penerapan", "Pembangunan", "Peningkatan", "Pengukuhan"] },
        jenisPk: { type: "string", enum: ["Pengayaan", "Pemulihan", "Bimbingan", "Pendidikan", "Pemantapan", "Pembangunan"] },
        tarikhMula: { type: "string", description: "YYYY-MM-DD" },
        tarikhTamat: { type: "string", description: "YYYY-MM-DD" },
        tempat: { type: "string" },
        fasilitator: { type: "string" },
        peserta: { type: "integer", minimum: 1, maximum: 2000 },
        justifikasi: { type: "string" },
        sasaran: { type: "string", description: "Sasaran peserta" },
      },
      additionalProperties: false,
    },
  },
] as const;

export type NamaAlat = (typeof ALAT_EJEN)[number]["name"];
