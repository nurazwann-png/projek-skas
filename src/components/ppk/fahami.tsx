"use client";

// Bantuan memahami Analisis PPK: glosari istilah, butang ⓘ pada setiap angka/carta/lajur,
// ringkasan bahasa mudah (dikira terus daripada data, bukan AI) dan pintasan bertanya kepada Pembantu Portal.
import { Bot, BookOpen, Info as IkonInfo, Search, Sparkles } from "lucide-react";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { Input, Modal } from "@/components/tremor/ui";

export const GLOSARI: Record<string, { istilah: string; maksud: string; contoh?: string }> = {
  skorKeperluan: { istilah: "Skor keperluan", maksud: "Angka 0 hingga 100 yang menunjukkan sejauh mana seorang guru memerlukan latihan dalam sesuatu domain. Lebih tinggi bermaksud lebih perlu. Ia dikira daripada data (contohnya skor PdPc) mengikut formula dalam peraturan.", contoh: "Skor PdPc 55 memberi keperluan 45 (100 − 55)." },
  ambang: { istilah: "Ambang", maksud: "Had yang ditetapkan dalam peraturan JPN. Apabila skor keperluan seorang guru sama atau melebihi ambang, domain itu dikira kritikal bagi guru tersebut.", contoh: "Ambang 40: skor keperluan 45 = kritikal; 35 = tidak kritikal." },
  kritikal: { istilah: "Kritikal", maksud: "Guru yang skor keperluannya mencapai ambang dalam sekurang-kurangnya satu domain. Guru ini dicadangkan untuk kursus berkaitan dalam Pelan Operasi Latihan." },
  domain: { istilah: "Domain latihan", maksud: "Bidang latihan seperti Pedagogi, Pentaksiran atau Disiplin. Setiap domain ada ambang, pemberat dan cadangan kursus sendiri dalam peraturan JPN." },
  pemberat: { istilah: "Pemberat", maksud: "Kepentingan sesuatu domain dalam skor keutamaan keseluruhan guru, dalam peratus. Jumlah semua domain ialah 100%." },
  keutamaan: { istilah: "Skor keutamaan", maksud: "Purata berpemberat skor keperluan semua domain yang berkaitan bagi seorang guru. Digunakan untuk menyusun guru yang paling memerlukan bimbingan dahulu." },
  kategori: { istilah: "Kategori data", maksud: "Menentukan data mana yang digunakan untuk mengira skor keperluan sesuatu domain, contohnya Pedagogi menggunakan skor PdPc (70%) dan jurang persepsi SSKD (30%)." },
  klausa: { istilah: "Klausa JPN", maksud: "Petikan daripada garis panduan JPN yang menjadi asas domain dan ambang. Ia dipetik dalam setiap nota justifikasi supaya keputusan boleh diaudit." },
  sekolahTinggi: { istilah: "Sekolah berkeperluan tinggi", maksud: "Sekolah yang peratus gurunya berkeperluan kritikal mencapai ambang sekolah dalam peraturan (contohnya 30%)." },
  tempatKursus: { istilah: "Tempat kursus", maksud: "Jumlah tempat yang diperlukan dalam semua kursus. Seorang guru yang kritikal dalam dua domain memerlukan dua tempat, jadi bilangan tempat boleh melebihi bilangan guru." },
  jurangPersepsi: { istilah: "Jurang persepsi", maksud: "Apabila penilaian kendiri guru (SSKD/SGMy) jauh lebih tinggi daripada skor SK@S Standard 4 sekolahnya. Ia mungkin menunjukkan guru belum menyedari aspek yang perlu ditambah baik.", contoh: "SSKD 85 berbanding SK@S Std 4 sekolah 65: jurang 20 mata." },
  inflasiPBD: { istilah: "Inflasi TP PBD", maksud: "Apabila peratus murid mendapat TP5–6 dalam PBD jauh lebih tinggi daripada peratus cemerlang SPM atau penguasaan UPDLP bagi subjek yang sama. Ia mungkin menunjukkan pentaksiran perlu dikalibrasi." },
  korelasi: { istilah: "Korelasi", maksud: "Ukuran −1 hingga 1 sejauh mana dua perkara bergerak bersama di semua sekolah. Hampir 1: sekolah dengan sahsiah (SK@S 5.3) rendah juga cenderung ada skor PdPc rendah. Hampir 0: tiada kaitan jelas." },
  pdpc: { istilah: "Skor PdPc", maksud: "Skor pencerapan pengajaran dan pemudahcaraan (0–100) daripada data Pencerapan PdPc. Skor rendah meningkatkan keperluan latihan Pedagogi." },
  sskd: { istilah: "SSKD / SGMy", maksud: "Penilaian kendiri guru dalam 4 domain Standard Guru Malaysia (0–100)." },
  skas4: { istilah: "SK@S Standard 4", maksud: "Skor sekolah bagi Aspek 4.1 hingga 4.6 (pengajaran dan pembelajaran), 0–100." },
  skas5: { istilah: "SK@S Standard 5", maksud: "Skor sekolah: 5.1 Akademik, 5.2 Kokurikulum, 5.3 Sahsiah, 5.4 Penghayatan Nilai & Perpaduan (0–100)." },
  skas541: { istilah: "SK@S 5.4.1", maksud: "Pencapaian guru yang diiktiraf (Daerah hingga Antarabangsa). Guru tanpa pencapaian layak mempunyai keperluan lebih tinggi dalam domain Profesionalisme." },
  skas542: { istilah: "SK@S 5.4.2", maksud: "Pencapaian sekolah yang diiktiraf. Bilangan pencapaian yang sedikit menaikkan sedikit keperluan Profesionalisme bagi guru sekolah itu." },
  gpmp: { istilah: "GPMP", maksud: "Gred Purata Mata Pelajaran SPM: 1 (terbaik) hingga 10. Lebih rendah lebih baik." },
  pbd: { istilah: "PBD (TP1–TP6)", maksud: "Pentaksiran Bilik Darjah: bilangan murid bagi setiap Tahap Penguasaan, TP1 (terendah) hingga TP6 (tertinggi)." },
  updlp: { istilah: "UPDLP", maksud: "Penguasaan murid dalam kelas Dual Language Programme (Sains/Matematik dalam Bahasa Inggeris), dalam peratus." },
  simulasi: { istilah: "Data simulasi", maksud: "Data rekaan untuk mencuba aplikasi. Ia digantikan apabila anda memuat naik fail sebenar. Jangan guna keputusan simulasi untuk keputusan sebenar." },
  versi: { istilah: "Versi peraturan", maksud: "Setiap kali Admin mengesahkan peraturan, versi baharu (v1, v2…) disimpan. Eksport POL dan kitaran mencatat versi yang digunakan untuk audit." },
  sektor: { istilah: "Sektor", maksud: "Bahagian analisis yang anda boleh lihat: Strategik Daerah (semua domain), Pembelajaran & SISC+ (Pedagogi, Pentaksiran, DLP, Profesionalisme) atau Pembangunan Murid (Disiplin, Kokurikulum, Nilai). Ditetapkan oleh Admin." },
  pemautan: { istilah: "Pemautan data", maksud: "Memadankan rekod guru dalam set data berbeza melalui ID_Guru, dan rekod sekolah melalui Kod_Sekolah. Rekod yang tidak dipadankan tidak digunakan dalam pengiraan." },
  kitaran: { istilah: "Kitaran TNA", maksud: "Rekod keputusan analisis pada satu masa (contohnya TNA 2026), untuk dibandingkan dengan kitaran seterusnya." },
  deltaSkor: { istilah: "Δ skor keperluan", maksud: "Perubahan purata skor keperluan sejak kitaran asas. Negatif (hijau) bermaksud keperluan latihan berkurang." },
  pulih: { istilah: "Tidak lagi kritikal", maksud: "Bilangan guru yang kritikal pada kitaran asas tetapi tidak lagi mencapai ambang dalam data semasa." },
  deltaPdpc: { istilah: "Δ PdPc", maksud: "Perubahan purata skor PdPc sejak kitaran asas. Positif bermaksud pengajaran bertambah baik." },
  haba: { istilah: "Peta haba", maksud: "Jadual warna: setiap petak menunjukkan peratus guru di sekolah itu yang kritikal bagi domain tersebut. Lebih gelap bermaksud lebih ramai guru memerlukan latihan." },
  modPembentangan: { istilah: "Mod pembentangan", maksud: "Menyembunyikan nama dan ID guru serta menggabungkan sekolah yang kurang daripada 5 guru, untuk dipaparkan dalam mesyuarat." },
};

/* ── Butang ⓘ dengan penerangan ringkas ── */
const LEBAR_INFO = 288; // px

export function Info({ k, teks, label }: { k?: keyof typeof GLOSARI; teks?: ReactNode; label?: string }) {
  const [kedudukan, setKedudukan] = useState<{ top: number; left: number } | null>(null);
  const ref = useRef<HTMLSpanElement>(null);
  const butang = useRef<HTMLButtonElement>(null);
  const id = useId();
  const g = k ? GLOSARI[k] : null;
  const buka = !!kedudukan;
  // Kedudukan tetap (fixed) mengikut skrin supaya tidak dipotong oleh jadual yang boleh skrol, dan kekal dalam skrin
  const bukaTutup = () => {
    if (buka) return setKedudukan(null);
    const r = butang.current!.getBoundingClientRect();
    const lebar = Math.min(LEBAR_INFO, innerWidth - 16);
    const left = Math.max(8, Math.min(r.left + r.width / 2 - lebar / 2, innerWidth - lebar - 8));
    setKedudukan({ top: r.bottom + 6, left });
  };
  useEffect(() => {
    if (!buka) return;
    const tutup = (e: Event) => {
      if (e instanceof KeyboardEvent ? e.key === "Escape" : e.type !== "mousedown" || !ref.current?.contains(e.target as Node)) setKedudukan(null);
    };
    document.addEventListener("mousedown", tutup);
    document.addEventListener("keydown", tutup);
    addEventListener("scroll", tutup, true);
    addEventListener("resize", tutup);
    return () => {
      document.removeEventListener("mousedown", tutup); document.removeEventListener("keydown", tutup);
      removeEventListener("scroll", tutup, true); removeEventListener("resize", tutup);
    };
  }, [buka]);
  return (
    <span ref={ref} className="relative inline-flex align-middle normal-case">
      <button ref={butang} type="button" aria-expanded={buka} aria-controls={id} aria-label={`Apa maksud ${label || g?.istilah || "ini"}?`} onClick={bukaTutup}
        className="-m-1 grid size-7 place-items-center rounded-full text-gray-500 hover:bg-gray-100 hover:text-[#6941c6] focus-visible:outline-2 focus-visible:outline-[#c8962a]">
        <IkonInfo className="size-3.5" aria-hidden />
      </button>
      {kedudukan && (
        <span id={id} role="tooltip" style={{ top: kedudukan.top, left: kedudukan.left, width: Math.min(LEBAR_INFO, innerWidth - 16) }}
          className="fixed z-[60] rounded-lg bg-[#0b2a4a] p-3 text-left text-xs leading-relaxed font-normal tracking-normal whitespace-normal text-white normal-case shadow-xl">
          {g && <span className="mb-1 block text-[13px] font-semibold text-[#e5c066]">{g.istilah}</span>}
          {teks ?? g?.maksud}
          {g?.contoh && <span className="mt-1.5 block text-white/75">Contoh: {g.contoh}</span>}
        </span>
      )}
    </span>
  );
}

/* ── Ringkasan bahasa mudah di atas setiap paparan ── */
export function RingkasanMudah({ ayat, tanya, soalan }: { ayat: ReactNode[]; tanya?: (q: string) => void; soalan?: string }) {
  if (!ayat.length) return null;
  return (
    <section aria-label="Ringkasan" className="rounded-xl bg-gradient-to-br from-[#6941c6]/[0.07] to-[#13406e]/[0.05] p-4 ring-1 ring-[#6941c6]/15 ring-inset sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <h2 className="flex items-center gap-2 text-sm font-semibold text-[#13406e]"><Sparkles className="size-4 text-[#6941c6]" aria-hidden /> Apa maksudnya</h2>
        {tanya && soalan && (
          <button type="button" onClick={() => tanya(soalan)} className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1 text-xs font-semibold text-[#6941c6] ring-1 ring-[#6941c6]/30 ring-inset hover:bg-[#6941c6]/5">
            <Bot className="size-3.5" aria-hidden /> Tanya Pembantu tentang ini
          </button>
        )}
      </div>
      <ul className="mt-2 space-y-1.5 text-sm leading-relaxed text-gray-800">
        {/* Isi dibungkus dalam satu span supaya teks dan <b> mengalir sebagai satu ayat (bukan item flex berasingan) */}
        {ayat.map((a, i) => <li key={i} className="flex gap-2.5"><span aria-hidden className="mt-[0.55rem] size-1.5 shrink-0 rounded-full bg-[#6941c6]" /><span className="min-w-0 flex-1">{a}</span></li>)}
      </ul>
      <p className="mt-2 text-[11px] text-gray-500">Dikira terus daripada data dan peraturan yang disahkan.</p>
    </section>
  );
}

/* ── Glosari penuh ── */
export function Glosari({ buka, tutup }: { buka: boolean; tutup: () => void }) {
  const [cari, setCari] = useState("");
  const q = cari.trim().toLowerCase();
  const senarai = Object.values(GLOSARI).filter((g) => !q || g.istilah.toLowerCase().includes(q) || g.maksud.toLowerCase().includes(q)).sort((a, b) => a.istilah.localeCompare(b.istilah));
  return (
    <Modal buka={buka} tutup={tutup} tajuk={<span className="flex items-center gap-2"><BookOpen className="size-5 text-[#6941c6]" aria-hidden /> Glosari istilah</span>} sub="Maksud istilah yang digunakan dalam Analisis PPK">
      <div className="relative">
        <Search className="pointer-events-none absolute top-2.5 left-3 size-4 text-gray-400" aria-hidden />
        <Input value={cari} onChange={(e) => setCari(e.target.value)} placeholder="Cari istilah, contohnya ambang" className="pl-9" aria-label="Cari istilah" />
      </div>
      <dl className="mt-4 max-h-[60vh] space-y-3 overflow-y-auto pr-1">
        {senarai.map((g) => (
          <div key={g.istilah} className="rounded-lg p-3 ring-1 ring-gray-200 ring-inset">
            <dt className="text-sm font-semibold text-gray-900">{g.istilah}</dt>
            <dd className="mt-1 text-sm leading-relaxed text-gray-700">{g.maksud}{g.contoh && <span className="mt-1 block text-xs text-gray-500">Contoh: {g.contoh}</span>}</dd>
          </div>
        ))}
        {!senarai.length && <p className="text-sm text-gray-500">Tiada istilah sepadan.</p>}
      </dl>
    </Modal>
  );
}
