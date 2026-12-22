// Kepala surat rasmi untuk semua cetakan portal (Laporan, e-Fasiliti, SPM).
// Dua bentuk: kepalaSuratHtml() untuk cetakan iframe (rentetan HTML), dan komponen <KepalaSurat />.
// Nombor halaman dan kaki halaman ditambah melalui @page (Chrome / Edge 131+).

export interface MaklumatSurat {
  tajuk: string;
  sub?: string;
  /** Kod ringkas jenis dokumen untuk nombor rujukan, contohnya "SKPM", "SPM", "EFAS" */
  jenis: string;
  oleh?: string;
}

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

// Nombor rujukan cetakan: PPDDLT/<JENIS>/<YYYYMMDD>-<HHMM> (waktu Malaysia)
export function rujukanCetakan(jenis: string, d = new Date()) {
  const my = new Date(d.getTime() + 8 * 3600_000).toISOString();
  return `PPDDLT/${jenis.toUpperCase()}/${my.slice(0, 10).replace(/-/g, "")}-${my.slice(11, 16).replace(":", "")}`;
}
export function tarikhCetakan(d = new Date()) {
  return d.toLocaleString("ms-MY", { day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Kuching" });
}

export const CSS_SURAT = `
@page { size: A4; margin: 16mm 14mm 18mm;
  @bottom-left { content: "Portal Pengurusan Digital PPD Dalat"; font: 8pt 'Public Sans', system-ui, sans-serif; color: #62748e; }
  @bottom-right { content: "Halaman " counter(page) " / " counter(pages); font: 8pt 'Public Sans', system-ui, sans-serif; color: #62748e; }
}
.ks { display: grid; grid-template-columns: auto 1fr; gap: 4mm; align-items: center; padding-bottom: 3mm; border-bottom: 2px solid #c8962a; margin-bottom: 4mm; font-family: 'Public Sans', system-ui, sans-serif; color: #0b2a4a; }
.ks img { width: 17mm; height: auto; }
.ks .org1 { font-size: 8pt; font-weight: 700; letter-spacing: .08em; text-transform: uppercase; color: #45556c; }
.ks .org2 { font-size: 12pt; font-weight: 800; margin-top: 1px; }
.ks .org3 { font-size: 8pt; color: #62748e; margin-top: 1px; }
.ks-tajuk { font-family: 'Public Sans', system-ui, sans-serif; margin: 0 0 1.5mm; }
.ks-tajuk h1 { font-size: 14pt; font-weight: 800; color: #0b2a4a; margin: 0; }
.ks-tajuk p { font-size: 9.5pt; color: #45556c; margin: 1mm 0 0; }
.ks-meta { display: flex; flex-wrap: wrap; gap: 1mm 6mm; font-family: 'Public Sans', system-ui, sans-serif; font-size: 8.5pt; color: #45556c; margin-bottom: 5mm; padding: 2mm 3mm; background: #f1f5f9; border-radius: 1.5mm; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
.ks-meta b { color: #0b2a4a; font-weight: 700; }
`;

export function kepalaSuratHtml(m: MaklumatSurat, asal = "") {
  return `<header class="ks">
  <img src="${asal}/assets/logo-kpm.jpg" alt="Jata Negara">
  <div><div class="org1">Kementerian Pendidikan Malaysia</div><div class="org2">Pejabat Pendidikan Daerah Dalat</div><div class="org3">Dalat, Bahagian Mukah, Sarawak</div></div>
</header>
<div class="ks-tajuk"><h1>${esc(m.tajuk)}</h1>${m.sub ? `<p>${esc(m.sub)}</p>` : ""}</div>
<div class="ks-meta"><span>Rujukan: <b>${esc(rujukanCetakan(m.jenis))}</b></span><span>Tarikh cetak: <b>${esc(tarikhCetakan())}</b></span>${m.oleh ? `<span>Dicetak oleh: <b>${esc(m.oleh)}</b></span>` : ""}</div>`;
}
