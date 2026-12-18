// Agihan Aspek Kepada Pasukan Pelaksana Standard (PPS), Komponen Pengurusan Kami.
// Sumber: Panduan Pelaksanaan SKPM Kualiti@Sekolah Tahun 2026 (Jemaah Nazir):
//  - Bahagian A perkara 5: kriteria penetapan PPS
//  - Jadual 1: cadangan agihan aspek kepada PPS (Standard 1 hingga 3.3)
//  - Bahagian D: senarai aspek (Lampiran, muka surat 76 hingga 80)
// Agihan dijana mengikut peraturan daripada jawatan dan tugas guru; tugas yang tidak dikenali
// boleh dicadangkan oleh AI (hanya teks tugas dihantar, tanpa nama guru).

export interface Aspek { kod: string; nama: string; kumpulan: string; standard: string }

const A = (standard: string, kumpulan: string, senarai: [string, string][]): Aspek[] => senarai.map(([kod, nama]) => ({ kod, nama, kumpulan, standard }));

export const STANDARD: Record<string, { tajuk: string; panduan: string }> = {
  "1": { tajuk: "Standard 1: Kepemimpinan", panduan: "Semua Guru Penolong Kanan (GPK), diketuai GPK Pentadbiran. Libatkan GPK Pendidikan Khas dan GPK Tingkatan 6 jika ada; dapatkan maklumat dan evidens prasekolah daripada guru prasekolah." },
  "2": { tajuk: "Standard 2: Pengurusan Organisasi", panduan: "Berdasarkan kesesuaian tugas yang diketuai oleh GPK: 2.1 pengurus sumber manusia dan LADAP; 2.2 Pegawai Aset; 2.3 pegawai dan AJK kewangan (Pembantu Tadbir Kewangan wajib bagi 2.3.1); 2.4 Guru Perpustakaan dan Media serta penyelaras sumber pendidikan; 2.5 JK persekitaran fizikal dan suasana; 2.6 penyelaras dan AJK perpaduan; 2.7 penyelaras hubungan ibu bapa dan komuniti." },
  "3.1": { tajuk: "Standard 3.1: Pengurusan Kurikulum", panduan: "3.1.1, 3.1.3, 3.1.4: diketuai GPK Pentadbiran (3.1.3 bersama SU Kurikulum; 3.1.4 bersama SU Peperiksaan). 3.1.2: semua Ketua Panitia Mata Pelajaran dan guru berkaitan." },
  "3.2": { tajuk: "Standard 3.2: Pengurusan Kokurikulum", panduan: "Diketuai GPK Kokurikulum; guru penasihat kelab/persatuan, badan beruniform dan sukan/permainan bagi unit masing-masing; SU Kokurikulum, SU Sukan dan penyelaras unit." },
  "3.3": { tajuk: "Standard 3.3: Pengurusan Hal Ehwal Murid", panduan: "3.3.1 hingga 3.3.5: GPK HEM dan SU HEM, bersama guru yang diberi tugas berkaitan. 3.3.6 dan 3.3.7: Guru Bimbingan dan Kaunseling." },
};

export const ASPEK: Aspek[] = [
  ...A("1", "1.1 PGB sebagai Peneraju", [
    ["1.1.1", "PGB menetapkan hala tuju sekolah secara terancang."],
    ["1.1.2", "PGB mengetuai penyediaan Rancangan Pemajuan Sekolah secara terancang dan sistematik."],
    ["1.1.3", "PGB mengetuai pemantauan pengoperasian sekolah secara terancang dan sistematik."],
    ["1.1.4", "PGB menerajui aktiviti instruksional dalam pelaksanaan PdP secara profesional dan terancang."],
    ["1.1.5", "PGB menerajui aktiviti instruksional dalam pelaksanaan pencerapan PdP secara profesional dan terancang."],
    ["1.1.6", "PGB menerajui aktiviti instruksional dalam pelaksanaan pemantauan kemajuan dan pencapaian murid secara sistematik dan terancang."],
    ["1.1.7", "PGB menangani masalah pengoperasian sekolah secara profesional dan terancang."],
  ]),
  ...A("1", "1.2 PGB sebagai Pembimbing", [
    ["1.2.1", "PGB memberi bimbingan kepada guru dan AKP secara profesional dan terancang."],
    ["1.2.2", "PGB memberi bimbingan kepada barisan pemimpin yang diturunkan kuasa secara profesional dan terancang."],
  ]),
  ...A("1", "1.3 PGB sebagai Pendorong", [
    ["1.3.1", "PGB mendorong warga sekolah dengan menjadi suri teladan secara profesional dan terancang."],
    ["1.3.2", "PGB menggalakkan warga sekolah memberi input berkaitan pemajuan sekolah secara profesional dan terancang."],
    ["1.3.3", "PGB menggerakkan warga sekolah dalam melaksanakan tanggungjawab secara terancang."],
  ]),
  ...A("2", "2.1 Pengurusan Sumber Manusia", [["2.1.1", "Sumber manusia diurus secara sistematik dan terancang."], ["2.1.2", "Pembangunan sumber manusia diurus secara terancang."]]),
  ...A("2", "2.2 Pengurusan Aset", [["2.2.1", "Aset alih dan aset tak alih diurus secara sistematik dan terancang."]]),
  ...A("2", "2.3 Pengurusan Kewangan", [["2.3.1", "Kewangan diurus secara sistematik dan terancang."]]),
  ...A("2", "2.4 Pengurusan Sumber Pendidikan", [["2.4.1", "Sumber pendidikan diurus secara sistematik dan terancang."]]),
  ...A("2", "2.5 Iklim", [["2.5.1", "Persekitaran fizikal diselenggara secara sistematik dan terancang."], ["2.5.2", "Suasana yang selesa dan harmoni diwujud dan dikekalkan secara sistematik dan terancang."]]),
  ...A("2", "2.6 Pengurusan Perpaduan", [["2.6.1", "Pemahaman dan penerimaan terhadap kepelbagaian masyarakat Malaysia diurus secara terancang."]]),
  ...A("2", "2.7 Permuafakatan Strategik", [["2.7.1", "Permuafakatan strategik diusahakan secara profesional dan terancang."]]),
  ...A("3.1", "3.1.1 Ketetapan Pelaksanaan Kurikulum", [["3.1.1.1", "Pelaksanaan kurikulum diurus secara sistematik dan terancang."]]),
  ...A("3.1", "3.1.2 Pengurusan Mata Pelajaran", [
    ["3.1.2.1", "Pelaksanaan mata pelajaran diurus secara profesional dan terancang."],
    ["3.1.2.2", "Program peningkatan kualiti pengajaran guru diurus secara terancang."],
    ["3.1.2.3", "Program peningkatan pencapaian murid diurus secara profesional dan terancang."],
    ["3.1.2.4", "Bantuan geran per kapita mata pelajaran dimanfaatkan secara sistematik dan terancang."],
  ]),
  ...A("3.1", "3.1.3 Pengurusan Masa Instruksional", [["3.1.3.1", "Masa pelaksanaan PdP diurus secara sistematik dan terancang."]]),
  ...A("3.1", "3.1.4 Pengurusan Penilaian Murid", [["3.1.4.1", "Peperiksaan dan pentaksiran diurus secara sistematik dan terancang."]]),
  ...A("3.2", "3.2.1 Ketetapan Pelaksanaan Kokurikulum", [["3.2.1.1", "Pelaksanaan kokurikulum diurus secara sistematik dan terancang."]]),
  ...A("3.2", "3.2.2 Pengurusan Kelab/Persatuan", [["3.2.2.1", "Kelab/persatuan diurus secara sistematik dan terancang."]]),
  ...A("3.2", "3.2.3 Pengurusan Badan Beruniform", [["3.2.3.1", "Badan beruniform diurus secara sistematik dan terancang."]]),
  ...A("3.2", "3.2.4 Pengurusan Sukan/Permainan", [["3.2.4.1", "Sukan/permainan diurus secara sistematik dan terancang."]]),
  ...A("3.2", "3.2.5 Pengurusan Program Kecemerlangan Kokurikulum", [["3.2.5.1", "Program kecemerlangan kokurikulum diurus secara profesional dan terancang."]]),
  ...A("3.2", "3.2.6 Pengurusan Sukan Untuk Semua", [["3.2.6.1", "Aktiviti Sukan Untuk Semua diurus secara profesional dan terancang."]]),
  ...A("3.2", "3.2.7 Pengurusan Pentaksiran Kokurikulum", [["3.2.7.1", "Pentaksiran kokurikulum dilaksanakan secara sistematik dan terancang."]]),
  ...A("3.3", "3.3.1 Ketetapan Pelaksanaan Hal Ehwal Murid", [["3.3.1.1", "Pelaksanaan hal ehwal murid diurus secara sistematik dan terancang."]]),
  ...A("3.3", "3.3.2 Pengurusan Disiplin Murid", [["3.3.2.1", "Disiplin murid diurus secara profesional dan terancang."]]),
  ...A("3.3", "3.3.3 Pengurusan Keselamatan Murid", [["3.3.3.1", "Keselamatan murid diurus secara sistematik dan terancang."]]),
  ...A("3.3", "3.3.4 Pengurusan Kesihatan Murid", [["3.3.4.1", "Program dan perkhidmatan kesihatan murid diurus secara sistematik dan terancang."]]),
  ...A("3.3", "3.3.5 Pengurusan Bantuan Pelajaran Murid", [["3.3.5.1", "Bantuan pelajaran murid diurus secara sistematik dan terancang."]]),
  ...A("3.3", "3.3.6 Pengurusan Perkhidmatan Bimbingan dan Kaunseling", [["3.3.6.1", "Perkhidmatan bimbingan dan kaunseling diurus secara profesional dan terancang."]]),
  ...A("3.3", "3.3.7 Pengurusan Pentaksiran Psikometrik", [["3.3.7.1", "Pentaksiran psikometrik diurus secara sistematik dan terancang."]]),
];
export const KOD_ASPEK = new Set(ASPEK.map((a) => a.kod));
const ikut = (awalan: string) => ASPEK.filter((a) => a.kod.startsWith(awalan)).map((a) => a.kod);

export interface GuruPps { id: string; nama: string; jawatan: string }
export interface Tugasan { guru: string; sumber: "peraturan" | "ai" | "manual" | "lengkap"; sebab: string; mp?: string } // mp: mata pelajaran (aspek 3.1.2)
export interface AgihanPps {
  tahun: number;
  guru: GuruPps[];
  agihan: Record<string, Tugasan[]>; // kod aspek -> PPS
  pencerap: string[]; // id guru: PPS Standard 4 (pencerapan PdP)
  pgb: string[]; // id PGB: ketua semua standard, bukan PPS Standard 1 hingga 3
  namaFail?: string;
  peringkat?: "rendah" | "menengah"; besar?: boolean; // Standard 4: dasar pencerap
  oleh?: string; namaOleh?: string; t?: number;
}

const norm = (s: string) => ` ${s.toUpperCase().replace(/[^A-Z0-9()&/ ]+/g, " ").replace(/\s+/g, " ").trim()} `;
// Pecahkan lajur jawatan kepada tugas berasingan (koma, koma bertitik, garis miring berjarak, baris baharu, "dan")
export const pecahTugas = (j: string) => String(j || "").split(/[;\n,|•]+|\s\/\s|\s+-\s+/).map((x) => x.trim()).filter((x) => x.length > 1);

// Peraturan: [corak, aspek, sebab]. Disemak pada setiap tugas guru.
type Peraturan = [RegExp, string[], string];
const GPK = String.raw`(PENOLONG KANAN|GPK|PK)`;
const PERATURAN: Peraturan[] = [
  [new RegExp(`${GPK} (PENTADBIRAN|PENTADBIR|1)\\b`), [...ikut("1."), ...ikut("2."), "3.1.1.1", "3.1.3.1", "3.1.4.1"], "GPK Pentadbiran: mengetuai Standard 1 (semua GPK), Standard 2 dan 3.1.1, 3.1.3, 3.1.4 (Jadual 1)"],
  [new RegExp(`${GPK} (HAL EHWAL MURID|HEM)\\b`), [...ikut("1."), "3.3.1.1", "3.3.2.1", "3.3.3.1", "3.3.4.1", "3.3.5.1"], "GPK HEM: Standard 1 (semua GPK) dan mengetuai 3.3.1 hingga 3.3.5 (Jadual 1)"],
  [new RegExp(`${GPK} (KOKURIKULUM|KOKO|KOK)\\b`), [...ikut("1."), "3.2.1.1", "3.2.5.1", "3.2.6.1", "3.2.7.1"], "GPK Kokurikulum: Standard 1 (semua GPK), 3.2.1, 3.2.5, 3.2.6 dan 3.2.7 (Jadual 1)"],
  [new RegExp(`${GPK} (PETANG|TINGKATAN 6|PRASEKOLAH|PENDIDIKAN KHAS|PPKI|KHAS|ASRAMA|SUKAN)\\b|\\bGPK\\b|\\bPENOLONG KANAN\\b`), ikut("1."), "Guru Penolong Kanan: semua GPK ialah PPS Standard 1 (Jadual 1)"],
  [/ (PEMBANTU TADBIR|PT|PEMBANTU PENTADBIRAN)\b[^]*\bKEWANGAN\b| PT KEWANGAN | (SETIAUSAHA|SU) KEWANGAN | KERANI KEWANGAN | (AJK|JK|JAWATANKUASA) (PENGURUSAN )?KEWANGAN /, ["2.3.1"], "Kewangan: Pembantu Tadbir (Kewangan) hendaklah menjadi PPS aspek 2.3.1 (perkara 5(a)(vii))"],
  [/ PEMBANTU TADBIR /, ["2.3.1"], "Pembantu Tadbir: salah seorang PPS aspek 2.3.1 (perkara 5(a)(vii))"],
  [/ (ASET|HARTA|STOR|INVENTORI|PENYELENGGARAAN|PEGAWAI ASET) /, ["2.2.1"], "Pengurusan aset alih dan tak alih (2.2.1)"],
  [/ (LADAP|LDP|PERKEMBANGAN STAF|PEMBANGUNAN STAF|PLC|SPLKPM|LATIHAN DALAM PERKHIDMATAN|MYKOMPETENSI) /, ["2.1.2"], "Pembangunan sumber manusia (2.1.2)"],
  [/ (SUMBER MANUSIA|PERJAWATAN|DATA GURU|REKOD PERKHIDMATAN|HRMIS|SKT|LNPT|SU PENTADBIRAN|SETIAUSAHA PENTADBIRAN|PERSONEL) /, ["2.1.1"], "Pengurusan sumber manusia (2.1.1)"],
  [/ (PUSAT SUMBER|PSS|NILAM|PERPUSTAKAAN|PERPUSTAKAAN DAN MEDIA|GPM|PUSAT MEDIA|MEDIA PENDIDIKAN|TMK|ICT|MAKMAL KOMPUTER|DELIMA|TEKNOLOGI MAKLUMAT|SUMBER PENDIDIKAN|BUKU TEKS|SPBT) /, ["2.4.1"], "Sumber pendidikan (2.4.1)"],
  [/ (KEBERSIHAN|KECERIAAN|LANSKAP|PERSEKITARAN|BANGUNAN|3K|SEKOLAH LESTARI|EKO SEKOLAH) /, ["2.5.1"], "Persekitaran fizikal (2.5.1)"],
  [/ (KEBAJIKAN GURU|KELAB GURU|KELAB KEBAJIKAN|PERSATUAN GURU|BUDAYA KERJA|IKLIM|SUASANA) /, ["2.5.2"], "Suasana selesa dan harmoni (2.5.2)"],
  [/ (PERPADUAN|RIMUP|PATRIOTISME|KEPELBAGAIAN|SEMARAK NEGARAKU|1MALAYSIA) /, ["2.6.1"], "Pengurusan perpaduan (2.6.1)"],
  [/ (PIBG|PERMUAFAKATAN|KOMUNITI|ALUMNI|PERHUBUNGAN AWAM|JARINGAN|KOLABORASI|PIBK|IBU BAPA) /, ["2.7.1"], "Permuafakatan strategik (2.7.1)"],
  [/ (SETIAUSAHA|SU) KURIKULUM /, ["3.1.1.1", "3.1.3.1"], "SU Kurikulum: 3.1.1 dan 3.1.3 bersama GPK Pentadbiran"],
  [/ (PENYELARAS) KURIKULUM | KURIKULUM /, ["3.1.1.1"], "Ketetapan pelaksanaan kurikulum (3.1.1)"],
  [/ (KETUA PANITIA|KP|PANITIA|KETUA BIDANG|KB|KETUA JABATAN|KETUA UNIT MATA PELAJARAN|GURU KANAN MATA PELAJARAN|GKMP) |^ GURU KANAN (?!PENOLONG)/, ["3.1.2.1", "3.1.2.2", "3.1.2.3", "3.1.2.4"], "Ketua Panitia/Ketua Bidang: PPS 3.1.2 (Jadual 1)"],
  [/ (JADUAL WAKTU|JW|MASA INSTRUKSIONAL|GURU GANTI|RELIEF) /, ["3.1.3.1"], "Pengurusan masa instruksional (3.1.3)"],
  [/ (PEPERIKSAAN|PENTAKSIRAN|PBD|PBS|PEPERIKSAAN AWAM|SPM|PT3|UASA) /, ["3.1.4.1"], "Pengurusan penilaian murid (3.1.4)"],
  [/ (SETIAUSAHA|SU) (KOKURIKULUM|KOKO) /, ["3.2.1.1", "3.2.5.1", "3.2.7.1"], "SU Kokurikulum: 3.2.1, 3.2.5 dan 3.2.7 (Jadual 1)"],
  [/ (SETIAUSAHA|SU) SUKAN /, ["3.2.6.1"], "SU Sukan: 3.2.6 Sukan Untuk Semua (Jadual 1)"],
  // 3.2.2, 3.2.3, 3.2.4: Guru Penasihat unit sahaja (satu unit, satu aspek; beruniform didahulukan, kemudian sukan, kemudian kelab)
  [/^(?=.* PENASIHAT )(?=.* (PENGAKAP|PANDU PUTERI|KADET|PBSM|BULAN SABIT|PUTERI ISLAM|TKRS|BOMBA|POLIS|KRS|SUKSIS|ST JOHN|BADAN BERUNIFORM|UNIT BERUNIFORM|BERUNIFORM|PKBM|SISPA|KESATRIA|TUNAS KADET) )/, ["3.2.3.1"], "Guru Penasihat badan beruniform (3.2.3)"],
  [/^(?=.* PENASIHAT )(?=.* (SUKAN|PERMAINAN|BOLA|OLAHRAGA|BADMINTON|BOLA SEPAK|BOLA JARING|BOLA BALING|BOLA TAMPAR|BOLA KERANJANG|SEPAK TAKRAW|HOKI|PING PONG|TENIS|CATUR|TAEKWONDO|KARATE|SILAT|MEMANAH|RUMAH SUKAN|RUMAH|MSSD|MSSM|OLAHRAGAWAN|RAGBI|KRIKET|PETANQUE|BOLING) )/, ["3.2.4.1"], "Guru Penasihat sukan/permainan (3.2.4)"],
  [/^(?=.* PENASIHAT )(?=.* (KELAB|PERSATUAN) (?!GURU|KEBAJIKAN|IBU))/, ["3.2.2.1"], "Guru Penasihat kelab/persatuan (3.2.2)"],
  [/ PENYELARAS (UNIT|KELAB|PERSATUAN|SUKAN|BERUNIFORM|KOKURIKULUM) /, ["3.2.5.1"], "Penyelaras unit kokurikulum: 3.2.5 (Jadual 1)"],
  [/ (KOKURIKULUM|KOKO|PAJSK|PENTAKSIRAN KOKURIKULUM) /, ["3.2.1.1"], "Pelaksanaan kokurikulum (3.2.1)"],
  [/ (SETIAUSAHA|SU|PENYELARAS) (HEM|HAL EHWAL MURID) /, ["3.3.1.1", "3.3.2.1", "3.3.3.1", "3.3.4.1", "3.3.5.1"], "SU HEM: 3.3.1 hingga 3.3.5 bersama GPK HEM"],
  [/ (DISIPLIN|SAHSIAH|SSDM|PENGAWAS|LEMBAGA DISIPLIN) /, ["3.3.2.1"], "Pengurusan disiplin murid (3.3.2)"],
  [/ (KESELAMATAN|3K|SAFE SCHOOL|PENGURUSAN BENCANA|RISIKO) /, ["3.3.3.1"], "Pengurusan keselamatan murid (3.3.3)"],
  [/ (KESIHATAN|DOKTOR MUDA|PROSIS|KANTIN|SIHAT|PERGIGIAN|IMUNISASI|PSKS) /, ["3.3.4.1"], "Pengurusan kesihatan murid (3.3.4)"],
  [/ (BANTUAN|BIASISWA|KWAPM|RMT|PERCUMA|BAP|KWAMP|SUSU|ZAKAT|KEBAJIKAN MURID) /, ["3.3.5.1"], "Pengurusan bantuan pelajaran murid (3.3.5)"],
  [/ (KAUNSELOR|KAUNSELING|GBK|GURU BIMBINGAN|BIMBINGAN DAN KAUNSELING|PSIKOMETRIK) /, ["3.3.6.1", "3.3.7.1"], "Guru Bimbingan dan Kaunseling: PPS 3.3.6 dan 3.3.7 (perkara 5(a)(vi))"],
];
const PGB = /^ (PENGETUA|GURU BESAR|PGB|TUAN PENGETUA|PUAN PENGETUA)( KANAN| CEMERLANG| DG\w*)? $|^ (PENGETUA|GURU BESAR) /;
// Pencerap PdP lazim: PGB, GPK, Ketua Bidang, Ketua Panitia, atau tugas yang menyebut pencerap
const PENCERAP = /( PENCERAP |PENOLONG KANAN| GPK | KETUA PANITIA | KETUA BIDANG | KB | KP | PANITIA | GURU KANAN | GKMP )/;

// Mata pelajaran daripada tugas Ketua Panitia, contoh "Ketua Panitia Bahasa Inggeris" -> "BAHASA INGGERIS"
const MP_AWAL = /^\s*(guru\s+)?(ketua\s+panitia|ketua\s+bidang|ketua\s+jabatan|ketua\s+unit\s+mata\s+pelajaran|guru\s+kanan(\s+mata\s+pelajaran)?|gkmp|panitia|kp|kb)\b\.?\s*((mata\s+pelajaran|m\/p|mp|subjek)\b)?\s*[:\-–]?\s*/i;
export const mataPelajaran = (tugas: string) => {
  const m = String(tugas || "").match(MP_AWAL);
  return m ? tugas.slice(m[0].length).replace(/[()]/g, " ").replace(/\s+/g, " ").trim().toUpperCase().slice(0, 80) : "";
};

// Aspek yang PPSnya disenaraikan mengikut unit (Guru Penasihat sahaja)
export const ASPEK_UNIT = ["3.2.2.1", "3.2.3.1", "3.2.4.1"];
// Nama unit daripada tugas Guru Penasihat, contoh "Guru Penasihat Kelab Sains" -> "KELAB SAINS"
export const namaUnit = (tugas: string) =>
  String(tugas || "").replace(/\(\s*(guru\s+)?penasihat\s*\)/gi, " ").replace(/^\s*(guru\s+)?penasihat(\s+(unit|bagi))?\b\s*[:\-–]?\s*/i, "").replace(/\s+(guru\s+)?penasihat\s*$/i, "")
    .replace(/\s+/g, " ").trim().toUpperCase().slice(0, 80);

export const pgbKah = (jawatan: string) => pecahTugas(jawatan).some((t) => PGB.test(norm(t)) && !/PENOLONG/.test(norm(t)));

// Cadangan agihan berdasarkan peraturan sahaja. Pulangkan juga tugas yang tidak dikenali (untuk AI).
export function agihMengikutPeraturan(guru: GuruPps[]) {
  const agihan: Record<string, Tugasan[]> = Object.fromEntries(ASPEK.map((a) => [a.kod, []]));
  const pgb: string[] = [], pencerap: string[] = [];
  const takDikenali = new Map<string, string[]>(); // teks tugas -> id guru
  const tambah = (kod: string, t: Tugasan) => {
    if (!agihan[kod]) return;
    const ada = agihan[kod].find((x) => x.guru === t.guru);
    if (!ada) return void agihan[kod].push(t);
    if (t.mp && !(ada.mp || "").split(" / ").includes(t.mp)) ada.mp = ada.mp ? `${ada.mp} / ${t.mp}` : t.mp; // KP lebih daripada satu mata pelajaran
  };
  for (const g of guru) {
    if (pgbKah(g.jawatan)) { pgb.push(g.id); pencerap.push(g.id); continue; } // PGB ketua semua standard; PPS Standard 4 sahaja
    const tugas = pecahTugas(g.jawatan);
    if (tugas.some((t) => PENCERAP.test(norm(t)))) pencerap.push(g.id);
    for (const t of tugas) {
      const n = norm(t);
      let kena = false, unit = false;
      for (const [re, kod, sebab] of PERATURAN) {
        if (!re.test(n)) continue;
        const ialahUnit = ASPEK_UNIT.includes(kod[0]);
        if (ialahUnit && unit) continue; // satu unit, satu aspek
        kena = true; unit ||= ialahUnit;
        const mp = kod[0].startsWith("3.1.2.") ? mataPelajaran(t) : ialahUnit ? namaUnit(t) : "";
        kod.forEach((k) => tambah(k, { guru: g.id, sumber: "peraturan", sebab: `${t}: ${sebab}`, ...(mp ? { mp } : {}) }));
        if (/PENOLONG KANAN|GPK/.test(sebab.toUpperCase()) && /GPK|PENOLONG KANAN|PK /.test(n)) break; // GPK: satu peraturan GPK sahaja
      }
      // Tugas umum (contoh "Guru Akademik") tidak perlu dihantar ke AI
      if (!kena && !/^ (GURU|GURU AKADEMIK( BIASA)?|GA|GAB|GURU BIASA|DG\w*|PPP|PEGAWAI PERKHIDMATAN PENDIDIKAN) $|^ (GURU MATA PELAJARAN|GURU KELAS|GURU TINGKATAN|GURU SUBJEK|MENGAJAR) /.test(n)) {
        const k = t.slice(0, 120);
        takDikenali.set(k, [...(takDikenali.get(k) || []), g.id]);
      }
    }
  }
  return { agihan, pgb, pencerap, takDikenali };
}

export function ringkasanAgihan(a: Pick<AgihanPps, "agihan" | "guru">) {
  const kosong = ASPEK.filter((x) => !(a.agihan[x.kod] || []).length).map((x) => x.kod);
  const ada = new Set(Object.values(a.agihan).flat().map((t) => t.guru));
  return { jumlahAspek: ASPEK.length, diisi: ASPEK.length - kosong.length, kosong, guruBerperanan: ada.size };
}
