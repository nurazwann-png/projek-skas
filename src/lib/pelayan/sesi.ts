// Sesi log masuk: kuki HttpOnly bertandatangan (JWT HS256). Identiti datang daripada Google (ID token),
// atau daripada akaun demo apabila MOD_DEMO=1 (pembangunan sahaja).
import { createHmac, timingSafeEqual } from "node:crypto";
import { SignJWT, jwtVerify, createRemoteJWKSet } from "jose";
import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { cariPengguna, DOMAIN_RASMI, domain, type PenggunaStor } from "./stor";
import { db } from "./db";

export const KUKI_SESI = "ppd_s";
export const KUKI_PRA = "ppd_pra"; // identiti Google yang disahkan tetapi belum berdaftar
const TEMPOH_SESI = 60 * 60 * 12; // 12 jam
const TEMPOH_PRA = 60 * 15;

const g = globalThis as unknown as { __ppdRahsia?: Uint8Array };
function rahsia(): Uint8Array {
  const r = process.env.SESSION_SECRET;
  if (r && r.length >= 32) return new TextEncoder().encode(r);
  if (process.env.NODE_ENV === "production") throw new Error("SESSION_SECRET (sekurang-kurangnya 32 aksara) belum ditetapkan.");
  if (!g.__ppdRahsia) g.__ppdRahsia = crypto.getRandomValues(new Uint8Array(48));
  return g.__ppdRahsia;
}

/** Tag baris gilir luar talian: hanya pengguna itu sendiri menerimanya (GET /api/stor). Perubahan tertunggak di pelayar
 *  membawa tag pemiliknya, jadi baris gilir yang ditanam oleh pengguna lain tidak akan diterima di bawah sesi orang lain. */
export function tagBaris(uid: string): string {
  return createHmac("sha256", rahsia()).update("baris:" + uid).digest("base64url").slice(0, 32);
}
export function tagBarisSah(uid: string, tag: unknown): boolean {
  if (typeof tag !== "string" || !tag) return false;
  const a = Buffer.from(tag), b = Buffer.from(tagBaris(uid));
  return a.length === b.length && timingSafeEqual(a, b);
}

async function tandatangan(muatan: Record<string, unknown>, saat: number) {
  return new SignJWT(muatan).setProtectedHeader({ alg: "HS256" }).setIssuedAt().setExpirationTime(`${saat}s`).sign(rahsia());
}
async function sahkan<T>(token: string | undefined): Promise<T | null> {
  if (!token) return null;
  try {
    return (await jwtVerify(token, rahsia(), { algorithms: ["HS256"] })).payload as T;
  } catch {
    return null;
  }
}

const pilihanKuki = (saat: number) => ({
  httpOnly: true,
  sameSite: "lax" as const,
  secure: process.env.NODE_ENV === "production",
  path: "/",
  maxAge: saat,
});

export async function tetapSesi(res: NextResponse, uid: string) {
  res.cookies.set(KUKI_SESI, await tandatangan({ uid }, TEMPOH_SESI), pilihanKuki(TEMPOH_SESI));
  res.cookies.delete(KUKI_PRA);
  return res;
}
export async function tetapPra(res: NextResponse, emel: string, nama: string) {
  res.cookies.set(KUKI_PRA, await tandatangan({ emel, nama }, TEMPOH_PRA), pilihanKuki(TEMPOH_PRA));
  return res;
}
export function buangSesi(res: NextResponse) {
  res.cookies.delete(KUKI_SESI);
  res.cookies.delete(KUKI_PRA);
  return res;
}
export async function bacaPra(req: NextRequest) {
  return sahkan<{ emel: string; nama: string }>(req.cookies.get(KUKI_PRA)?.value);
}

// Pengguna semasa (disemak dengan pangkalan data pada setiap permintaan, supaya akaun yang dipadam terus hilang akses)
export async function penggunaSemasa(req: NextRequest): Promise<PenggunaStor | null> {
  const s = await sahkan<{ uid: string; iat?: number }>(req.cookies.get(KUKI_SESI)?.value);
  if (!s?.uid) return null;
  const [u, batal] = await Promise.all([cariPengguna(s.uid), sesiDibatalSebelum(s.uid)]);
  if (batal && (s.iat ?? 0) * 1000 < batal) return null; // sesi dibatalkan (log keluar semua peranti)
  return u && !u.keluar ? u : null; // akaun keluar daerah hilang akses serta-merta
}
async function sesiDibatalSebelum(uid: string): Promise<number> {
  try {
    const r = await (await db()).query<{ sebelum: string }>(`SELECT sebelum FROM sesi_batal WHERE uid = $1`, [uid]);
    return Number(r.rows[0]?.sebelum || 0);
  } catch { return 0; }
}
/** Batalkan semua sesi pengguna yang sedia ada (semua peranti). Sesi baharu selepas ini sah seperti biasa. */
export async function batalSemuaSesi(uid: string) {
  // +1 saat: iat JWT dibundarkan ke bawah ke saat, jadi sesi yang dikeluarkan dalam saat yang sama juga dibatalkan
  const t = (Math.floor(Date.now() / 1000) + 1) * 1000;
  await (await db()).query(`INSERT INTO sesi_batal (uid, sebelum) VALUES ($1, $2) ON CONFLICT (uid) DO UPDATE SET sebelum = $2`, [uid, t]);
}
/** IP klien (Cloud Run meletakkan IP sebenar sebagai entri pertama X-Forwarded-For). */
export const ipKlien = (req: NextRequest) => (req.headers.get("x-forwarded-for") || "").split(",")[0].trim() || "tempatan";

export const tidakSah = (mesej = "Sila log masuk.") => NextResponse.json({ ralat: mesej }, { status: 401, headers: { "Cache-Control": "no-store" } });

/* ── Google ─────────────────────────────────────────────────────────────── */
const JWKS = createRemoteJWKSet(new URL("https://www.googleapis.com/oauth2/v3/certs"));

export interface GoogleSah {
  ok: true; emel: string; nama: string;
  /** Masa token dikeluarkan (saat epoch). */
  iat?: number;
  /** Masa pengguna kali terakhir benar-benar log masuk ke Google (saat epoch). Hanya ada jika
   *  "Session age claims" dihidupkan bagi klien OAuth dalam Google Cloud Console. */
  authTime?: number;
}
export async function sahkanGoogle(kredensial: string): Promise<GoogleSah | { ok: false; mesej: string }> {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  if (!clientId) return { ok: false, mesej: "Log masuk Google belum dikonfigurasi (GOOGLE_CLIENT_ID)." };
  try {
    const { payload } = await jwtVerify(kredensial, JWKS, { issuer: ["https://accounts.google.com", "accounts.google.com"], audience: clientId });
    const emel = String(payload.email || "").toLowerCase();
    if (!emel || payload.email_verified !== true) return { ok: false, mesej: "Emel Google ini belum disahkan." };
    if (!DOMAIN_RASMI.includes(domain(emel))) {
      return { ok: false, mesej: `Hanya emel rasmi KPM (${DOMAIN_RASMI.map((d) => "@" + d).join(" atau ")}) dibenarkan.` };
    }
    // Tuntutan hd (domain Google Workspace): jika ada, mesti sama dengan domain emel. Bagi domain yang diketahui
    // diurus Google Workspace (lalai: moe-dl.edu.my / DELIMa), hd WAJIB — menolak akaun Google peribadi yang
    // didaftarkan menggunakan alamat emel domain itu. Domain lain (cth. moe.gov.my) hanya dicatat jika tiada hd.
    const hd = typeof payload.hd === "string" ? payload.hd.toLowerCase() : "";
    const wajibHd = (process.env.GOOGLE_HD_WAJIB ?? "moe-dl.edu.my").split(",").map((x) => x.trim().toLowerCase()).filter(Boolean);
    if (hd && hd !== domain(emel)) return { ok: false, mesej: "Akaun Google ini bukan akaun rasmi domain emel tersebut." };
    if (!hd && wajibHd.includes(domain(emel))) return { ok: false, mesej: "Sila log masuk menggunakan akaun DELIMa rasmi (bukan akaun Google peribadi)." };
    if (!hd) console.warn("log masuk Google tanpa hd:", domain(emel));
    const nombor = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : undefined);
    return { ok: true, emel, nama: String(payload.name || ""), iat: nombor(payload.iat), authTime: nombor(payload.auth_time) };
  } catch {
    return { ok: false, mesej: "Token Google tidak sah atau telah tamat. Cuba log masuk semula." };
  }
}

export const emelSuperadmin = () =>
  (process.env.SUPERADMIN_EMEL || "").split(",").map((e) => e.trim().toLowerCase()).filter(Boolean);
