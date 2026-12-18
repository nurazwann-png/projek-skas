// Dokumen latihan: kertas cadangan, laporan OPR, surat panggilan dan senarai kehadiran
// dimuat turun sebagai Word (.docx) atau PDF; serta fail kalendar .ics.
// Kertas cadangan dan OPR hanya mengandungi maklumat peringkat kursus (tiada data guru individu).
import { muatTurunDok, type Blok, type Dok, type Format, type GambarDok } from "./dokumen-fail";
import { SEKTOR } from "./jenis";
import { cariFokus, fmtTarikhPanjang, KLUSTER, KM, TERAS, type KodKpm } from "./kpm";
import { jenisBuktiLaporan, kosLatihan, tajukLatihan, urlGambar, type Latihan } from "./latihan";

export type { Format } from "./dokumen-fail";
const RM = (n: number) => `RM ${n.toLocaleString("ms-MY", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const tarikh = (a?: string, b?: string) => (a ? (b && b !== a ? `${fmtTarikhPanjang(a)} hingga ${fmtTarikhPanjang(b)}` : fmtTarikhPanjang(a)) : "Belum ditetapkan");
const p = (t?: string): Blok => ({ j: "p", t: t?.trim() || "–" });
const sektorLabel = (l: Latihan) => SEKTOR.find((s) => s.id === l.sektor)?.label;

function barisKod(kod: KodKpm): [string, string][] {
  const f = cariFokus(kod.fokus), kl = KLUSTER.find((k) => k.id === kod.fokus.slice(0, 2));
  return [
    ["Kluster", kl ? `${kl.id} ${kl.label}` : "–"],
    ["Fokus", f ? `${kod.fokus} ${f.label}` : kod.fokus || "–"],
    ["Elemen kemampanan", kod.km.map((k) => `${k} ${KM[k as keyof typeof KM]?.label || ""}`).join(", ") || "–"],
    ["Teras RPM", kod.teras.map((t) => `${t} ${TERAS[t as keyof typeof TERAS] || ""}`).join("; ") || "–"],
  ];
}

export function dokKertasCadangan(l: Latihan, kod: KodKpm): Dok {
  const k = kosLatihan(l), sektor = sektorLabel(l), tj = tajukLatihan(l);
  return { tajuk: `Kertas Cadangan - ${tj}`, fail: `Kertas Cadangan - ${tj}`, blok: [
    { j: "kepala", jenis: "Kertas Cadangan Program Pembangunan Kompetensi (PPK PPP)", tajuk: tj },
    { j: "h", t: "1. Latar belakang dan justifikasi" },
    p(l.justifikasi || (l.domainNama ? `Latihan ini berdasarkan dapatan analisis keperluan latihan (TNA) bagi keperluan ${l.domainNama}.` : "")),
    ...(l.kpmAuto?.sebab && !l.kpmManual ? [{ j: "p", kecil: true, t: [{ t: "Justifikasi kod KPM: ", b: true }, { t: l.kpmAuto.sebab }] } as Blok] : []),
    { j: "h", t: "2. Objektif dan sasaran" },
    { j: "kv", b: [["Sasaran", l.sasaran], ["Output", l.output], ["Outcome", l.outcome], ["Impak", l.impak]] },
    { j: "h", t: "3. Klasifikasi" },
    { j: "kv", b: [["Keperluan latihan", l.domainNama || "Latihan sektor (di luar dapatan analisis)"], ...barisKod(kod), ["Kaedah 3P · peringkat · jenis PK", [l.kaedah, l.peringkat, l.jenisPk].filter(Boolean).join(" · ")], ["Status peruntukan", l.status]] },
    { j: "h", t: "4. Butiran pelaksanaan" },
    { j: "kv", b: [["Tarikh", tarikh(l.tarikh, l.tarikhTamat)], ["Tempat", l.tempat], ["Fasilitator", l.fasilitator], ["Bilangan peserta", l.peserta ? `${l.peserta} orang${l.kapasiti ? ` (${Math.ceil(l.peserta / l.kapasiti)} kumpulan)` : ""}` : ""], ["Jam latihan", l.jam ? `${l.jam} jam` : ""], ["Sektor penganjur", sektor], ["Pegawai bertanggungjawab", l.pemilikNama]] },
    { j: "h", t: "5. Anggaran kos" },
    { j: "grid", kepala: ["Objek sebagai", "Butiran", "Jumlah"], lebar: [30, 48, 22], baris: [
      ["OS21 (perjalanan dan sara hidup)", l.os21 ? `${RM(l.os21)} seorang × ${l.peserta || 0} peserta` : "–", RM(k.os21)],
      ["OS29 (perkhidmatan)", [l.os29Makan && `Makan minum ${RM(l.os29Makan)} seorang sehari`, l.os29Pakej && `Pakej ${RM(l.os29Pakej)} seorang`, l.os29Lain && `${l.perkhidmatanLain || "Lain-lain"} ${RM(l.os29Lain)}`].filter(Boolean).join("; ") || "–", RM(k.os29)],
    ], jumlah: ["Jumlah keseluruhan", "", RM(k.jumlah)] },
    { j: "ttd", k: [
      [{ t: "Disediakan oleh:\n" }, { t: l.pemilikNama, b: true }, { t: sektor ? `\n${sektor}` : "" }],
      [{ t: "Disemak oleh:\n\nAdmin Analisis PPK" }],
      [{ t: "Diluluskan oleh:\n\nPegawai Pendidikan Daerah Dalat" }],
    ] },
  ] };
}

export function dokOpr(l: Latihan, gambar: GambarDok[] = []): Dok {
  const r = l.laporan || {}, o = r.opr;
  if (!o) throw new Error("Laporan OPR belum dijana.");
  const tj = tajukLatihan(l), sektor = sektorLabel(l);
  const kad = r.hadir && l.peserta ? ` (${Math.round((r.hadir / l.peserta) * 100)}% daripada ${l.peserta} dirancang)` : "";
  return { tajuk: `OPR - ${tj}`, fail: `OPR - ${tj}`, padat: true, blok: [
    { j: "kepala", jenis: "Laporan Satu Muka Surat (One Page Report)", tajuk: tj },
    { j: "kv", b: [["Tarikh", tarikh(r.tarikhSebenar, r.tarikhTamatSebenar)], ["Tempat", l.tempat], ["Peserta hadir", r.hadir ? `${r.hadir} orang${kad}` : ""], ["Fasilitator", l.fasilitator], ["Kos sebenar", r.kos ? RM(r.kos) : ""], ["Penganjur", `${l.pemilikNama}${sektor ? `, ${sektor}` : ""}`]] },
    { j: "h", t: "Ringkasan" }, p(o.ringkasan),
    { j: "h", t: "Objektif" }, { j: "senarai", y: o.objektif },
    { j: "h", t: "Pencapaian dan dapatan" }, { j: "senarai", y: o.pencapaian },
    { j: "h", t: "Isu dan cabaran" }, { j: "senarai", y: o.isu },
    { j: "h", t: "Cadangan dan tindakan susulan" }, { j: "senarai", y: o.cadangan },
    ...(gambar.length ? [{ j: "h", t: "Gambar aktiviti" } as Blok, { j: "gambar", g: gambar } as Blok] : []),
    { j: "p", kecil: true, atas: 200, t: `Bukti: ${jenisBuktiLaporan(r).join(", ") || "–"}${r.bukti ? ` · ${r.bukti}` : ""}` },
    { j: "ttd", k: [[{ t: "Disediakan oleh:\n" }, { t: l.pemilikNama, b: true }], [{ t: "Disemak oleh:\n\nAdmin Analisis PPK" }], [{ t: "Tarikh:" }]] },
  ] };
}

export const muatTurunKertasCadangan = (l: Latihan, kod: KodKpm, f: Format) => muatTurunDok(dokKertasCadangan(l, kod), f);
export const dokOprPenuh = async (l: Latihan) => dokOpr(l, await muatGambar(l)); // termasuk gambar aktiviti
export async function muatTurunOpr(l: Latihan, f: Format) {
  return muatTurunDok(await dokOprPenuh(l), f);
}

// Muat 4 gambar pertama laporan sebagai data URL (untuk dibenam dalam Word/PDF)
async function muatGambar(l: Latihan): Promise<GambarDok[]> {
  const senarai = (l.laporan?.gambar || []).slice(0, 4);
  const hasil = await Promise.all(senarai.map(async (g): Promise<GambarDok | null> => {
    const r = await fetch(urlGambar(l.id, g.id));
    if (!r.ok) return null;
    const blob = await r.blob();
    const data = await new Promise<string>((ok, gagal) => { const fr = new FileReader(); fr.onload = () => ok(String(fr.result)); fr.onerror = gagal; fr.readAsDataURL(blob); });
    const bmp = await createImageBitmap(blob);
    const ukuran = { w: bmp.width, h: bmp.height };
    bmp.close();
    return { data, ...ukuran, kapsyen: g.kapsyen?.trim() || undefined };
  }));
  return hasil.filter((x): x is GambarDok => !!x);
}

// Fail kalendar (.ics): acara sepanjang hari bagi tarikh latihan
export function muatTurunIcs(l: Latihan) {
  if (!l.tarikh) throw new Error("Tarikh latihan belum ditetapkan.");
  const d = (t: string) => t.replace(/-/g, "");
  const hariSelepas = (t: string) => { const x = new Date(`${t}T00:00:00Z`); x.setUTCDate(x.getUTCDate() + 1); return x.toISOString().slice(0, 10); };
  const esc = (s: string) => s.replace(/[\\;,]/g, (c) => `\\${c}`).replace(/\n/g, "\\n");
  const cap = new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d+/, "");
  const ics = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//PPD Dalat//Analisis PPK//MS", "CALSCALE:GREGORIAN", "BEGIN:VEVENT",
    `UID:${l.id}@ppk.ppd-dalat`, `DTSTAMP:${cap}`, `DTSTART;VALUE=DATE:${d(l.tarikh)}`, `DTEND;VALUE=DATE:${d(hariSelepas(l.tarikhTamat || l.tarikh))}`,
    `SUMMARY:${esc(tajukLatihan(l))}`, `LOCATION:${esc(l.tempat || "")}`,
    `DESCRIPTION:${esc([`Penganjur: ${l.pemilikNama}`, l.fasilitator && `Fasilitator: ${l.fasilitator}`, l.peserta && `Peserta: ${l.peserta} orang`].filter(Boolean).join("\n"))}`,
    "END:VEVENT", "END:VCALENDAR"].join("\r\n");
  const url = URL.createObjectURL(new Blob([ics], { type: "text/calendar;charset=utf-8" }));
  const a = Object.assign(document.createElement("a"), { href: url, download: `${tajukLatihan(l).slice(0, 60).replace(/[^\w\- ]+/g, "").trim() || "latihan"}.ics` });
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/* ── Peserta (PDPA) ── */
export interface KumpulanSekolah { kod: string; sekolah: string; bil: number; nama?: string[] }

// Surat panggilan bagi setiap sekolah (dijana di peranti Admin; nama tidak disimpan di pelayan).
// Bahasa neutral: "dicalonkan", tanpa menyebut skor atau label keperluan.
export function muatTurunSuratPanggilan(l: Latihan, kumpulan: KumpulanSekolah[], sertaNama: boolean, f: Format) {
  const tj = tajukLatihan(l), hari = tarikh(l.tarikh, l.tarikhTamat);
  const blok: Blok[] = kumpulan.flatMap((k, i): Blok[] => {
    const lampir = sertaNama && !!k.nama?.length;
    return [
      ...(i ? [{ j: "halaman" } as Blok] : []),
      ...(lampir ? [{ j: "sulit" } as Blok] : []),
      { j: "kepala" },
      { j: "p", t: "Ruj. Kami: ..............................\nTarikh: ..............................", kanan: true },
      { j: "p", atas: 200, t: [{ t: "Guru Besar / Pengetua\n" }, { t: k.sekolah, b: true }, { t: k.kod ? ` (${k.kod})` : "" }] },
      { j: "p", atas: 200, t: "Tuan/Puan," },
      { j: "p", atas: 160, t: [{ t: `PANGGILAN MENGHADIRI ${tj.toUpperCase()}`, b: true }] },
      { j: "p", atas: 160, t: "Dengan hormatnya perkara di atas adalah dirujuk." },
      { j: "p", atas: 120, t: "2.  Pejabat Pendidikan Daerah Dalat akan melaksanakan program pembangunan kompetensi seperti berikut:" },
      { j: "kv", b: [["Tarikh", hari], ["Tempat", l.tempat || "Akan dimaklumkan"], ["Fasilitator", l.fasilitator || "–"]] },
      { j: "p", atas: 120, t: [{ t: "3.  Sehubungan itu, pihak tuan/puan dimohon untuk melepaskan " }, { t: `${k.bil} orang guru`, b: true }, { t: ` bagi menghadiri program ini.${lampir ? " Senarai guru yang dicalonkan dilampirkan. Tuan/puan boleh menggantikan calon mengikut keperluan dan kelapangan sekolah, dan memaklumkan perubahan kepada pegawai penyelaras." : " Tuan/puan dimohon menamakan guru yang berkaitan dan memaklumkannya kepada pegawai penyelaras."}` }] },
      { j: "p", atas: 120, t: [{ t: "4.  Sebarang pertanyaan boleh diajukan kepada pegawai penyelaras, " }, { t: l.pemilikNama, b: true }, { t: "." }] },
      { j: "p", atas: 160, t: "Sekian, terima kasih." },
      { j: "p", atas: 700, t: "..............................................\n(Pegawai Pendidikan Daerah Dalat)" },
      ...(lampir ? [
        { j: "h", t: "Lampiran: Guru yang dicalonkan" } as Blok,
        { j: "grid", kepala: ["Bil.", "Nama"], lebar: [10, 90], baris: k.nama!.map((n, x) => [String(x + 1), n]) } as Blok,
        { j: "p", kecil: true, t: "Maklumat ini untuk tujuan program di atas sahaja dan tidak boleh diedarkan." } as Blok,
      ] : []),
    ];
  });
  return muatTurunDok({ tajuk: `Surat Panggilan - ${tj}`, fail: `Surat Panggilan - ${tj}`, blok }, f);
}

// Senarai peserta / kehadiran (pilihan B): SULIT, dengan nama pencetak dan masa
export function muatTurunSenaraiPeserta(l: Latihan, senarai: { nama: string; sekolah: string }[], oleh: string, f: Format) {
  const tj = tajukLatihan(l);
  return muatTurunDok({ tajuk: `Senarai Kehadiran - ${tj}`, fail: `Senarai Kehadiran - ${tj}`, blok: [
    { j: "sulit" },
    { j: "kepala", jenis: "Senarai Kehadiran Peserta", tajuk: tj },
    { j: "kv", b: [["Tarikh", tarikh(l.tarikh, l.tarikhTamat)], ["Tempat", l.tempat], ["Penyelaras", l.pemilikNama]] },
    { j: "grid", kepala: ["Bil.", "Nama", "Sekolah", "Tandatangan"], lebar: [8, 40, 32, 20], baris: senarai.map((x, i) => [String(i + 1), x.nama, x.sekolah, " "]) },
    { j: "p", kecil: true, atas: 160, t: `Dijana oleh ${oleh} pada ${new Date().toLocaleString("ms-MY")}. Untuk tujuan latihan ini sahaja. Jangan edarkan; musnahkan atau simpan dalam fail sulit jabatan selepas digunakan.` },
  ] }, f);
}
