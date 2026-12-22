import { NextResponse, type NextRequest } from "next/server";
import { penggunaSemasa, tidakSah } from "@/lib/pelayan/sesi";
import { bacaAktif, perananTinggi } from "@/lib/pelayan/stor";

// Masa aktiviti terakhir setiap pengguna (dicatat paling kerap sekali setiap 6 jam). Admin dan Superadmin sahaja.
export async function GET(req: NextRequest) {
  const u = await penggunaSemasa(req);
  if (!u) return tidakSah();
  if (!u.roles.some(perananTinggi)) return NextResponse.json({ ralat: "Tiada kebenaran." }, { status: 403 });
  return NextResponse.json({ aktif: await bacaAktif() }, { headers: { "Cache-Control": "no-store" } });
}
