import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { batalSemuaSesi, buangSesi, penggunaSemasa } from "@/lib/pelayan/sesi";
import { tambahAudit } from "@/lib/pelayan/stor";

// Log keluar. { semua: true } membatalkan SEMUA sesi pengguna ini (telefon hilang, komputer kongsi dsb.)
export async function POST(req: NextRequest) {
  const b = await req.json().catch(() => ({}));
  if (b?.semua === true) {
    const u = await penggunaSemasa(req);
    if (u) {
      await batalSemuaSesi(u.id);
      await tambahAudit({ t: Date.now(), olehId: u.id, olehNama: u.nama, tempat: "ppd-dalat", tindakan: "log-keluar-semua", sasaranId: u.id, sasaranNama: u.nama });
    }
  }
  return buangSesi(NextResponse.json({ ok: true }));
}
