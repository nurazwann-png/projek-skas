import { NextResponse, type NextRequest } from "next/server";
import { bacaAwam, bacaSemua, catatAktif, modDemo, tulis, type Op } from "@/lib/pelayan/stor";
import { penggunaSemasa } from "@/lib/pelayan/sesi";
import { tapisStor } from "@/lib/pelayan/skop-stor";

const TANPA_CACHE = { "Cache-Control": "no-store" };

// Stor kongsi bagi pengguna yang log masuk, DITAPIS mengikut skop perananya (lib/pelayan/skop-stor.ts);
// sebelum log masuk hanya maklumat awam (senarai sekolah).
export async function GET(req: NextRequest) {
  const u = await penggunaSemasa(req);
  const asas = { demo: modDemo(), clientId: process.env.GOOGLE_CLIENT_ID || null };
  if (!u) return NextResponse.json({ ...asas, pengguna: null, stor: await bacaAwam() }, { status: 401, headers: TANPA_CACHE });
  catatAktif(u.id).catch(() => {});
  const { stor, ditapis } = tapisStor(u, await bacaSemua());
  return NextResponse.json({ ...asas, pengguna: { id: u.id }, ditapis, stor }, { headers: TANPA_CACHE });
}

export async function POST(req: NextRequest) {
  const u = await penggunaSemasa(req);
  if (!u) return NextResponse.json({ ralat: "Sila log masuk." }, { status: 401, headers: TANPA_CACHE });
  let ops: Op[];
  let tempat = "";
  try {
    const b = await req.json();
    ops = Array.isArray(b?.ops) ? b.ops : [];
    tempat = String(b?.tempat || "").slice(0, 40);
  } catch {
    return NextResponse.json({ ralat: "Permintaan tidak sah." }, { status: 400, headers: TANPA_CACHE });
  }
  const ditolak = await tulis(u, ops, tempat);
  return NextResponse.json({ ok: true, ditolak }, { headers: TANPA_CACHE });
}
