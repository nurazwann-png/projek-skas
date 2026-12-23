import { NextResponse, type NextRequest } from "next/server";
import { penggunaSemasa, sahkanGoogle } from "@/lib/pelayan/sesi";
import { pegawaiPpd } from "@/lib/pelayan/ppk";
import { bacaKunciPulihPpk, modDemo, simpanKunciPulihPpk, tambahAudit } from "@/lib/pelayan/stor";
import { semakHad } from "@/lib/pelayan/had-kadar";

// Pemulihan PIN peti bersulit Analisis PPK.
//
// Peti (data 7 set, kehadiran, snapshot individu) kekal dalam IndexedDB pelayar pegawai. Kunci datanya dibungkus dua kali:
// dengan PIN pegawai, dan dengan "kunci pemulihan" rawak yang disimpan di sini. Pelayan tidak pernah menerima data peti,
// jadi kunci pemulihan sahaja tidak membuka apa-apa.
//
//  - POST { tindakan: "simpan", kid, kunci }: pegawai mendaftarkan kunci pemulihan baharu (semasa menetapkan/menukar PIN).
//  - POST { tindakan: "ambil", kid, kredensial }: kunci dikeluarkan kepada PEMILIKNYA sahaja, selepas log masuk semula
//    Google dengan akaun yang sama, dan hanya jika pengguna benar-benar memasukkan kata laluan Google dalam 10 minit
//    terakhir (tuntutan auth_time; perlu "Session age claims" dihidupkan bagi klien OAuth). Setiap pengeluaran diaudit.
const TANPA_CACHE = { "Cache-Control": "no-store" };
const jawab = (b: unknown, status = 200) => NextResponse.json(b, { status, headers: TANPA_CACHE });
const KID = /^[a-f0-9]{16,32}$/;
const KUNCI = /^[A-Za-z0-9+/]{43}=$/; // 32 bait, base64
const TOKEN_SEGAR_S = 5 * 60; // token Google mesti baharu
const LOG_MASUK_SEGAR_S = 10 * 60; // kata laluan Google dimasukkan dalam tempoh ini

export async function POST(req: NextRequest) {
  const u = await penggunaSemasa(req);
  if (!u) return jawab({ ralat: "Sila log masuk." }, 401);
  if (!(await pegawaiPpd(u))) return jawab({ ralat: "Hanya untuk pegawai PPD yang menggunakan Analisis PPK." }, 403);
  const b = await req.json().catch(() => ({}));
  const kid = typeof b.kid === "string" && KID.test(b.kid) ? b.kid : null;
  if (!kid) return jawab({ ralat: "Permintaan tidak sah." }, 400);

  if (b.tindakan === "simpan") {
    if (typeof b.kunci !== "string" || !KUNCI.test(b.kunci)) return jawab({ ralat: "Kunci tidak sah." }, 400);
    // Kunci sedia ada tidak boleh ditulis ganti dengan kid yang sama
    if (await bacaKunciPulihPpk(u.id, kid)) return jawab({ ralat: "Kunci ini sudah didaftarkan." }, 409);
    await simpanKunciPulihPpk({ uid: u.id, kid, kunci: b.kunci, oleh: u.id, t: Date.now() });
    return jawab({ ok: true });
  }

  if (b.tindakan === "ambil") {
    const had = await semakHad("ppk-pulih", u.id);
    if (had) return jawab({ ralat: had }, 429);
    const simpanan = await bacaKunciPulihPpk(u.id, kid);
    if (!simpanan) return jawab({ ralat: "Tiada kunci pemulihan bagi data tersimpan ini. Data ini tidak boleh dipulihkan; padam dan muat naik semula fail anda.", kod: "tiada" }, 404);

    // Pembangunan setempat sahaja (mod demo, bukan pengeluaran): ujian tanpa akaun Google sebenar
    const ujianSetempat = modDemo() && process.env.NODE_ENV !== "production" && b.kredensial === "ujian-setempat";
    if (!ujianSetempat) {
      if (typeof b.kredensial !== "string") return jawab({ ralat: "Sila log masuk semula dengan Google." }, 400);
      const g = await sahkanGoogle(b.kredensial);
      if (!g.ok) return jawab({ ralat: g.mesej }, 403);
      if (g.emel !== String(u.emel || "").toLowerCase()) {
        return jawab({ ralat: "Akaun Google ini bukan akaun anda dalam portal. Log masuk dengan akaun yang sama.", kod: "akaun-lain" }, 403);
      }
      const kini = Math.floor(Date.now() / 1000);
      if (!g.iat || kini - g.iat > TOKEN_SEGAR_S) return jawab({ ralat: "Pengesahan Google telah tamat. Cuba lagi.", kod: "token-lama" }, 403);
      if (!g.authTime) {
        console.error("ppk-pulih: token Google tanpa auth_time; hidupkan 'Session age claims' bagi klien OAuth");
        return jawab({ ralat: "Pemulihan PIN belum diaktifkan sepenuhnya oleh pentadbir sistem. Hubungi Unit ICT PPD Dalat.", kod: "tiada-auth-time" }, 503);
      }
      if (kini - g.authTime > LOG_MASUK_SEGAR_S) {
        return jawab({ ralat: "Untuk keselamatan, anda perlu memasukkan kata laluan Google sekali lagi.", kod: "log-masuk-lama" }, 403);
      }
    }
    await tambahAudit({ t: Date.now(), olehId: u.id, olehNama: u.nama, tempat: "ppk", tindakan: "pulih-pin-ppk", sasaranId: u.id, sasaranNama: u.nama, ...(ujianSetempat ? { ujian: true } : {}) });
    return jawab({ kunci: simpanan.kunci });
  }

  return jawab({ ralat: "Tindakan tidak dikenali." }, 400);
}
