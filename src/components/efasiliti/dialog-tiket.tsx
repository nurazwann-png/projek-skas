"use client";

// Butiran tiket: fakta, gambar, kerja & bajet, pengesahan sekolah, garis masa, dan panel tindakan ikut status.
// Mod "semak" (papan PJ) memaparkan borang sah/tolak bagi aduan Baru.
import { Banknote, Check, ChevronLeft, ChevronRight, Clock, Hourglass, Plus, Search, Star, Wrench, X } from "lucide-react";
import { useState } from "react";
import { Button, Modal } from "@/components/tremor/ui";
import { anggaranKos, fmtRM, fmtTarikh, gambarTiket, lewatSiap } from "@/lib/efasiliti/bantu";
import type { EntriGarisMasa, InputTindakan, JenisMakluman, ModDialog, Tiket, TindakanTiket } from "@/lib/efasiliti/jenis";
import { cn } from "@/lib/utils";
import { LencanaKeutamaan, LencanaStatus } from "./kongsi";
import { BorangLulus, BorangMula, BorangPengesahan, BorangSemak, BorangSiap, PanelMenunggu } from "./tindakan-tiket";

const IKON_STATUS: Record<string, typeof Clock> = { Baru: Plus, "Disemak PJ": Search, "Lulus Bajet": Banknote, "Dalam Kerja": Wrench, "Menunggu Pengesahan": Hourglass, Selesai: Check, Ditolak: X };
const TITIK_STATUS: Record<string, string> = {
  Baru: "border-blue-600 bg-blue-50 text-blue-700",
  "Disemak PJ": "border-amber-600 bg-amber-50 text-amber-700",
  "Lulus Bajet": "border-violet-600 bg-violet-50 text-violet-700",
  "Dalam Kerja": "border-orange-600 bg-orange-50 text-orange-700",
  "Menunggu Pengesahan": "border-sky-600 bg-sky-50 text-sky-700",
  Selesai: "border-emerald-600 bg-emerald-50 text-emerald-700",
  Ditolak: "border-red-600 bg-red-50 text-red-700",
};

type Laksana = (id: string, tindakan: TindakanTiket, input?: InputTindakan) => boolean;

export function DialogTiket({ tiket: t, mod, admin, bolehSah, tutup, laksana, makluman }: { tiket: Tiket | null; mod: ModDialog; admin: boolean; bolehSah: boolean; tutup: () => void; laksana: Laksana; makluman: (m: string, j?: JenisMakluman) => void }) {
  if (!t) return null;
  const semak = mod === "semak" && admin && t.status === "Baru";
  const p = { tiket: t, laksana, tutup };
  const panel = semak ? <BorangSemak key={t.id} {...p} />
    : admin && t.status === "Disemak PJ" ? <BorangLulus key={t.id} {...p} />
      : admin && t.status === "Lulus Bajet" ? <BorangMula key={t.id} {...p} />
        : admin && t.status === "Dalam Kerja" ? <BorangSiap key={t.id} {...p} />
          : admin && t.status === "Menunggu Pengesahan" ? <PanelMenunggu key={t.id} {...p} />
            : bolehSah ? <BorangPengesahan key={t.id} {...p} makluman={makluman} />
              : null;
  return (
    <Modal buka tutup={tutup} tajuk={t.tajuk} sub={`${t.id} · ${t.sekolah}`} lebar="max-w-2xl">
      <div className="space-y-4">
        <div className="flex flex-wrap items-center gap-1.5">
          <LencanaKeutamaan keutamaan={t.keutamaan} />
          <LencanaStatus status={t.status} />
        </div>

        <dl className="grid grid-cols-2 overflow-hidden rounded-md border border-gray-200 sm:grid-cols-4">
          {[
            ["Sekolah", t.sekolah],
            ["Zon", t.zon],
            ["Kategori", t.kategori],
            ["Tarikh aduan", fmtTarikh(t.tarikh)],
          ].map(([k, v], i) => (
            <div key={k} className={cn("min-w-0 border-gray-200 px-3 py-2.5", i % 2 === 1 && "border-l", i >= 2 && "border-t sm:border-t-0", i === 2 && "sm:border-l")}>
              <dt className="text-[11px] font-semibold tracking-wide text-gray-500 uppercase">{k}</dt>
              <dd className="text-sm font-medium break-words text-gray-900">{v}</dd>
            </div>
          ))}
        </dl>

        <Kotak tajuk="Butiran kerosakan">{t.butiran}</Kotak>

        <Gambar senarai={gambarTiket(t)} tajuk={t.tajuk} label="Gambar kerosakan" />

        {!semak && t.notaPJ && <Kotak tajuk="Nota siasatan Penolong Jurutera" amaran>{t.notaPJ}</Kotak>}

        <KerjaBajet t={t} />

        {!admin && !bolehSah && t.status === "Menunggu Pengesahan" && (
          <p className="rounded-md bg-sky-50 px-3.5 py-2.5 text-sm text-sky-900 ring-1 ring-sky-600/20 ring-inset">Kerja ditanda siap oleh PPD. Menunggu pengesahan Pentadbir Sekolah atau guru yang melaporkan aduan.</p>
        )}

        <Pengesahan t={t} />

        {panel}

        <section>
          <h3 className="mb-3 text-sm font-semibold text-gray-900">Garis masa tiket</h3>
          <GarisMasa entri={t.timeline || []} />
        </section>
      </div>
    </Modal>
  );
}

function Kotak({ tajuk, amaran, children }: { tajuk: string; amaran?: boolean; children: React.ReactNode }) {
  return (
    <section className={cn("rounded-md border px-3.5 py-3", amaran ? "border-amber-600/30 bg-amber-50" : "border-gray-200 bg-gray-50")}>
      <h3 className={cn("mb-1 text-[11px] font-semibold tracking-wide uppercase", amaran ? "text-amber-800" : "text-gray-500")}>{tajuk}</h3>
      <p className="text-sm leading-relaxed break-words whitespace-pre-line text-gray-900">{children}</p>
    </section>
  );
}

/* ── Gambar: lakaran kecil, klik untuk paparan besar ── */
function Gambar({ senarai, tajuk, label }: { senarai: string[]; tajuk: string; label: string }) {
  const [pilih, setPilih] = useState<number | null>(null);
  if (!senarai.length) return null;
  const n = senarai.length;
  const i = pilih == null ? null : Math.min(pilih, n - 1);
  return (
    <section>
      <h3 className="mb-2 text-sm font-semibold text-gray-900">{label} <span className="font-normal text-gray-500">({n})</span></h3>
      <ul className="grid grid-cols-3 gap-2 sm:max-w-md">
        {senarai.map((src, k) => (
          <li key={k}>
            <button type="button" onClick={() => setPilih(k)} className="block w-full overflow-hidden rounded-md border border-gray-200 bg-gray-100 transition hover:border-[#13406e] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#c8962a]" aria-label={`Besarkan gambar ${k + 1} daripada ${n}`}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={src} alt={`Gambar ${k + 1}: ${tajuk}`} className="aspect-square w-full object-cover" />
            </button>
          </li>
        ))}
      </ul>
      {i != null && (
        <Modal buka tutup={() => setPilih(null)} tajuk={`Gambar ${i + 1} daripada ${n}`} sub={tajuk} lebar="max-w-5xl">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={senarai[i]} alt={`Gambar ${i + 1}: ${tajuk}`} className="mx-auto max-h-[70vh] w-auto max-w-full rounded-md object-contain" />
          {n > 1 && (
            <div className="mt-3 flex justify-center gap-2">
              <Button variant="secondary" onClick={() => setPilih((i - 1 + n) % n)}><ChevronLeft className="size-4" aria-hidden /> Sebelum</Button>
              <Button variant="secondary" onClick={() => setPilih((i + 1) % n)}>Seterusnya <ChevronRight className="size-4" aria-hidden /></Button>
            </div>
          )}
        </Modal>
      )}
    </section>
  );
}

/* ── Kerja & bajet ── */
function KerjaBajet({ t }: { t: Tiket }) {
  const anggaran = anggaranKos(t);
  const lewat = lewatSiap(t);
  const isi: [string, React.ReactNode][] = [];
  if (anggaran != null) isi.push(["Anggaran PJ", fmtRM(anggaran)]);
  if (t.kosLulus != null) isi.push(["Bajet diluluskan", fmtRM(t.kosLulus)]);
  if (t.kontraktor) isi.push(["Kontraktor", t.kontraktor]);
  if (t.jangkaSiap) isi.push(["Jangka siap", <span key="j">{fmtTarikh(t.jangkaSiap)}{lewat ? <span className="ml-1.5 rounded bg-red-50 px-1.5 py-0.5 text-[11px] font-semibold text-red-800 ring-1 ring-red-600/20">lewat {lewat} hari</span> : null}</span>]);
  if (t.tarikhSiap) isi.push(["Ditanda siap", fmtTarikh(t.tarikhSiap)]);
  if (t.bukaSemula) isi.push(["Dibuka semula", `${t.bukaSemula} kali`]);
  if (!isi.length) return null;
  return (
    <section>
      <h3 className="mb-2 text-sm font-semibold text-gray-900">Kerja &amp; bajet</h3>
      <dl className="flex flex-wrap gap-px overflow-hidden rounded-md border border-gray-200 bg-gray-200">
        {isi.map(([k, v]) => (
          <div key={k} className="min-w-0 flex-1 basis-40 bg-white px-3 py-2.5">
            <dt className="text-[11px] font-semibold tracking-wide text-gray-500 uppercase">{k}</dt>
            <dd className="text-sm font-medium break-words text-gray-900 tabular-nums">{v}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

/* ── Pengesahan sekolah (selepas Selesai) ── */
function Pengesahan({ t }: { t: Tiket }) {
  const p = t.pengesahan;
  const gambar = gambarTiket(t, "gambarSiap");
  if (!p && !gambar.length) return null;
  return (
    <section className="space-y-3 rounded-md border border-emerald-600/25 bg-emerald-50/60 px-3.5 py-3">
      <h3 className="text-[11px] font-semibold tracking-wide text-emerald-800 uppercase">Pengesahan sekolah</h3>
      {p?.auto ? (
        <p className="text-sm text-gray-800">Ditutup oleh PPD tanpa pengesahan sekolah ({p.tarikh}).</p>
      ) : p ? (
        <div className="space-y-1">
          <p className="flex flex-wrap items-center gap-1 text-sm text-gray-800">
            <span className="flex" aria-label={`Penilaian ${p.penilaian} daripada 5`}>
              {[1, 2, 3, 4, 5].map((n) => <Star key={n} className={cn("size-4", n <= p.penilaian ? "fill-amber-400 text-amber-500" : "text-gray-300")} aria-hidden />)}
            </span>
            <span className="ml-1">disahkan oleh <b>{p.oleh}</b> · {p.tarikh}</span>
          </p>
          {p.ulasan && <p className="text-sm break-words whitespace-pre-line text-gray-900">{p.ulasan}</p>}
        </div>
      ) : null}
      <Gambar senarai={gambar} tajuk={t.tajuk} label="Gambar selepas pembaikan" />
    </section>
  );
}

/* ── Garis masa ── */
function GarisMasa({ entri }: { entri: EntriGarisMasa[] }) {
  if (!entri.length) return <p className="text-sm text-gray-500">Tiada rekod.</p>;
  return (
    <ol>
      {entri.map((e, i) => {
        const Ikon = IKON_STATUS[e.status] ?? Clock;
        const akhir = i === entri.length - 1;
        return (
          <li key={i} className={cn("relative grid grid-cols-[28px_minmax(0,1fr)] gap-3", !akhir && "pb-4")}>
            {!akhir && <span className="absolute top-7 bottom-0 left-[13px] w-0.5 bg-gray-200" aria-hidden />}
            <span className={cn("grid size-7 place-items-center rounded-full border-2", TITIK_STATUS[e.status] ?? "border-gray-500 bg-gray-50 text-gray-600")}><Ikon className="size-3.5" strokeWidth={3} aria-hidden /></span>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <LencanaStatus status={e.status} />
                <span className="text-xs text-gray-500 tabular-nums">{e.tarikh}</span>
              </div>
              <p className="mt-1 text-sm break-words text-gray-900">{e.tindakan}</p>
              <p className="text-xs text-gray-500">oleh {e.oleh}</p>
            </div>
          </li>
        );
      })}
    </ol>
  );
}
