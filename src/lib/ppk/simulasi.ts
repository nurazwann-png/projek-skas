// Set data simulasi (rekaan, deterministik) untuk menguji Analisis PPK tanpa data sebenar.
// Bentuk lajur sama dengan SET_DATA (jenis.ts) supaya boleh dijadikan templat fail.
import type { Baris, DataSet } from "./jenis";

function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const NAMA_A = ["Ahmad", "Siti Aminah", "Mohd Faizal", "Nurul Huda", "Awang Rosli", "Dayang Salmah", "Jimbun", "Melissa", "Wong Mei Ling", "Lau Kah Hui", "Hasnah", "Rizal", "Norazlina", "Abang Zainal", "Ting Siew Ping", "Fatimah", "Kamarul", "Rosnah", "Ling Wei Jie", "Suraya"];
const NAMA_B = ["Abdullah", "Jamil", "Bujang", "Osman", "Hamdan", "Morshidi", "anak Ugak", "anak Jugah", "Sahari", "Ismail", "Tuah", "Matusin"];
const SUBJEK_R = [["Bahasa Melayu", "Bahasa"], ["Bahasa Inggeris", "Bahasa"], ["Matematik", "Sains & Matematik"], ["Sains", "Sains & Matematik"], ["Pendidikan Islam", "Kemanusiaan"], ["Sejarah", "Kemanusiaan"], ["Pendidikan Jasmani", "Kemanusiaan"]];
const SUBJEK_M = [["Bahasa Melayu", "Bahasa"], ["Bahasa Inggeris", "Bahasa"], ["Matematik", "Sains & Matematik"], ["Sains", "Sains & Matematik"], ["Fizik", "Sains & Matematik"], ["Kimia", "Sains & Matematik"], ["Biologi", "Sains & Matematik"], ["Sejarah", "Kemanusiaan"], ["Pendidikan Islam", "Kemanusiaan"], ["Prinsip Perakaunan", "Teknik & Vokasional"]];
const ULASAN_LEMAH = [
  "PdPc berpusatkan guru; penglibatan murid rendah dan banyak syarahan.",
  "Pengurusan masa kurang berkesan, aktiviti penutup tidak sempat dijalankan.",
  "Soalan aras rendah sahaja; belum menerapkan soalan KBAT.",
  "Kawalan kelas lemah, murid bising semasa aktiviti kumpulan.",
  "Tiada semakan kefahaman dan maklum balas kepada murid semasa PdPc.",
  "Bahan bantu mengajar terhad; belum memanfaatkan teknologi.",
  "Aktiviti tidak dibezakan mengikut keupayaan berbeza murid; murid lemah ketinggalan.",
  "Penggunaan istilah Bahasa Inggeris dalam kelas DLP belum konsisten.",
];
const ULASAN_BAIK = ["PdPc teratur dengan penglibatan murid yang aktif.", "Penyoalan berkesan dan maklum balas segera kepada murid.", "Aktiviti berpusatkan murid dan pengurusan masa baik.", ""];

export function janaSimulasi(sekolah: { kod: string; nama: string }[]): DataSet {
  const r = rng(20261201);
  const pilih = <T,>(a: T[]) => a[Math.floor(r() * a.length)];
  const julat = (a: number, b: number) => a + r() * (b - a);
  const had = (v: number, lo = 0, hi = 100) => Math.max(lo, Math.min(hi, Math.round(v)));
  const s = (v: number) => String(v);
  const pdpc: Baris[] = [], sskd: Baris[] = [], skas4: Baris[] = [], skas5: Baris[] = [], skas541: Baris[] = [], skas542: Baris[] = [], spm: Baris[] = [], pbd: Baris[] = [], updlp: Baris[] = [];
  const PERINGKAT = ["Daerah", "Daerah", "Daerah", "Negeri", "Bahagian", "Kebangsaan", "Antarabangsa", "Sekolah"];
  const PROG_GURU = ["Anugerah Guru Inovatif", "Pertandingan Inovasi PdP", "Anugerah Kualiti Guru", "Konvensyen Kajian Tindakan", "Pertandingan Video Pengajaran"];
  const PROG_SEK = ["Pertandingan Robotik", "Kejohanan Olahraga MSSD", "Pertandingan Pidato", "Anugerah Sekolah Lestari", "Pertandingan Kuiz Sejarah"];
  let n = 0;
  for (const sk of sekolah) {
    const menengah = /^(SMK|SM|SBP)\b/.test(sk.nama);
    const asas = julat(55, 82); // kualiti sekolah
    const dlpSekolah = r() < 0.45;
    const std4 = [1, 2, 3, 4, 5, 6].map(() => had(asas + julat(-8, 8)));
    skas4.push({ Kod_Sekolah: sk.kod, ...Object.fromEntries(std4.map((v, i) => [`Std4_${i + 1}`, s(v)])) });
    const std5 = [had(asas + julat(-10, 8)), had(asas + julat(-15, 12)), had(asas + julat(-18, 10)), had(asas + julat(-12, 12))];
    skas5.push({ Kod_Sekolah: sk.kod, Std5_1: s(std5[0]), Std5_2: s(std5[1]), Std5_3: s(std5[2]), Std5_4: s(std5[3]) });
    for (let j = 0, n = Math.round(julat(0, asas > 70 ? 7 : 4)); j < n; j++) skas542.push({ Kod_Sekolah: sk.kod, Program: `${pilih(PROG_SEK)} 2026`, Peringkat: pilih(PERINGKAT), Tahap: pilih(["Tempat Pertama", "Tempat Kedua", "Saguhati", "Penyertaan"]) });
    const subjek = menengah ? SUBJEK_M : SUBJEK_R;
    if (menengah) for (const [sj] of subjek) {
      const cem = had(asas - 45 + julat(-8, 10), 2, 60);
      spm.push({ Kod_Sekolah: sk.kod, Subjek: sj, GPMP: (8.5 - asas / 15 + julat(-0.5, 0.5)).toFixed(2), Peratus_Lulus: s(had(asas + 15 + julat(-8, 6))), Peratus_Cemerlang: s(cem) });
    }
    const bilGuru = menengah ? Math.round(julat(28, 45)) : Math.round(julat(9, 22));
    for (let i = 0; i < bilGuru; i++) {
      const id = `G${String(++n).padStart(4, "0")}`;
      const [sj, panitia] = pilih(subjek);
      const skor = had(asas + julat(-22, 18));
      const peranan = [r() < 0.35 ? "Guru Kelas" : "", r() < 0.12 ? "Guru Disiplin" : "", r() < 0.3 ? "Penasihat Kokurikulum" : ""].filter(Boolean).join("; ");
      pdpc.push({ ID_Guru: id, Nama_Guru: `${pilih(NAMA_A)} ${pilih(NAMA_B)}`.toUpperCase(), Kod_Sekolah: sk.kod, Panitia: panitia, Subjek: sj, Peranan: peranan, Skor_PdPc: s(skor), Ulasan_Pencerap: skor < 60 ? pilih(ULASAN_LEMAH) : skor < 70 && r() < 0.5 ? pilih(ULASAN_LEMAH) : pilih(ULASAN_BAIK) });
      // Penilaian kendiri lazimnya lebih tinggi daripada pencerapan
      if (r() < skor / 140) for (let j = 0, n = 1 + Math.floor(r() * 3); j < n; j++) skas541.push({ ID_Guru: id, Kod_Sekolah: sk.kod, Program: `${pilih(PROG_GURU)} 2026`, Peringkat: pilih(PERINGKAT), Tahap: pilih(["Tempat Pertama", "Tempat Kedua", "Tempat Ketiga", "Penyertaan"]) });
      const kendiri = skor + julat(0, 22);
      sskd.push({ ID_Guru: id, Kod_Sekolah: sk.kod, SGM_D1: s(had(kendiri + julat(-5, 5))), SGM_D2: s(had(kendiri + julat(-5, 5))), SGM_D3: s(had(kendiri + julat(-5, 5))), SGM_D4: s(had(kendiri + julat(-5, 5))) });
      const murid = Math.round(julat(22, 34));
      const condong = julat(-0.15, 0.35); // inflasi TP
      const w = [0.06, 0.12, 0.24, 0.28, 0.2 + condong / 2, 0.1 + condong / 2].map((x) => Math.max(0.01, x));
      const jw = w.reduce((a, x) => a + x, 0);
      const tp = w.map((x) => Math.round((x / jw) * murid));
      pbd.push({ ID_Guru: id, Kod_Sekolah: sk.kod, Subjek: sj, ...Object.fromEntries(tp.map((v, k) => [`TP${k + 1}`, s(v)])) });
      if (dlpSekolah && (sj === "Matematik" || sj === "Sains")) updlp.push({ ID_Guru: id, Kod_Sekolah: sk.kod, Subjek_DLP: sj, Peratus_Menguasai: s(had(skor - 8 + julat(-15, 12))) });
    }
  }
  const sim = (baris: Baris[]) => ({ baris, sumber: "simulasi" as const });
  return { pdpc: sim(pdpc), sskd: sim(sskd), skas4: sim(skas4), skas5: sim(skas5), skas541: sim(skas541), skas542: sim(skas542), spm: sim(spm), pbd: sim(pbd), updlp: sim(updlp) };
}
