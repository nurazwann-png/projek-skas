import type Anthropic from "@anthropic-ai/sdk";
import { NextResponse, type NextRequest } from "next/server";
import { aiSedia, klienAIDenganSandaran, MODEL_AI } from "@/lib/pelayan/ai";
import { aksesPbppp } from "@/lib/pelayan/pbppp";
import { penggunaSemasa } from "@/lib/pelayan/sesi";
import { semakHad } from "@/lib/pelayan/had-kadar";
import { tambahAudit } from "@/lib/pelayan/stor";
import { tapisSensitif } from "@/lib/pelayan/tapis-sensitif";
import { bersihNama } from "@/lib/pelayan/nama";

// Bantuan AI MyKeberhasilan PBPPP melalui Claude portal (Vertex), menggantikan kunci API peribadi dalam pelayar.
// Pelayar menghantar arahan yang dibina daripada teks sasaran/aktiviti (tanpa nama, No. K/P, nama PP atau tempat bertugas)
// dan skema JSON jawapan. Pelayan mengehadkan jenis tugasan, saiz, kadar penggunaan, dan menetapkan arahan sistem sendiri.
const jawab = (b: unknown, status = 200) => NextResponse.json(b, { status, headers: { "Cache-Control": "no-store" } });

const SISTEM = `Anda pembantu penulisan dokumen Penilaian Bersepadu Pegawai Perkhidmatan Pendidikan (PBPPP), Kementerian Pendidikan Malaysia.
Tulis dalam Bahasa Melayu baku, gaya laporan rasmi KPM: ringkas, tepat, ayat aktif, tanpa kata ganti diri pertama dan tanpa hiperbola.
Jangan reka fakta, angka, tarikh atau nama yang tiada dalam maklumat diberi. Jika maklumat kurang, tulis secara umum tanpa menambah butiran baharu.
Hanya bantu tugasan dokumen PBPPP; tolak permintaan lain.`;

// Tugasan yang dibenarkan dan had token jawapan masing-masing
const JENIS: Record<string, number> = { kemasBahasa: 4000, semakSasaran: 4000, rangkaSasaran: 8000, cadangBidang: 6000 };
const MAKS_ARAHAN = 32_000; // aksara (Rangka Sasaran: hingga 40 aktiviti + semua sasaran)
const MAKS_SKEMA = 8_000; // aksara JSON

export async function POST(req: NextRequest) {
  const u = await penggunaSemasa(req);
  if (!u) return jawab({ ralat: "Sesi portal tamat. Log masuk semula." }, 401);
  const asal = req.headers.get("origin");
  if (asal && new URL(asal).host !== req.headers.get("host")) return jawab({ ralat: "Permintaan tidak dibenarkan." }, 403);
  if (!(await aksesPbppp(u))) return jawab({ ralat: "MyKeberhasilan PBPPP hanya untuk pegawai PPD Dalat." }, 403);
  if (!aiSedia()) return jawab({ ralat: "Bantuan AI belum dihidupkan pada pelayan portal." }, 503);

  let b: { jenis?: unknown; arahan?: unknown; skema?: unknown };
  try { b = await req.json(); } catch { return jawab({ ralat: "Permintaan tidak sah." }, 400); }
  const jenis = typeof b.jenis === "string" && Object.hasOwn(JENIS, b.jenis) ? b.jenis : null;
  const arahan = typeof b.arahan === "string" ? b.arahan.trim() : "";
  const skema = b.skema as { type?: unknown } | null;
  if (!jenis) return jawab({ ralat: "Jenis bantuan AI tidak dikenali." }, 400);
  if (!arahan || arahan.length > MAKS_ARAHAN) return jawab({ ralat: "Teks terlalu panjang untuk bantuan AI. Ringkaskan dan cuba lagi." }, 400);
  if (!skema || typeof skema !== "object" || skema.type !== "object" || JSON.stringify(skema).length > MAKS_SKEMA) return jawab({ ralat: "Format jawapan tidak sah." }, 400);
  // Had kadar dikongsi semua instance (jadual had_kadar)
  { const had = await semakHad("pbppp", u.id); if (had) return jawab({ ralat: had }, 429); }

  const { $schema: _abaikan, ...schema } = skema as Record<string, unknown>;
  void _abaikan;
  // Vertex (projek ini): structured outputs dan tool_choice paksa tidak dibenarkan, jadi jawapan diminta melalui alat biasa
  // (seperti padanan PPS) dengan satu cubaan semula jika alat tidak dipanggil. Pelayar mengesahkan semula dengan skema Zod.
  const alat: Anthropic.Tool = { name: "hantar_jawapan", description: "Hantar jawapan akhir dalam format yang ditetapkan.", input_schema: schema as Anthropic.Tool.InputSchema };
  // Dasar PII PBPPP dikuatkuasakan juga di pelayan: No. K/P, emel, telefon, kunci dan nama pengguna sendiri dibuang
  const namaSendiri = bersihNama(u.nama || "");
  let selamat = tapisSensitif(arahan).teks;
  if (namaSendiri.length >= 5) selamat = selamat.replace(new RegExp(namaSendiri.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "gi"), "[nama dilindungi]");
  const mesej: Anthropic.MessageParam[] = [{ role: "user", content: `${selamat}\n\nJawab dengan memanggil alat hantar_jawapan sekali sahaja.` }];
  try {
    let hasil: unknown;
    for (let cubaan = 0; cubaan < 2 && hasil === undefined; cubaan++) {
      const res = await klienAIDenganSandaran().messages.create({ model: MODEL_AI, max_tokens: JENIS[jenis], system: SISTEM, tools: [alat], messages: mesej });
      if (res.stop_reason === "refusal") return jawab({ ralat: "Permintaan ditolak oleh AI. Cuba ubah teks dan cuba lagi." }, 422);
      if (res.stop_reason === "max_tokens") return jawab({ ralat: "Jawapan AI terpotong. Cuba lagi dengan teks yang lebih pendek." }, 422);
      const blok = res.content.find((x): x is Anthropic.ToolUseBlock => x.type === "tool_use" && x.name === alat.name);
      if (blok) hasil = blok.input;
      else mesej.push({ role: "assistant", content: res.content }, { role: "user", content: "Sila hantar jawapan dengan memanggil alat hantar_jawapan." });
    }
    if (hasil === undefined) return jawab({ ralat: "Jawapan AI tidak dapat dibaca. Cuba lagi." }, 502);
    await tambahAudit({ t: Date.now(), olehId: u.id, olehNama: u.nama, tempat: "pbppp", tindakan: `pbppp-ai-${jenis}` }).catch(() => {});
    return jawab({ hasil });
  } catch (e) {
    const status = (e as { status?: number }).status;
    if (status === 429) return jawab({ ralat: "Perkhidmatan AI sibuk. Cuba sebentar lagi." }, 429);
    console.error("pbppp ai", status, e instanceof Error ? e.message : e);
    return jawab({ ralat: "Perkhidmatan AI tidak dapat dihubungi. Cuba lagi." }, 502);
  }
}
