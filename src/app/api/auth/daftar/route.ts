import { NextResponse, type NextRequest } from "next/server";
import { bacaKoleksi, cariPenggunaEmel, DOMAIN_RASMI, domain, modDemo, tambahAudit, tambahPengguna, type PenggunaStor } from "@/lib/pelayan/stor";
import { bacaPra, tetapSesi } from "@/lib/pelayan/sesi";
import { bersihNama } from "@/lib/pelayan/nama";
import { semakHad } from "@/lib/pelayan/had-kadar";
import { ipKlien } from "@/lib/pelayan/sesi";

// Pendaftaran kali pertama. Emel datang daripada identiti Google yang telah disahkan (kuki pra-daftar);
// dalam mod demo sahaja emel boleh dihantar terus.
export async function POST(req: NextRequest) {
  { const had = await semakHad("log-masuk", ipKlien(req)); if (had) return NextResponse.json({ ralat: "Terlalu banyak cubaan log masuk dari rangkaian ini. Cuba lagi sebentar." }, { status: 429 }); }
  const b = await req.json().catch(() => ({}));
  const pra = await bacaPra(req);
  const emel = (pra?.emel || (modDemo() ? String(b.emel || "") : "")).trim().toLowerCase();
  const gagal = (medan: string, msg: string, status = 400) => NextResponse.json({ ok: false, medan, msg }, { status });
  if (!emel) return gagal("emel", "Sila log masuk dengan Google dahulu.", 401);
  if (!DOMAIN_RASMI.includes(domain(emel))) return gagal("emel", `Hanya emel rasmi KPM (${DOMAIN_RASMI.map((d) => "@" + d).join(" atau ")}) boleh mendaftar.`);
  const sedia = await cariPenggunaEmel(emel);
  if (sedia?.keluar) return gagal("emel", "Akaun ini telah ditandakan keluar dari Daerah Dalat. Hubungi PPD Dalat untuk mengaktifkan semula akaun.");
  if (sedia) return gagal("emel", "Emel ini sudah berdaftar. Sila log masuk.");
  const nama = bersihNama(String(b.nama || ""));
  if (nama.length < 3) return gagal("nama", "Masukkan nama penuh seperti dalam rekod rasmi.");
  const kod = String(b.kodSekolah || "").replace(/\s+/g, "").toUpperCase();
  const org = ((await bacaKoleksi<{ kod: string }[]>("ppd_organisasi")) || []).find((o) => o.kod === kod);
  if (!org) return gagal("kod", "Pilih kod sekolah anda.");

  // Daftar sendiri: belum disahkan sehingga Pentadbir sekolah, Admin atau Superadmin mengesahkan (akses data diri sahaja)
  const u: PenggunaStor = { id: "u_" + Date.now().toString(36), nama, emel, kodSekolah: kod, roles: [], belumSah: Date.now() };
  await tambahPengguna(u, null);
  await tambahAudit({ t: Date.now(), olehId: u.id, olehNama: u.nama, olehTahap: "pengguna", tempat: "welcome", tindakan: "daftar-sendiri", sasaranId: u.id, sasaranNama: u.nama, kodSekolah: kod });
  return tetapSesi(NextResponse.json({ ok: true, uid: u.id }), u.id);
}
