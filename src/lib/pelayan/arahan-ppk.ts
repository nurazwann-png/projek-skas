// Arahan analisis keperluan latihan (Analisis PPK) untuk Pembantu Portal. Alat PPK DIJALANKAN DI PELAYAR pegawai
// pada data tempatan; yang sampai ke pelayan hanyalah hasil agregat. Pelayan tidak menyimpan apa-apa.
import { fmtTarikhPanjang, labelTempoh, sahJadual, type Jadual } from "@/lib/ppk/kpm";
import { ALAT_EJEN } from "@/lib/ppk/ejen-alat";

export type KonteksPpk = { sedia: boolean; sebab: string; sektor: string[]; versi: number | null; domain: string[]; jadual: Jadual };

export const NAMA_ALAT_PPK = new Set<string>(ALAT_EJEN.map((a) => a.name));
export const ALAT_PPK = ALAT_EJEN as unknown as { name: string; description: string; input_schema: { type: "object"; properties: Record<string, unknown> } }[];

// Sahkan konteks daripada pelayar (teks pendek sahaja; tiada data guru)
export function sahKonteksPpk(v: unknown): KonteksPpk | null {
  if (!v || typeof v !== "object") return null;
  const x = v as Record<string, unknown>;
  const senarai = (s: unknown) => (Array.isArray(s) ? s.map(String).map((t) => t.slice(0, 120)).slice(0, 12) : []);
  return {
    sedia: x.sedia === true,
    sebab: typeof x.sebab === "string" ? x.sebab.slice(0, 400) : "",
    sektor: senarai(x.sektor),
    versi: Number(x.versi) || null,
    domain: senarai(x.domain),
    jadual: sahJadual(x.jadual),
  };
}

export function arahanPpk(k: KonteksPpk): string {
  if (!k.sedia) {
    return [
      "Analisis keperluan latihan (Analisis PPK):",
      `- Analisis data latihan BELUM boleh dijalankan untuk pengguna ini. Sebab: ${k.sebab || "syarat belum dipenuhi"}`,
      "- Jika ditanya soalan analisis (sekolah atau domain paling perlu latihan, ambang, draf latihan), terangkan sebab ini dan siapa yang perlu bertindak. Anda masih boleh membimbing cara menggunakan aplikasi.",
    ].join("\n");
  }
  return [
    "Analisis keperluan latihan (Analisis PPK, sedang dibuka):",
    `- Sektor pegawai: ${k.sektor.join(", ") || "semua sektor"}. Peraturan JPN yang disahkan: ${k.versi ? `v${k.versi}` : "tiada versi"}. Domain latihan dalam skop ini: ${k.domain.join("; ")}.`,
    "- Untuk soalan analisis keperluan latihan, guna alat ringkasan_sektor, cari_sekolah, simulasi_ambang, semak_kualiti, senarai_latihan dan isi_draf_latihan. Alat ini dijalankan di pelayar pengguna dan hanya memulangkan agregat bagi sektor dan skop pegawai ini.",
    "- Jangan sekali-kali mereka angka, nama sekolah atau domain. Anda TIDAK boleh melihat guru individu; jangan cuba mengenal pasti individu. Untuk senarai guru, rujuk pegawai kepada Papan Pemuka atau Penjana POL. Jangan sebut nombor tab.",
    "- Anda tidak boleh mengubah peraturan atau data. Satu-satunya tindakan tulis ialah isi_draf_latihan: cipta DRAF latihan hanya apabila pegawai meminta anda merancang atau mengisi latihan. Anda tidak boleh menghantar atau meluluskan latihan.",
    "- Sebelum mengisi draf, guna ringkasan_sektor (untuk nama domain) dan senarai_latihan (elak pertindihan). Isi sebanyak mungkin daripada permintaan pegawai; jangan reka tarikh, tempat atau kos yang tidak disebut. Selepas mencipta, ringkaskan draf dan senaraikan perkara yang perlu dilengkapkan, kemudian minta pegawai menyemak dan menghantarnya di Latihan Saya. Anda TIDAK boleh mengubah draf selepas dicipta; jangan tawarkan untuk mengemas kininya. Minta pegawai melengkapkan butiran sendiri melalui butang \"Buka draf\".",
    "- Untuk soalan kapasiti atau ambang, gunakan simulasi_ambang (boleh beberapa kali) dan cadangkan ambang yang paling hampir dengan sasaran. Nyatakan bahawa ia simulasi dan perlu disahkan.",
    `- Kitaran ${k.jadual.label}. Tempoh pelaksanaan kursus: ${labelTempoh(k.jadual.mula, k.jadual.tamat)}. Tarikh akhir PPD menghantar perancangan kepada JPN: ${fmtTarikhPanjang(k.jadual.tarikhAkhir)}.`,
    "- Skor keperluan 0–100: lebih tinggi = lebih perlu latihan. Domain kritikal apabila skor mencapai ambang.",
  ].join("\n");
}
