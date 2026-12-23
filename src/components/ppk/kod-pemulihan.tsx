"use client";

import { Copy, Download, ShieldAlert } from "lucide-react";
import { useState } from "react";
import { Button, Callout, Modal } from "@/components/tremor/ui";

/** Amaran menyimpan PIN dengan selamat (dipaparkan semasa menetapkan atau menukar PIN). */
export function AmaranPin() {
  return (
    <Callout variant="warning" tajuk="Simpan PIN anda dengan selamat" ikon={<ShieldAlert className="size-4" aria-hidden />}>
      <ul className="mt-1 list-disc space-y-0.5 pl-5">
        <li>PIN melindungi data guru individu. Tiada sesiapa, termasuk Admin, boleh melihat atau menetapkan semula PIN anda.</li>
        <li>Jangan kongsi PIN, dan jangan tulis PIN pada kertas yang ditinggalkan di meja atau pada fail dalam komputer yang sama.</li>
        <li>Gunakan sekurang-kurangnya 6 aksara yang tidak mudah diteka (bukan tarikh lahir, No. KP atau 123456).</li>
        <li>Kunci komputer (Windows + L) setiap kali meninggalkan meja.</li>
      </ul>
    </Callout>
  );
}

/**
 * Kod pemulihan sekali papar. Pegawai mesti mengesahkan bahawa kod telah disimpan sebelum menutup tetingkap.
 * Kod tidak disimpan di pelayan; selepas tetingkap ditutup, kod tidak boleh dipaparkan semula (hanya dijana baharu).
 */
export function KodPemulihan({ kod, tutup }: { kod: string; tutup: () => void }) {
  const [sah, setSah] = useState(false);
  const [mesej, setMesej] = useState("");
  const salin = async () => {
    try { await navigator.clipboard.writeText(kod); setMesej("Kod disalin."); } catch { setMesej("Tidak dapat menyalin. Tulis kod secara manual."); }
  };
  const muatTurun = () => {
    const teks = [
      "Portal PPD Dalat - Analisis PPK",
      "KOD PEMULIHAN PIN PENYULITAN",
      "",
      kod,
      "",
      `Dijana: ${new Date().toLocaleString("ms-MY")}`,
      "Gunakan kod ini melalui \"Lupa PIN?\" jika anda terlupa PIN. Kod ini membuka data guru individu dalam pelayar anda.",
      "Simpan di tempat selamat yang BERASINGAN daripada komputer ini (contohnya cetak dan simpan dalam laci berkunci). Jangan kongsi.",
    ].join("\r\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([teks], { type: "text/plain;charset=utf-8" }));
    a.download = "kod-pemulihan-pin-ppk.txt";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };
  return (
    <Modal buka tutup={() => { if (sah) tutup(); }} tajuk="Kod pemulihan PIN anda" sub="Dipaparkan sekali sahaja. Simpan sebelum menutup tetingkap ini." lebar="max-w-lg">
      <div className="space-y-4 text-sm">
        <div className="rounded-lg border-2 border-dashed border-primer/40 bg-primer/[0.04] px-4 py-4 text-center">
          <div className="font-mono text-xl font-bold tracking-wider text-slate-900 select-all sm:text-2xl" aria-label="Kod pemulihan">{kod}</div>
          <div className="mt-3 flex flex-wrap justify-center gap-2">
            <Button variant="secondary" onClick={salin}><Copy className="size-4" aria-hidden /> Salin</Button>
            <Button variant="secondary" onClick={muatTurun}><Download className="size-4" aria-hidden /> Muat turun (.txt)</Button>
          </div>
          {mesej && <p className="mt-2 text-xs text-slate-600" role="status">{mesej}</p>}
        </div>
        <Callout variant="warning" tajuk="Penting" ikon={<ShieldAlert className="size-4" aria-hidden />}>
          <ul className="mt-1 list-disc space-y-0.5 pl-5">
            <li>Jika lupa PIN, kod ini membolehkan anda menetapkan PIN baharu tanpa menunggu Admin.</li>
            <li>Sesiapa yang memegang kod ini boleh membuka data guru dalam pelayar anda. <b>Jangan kongsi</b>.</li>
            <li>Simpan <b>berasingan</b> daripada komputer ini, contohnya cetak dan simpan dalam laci berkunci. Jangan simpan bersama PIN.</li>
            <li>Kod ini tidak disimpan di pelayan dan tidak boleh dipaparkan semula. Jika hilang, jana kod baharu dalam &quot;Muat Naik Data&quot;.</li>
          </ul>
        </Callout>
        <label className="flex items-start gap-2">
          <input type="checkbox" className="mt-0.5 size-4" checked={sah} onChange={(e) => setSah(e.target.checked)} />
          <span>Saya telah menyimpan PIN dan kod pemulihan ini di tempat yang selamat.</span>
        </label>
        <div className="flex justify-end"><Button disabled={!sah} onClick={tutup}>Selesai</Button></div>
      </div>
    </Modal>
  );
}
