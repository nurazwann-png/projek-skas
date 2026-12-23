import type { NextRequest } from "next/server";
import { randomUUID } from "node:crypto";
import { penggunaSemasa } from "@/lib/pelayan/sesi";
import { tolakJikaPerlu } from "@/lib/pelayan/had-kadar";
import { semuaMaklumBalas, simpanMaklumBalas } from "@/lib/pelayan/stor";
import { tapisSensitif } from "@/lib/pelayan/tapis-sensitif";

// Maklum balas 👍/👎 pada jawapan Pembantu Portal. Disimpan di pelayan sahaja (tidak disegerak ke pelayar),
// selepas maklumat sensitif ditapis. Superadmin melihatnya dalam "Penambahbaikan Pembantu".
const SEBAB = new Set(["salah", "tidak_jelas", "tidak_menjawab", "lain"]);
const HAD_SIMPAN = 2000; // rekod terlama dipadam apabila melebihi had ini

export async function POST(req: NextRequest) {
  const aktor = await penggunaSemasa(req);
  if (!aktor) return Response.json({ ralat: "Sila log masuk." }, { status: 401 });
  const asal = req.headers.get("origin");
  if (asal && new URL(asal).host !== req.headers.get("host")) return Response.json({ ralat: "Permintaan tidak dibenarkan." }, { status: 403 });
  { const tolak = await tolakJikaPerlu(aktor, "maklum-balas"); if (tolak) return tolak; }
  const b = await req.json().catch(() => ({}));
  const nilai = b?.nilai === 1 ? 1 : b?.nilai === -1 ? -1 : 0;
  if (!nilai) return Response.json({ ralat: "Maklum balas tidak sah." }, { status: 400 });
  const teks = (v: unknown, had: number) => tapisSensitif(typeof v === "string" ? v.slice(0, had) : "").teks.trim();
  const soalan = teks(b?.soalan, 600), jawapan = teks(b?.jawapan, 2000);
  if (!soalan || !jawapan) return Response.json({ ralat: "Maklum balas tidak lengkap." }, { status: 400 });

  await simpanMaklumBalas(randomUUID(), {
    nilai, soalan, jawapan,
    sebab: nilai === -1 && SEBAB.has(b?.sebab) ? b.sebab : undefined,
    komen: nilai === -1 ? teks(b?.komen, 500) || undefined : undefined,
    halaman: typeof b?.halaman === "string" ? b.halaman.slice(0, 80) : "",
    tahap: typeof b?.tahap === "string" ? b.tahap.slice(0, 20) : "",
    oleh: aktor.id, t: Date.now(),
  });

  // Had simpanan: buang rekod paling lama
  const semua = Object.entries(await semuaMaklumBalas());
  if (semua.length > HAD_SIMPAN) {
    const lama = semua.sort((a, c) => a[1].t - c[1].t).slice(0, semua.length - HAD_SIMPAN);
    await Promise.all(lama.map(([id]) => simpanMaklumBalas(id, null)));
  }
  return Response.json({ ok: true });
}
