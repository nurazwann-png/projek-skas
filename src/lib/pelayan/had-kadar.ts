// Had kadar yang dikongsi oleh semua instance Cloud Run (disimpan dalam PostgreSQL, jadual had_kadar).
// Digunakan untuk laluan yang menelan kos (AI Vertex, Routes API) dan laluan log masuk.
import { db } from "./db";
import type { PenggunaStor } from "./stor";

const JAM = 3_600_000, HARI = 86_400_000;

/** Had setiap pengguna bagi setiap kumpulan laluan: [sejam, sehari]. */
export const HAD_AI = {
  pembantu: [60, 300],
  "semak-pencapaian": [150, 600],
  "terang-carta": [30, 120],
  "ppk-peraturan": [10, 30],
  "ppk-ulasan": [20, 100],
  "ppk-latihan": [30, 150],
  penambahbaikan: [10, 40],
  pbppp: [40, 200],
  "skas-panduan": [10, 30],
  "skas-pps": [20, 100],
  laluan: [120, 500],
  "maklum-balas": [30, 100],
  // Pemulihan PIN Analisis PPK (ikut pengguna): cubaan mengambil kunci pemulihan
  "ppk-pulih": [10, 30],
  // Ikut IP (bukan pengguna). Longgar kerana ramai guru sekolah yang sama berkongsi satu IP (NAT): menyekat skrip sahaja
  "log-masuk": [300, 2000],
} as const satisfies Record<string, readonly [number, number]>;
export type KumpulanHad = keyof typeof HAD_AI;

/** Mod demo: jumlah sehari untuk semua pengguna digabungkan. */
const HAD_DEMO_SEHARI = { ai: 300, laluan: 300 } as const;

let bersihTerakhir = 0;
async function tambah(kunci: string, tempoh: number): Promise<number> {
  const p = await db();
  const tetingkap = Math.floor(Date.now() / tempoh);
  const r = await p.query<{ n: number }>(
    `INSERT INTO had_kadar (kunci, tetingkap, n) VALUES ($1, $2, 1)
     ON CONFLICT (kunci, tetingkap) DO UPDATE SET n = had_kadar.n + 1 RETURNING n`,
    [kunci, tetingkap],
  );
  return Number(r.rows[0]?.n || 0);
}

/** Kira satu permintaan. Pulangkan mesej ralat (untuk 429) jika had dilepasi, atau null jika dibenarkan. */
export async function semakHad(kumpulan: KumpulanHad, id: string): Promise<string | null> {
  const [sejam, sehari] = HAD_AI[kumpulan];
  try {
    const kini = Date.now();
    if (kini - bersihTerakhir > JAM) {
      bersihTerakhir = kini;
      const p = await db();
      // Tetingkap jam dan hari disimpan bersama; buang yang lebih lama daripada 2 hari (kedua-dua skala)
      await p.query(`DELETE FROM had_kadar WHERE (kunci LIKE 'j:%' AND tetingkap < $1) OR (kunci LIKE 'h:%' AND tetingkap < $2)`,
        [Math.floor(kini / JAM) - 48, Math.floor(kini / HARI) - 2]).catch(() => {});
    }
    const nJam = await tambah(`j:${kumpulan}:${id}`, JAM);
    if (nJam > sejam) return `Had ${sejam} permintaan sejam dicapai. Cuba lagi sebentar.`;
    const nHari = await tambah(`h:${kumpulan}:${id}`, HARI);
    if (nHari > sehari) return `Had ${sehari} permintaan sehari dicapai. Cuba lagi esok.`;
    // Servis demo terbuka (sesiapa boleh log masuk sebagai mana-mana akaun demo): had harian bagi SEMUA pengguna
    if (process.env.MOD_DEMO === "1" && kumpulan !== "log-masuk") {
      const jenis = kumpulan === "laluan" ? "laluan" : "ai";
      const nDemo = await tambah(`h:demo-${jenis}:semua`, HARI);
      if (nDemo > HAD_DEMO_SEHARI[jenis]) return "Had penggunaan harian servis demo telah dicapai. Cuba lagi esok.";
    }
    return null;
  } catch (e) {
    // Pangkalan data bermasalah: jangan sekat pengguna kerana had kadar
    console.error("semakHad", e);
    return null;
  }
}

/** Semakan biasa bagi laluan berkos: akaun disahkan sahaja, kemudian had kadar. Pulangkan Response jika ditolak. */
export async function tolakJikaPerlu(aktor: PenggunaStor, kumpulan: KumpulanHad): Promise<Response | null> {
  if (aktor.belumSah) return Response.json({ ralat: "Akaun anda belum disahkan. Ciri ini boleh digunakan selepas pendaftaran disahkan." }, { status: 403 });
  const m = await semakHad(kumpulan, aktor.id);
  return m ? Response.json({ ralat: m }, { status: 429 }) : null;
}
