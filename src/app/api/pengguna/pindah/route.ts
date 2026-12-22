import { NextResponse, type NextRequest } from "next/server";
import { penggunaSemasa, tidakSah } from "@/lib/pelayan/sesi";
import {
  bacaKoleksi, bacaPermohonanPindah, KELUAR_DAERAH, pindahPengguna, semuaPermohonanPindah, senaraiPengguna, simpanPermohonanPindah, tambahAudit,
  type PenggunaStor, type PermohonanPindah,
} from "@/lib/pelayan/stor";

// Pertukaran sekolah atau pejabat (termasuk pegawai PPD ke sekolah, sekolah ke PPD, dan keluar daerah).
// - Pengguna: mohon / batal permohonan sendiri. Pengguna tidak boleh menukar sekolah sendiri secara terus.
// - Superadmin: lihat permohonan, lulus / tolak, atau pindah terus mana-mana pengguna (termasuk mengaktifkan semula akaun keluar daerah).
const jawab = (b: unknown, status = 200) => NextResponse.json(b, { status, headers: { "Cache-Control": "no-store" } });
const superadmin = (u: PenggunaStor) => u.roles.includes("superadmin");
const teks = (v: unknown, had: number) => String(v ?? "").replace(/\s+/g, " ").trim().slice(0, had);
type Org = { kod: string; nama: string; jenis?: string };

export async function GET(req: NextRequest) {
  const u = await penggunaSemasa(req);
  if (!u) return tidakSah();
  const milikSaya = await bacaPermohonanPindah(u.id);
  if (!superadmin(u)) return jawab({ saya: milikSaya || null });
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

  if (!superadmin(u)) return jawab({ ralat: "Hanya Superadmin boleh menukar sekolah pengguna." }, 403);
  const uid = teks(b.uid, 60);
  if (b.tindakan === "tolak") {
    const m = await bacaPermohonanPindah(uid);
    if (!m || m.status !== "menunggu") return jawab({ ralat: "Permohonan tidak dijumpai." }, 404);
    await simpanPermohonanPindah(uid, { ...m, status: "tolak", ulasan: teks(b.ulasan, 300), olehKeputusan: u.nama, tKeputusan: Date.now() }, u.id);
    await tambahAudit({ t: Date.now(), olehId: u.id, olehNama: u.nama, olehTahap: "superadmin", tempat: "dashboard", tindakan: "tolak-pindah", sasaranId: uid, sasaranNama: m.nama });
    return jawab({ ok: true });
  }
  if (b.tindakan === "lulus" || b.tindakan === "pindah") {
    let ke = teks(b.ke, 40), keTeks = teks(b.keTeks, 120), sebab = teks(b.sebab, 300);
    if (b.tindakan === "lulus") {
      const m = await bacaPermohonanPindah(uid);
      if (!m || m.status !== "menunggu") return jawab({ ralat: "Permohonan tidak dijumpai." }, 404);
      ke = m.ke; keTeks = m.keTeks || ""; sebab = m.sebab;
    }
    if (!sah(ke)) return jawab({ ralat: "Pilih sekolah atau pejabat baharu daripada senarai." }, 400);
    if (uid === u.id && ke === KELUAR_DAERAH) return jawab({ ralat: "Anda tidak boleh menandakan akaun sendiri keluar daerah." }, 400);
    const h = await pindahPengguna(u, uid, ke, { keTeks, sebab });
    return h.ok ? jawab(h) : jawab({ ralat: h.mesej }, 400);
  }
  return jawab({ ralat: "Tindakan tidak dikenali." }, 400);
}
