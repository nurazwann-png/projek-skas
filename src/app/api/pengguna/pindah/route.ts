import { NextResponse, type NextRequest } from "next/server";
import { penggunaSemasa, tidakSah } from "@/lib/pelayan/sesi";
import {
  bacaKoleksi, bacaPermohonanPindah, bolehUrusSekolah, cariPengguna, KELUAR_DAERAH, pindahPengguna, semuaPermohonanPindah, senaraiPengguna, simpanPermohonanPindah, tambahAudit,
  type PenggunaStor, type PermohonanPindah,
} from "@/lib/pelayan/stor";
import { adaSkopAkaun, bolehUrusAkaun, kodDalamSkopAdmin } from "@/lib/pelayan/skop-stor";

// Pertukaran sekolah atau pejabat (termasuk pegawai PPD ke sekolah, sekolah ke PPD, dan keluar daerah).
// - Pengguna: mohon / batal permohonan sendiri. Pengguna tidak boleh menukar sekolah sendiri secara terus.
// - Pentadbir Sekolah / Admin: laporkan guru di sekolahnya yang telah berpindah tanpa memohon (Superadmin memutuskan).
// - Superadmin: lihat permohonan, lulus / tolak, atau pindah terus mana-mana pengguna (termasuk mengaktifkan semula akaun keluar daerah).
// - Admin aplikasi (SK@S, e-Fasiliti, SPM): sama seperti Superadmin, tetapi hanya bagi pengguna sekolah dalam skop
//   aplikasinya dan ke sekolah dalam skop yang sama (atau keluar daerah). Lihat kodDalamSkopAdmin() dalam skop-stor.ts.
const jawab = (b: unknown, status = 200) => NextResponse.json(b, { status, headers: { "Cache-Control": "no-store" } });
const superadmin = (u: PenggunaStor) => u.roles.includes("superadmin");
const teks = (v: unknown, had: number) => String(v ?? "").replace(/\s+/g, " ").trim().slice(0, had);
type Org = { kod: string; nama: string; jenis?: string };

export async function GET(req: NextRequest) {
  const u = await penggunaSemasa(req);
  if (!u) return tidakSah();
  const milikSaya = await bacaPermohonanPindah(u.id);
  if (!superadmin(u) && adaSkopAkaun(u)) {
    // Admin aplikasi: permohonan dan akaun keluar daerah bagi pengguna sekolah dalam skopnya
    const [semua, pengguna, org] = await Promise.all([semuaPermohonanPindah(), senaraiPengguna(), bacaKoleksi<Org[]>("ppd_organisasi")]);
    const o = org || [], dalam = kodDalamSkopAdmin(u, o), peta = new Map(pengguna.map((x) => [x.id, x]));
    const menunggu = Object.values(semua).filter((m) => m.status === "menunggu" && bolehUrusAkaun(u, peta.get(m.uid), o)).sort((a, b) => a.t - b.t)
      .map((m) => ({ ...m, bolehLulus: !m.ke || m.ke === KELUAR_DAERAH || dalam(m.ke) }));
    const keluar = pengguna.filter((x) => x.keluar && bolehUrusAkaun(u, x, o)).map((x) => ({ id: x.id, nama: x.nama, emel: x.emel, keluar: x.keluar }));
    return jawab({ saya: milikSaya || null, menunggu, keluar, admin: true });
  }
  if (!superadmin(u)) {
    // Pentadbir sekolah: permohonan/laporan yang menunggu bagi pengguna di sekolahnya
    if (u.belumSah) {
      // Hanya ya/tidak: siapa Pentadbir sekolah tidak didedahkan kepada pengguna yang belum disahkan
      const adaPentadbir = !!u.kodSekolah && (await senaraiPengguna()).some((x) => x.id !== u.id && x.kodSekolah === u.kodSekolah && !x.keluar && !x.belumSah && x.roles.some((r) => r.startsWith("sekolah_")));
      return jawab({ saya: milikSaya || null, adaPentadbir });
    }
    if (!u.roles.some((r) => r.startsWith("sekolah_"))) return jawab({ saya: milikSaya || null });
    const sekolah = Object.values(await semuaPermohonanPindah()).filter((m) => m.status === "menunggu" && m.dari === u.kodSekolah && m.uid !== u.id)
      .map((m) => ({ uid: m.uid, nama: m.nama, ke: m.ke, t: m.t, dilapor: m.dilapor || null }));
    return jawab({ saya: milikSaya || null, sekolah });
  }
  const [semua, pengguna] = await Promise.all([semuaPermohonanPindah(), senaraiPengguna()]);
  const menunggu = Object.values(semua).filter((m) => m.status === "menunggu").sort((a, b) => a.t - b.t);
  const keluar = pengguna.filter((x) => x.keluar).map((x) => ({ id: x.id, nama: x.nama, emel: x.emel, keluar: x.keluar }));
  return jawab({ saya: milikSaya || null, menunggu, keluar });
}

export async function POST(req: NextRequest) {
  const u = await penggunaSemasa(req);
  if (!u) return tidakSah();
  const b = await req.json().catch(() => ({}));
  const org = ((await bacaKoleksi<Org[]>("ppd_organisasi")) || []);
  const sah = (kod: string) => kod === KELUAR_DAERAH || org.some((o) => o.kod === kod);

  // Pengguna memohon pertukaran (satu permohonan aktif bagi setiap pengguna)
  if (b.tindakan === "mohon") {
    const ke = teks(b.ke, 40), sebab = teks(b.sebab, 300), keTeks = teks(b.keTeks, 120);
    if (!sah(ke)) return jawab({ ralat: "Pilih sekolah atau pejabat baharu daripada senarai." }, 400);
    if (ke === u.kodSekolah) return jawab({ ralat: "Anda sudah berada di sekolah atau pejabat ini." }, 400);
    if (sebab.length < 5) return jawab({ ralat: "Nyatakan sebab atau rujukan surat pertukaran." }, 400);
    const m: PermohonanPindah = { uid: u.id, nama: u.nama, emel: u.emel, dari: u.kodSekolah, ke, ...(ke === KELUAR_DAERAH && keTeks ? { keTeks } : {}), sebab, status: "menunggu", t: Date.now() };
    await simpanPermohonanPindah(u.id, m, u.id);
    await tambahAudit({ t: Date.now(), olehId: u.id, olehNama: u.nama, tempat: "dashboard", tindakan: "mohon-pindah", sasaranId: u.id, sasaranNama: u.nama, ke });
    return jawab({ ok: true, saya: m });
  }
  if (b.tindakan === "batal") {
    const m = await bacaPermohonanPindah(u.id);
    if (m?.status === "menunggu") await simpanPermohonanPindah(u.id, null, u.id);
    return jawab({ ok: true, saya: null });
  }
  // Pengguna menutup makluman keputusan (lulus / tolak) yang telah dibaca
  if (b.tindakan === "faham") {
    const m = await bacaPermohonanPindah(u.id);
    if (m && m.status !== "menunggu") await simpanPermohonanPindah(u.id, null, u.id);
    return jawab({ ok: true, saya: null });
  }

  // Pentadbir sekolah melaporkan guru yang telah berpindah (destinasi boleh tidak diketahui)
  if (b.tindakan === "lapor") {
    const t = await cariPengguna(teks(b.uid, 60));
    if (!t || t.keluar) return jawab({ ralat: "Pengguna tidak dijumpai." }, 404);
    if (t.id === u.id) return jawab({ ralat: "Untuk diri sendiri, gunakan Tukar sekolah / pejabat." }, 400);
    if (!bolehUrusSekolah(u, t, org)) return jawab({ ralat: "Anda hanya boleh melaporkan pengguna di sekolah anda." }, 403);
    const ke = teks(b.ke, 40), sebab = teks(b.sebab, 300), keTeks = teks(b.keTeks, 120);
    if (ke && !sah(ke)) return jawab({ ralat: "Pilih destinasi daripada senarai, atau Tidak diketahui." }, 400);
    if (ke && ke === t.kodSekolah) return jawab({ ralat: "Destinasi sama dengan sekolah semasa." }, 400);
    if (sebab.length < 5) return jawab({ ralat: "Nyatakan maklumat pertukaran (contohnya tarikh berkuat kuasa)." }, 400);
    const ada = await bacaPermohonanPindah(t.id);
    if (ada?.status === "menunggu") return jawab({ ralat: "Sudah ada permohonan pertukaran yang menunggu bagi pengguna ini." }, 400);
    const m: PermohonanPindah = { uid: t.id, nama: t.nama, emel: t.emel, dari: t.kodSekolah, ke, ...(ke === KELUAR_DAERAH && keTeks ? { keTeks } : {}), sebab, status: "menunggu", t: Date.now(), dilapor: { id: u.id, nama: u.nama } };
    await simpanPermohonanPindah(t.id, m, u.id);
    await tambahAudit({ t: Date.now(), olehId: u.id, olehNama: u.nama, tempat: "ppd-dalat", tindakan: "lapor-pindah", sasaranId: t.id, sasaranNama: t.nama, ke });
    return jawab({ ok: true });
  }

  const uid = teks(b.uid, 60);
  // Admin aplikasi: pengguna sekolah dalam skopnya sahaja (destinasi disemak di bawah)
  if (!superadmin(u)) {
    if (!adaSkopAkaun(u)) return jawab({ ralat: "Hanya Superadmin boleh menukar sekolah pengguna." }, 403);
    if (!bolehUrusAkaun(u, await cariPengguna(uid), org)) return jawab({ ralat: "Pengguna ini di luar skop aplikasi anda. Superadmin akan memutuskan." }, 403);
  }
  const destinasiSah = (ke: string) => superadmin(u) || ke === KELUAR_DAERAH || kodDalamSkopAdmin(u, org)(ke);
  if (b.tindakan === "tolak") {
    const m = await bacaPermohonanPindah(uid);
    if (!m || m.status !== "menunggu") return jawab({ ralat: "Permohonan tidak dijumpai." }, 404);
    await simpanPermohonanPindah(uid, { ...m, status: "tolak", ulasan: teks(b.ulasan, 300), olehKeputusan: u.nama, tKeputusan: Date.now() }, u.id);
    await tambahAudit({ t: Date.now(), olehId: u.id, olehNama: u.nama, olehTahap: superadmin(u) ? "superadmin" : "admin", tempat: "dashboard", tindakan: "tolak-pindah", sasaranId: uid, sasaranNama: m.nama });
    return jawab({ ok: true });
  }
  if (b.tindakan === "lulus" || b.tindakan === "pindah") {
    let ke = teks(b.ke, 40), keTeks = teks(b.keTeks, 120), sebab = teks(b.sebab, 300);
    if (b.tindakan === "lulus") {
      const m = await bacaPermohonanPindah(uid);
      if (!m || m.status !== "menunggu") return jawab({ ralat: "Permohonan tidak dijumpai." }, 404);
      ke = m.ke || teks(b.ke, 40); keTeks = m.keTeks || keTeks; sebab = m.sebab;
    }
    if (!sah(ke)) return jawab({ ralat: "Pilih sekolah atau pejabat baharu daripada senarai." }, 400);
    if (!destinasiSah(ke)) return jawab({ ralat: "Destinasi ini di luar skop aplikasi anda. Superadmin akan memutuskan pertukaran ini." }, 403);
    if (uid === u.id && ke === KELUAR_DAERAH) return jawab({ ralat: "Anda tidak boleh menandakan akaun sendiri keluar daerah." }, 400);
    const h = await pindahPengguna(u, uid, ke, { keTeks, sebab });
    return h.ok ? jawab(h) : jawab({ ralat: h.mesej }, 400);
  }
  return jawab({ ralat: "Tindakan tidak dikenali." }, 400);
}
