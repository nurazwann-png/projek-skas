// Rujukan panduan penggunaan portal untuk Pembantu AI (alat panduan_portal).
// Label butang dan menu mesti sepadan dengan antara muka sebenar; kemas kini di sini apabila UI berubah.
// Kandungan ini umum (cara guna), tiada data pengguna. Langkah bagi fungsi admin hanya diberi kepada pemegang peranan itu.

export interface KonteksPanduan {
  roles: string[];
  apps?: string[];
  tahap: "pengguna" | "sekolah" | "admin" | "superadmin";
  pejabat: boolean; // pegawai di pejabat PPD Dalat
  spm: boolean; // boleh guna Analitik SPM (warga SMK, Admin SPM atau Superadmin)
  skas?: boolean; // boleh guna SK@S (warga sekolah, Admin SK@S atau Superadmin)
}

const ada = (k: KonteksPanduan, app: string) => !k.apps?.length || k.apps.includes(app);
const superadmin = (k: KonteksPanduan) => k.roles.includes("superadmin");
const tinggi = (k: KonteksPanduan) => k.roles.some((r) => r === "superadmin" || r.startsWith("admin_"));
const admin = (app: string) => (k: KonteksPanduan) => ada(k, app) && (superadmin(k) || k.roles.includes(`admin_${app}`));
const pentadbir = (app: string) => (k: KonteksPanduan) => admin(app)(k) || (ada(k, app) && k.roles.includes(`sekolah_${app}`));
const semua = () => true;
// Superadmin, atau Admin aplikasi yang mengurus akaun pengguna sekolah (SK@S, e-Fasiliti, SPM)
const urusAkaun = (k: KonteksPanduan) => superadmin(k) || ["skas", "efasiliti", "spm"].some((a) => k.roles.includes(`admin_${a}`));
const skas = (k: KonteksPanduan) => ada(k, "skas") && k.skas !== false;
const spm = (k: KonteksPanduan) => ada(k, "spm") && k.spm;
const efasiliti = (k: KonteksPanduan) => ada(k, "efasiliti");
const sekolahFasiliti = (k: KonteksPanduan) => efasiliti(k) && !k.pejabat;
const ppk = (k: KonteksPanduan) => ada(k, "ppk") && (superadmin(k) || k.roles.includes("admin_ppk") || k.pejabat);
const pbppp = (k: KonteksPanduan) => ada(k, "pbppp") && k.pejabat;

type Syarat = (k: KonteksPanduan) => boolean;

export const HALAMAN: Record<string, { url: string; label: string; nama: string; boleh: Syarat }> = {
  utama: { url: "/ppd-dalat.html", label: "Papan pemuka", nama: "papan pemuka portal", boleh: semua },
  profil: { url: "/ppd-dalat.html#profil", label: "Buka Profil Saya", nama: "Profil Saya", boleh: semua },
  lokasi: { url: "/ppd-dalat.html#lokasi", label: "Peta Lokasi Sekolah", nama: "peta Lokasi Sekolah", boleh: semua },
  skas: { url: "/skas-preview.html", label: "Buka SK@S", nama: "SK@S", boleh: skas },
  spm: { url: "/spm", label: "Buka Analitik SPM", nama: "Analitik SPM", boleh: spm },
  efasiliti: { url: "/e-fasiliti", label: "Buka e-Fasiliti", nama: "e-Fasiliti", boleh: efasiliti },
  ppk: { url: "/ppk", label: "Buka Analisis PPK", nama: "Analisis PPK", boleh: ppk },
  pbppp: { url: "/pbppp/", label: "Buka MyKeberhasilan PBPPP", nama: "MyKeberhasilan PBPPP", boleh: pbppp },
  laporan: { url: "/laporan", label: "Buka Laporan", nama: "Laporan", boleh: (k) => tinggi(k) || k.roles.some((r) => r.startsWith("sekolah_")) },
};

/** Nama halaman yang sedang dibuka pengguna (untuk konteks pembantu). */
export function halamanDari(laluan: string): string {
  const p = laluan.toLowerCase();
  if (p.startsWith("/pbppp")) return "MyKeberhasilan PBPPP";
  if (p.startsWith("/skas")) return "SK@S";
  if (p.startsWith("/spm")) return "Analitik SPM";
  if (p.startsWith("/e-fasiliti")) return "e-Fasiliti";
  if (p.startsWith("/ppk")) return "Analisis PPK";
  if (p.startsWith("/laporan")) return "Laporan";
  return "papan pemuka portal";
}

interface Topik {
  id: string;
  tajuk: string;
  kata: string; // kata kunci carian
  boleh: Syarat;
  siapa: string;
  langkah: string[];
  halaman?: keyof typeof HALAMAN;
  nota?: string;
}

const TOPIK: Topik[] = [
  // ---------- Portal / papan pemuka ----------
  {
    id: "profil", tajuk: "Lengkapkan Profil Saya (jawatan dan gred)", kata: "profil saya jawatan gred nama tahun mula lengkapkan kemaskini maklumat diri",
    boleh: semua, siapa: "Semua pengguna", halaman: "profil",
    langkah: [
      "Klik nama anda di penjuru kanan atas papan pemuka.",
      "Pilih \"Profil Saya\" (lencana \"Lengkapkan\" muncul jika profil belum lengkap).",
      "Isi Jawatan dan Gred daripada senarai. Jika tiada dalam senarai, pilih \"Lain-lain (taip)\".",
      "Simpan. Profil ini dikongsi oleh SK@S dan MyKeberhasilan PBPPP, jadi tidak perlu diisi semula dalam aplikasi lain.",
    ],
  },
  {
    id: "pindah", tajuk: "Berpindah sekolah atau pejabat (mohon tukar sekolah)", kata: "pindah tukar sekolah pejabat berpindah pertukaran mohon transfer keluar daerah ppd lain sekolah baharu",
    boleh: semua, siapa: "Semua pengguna, termasuk pegawai PPD", halaman: "utama",
    langkah: [
      "Klik nama anda di penjuru kanan atas papan pemuka dan pilih \"Tukar sekolah / pejabat\".",
      "Pilih sekolah atau pejabat baharu. Jika anda bertukar ke luar Daerah Dalat, pilih \"Keluar dari Daerah Dalat\".",
      "Nyatakan sebab atau rujukan surat arahan pertukaran, kemudian hantar. Superadmin PPD Dalat akan menyemak dan meluluskannya.",
      "Selepas diluluskan: peranan Pentadbir Sekolah di sekolah lama ditarik, rekod SK@S yang telah dihantar kekal dikira untuk sekolah lama, dan kelas SPM anda diserahkan oleh Pentadbir sekolah lama kepada guru lain (markah kekal).",
      "Jika keluar daerah, akaun tidak lagi boleh log masuk. Jika kembali bertugas di Daerah Dalat, hubungi PPD Dalat untuk mengaktifkan semula akaun.",
    ],
  },
  {
    id: "pindah-urus", tajuk: "Luluskan pertukaran atau pindahkan pengguna", kata: "lulus permohonan pindah tukar sekolah pindahkan pengguna aktifkan semula keluar daerah serahkan kelas guru berpindah",
    boleh: urusAkaun, siapa: "Superadmin, dan Admin SK@S, e-Fasiliti atau SPM bagi pengguna sekolah dalam skop aplikasinya", halaman: "utama",
    langkah: [
      "Buka \"Urus Pengguna & Peranan\" (Superadmin) atau \"Urus Peranan Pentadbir Sekolah\" (Admin aplikasi). Permohonan yang menunggu dipaparkan di bahagian atas senarai pengguna.",
      "Admin aplikasi: hanya pengguna sekolah yang boleh menggunakan aplikasinya (Admin SPM: sekolah menengah sahaja), dan pindah ke sekolah dalam skop yang sama atau keluar daerah. Pertukaran ke pejabat PPD, atau pengguna yang memegang peranan Admin, diputuskan oleh Superadmin.",
      "Tekan \"Semak & luluskan\" untuk melihat kesannya (peranan ditarik, rekod SK@S, kelas SPM) sebelum meluluskan, atau \"Tolak\" dengan ulasan.",
      "Laporan daripada Pentadbir sekolah (\"Dilaporkan oleh…\") yang tiada destinasi: tekan \"Pilih destinasi & pindahkan\" dan pilih sekolah, pejabat, atau keluar daerah.",
      "Untuk memindahkan terus tanpa permohonan, tekan \"Pindah\" pada baris pengguna. Akaun yang keluar daerah boleh diaktifkan semula daripada senarai \"Akaun keluar daerah\".",
      "Untuk menutup akaun, tekan \"Nyahaktif\" pada baris pengguna (keluar daerah, bersara atau berhenti). Rekod kekal dan akaun boleh diaktifkan semula. Bagi akaun tanpa sebarang data (contohnya didaftar silap atau berganda), tetingkap yang sama memaparkan pilihan \"Padam terus\".",
      "Penapis \"Tidak aktif lebih 6 bulan\" dan \"Belum disahkan\" di atas senarai membantu membersihkan akaun. Setiap baris menunjukkan aktiviti terakhir pengguna.",
      "Jika pegawai PPD yang dipindahkan ialah PP1/PP2 dalam PBPPP, maklumkan Admin PBPPP untuk menetapkan PP baharu.",
      "Kelas SPM guru yang berpindah dipaparkan dengan lencana \"Telah berpindah\" dalam tab Semak Pengisian Pentadbir SPM sekolah lama. Pilih guru penerima bagi setiap kelas (boleh guru berbeza, atau guna pintasan \"semua kelas kepada\"), kemudian tekan \"Serahkan kelas\". Kelas yang belum dipilih kekal menunggu.",
    ],
  },
  {
    id: "sah-daftar", tajuk: "Sahkan pendaftaran guru baharu dan laporkan guru yang telah berpindah", kata: "sahkan pendaftaran daftar baharu belum disahkan pengesahan akaun guru baharu lapor laporkan berpindah bersara pengguna sekolah urus pengguna pentadbir tiada pentadbir skrin penuh besarkan",
    boleh: semua, siapa: "Pentadbir Sekolah, Admin dan Superadmin", halaman: "utama",
    langkah: [
      "Guru yang mendaftar sendiri hanya melihat data sendiri sehingga disahkan; mereka belum boleh mendaftar kelas SPM atau membuat aduan e-Fasiliti.",
      "Pentadbir Sekolah: tukar dahulu ke peranan Pentadbir Sekolah (baris \"Guna peranan\" di papan pemuka, atau menu nama). Kemudian tekan butang \"Urus Pengguna\" di sebelah pil peranan; nombor merah pada butang itu ialah bilangan pendaftaran yang menunggu. Dalam peranan Pengguna Biasa, butang ini tidak dipaparkan dan anda hanya boleh memohon pindah untuk diri sendiri melalui \"Tukar sekolah / pejabat\".",
      "Dalam tetingkap \"Pengguna sekolah\", tekan \"Sahkan\", atau \"Bukan dari sekolah ini\" untuk menolak (akaun tanpa data dibuang). Gunakan kotak \"Cari nama\" untuk mencari guru, dan butang besarkan (ikon anak panah di sebelah butang tutup) untuk paparan skrin penuh; pilihan itu diingati dalam pelayar.",
      "Dalam senarai \"Guru dan staf\" yang sama, tekan \"Laporkan berpindah\" bagi guru yang telah bertukar atau bersara tetapi belum memohon. Nyatakan destinasi jika diketahui dan maklumat pertukaran. Superadmin akan melengkapkannya.",
      "Guru yang dilaporkan boleh melihat laporan itu dalam \"Tukar sekolah / pejabat\" dan menekan \"Saya belum berpindah\" jika laporan tidak betul.",
      "Admin dan Superadmin juga boleh mengesahkan pendaftaran dalam \"Urus Pengguna & Peranan\" (tapis \"Belum disahkan\").",
      "Sekolah yang belum ada Pentadbir Sekolah: pendaftaran guru di sekolah itu disahkan oleh Admin aplikasi (bagi sekolah dalam skopnya) atau Superadmin. Guru yang menunggu akan melihat mesej bahawa Admin atau Superadmin PPD akan mengesahkannya. Notis pendaftaran di papan pemuka Admin dan Superadmin menyatakan berapa pendaftaran yang perlu disahkan oleh mereka sendiri.",
      "Superadmin melihat item persediaan \"sekolah belum ada Pentadbir Sekolah\" bersama nama sekolah; lantik Pentadbir melalui Urus Pengguna & Peranan. Pendaftaran di pejabat PPD hanya disahkan oleh Superadmin.",
    ],
  },
  {
    id: "peranan", tajuk: "Tukar peranan aktif", kata: "tukar peranan role admin pentadbir pengguna biasa superadmin guna peranan akses",
    boleh: semua, siapa: "Pengguna yang mempunyai lebih daripada satu peranan",
    langkah: [
      "Di papan pemuka: klik nama anda di penjuru kanan atas, kemudian pilih peranan di bawah \"Tukar peranan\". Pilihan yang sama juga ada pada baris \"Guna peranan:\" di bawah ucapan selamat.",
      "Dalam Analitik SPM, e-Fasiliti, Analisis PPK dan Laporan: klik lencana peranan (contohnya \"Guru ▾\" atau \"Superadmin ▾\") di kepala aplikasi dan pilih peranan.",
      "Dalam SK@S: tekan \"Tukar peranan ▾\" di bawah nama anda di kaki menu sisi.",
      "Aplikasi dimuat semula dan semua aplikasi mengikut peranan aktif itu.",
    ],
    nota: "Peranan baharu hanya boleh diberi oleh Superadmin, atau Admin aplikasi bagi peranan Pentadbir Sekolah aplikasinya. Pembantu tidak boleh memberi akses.",
  },
  {
    id: "urus_peranan", tajuk: "Beri atau tarik peranan pengguna", kata: "urus pengguna peranan beri akses pentadbir sekolah admin lantik daftar pengguna",
    boleh: tinggi, siapa: "Superadmin (semua peranan) dan Admin aplikasi (peranan Pentadbir Sekolah aplikasinya sahaja)",
    langkah: [
      "Klik nama anda di penjuru kanan atas.",
      "Pilih \"Urus Pengguna & Peranan\" (Superadmin) atau \"Urus Peranan Pentadbir Sekolah\" (Admin).",
      "Cari pengguna, kemudian tandakan atau buang peranan dan simpan.",
      "Admin SK@S, e-Fasiliti dan SPM juga mengurus akaun pengguna sekolah dalam skop aplikasinya: dalam tab Pengguna Sekolah, pilih sekolah untuk mendaftar pengguna baharu, atau tekan \"Ubah\" (nama; emel hanya oleh Superadmin), \"Pindah\" atau \"Nyahaktif\" pada baris pengguna.",
    ],
    nota: "Peranan Admin dan Superadmin memerlukan emel @moe.gov.my. Admin tidak boleh menukar peranan sendiri.",
  },
  {
    id: "persediaan", tajuk: "Persediaan Sistem (senarai semak admin)", kata: "persediaan sistem senarai semak tetapan belum lengkap admin lantik takwim peraturan jpn sektor peperiksaan tahun penilaian",
    boleh: tinggi, siapa: "Admin aplikasi dan Superadmin (peranan Admin atau Superadmin aktif)", halaman: "utama",
    langkah: [
      "Di papan pemuka, bahagian \"Persediaan Sistem\" menyenaraikan tetapan yang perlu dibuat supaya fungsi aplikasi berjalan: Admin aplikasi dilantik, tempoh peperiksaan SPM, tahun penilaian SK@S, peraturan JPN dan sektor pegawai PPK, serta takwim PBPPP.",
      "Item bertanda \"!\" perlu tindakan. Tekan butang di sebelah kanan (contohnya \"Tetapkan\" atau \"Sahkan\") untuk terus ke aplikasinya.",
      "Tetapan yang sudah lengkap dikumpul di bawah \"tetapan lengkap\"; tekan \"Lihat\" untuk melihatnya.",
      "Superadmin melihat semua item; Admin aplikasi hanya melihat item aplikasinya.",
    ],
  },
  {
    id: "tugasan", tajuk: "Tugasan Saya dan Fokus Semasa", kata: "tugasan saya fokus semasa perlu buat tertunggak peringatan notifikasi apa perlu",
    boleh: semua, siapa: "Semua pengguna (mod Pengguna Biasa)", halaman: "utama",
    langkah: [
      "Buka papan pemuka. Bahagian \"Tugasan Saya\" menyenaraikan perkara yang perlu anda buat, contohnya markah belum diisi, profil belum lengkap, hebahan PBPPP atau PYD seliaan.",
      "Klik sesuatu tugasan untuk terus ke aplikasi berkaitan.",
      "Kad \"Fokus semasa\" di bahagian atas menunjukkan perkara utama minggu ini mengikut jenis pengguna anda.",
    ],
  },
  {
    id: "pengumuman_baca", tajuk: "Baca pengumuman", kata: "pengumuman hebahan berita makluman notis baca",
    boleh: semua, siapa: "Semua pengguna", halaman: "utama",
    langkah: [
      "Klik \"Pengumuman\" pada menu atas papan pemuka.",
      "Pengumuman berlabel \"AUTOMATIK\" dijana oleh sistem (contohnya tarikh akhir markah atau hebahan PBPPP). Klik pengumuman berpautan untuk terus ke aplikasinya.",
    ],
  },
  {
    id: "pengumuman_buat", tajuk: "Buat pengumuman", kata: "buat tambah terbit pengumuman hebahan umumkan semua pengguna",
    boleh: tinggi, siapa: "Admin aplikasi dan Superadmin",
    langkah: [
      "Di papan pemuka, klik \"Urus\" pada kad Pengumuman.",
      "Di bawah \"Tambah Pengumuman Baharu\", isi \"Kategori\", \"Tarikh Pengumuman\", \"Tarikh Akhir Paparan\" dan \"Kandungan Pengumuman\".",
      "Tekan \"Simpan Pengumuman\".",
      "Alternatif: dalam aplikasi anda (SK@S, Analitik SPM, e-Fasiliti atau Analisis PPK), tekan butang \"Pengumuman\" untuk terbitkan pengumuman khusus aplikasi itu.",
    ],
  },
  {
    id: "lokasi", tajuk: "Peta sekolah dan arah perjalanan", kata: "peta lokasi sekolah arah laluan jalan pergi jarak",
    boleh: semua, siapa: "Semua pengguna", halaman: "lokasi",
    langkah: [
      "Klik \"Lokasi Sekolah\" pada menu atas papan pemuka.",
      "Klik sesebuah sekolah untuk melihat butirannya.",
      "Untuk arah: tekan lama pada satu sekolah dan seret anak panah ke sekolah lain. Anda juga boleh minta pembantu, contohnya \"arah dari PPD Dalat ke SMK Oya\".",
    ],
  },
  {
    id: "panduan_tour", tajuk: "Buka semula panduan berpandu", kata: "panduan tour tunjukkan panduan bantuan keliru tidak faham pengenalan",
    boleh: semua, siapa: "Semua pengguna",
    langkah: [
      "Klik nama anda di penjuru kanan atas dan pilih \"Tunjukkan panduan\".",
      "Dalam SK@S, e-Fasiliti dan paparan daerah Analitik SPM, tekan butang \"?\" di kepala aplikasi untuk panduan khusus aplikasi itu.",
      "Dalam Analisis PPK, tekan butang Bantuan (ikon tanda soal) dan pilih \"Panduan langkah demi langkah\".",
    ],
  },
  {
    id: "carian", tajuk: "Cari aplikasi atau sekolah", kata: "cari carian search ctrl k aplikasi sekolah",
    boleh: semua, siapa: "Semua pengguna",
    langkah: ["Tekan Ctrl+K atau klik kotak carian di atas papan pemuka.", "Taip nama aplikasi atau sekolah dan pilih daripada senarai."],
  },
  {
    id: "log_masuk", tajuk: "Log masuk dan log keluar", kata: "log masuk login google emel daftar akaun log keluar logout",
    boleh: semua, siapa: "Semua pengguna",
    langkah: [
      "Log masuk menggunakan akaun Google emel rasmi KPM (moe.gov.my atau moe-dl.edu.my). Kali pertama, anda akan diminta memilih sekolah atau pejabat.",
      "Untuk keluar, klik nama anda dan pilih \"Log keluar\".",
    ],
    nota: "Jangan kongsi kata laluan dengan sesiapa, termasuk pembantu ini. Masalah akaun: hubungi Unit ICT PPD Dalat.",
  },

  // ---------- SK@S ----------
  {
    id: "skas_rekod", tajuk: "Rekod pencapaian guru (SK@S 5.4.1) dengan Semak Pencapaian", kata: "skas sk@s rekod pencapaian guru sijil 5.4.1 semak ai tambah pencapaian skpm",
    boleh: skas, siapa: "Guru (Pengguna Biasa)", halaman: "skas",
    langkah: [
      "Buka SK@S dan pilih \"Semak Pencapaian\" dalam Menu Guru.",
      "Klik atau seret sijil (gambar atau PDF) ke \"Klik atau seret sijil ke sini\". Guna \"Tambah dokumen sokongan\" jika perlu.",
      "Tekan \"Semak dengan AI\" dan baca keputusan (LAYAK atau TIDAK LAYAK).",
      "Jika layak, tekan \"Guna untuk Tambah Pencapaian\" supaya borang diisi automatik.",
      "Semak borang dan tekan \"Simpan Rekod\". Rekod disimpan terus tanpa kelulusan.",
    ],
    nota: "5.4.1 hanya mengira peringkat Daerah, Negeri, Kebangsaan dan Antarabangsa bagi tahun semasa (Bahagian dikira Negeri; peringkat Sekolah disimpan dalaman sahaja). Evidens disimpan sebagai PDF dalam Google Drive DELIMa (akses \"Anyone with the link\", Viewer) untuk MoEIS, bukan dalam portal. Jika AI tersilap, tekan \"Hantar maklum balas\".",
  },
  {
    id: "skas_manual", tajuk: "Tambah atau ubah pencapaian secara manual (SK@S)", kata: "skas tambah pencapaian manual ubah edit rekod pencapaian saya jana draf",
    boleh: skas, siapa: "Guru (Pengguna Biasa)", halaman: "skas",
    langkah: [
      "Dalam SK@S, pilih \"Tambah Pencapaian\".",
      "Isi butiran program, peringkat dan tarikh. Pada langkah \"Sijil & Jana AI\", anda boleh tekan \"Jana Draf AI\".",
      "Tekan \"Simpan Rekod\". Untuk mengubah rekod sedia ada, buka \"Rekod Pencapaian Saya\" dan simpan dengan \"Simpan Perubahan\".",
    ],
  },
  {
    id: "skas_sekolah", tajuk: "Pencapaian sekolah (SK@S 5.4.2)", kata: "skas pencapaian sekolah 5.4.2 tambah pencapaian sekolah analisis pencapaian",
    boleh: pentadbir("skas"), siapa: "Pentadbir Sekolah SK@S", halaman: "skas",
    langkah: [
      "Tukar ke peranan Pentadbir Sekolah, kemudian buka SK@S.",
      "Pilih \"Semak Pencapaian Sekolah\" untuk semakan AI sijil, atau \"Tambah Pencapaian Sekolah\" untuk isi manual.",
      "Pastikan nama sekolah tertera sebagai penerima pada sijil.",
      "Tekan \"Simpan Pencapaian\". Lihat ringkasan dalam \"Analisis Pencapaian\".",
    ],
  },
  {
    id: "skas_pps", tajuk: "Agihan PPS (SK@S)", kata: "agihan pps penyelaras staf guru cadangkan pps senarai staf",
    boleh: pentadbir("skas"), siapa: "Pentadbir Sekolah SK@S (Admin SK@S melihat sahaja melalui \"Agihan PPS Sekolah\")", halaman: "skas",
    langkah: [
      "Dalam SK@S (peranan Pentadbir Sekolah), pilih \"Agihan PPS\".",
      "Seret fail senarai staf ke \"Seret fail senarai staf ke sini\", atau guna senarai guru dalam sistem.",
      "Tekan \"Cadangkan PPS\" dan semak bahagian \"Semakan pematuhan panduan\".",
      "Tekan \"Simpan\".",
    ],
  },
  {
    id: "skas_admin", tajuk: "Panduan & Tahun SK@S (Admin)", kata: "skas panduan tahun penilaian aktifkan panduan skpm baharu admin skas analisis daerah maklum balas ai",
    boleh: admin("skas"), siapa: "Admin SK@S dan Superadmin", halaman: "skas",
    langkah: [
      "Buka SK@S dengan peranan Admin, pilih \"Panduan & Tahun\".",
      "Tetapkan tahun penilaian dan tekan \"Simpan tahun\".",
      "Muat naik Panduan SKPM baharu, semak, kemudian tekan \"Aktifkan\". Perubahan diumumkan secara automatik di papan pemuka.",
      "Menu lain: \"Analisis Daerah\", \"Carta & Analitik\", \"Senarai Sekolah\", \"Agihan PPS Sekolah\" dan \"Maklum Balas AI\".",
    ],
  },

  // ---------- Analitik SPM ----------
  {
    id: "spm_markah", tajuk: "Isi markah murid (Analitik SPM)", kata: "isi markah murid rekod markah spm percubaan ar1 ar2 ujian kelas saya daftar kelas muat naik excel sasaran",
    boleh: spm, siapa: "Guru sekolah menengah", halaman: "spm",
    langkah: [
      "Buka Analitik SPM. Dalam \"Kelas Saya\", tekan \"Daftar Kelas\" jika kelas belum ada, kemudian \"Urus Murid\" untuk \"Tambah Murid\" (atau \"Muat turun templat\" dan \"Pilih fail\").",
      "Pergi ke tab \"Rekod Markah\" dan pilih kelas.",
      "Taip markah dalam jadual, termasuk lajur \"Sasaran SPM\", atau tekan \"Muat naik Excel\".",
      "Tekan \"Simpan … markah\". Kemajuan boleh dilihat dalam tab \"Status Pengisian\".",
    ],
    nota: "Peperiksaan dan tarikh akhir pengisian ditetapkan oleh Admin SPM; tarikh akhir dipaparkan dalam Tugasan Saya.",
  },
  {
    id: "spm_kad_kelas", tajuk: "Maksud angka pada kad kelas (Analitik SPM)", kata: "kad kelas murid berisiko ujian lengkap 3/3 maksud angka kelas saya",
    boleh: spm, siapa: "Guru sekolah menengah", halaman: "spm",
    langkah: [
      "\"Murid\": bilangan murid berdaftar dalam kelas itu.",
      "\"Berisiko\": bilangan murid yang markahnya merosot lebih 5 markah dari AR1 ke ujian terkini (merah jika ada).",
      "\"Ujian lengkap\": bilangan ujian (AR1, AR2, Percubaan SPM) yang markahnya sudah diisi untuk semua murid, contohnya 3/3 bermaksud ketiga-tiga ujian lengkap. Warna jingga bermaksud masih ada markah belum diisi.",
      "Tekan \"Rekod Markah\" pada kad untuk mengisi markah yang belum lengkap.",
    ],
  },
  {
    id: "spm_pentadbir", tajuk: "Semak pengisian markah dan hantar peringatan (sekolah)", kata: "semak pengisian peringatan guru belum isi markah pelajar berisiko headcount analitik sekolah",
    boleh: pentadbir("spm"), siapa: "Pentadbir Sekolah SPM dan Admin SPM", halaman: "spm",
    langkah: [
      "Buka Analitik SPM dengan peranan Pentadbir Sekolah, pilih tab \"Semak Pengisian\".",
      "Tekan \"Hantar peringatan\" pada kelas yang belum lengkap. Peringatan muncul dalam Tugasan Saya guru tersebut.",
      "Tab lain: \"Analitik Sekolah\", \"Pelajar Berisiko\", \"Headcount\" dan \"Laporan\".",
    ],
    nota: "Pembantu juga boleh menyenaraikan kelas yang belum lengkap dan mencadangkan peringatan; anda tetap perlu menekan \"Hantar peringatan\" sendiri.",
  },
  {
    id: "spm_peperiksaan", tajuk: "Tetapkan peperiksaan semasa dan tempoh pengisian", kata: "tetapan peperiksaan tempoh pengisian tarikh akhir buka percubaan ar1 ar2 admin spm",
    boleh: admin("spm"), siapa: "Admin SPM dan Superadmin", halaman: "spm",
    langkah: [
      "Buka Analitik SPM dengan peranan Admin, tekan butang \"Peperiksaan\" di bahagian atas.",
      "Pilih peperiksaan: AR1, AR2 atau Percubaan SPM, dan isi \"Tahun\".",
      "Isi \"Pengisian dibuka\" dan \"Tarikh akhir\".",
      "Tekan \"Simpan & umumkan\". Pengumuman dibuat automatik dan cincin SPM dipaparkan kepada guru dalam tempoh itu.",
    ],
  },
  {
    id: "spm_daerah", tajuk: "Analitik SPM peringkat daerah", kata: "analitik daerah kedudukan sekolah jurang penanda aras subjek intervensi ramalan gps laporan daerah",
    boleh: admin("spm"), siapa: "Admin SPM dan Superadmin", halaman: "spm",
    langkah: [
      "Buka Analitik SPM dengan peranan Admin.",
      "Guna tab \"Analitik Daerah\", \"Kedudukan Sekolah\", \"Analisis Jurang\", \"Semak Sekolah\", \"Penanda Aras\", \"Analisis Subjek\", \"Intervensi\", \"Ramalan GPS\", \"Headcount\" dan \"Laporan Daerah\".",
    ],
    nota: "GPS berskala 1.00 hingga 10.00; nilai lebih rendah lebih baik.",
  },

  // ---------- e-Fasiliti ----------
  {
    id: "efasiliti_lapor", tajuk: "Lapor kerosakan fasiliti (e-Fasiliti)", kata: "lapor aduan kerosakan fasiliti rosak bocor elektrik paip bangunan aduan baharu",
    boleh: sekolahFasiliti, siapa: "Warga sekolah", halaman: "efasiliti",
    langkah: [
      "Buka e-Fasiliti dan pilih \"Aduan Baharu\".",
      "Isi \"Tajuk aduan\", \"Kategori kerosakan\", \"Tahap keutamaan\" (Kritikal, Tinggi, Sederhana atau Rendah) dan \"Butiran kerosakan\".",
      "Lampirkan sehingga 3 gambar.",
      "Tekan \"Hantar laporan\". Pantau status dalam \"Aduan Saya\".",
    ],
  },
  {
    id: "efasiliti_status", tajuk: "Status aduan dan pengesahan kerja siap", kata: "status aduan sahkan kerja selesai siap menunggu pengesahan buka semula disemak pj lulus bajet dalam kerja",
    boleh: efasiliti, siapa: "Pelapor aduan dan Pentadbir Sekolah e-Fasiliti", halaman: "efasiliti",
    langkah: [
      "Aliran status: Baru, Disemak PJ, Lulus Bajet, Dalam Kerja, Menunggu Pengesahan, Selesai (atau Ditolak).",
      "Apabila status \"Menunggu Pengesahan\", buka aduan dan tekan \"Semak & sahkan\".",
      "Beri penilaian 1 hingga 5 dan tekan \"Sahkan kerja selesai\".",
      "Jika kerja belum memuaskan, tekan \"Buka semula aduan\" dan nyatakan sebab.",
    ],
  },
  {
    id: "efasiliti_admin", tajuk: "Proses aduan e-Fasiliti (Admin)", kata: "semakan pj penolong jurutera kelulusan ppd bajet kontraktor kerja pembaikan admin efasiliti tolak aduan",
    boleh: admin("efasiliti"), siapa: "Admin e-Fasiliti dan Superadmin", halaman: "efasiliti",
    langkah: [
      "Tab \"Semakan PJ\": isi \"Nota siasatan teknikal\" dan \"Anggaran kos pembaikan\", kemudian \"Sah & sokong pembaikan\" atau \"Tolak aduan\".",
      "Tab \"Kelulusan PPD\": isi \"Bajet diluluskan\" dan tekan \"Luluskan bajet\".",
      "\"Mulakan kerja pembaikan\": isi \"Kontraktor / pelaksana\" dan \"Jangka siap\", tekan \"Rekod kerja dimulakan\".",
      "Apabila siap, tekan \"Tanda siap & minta pengesahan\". Sekolah akan mengesahkan.",
    ],
  },

  // ---------- Analisis PPK ----------
  {
    id: "ppk_latihan", tajuk: "Rancang dan lapor latihan (Latihan Saya, Analisis PPK)", kata: "ppk latihan saya rancang kursus program latihan guru hantar admin opr laporan kertas cadangan tna",
    boleh: ppk, siapa: "Pegawai PPD", halaman: "ppk",
    langkah: [
      "Buka Analisis PPK dan pilih \"Latihan Saya\", kemudian \"Rancang\".",
      "Isi lima langkah: \"Apa\", \"Bila & siapa\", \"Kos\", \"Semak & hantar\", \"Laporan\" (tekan \"Seterusnya\").",
      "Pada \"Semak & hantar\", tekan \"Jalankan Semakan AI dahulu\", kemudian \"Hantar kepada Admin\".",
      "Jika dipulangkan, baiki mengikut ulasan dan hantar semula. Selepas diluluskan dan dilaksana, tekan \"Tandakan dilaksana\".",
      "Isi laporan (gambar wajib), jana \"Laporan OPR\", kemudian \"Tandakan selesai\". Kertas cadangan dan OPR boleh dimuat turun dalam Word atau PDF.",
    ],
  },
  {
    id: "ppk_admin", tajuk: "Urus Analisis PPK (Admin)", kata: "muat naik data semak gabung lulus pulangkan penjana pol pelan operasi latihan jadual kitaran impak trend admin ppk",
    boleh: admin("ppk"), siapa: "Admin Analisis PPK dan Superadmin", halaman: "ppk",
    langkah: [
      "\"Muat Naik Data\": muat naik set data (Pencerapan PdPc, SSKD/SGMy, SK@S Standard 4 dan 5, 5.4.1, 5.4.2, Keputusan SPM, PBD, UPDLP).",
      "\"Semak & Gabung\": tekan \"Lulus\" atau \"Pulangkan\" (dengan ulasan) bagi latihan yang dihantar pegawai.",
      "\"Penjana POL\": jana Pelan Operasi Latihan.",
      "\"Ubah jadual kitaran\": tetapkan tempoh kitaran; jadual diumumkan automatik di papan pemuka.",
    ],
    nota: "\"Mod pembentangan\" menyembunyikan nama guru semasa pembentangan.",
  },

  {
    id: "ppk_pin", tajuk: "PIN penyulitan data Analisis PPK (tetapkan, tukar, lupa PIN, kod pemulihan)", kata: "pin penyulitan sulit kunci peti lupa pin tukar pin pulih pulihkan kod pemulihan simpan data pelayar dikunci buka data tersimpan kelulusan admin mohon permohonan luluskan",
    boleh: admin("ppk"), siapa: "Admin Analisis PPK dan Superadmin", halaman: "ppk",
    langkah: [
      "Tetapkan PIN: buka \"Muat Naik Data\", turun ke kad \"Simpan data dalam pelayar ini\", isi \"PIN baharu\" dan \"Ulang PIN\" (sekurang-kurangnya 6 aksara), kemudian tekan \"Sulitkan dan simpan\".",
      "Kod pemulihan dipaparkan SEKALI sahaja: salin atau muat turun, simpan berasingan daripada komputer (contohnya cetak dan simpan dalam laci berkunci), tandakan \"Saya telah menyimpan…\" dan tekan \"Selesai\".",
      "Buka data: masukkan PIN pada jalur \"Data tersimpan anda … dikunci\" dan tekan \"Buka\". Tukar PIN atau \"Jana kod pemulihan baharu\" dalam kad yang sama selepas data dibuka.",
      "Lupa PIN dengan kod: tekan \"Lupa PIN?\", pilih \"Kod pemulihan\", masukkan kod dan PIN baharu. Kod baharu akan dipaparkan; kod lama tidak sah lagi.",
      "Lupa PIN tanpa kod: tekan \"Lupa PIN?\", pilih \"Kelulusan Admin\" dan \"Hantar permohonan kepada Admin\". Hubungi Admin lain. Selepas diluluskan, buka semula \"Lupa PIN?\" di pelayar yang sama dan tetapkan PIN baharu dalam 30 minit.",
      "Meluluskan permohonan (Admin lain / Superadmin): jalur kuning \"permohonan pemulihan PIN menunggu\" di Analisis PPK → \"Semak permohonan\" → sahkan identiti pegawai secara bersemuka atau telefon → \"Luluskan\" atau \"Tolak\".",
    ],
    nota: "Data guru individu disulitkan dan disimpan dalam pelayar sahaja; tidak dihantar ke pelayan. Tiada sesiapa, termasuk Admin, boleh melihat PIN, kod pemulihan atau data. Jangan kongsi PIN atau kod; jangan simpan kod bersama PIN atau dalam fail di komputer yang sama; kunci komputer apabila meninggalkan meja. Permohonan sendiri mesti diluluskan oleh Admin lain; kelulusan sah 30 minit dan sekali guna; permohonan luput selepas 7 hari. Setiap permohonan, kelulusan dan pemulihan direkodkan dalam log audit. Data dalam pelayar atau komputer lain adalah berasingan.",
  },
  {
    id: "ppk_ejen", tajuk: "Analisis keperluan latihan oleh Pembantu tidak berfungsi", kata: "ejen ppk tanya ejen analisis pembantu amaran peraturan jpn belum disahkan sektor belum ditetapkan tidak berfungsi",
    boleh: ppk, siapa: "Pegawai PPD, Admin Analisis PPK dan Superadmin", halaman: "ppk",
    langkah: [
      "Jika amaran \"Peraturan JPN belum disahkan\": Superadmin perlu membuka \"Tetapan JPN\" di bahagian Persediaan, menyemak domain, pemberat dan ambang, kemudian mengesahkannya.",
      "Jika amaran \"Sektor anda belum ditetapkan\": Superadmin menetapkan sektor pegawai (Pembelajaran, Pembangunan Murid atau Strategik) dalam \"Tetapan JPN\".",
      "Selepas itu, buka Analisis PPK dan tanya semula melalui butang \"Tanya Pembantu\" di penjuru kanan bawah.",
    ],
    nota: "Admin Analisis PPK dan Superadmin TIDAK memerlukan sektor; bagi mereka hanya peraturan JPN yang perlu disahkan. Ejen PPK yang berasingan sudah digabungkan ke dalam Tanya Pembantu. Analisis dijalankan di pelayar pegawai dan AI hanya menerima agregat (bilangan dan peratus); tiada nama atau ID guru dihantar.",
  },

  // ---------- PBPPP ----------
  {
    id: "pbppp_mula", tajuk: "Isi MyKeberhasilan PBPPP", kata: "pbppp mykeberhasilan borang keberhasilan sasaran aktiviti evidens portfolio penjajaran pyd penilaian prestasi",
    boleh: pbppp, siapa: "Pegawai di pejabat PPD Dalat sahaja (ditentukan oleh organisasi akaun, bukan peranan; warga sekolah tidak menggunakan aplikasi ini dalam portal)", halaman: "pbppp",
    langkah: [
      "Lengkapkan Profil Saya di papan pemuka dahulu (jawatan dan gred diisi automatik ke PBPPP).",
      "Buka kad \"MyKeberhasilan PBPPP\".",
      "Ikut tab mengikut urutan: \"1 Profil\", \"2 Sasaran\", \"3 Aktiviti\" (rekod aktiviti dan sediakan OPR), \"4 Penjajaran\", \"5 Portfolio & Borang\".",
      "Rujuk takwim fasa dan hebahan di tab \"Ringkasan\" serta dalam Tugasan Saya.",
    ],
    nota: "Kandungan borang PBPPP adalah peribadi; pembantu ini tidak boleh membaca atau mendedahkannya.",
  },
  {
    id: "pbppp_seliaan", tajuk: "PYD seliaan saya (PP1/PP2)", kata: "pyd seliaan pp1 pp2 pegawai penilai saya dinilai penilai siapa",
    boleh: pbppp, siapa: "Pegawai PPD yang dilantik sebagai PP1 atau PP2", halaman: "pbppp",
    langkah: [
      "Bilangan PYD seliaan anda dipaparkan pada kotak \"PYD Seliaan Saya (PBPPP)\" dan dalam Tugasan Saya di papan pemuka.",
      "Klik kotak itu untuk membuka senarai seliaan dalam MyKeberhasilan PBPPP.",
      "Pelantikan PP1/PP2 dibuat oleh Admin PBPPP; jika tidak tepat, hubungi Admin PBPPP.",
    ],
  },
  {
    id: "pbppp_admin", tajuk: "Pengurusan PBPPP PPD Dalat (Admin)", kata: "admin pbppp takwim hebahan fasa lantik pp1 pp2 pemimpin sekolah muat naik excel csv pukal",
    boleh: (k) => pbppp(k) && admin("pbppp")(k), siapa: "Admin PBPPP dan Superadmin (dengan peranan Admin aktif)", halaman: "pbppp",
    langkah: [
      "Tukar ke peranan Admin, buka MyKeberhasilan PBPPP dan buka panel \"Pengurusan PBPPP PPD Dalat\".",
      "\"Takwim PBPPP PPD Dalat\": tetapkan tarikh setiap fasa.",
      "\"Hebahan fasa\": isi Tajuk, Butiran, Papar mulai dan Tarikh akhir. Hebahan diumumkan di papan pemuka.",
      "\"PP1 dan PP2 pegawai PPD\": pilih pegawai PPD atau taip nama pegawai luar PPD.",
      "\"PP1 dan PP2 pemimpin sekolah\": pilih daripada sistem atau guna \"Tambah secara pukal\" (Excel/CSV).",
    ],
  },

  // ---------- Laporan ----------
  {
    id: "laporan", tajuk: "Cetak laporan", kata: "laporan cetak pdf muat turun excel skpm spm daerah ketepatan",
    boleh: HALAMAN.laporan.boleh, siapa: "Pentadbir Sekolah (sekolah sendiri), Admin dan Superadmin (daerah)", halaman: "laporan",
    langkah: [
      "Buka \"Laporan\" melalui Pautan Pantas di papan pemuka.",
      "Pilih tab: \"SKPM 5.4.1 Pencapaian Guru\", \"SPM Daerah\" atau \"Ketepatan Semakan AI\".",
      "Tekan \"Cetak / simpan PDF\" atau \"Muat turun\" (Excel).",
    ],
  },
];

const HENTI = new Set(["nak", "cara", "bagaimana", "macam", "mana", "saya", "yang", "untuk", "dan", "apa", "boleh", "dalam", "ini", "itu", "tak", "tidak", "mahu", "ingin", "perlu", "dengan", "kat", "dia", "kami", "ada", "the", "how"]);

/** Cari topik panduan yang sepadan dengan soalan, ditapis mengikut peranan pengguna. */
export function cariPanduan(soalan: string, k: KonteksPanduan) {
  const t = soalan.toLowerCase().replace(/[^\p{L}\p{N}@.\s]/gu, " ").split(/\s+/).filter((w) => w.length > 1 && !HENTI.has(w));
  const skor = TOPIK.map((x) => {
    const teks = `${x.tajuk} ${x.kata}`.toLowerCase();
    return { x, s: t.reduce((a, w) => a + (teks.includes(w) ? (w.length > 4 ? 2 : 1) : 0), 0) + (x.boleh(k) ? 0.5 : 0) };
  }).filter((o) => o.s >= 1).sort((a, b) => b.s - a.s);
  // Hanya topik yang hampir sama kuat dengan padanan terbaik
  const had = (skor[0]?.s || 0) * 0.6;
  skor.splice(0, skor.length, ...skor.filter((o) => o.s >= had).slice(0, 3));
  if (!skor.length) return { jumpa: 0, nota: "Tiada topik sepadan. Tanya pengguna dengan lebih khusus.", topikTersedia: senaraiTopik(k) };
  return {
    jumpa: skor.length,
    topik: skor.map(({ x }) => x.boleh(k)
      ? { tajuk: x.tajuk, siapa: x.siapa, langkah: x.langkah, nota: x.nota, halaman: x.halaman }
      : { tajuk: x.tajuk, siapa: x.siapa, bolehDiguna: false, nota: "Fungsi ini bukan untuk peranan pengguna ini. Beritahu siapa yang boleh melakukannya; jangan beri langkah." }),
  };
}

/** Senarai tajuk topik yang boleh digunakan pengguna (untuk arahan sistem). */
export function senaraiTopik(k: KonteksPanduan) {
  return TOPIK.filter((x) => x.boleh(k)).map((x) => x.tajuk).join("; ");
}

// Senarai tajuk semua topik (untuk analisis maklum balas oleh Superadmin)
export const semuaTajukTopik = () => TOPIK.map((t) => t.tajuk);
