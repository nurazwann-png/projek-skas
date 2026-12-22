"use client";

// Latihan Saya: setiap pegawai merancang latihan sendiri tanpa menunggu Admin, kemudian menghantarnya untuk kelulusan.
import { Bot, CalendarClock, ChevronRight, CircleAlert, ClipboardCheck, Copy, FilePlus2, Library, MessageSquareWarning, Search, Send, ShieldCheck } from "lucide-react";
import { useMemo, useState } from "react";
import { Button, Callout, Input, Label, Modal, Textarea } from "@/components/tremor/ui";
import { SEKTOR } from "@/lib/ppk/jenis";
import { ALIRAN, SEMUA_ALIRAN, hariLagi, kodLatihan, kosLatihan, semakanTerkini, tarikhAkhir, tajukLatihan, type Aliran, type Latihan } from "@/lib/ppk/latihan";
import { fmtTarikhPanjang } from "@/lib/ppk/kpm";
import { kritikalDomain, latihanBaharu, salinanLatihan, semakLengkap, type KonteksLatihan } from "./penyunting-latihan";
import { LencanaKod } from "./rujukan-kpm";

const RM = (n: number) => `RM ${Math.round(n).toLocaleString("ms-MY")}`;
const BULAN = ["Jan", "Feb", "Mac", "Apr", "Mei", "Jun", "Jul", "Ogo", "Sep", "Okt", "Nov", "Dis"];
const tarikhPendek = (a?: string, b?: string) => {
  if (!a) return "Tarikh belum ditetapkan";
  const f = (t: string) => {
    const [y, m, d] = t.split("-").map(Number);
    return `${d} ${BULAN[m - 1]} ${y}`;
  };
  return b && b !== a ? `${f(a)} – ${f(b)}` : f(a);
};

// Ringkasan Semakan AI pada kad (untuk Admin dan pegawai)
export function LencanaAi({ l }: { l: Latihan }) {
  const s = l.semakanAi!;
  const perlu = s.isu.filter((x) => x.tahap === "perlu").length;
  const [teks, kelas] = s.tiadaAi
    ? ["AI tidak disemak", "bg-slate-100 text-slate-600 ring-slate-300"]
    : !semakanTerkini(l)
      ? ["AI: diubah selepas semakan", "bg-amber-50 text-amber-800 ring-amber-600/20"]
      : perlu || s.pendua.length
        ? [`AI: ${[perlu && `${perlu} isu`, s.pendua.length && `${s.pendua.length} kemungkinan pendua`].filter(Boolean).join(", ")}`, "bg-rose-50 text-rose-800 ring-rose-600/20"]
        : ["AI: tiada isu", "bg-emerald-50 text-emerald-800 ring-emerald-600/20"];
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium ring-1 ring-inset ${kelas}`}>
      <ShieldCheck className="size-3" aria-hidden />
      {teks}
    </span>
  );
}

export function KadLatihan({ l, ctx, buka, tunjukPemilik }: { l: Latihan; ctx: KonteksLatihan; buka: () => void; tunjukPemilik?: boolean }) {
  const kos = kosLatihan(l);
  return (
    <button
      type="button"
      onClick={buka}
      className="group flex w-full items-start gap-3 rounded-xl border border-slate-200 bg-white p-4 text-left transition hover:border-[#1E40AF]/40 hover:shadow-sm focus-visible:outline-2 focus-visible:outline-[#1E40AF]"
    >
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <span className={`rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset ${ALIRAN[l.aliran].kelas}`}>{ALIRAN[l.aliran].label}</span>
          <LencanaKod kod={kodLatihan(l, ctx.peraturan)} />
          {!l.domainId && <span className="text-[11px] text-slate-500">Luar analisis</span>}
          {l.aliran !== "draf" && l.semakanAi && <LencanaAi l={l} />}
        </div>
        <div className="mt-1.5 font-semibold text-slate-900">{tajukLatihan(l)}</div>
        <div className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5 text-xs text-slate-500">
          <span>{tarikhPendek(l.tarikh, l.tarikhTamat)}</span>
          <span>{l.peserta || 0} peserta</span>
          {kos.jumlah > 0 && <span>{RM(kos.jumlah)}</span>}
          {tunjukPemilik && <span>{l.pemilikNama}</span>}
          {l.sektor && <span>{SEKTOR.find((s) => s.id === l.sektor)?.label}</span>}
        </div>
        {l.aliran === "dipulangkan" && l.komen && (
          <p className="mt-2 rounded-md bg-amber-50 px-2.5 py-1.5 text-xs text-amber-900 ring-1 ring-amber-600/20 ring-inset">
            <b>Komen Admin:</b> {l.komen}
          </p>
        )}
      </div>
      <ChevronRight className="mt-1 size-4 shrink-0 text-slate-400 group-hover:text-[#1E40AF]" aria-hidden />
    </button>
  );
}

// Salin latihan yang telah Selesai sebagai draf baharu (contohnya untuk diulang pada tahun berikutnya)
function SalinLatihan({ ctx, saya, tutup, pilih }: { ctx: KonteksLatihan; saya: Latihan[]; tutup: () => void; pilih: (l: Latihan) => void }) {
  const [skop, setSkop] = useState<"semua" | "saya">("semua");
  const [cari, setCari] = useState("");
  const q = cari.trim().toLowerCase();
  const sistem = useMemo(() => {
    const m = new Map<string, Latihan>();
    for (const l of [...saya, ...ctx.rekod]) if (l.aliran === "selesai" && l.tajukPpk?.trim() && !m.has(l.id)) m.set(l.id, l);
    const bila = (l: Latihan) => l.laporan?.tarikhSebenar || l.tarikh || "";
    return [...m.values()].sort((a, b) => bila(b).localeCompare(bila(a)) || b.dikemas - a.dikemas);
  }, [saya, ctx.rekod]);
  const senaraiSistem = sistem
    .filter((l) => skop === "semua" || l.pemilik === ctx.pengguna.id)
    .filter((l) => !q || `${tajukLatihan(l)} ${l.domainNama || ""} ${l.pemilikNama} ${kodLatihan(l, ctx.peraturan).fokus}`.toLowerCase().includes(q));
  const pill = (aktif: boolean) => `rounded-full px-3 py-1 text-xs font-medium ring-1 ring-inset ${aktif ? "bg-slate-900 text-white ring-slate-900" : "bg-white text-slate-700 ring-slate-300 hover:bg-slate-50"}`;
  return (
    <Modal buka tutup={tutup} tajuk="Salin latihan yang telah selesai" sub="Rancang semula latihan yang telah dilaksanakan, contohnya untuk tahun berikutnya. Salinan menjadi draf baharu anda; tarikh, tempat dan laporan tidak disalin." lebar="max-w-2xl">
      <div className="relative">
        <Search className="pointer-events-none absolute top-2.5 left-3 size-4 text-slate-400" aria-hidden />
        <Input value={cari} onChange={(e) => setCari(e.target.value)} placeholder="Cari tajuk, keperluan, kod atau pegawai" className="pl-9" aria-label="Cari latihan" autoFocus />
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-1.5">
        <button type="button" className={pill(skop === "semua")} aria-pressed={skop === "semua"} onClick={() => setSkop("semua")}>
          Seluruh PPD
        </button>
        <button type="button" className={pill(skop === "saya")} aria-pressed={skop === "saya"} onClick={() => setSkop("saya")}>
          Latihan saya
        </button>
        <span className="ml-auto text-xs text-slate-500">Terkini dahulu</span>
      </div>
      <ul className="mt-2 divide-y divide-slate-100">
        {senaraiSistem.map((l) => {
          const kos = kosLatihan(l).jumlah,
            cadangan = l.laporan?.opr?.cadangan?.map((x) => x.trim()).filter(Boolean)[0];
          return (
            <li key={l.id}>
              <button type="button" className="w-full rounded-md px-2 py-2.5 text-left hover:bg-slate-50" onClick={() => pilih(salinanLatihan(ctx, l))}>
                <div className="flex flex-wrap items-center gap-1.5">
                  <LencanaKod kod={kodLatihan(l, ctx.peraturan)} />
                  {l.pemilik !== ctx.pengguna.id && <span className="text-[11px] text-slate-500">oleh {l.pemilikNama}</span>}
                </div>
                <div className="mt-1 text-sm font-medium text-slate-900">{tajukLatihan(l)}</div>
                <div className="text-xs text-slate-500">
                  {[(l.laporan?.tarikhSebenar || l.tarikh) && `Dilaksanakan ${fmtTarikhPanjang((l.laporan?.tarikhSebenar || l.tarikh)!)}`, l.kaedah, l.peringkat, l.peserta ? `${l.peserta} peserta` : "", kos ? `RM ${Math.round(kos).toLocaleString("ms-MY")}` : "", l.laporan?.hadir ? `${l.laporan.hadir} hadir` : ""]
                    .filter(Boolean)
                    .join(" · ")}
                </div>
                {cadangan && (
                  <div className="mt-1 text-xs text-emerald-800">
                    <b>Cadangan daripada laporan:</b> {cadangan}
                  </div>
                )}
              </button>
            </li>
          );
        })}
        {!senaraiSistem.length && <li className="py-6 text-center text-sm text-slate-500">{sistem.length ? "Tiada latihan sepadan." : "Belum ada latihan yang selesai dalam sistem. Latihan dipaparkan di sini selepas laporannya lengkap dan ditanda Selesai."}</li>}
      </ul>
    </Modal>
  );
}

export function TabLatihan({
  ctx,
  latihan,
  simpan,
  buka,
  tanya,
  keRekod,
}: {
  ctx: KonteksLatihan;
  latihan: Latihan[];
  simpan: (l: Latihan) => void;
  buka: (l: Latihan, langkah?: number) => void;
  tanya: (q: string) => void;
  keRekod: () => void;
}) {
  const [salin, setSalin] = useState(false);
  const [mintaEjen, setMintaEjen] = useState("");
  const saya = useMemo(() => latihan.filter((l) => l.pemilik === ctx.pengguna.id).sort((a, b) => b.dikemas - a.dikemas), [latihan, ctx.pengguna.id]);
  const [tapis, setTapis] = useState<Aliran | "semua">("semua");
  const bilStatus = useMemo(() => saya.reduce<Partial<Record<Aliran, number>>>((m, l) => ({ ...m, [l.aliran]: (m[l.aliran] || 0) + 1 }), {}), [saya]);
  const tapisAktif = tapis !== "semua" && bilStatus[tapis] ? tapis : "semua"; // kembali ke Semua jika status itu sudah kosong
  const sayaTapis = tapisAktif === "semua" ? saya : saya.filter((l) => l.aliran === tapisAktif);
  const lain = useMemo(() => latihan.filter((l) => l.pemilik !== ctx.pengguna.id && l.aliran !== "draf"), [latihan, ctx.pengguna.id]);
  const draf = saya.filter((l) => l.aliran === "draf");
  const dipulang = saya.filter((l) => l.aliran === "dipulangkan");
  const sedia = draf.filter((l) => !semakLengkap(l, ctx).length);
  const tanpa = (ctx.peraturan?.domain || [])
    .map((d) => ({ d, n: kritikalDomain(ctx, d.id) }))
    .filter((x) => x.n > 0 && !latihan.some((l) => l.domainId === x.d.id))
    .sort((a, b) => b.n - a.n);
  const hari = hariLagi(tarikhAkhir());
  const baharu = (sebahagian: Partial<Latihan> = {}) => {
    const l = latihanBaharu(ctx, sebahagian);
    simpan(l);
    buka(l);
  };

  const tindakan: {
    ikon: typeof Send;
    teks: React.ReactNode;
    butang?: { label: string; buat: () => void };
    nada: "amaran" | "biasa" | "baik";
  }[] = [];
  for (const l of dipulang.slice(0, 2))
    tindakan.push({
      ikon: MessageSquareWarning,
      nada: "amaran",
      teks: (
        <>
          Admin memulangkan <b>{tajukLatihan(l)}</b>: {(l.komen || "lihat komen").replace(/[.\s]+$/, "")}.
        </>
      ),
      butang: { label: "Kemas kini", buat: () => buka(l, 4) },
    });
  if (sedia.length)
    tindakan.push({
      ikon: Send,
      nada: "biasa",
      teks: (
        <>
          <b>{sedia.length} draf</b> sudah lengkap tetapi belum dihantar kepada Admin.
        </>
      ),
      butang: { label: "Semak & hantar", buat: () => buka(sedia[0], 4) },
    });
  if (draf.length > sedia.length) {
    const x = draf.find((l) => semakLengkap(l, ctx).length)!;
    tindakan.push({
      ikon: CircleAlert,
      nada: "biasa",
      teks: (
        <>
          <b>{draf.length - sedia.length} draf</b> belum lengkap
          {x ? (
            <>
              , contohnya <b>{tajukLatihan(x)}</b> ({semakLengkap(x, ctx)[0].toLowerCase()})
            </>
          ) : (
            ""
          )}
          .
        </>
      ),
      butang: x ? { label: "Sambung", buat: () => buka(x) } : undefined,
    });
  }
  for (const x of tanpa.slice(0, 2))
    tindakan.push({
      ikon: FilePlus2,
      nada: "biasa",
      teks: (
        <>
          <b>{x.d.nama}</b>: {x.n} guru kritikal dalam sektor anda belum ada latihan dirancang.
        </>
      ),
      butang: { label: "Rancang", buat: () => baharu({ domainId: x.d.id }) },
    });
  if (!tindakan.length)
    tindakan.push({
      ikon: ClipboardCheck,
      nada: "baik",
      teks: saya.length ? (
        <>Semua latihan anda telah dihantar. Tiada tindakan diperlukan buat masa ini.</>
      ) : (
        <>
          Belum ada latihan. Mulakan dengan <b>Latihan baharu</b>, atau minta Pembantu mengisi draf untuk anda.
        </>
      ),
    });

  return (
    <div className="space-y-6">
      {/* Tindakan seterusnya */}
      <section className="rounded-xl border border-slate-200 bg-white p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900">Tindakan seterusnya</h2>
            <p className={`mt-0.5 flex items-center gap-1.5 text-sm ${hari < 0 ? "text-amber-700" : hari <= 7 ? "text-rose-700" : "text-slate-500"}`}>
              <CalendarClock className="size-4" aria-hidden />
              {hari > 0 ? (
                <>
                  Perancangan PPD dihantar kepada JPN sebelum <b>{fmtTarikhPanjang(tarikhAkhir())}</b> ({hari} hari lagi).
                </>
              ) : hari === 0 ? (
                <>Hari ini tarikh akhir penghantaran perancangan kepada JPN.</>
              ) : (
                <>Tarikh akhir JPN ({fmtTarikhPanjang(tarikhAkhir())}) telah lepas. Latihan baharu masih boleh dihantar kepada Admin untuk pertimbangan.</>
              )}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button onClick={() => baharu()}>
              <FilePlus2 className="size-4" aria-hidden /> Latihan baharu
            </Button>
            <Button variant="secondary" onClick={() => setSalin(true)}>
              <Copy className="size-4" aria-hidden /> Salin latihan yang selesai
            </Button>
          </div>
        </div>
        <ul className="mt-4 space-y-2">
          {tindakan.map((t, i) => {
            const Ikon = t.ikon;
            return (
              <li
                key={i}
                className={`flex flex-wrap items-center gap-3 rounded-lg px-3 py-2.5 text-sm ring-1 ring-inset ${t.nada === "amaran" ? "bg-amber-50 text-amber-950 ring-amber-600/20" : t.nada === "baik" ? "bg-emerald-50 text-emerald-900 ring-emerald-600/20" : "bg-slate-50 text-slate-800 ring-slate-200"}`}
              >
                <Ikon className="size-4 shrink-0" aria-hidden />
                <span className="min-w-0 flex-1">{t.teks}</span>
                {t.butang && (
                  <Button variant="secondary" className="py-1.5" onClick={t.butang.buat}>
                    {t.butang.label}
                  </Button>
                )}
              </li>
            );
          })}
        </ul>
        {/* Pembantu mengisi draf */}
        <form
          className="mt-4 rounded-lg bg-[#1E40AF]/[0.04] p-3 ring-1 ring-[#1E40AF]/15 ring-inset"
          onSubmit={(e) => {
            e.preventDefault();
            if (mintaEjen.trim()) {
              tanya(`Isi draf latihan untuk saya: ${mintaEjen.trim()}`);
              setMintaEjen("");
            }
          }}
        >
          <Label htmlFor="minta-ejen" className="flex items-center gap-1.5">
            <Bot className="size-4 text-[#1E40AF]" aria-hidden /> Minta Pembantu isi draf
          </Label>
          <div className="flex flex-wrap gap-2">
            <Textarea id="minta-ejen" rows={1} value={mintaEjen} onChange={(e) => setMintaEjen(e.target.value)} placeholder="Contoh: Bengkel DLP untuk 20 guru Sains pada bulan Mei di SMK Dalat" className="min-w-0 flex-1" />
            <Button type="submit" disabled={!mintaEjen.trim()}>
              Isi draf
            </Button>
          </div>
          <p className="mt-1 text-[11px] text-slate-500">
            Pembantu mencipta <b>draf</b> berdasarkan analisis sektor anda. Anda menyemak dan menghantarnya sendiri.
          </p>
        </form>
      </section>

      {/* Latihan saya */}
      <section>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
          <h2 className="text-base font-semibold text-slate-900">
            Latihan saya <span className="font-normal text-slate-500">({saya.length})</span>
          </h2>
          {saya.length > 0 && (
            <div className="-mx-1 flex max-w-full gap-1.5 overflow-x-auto px-1 py-0.5" role="group" aria-label="Tapis ikut status">
              {[["semua", "Semua", saya.length] as const, ...SEMUA_ALIRAN.map((a) => [a, ALIRAN[a].label, bilStatus[a] || 0] as const)].map(([id, label, n]) => {
                const aktif = tapisAktif === id,
                  kosong = n === 0;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setTapis(id)}
                    aria-pressed={aktif}
                    disabled={kosong}
                    title={id === "semua" ? undefined : `${ALIRAN[id].label}: ${ALIRAN[id].ket}`}
                    className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium ring-1 ring-inset transition-colors ${aktif ? "bg-slate-900 text-white ring-slate-900" : kosong ? "cursor-default bg-slate-50 text-slate-400 ring-slate-200" : "bg-white text-slate-700 ring-slate-300 hover:bg-slate-50"}`}
                  >
                    {id !== "semua" && <span className={`size-2 rounded-full ring-1 ring-inset ${ALIRAN[id].kelas} ${kosong ? "opacity-50" : ""}`} aria-hidden />}
                    {label}
                    <span className={`tabular-nums ${aktif ? "text-white/70" : kosong ? "text-slate-400" : "text-slate-500"}`}>{n}</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
        {saya.length ? (
          <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
            {sayaTapis.map((l) => (
              <KadLatihan key={l.id} l={l} ctx={ctx} buka={() => buka(l)} />
            ))}
          </div>
        ) : (
          <Callout>
            Tiada latihan lagi. Tekan <b>Latihan baharu</b>: pilih keperluan latihan daripada analisis sektor anda, dan sistem akan mencadangkan tajuk, kaedah 3P, peringkat dan bilangan peserta.
          </Callout>
        )}
      </section>

      <section className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 bg-white px-5 py-4">
        <Library className="size-5 text-[#1E40AF]" aria-hidden />
        <p className="min-w-0 flex-1 text-sm text-slate-700">
          <b>{lain.length} latihan</b> pegawai lain telah dihantar di seluruh PPD. Semak dahulu supaya tidak merancang latihan yang sama.
        </p>
        <Button variant="secondary" onClick={keRekod}>
          Buka Rekod PPD
        </Button>
      </section>
      {salin && (
        <SalinLatihan
          ctx={ctx}
          saya={saya}
          tutup={() => setSalin(false)}
          pilih={(l) => {
            setSalin(false);
            simpan(l);
            buka(l, 2);
          }}
        />
      )}
    </div>
  );
}
