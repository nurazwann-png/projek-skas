import { NextResponse, type NextRequest } from "next/server";
import { penggunaSemasa } from "@/lib/pelayan/sesi";
import { pegawaiPpd } from "@/lib/pelayan/ppk";
import {
  bacaKunciPulihPpk, bacaMohonPulihPpk, cariPengguna, semuaMohonPulihPpk, simpanKunciPulihPpk, simpanMohonPulihPpk, tambahAudit,
  type MohonPulihPpk, type PenggunaStor,
} from "@/lib/pelayan/stor";
import { semakHad } from "@/lib/pelayan/had-kadar";

// Pemulihan PIN peti bersulit Analisis PPK (dengan kelulusan Admin).
//
// Peti (data 7 set, kehadiran, snapshot individu) kekal dalam IndexedDB pelayar pegawai. Kunci datanya dibungkus dengan PIN,
// dengan kod pemulihan yang disimpan sendiri oleh pegawai (tiada di pelayan), dan dengan "kunci pemulihan" rawak yang
// disimpan di sini. Pelayan tidak pernah menerima data peti, jadi kunci pemulihan sahaja tidak membuka apa-apa.
//
//  POST simpan    { kid, kunci }  pegawai mendaftar kunci pemulihan (semasa menetapkan PIN).
//  POST mohon     { kid }         pegawai memohon pemulihan.
//  GET            ?senarai=1      Admin Analisis PPK / Superadmin: permohonan yang menunggu. Tanpa senarai: status permohonan sendiri.
//  POST keputusan { uid, lulus, sebab? }  Admin meluluskan / menolak (bukan permohonan sendiri).
//  POST ambil     { kid }         pemilik mengambil kunci, sekali sahaja, dalam tempoh kelulusan.
// Setiap langkah direkodkan dalam log audit. Admin tidak pernah melihat kunci atau data.
const TANPA_CACHE = { "Cache-Control": "no-store" };
const jawab = (b: unknown, status = 200) => NextResponse.json(b, { status, headers: TANPA_CACHE });
const KID = /^[a-f0-9]{16,32}$/;
const KUNCI = /^[A-Za-z0-9+/]{43}=$/; // 32 bait, base64
const TEMPOH_LULUS = 30 * 60_000; // kunci boleh diambil dalam tempoh ini selepas diluluskan
const TAMAT_MOHON = 7 * 86_400_000; // permohonan yang tidak diputuskan luput selepas 7 hari
const adminPpk = (u: PenggunaStor) => u.roles.includes("superadmin") || u.roles.includes("admin_ppk");
const audit = (u: PenggunaStor, tindakan: string, sasaran: { id: string; nama?: string }, lain: Record<string, unknown> = {}) =>
  tambahAudit({ t: Date.now(), olehId: u.id, olehNama: u.nama, tempat: "ppk", tindakan, sasaranId: sasaran.id, sasaranNama: sasaran.nama, ...lain });

/** Status semasa permohonan (dengan luput dikira). */
function statusMohon(m: MohonPulihPpk | undefined, kini = Date.now()) {
  if (!m) return null;
  if (m.status === "menunggu" && kini - m.t > TAMAT_MOHON) return { ...m, status: "luput" as const };
  if (m.status === "lulus" && (m.tamat || 0) < kini) return { ...m, status: "luput" as const };
  return m;
}

async function asas(req: NextRequest) {
  const u = await penggunaSemasa(req);
  if (!u) return { r: jawab({ ralat: "Sila log masuk." }, 401) };
  if (!(await pegawaiPpd(u))) return { r: jawab({ ralat: "Hanya untuk pegawai PPD yang menggunakan Analisis PPK." }, 403) };
  return { u };
}

export async function GET(req: NextRequest) {
  const a = await asas(req);
  if ("r" in a) return a.r;
  const { u } = a;
  if (req.nextUrl.searchParams.get("senarai")) {
    if (!adminPpk(u)) return jawab({ ralat: "Hanya Admin Analisis PPK atau Superadmin." }, 403);
    const semua = Object.values(await semuaMohonPulihPpk()).map((m) => statusMohon(m)!).filter((m) => m.status === "menunggu" && m.uid !== u.id);
    const senarai = await Promise.all(semua.map(async (m) => {
      const p = await cariPengguna(m.uid);
      return { uid: m.uid, nama: p?.nama || m.uid, org: p?.org || "", t: m.t };
    }));
    return jawab({ senarai: senarai.sort((x, y) => x.t - y.t) });
  }
  const m = statusMohon(await bacaMohonPulihPpk(u.id));
  return jawab({ mohon: m ? { kid: m.kid, status: m.status, t: m.t, tamat: m.tamat, sebab: m.sebab, namaKeputusan: m.namaKeputusan } : null });
}

export async function POST(req: NextRequest) {
  const a = await asas(req);
  if ("r" in a) return a.r;
  const { u } = a;
  const b = await req.json().catch(() => ({}));
  const kid = typeof b.kid === "string" && KID.test(b.kid) ? b.kid : null;

  if (b.tindakan === "simpan") {
    if (!kid || typeof b.kunci !== "string" || !KUNCI.test(b.kunci)) return jawab({ ralat: "Kunci tidak sah." }, 400);
    // Kunci sedia ada tidak boleh ditulis ganti dengan kid yang sama
    if (await bacaKunciPulihPpk(u.id, kid)) return jawab({ ralat: "Kunci ini sudah didaftarkan." }, 409);
    await simpanKunciPulihPpk({ uid: u.id, kid, kunci: b.kunci, oleh: u.id, t: Date.now() });
    return jawab({ ok: true });
  }

  if (b.tindakan === "mohon") {
    if (!kid) return jawab({ ralat: "Permintaan tidak sah." }, 400);
    const had = await semakHad("ppk-pulih", u.id);
    if (had) return jawab({ ralat: had }, 429);
    if (!(await bacaKunciPulihPpk(u.id, kid))) {
      return jawab({ ralat: "Tiada kunci pemulihan bagi data tersimpan ini, jadi Admin tidak dapat membantu. Gunakan kod pemulihan, atau padam dan muat naik semula fail anda.", kod: "tiada" }, 404);
    }
    const ada = statusMohon(await bacaMohonPulihPpk(u.id));
    if (ada && ada.kid === kid && (ada.status === "menunggu" || ada.status === "lulus")) return jawab({ ok: true, status: ada.status });
    await simpanMohonPulihPpk(u.id, { uid: u.id, kid, status: "menunggu", t: Date.now(), oleh: u.id });
    await audit(u, "mohon-pulih-pin-ppk", u);
    return jawab({ ok: true, status: "menunggu" });
  }

  if (b.tindakan === "keputusan") {
    if (!adminPpk(u)) return jawab({ ralat: "Hanya Admin Analisis PPK atau Superadmin." }, 403);
    const uid = typeof b.uid === "string" ? b.uid : "";
    if (uid === u.id) return jawab({ ralat: "Anda tidak boleh meluluskan permohonan anda sendiri. Minta Admin lain." }, 403);
    const m = statusMohon(await bacaMohonPulihPpk(uid));
    if (!m || m.status !== "menunggu") return jawab({ ralat: "Permohonan ini tiada atau sudah diputuskan." }, 409);
    const p = await cariPengguna(uid);
    const lulus = b.lulus === true;
    const sebab = typeof b.sebab === "string" ? b.sebab.slice(0, 300) : undefined;
    await simpanMohonPulihPpk(uid, {
      ...m, status: lulus ? "lulus" : "tolak", olehKeputusan: u.id, namaKeputusan: u.nama, tKeputusan: Date.now(),
      ...(lulus ? { tamat: Date.now() + TEMPOH_LULUS } : {}), ...(sebab ? { sebab } : {}), oleh: u.id,
    });
    await audit(u, lulus ? "lulus-pulih-pin-ppk" : "tolak-pulih-pin-ppk", { id: uid, nama: p?.nama }, sebab ? { sebab } : {});
    return jawab({ ok: true });
  }

  if (b.tindakan === "ambil") {
    if (!kid) return jawab({ ralat: "Permintaan tidak sah." }, 400);
    const had = await semakHad("ppk-pulih", u.id);
    if (had) return jawab({ ralat: had }, 429);
    const m = statusMohon(await bacaMohonPulihPpk(u.id));
    if (!m || m.status !== "lulus" || m.kid !== kid) return jawab({ ralat: "Permohonan anda belum diluluskan, atau tempoh kelulusan telah tamat. Mohon semula.", kod: "belum-lulus" }, 403);
    const simpanan = await bacaKunciPulihPpk(u.id, kid);
    if (!simpanan) return jawab({ ralat: "Kunci pemulihan tidak ditemui.", kod: "tiada" }, 404);
    // Sekali guna: tandakan selesai sebelum kunci dipulangkan
    await simpanMohonPulihPpk(u.id, { ...m, status: "selesai", oleh: u.id });
    await audit(u, "pulih-pin-ppk", u, { lulusOleh: m.olehKeputusan });
    return jawab({ kunci: simpanan.kunci });
  }

  return jawab({ ralat: "Tindakan tidak dikenali." }, 400);
}
