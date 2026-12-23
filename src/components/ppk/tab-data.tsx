"use client";

import { CheckCircle2, Circle, Download, FlaskConical, KeyRound, Link2, Lock, RotateCcw, ShieldCheck, Trash2, Upload } from "lucide-react";
import { useMemo, useRef, useState } from "react";
import { Badge, Button, Card, Input, Label, Metrik, Modal, Select, Table, TableRoot, TabPil, Td, Th, TajukBahagian } from "@/components/tremor/ui";
import { notaGuru, notaSekolah, type Hasil, type Isyarat } from "@/lib/ppk/enjin";
import { bacaMentah, muatTurunCSV, pemetaanLengkap, tekaPemetaan, terapkanPemetaan, TERIMA, type Mentah } from "@/lib/ppk/fail";
import { SET_DATA, SET_PORTAL, type DataSet, type Peraturan, type SetId, type SumberSet, type TakrifSet } from "@/lib/ppk/jenis";
import { semakKualiti } from "@/lib/ppk/kualiti";
import type { Peti } from "./ppk-app";
import { Info, RingkasanMudah } from "./fahami";
import { AmaranPin } from "./kod-pemulihan";

const LABEL_ISYARAT: Record<Isyarat["jenis"], string> = { persepsi: "Jurang persepsi SSKD vs SK@S Std 4", inflasi: "Inflasi TP PBD vs SPM/UPDLP", sahsiah: "SK@S 5.3 dan PdPc kedua-duanya rendah" };

function KadSet({ t, set, pilihFail, mesej, sumber, setSumber, notaPortal }: { t: TakrifSet; set: DataSet[keyof DataSet]; pilihFail: (f: File) => void; mesej?: { jenis: "ok" | "ralat"; teks: string }; sumber?: SumberSet; setSumber?: (v: SumberSet) => void; notaPortal?: string }) {
  const ref = useRef<HTMLInputElement>(null);
  const contoh = set?.baris.slice(0, 2) || [];
  const lajur = [...t.lajur, ...(t.pilihan || [])];
  const status = !set ? { teks: "Tiada data", kelas: "bg-slate-100 text-slate-600 ring-slate-500/15", ikon: <Circle className="size-3.5" aria-hidden /> }
    : set.sumber === "fail" ? { teks: "Fail dimuat naik", kelas: "bg-emerald-50 text-emerald-700 ring-emerald-600/15", ikon: <CheckCircle2 className="size-3.5" aria-hidden /> }
      : set.sumber === "portal" ? { teks: "Dipautkan ke portal", kelas: "bg-blue-50 text-blue-700 ring-blue-600/15", ikon: <Link2 className="size-3.5" aria-hidden /> }
        : { teks: "Data simulasi", kelas: "bg-amber-50 text-amber-800 ring-amber-600/20", ikon: <FlaskConical className="size-3.5" aria-hidden /> };
  return (
    <tr className="align-middle hover:bg-slate-50/60">
      <td className="py-3.5 pr-4 pl-4">
        <div className="flex items-center gap-1.5">
          <span className="text-sm font-semibold text-slate-900">{t.tajuk}</span>
          <Info label={`lajur ${t.tajuk}`} teks={<><span className="block">{t.nota}</span><span className="mt-1.5 block font-mono text-[11px] text-white/80">{[...t.lajur, ...(t.pilihan || []).map((l) => `${l} (pilihan)`)].join(", ")}</span></>} />
        </div>
        <div className="mt-0.5 text-xs text-slate-500">{t.peringkat === "guru" ? "Peringkat guru" : "Peringkat sekolah"}{set?.namaFail ? ` · ${set.namaFail}` : ""}</div>
        {mesej && <p className={`mt-1 text-xs ${mesej.jenis === "ok" ? "text-emerald-700" : "text-rose-700"}`} role="status">{mesej.teks}</p>}
        {sumber === "portal" && notaPortal && <p className="mt-1 max-w-md text-xs text-primer">{notaPortal}</p>}
      </td>
      <td className="px-4 py-3.5">
        {setSumber ? (
          <div role="radiogroup" aria-label={`Sumber ${t.tajuk}`} className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-xs font-medium">
            {(["fail", "portal"] as const).map((v) => (
              <button key={v} type="button" role="radio" aria-checked={(sumber || "fail") === v} onClick={() => setSumber(v)}
                className={`rounded-md px-2.5 py-1 ${(sumber || "fail") === v ? "bg-white text-primer shadow-xs" : "text-slate-500 hover:text-slate-900"}`}>{v === "fail" ? "Fail" : "Portal"}</button>
            ))}
          </div>
        ) : <span className="text-xs text-slate-400">Fail sahaja</span>}
      </td>
      <td className="px-4 py-3.5">
        <span className={`inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap ring-1 ring-inset ${status.kelas}`}>{status.ikon}{status.teks}</span>
        {set && <div className="mt-1 text-xs text-slate-500 tabular-nums">{set.baris.length.toLocaleString("ms-MY")} baris</div>}
      </td>
      <td className="py-3.5 pr-4 pl-4 text-right">
        <input ref={ref} type="file" accept={TERIMA} className="hidden" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) pilihFail(f); }} />
        <div className="inline-flex items-center gap-1.5">
          <Button variant="secondary" onClick={() => ref.current?.click()} disabled={sumber === "portal"} className="h-8 px-2.5"><Upload className="size-4" aria-hidden /> Muat naik</Button>
          <Button variant="ghost" title="Muat turun templat CSV" aria-label={`Templat ${t.tajuk}`} onClick={() => muatTurunCSV(`templat_${t.id}`, lajur, contoh.map((r) => lajur.map((l) => r[l] || "")))} className="h-8 px-2"><Download className="size-4" aria-hidden /></Button>
        </div>
      </td>
    </tr>
  );
}

function KadPeti({ peti }: { peti: Peti }) {
  const [pin, setPin] = useState("");
  const [pin2, setPin2] = useState("");
  const [mesej, setMesej] = useState("");
  const [sahPadam, setSahPadam] = useState(false);
  const [tukar, setTukar] = useState(false);
  const [sibuk, setSibuk] = useState(false);
  const semakPin = () => (pin.length < 6 ? "PIN sekurang-kurangnya 6 aksara." : pin !== pin2 ? "PIN tidak sepadan." : "");
  return (
    <Card>
      <TajukBahagian tajuk="Simpan data dalam pelayar ini" sub="Data 7 set, kehadiran kursus dan snapshot kitaran disulitkan dengan PIN anda (AES-256) dan disimpan dalam pelayar ini sahaja; data tidak dihantar ke pelayan. Jika lupa PIN, gunakan kod pemulihan anda atau mohon kelulusan Admin Analisis PPK." />
      {peti.kunci ? (
        <div className="mt-3 space-y-3 text-sm">
          <div className="flex flex-wrap items-center gap-3">
            <Badge variant="success"><Lock className="size-3" aria-hidden /> Disulitkan · disimpan automatik</Badge>
            {peti.kunci.kod && <Badge variant="neutral"><KeyRound className="size-3" aria-hidden /> Kod pemulihan disediakan</Badge>}
            {peti.kunci.pulih
              ? <Badge variant="neutral"><ShieldCheck className="size-3" aria-hidden /> Pemulihan melalui Admin aktif</Badge>
              : <span className="flex items-center gap-2 text-amber-700">Pemulihan melalui Admin belum aktif.
                  <button type="button" className="font-semibold underline" disabled={sibuk} onClick={async () => { setSibuk(true); setMesej((await peti.aktifkanPemulihan()) ? "" : "Tidak dapat menghubungi pelayan. Cuba lagi kemudian."); setSibuk(false); }}>Aktifkan</button></span>}
            {peti.disimpan && <span className="text-gray-500">Terakhir disimpan {new Date(peti.disimpan).toLocaleTimeString("ms-MY")}</span>}
            <Button variant="secondary" onClick={() => { setTukar((t) => !t); setMesej(""); setPin(""); setPin2(""); }}><KeyRound className="size-4" aria-hidden /> Tukar PIN</Button>
            <Button variant="secondary" disabled={sibuk} onClick={async () => { setSibuk(true); try { await peti.janaKod(); } catch (err) { setMesej((err as Error).message); } setSibuk(false); }}
              title="Kod lama tidak sah lagi selepas kod baharu dijana"><RotateCcw className="size-4" aria-hidden /> Jana kod pemulihan baharu</Button>
            <Button variant="danger" onClick={() => setSahPadam(true)}><Trash2 className="size-4" aria-hidden /> Padam data tersimpan</Button>
          </div>
          {tukar && <AmaranPin />}
          {tukar && (
            <form className="flex flex-wrap items-end gap-3" onSubmit={async (e) => {
              e.preventDefault(); const m = semakPin(); if (m) return setMesej(m);
              setSibuk(true);
              try { await peti.tukarPin(pin); setPin(""); setPin2(""); setTukar(false); setMesej("PIN ditukar."); } catch (err) { setMesej((err as Error).message); }
              setSibuk(false);
            }}>
              <div><Label htmlFor="pin-baru1">PIN baharu</Label><Input id="pin-baru1" type="password" autoComplete="new-password" value={pin} onChange={(e) => setPin(e.target.value)} className="w-44" /></div>
              <div><Label htmlFor="pin-baru2">Ulang PIN</Label><Input id="pin-baru2" type="password" autoComplete="new-password" value={pin2} onChange={(e) => setPin2(e.target.value)} className="w-44" /></div>
              <Button type="submit" disabled={sibuk}>Simpan PIN baharu</Button>
            </form>
          )}
          {mesej && <p className={mesej === "PIN ditukar." ? "text-emerald-700" : "text-red-700"} role="status">{mesej}</p>}
        </div>
      ) : (
        <>
        <div className="mt-3"><AmaranPin /></div>
        <form className="mt-3 flex flex-wrap items-end gap-3" onSubmit={async (e) => {
          e.preventDefault(); setMesej("");
          const m = semakPin(); if (m) return setMesej(m);
          await peti.simpanDengan(pin); setPin(""); setPin2("");
        }}>
          <div><Label htmlFor="pin1">PIN baharu</Label><Input id="pin1" type="password" autoComplete="new-password" value={pin} onChange={(e) => setPin(e.target.value)} className="w-44" /></div>
          <div><Label htmlFor="pin2">Ulang PIN</Label><Input id="pin2" type="password" autoComplete="new-password" value={pin2} onChange={(e) => setPin2(e.target.value)} className="w-44" /></div>
          <Button type="submit"><Lock className="size-4" aria-hidden /> Sulitkan dan simpan</Button>
          {peti.ada && <span className="text-xs text-amber-700">Data tersimpan sedia ada akan diganti. Buka dengan PIN di atas untuk menyambungnya.</span>}
          {mesej && <span className="text-sm text-red-700" role="alert">{mesej}</span>}
        </form>
        </>
      )}
      <Modal buka={sahPadam} tutup={() => setSahPadam(false)} tajuk="Padam data tersimpan?" sub="Tindakan ini tidak boleh dibatalkan">
        <p className="text-sm">Data 7 set, kehadiran kursus dan snapshot kitaran yang disulitkan dalam pelayar ini akan dipadam. Data yang sedang dipaparkan kekal sehingga halaman ditutup.</p>
        <div className="mt-4 flex justify-end gap-2"><Button variant="secondary" onClick={() => setSahPadam(false)}>Batal</Button><Button variant="danger" onClick={async () => { await peti.padam(); setSahPadam(false); }}>Padam</Button></div>
      </Modal>
    </Card>
  );
}

const NOTA_PORTAL: Partial<Record<SetId, string>> = {
  skas541: "Daripada rekod guru dalam aplikasi SK@S portal; dipautkan kepada ID_Guru melalui lajur Emel dalam Pencerapan PdPc.",
  skas542: "Daripada Pencapaian Sekolah (5.4.2) dalam aplikasi SK@S portal.",
  spm: "Daripada markah terkini Analitik SPM portal: GPMP, % lulus dan % cemerlang (A+ hingga A-) setiap subjek.",
};

export function TabData({ data, setData, simulasi, hasil, peraturan, namaSekolah, peti, samar, sumber, setSumber, padananPortal, jenisIsyarat, tanya }: {
  tanya: (q: string) => void;
  data: DataSet; setData: (f: (d: DataSet) => DataSet) => void; simulasi: () => void; hasil: Hasil | null; peraturan: Peraturan | null; namaSekolah: Map<string, string>; peti: Peti; samar: boolean;
  sumber: Partial<Record<SetId, SumberSet>>; setSumber: (id: SetId, v: SumberSet) => void; padananPortal: { dipadan: number; tanpaPadanan: number } | null;
  jenisIsyarat: Isyarat["jenis"][]; // diagnosis yang berkaitan dengan sektor pegawai
}) {
  const [cari, setCari] = useState("");
  const [bahagian, setBahagian] = useState<"fail" | "kualiti" | "diagnosis" | "nota">("fail");
  const [mesej, setMesej] = useState<Record<string, { jenis: "ok" | "ralat"; teks: string }>>({});
  const [peta, setPeta] = useState<{ t: TakrifSet; m: Mentah; p: Record<string, string> } | null>(null);
  const adaSimulasi = Object.values(data).some((s) => s?.sumber === "simulasi");
  const kualiti = useMemo(() => semakKualiti(data), [data]);
  const ringkas = useMemo(() => {
    if (!hasil) return null;
    const ikut = (j: Isyarat["jenis"]) => hasil.isyarat.filter((x) => x.jenis === j);
    return { persepsi: ikut("persepsi"), inflasi: ikut("inflasi"), sahsiah: ikut("sahsiah") };
  }, [hasil]);
  const q = cari.trim().toUpperCase();
  const guruCari = hasil && q ? hasil.guru.filter((g) => g.id.includes(q) || g.nama.toUpperCase().includes(q) || g.kod.includes(q)).slice(0, 8) : [];
  const sekolahCari = hasil && q ? hasil.sekolah.filter((s) => s.kod.includes(q) || s.nama.includes(q)).slice(0, 4) : [];

  async function terap(t: TakrifSet, m: Mentah, p: Record<string, string>) {
    const { baris, amaran } = await terapkanPemetaan(m, t, p);
    setData((d) => ({ ...d, [t.id]: { baris, sumber: "fail", namaFail: m.namaFail } }));
    setMesej((x) => ({ ...x, [t.id]: { jenis: "ok", teks: [`${baris.length} baris dibaca di pelayar ini.`, ...amaran].join(" ") } }));
  }
  async function pilihFail(t: TakrifSet, f: File) {
    try {
      const m = await bacaMentah(f);
      const p = tekaPemetaan(t, m.tajuk);
      // Lajur sama dengan nama sistem: terus guna. Jika tidak, pegawai memadankan lajur dahulu.
      if (pemetaanLengkap(t, p) && t.lajur.every((l) => p[l] === l)) await terap(t, m, p);
      else setPeta({ t, m, p });
    } catch (e) {
      setMesej((x) => ({ ...x, [t.id]: { jenis: "ralat", teks: (e as Error).message } }));
    }
  }

  const perluAnalisis = (isi: React.ReactNode) => (hasil && ringkas && peraturan ? isi : <Card><p className="text-sm text-gray-500">Analisis tersedia selepas peraturan disahkan dan sektor anda ditetapkan.</p></Card>);
  const BAHAGIAN = [
    { id: "fail", label: "Fail data" },
    { id: "kualiti", label: `Kualiti & pemautan${kualiti.length ? ` (${kualiti.length})` : ""}` },
    { id: "diagnosis", label: "Diagnosis silang" },
    ...(samar ? [] : [{ id: "nota", label: "Nota justifikasi" }]),
  ] as { id: typeof bahagian; label: string }[];

  return (
    <div className="space-y-5">
      <TabPil tab={BAHAGIAN} aktif={bahagian} pilih={setBahagian} label="Bahagian data" />

      {bahagian === "fail" && (
        <>
          <RingkasanMudah tanya={tanya} soalan="Adakah data saya cukup lengkap dan baik untuk dianalisis? Apa yang perlu saya betulkan dahulu?"
            ayat={[
              <><b>{Object.values(data).filter(Boolean).length} daripada {SET_DATA.length}</b> set data dimuatkan. {adaSimulasi ? <>Sebahagiannya ialah <b>data simulasi (rekaan)</b>; keputusan belum boleh digunakan untuk tindakan sebenar.</> : <>Semuanya daripada fail atau portal.</>}</>,
              kualiti.length ? <><b>{kualiti.length} isu kualiti</b> dikesan. Semak bahagian “Kualiti &amp; pemautan” sebelum bergantung pada keputusan.</> : <>Tiada isu kualiti dikesan.</>,
              <>Fail anda dibaca dalam pelayar ini sahaja. Untuk tidak perlu muat naik semula, simpan dengan PIN di bawah.</>,
            ]} />
          <Card>
            <TajukBahagian tajuk="Fail data PPD" info={<Info k="simulasi" label="sumber data" teks="Setiap set menunjukkan sumbernya: Fail anda (dimuat naik), Portal (diambil daripada SK@S/Analitik SPM) atau Simulasi (data rekaan untuk mencuba). Tekan “Lajur yang diperlukan” untuk bentuk fail." />} sub="CSV, Excel (.xlsx) atau JSON. Fail dibaca dalam pelayar ini sahaja; lajur dengan nama berbeza dipadankan sekali dan diingat." kanan={<Button variant="secondary" onClick={simulasi}><RotateCcw className="size-4" aria-hidden /> Data simulasi</Button>} />
            {adaSimulasi && <p className="mt-3 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900"><b>Data simulasi</b> (rekaan) sedang digunakan untuk ujian. Muat naik fail sebenar untuk menggantikannya. SK@S 5.4.1, 5.4.2 dan SPM boleh ditukar kepada <b>Portal</b> apabila sistem digunakan secara langsung.</p>}
            <TableRoot className="mt-4 rounded-lg border border-slate-200">
              <table className="w-full min-w-[720px] text-left">
                <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold tracking-wide text-slate-500 uppercase">
                  <tr><th className="py-2.5 pr-4 pl-4">Set data</th><th className="px-4 py-2.5">Sumber</th><th className="px-4 py-2.5">Status</th><th className="py-2.5 pr-4 pl-4 text-right">Tindakan</th></tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
              {SET_DATA.map((t) => {
                const portal = SET_PORTAL.includes(t.id);
                const nota = t.id === "skas541" && padananPortal ? `${NOTA_PORTAL.skas541} ${padananPortal.dipadan} guru dipadankan, ${padananPortal.tanpaPadanan} tanpa padanan emel.` : NOTA_PORTAL[t.id];
                return <KadSet key={t.id} t={t} set={data[t.id]} mesej={mesej[t.id]} pilihFail={(f) => pilihFail(t, f)} sumber={portal ? sumber[t.id] || "fail" : undefined} setSumber={portal ? (v) => setSumber(t.id, v) : undefined} notaPortal={nota} />;
              })}
                </tbody>
              </table>
            </TableRoot>
          </Card>
          <KadPeti peti={peti} />
        </>
      )}

      {bahagian === "kualiti" && (
        <>
      <Card>
        <TajukBahagian tajuk="Semakan kualiti data" sub="Dijalankan di pelayar sebelum analisis. Betulkan fail sumber dan muat naik semula jika perlu." kanan={<Badge variant={kualiti.some((x) => x.tahap === "ralat") ? "error" : kualiti.length ? "warning" : "success"}>{kualiti.length ? `${kualiti.length} isu` : "Tiada isu"}</Badge>} />
        {kualiti.length > 0 && (
          <ul className="mt-3 space-y-2">
            {kualiti.map((x, i) => (
              <li key={i} className="rounded-md p-3 text-sm ring-1 ring-gray-200 ring-inset">
                <div className="flex flex-wrap items-center gap-2"><Badge variant={x.tahap === "ralat" ? "error" : "warning"}>{x.tahap === "ralat" ? "Ralat" : "Amaran"}</Badge><b>{SET_DATA.find((s) => s.id === x.set)?.tajuk}</b><span className="text-gray-700">{x.teks}</span></div>
                {x.contoh.length > 0 && <p className="mt-1 font-mono text-xs text-gray-500">{samar ? "Contoh disembunyikan dalam mod pembentangan" : `Contoh: ${x.contoh.join("; ")}`}</p>}
              </li>
            ))}
          </ul>
        )}
      </Card>

          {hasil && (
          <Card>
            <TajukBahagian tajuk="Laporan pemautan data" info={<Info k="pemautan" />} sub="ID_Guru dipaut kepada senarai induk Pencerapan PdPc; Kod_Sekolah kepada senarai sekolah portal." />
            <TableRoot className="mt-3">
              <Table>
                <thead><tr><Th>Set data</Th><Th className="text-right">Baris</Th><Th className="text-right">Dipadankan</Th><Th>Tidak dipadankan (contoh)</Th></tr></thead>
                <tbody>
                  {hasil.padanan.map((p) => (
                    <tr key={p.set}>
                      <Td className="font-medium">{SET_DATA.find((s) => s.id === p.set)?.tajuk || p.set}</Td>
                      <Td className="text-right tabular-nums">{p.baris}</Td>
                      <Td className="text-right tabular-nums"><Badge variant={p.padan === p.baris ? "success" : "warning"}>{p.padan}</Badge></Td>
                      <Td className="max-w-md truncate text-xs text-gray-500">{samar ? "–" : p.tidakPadan.join(", ") || "–"}</Td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            </TableRoot>
          </Card>

          )}
        </>
      )}

      {bahagian === "diagnosis" && perluAnalisis(hasil && ringkas && peraturan && (
        <>
          <RingkasanMudah tanya={tanya} soalan="Terangkan diagnosis silang ini dalam bahasa mudah: apa maksud jurang persepsi, inflasi PBD dan korelasi sahsiah-PdPc bagi data saya?"
            ayat={[
              ...(jenisIsyarat.includes("persepsi") ? [<><b>{ringkas.persepsi.length} guru</b> menilai diri sendiri (SSKD) sekurang-kurangnya {peraturan.ambangJurangPersepsi} mata lebih tinggi daripada skor SK@S Standard 4 sekolah mereka. Ini mungkin tanda mereka belum menyedari aspek yang perlu diperbaiki.</>] : []),
              ...(jenisIsyarat.includes("inflasi") ? [<><b>{ringkas.inflasi.length} guru</b> memberi TP5–6 kepada lebih ramai murid berbanding keputusan SPM/UPDLP (jurang {peraturan.ambangInflasiPBD} mata atau lebih). Pentaksiran mereka mungkin perlu dikalibrasi.</>] : []),
              ...(jenisIsyarat.includes("sahsiah") ? [<>Korelasi SK@S 5.3 dengan PdPc ialah <b>{hasil.korelasiSahsiahPdpc ?? "–"}</b>{hasil.korelasiSahsiahPdpc != null ? (Math.abs(hasil.korelasiSahsiahPdpc) >= 0.5 ? ": kaitan kuat, sekolah dengan sahsiah rendah cenderung ada PdPc rendah." : Math.abs(hasil.korelasiSahsiahPdpc) >= 0.3 ? ": kaitan sederhana." : ": kaitan lemah.") : "."} {ringkas.sahsiah.length} sekolah rendah dalam kedua-duanya.</>] : []),
            ]} />
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Metrik label="Guru dipautkan" info={<Info k="pemautan" label="guru dipautkan" />} nilai={hasil.guru.length.toLocaleString("ms-MY")} nota={`${hasil.sekolah.length} sekolah`} />
            {jenisIsyarat.includes("persepsi") && <Metrik label="Jurang persepsi" info={<Info k="jurangPersepsi" />} nilai={ringkas.persepsi.length} nota={`SSKD ≥ ${peraturan.ambangJurangPersepsi} mata melebihi SK@S Std 4`} />}
            {jenisIsyarat.includes("inflasi") && <Metrik label="Inflasi TP PBD" info={<Info k="inflasiPBD" />} nilai={ringkas.inflasi.length} nota={`%TP5–6 ≥ ${peraturan.ambangInflasiPBD} mata melebihi SPM/UPDLP`} />}
            {jenisIsyarat.includes("sahsiah") && <Metrik label="Korelasi SK@S 5.3 vs PdPc" info={<Info k="korelasi" />} nilai={hasil.korelasiSahsiahPdpc ?? "–"} nota={`${ringkas.sahsiah.length} sekolah kedua-duanya rendah`} />}
          </div>

          <Card>
            <TajukBahagian tajuk="Diagnosis silang" sub="Isyarat dikesan oleh enjin tempatan mengikut ambang peraturan yang disahkan." />
            <div className="mt-3 grid gap-4 lg:grid-cols-3">
              {(Object.keys(ringkas) as Isyarat["jenis"][]).filter((j) => jenisIsyarat.includes(j)).map((j) => (
                <div key={j} className="min-w-0">
                  <h4 className="text-sm font-semibold text-gray-900">{LABEL_ISYARAT[j]} <span className="font-normal text-gray-500">({ringkas[j].length})</span></h4>
                  {!samar && (
                    <ul className="mt-2 max-h-72 space-y-2 overflow-y-auto pr-1 text-xs">
                      {ringkas[j].slice(0, 60).map((x, i) => (
                        <li key={i} className="rounded-md bg-gray-50 p-2 ring-1 ring-gray-200 ring-inset">
                          <b className="text-gray-900">{x.peringkat === "guru" ? x.id : namaSekolah.get(x.kod) || x.kod}</b>
                          {x.peringkat === "guru" && <span className="text-gray-500"> · {namaSekolah.get(x.kod) || x.kod}</span>}
                          <p className="mt-0.5 text-gray-600">{x.teks}</p>
                        </li>
                      ))}
                      {!ringkas[j].length && <li className="text-gray-500">Tiada isyarat.</li>}
                    </ul>
                  )}
                </div>
              ))}
            </div>
            {samar && <p className="mt-3 text-xs text-gray-500">Butiran isyarat setiap guru disembunyikan dalam mod pembentangan.</p>}
          </Card>

        </>
      ))}

      {bahagian === "nota" && !samar && perluAnalisis(hasil && peraturan && (
            <Card>
              <TajukBahagian tajuk="Nota justifikasi automatik" sub="Cari ID guru, nama atau kod/nama sekolah. Nota memetik klausa dan ambang peraturan JPN." />
              <Input className="mt-3 max-w-md" placeholder="Contoh: G0012, YEE3501 atau SMK DALAT" value={cari} onChange={(e) => setCari(e.target.value)} aria-label="Cari guru atau sekolah" />
              <div className="mt-4 space-y-3">
                {sekolahCari.map((s) => (
                  <div key={s.kod} className="rounded-md bg-primer/5 p-3 text-sm ring-1 ring-primer/15 ring-inset"><b>{s.nama}</b> <span className="text-gray-500">({s.kod})</span><p className="mt-1 text-gray-700">{notaSekolah(s, peraturan)}</p></div>
                ))}
                {guruCari.map((g) => (
                  <div key={g.id} className="rounded-md p-3 text-sm ring-1 ring-gray-200 ring-inset">
                    <div className="flex flex-wrap items-center gap-2"><b>{g.id}</b>{g.nama && <span className="text-gray-700">{g.nama}</span>}<span className="text-gray-500">· {g.sekolah} · {g.subjek}</span><Badge variant={g.kritikal.length ? "error" : "success"}>Keutamaan {g.keutamaan ?? "–"}</Badge></div>
                    <ul className="mt-2 list-disc space-y-1 pl-5 text-gray-700">{notaGuru(g, peraturan).map((n, i) => <li key={i}>{n}</li>)}</ul>
                  </div>
                ))}
                {q && !guruCari.length && !sekolahCari.length && <p className="text-sm text-gray-500">Tiada padanan.</p>}
              </div>
            </Card>
      ))}

      <Modal buka={!!peta} tutup={() => setPeta(null)} tajuk={peta ? `Padankan lajur: ${peta.t.tajuk}` : ""} sub={peta ? `${peta.m.namaFail} · ${peta.m.baris.length} baris. Pilih lajur fail bagi setiap lajur sistem; pilihan diingat untuk fail seterusnya.` : undefined}>
        {peta && (
          <div className="space-y-3">
            <div className="grid grid-cols-1 max-h-[50vh] gap-2 overflow-y-auto pr-1 sm:grid-cols-2">
              {[...peta.t.lajur, ...(peta.t.pilihan || [])].map((l) => {
                const wajib = peta.t.lajur.includes(l);
                const contoh = peta.p[l] ? peta.m.baris[0]?.[peta.m.tajuk.indexOf(peta.p[l])] : "";
                return (
                  <div key={l}>
                    <Label htmlFor={`peta-${l}`}>{l}{wajib ? <span className="text-red-700"> *</span> : <span className="font-normal text-gray-500"> (pilihan)</span>}</Label>
                    <Select id={`peta-${l}`} value={peta.p[l] || ""} onChange={(e) => setPeta({ ...peta, p: { ...peta.p, [l]: e.target.value } })}>
                      <option value="">{wajib ? "Pilih lajur…" : "Tiada"}</option>
                      {peta.m.tajuk.filter(Boolean).map((h) => <option key={h} value={h}>{h}</option>)}
                    </Select>
                    {contoh && <p className="mt-0.5 truncate text-[11px] text-gray-500">Contoh: {samar ? "…" : contoh}</p>}
                  </div>
                );
              })}
            </div>
            {!pemetaanLengkap(peta.t, peta.p) && <p className="text-sm text-amber-700">Padankan semua lajur bertanda *.</p>}
            <div className="flex justify-end gap-2">
              <Button variant="secondary" onClick={() => setPeta(null)}>Batal</Button>
              <Button disabled={!pemetaanLengkap(peta.t, peta.p)} onClick={async () => { const x = peta; setPeta(null); try { await terap(x.t, x.m, x.p); } catch (e) { setMesej((m) => ({ ...m, [x.t.id]: { jenis: "ralat", teks: (e as Error).message } })); } }}>Guna pemetaan</Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
