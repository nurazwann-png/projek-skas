import { NextResponse, type NextRequest } from "next/server";
import { aiSedia } from "@/lib/pelayan/ai";
import { adminPbppp, aksesPbppp, bacaTetapanPbppp, bersihGred, pegawaiPbppp, seliaanUntuk } from "@/lib/pelayan/pbppp";
import { penggunaSemasa } from "@/lib/pelayan/sesi";
import { bacaPenetapanPp, cariPengguna } from "@/lib/pelayan/stor";

// Sesi portal untuk MyKeberhasilan PBPPP (aplikasi Vite di /pbppp/): siapa pengguna, tetapan pusat Admin PBPPP
// (takwim PPD, hebahan) dan PP1/PP2 yang ditetapkan bagi pengguna ini sahaja.
const jawab = (b: unknown, status = 200) => NextResponse.json(b, { status, headers: { "Cache-Control": "no-store" } });

export async function GET(req: NextRequest) {
  const u = await penggunaSemasa(req);
  if (!u) return jawab({ ralat: "Sila log masuk." }, 401);
  if (!(await aksesPbppp(u))) return jawab({ ralat: "MyKeberhasilan PBPPP hanya untuk pegawai PPD Dalat." }, 403);
  const [tetapan, pp, seliaan] = await Promise.all([bacaTetapanPbppp(), bacaPenetapanPp(u.id), seliaanUntuk(u.id)]);
  // PP ialah pegawai PPD dalam portal (id) atau nama yang ditaip oleh admin (luar PPD)
  const nama = async (id?: string, taip?: string) => (id ? (await cariPengguna(id))?.nama || "" : taip || "");
  const info = pp ? new Map((await pegawaiPbppp()).map((p) => [p.id, p])) : new Map();
  const jg = (id?: string, jawatan?: string, gred?: string) =>
    id ? { jawatan: info.get(id)?.jawatan || "", gred: info.get(id)?.gred || "" } : { jawatan: jawatan || "", gred: bersihGred(gred) };
  const j1 = jg(pp?.pp1, pp?.pp1Jawatan, pp?.pp1Gred), j2 = jg(pp?.pp2, pp?.pp2Jawatan, pp?.pp2Gred);
  return jawab({
    id: u.id, nama: u.nama, aiSedia: aiSedia(), admin: adminPbppp(u), tetapan,
    // Profil Saya portal: mengisi nama, jawatan dan gred PYD yang masih kosong dalam MyKeberhasilan PBPPP
    profil: await (async () => { const p = (await pegawaiPbppp()).find((x) => x.id === u.id); return { jawatan: p?.jawatan || "", gred: p?.gred || "" }; })(),
    pp: pp
      ? {
          pp1: await nama(pp.pp1, pp.pp1Nama), pp2: await nama(pp.pp2, pp.pp2Nama),
          pp1Jawatan: j1.jawatan, pp1Gred: j1.gred, pp2Jawatan: j2.jawatan, pp2Gred: j2.gred,
        }
      : null,
    seliaan, // PYD yang ditugaskan kepada pegawai ini sebagai PP1/PP2
  });
}
