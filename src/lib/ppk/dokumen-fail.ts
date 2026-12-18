// Penjana fail dokumen (Word .docx dan PDF) daripada satu model dokumen ringkas.
// Kedua-dua pustaka dimuatkan hanya apabila pengguna menekan butang (import dinamik), jadi tidak membebankan aplikasi.

export interface Run { t: string; b?: boolean }
export type Blok =
  | { j: "kepala"; jenis?: string; tajuk?: string }
  | { j: "sulit" }
  | { j: "h"; t: string }
  | { j: "p"; t: string | Run[]; kecil?: boolean; atas?: number; kanan?: boolean }
  | { j: "senarai"; y: string[] }
  | { j: "kv"; b: [string, string | undefined][] }
  | { j: "grid"; kepala: string[]; lebar: number[]; baris: string[][]; jumlah?: string[] }
  | { j: "ttd"; k: Run[][] }
  | { j: "gambar"; g: GambarDok[] }
  | { j: "halaman" };
export interface GambarDok { data: string; w: number; h: number; kapsyen?: string } // data = data URL JPEG/PNG
export interface Dok { tajuk: string; fail: string; blok: Blok[]; padat?: boolean } // padat: muatkan dalam satu muka surat (OPR)
export type Format = "docx" | "pdf";

export const ORG = "Pejabat Pendidikan Daerah Dalat · Jabatan Pendidikan Negeri Sarawak";
const runs = (t: string | Run[]): Run[] => (typeof t === "string" ? [{ t }] : t);
const bersihSenarai = (y: string[]) => y.map((i) => i.trim()).filter(Boolean);
const namaFail = (s: string) => {
  const t = s.replace(/[\\/:*?"<>|]+/g, "").replace(/\s+/g, " ").trim();
  return (t.length > 90 ? t.slice(0, t.lastIndexOf(" ", 90) > 40 ? t.lastIndexOf(" ", 90) : 90) : t) || "dokumen";
};

function simpanBlob(blob: Blob, nama: string) {
  const url = URL.createObjectURL(blob);
  const a = Object.assign(document.createElement("a"), { href: url, download: nama });
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

export async function muatTurunDok(d: Dok, f: Format) {
  const blob = f === "docx" ? await keDocx(d) : await kePdf(d);
  simpanBlob(blob, `${namaFail(d.fail)}.${f}`);
}

/* ── Word (.docx) ─────────────────────────────────────────────────────── */
async function keDocx(d: Dok): Promise<Blob> {
  const x = await import("docx");
  const { Document, Packer, Paragraph, TextRun, Table, TableRow, TableCell, WidthType, AlignmentType, BorderStyle, ShadingType, ImageRun } = x;
  const FON = "Arial";
  const k = d.padat ? 0.84 : 1, sz = (n: number) => Math.round(n * k), jr = (n: number) => Math.round(n * (d.padat ? 0.6 : 1));
  const garis = { style: BorderStyle.SINGLE, size: 4, color: "555555" };
  const sempadan = { top: garis, bottom: garis, left: garis, right: garis };
  const tiada = { style: BorderStyle.NONE, size: 0, color: "FFFFFF" };
  const tanpaSempadan = { top: tiada, bottom: tiada, left: tiada, right: tiada };
  const teks = (r: Run[], o: { saiz?: number; caps?: boolean } = {}) =>
    r.flatMap((u) => u.t.split("\n").map((baris, i) => new TextRun({ text: o.caps ? baris.toUpperCase() : baris, bold: u.b, font: FON, size: sz(o.saiz ?? 22), break: i ? 1 : undefined })));
  const para = (r: Run[], o: { saiz?: number; caps?: boolean; tengah?: boolean; kanan?: boolean; atas?: number; bawah?: number; halaman?: boolean } = {}) =>
    new Paragraph({ children: teks(r, o), alignment: o.tengah ? AlignmentType.CENTER : o.kanan ? AlignmentType.RIGHT : undefined, spacing: { before: jr(o.atas ?? 0), after: jr(o.bawah ?? 60) }, pageBreakBefore: o.halaman });
  const sel = (r: Run[], lebar: number, o: { kepala?: boolean; tebal?: boolean } = {}) => new TableCell({
    children: [para(r.map((u) => ({ ...u, b: u.b || o.kepala || o.tebal })), { saiz: 20, bawah: 0 })],
    width: { size: lebar, type: WidthType.PERCENTAGE }, borders: sempadan,
    shading: o.kepala ? { type: ShadingType.CLEAR, color: "auto", fill: "EEEEEE" } : undefined,
    margins: { top: 50, bottom: 50, left: 100, right: 100 },
  });
  const jadual = (baris: InstanceType<typeof TableRow>[]) => new Table({ rows: baris, width: { size: 100, type: WidthType.PERCENTAGE } });

  const anak: (InstanceType<typeof Paragraph> | InstanceType<typeof Table>)[] = [];
  let halamanBaru = false;
  const tolak = (p: InstanceType<typeof Paragraph> | InstanceType<typeof Table>) => { anak.push(p); halamanBaru = false; };
  for (const b of d.blok) {
    switch (b.j) {
      case "halaman": halamanBaru = true; break;
      case "sulit": tolak(para([{ t: "SULIT", b: true }], { tengah: true, saiz: 20, halaman: halamanBaru })); break;
      case "kepala": {
        tolak(para([{ t: ORG.toUpperCase() }], { tengah: true, saiz: 20, halaman: halamanBaru, bawah: 20 }));
        if (b.jenis) anak.push(para([{ t: b.jenis }], { tengah: true, saiz: 18, bawah: 20 }));
        if (b.tajuk) anak.push(para([{ t: b.tajuk, b: true }], { tengah: true, saiz: 27, caps: true, bawah: 40 }));
        anak.push(new Paragraph({ border: { bottom: { style: BorderStyle.SINGLE, size: 12, color: "111111", space: 1 } }, spacing: { after: 200 }, children: [] }));
        break;
      }
      case "h": tolak(para([{ t: b.t, b: true }], { caps: true, atas: 220, bawah: 80, halaman: halamanBaru })); break;
      case "p": tolak(para(runs(b.t), { saiz: b.kecil ? 18 : 22, atas: b.atas ?? 40, kanan: b.kanan, halaman: halamanBaru })); break;
      case "senarai": {
        const y = bersihSenarai(b.y);
        if (!y.length) { tolak(para([{ t: "–" }])); break; }
        y.forEach((i) => tolak(new Paragraph({ children: teks([{ t: i }]), bullet: { level: 0 }, spacing: { after: 40 } })));
        break;
      }
      case "kv": tolak(jadual(b.b.map(([k, v]) => new TableRow({ children: [sel([{ t: k }], 32, { kepala: true }), sel([{ t: v?.trim() ? v : "–" }], 68)] })))); break;
      case "grid": tolak(jadual([
        new TableRow({ tableHeader: true, children: b.kepala.map((h, i) => sel([{ t: h }], b.lebar[i], { kepala: true })) }),
        ...b.baris.map((r) => new TableRow({ children: r.map((c, i) => sel([{ t: c || "–" }], b.lebar[i])) })),
        ...(b.jumlah ? [new TableRow({ children: b.jumlah.map((c, i) => sel([{ t: c }], b.lebar[i], { tebal: true })) })] : []),
      ])); break;
      case "gambar": {
        if (!b.g.length) break;
        const n = b.g.length, lebarPx = (d.padat ? 690 : 650) / n - 12, tinggiPx = d.padat ? (n > 2 ? 105 : 130) : n > 2 ? 180 : 250;
        const bait = (u: string) => Uint8Array.from(atob(u.split(",")[1]), (c) => c.charCodeAt(0));
        tolak(new Table({
          width: { size: 100, type: WidthType.PERCENTAGE },
          rows: [new TableRow({ children: b.g.map((g) => {
            const k = Math.min(lebarPx / g.w, tinggiPx / g.h);
            return new TableCell({
              width: { size: Math.floor(100 / n), type: WidthType.PERCENTAGE }, borders: tanpaSempadan, margins: { left: 40, right: 40 },
              children: [
                new Paragraph({ alignment: AlignmentType.CENTER, children: [new ImageRun({ type: g.data.startsWith("data:image/png") ? "png" : "jpg", data: bait(g.data), transformation: { width: Math.round(g.w * k), height: Math.round(g.h * k) } })] }),
                ...(g.kapsyen ? [para([{ t: g.kapsyen }], { tengah: true, saiz: 16, bawah: 0 })] : []),
              ],
            });
          }) })],
        }));
        break;
      }
      case "ttd": {
        const w = Math.floor(100 / b.k.length);
        anak.push(para([{ t: "" }], { atas: 300 }));
        tolak(new Table({
          width: { size: 100, type: WidthType.PERCENTAGE },
          rows: [new TableRow({ children: b.k.map((r) => new TableCell({
            width: { size: w, type: WidthType.PERCENTAGE },
            borders: { ...tanpaSempadan, top: { style: BorderStyle.DOTTED, size: 6, color: "333333" } },
            margins: { top: 60, left: 60, right: 200 },
            children: [para(r, { saiz: 20 })],
          })) })],
        }));
        break;
      }
    }
  }
  const doc = new Document({
    creator: "Analisis PPK · PPD Dalat", title: d.tajuk,
    styles: { default: { document: { run: { font: FON, size: 22 } } } },
    sections: [{ properties: { page: { size: { width: 11906, height: 16838 }, margin: d.padat ? { top: 680, bottom: 680, left: 720, right: 720 } : { top: 1020, bottom: 907, left: 1020, right: 1020 } } }, children: anak }],
  });
  return Packer.toBlob(doc);
}

/* ── PDF ──────────────────────────────────────────────────────────────── */
async function kePdf(d: Dok): Promise<Blob> {
  type C = import("pdfmake/interfaces").Content;
  const m = await import("pdfmake/build/pdfmake");
  const pdfMake = ((m as unknown as { default?: typeof m }).default ?? m) as typeof import("pdfmake");
  const vfsMod = await import("pdfmake/build/vfs_fonts");
  pdfMake.addVirtualFileSystem(((vfsMod as unknown as { default?: unknown }).default ?? vfsMod) as Parameters<typeof pdfMake.addVirtualFileSystem>[0]);

  const k = d.padat ? 0.84 : 1, fs = (n: number) => Math.round(n * k * 10) / 10, jr = (n: number) => n * (d.padat ? 0.6 : 1);
  const teks = (r: Run[]) => r.map((u) => ({ text: u.t, bold: u.b }));
  const garis = { hLineColor: () => "#555555", vLineColor: () => "#555555", hLineWidth: () => 0.6, vLineWidth: () => 0.6, paddingLeft: () => 5, paddingRight: () => 5, paddingTop: () => 3, paddingBottom: () => 3 };
  const kandungan: C[] = [];
  let pecah = false;
  const tolak = (c: C) => { kandungan.push(pecah ? ({ stack: [c], pageBreak: "before" } as C) : c); pecah = false; };
  for (const b of d.blok) {
    switch (b.j) {
      case "halaman": pecah = true; break;
      case "sulit": tolak({ text: "SULIT", bold: true, alignment: "center", fontSize: fs(10), characterSpacing: 2, margin: [0, 0, 0, 4] }); break;
      case "kepala": tolak({ stack: [
        { text: ORG.toUpperCase(), fontSize: fs(9.5), alignment: "center" },
        ...(b.jenis ? [{ text: b.jenis, fontSize: fs(9), color: "#444444", alignment: "center", margin: [0, 2, 0, 0] } as C] : []),
        ...(b.tajuk ? [{ text: b.tajuk.toUpperCase(), bold: true, fontSize: fs(13), alignment: "center", margin: [0, 5, 0, 0] } as C] : []),
        { canvas: [{ type: "line", x1: 0, y1: 0, x2: 515, y2: 0, lineWidth: 1.5 }], margin: [0, 7, 0, 10] },
      ] }); break;
      case "h": tolak({ text: b.t.toUpperCase(), bold: true, fontSize: fs(10.5), margin: [0, jr(10), 0, jr(4)] }); break;
      case "p": tolak({ text: teks(runs(b.t)), fontSize: fs(b.kecil ? 9 : 10.5), color: b.kecil ? "#444444" : undefined, alignment: b.kanan ? "right" : "justify", margin: [0, jr((b.atas ?? 40) / 20), 0, jr(3)] }); break;
      case "senarai": { const y = bersihSenarai(b.y); tolak(y.length ? { ul: y, fontSize: fs(10.5), margin: [0, 0, 0, 3] } : { text: "–", fontSize: fs(10.5) }); break; }
      case "kv": tolak({ table: { widths: ["32%", "*"], body: b.b.map(([k, v]) => [{ text: k, bold: true, fillColor: "#EEEEEE", fontSize: fs(9.5) }, { text: v?.trim() ? v : "–", fontSize: fs(9.5) }]) }, layout: garis, margin: [0, 2, 0, 4] }); break;
      case "grid": tolak({ table: { headerRows: 1, widths: b.lebar.map((w) => `${w}%`), body: [
        b.kepala.map((h) => ({ text: h, bold: true, fillColor: "#EEEEEE", fontSize: fs(9.5) })),
        ...b.baris.map((r) => r.map((c) => ({ text: c || "–", fontSize: fs(9.5) }))),
        ...(b.jumlah ? [b.jumlah.map((c) => ({ text: c, bold: true, fontSize: fs(9.5) }))] : []),
      ] }, layout: garis, margin: [0, 2, 0, 4] }); break;
      case "gambar": {
        if (!b.g.length) break;
        const n = b.g.length, ruang = 10, lebar = ((d.padat ? 523 : 515) - ruang * (n - 1)) / n, tinggi = d.padat ? (n > 2 ? 80 : 100) : n > 2 ? 140 : 190;
        tolak({ columns: b.g.map((g) => ({ width: lebar, stack: [
          { image: g.data, fit: [lebar, tinggi], alignment: "center" },
          ...(g.kapsyen ? [{ text: g.kapsyen, fontSize: fs(8), color: "#444444", alignment: "center", margin: [0, 2, 0, 0] } as C] : []),
        ] })), columnGap: ruang, margin: [0, 4, 0, 2] } as C);
        break;
      }
      case "ttd": tolak({ columns: b.k.map((r) => ({ stack: [
        { canvas: [{ type: "line", x1: 0, y1: 0, x2: 150, y2: 0, lineWidth: 0.6, dash: { length: 2 } }] },
        { text: teks(r), fontSize: fs(9.5), margin: [0, 3, 0, 0] },
      ] })), columnGap: 18, margin: [0, jr(26), 0, 0] }); break;
    }
  }
  const def: import("pdfmake/interfaces").TDocumentDefinitions = {
    info: { title: d.tajuk, creator: "Analisis PPK · PPD Dalat" },
    pageSize: "A4", pageMargins: d.padat ? [36, 34, 36, 34] : [40, 46, 40, 46],
    defaultStyle: { font: "Roboto", fontSize: fs(10.5), lineHeight: d.padat ? 1.06 : 1.2 },
    content: kandungan,
    footer: (cur, n) => ({ text: `${cur} / ${n}`, alignment: "center", fontSize: fs(8), color: "#666666", margin: [0, 16, 0, 0] }),
  };
  return pdfMake.createPdf(def).getBlob();
}
