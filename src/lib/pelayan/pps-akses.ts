import { NextResponse, type NextRequest } from "next/server";
import { penggunaSemasa } from "@/lib/pelayan/sesi";

// Akses Agihan PPS:
//  - Pentadbir SK@S (sekolah_skas): baca dan tulis agihan sekolah sendiri sahaja.
//  - Admin SK@S / Superadmin: BACA SAHAJA bagi semua sekolah (pemantauan PPD). Agihan ditetapkan oleh sekolah (JK SKPM).
const jawab = (b: unknown, status: number) => NextResponse.json(b, { status, headers: { "Cache-Control": "no-store" } });
export const adminPps = (roles: string[]) => roles.includes("superadmin") || roles.includes("admin_skas");
export async function aksesPps(req: NextRequest, kodDiminta: string | null, tulis = false) {
  const u = await penggunaSemasa(req);
  if (!u) return { ralat: jawab({ ralat: "Sila log masuk." }, 401) };
  const admin = adminPps(u.roles);
  const sekolah = u.roles.includes("sekolah_skas");
  const sendiri = (u.kodSekolah || "").toUpperCase();
  const kod = (kodDiminta || (sekolah ? sendiri : "") || "").toUpperCase();
  if (!/^[A-Z0-9]{5,10}$/.test(kod)) return { ralat: jawab({ ralat: "Kod sekolah tidak sah." }, 400) };
  const milik = sekolah && kod === sendiri;
  if (tulis ? !milik : !milik && !admin) {
    return { ralat: jawab({ ralat: tulis && admin ? "Admin PPD hanya boleh melihat agihan PPS. Agihan ditetapkan oleh Pentadbir SK@S sekolah." : "Agihan PPS hanya untuk Pentadbir SK@S sekolah ini." }, 403) };
  }
  return { u, kod };
}
