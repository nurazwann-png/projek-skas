import { NextResponse, type NextRequest } from "next/server";
import { cariPenggunaEmel, tambahAudit, tambahPengguna, type PenggunaStor } from "@/lib/pelayan/stor";
import { emelSuperadmin, sahkanGoogle, tetapPra, tetapSesi } from "@/lib/pelayan/sesi";
import { bersihNama } from "@/lib/pelayan/nama";
import { semakHad } from "@/lib/pelayan/had-kadar";
import { ipKlien } from "@/lib/pelayan/sesi";

// Log masuk dengan ID token Google (Google Identity Services).
export async function POST(req: NextRequest) {
  { const had = await semakHad("log-masuk", ipKlien(req)); if (had) return NextResponse.json({ ralat: "Terlalu banyak cubaan log masuk dari rangkaian ini. Cuba lagi sebentar." }, { status: 429 }); }
  const { kredensial } = await req.json().catch(() => ({}));
  if (typeof kredensial !== "string") return NextResponse.json({ ok: false, mesej: "Permintaan tidak sah." }, { status: 400 });
  const g = await sahkanGoogle(kredensial);
  if (!g.ok) return NextResponse.json(g, { status: 403 });

  const nama = bersihNama(g.nama);
  let u = await cariPenggunaEmel(g.emel);
  if (!u && emelSuperadmin().includes(g.emel)) {
    // Superadmin pertama ditetapkan oleh pentadbir sistem melalui SUPERADMIN_EMEL
    const baru: PenggunaStor = { id: "u_" + Date.now().toString(36), nama, emel: g.emel, kodSekolah: "PPDDLT", roles: ["superadmin"] };
    await tambahPengguna(baru, null);
    await tambahAudit({ t: Date.now(), olehId: baru.id, olehNama: baru.nama, olehTahap: "superadmin", tempat: "welcome", tindakan: "daftar-sendiri", sasaranId: baru.id, sasaranNama: baru.nama, kodSekolah: "PPDDLT" });
    u = baru;
  }
  if (u?.keluar) return NextResponse.json({ ok: false, mesej: "Akaun ini telah ditandakan keluar dari Daerah Dalat. Jika anda kembali bertugas di daerah ini, hubungi PPD Dalat untuk mengaktifkan semula akaun." }, { status: 403 });
  if (!u) return tetapPra(NextResponse.json({ ok: false, perluDaftar: true, emel: g.emel, nama }), g.emel, nama);
  return tetapSesi(NextResponse.json({ ok: true, uid: u.id }), u.id);
}
