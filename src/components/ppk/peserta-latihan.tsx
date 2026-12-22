"use client";

// Peserta latihan mengikut prinsip PDPA:
//  A (lalai) Kuota setiap sekolah (bilangan sahaja) disimpan bersama latihan; surat panggilan dicetak dari peranti Admin.
//  B (jika perlu) Admin melepaskan senarai nama + sekolah kepada pegawai penyelaras melalui /api/ppk/peserta
//    (akses terhad, diaudit, tamat 30 hari selepas latihan selesai).
import { Eye, FileSignature, Loader2, School, ShieldCheck, Undo2, Upload } from "lucide-react";
import { useMemo, useState } from "react";
import { Button } from "@/components/tremor/ui";
import { muatTurunSenaraiPeserta, muatTurunSuratPanggilan, type KumpulanSekolah } from "@/lib/ppk/dokumen";
import { ButangDok } from "./laporan-latihan";
import type { Latihan } from "@/lib/ppk/latihan";
import type { KonteksLatihan } from "./penyunting-latihan";

interface Diterima { senarai: { nama: string; sekolah: string }[]; namaOleh: string; t: number; tamat: number | null; dilihatOleh: string }

export function PanelPeserta({ l, ctx, ubah }: { l: Latihan; ctx: KonteksLatihan; ubah: (u: Partial<Latihan>) => void }) {
  const milik = l.pemilik === ctx.pengguna.id;
  const [sertaNama, setSertaNama] = useState(true);
  const [sahLepas, setSahLepas] = useState(false);
  const [sibuk, setSibuk] = useState(false);
  const [ralat, setRalat] = useState("");
  const [senarai, setSenarai] = useState<Diterima | null>(null);

  // Calon: guru kritikal bagi keperluan ini, skor tertinggi dahulu, terhad kepada bilangan peserta dirancang (peranti Admin sahaja)
  const calon = useMemo(() => {
    if (!ctx.admin || !ctx.hasil || !l.domainId) return null;
    const id = l.domainId;
    return ctx.hasil.guru
      .filter((g) => g.domain[id]?.kritikal)
      .sort((a, b) => (b.domain[id]?.skor ?? 0) - (a.domain[id]?.skor ?? 0))
      .slice(0, l.peserta || undefined);
  }, [ctx.admin, ctx.hasil, l.domainId, l.peserta]);
  const kumpulan: KumpulanSekolah[] = useMemo(() => {
    if (!calon) return [];
    const m = new Map<string, KumpulanSekolah>();
    for (const g of calon) {
      const k = m.get(g.kod) || m.set(g.kod, { kod: g.kod, sekolah: g.sekolah, bil: 0, nama: [] }).get(g.kod)!;
      k.bil++; k.nama!.push(g.nama);
    }
    return [...m.values()].sort((a, b) => b.bil - a.bil || a.sekolah.localeCompare(b.sekolah));
  }, [calon]);

  async function lepas() {
    setSibuk(true); setRalat("");
    try {
      const senarai = kumpulan.flatMap((k) => k.nama!.map((nama) => ({ nama, sekolah: k.sekolah })));
      const r = await fetch("/api/ppk/peserta", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ latihan: l.id, senarai }) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(j.ralat || "Gagal melepaskan senarai.");
      ubah({ pesertaDilepas: { t: Date.now(), nama: ctx.pengguna.nama, bil: j.bil } });
      setSahLepas(false);
    } catch (x) { setRalat((x as Error).message); } finally { setSibuk(false); }
  }
  async function tarik() {
    setSibuk(true); setRalat("");
    try {
      const r = await fetch(`/api/ppk/peserta?latihan=${encodeURIComponent(l.id)}`, { method: "DELETE" });
      if (!r.ok) throw new Error((await r.json().catch(() => ({}))).ralat || "Gagal menarik balik.");
      ubah({ pesertaDilepas: undefined }); setSenarai(null);
    } catch (x) { setRalat((x as Error).message); } finally { setSibuk(false); }
  }
  async function lihat() {
    setSibuk(true); setRalat("");
    try {
      const r = await fetch(`/api/ppk/peserta?latihan=${encodeURIComponent(l.id)}`);
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(j.ralat || "Senarai tidak dapat dibuka.");
      setSenarai(j as Diterima);
    } catch (x) { setRalat((x as Error).message); } finally { setSibuk(false); }
  }

  const kuota = l.kuota || [];
  return (
    <section className="rounded-lg ring-1 ring-slate-200 ring-inset">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-t-lg bg-slate-50 px-4 py-2.5">
        <h4 className="flex items-center gap-1.5 text-sm font-semibold text-slate-900"><School className="size-4 text-[#1E40AF]" aria-hidden /> Peserta</h4>
        <span className="flex items-center gap-1 text-[11px] text-slate-500"><ShieldCheck className="size-3.5 text-emerald-700" aria-hidden /> Nama guru tidak disimpan bersama latihan</span>
      </div>
      <div className="space-y-3 px-4 py-3 text-sm">
        {/* Kuota setiap sekolah (semua yang boleh melihat latihan) */}
        {kuota.length > 0 ? (
          <div>
            <p className="mb-1.5 text-xs text-slate-600">Kuota peserta ikut sekolah ({kuota.reduce((a, k) => a + k.bil, 0)} guru, {kuota.length} sekolah). Sekolah menamakan atau mengesahkan guru melalui surat panggilan.</p>
            <ul className="grid grid-cols-1 gap-1 sm:grid-cols-2">{kuota.map((k) => <li key={k.kod} className="flex justify-between gap-2 rounded bg-slate-50 px-2.5 py-1 text-xs"><span className="truncate">{k.nama}</span><b className="tabular-nums">{k.bil}</b></li>)}</ul>
          </div>
        ) : <p className="text-xs text-slate-600">{l.domainId ? "Admin belum menjana kuota sekolah bagi latihan ini." : "Latihan di luar dapatan analisis: tiada cadangan peserta. Sekolah menamakan peserta."}</p>}

        {/* Admin: jana kuota, surat panggilan, lepaskan senarai */}
        {ctx.admin && (calon ? (
          <div className="space-y-2 border-t border-slate-100 pt-3">
            <p className="text-xs text-slate-600"><b>{calon.length} calon</b> daripada analisis di peranti anda (guru kritikal dengan skor keperluan tertinggi, terhad kepada {l.peserta || "semua"} peserta), daripada {kumpulan.length} sekolah.</p>
            <div className="flex flex-wrap items-center gap-2">
              <Button variant="secondary" className="py-1.5 text-xs" onClick={() => ubah({ kuota: kumpulan.map(({ kod, sekolah, bil }) => ({ kod, nama: sekolah, bil })), kuotaT: Date.now() })} disabled={!kumpulan.length}>
                <School className="size-4" aria-hidden /> {kuota.length ? "Kemas kini kuota sekolah" : "Jana kuota sekolah"}
              </Button>
              <ButangDok kecil ikon={<FileSignature className="size-4 text-[#1E40AF]" aria-hidden />} label={`Surat panggilan (${kumpulan.length} sekolah)`} jana={(f) => muatTurunSuratPanggilan(l, kumpulan, sertaNama, f)} disabled={!kumpulan.length} />
              <label className="flex items-center gap-1.5 text-xs text-slate-700"><input type="checkbox" checked={sertaNama} onChange={(e) => setSertaNama(e.target.checked)} /> Lampirkan nama calon</label>
            </div>
            <div className="rounded-md bg-amber-50 px-3 py-2 text-xs text-amber-950 ring-1 ring-amber-600/20 ring-inset">
              {l.pesertaDilepas ? (
                <div className="flex flex-wrap items-center gap-2">
                  <span className="min-w-0 flex-1">Senarai {l.pesertaDilepas.bil} nama telah dilepaskan kepada {l.pemilikNama} oleh {l.pesertaDilepas.nama} ({new Date(l.pesertaDilepas.t).toLocaleDateString("ms-MY")}). Akses tamat 30 hari selepas latihan selesai.</span>
                  <Button variant="secondary" className="py-1 text-xs" onClick={lihat} disabled={sibuk}><Eye className="size-4" aria-hidden /> Lihat</Button>
                  <Button variant="secondary" className="py-1 text-xs" onClick={tarik} disabled={sibuk}><Undo2 className="size-4" aria-hidden /> Tarik balik</Button>
                </div>
              ) : sahLepas ? (
                <div className="space-y-2">
                  <p><b>Lepaskan {calon.length} nama dan sekolah kepada {l.pemilikNama}?</b> Skor dan ID guru tidak dihantar. Pegawai hanya boleh melihat dan memuat turun senarai bagi latihan ini; setiap paparan direkodkan dan akses tamat 30 hari selepas latihan selesai.</p>
                  <div className="flex gap-2"><Button className="py-1 text-xs" onClick={lepas} disabled={sibuk}>{sibuk ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Upload className="size-4" aria-hidden />} Ya, lepaskan</Button><Button variant="secondary" className="py-1 text-xs" onClick={() => setSahLepas(false)}>Batal</Button></div>
                </div>
              ) : (
                <div className="flex flex-wrap items-center gap-2">
                  <span className="min-w-0 flex-1">Pilihan: lepaskan senarai nama kepada pegawai penyelaras jika benar-benar perlu (contohnya untuk menyemak kehadiran).</span>
                  <Button variant="secondary" className="py-1 text-xs" onClick={() => setSahLepas(true)} disabled={!calon.length}><Upload className="size-4" aria-hidden /> Lepaskan senarai</Button>
                </div>
              )}
            </div>
          </div>
        ) : l.domainId ? <p className="border-t border-slate-100 pt-3 text-xs text-slate-500">Buka paparan penuh dengan data analisis di peranti ini untuk menjana kuota dan surat panggilan.</p> : null)}

        {/* Pegawai penyelaras: lihat senarai yang dilepaskan */}
        {!ctx.admin && milik && l.pesertaDilepas && (
          <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
            <span className="min-w-0 flex-1 text-xs text-slate-600">Admin telah melepaskan senarai {l.pesertaDilepas.bil} peserta kepada anda. Setiap paparan direkodkan.</span>
            <Button variant="secondary" className="py-1.5 text-xs" onClick={lihat} disabled={sibuk}>{sibuk ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Eye className="size-4" aria-hidden />} Lihat senarai peserta</Button>
          </div>
        )}

        {senarai && (
          <div className="rounded-md ring-1 ring-rose-600/20 ring-inset">
            <div className="flex flex-wrap items-center justify-between gap-2 bg-rose-50 px-3 py-1.5 text-xs text-rose-900">
              <b className="tracking-widest">SULIT</b>
              <span>Dilihat oleh {senarai.dilihatOleh} · {new Date().toLocaleString("ms-MY")}{senarai.tamat ? ` · akses tamat ${new Date(senarai.tamat).toLocaleDateString("ms-MY")}` : ""}</span>
            </div>
            <ol className="max-h-56 list-decimal space-y-0.5 overflow-y-auto py-2 pr-3 pl-8 text-xs">{senarai.senarai.map((x, i) => <li key={i}>{x.nama} <span className="text-slate-500">· {x.sekolah}</span></li>)}</ol>
            <div className="flex justify-end gap-2 border-t border-slate-100 px-3 py-2">
              <ButangDok kecil ikon={<FileSignature className="size-4 text-[#1E40AF]" aria-hidden />} label="Senarai kehadiran" jana={(f) => muatTurunSenaraiPeserta(l, senarai.senarai, senarai.dilihatOleh, f)} />
              <Button variant="ghost" className="py-1 text-xs" onClick={() => setSenarai(null)}>Tutup</Button>
            </div>
          </div>
        )}
        {ralat && <p className="text-xs text-rose-700" role="alert">{ralat}</p>}
      </div>
    </section>
  );
}
