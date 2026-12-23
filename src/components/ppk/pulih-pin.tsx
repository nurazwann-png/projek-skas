"use client";

import { KeyRound, Loader2, RefreshCw, ShieldCheck, UserCheck } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { Button, Callout, Input, Label, Modal } from "@/components/tremor/ui";
import type { Peti } from "./ppk-app";

type Status = "menunggu" | "lulus" | "tolak" | "selesai" | "luput";
interface Mohon { kid: string; status: Status; t: number; tamat?: number; sebab?: string; namaKeputusan?: string }

const api = async (badan?: Record<string, unknown>) => {
  const r = await fetch("/api/ppk/pulih", badan ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(badan) } : { cache: "no-store" });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.ralat || "Permintaan gagal. Cuba lagi.");
  return j;
};

/** Borang PIN baharu (dua kali) yang dikongsi oleh kedua-dua kaedah pemulihan. */
function BorangPinBaharu({ id, sibuk, hantar, label }: { id: string; sibuk: boolean; hantar: (pin: string) => void; label: string }) {
  const [pin, setPin] = useState("");
  const [pin2, setPin2] = useState("");
  const [ralat, setRalat] = useState("");
  return (
    <form className="space-y-3" onSubmit={(e) => {
      e.preventDefault(); setRalat("");
      if (pin.length < 6) return setRalat("PIN sekurang-kurangnya 6 aksara.");
      if (pin !== pin2) return setRalat("PIN tidak sepadan.");
      hantar(pin);
    }}>
      <div className="flex flex-wrap gap-3">
        <div><Label htmlFor={`${id}-1`}>PIN baharu</Label><Input id={`${id}-1`} type="password" autoComplete="new-password" value={pin} onChange={(e) => setPin(e.target.value)} className="w-44" /></div>
        <div><Label htmlFor={`${id}-2`}>Ulang PIN</Label><Input id={`${id}-2`} type="password" autoComplete="new-password" value={pin2} onChange={(e) => setPin2(e.target.value)} className="w-44" /></div>
      </div>
      {ralat && <p className="text-red-700" role="alert">{ralat}</p>}
      <div className="flex justify-end"><Button type="submit" disabled={sibuk}>{sibuk ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <KeyRound className="size-4" aria-hidden />} {label}</Button></div>
    </form>
  );
}

/**
 * Lupa PIN: (1) kod pemulihan yang disimpan pegawai, atau (2) permohonan yang diluluskan Admin Analisis PPK / Superadmin.
 * Kedua-duanya membuka peti dalam pelayar ini dan meminta PIN baharu. Dipasang hanya semasa tetingkap dibuka.
 */
export function PulihPin({ tutup, peti }: { tutup: () => void; peti: Peti }) {
  const adaKod = !!peti.ada?.adaKod;
  const kid = peti.ada?.kid;
  const [cara, setCara] = useState<"kod" | "admin">(adaKod || !kid ? "kod" : "admin");
  const [kod, setKod] = useState("");
  const [mohon, setMohon] = useState<Mohon | null | undefined>(undefined);
  const [ralat, setRalat] = useState("");
  const [sibuk, setSibuk] = useState(false);

  const muatStatus = useCallback(async () => {
    try { const j = await api(); setMohon(j.mohon && j.mohon.kid === kid ? j.mohon : null); } catch (e) { setRalat((e as Error).message); }
  }, [kid]);
  useEffect(() => {
    if (cara !== "admin" || !kid) return;
    let batal = false;
    api().then((j) => { if (!batal) setMohon(j.mohon && j.mohon.kid === kid ? j.mohon : null); }).catch((e) => !batal && setRalat((e as Error).message));
    return () => { batal = true; };
  }, [cara, kid]);

  const cuba = async (f: () => Promise<void>) => {
    setSibuk(true); setRalat("");
    try { await f(); } catch (e) { setRalat((e as Error).message); } finally { setSibuk(false); }
  };
  const denganKod = (pin: string) => cuba(async () => { await peti.pulihKod(kod, pin); tutup(); });
  const hantarMohon = () => cuba(async () => { await api({ tindakan: "mohon", kid }); await muatStatus(); });
  const denganAdmin = (pin: string) => cuba(async () => {
    const j = await api({ tindakan: "ambil", kid });
    await peti.pulih(j.kunci, pin);
    tutup();
  });

  const pilih = (c: "kod" | "admin", ikon: React.ReactNode, tajuk: string, sub: string, boleh: boolean) => (
    <button type="button" disabled={!boleh} onClick={() => { setCara(c); setRalat(""); }}
      className={`flex flex-1 basis-48 items-start gap-2 rounded-lg border p-3 text-left disabled:cursor-not-allowed disabled:opacity-50 ${cara === c ? "border-primer bg-primer/[0.06] ring-1 ring-primer" : "border-slate-200 hover:bg-slate-50"}`}>
      <span className="mt-0.5 text-primer">{ikon}</span>
      <span><b className="block text-slate-900">{tajuk}</b><span className="text-xs text-slate-600">{sub}</span></span>
    </button>
  );

  return (
    <Modal buka tutup={tutup} tajuk="Lupa PIN" sub="Tetapkan PIN baharu tanpa kehilangan data tersimpan" lebar="max-w-xl">
      <div className="space-y-4 text-sm">
        {!adaKod && !kid ? (
          <>
            <p>Data tersimpan dalam pelayar ini dibuat sebelum pemulihan PIN tersedia, jadi ia <b>tidak boleh dipulihkan</b>.</p>
            <p>Untuk meneruskan: tutup tetingkap ini, tekan <b>X</b> pada jalur PIN, muat naik semula fail data anda dalam <b>Muat Naik Data</b>, dan tetapkan PIN baharu.</p>
            <div className="flex justify-end"><Button variant="secondary" onClick={tutup}>Tutup</Button></div>
          </>
        ) : (
          <>
            <div className="flex flex-wrap gap-2">
              {pilih("kod", <KeyRound className="size-4" aria-hidden />, "Kod pemulihan", adaKod ? "Segera, jika anda menyimpan kod" : "Tiada kod bagi data ini", adaKod)}
              {pilih("admin", <UserCheck className="size-4" aria-hidden />, "Kelulusan Admin", kid ? "Admin Analisis PPK meluluskan permohonan" : "Tidak tersedia bagi data ini", !!kid)}
            </div>

            {cara === "kod" ? (
              <div className="space-y-3">
                <div>
                  <Label htmlFor="kod-pulih">Kod pemulihan</Label>
                  <Input id="kod-pulih" autoComplete="off" spellCheck={false} placeholder="XXXXX-XXXXX-XXXXX-XXXXX" value={kod} onChange={(e) => setKod(e.target.value.toUpperCase())} className="font-mono tracking-wider" />
                </div>
                <BorangPinBaharu id="pulih-kod" sibuk={sibuk} hantar={denganKod} label="Tetapkan PIN dan buka data" />
                <p className="text-xs text-slate-500">Selepas berjaya, kod lama tidak sah lagi dan kod pemulihan baharu akan dipaparkan untuk disimpan.</p>
              </div>
            ) : mohon === undefined ? (
              <p className="flex items-center gap-2 text-slate-600"><Loader2 className="size-4 animate-spin" aria-hidden /> Menyemak status permohonan…</p>
            ) : mohon?.status === "lulus" ? (
              <div className="space-y-3">
                <Callout variant="success" tajuk="Permohonan diluluskan">
                  Diluluskan oleh {mohon.namaKeputusan || "Admin"}. Tetapkan PIN baharu sebelum {new Date(mohon.tamat!).toLocaleTimeString("ms-MY", { hour: "2-digit", minute: "2-digit" })}.
                </Callout>
                <BorangPinBaharu id="pulih-admin" sibuk={sibuk} hantar={denganAdmin} label="Tetapkan PIN dan buka data" />
              </div>
            ) : mohon?.status === "menunggu" ? (
              <div className="space-y-3">
                <Callout variant="default" tajuk="Menunggu kelulusan Admin">
                  Permohonan dihantar pada {new Date(mohon.t).toLocaleString("ms-MY")}. Hubungi Admin Analisis PPK supaya mereka dapat mengesahkan identiti anda dan meluluskannya. Selepas diluluskan, anda ada 30 minit untuk menetapkan PIN baharu di pelayar ini.
                </Callout>
                <div className="flex justify-end"><Button variant="secondary" disabled={sibuk} onClick={() => cuba(muatStatus)}><RefreshCw className="size-4" aria-hidden /> Semak status</Button></div>
              </div>
            ) : (
              <div className="space-y-3">
                {mohon?.status === "tolak" && <Callout variant="error" tajuk="Permohonan sebelum ini ditolak">{mohon.sebab || "Hubungi Admin Analisis PPK untuk maklumat lanjut."}</Callout>}
                {mohon?.status === "luput" && <Callout variant="warning" tajuk="Permohonan sebelum ini telah luput">Hantar permohonan baharu.</Callout>}
                <ol className="list-decimal space-y-1 pl-5 text-slate-700">
                  <li>Hantar permohonan di bawah.</li>
                  <li>Admin Analisis PPK atau Superadmin mengesahkan identiti anda dan meluluskannya dalam Analisis PPK.</li>
                  <li>Buka semula tetingkap ini di pelayar yang sama dan tetapkan PIN baharu (dalam 30 minit selepas kelulusan).</li>
                </ol>
                <div className="flex justify-end"><Button disabled={sibuk} onClick={hantarMohon}><UserCheck className="size-4" aria-hidden /> Hantar permohonan kepada Admin</Button></div>
              </div>
            )}

            {ralat && <p className="font-medium text-red-700" role="alert">{ralat}</p>}
            <p className="flex items-start gap-2 text-xs text-slate-500"><ShieldCheck className="mt-0.5 size-4 shrink-0" aria-hidden />Admin tidak dapat melihat PIN, kod atau data anda. Setiap permohonan, kelulusan dan pemulihan direkodkan dalam log audit.</p>
          </>
        )}
      </div>
    </Modal>
  );
}
