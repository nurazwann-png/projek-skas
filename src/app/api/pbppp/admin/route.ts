import { NextResponse, type NextRequest } from "next/server";
import {
  adminPbppp, aksesPbppp, bacaTetapanPbppp, bersihGred, bersihHebahan, bersihPp, bersihTakwim, calonPemimpinSistem, cariPemimpin,
  namaDiSekolah, pegawaiPbppp, ppDariStor, ppKeStor, ppKosong, samaPp, sekolahPbppp, type PilihanPp,
} from "@/lib/pelayan/pbppp";
import { penggunaSemasa } from "@/lib/pelayan/sesi";
import {
  semuaPemimpinSekolah, semuaPenetapanPp, simpanInfoPegawai, simpanPemimpinSekolah, simpanPenetapanPp, simpanTetapanPbppp, tambahAudit, umumkan, tarikPengumuman, tambahHariMy,
  type PenggunaStor,
} from "@/lib/pelayan/stor";

// Panel Admin PBPPP: takwim PPD, penetapan PP1/PP2 (pegawai PPD dan pemimpin sekolah) dan hebahan fasa.
// Superadmin atau Admin PBPPP (pegawai PPD) sahaja. Tiada data PYD (sasaran, markah) dibaca atau disimpan di sini.
const jawab = (b: unknown, status = 200) => NextResponse.json(b, { status, headers: { "Cache-Control": "no-store" } });

async function pentadbir(req: NextRequest): Promise<PenggunaStor | Response> {
  const u = await penggunaSemasa(req);
  if (!u) return jawab({ ralat: "Sila log masuk." }, 401);
  if (!adminPbppp(u) || !(await aksesPbppp(u))) return jawab({ ralat: "Hanya Admin PBPPP boleh membuka panel ini." }, 403);
  return u;
}

const teks = (v: unknown, had: number) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, had) : "");

export async function GET(req: NextRequest) {
  const u = await pentadbir(req);
  if (u instanceof Response) return u;
  // Cadangan nama pengguna portal bagi satu sekolah (semasa admin menambah pemimpin sekolah)
  const kod = req.nextUrl.searchParams.get("sekolah");
  if (kod) return jawab({ nama: await namaDiSekolah(kod) });
  // Pengetua/Guru Besar dan Penolong Kanan yang berdaftar dalam portal (ikut jawatan profil)
  if (req.nextUrl.searchParams.get("calon")) return jawab({ calon: await calonPemimpinSistem() });
  const [pegawai, pp, tetapan, sekolah, pemimpin] = await Promise.all([pegawaiPbppp(), semuaPenetapanPp(), bacaTetapanPbppp(), sekolahPbppp(), semuaPemimpinSekolah()]);
  return jawab({
    pegawai, tetapan, sekolah,
    pp: Object.fromEntries(Object.entries(pp).map(([id, v]) => [id, ppDariStor(v)])),
    pemimpin: Object.values(pemimpin).map((p) => ({ id: p.id, kodSekolah: p.kodSekolah, jawatan: p.jawatan, gred: bersihGred(p.gred), nama: p.nama, ...ppDariStor(p) })),
  });
}

export async function PUT(req: NextRequest) {
  const u = await pentadbir(req);
  if (u instanceof Response) return u;
  let b: Record<string, unknown>;
  try { b = await req.json(); } catch { return jawab({ ralat: "Permintaan tidak sah." }, 400); }
  const audit = (tindakan: string, x: Record<string, unknown> = {}) =>
    tambahAudit({ t: Date.now(), olehId: u.id, olehNama: u.nama, tempat: "pbppp", tindakan, ...x }).catch(() => {});
  // Pengumuman automatik di kad Pengumuman dashboard (kegagalan tidak menggagalkan simpanan)
  const umumkanAuto = (v: { id: string; teks: string; tarikhAkhir: string; mula?: string; tarikh?: string }, app = "pbppp") =>
    umumkan({ ...v, tag: "PBPPP", app, url: "/pbppp/", dari: `Admin PBPPP · ${u.nama}` }, u.id).catch(() => {});
  // Pelantikan PP: satu pengumuman ringkas (bilangan sahaja; nama PYD dan PP tidak didedahkan kepada semua)
  const umumkanPenugasan = async () => {
    const [pp, pemimpin] = await Promise.all([semuaPenetapanPp(), semuaPemimpinSekolah()]);
    const ada = (x: { pp1?: string; pp2?: string; pp1Nama?: string; pp2Nama?: string }) => Boolean(x.pp1 || x.pp2 || x.pp1Nama || x.pp2Nama);
    const bPpd = Object.values(pp).filter(ada).length, bSek = Object.values(pemimpin).filter(ada).length;
    await umumkan({
      id: "auto_pbppp_pp", tag: "PBPPP", tarikhAkhir: tambahHariMy(14), dari: `Admin PBPPP · ${u.nama}`,
      teks: `Pelantikan PP1/PP2 PBPPP dikemas kini: ${bPpd} pegawai PPD dan ${bSek} pemimpin sekolah (Pengetua, Guru Besar, Penolong Kanan) telah ditetapkan Pegawai Penilai. Pegawai PPD yang dilantik sebagai PP boleh menyemak senarai PYD seliaan dalam Tugasan Saya.`,
    }, u.id).catch(() => {});
  };

  if (b.jenis === "takwim") {
    const tahun = Number(b.tahun);
    if (!Number.isInteger(tahun) || tahun < 2024 || tahun > 2100) return jawab({ ralat: "Tahun penilaian tidak sah." }, 400);
    const tetapan = await bacaTetapanPbppp();
    const t = bersihTakwim(b.takwim);
    if (Object.keys(t).length) tetapan.takwim[String(tahun)] = t;
    else delete tetapan.takwim[String(tahun)];
    await simpanTetapanPbppp(tetapan, u.id);
    await audit("pbppp-takwim", { tahun });
    if (Object.keys(t).length) await umumkanAuto({ id: `auto_pbppp_takwim_${tahun}`, teks: `Takwim PBPPP ${tahun} PPD Dalat telah ditetapkan. Semak tarikh setiap fasa dalam MyKeberhasilan PBPPP.`, tarikhAkhir: tambahHariMy(30) });
    else await tarikPengumuman(`auto_pbppp_takwim_${tahun}`).catch(() => {});
    return jawab({ tetapan });
  }

  if (b.jenis === "hebahan") {
    const tetapan = await bacaTetapanPbppp();
    if (typeof b.padam === "string") {
      tetapan.hebahan = tetapan.hebahan.filter((h) => h.id !== b.padam);
      await tarikPengumuman(`auto_pbppp_h_${b.padam}`).catch(() => {});
    } else {
      const h = bersihHebahan(b.hebahan, u.id);
      if (!h) return jawab({ ralat: "Tajuk hebahan diperlukan." }, 400);
      if (h.mula && h.tamat && h.tamat < h.mula) return jawab({ ralat: "Tarikh tamat mesti selepas tarikh mula." }, 400);
      const i = tetapan.hebahan.findIndex((x) => x.id === h.id);
      if (i >= 0) tetapan.hebahan[i] = h;
      else tetapan.hebahan.unshift(h);
      tetapan.hebahan = tetapan.hebahan.slice(0, 30);
      await umumkanAuto({ id: `auto_pbppp_h_${h.id}`, teks: h.teks ? `${h.tajuk}: ${h.teks}` : h.tajuk, tarikhAkhir: h.tamat || "", mula: h.mula || undefined, tarikh: h.mula || undefined });
    }
    await simpanTetapanPbppp(tetapan, u.id);
    await audit("pbppp-hebahan", { bil: tetapan.hebahan.length });
    return jawab({ tetapan });
  }

  // PP1/PP2 (pegawai PPD atau pemimpin sekolah): sahkan kedua-dua pilihan
  if (b.jenis === "pp" || b.jenis === "pemimpin") {
    const pegawai = new Set((await pegawaiPbppp()).map((p) => p.id));
    const pp1 = bersihPp(b.pp1, pegawai, "PP1"), pp2 = bersihPp(b.pp2, pegawai, "PP2");
    if (typeof pp1 === "string") return jawab({ ralat: pp1 }, 400);
    if (typeof pp2 === "string") return jawab({ ralat: pp2 }, 400);
    if (samaPp(pp1, pp2)) return jawab({ ralat: "PP1 dan PP2 mestilah pegawai yang berbeza." }, 400);
    const asas = { ...ppKeStor(pp1, pp2), oleh: u.id, t: Date.now() };
    const kosong = (a: PilihanPp, c: PilihanPp) => ppKosong(a) && ppKosong(c);

    if (b.jenis === "pp") {
      const id = String(b.id || "");
      if (!pegawai.has(id)) return jawab({ ralat: "Pegawai tidak dijumpai." }, 400);
      if (pp1.id === id || pp2.id === id) return jawab({ ralat: "PYD tidak boleh menjadi PP1 atau PP2 sendiri." }, 400);
      await simpanPenetapanPp(id, kosong(pp1, pp2) ? null : asas);
      await audit("pbppp-pp", { pyd: id });
      await umumkanPenugasan();
      return jawab({ ok: true });
    }

    // Pemimpin sekolah: Pengetua/Guru Besar dan Penolong Kanan (PP dilantik dalam kalangan pegawai PPD atau ditaip)
    const sekolah = new Set((await sekolahPbppp()).map((s) => s.kod));
    const kodSekolah = String(b.kodSekolah || "");
    const nama = teks(b.nama, 100).toLocaleUpperCase("ms-MY"), jawatan = teks(b.jawatan, 60), gred = bersihGred(b.gred);
    if (!sekolah.has(kodSekolah)) return jawab({ ralat: "Pilih sekolah seliaan." }, 400);
    if (nama.length < 3) return jawab({ ralat: "Nama PYD diperlukan." }, 400);
    if (!jawatan) return jawab({ ralat: "Jawatan PYD diperlukan." }, 400);
    if ((pp1.nama && pp1.nama === nama) || (pp2.nama && pp2.nama === nama)) return jawab({ ralat: "PYD tidak boleh menjadi PP1 atau PP2 sendiri." }, 400);
    const semua = await semuaPemimpinSekolah();
    const id = typeof b.id === "string" && semua[b.id] ? b.id : `pm_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
    if (!semua[id] && Object.keys(semua).length >= 500) return jawab({ ralat: "Had 500 rekod pemimpin sekolah dicapai." }, 400);
    await simpanPemimpinSekolah(id, { id, kodSekolah, jawatan, gred: gred || undefined, nama, pydId: semua[id]?.pydId, ...asas });
    await audit("pbppp-pemimpin", { id, kodSekolah });
    await umumkanPenugasan();
    return jawab({ id });
  }

  // Import pukal: daripada sistem (pydId) atau fail muat naik (kod/nama sekolah, PP sebagai nama).
  // Rekod sedia ada (padanan pengguna atau nama + sekolah) dikemas kini; PP lama dikekalkan jika lajur PP kosong.
  if (b.jenis === "importPemimpin") {
    const baris = Array.isArray(b.rekod) ? b.rekod.slice(0, 500) : [];
    if (!baris.length) return jawab({ ralat: "Tiada rekod untuk diimport." }, 400);
    const [pegawaiS, sekolahS, semua] = await Promise.all([pegawaiPbppp(), sekolahPbppp(), semuaPemimpinSekolah()]);
    const norm = (x: string) => x.toLocaleUpperCase("ms-MY").replace(/\s+/g, " ").trim();
    const pegawaiIkutNama = new Map(pegawaiS.map((p) => [norm(p.nama), p.id]));
    const sekolahIkut = new Map<string, string>();
    for (const s of sekolahS) { sekolahIkut.set(norm(s.kod), s.kod); sekolahIkut.set(norm(s.nama), s.kod); }
    const ppDariNama = (v: unknown, jawatan: unknown, gred: unknown): PilihanPp => {
      const n = norm(teks(v, 100));
      if (!n) return { id: "", nama: "" };
      const id = pegawaiIkutNama.get(n);
      return id ? { id, nama: "" } : { id: "", nama: n, jawatan: teks(jawatan, 80), gred: bersihGred(gred) };
    };
    const rekod = Object.values(semua);
    let baru = 0, kemas = 0;
    const gagal: string[] = [];
    for (const [i, r0] of baris.entries()) {
      const r = (r0 && typeof r0 === "object" ? r0 : {}) as Record<string, unknown>;
      const kodSekolah = sekolahIkut.get(norm(teks(r.sekolah, 120))) || "";
      const nama = norm(teks(r.nama, 100)), jawatan = teks(r.jawatan, 60);
      const pydId = typeof r.pydId === "string" ? r.pydId : undefined;
      if (!kodSekolah) { gagal.push(`Baris ${i + 1}: sekolah "${teks(r.sekolah, 60)}" tidak dikenali`); continue; }
      if (nama.length < 3 || !jawatan) { gagal.push(`Baris ${i + 1}: nama dan jawatan diperlukan`); continue; }
      const ada = cariPemimpin(rekod, { pydId, kodSekolah, nama });
      let pp1 = ppDariNama(r.pp1, r.pp1Jawatan, r.pp1Gred), pp2 = ppDariNama(r.pp2, r.pp2Jawatan, r.pp2Gred);
      if (ppKosong(pp1) && ada) pp1 = ppDariStor(ada).pp1;
      if (ppKosong(pp2) && ada) pp2 = ppDariStor(ada).pp2;
      if (samaPp(pp1, pp2)) { gagal.push(`Baris ${i + 1}: PP1 dan PP2 sama`); continue; }
      if (!ada && rekod.length >= 500) { gagal.push(`Baris ${i + 1}: had 500 rekod dicapai`); continue; }
      const id = ada?.id || `pm_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
      // Daripada sistem (pydId) bagi rekod sedia ada: kemas kini gred sahaja; nama/jawatan/sekolah yang disunting admin dikekalkan
      const kekal = Boolean(ada && pydId);
      const v = {
        id, kodSekolah: kekal ? ada!.kodSekolah : kodSekolah, jawatan: kekal ? ada!.jawatan : jawatan, nama: kekal ? ada!.nama : nama,
        gred: bersihGred(r.gred) || ada?.gred, pydId: pydId || ada?.pydId, ...ppKeStor(pp1, pp2), oleh: u.id, t: Date.now(),
      };
      await simpanPemimpinSekolah(id, v);
      if (ada) { Object.assign(ada, v); kemas++; } else { rekod.push(v); baru++; }
    }
    await audit("pbppp-pemimpin-import", { baru, kemas, gagal: gagal.length });
    if (baru || kemas) await umumkanPenugasan();
    return jawab({ baru, kemas, gagal: gagal.slice(0, 20), bilGagal: gagal.length });
  }

  // Jawatan dan gred pegawai PPD (untuk penentuan PP)
  if (b.jenis === "infoPegawai") {
    const id = String(b.id || "");
    if (!(await pegawaiPbppp()).some((p) => p.id === id)) return jawab({ ralat: "Pegawai tidak dijumpai." }, 400);
    const jawatan = teks(b.jawatan, 80), gred = bersihGred(b.gred);
    await simpanInfoPegawai(id, jawatan || gred ? { jawatan: jawatan || undefined, gred: gred || undefined, oleh: u.id, t: Date.now() } : null);
    await audit("pbppp-info-pegawai", { id });
    return jawab({ ok: true, jawatan, gred });
  }

  if (b.jenis === "padamPemimpin") {
    const id = String(b.id || "");
    await simpanPemimpinSekolah(id, null);
    await audit("pbppp-pemimpin-padam", { id });
    return jawab({ ok: true });
  }
  return jawab({ ralat: "Jenis kemas kini tidak dikenali." }, 400);
}
