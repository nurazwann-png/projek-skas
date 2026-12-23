"use client";

import { Check, KeyRound, Loader2, X } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { Button, Callout, Input, Modal } from "@/components/tremor/ui";

interface Item { uid: string; nama: string; org: string; t: number }

/**
 * Admin Analisis PPK / Superadmin: jalur pemberitahuan dan senarai permohonan pemulihan PIN.
 * Kelulusan hanya membenarkan pegawai itu sendiri memulihkan data dalam pelayarnya (30 minit); Admin tidak melihat PIN, kod atau data.
 */
export function PermohonanPin() {
  const [senarai, setSenarai] = useState<Item[]>([]);
  const [buka, setBuka] = useState(false);
  const [sibuk, setSibuk] = useState<string | null>(null);
  const [tolak, setTolak] = useState<{ uid: string; sebab: string } | null>(null);
  const [ralat, setRalat] = useState("");

  const muat = useCallback(async () => {
    try {
      const r = await fetch("/api/ppk/pulih?senarai=1", { cache: "no-store" });
      if (r.ok) setSenarai((await r.json()).senarai || []);
    } catch { /* cuba lagi pada selang berikutnya */ }
  }, []);
  useEffect(() => {
    let batal = false;
    const tarik = () => fetch("/api/ppk/pulih?senarai=1", { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)).then((j) => { if (!batal && j) setSenarai(j.senarai || []); }).catch(() => {});
    tarik();
    const id = setInterval(tarik, 60_000);
    return () => { batal = true; clearInterval(id); };
  }, []);

  const putus = async (uid: string, lulus: boolean, sebab?: string) => {
    setSibuk(uid); setRalat("");
    try {
      const r = await fetch("/api/ppk/pulih", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ tindakan: "keputusan", uid, lulus, sebab }) });
      if (!r.ok) setRalat((await r.json().catch(() => ({}))).ralat || "Gagal. Cuba lagi.");
      setTolak(null);
      await muat();
    } finally { setSibuk(null); }
  };

  if (!senarai.length && !buka) return null;
  return (
    <>
      {senarai.length > 0 && (
        <div className="flex flex-wrap items-center gap-3 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          <KeyRound className="size-4 shrink-0" aria-hidden />
          <span className="flex-1"><b>{senarai.length}</b> permohonan pemulihan PIN menunggu kelulusan anda.</span>
          <Button variant="secondary" onClick={() => setBuka(true)}>Semak permohonan</Button>
        </div>
      )}
      <Modal buka={buka} tutup={() => setBuka(false)} tajuk="Permohonan pemulihan PIN" sub="Pegawai yang terlupa PIN penyulitan Analisis PPK" lebar="max-w-2xl">
        <div className="space-y-4 text-sm">
          <Callout variant="warning" tajuk="Sahkan identiti sebelum meluluskan">
            Hubungi pegawai secara bersemuka atau melalui telefon dan pastikan dia sendiri yang memohon. Selepas diluluskan, pegawai itu ada 30 minit untuk menetapkan PIN baharu dalam pelayarnya sendiri. Anda tidak dapat melihat PIN, kod atau data pegawai.
          </Callout>
          {!senarai.length && <p className="text-slate-600">Tiada permohonan yang menunggu.</p>}
          <ul className="space-y-2">
            {senarai.map((m) => (
              <li key={m.uid} className="rounded-lg border border-slate-200 p-3">
                <div className="flex flex-wrap items-center gap-3">
                  <div className="min-w-0 flex-1 basis-56">
                    <b className="block [overflow-wrap:anywhere] text-slate-900">{m.nama}</b>
                    <span className="text-xs text-slate-600">{m.org ? `${m.org} · ` : ""}dimohon {new Date(m.t).toLocaleString("ms-MY")}</span>
                  </div>
                  <div className="flex gap-2">
                    <Button disabled={!!sibuk} onClick={() => putus(m.uid, true)}>{sibuk === m.uid ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Check className="size-4" aria-hidden />} Luluskan</Button>
                    <Button variant="secondary" disabled={!!sibuk} onClick={() => setTolak({ uid: m.uid, sebab: "" })}><X className="size-4" aria-hidden /> Tolak</Button>
                  </div>
                </div>
                {tolak?.uid === m.uid && (
                  <form className="mt-3 flex flex-wrap items-center gap-2" onSubmit={(e) => { e.preventDefault(); putus(m.uid, false, tolak.sebab.trim() || undefined); }}>
                    <Input aria-label="Sebab ditolak" placeholder="Sebab (pilihan), contohnya identiti tidak dapat disahkan" value={tolak.sebab} onChange={(e) => setTolak({ ...tolak, sebab: e.target.value })} className="min-w-0 flex-1 basis-60" />
                    <Button type="submit" variant="danger" disabled={!!sibuk}>Sahkan tolak</Button>
                  </form>
                )}
              </li>
            ))}
          </ul>
          {ralat && <p className="font-medium text-red-700" role="alert">{ralat}</p>}
          <p className="text-xs text-slate-500">Permohonan anda sendiri perlu diluluskan oleh Admin lain. Permohonan yang tidak diputuskan luput selepas 7 hari.</p>
        </div>
      </Modal>
    </>
  );
}
