"use client";

// Rekod PPD: semua latihan yang telah dihantar atau diluluskan di seluruh PPD (baca sahaja), supaya pegawai
// tidak merancang latihan yang sama. Paparan senarai atau kalendar tempoh pelaksanaan (jadual Admin).
import { TindakanDokumen } from "./laporan-latihan";
import { CalendarDays, Library, List, Pencil, Search } from "lucide-react";
import { useMemo, useState } from "react";
import { Button, Input, Kosong, Label, Modal, Select } from "@/components/tremor/ui";
import { SEKTOR, type SektorId } from "@/lib/ppk/jenis";
import { tetingkap } from "@/lib/ppk/kpm";
import { ALIRAN, ALIRAN_JPN, kodLatihan, kosLatihan, tajukLatihan, urlGambar, type Aliran, type Latihan } from "@/lib/ppk/latihan";
import { KLUSTER, KM, TERAS } from "@/lib/ppk/kpm";
import { fmtTarikh } from "./tab-pol";
import type { KonteksLatihan } from "./penyunting-latihan";
import { KadLatihan } from "./tab-latihan";

const BULAN = ["Januari", "Februari", "Mac", "April", "Mei", "Jun", "Julai", "Ogos", "September", "Oktober", "November", "Disember"];
const HARI = ["Isn", "Sel", "Rab", "Kha", "Jum", "Sab", "Ahd"];
const WARNA_SEKTOR: Record<SektorId, string> = {
  strategik: "bg-slate-100 text-slate-800 ring-slate-400/30",
  pembelajaran: "bg-blue-50 text-blue-800 ring-blue-500/30",
  pembangunan: "bg-emerald-50 text-emerald-800 ring-emerald-500/30",
};
const iso = (y: number, m: number, d: number) => `${y}-${String(m + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;

// Latihan yang berlangsung dalam bulan ini, ikut tarikh mula (latihan bermula bulan lalu dipaparkan pada 1 haribulan)
function Agenda({ senarai, y, m, hari, buka }: { senarai: Latihan[]; y: number; m: number; hari: number; buka: (l: Latihan) => void }) {
  const awal = iso(y, m, 1), akhir = iso(y, m, hari);
  const ada = senarai
    .filter((l) => l.tarikh && l.tarikh <= akhir && (l.tarikhTamat || l.tarikh) >= awal)
    .sort((a, b) => (a.tarikh || "").localeCompare(b.tarikh || ""));
  const tarikh = (t: string) => { const [, mm, dd] = t.split("-").map(Number); return `${dd} ${BULAN[mm - 1].slice(0, 3)}`; };
  if (!ada.length) return <p className="px-1 text-sm text-slate-500 sm:hidden">Tiada latihan.</p>;
  return (
    <ul className="space-y-1.5 sm:hidden">
      {ada.map((l) => (
        <li key={l.id}>
          <button type="button" onClick={() => buka(l)}
            className={`flex w-full items-start gap-3 rounded-lg px-3 py-2.5 text-left text-sm ring-1 ring-inset ${l.sektor ? WARNA_SEKTOR[l.sektor] : WARNA_SEKTOR.strategik}`}>
            <span className="w-20 shrink-0 text-xs font-semibold tabular-nums">{tarikh(l.tarikh!)}{l.tarikhTamat && l.tarikhTamat !== l.tarikh ? `–${tarikh(l.tarikhTamat)}` : ""}</span>
            <span className="min-w-0"><span className="block leading-snug font-medium">{tajukLatihan(l)}</span><span className="block text-xs opacity-80">{l.pemilikNama}</span></span>
          </button>
        </li>
      ))}
    </ul>
  );
}

function Kalendar({ senarai, buka }: { senarai: Latihan[]; buka: (l: Latihan) => void }) {
  const [y0, m0] = tetingkap().mula.split("-").map(Number);
  const [y1, m1] = tetingkap().tamat.split("-").map(Number);
  const bulan: { y: number; m: number }[] = [];
  for (let y = y0, m = m0 - 1; y < y1 || (y === y1 && m <= m1 - 1); m === 11 ? (y++, (m = 0)) : m++) bulan.push({ y, m });
  const pada = (t: string) => senarai.filter((l) => l.tarikh && l.tarikh <= t && t <= (l.tarikhTamat || l.tarikh));
  const tanpaTarikh = senarai.filter((l) => !l.tarikh);
  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
        {bulan.map(({ y, m }) => {
          const hari = new Date(y, m + 1, 0).getDate();
          const mula = (new Date(y, m, 1).getDay() + 6) % 7; // Isnin = 0
          return (
            <section key={`${y}-${m}`} className="rounded-xl border border-slate-200 bg-white p-3">
              <h3 className="mb-2 px-1 text-sm font-semibold text-slate-900">{BULAN[m]} {y}</h3>
              {/* Telefon: senarai agenda (grid 7 lajur terlalu sempit untuk dibaca dan disentuh) */}
              <Agenda senarai={senarai} y={y} m={m} hari={hari} buka={buka} />
              <div className="hidden grid-cols-7 gap-px overflow-hidden rounded-lg bg-slate-200 text-xs sm:grid">
                {HARI.map((h) => <div key={h} className="bg-slate-50 py-1 text-center font-semibold text-slate-500">{h}</div>)}
                {Array.from({ length: mula }, (_, i) => <div key={`k${i}`} className="bg-slate-50/60" />)}
                {Array.from({ length: hari }, (_, i) => {
                  const t = iso(y, m, i + 1);
                  const ada = pada(t);
                  return (
                    <div key={t} className="min-h-16 bg-white p-1">
                      <div className="text-[11px] text-slate-400">{i + 1}</div>
                      <div className="space-y-0.5">
                        {ada.slice(0, 3).map((l) => (
                          <button key={l.id} type="button" onClick={() => buka(l)} title={`${tajukLatihan(l)} · ${l.pemilikNama}`}
                            className={`block w-full truncate rounded px-1 py-0.5 text-left text-[10.5px] leading-tight ring-1 ring-inset ${l.sektor ? WARNA_SEKTOR[l.sektor] : WARNA_SEKTOR.strategik}`}>
                            {tajukLatihan(l)}
                          </button>
                        ))}
                        {ada.length > 3 && <div className="px-1 text-[10px] text-slate-500">+{ada.length - 3} lagi</div>}
                      </div>
                    </div>
                  );
                })}
                {Array.from({ length: (7 - ((mula + hari) % 7)) % 7 }, (_, i) => <div key={`h${i}`} className="bg-slate-50/60" />)}
              </div>
            </section>
          );
        })}
      </div>
      {tanpaTarikh.length > 0 && <p className="text-xs text-slate-500">{tanpaTarikh.length} latihan belum mempunyai tarikh dan tidak dipaparkan dalam kalendar.</p>}
    </div>
  );
}

const RM = (n: number) => `RM ${Math.round(n).toLocaleString("ms-MY")}`;

function Baris({ label, children }: { label: string; children: React.ReactNode }) {
  return children ? <div className="grid grid-cols-1 gap-0.5 sm:grid-cols-[11rem_1fr] sm:gap-3"><dt className="text-slate-500">{label}</dt><dd className="min-w-0 text-slate-900">{children}</dd></div> : null;
}

// Butiran latihan (baca sahaja) untuk Rekod PPD
function ButiranLatihan({ l, ctx, tutup, sunting }: { l: Latihan; ctx: KonteksLatihan; tutup: () => void; sunting?: () => void }) {
  const kod = kodLatihan(l, ctx.peraturan);
  const fokus = KLUSTER.flatMap((k) => k.fokus.map((f) => ({ kod: `${k.id}-${f.id}`, label: f.label, kluster: k.label }))).find((f) => f.kod === kod.fokus);
  const kos = kosLatihan(l);
  const lulus = [...(l.log || [])].reverse().find((x) => x.aliran === "diluluskan");
  return (
    <Modal buka tutup={tutup} lebar="max-w-2xl" tajuk={tajukLatihan(l)}
      sub={<span className="flex flex-wrap items-center gap-2"><span className={`rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset ${ALIRAN[l.aliran].kelas}`}>{ALIRAN[l.aliran].label}</span><span>Dirancang oleh {l.pemilikNama}</span></span>}>
      <div className="space-y-5 text-sm">
        <section>
          <h3 className="mb-2 text-xs font-semibold tracking-wide text-slate-500 uppercase">Pelaksanaan</h3>
          <dl className="space-y-2">
            <Baris label="Tarikh">{fmtTarikh(l.tarikh, l.tarikhTamat) || "Belum ditetapkan"}</Baris>
            <Baris label="Tempat">{l.tempat}</Baris>
            <Baris label="Fasilitator">{l.fasilitator}</Baris>
            <Baris label="Peserta">{l.peserta ? `${l.peserta} orang${l.kapasiti ? ` · ${Math.ceil(l.peserta / l.kapasiti)} kumpulan` : ""}` : null}</Baris>
            <Baris label="Jam latihan">{l.jam ? `${l.jam} jam` : null}</Baris>
            <Baris label="Sektor">{SEKTOR.find((x) => x.id === l.sektor)?.label}</Baris>
            <Baris label="Anggaran kos">{kos.jumlah ? `${RM(kos.jumlah)} (OS21 ${RM(kos.os21)} · OS29 ${RM(kos.os29)})` : null}</Baris>
          </dl>
        </section>
        <section>
          <h3 className="mb-2 text-xs font-semibold tracking-wide text-slate-500 uppercase">Klasifikasi</h3>
          <dl className="space-y-2">
            <Baris label="Keperluan latihan">{l.domainNama || "Latihan sendiri (di luar dapatan analisis)"}</Baris>
            <Baris label="Kod KPM">{fokus ? <><b>{kod.fokus}</b> · {fokus.label}<div className="text-xs text-slate-500">{fokus.kluster}</div></> : kod.fokus}</Baris>
            <Baris label="Elemen kemampanan">{kod.km.map((k) => `${k} ${KM[k as keyof typeof KM]?.label || ""}`).join(", ")}</Baris>
            <Baris label="Justifikasi kod">{l.kpmManual ? "Dipilih secara manual oleh pegawai." : l.kpmAuto?.sebab}</Baris>
            <Baris label="Teras RPM">{kod.teras.map((t) => `${t} ${TERAS[t as keyof typeof TERAS] || ""}`).join(", ")}</Baris>
            <Baris label="Kaedah 3P">{l.kaedah}</Baris>
            <Baris label="Peringkat">{l.peringkat}</Baris>
            <Baris label="Jenis PK">{l.jenisPk}</Baris>
            <Baris label="Status peruntukan">{l.status}</Baris>
          </dl>
        </section>
        {(l.sasaran || l.output || l.outcome || l.impak || l.justifikasi) && (
          <section>
            <h3 className="mb-2 text-xs font-semibold tracking-wide text-slate-500 uppercase">Matlamat</h3>
            <dl className="space-y-2">
              <Baris label="Justifikasi">{l.justifikasi}</Baris>
              <Baris label="Sasaran">{l.sasaran}</Baris>
              <Baris label="Output">{l.output}</Baris>
              <Baris label="Outcome">{l.outcome}</Baris>
              <Baris label="Impak">{l.impak}</Baris>
            </dl>
          </section>
        )}
        {l.laporan?.opr && (
          <section>
            <h3 className="mb-2 text-xs font-semibold tracking-wide text-slate-500 uppercase">Laporan pelaksanaan</h3>
            <dl className="space-y-2">
              <Baris label="Peserta hadir">{l.laporan.hadir ? `${l.laporan.hadir} orang${l.peserta ? ` daripada ${l.peserta} dirancang` : ""}` : null}</Baris>
              <Baris label="Tarikh sebenar">{fmtTarikh(l.laporan.tarikhSebenar, l.laporan.tarikhTamatSebenar)}</Baris>
              <Baris label="Ringkasan">{l.laporan.opr.ringkasan}</Baris>
              <Baris label="Pencapaian">{l.laporan.opr.pencapaian.filter((x) => x.trim()).length ? <ul className="list-disc pl-4">{l.laporan.opr.pencapaian.filter((x) => x.trim()).map((x, i) => <li key={i}>{x}</li>)}</ul> : null}</Baris>
            </dl>
            {!!l.laporan.gambar?.length && (
              <div className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-4">
                {l.laporan.gambar.map((g, i) => (
                  <figure key={g.id} className="overflow-hidden rounded-md ring-1 ring-slate-200">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={urlGambar(l.id, g.id)} alt={g.kapsyen || `Gambar aktiviti ${i + 1}`} className="aspect-[4/3] w-full object-cover" loading="lazy" />
                    {g.kapsyen && <figcaption className="truncate px-1.5 py-1 text-[10px] text-slate-600">{g.kapsyen}</figcaption>}
                  </figure>
                ))}
              </div>
            )}
          </section>
        )}
        {lulus?.t && <p className="text-xs text-slate-500">Diluluskan oleh {lulus.nama || "Admin"} pada {new Date(lulus.t).toLocaleDateString("ms-MY", { day: "numeric", month: "long", year: "numeric" })}.</p>}
        <div className="flex flex-wrap items-center justify-end gap-2 border-t border-slate-100 pt-4">
          <div className="mr-auto"><TindakanDokumen l={l} kod={kod} kecil admin={ctx.admin} /></div>
          {sunting && <Button variant="secondary" onClick={sunting}><Pencil className="size-4" aria-hidden /> Buka penyunting</Button>}
          <Button onClick={tutup}>Tutup</Button>
        </div>
      </div>
    </Modal>
  );
}

export function TabRekod({ ctx, latihan, buka, semua }: { ctx: KonteksLatihan; latihan: Latihan[]; buka: (l: Latihan) => void; semua: boolean }) {
  const [lihat, setLihat] = useState<Latihan | null>(null);
  const [paparan, setPaparan] = useState<"senarai" | "kalendar">("senarai");
  const [cari, setCari] = useState("");
  const [sektor, setSektor] = useState("");
  const [status, setStatus] = useState("");
  const [bulan, setBulan] = useState("");
  // Pegawai: hanya latihan yang telah diluluskan, dilaksana atau selesai. Admin (paparan penuh): semua yang dihantar.
  const rekod = useMemo(() => latihan.filter((l) => (semua ? l.aliran !== "draf" : ALIRAN_JPN.includes(l.aliran))), [latihan, semua]);
  const bolehSunting = (l: Latihan) => ctx.admin || l.pemilik === ctx.pengguna.id;
  const tapis = rekod
    .filter((l) => !cari || `${tajukLatihan(l)} ${l.domainNama || ""} ${l.pemilikNama} ${l.tempat || ""}`.toLowerCase().includes(cari.toLowerCase()))
    .filter((l) => !sektor || l.sektor === sektor)
    .filter((l) => !status || l.aliran === status)
    .filter((l) => !bulan || (l.tarikh || "").slice(0, 7) === bulan)
    .sort((a, b) => (a.tarikh || "9").localeCompare(b.tarikh || "9"));
  const senaraiBulan = [...new Set(rekod.map((l) => (l.tarikh || "").slice(0, 7)).filter(Boolean))].sort();
  const ikutSektor = SEKTOR.map((s) => ({ s, n: rekod.filter((l) => l.sektor === s.id).length }));

  return (
    <div className="space-y-5">
      <section className="rounded-xl border border-slate-200 bg-white p-5">
        <h2 className="text-base font-semibold text-slate-900">Rekod latihan seluruh PPD <span className="font-normal text-slate-500">({rekod.length})</span></h2>
        <p className="mt-0.5 text-sm text-slate-500">{semua ? "Semua latihan yang telah dihantar oleh pegawai (kecuali draf)." : "Latihan yang telah diluluskan dan selesai. Semak di sini sebelum merancang supaya tiada latihan yang sama atau tarikh yang berlaga."} Klik kad untuk butiran.</p>
        <div className="mt-3 flex flex-wrap gap-2 text-xs">
          {ikutSektor.map(({ s, n }) => <span key={s.id} className={`rounded-full px-2.5 py-1 ring-1 ring-inset ${WARNA_SEKTOR[s.id]}`}>{s.label}: <b>{n}</b></span>)}
        </div>
        <div className="mt-4 flex flex-wrap items-end gap-3">
          <div className="relative min-w-56 flex-1"><Label htmlFor="rk-cari">Cari</Label><Search className="pointer-events-none absolute bottom-2.5 left-3 size-4 text-slate-400" aria-hidden /><Input id="rk-cari" value={cari} onChange={(e) => setCari(e.target.value)} placeholder="Tajuk, keperluan, pegawai atau tempat" className="pl-9" /></div>
          <div><Label htmlFor="rk-sektor">Sektor</Label><Select id="rk-sektor" value={sektor} onChange={(e) => setSektor(e.target.value)} className="w-52"><option value="">Semua sektor</option>{SEKTOR.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}</Select></div>
          <div><Label htmlFor="rk-status">Status</Label><Select id="rk-status" value={status} onChange={(e) => setStatus(e.target.value)} className="w-44"><option value="">Semua status</option>{((semua ? ["dihantar", "diluluskan", "dilaksana", "selesai", "dipulangkan"] : ALIRAN_JPN) as Aliran[]).map((a) => <option key={a} value={a}>{ALIRAN[a].label}</option>)}</Select></div>
          {paparan === "senarai" && <div><Label htmlFor="rk-bulan">Bulan</Label><Select id="rk-bulan" value={bulan} onChange={(e) => setBulan(e.target.value)} className="w-40"><option value="">Semua bulan</option>{senaraiBulan.map((b) => <option key={b} value={b}>{BULAN[Number(b.slice(5)) - 1]} {b.slice(0, 4)}</option>)}</Select></div>}
          <div className="inline-flex rounded-lg bg-slate-100 p-0.5" role="group" aria-label="Paparan">
            {([["senarai", "Senarai", List], ["kalendar", "Kalendar", CalendarDays]] as const).map(([id, lb, Ikon]) => (
              <button key={id} type="button" aria-pressed={paparan === id} onClick={() => setPaparan(id)} className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm ${paparan === id ? "bg-white font-semibold text-slate-900 shadow-sm" : "text-slate-600"}`}><Ikon className="size-4" aria-hidden />{lb}</button>
            ))}
          </div>
        </div>
      </section>

      {paparan === "kalendar" ? <Kalendar senarai={tapis} buka={setLihat} /> : tapis.length ? (
        <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">{tapis.map((l) => <KadLatihan key={l.id} l={l} ctx={ctx} buka={() => setLihat(l)} tunjukPemilik />)}</div>
      ) : rekod.length
        ? <Kosong ikon={Search} tajuk="Tiada latihan bagi penapis ini" teks="Ubah carian, sektor atau status untuk melihat latihan lain." />
        : <Kosong ikon={Library} tajuk={semua ? "Belum ada latihan yang dihantar dalam PPD" : "Belum ada latihan yang diluluskan dalam PPD"} teks="Latihan yang dihantar oleh pegawai akan dipaparkan di sini, dalam senarai atau kalendar." />}
      {lihat && <ButiranLatihan l={lihat} ctx={ctx} tutup={() => setLihat(null)} sunting={bolehSunting(lihat) ? () => { const x = lihat; setLihat(null); buka(x); } : undefined} />}
    </div>
  );
}
