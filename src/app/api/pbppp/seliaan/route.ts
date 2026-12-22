import { NextResponse, type NextRequest } from "next/server";
import { aksesPbppp, seliaanUntuk } from "@/lib/pelayan/pbppp";
import { penggunaSemasa } from "@/lib/pelayan/sesi";

// PYD yang ditugaskan kepada pegawai ini sebagai PP1/PP2 (notis "Tugasan Saya" di portal dan halaman seliaan PBPPP).
// Hanya nama, jawatan dan tempat bertugas PYD; tiada data penilaian.
const jawab = (b: unknown, status = 200) => NextResponse.json(b, { status, headers: { "Cache-Control": "no-store" } });

export async function GET(req: NextRequest) {
  const u = await penggunaSemasa(req);
  if (!u) return jawab({ ralat: "Sila log masuk." }, 401);
  if (!(await aksesPbppp(u))) return jawab({ seliaan: [] });
  return jawab({ seliaan: await seliaanUntuk(u.id) });
}
