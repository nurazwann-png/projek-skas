import { NextResponse, type NextRequest } from "next/server";
import { penggunaSemasa, tidakSah } from "@/lib/pelayan/sesi";
import { sahkanPendaftaran } from "@/lib/pelayan/stor";

// Pengesahan pendaftaran sendiri: Pentadbir Sekolah (sekolah yang sama), Admin aplikasi atau Superadmin.
// { uid, terima: true } mengesahkan; { uid, terima: false, ulasan } menolak dan membuang akaun (jika tiada data).
export async function POST(req: NextRequest) {
  const u = await penggunaSemasa(req);
  if (!u) return tidakSah();
  const b = await req.json().catch(() => ({}));
  const uid = String(b.uid || "").slice(0, 60);
  if (!uid) return NextResponse.json({ ralat: "Pengguna tidak dinyatakan." }, { status: 400 });
  const h = await sahkanPendaftaran(u, uid, b.terima === true, String(b.ulasan || "").replace(/\s+/g, " ").trim());
  return h.ok ? NextResponse.json({ ok: true }) : NextResponse.json({ ralat: h.mesej }, { status: 400 });
}
