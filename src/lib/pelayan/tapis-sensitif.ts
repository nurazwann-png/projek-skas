// Penapis terakhir jawapan Pembantu AI: walaupun arahan sistem melarang, jawapan disemak sekali lagi di pelayan
// supaya maklumat peribadi atau rahsia tidak terlepas (contohnya disalin daripada mesej pengguna atau data alat).

const POLA: [RegExp, string][] = [
  // No. MyKad: 900101-13-5678 atau 900101135678
  [/\b\d{6}-?\d{2}-?\d{4}\b/g, "[No. KP dilindungi]"],
  // Alamat emel
  [/\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g, "[emel dilindungi]"],
  // Nombor telefon Malaysia (01x-xxx xxxx, +60..., 08x-xxxxxx)
  [/(?<![\w.])(?:\+?6)?0\d{1,2}[-\s]?\d{3,4}[-\s]?\d{4}\b/g, "[telefon dilindungi]"],
  // Kunci API / token
  [/\b(?:sk-ant-[\w-]{8,}|AIza[\w-]{20,}|ghp_[\w]{20,}|ya29\.[\w.-]{20,}|eyJ[\w-]{10,}\.[\w-]{10,}\.[\w-]{10,})/g, "[kunci dilindungi]"],
];

export function tapisSensitif(teks: string): { teks: string; ditapis: number } {
  let ditapis = 0;
  for (const [re, ganti] of POLA) {
    teks = teks.replace(re, () => {
      ditapis++;
      return ganti;
    });
  }
  return { teks, ditapis };
}
