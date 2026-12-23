"use client";

import { KeyRound, Loader2, ShieldCheck } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Button, Callout, Input, Label, Modal } from "@/components/tremor/ui";
import { muatSkrip } from "@/lib/portal/stor";
import type { Peti } from "./ppk-app";

type Gis = { accounts: { id: { initialize(o: Record<string, unknown>): void; renderButton(el: HTMLElement, o: Record<string, unknown>): void; disableAutoSelect(): void } } };
type Segerak = { clientId: string | null; demo: boolean };

/**
 * Lupa PIN: pegawai log masuk semula dengan akaun Google yang sama (kata laluan dimasukkan dalam 10 minit terakhir),
 * pelayan mengeluarkan kunci pemulihan, pelayar membuka peti dan pegawai menetapkan PIN baharu.
 * Kunci pemulihan digunakan dalam memori sahaja dan diganti dengan kunci baharu selepas pemulihan.
 */
/** Dipasang hanya semasa tetingkap dibuka, jadi keadaan sentiasa bermula semula. */
export function PulihPin({ tutup, peti }: { tutup: () => void; peti: Peti }) {
  const buka = true;
  const [langkah, setLangkah] = useState<"sahkan" | "pin" | "siap">("sahkan");
  const [kunci, setKunci] = useState<string | null>(null);
  const [ralat, setRalat] = useState<{ teks: string; kod?: string } | null>(null);
  const [sibuk, setSibuk] = useState(false);
  const [pin, setPin] = useState("");
  const [pin2, setPin2] = useState("");
  const butang = useRef<HTMLDivElement>(null);
  const sg = typeof window !== "undefined" ? (window as unknown as { PPDSegerak?: Segerak }).PPDSegerak : undefined;
  const ujianSetempat = !!sg?.demo && typeof location !== "undefined" && ["localhost", "127.0.0.1"].includes(location.hostname);
  const kid = peti.ada?.kid;

  const ambil = async (kredensial: string) => {
    setSibuk(true); setRalat(null);
    try {
      const r = await fetch("/api/ppk/pulih", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ tindakan: "ambil", kid, kredensial }) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok || !j.kunci) { setRalat({ teks: j.ralat || "Pemulihan gagal. Cuba lagi.", kod: j.kod }); return; }
      setKunci(j.kunci); setLangkah("pin");
    } catch {
      setRalat({ teks: "Tidak dapat menghubungi pelayan. Semak sambungan internet anda." });
    } finally {
      setSibuk(false);
    }
  };

  // Butang Google (Google Identity Services); dipaparkan semula selepas ralat supaya pengguna boleh mencuba lagi
  useEffect(() => {
    if (!buka || langkah !== "sahkan" || !sg?.clientId || !kid) return;
    let batal = false;
    muatSkrip("https://accounts.google.com/gsi/client").then(() => {
      const g = (window as unknown as { google?: Gis }).google;
      if (batal || !g || !butang.current) return;
      g.accounts.id.initialize({ client_id: sg.clientId, callback: (res: { credential: string }) => ambil(res.credential), ux_mode: "popup", auto_select: false, cancel_on_tap_outside: true });
      butang.current.innerHTML = "";
      g.accounts.id.renderButton(butang.current, { theme: "filled_blue", size: "large", shape: "pill", text: "continue_with", locale: "ms", width: 300 });
    }).catch(() => setRalat({ teks: "Butang Google tidak dapat dimuatkan. Semak sambungan internet anda." }));
    return () => { batal = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [buka, langkah, sg?.clientId, kid, ralat?.kod]);

  const tetapkan = async (e: React.FormEvent) => {
    e.preventDefault(); setRalat(null);
    if (pin.length < 6) return setRalat({ teks: "PIN sekurang-kurangnya 6 aksara." });
    if (pin !== pin2) return setRalat({ teks: "PIN tidak sepadan." });
    setSibuk(true);
    try {
      await peti.pulih(kunci!, pin);
      setKunci(null); setPin(""); setPin2(""); setLangkah("siap");
    } catch (err) {
      setRalat({ teks: (err as Error).message });
    } finally {
      setSibuk(false);
    }
  };

  return (
    <Modal buka={buka} tutup={() => { setKunci(null); tutup(); }} tajuk="Lupa PIN" sub="Pulihkan data tersimpan dengan mengesahkan diri anda melalui Google" lebar="max-w-lg">
      {!kid ? (
        <div className="space-y-3 text-sm">
          <p>Data tersimpan dalam pelayar ini dibuat sebelum pemulihan PIN tersedia, jadi ia <b>tidak boleh dipulihkan</b>.</p>
          <p>Untuk meneruskan: tutup tetingkap ini, tekan <b>X</b> pada jalur PIN, muat naik semula fail data anda dalam <b>Muat Naik Data</b>, dan tetapkan PIN baharu. Data lama yang terkunci akan diganti.</p>
          <div className="flex justify-end"><Button variant="secondary" onClick={tutup}>Tutup</Button></div>
        </div>
      ) : langkah === "sahkan" ? (
        <div className="space-y-4 text-sm">
          <ol className="list-decimal space-y-1 pl-5 text-slate-700">
            <li>Log masuk dengan <b>akaun Google KPM yang sama</b> dengan akaun portal anda.</li>
            <li>Jika diminta, masukkan kata laluan Google anda.</li>
            <li>Tetapkan PIN baharu. Semua data tersimpan kekal.</li>
          </ol>
          {ralat && (
            <Callout variant={ralat.kod === "log-masuk-lama" ? "warning" : "error"} tajuk={ralat.kod === "log-masuk-lama" ? "Masukkan kata laluan Google sekali lagi" : undefined}>
              <p>{ralat.teks}</p>
              {ralat.kod === "log-masuk-lama" && (
                <ol className="mt-2 list-decimal space-y-1 pl-5">
                  <li>Buka <a className="font-semibold underline" href="https://accounts.google.com/Logout" target="_blank" rel="noopener noreferrer">log keluar Google</a> dalam tab baharu.</li>
                  <li>Kembali ke sini dan tekan butang Google semula. Google akan meminta kata laluan anda.</li>
                </ol>
              )}
            </Callout>
          )}
          <div className="flex flex-col items-center gap-2 py-1">
            {sg?.clientId ? <div ref={butang} className="min-h-11" /> : !ujianSetempat && <p className="text-slate-600">Log masuk Google belum dikonfigurasi. Hubungi Unit ICT PPD Dalat.</p>}
            {ujianSetempat && <Button variant="secondary" disabled={sibuk} onClick={() => ambil("ujian-setempat")}>Teruskan (ujian setempat, tanpa Google)</Button>}
            {sibuk && <span className="flex items-center gap-2 text-slate-600"><Loader2 className="size-4 animate-spin" aria-hidden /> Mengesahkan…</span>}
          </div>
          <p className="flex items-start gap-2 text-xs text-slate-500"><ShieldCheck className="mt-0.5 size-4 shrink-0" aria-hidden />Kunci pemulihan hanya diberi kepada anda sendiri, digunakan sekali dalam pelayar ini, dan setiap pemulihan direkodkan dalam log audit.</p>
        </div>
      ) : langkah === "pin" ? (
        <form className="space-y-4 text-sm" onSubmit={tetapkan}>
          <Callout variant="success" tajuk="Pengesahan berjaya">Tetapkan PIN baharu untuk membuka dan menyimpan data anda.</Callout>
          <div className="flex flex-wrap gap-3">
            <div><Label htmlFor="pulih-pin1">PIN baharu</Label><Input id="pulih-pin1" type="password" autoComplete="new-password" value={pin} onChange={(e) => setPin(e.target.value)} className="w-44" /></div>
            <div><Label htmlFor="pulih-pin2">Ulang PIN</Label><Input id="pulih-pin2" type="password" autoComplete="new-password" value={pin2} onChange={(e) => setPin2(e.target.value)} className="w-44" /></div>
          </div>
          {ralat && <p className="text-red-700" role="alert">{ralat.teks}</p>}
          <div className="flex justify-end"><Button type="submit" disabled={sibuk}><KeyRound className="size-4" aria-hidden /> Tetapkan PIN dan buka data</Button></div>
        </form>
      ) : (
        <div className="space-y-4 text-sm">
          <Callout variant="success" tajuk="Data dibuka dengan PIN baharu">Gunakan PIN baharu ini pada masa akan datang. Jangan kongsi PIN anda.</Callout>
          <div className="flex justify-end"><Button onClick={tutup}>Selesai</Button></div>
        </div>
      )}
    </Modal>
  );
}
