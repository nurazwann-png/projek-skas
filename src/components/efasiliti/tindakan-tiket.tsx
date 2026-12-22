"use client";

// Panel tindakan dalam dialog tiket, ikut status:
//  Baru (PJ): sah + anggaran kos / tolak · Disemak PJ (PPD): lulus bajet · Lulus Bajet (PPD): mula kerja
//  Dalam Kerja (PPD): kerja siap · Menunggu Pengesahan: sekolah sahkan / buka semula; PPD tutup selepas tempoh menunggu
import { Banknote, Check, Clock, HardHat, ImagePlus, RotateCcw, Star, Trash2, TriangleAlert, X } from "lucide-react";
import { useEffect, useId, useRef, useState, type ChangeEvent, type ReactNode } from "react";
import { Button, Input, Label, Textarea } from "@/components/tremor/ui";
import { anggaranKos, bolehTutup, fmtRM, hariMenunggu, tarikhHariIni } from "@/lib/efasiliti/bantu";
import { kecilkanGambar } from "@/lib/efasiliti/gambar";
import { HARI_TUTUP_AUTO, MAKS_GAMBAR, type InputTindakan, type JenisMakluman, type Tiket, type TindakanTiket } from "@/lib/efasiliti/jenis";
import { cn } from "@/lib/utils";

type Laksana = (id: string, tindakan: TindakanTiket, input?: InputTindakan) => boolean;
type Prop = { tiket: Tiket; laksana: Laksana; tutup: () => void };

const ralatKelas = "border-red-600 focus:border-red-600 focus:ring-red-600/20";

function Panel({ tajuk, ikon, children, tona = "biru" }: { tajuk: string; ikon: ReactNode; children: ReactNode; tona?: "biru" | "hijau" | "kelabu" }) {
  const warna = tona === "hijau" ? "border-emerald-600/30 bg-emerald-50/60" : tona === "kelabu" ? "border-gray-200 bg-gray-50" : "border-[#13406e]/25 bg-[#13406e]/5";
  return (
    <section className={cn("space-y-3 rounded-lg border p-3.5", warna)} aria-label={tajuk}>
      <h3 className="flex items-center gap-2 text-sm font-semibold text-gray-900">{ikon}{tajuk}</h3>
      {children}
    </section>
  );
}

function Bantu({ id, ralat, children }: { id: string; ralat?: string | null; children?: ReactNode }) {
  return <p id={id} className={cn("mt-1 text-xs", ralat ? "font-medium text-red-700" : "text-gray-500")}>{ralat || children}</p>;
}

// Medan RM: terima "1,200" atau "1200.50"
const bacaRM = (s: string) => {
  const n = Number(s.replace(/[,\s]/g, "").replace(/^RM/i, ""));
  return s.trim() && Number.isFinite(n) && n > 0 ? n : undefined;
};

function MedanRM({ id, label, nilai, ubah, ralat, bantu, autoFocus }: { id: string; label: string; nilai: string; ubah: (v: string) => void; ralat?: string | null; bantu?: ReactNode; autoFocus?: boolean }) {
  return (
    <div>
      <Label htmlFor={id}>{label} <span className="text-red-700" aria-hidden>*</span></Label>
      <div className="relative mt-1 sm:max-w-56">
        <span className="pointer-events-none absolute inset-y-0 left-3 grid place-items-center text-sm font-medium text-gray-500">RM</span>
        <Input id={id} inputMode="decimal" autoComplete="off" value={nilai} onChange={(e) => ubah(e.target.value)} placeholder="0" aria-invalid={!!ralat} aria-describedby={`${id}-b`} className={cn("pl-11 tabular-nums", ralat && ralatKelas)} autoFocus={autoFocus} />
      </div>
      <Bantu id={`${id}-b`} ralat={ralat}>{bantu}</Bantu>
    </div>
  );
}

/* ── Semakan Penolong Jurutera ── */
export function BorangSemak({ tiket: t, laksana, tutup }: Prop) {
  const id = useId();
  const [nota, setNota] = useState(t.notaPJ || "");
  const [kos, setKos] = useState(anggaranKos(t)?.toString() ?? "");
  const [ralat, setRalat] = useState<{ nota?: string; kos?: string }>({});
  const [sahkanTolak, setSahkanTolak] = useState(false);
  const medan = useRef<HTMLTextAreaElement>(null);
  const batal = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (sahkanTolak) batal.current?.focus();
  }, [sahkanTolak]);

  const sah = () => {
    const r = { nota: nota.trim() ? undefined : "Sila masukkan nota siasatan teknikal sebelum mengesahkan aduan.", kos: bacaRM(kos) ? undefined : "Masukkan anggaran kos pembaikan dalam RM." };
    setRalat(r);
    if (r.nota) return medan.current?.focus();
    if (r.kos) return document.getElementById(`${id}-kos`)?.focus();
    if (laksana(t.id, "sah", { nota: nota.trim(), kos: bacaRM(kos) })) tutup();
  };
  const tolak = () => {
    if (laksana(t.id, "tolak", { nota: nota.trim() })) tutup();
  };

  return (
    <Panel tajuk="Semakan Penolong Jurutera" ikon={<HardHat className="size-4 text-[#13406e]" aria-hidden />}>
      <div>
        <Label htmlFor={`${id}-nota`}>Nota siasatan teknikal <span className="text-red-700" aria-hidden>*</span></Label>
        <Textarea
          ref={medan}
          id={`${id}-nota`}
          rows={3}
          value={nota}
          onChange={(e) => {
            setNota(e.target.value);
            setRalat((r) => ({ ...r, nota: undefined }));
          }}
          placeholder="Contoh: Paip PVC 4 inci perlu diganti. Kerja boleh siap dalam 2 hari."
          aria-invalid={!!ralat.nota}
          aria-describedby={`${id}-bantu`}
          className={cn(ralat.nota && ralatKelas)}
        />
        <Bantu id={`${id}-bantu`} ralat={ralat.nota}>Wajib untuk pengesahan. Untuk penolakan, nyatakan sebab di sini.</Bantu>
      </div>
      <MedanRM id={`${id}-kos`} label="Anggaran kos pembaikan" nilai={kos} ubah={(v) => { setKos(v); setRalat((r) => ({ ...r, kos: undefined })); }} ralat={ralat.kos} bantu="Wajib untuk pengesahan. PPD menggunakan anggaran ini semasa meluluskan bajet." />

      {sahkanTolak ? (
        <div role="alertdialog" aria-labelledby={`${id}-st`} aria-describedby={`${id}-sd`} className="rounded-md bg-red-50 p-3 ring-1 ring-red-600/20 ring-inset">
          <p id={`${id}-st`} className="flex items-center gap-2 text-sm font-semibold text-red-900"><TriangleAlert className="size-4 shrink-0" aria-hidden /> Tolak aduan {t.id}?</p>
          <p id={`${id}-sd`} className="mt-1 text-sm text-red-900">
            Aduan akan ditutup dengan status Ditolak dan tidak boleh dibuka semula. {nota.trim() ? "Sebab di atas akan direkodkan dalam garis masa." : "Tiada sebab dinyatakan; sekolah tidak akan tahu mengapa aduan ditolak."}
          </p>
          <div className="mt-3 flex flex-wrap justify-end gap-2">
            <Button ref={batal} variant="secondary" onClick={() => setSahkanTolak(false)}>Batal</Button>
            <Button onClick={tolak} className="bg-red-700 hover:bg-red-800"><X className="size-4" aria-hidden /> Ya, tolak aduan</Button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          <Button onClick={sah} className="min-h-11 bg-emerald-700 hover:bg-emerald-800"><Check className="size-4" aria-hidden /> Sah &amp; sokong pembaikan</Button>
          <Button variant="danger" onClick={() => setSahkanTolak(true)} className="min-h-11"><X className="size-4" aria-hidden /> Tolak aduan</Button>
        </div>
      )}
    </Panel>
  );
}

/* ── Kelulusan bajet PPD ── */
export function BorangLulus({ tiket: t, laksana, tutup }: Prop) {
  const id = useId();
  const anggaran = anggaranKos(t);
  const [kos, setKos] = useState(anggaran?.toString() ?? "");
  const [nota, setNota] = useState("");
  const [ralat, setRalat] = useState<string | null>(null);
  const n = bacaRM(kos);
  const beza = n != null && anggaran ? n - anggaran : 0;
  const lulus = () => {
    if (!n) return setRalat("Masukkan jumlah bajet yang diluluskan dalam RM.");
    if (laksana(t.id, "lulus", { kos: n, nota: nota.trim() })) tutup();
  };
  return (
    <Panel tajuk="Kelulusan bajet PPD" ikon={<Banknote className="size-4 text-violet-700" aria-hidden />}>
      <p className="text-sm text-gray-700">Anggaran Penolong Jurutera: <b className="tabular-nums">{fmtRM(anggaran)}</b></p>
      <MedanRM
        id={`${id}-kos`}
        label="Bajet diluluskan"
        nilai={kos}
        ubah={(v) => { setKos(v); setRalat(null); }}
        ralat={ralat}
        bantu={beza ? `${beza > 0 ? "Melebihi" : "Kurang daripada"} anggaran PJ sebanyak ${fmtRM(Math.abs(beza))}. Nyatakan sebab dalam catatan.` : "Lalai: sama dengan anggaran PJ."}
      />
      <div>
        <Label htmlFor={`${id}-nota`}>Catatan PPD <span className="font-normal text-gray-500">(pilihan)</span></Label>
        <Textarea id={`${id}-nota`} rows={2} value={nota} onChange={(e) => setNota(e.target.value)} placeholder="Contoh: Peruntukan penyelenggaraan 2026, Vot B." />
      </div>
      <Button onClick={lulus} className="min-h-11 bg-violet-700 hover:bg-violet-800"><Check className="size-4" aria-hidden /> Luluskan bajet {n ? fmtRM(n) : ""}</Button>
    </Panel>
  );
}

/* ── Mula kerja: kontraktor & tarikh jangka siap ── */
export function BorangMula({ tiket: t, laksana, tutup }: Prop) {
  const id = useId();
  const [kontraktor, setKontraktor] = useState("");
  const [jangka, setJangka] = useState("");
  const [ralat, setRalat] = useState<{ k?: string; j?: string }>({});
  const hariIni = tarikhHariIni();
  const mula = () => {
    const r = { k: kontraktor.trim() ? undefined : "Masukkan nama kontraktor atau pelaksana kerja.", j: !jangka ? "Pilih tarikh jangka siap." : jangka < hariIni ? "Tarikh jangka siap tidak boleh sebelum hari ini." : undefined };
    setRalat(r);
    if (r.k || r.j) return;
    if (laksana(t.id, "mula", { kontraktor: kontraktor.trim(), jangkaSiap: jangka })) tutup();
  };
  return (
    <Panel tajuk="Mulakan kerja pembaikan" ikon={<HardHat className="size-4 text-orange-700" aria-hidden />}>
      <p className="text-sm text-gray-700">Bajet diluluskan: <b className="tabular-nums">{fmtRM(t.kosLulus ?? anggaranKos(t))}</b></p>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-[minmax(0,1fr)_200px]">
        <div>
          <Label htmlFor={`${id}-k`}>Kontraktor / pelaksana <span className="text-red-700" aria-hidden>*</span></Label>
          <Input id={`${id}-k`} value={kontraktor} onChange={(e) => { setKontraktor(e.target.value); setRalat((r) => ({ ...r, k: undefined })); }} placeholder="Contoh: Syarikat Bina Jaya Enterprise" aria-invalid={!!ralat.k} aria-describedby={`${id}-kb`} className={cn("mt-1", ralat.k && ralatKelas)} />
          <Bantu id={`${id}-kb`} ralat={ralat.k} />
        </div>
        <div>
          <Label htmlFor={`${id}-j`}>Jangka siap <span className="text-red-700" aria-hidden>*</span></Label>
          <Input id={`${id}-j`} type="date" min={hariIni} value={jangka} onChange={(e) => { setJangka(e.target.value); setRalat((r) => ({ ...r, j: undefined })); }} aria-invalid={!!ralat.j} aria-describedby={`${id}-jb`} className={cn("mt-1", ralat.j && ralatKelas)} />
          <Bantu id={`${id}-jb`} ralat={ralat.j} />
        </div>
      </div>
      <Button onClick={mula} className="min-h-11 bg-orange-700 hover:bg-orange-800"><HardHat className="size-4" aria-hidden /> Rekod kerja dimulakan</Button>
    </Panel>
  );
}

/* ── Kerja siap: minta pengesahan sekolah ── */
export function BorangSiap({ tiket: t, laksana, tutup }: Prop) {
  const id = useId();
  const [nota, setNota] = useState("");
  const siap = () => {
    if (laksana(t.id, "siap", { nota: nota.trim() })) tutup();
  };
  return (
    <Panel tajuk="Kerja pembaikan siap?" ikon={<Check className="size-4 text-emerald-700" aria-hidden />}>
      <p className="text-sm text-gray-700">Aduan tidak terus ditutup. Sekolah akan diminta mengesahkan kerja telah siap dengan memuaskan, atau membuka semula aduan. Jika sekolah tidak memberi maklum balas dalam {HARI_TUTUP_AUTO} hari, PPD boleh menutup aduan.</p>
      <div>
        <Label htmlFor={`${id}-nota`}>Catatan kepada sekolah <span className="font-normal text-gray-500">(pilihan)</span></Label>
        <Textarea id={`${id}-nota`} rows={2} value={nota} onChange={(e) => setNota(e.target.value)} placeholder="Contoh: Paip diganti dan diuji pada 18 Dis. Sila semak tandas blok A." />
      </div>
      <Button onClick={siap} className="min-h-11 bg-emerald-700 hover:bg-emerald-800"><Check className="size-4" aria-hidden /> Tanda siap &amp; minta pengesahan</Button>
    </Panel>
  );
}

/* ── Menunggu pengesahan (paparan PPD) ── */
export function PanelMenunggu({ tiket: t, laksana, tutup }: Prop) {
  const [sah, setSah] = useState(false);
  const hari = hariMenunggu(t) ?? 0;
  const boleh = bolehTutup(t);
  return (
    <Panel tajuk="Menunggu pengesahan sekolah" ikon={<Clock className="size-4 text-sky-700" aria-hidden />} tona="kelabu">
      <p className="text-sm text-gray-700">
        Kerja ditanda siap {hari} hari lalu. {boleh ? `Sekolah belum memberi maklum balas selepas ${HARI_TUTUP_AUTO} hari; PPD boleh menutup aduan ini.` : `PPD boleh menutup aduan tanpa pengesahan selepas ${HARI_TUTUP_AUTO} hari (lagi ${HARI_TUTUP_AUTO - hari} hari).`}
      </p>
      {boleh && (sah ? (
        <div className="flex flex-wrap items-center justify-end gap-2 rounded-md bg-white p-3 ring-1 ring-gray-200">
          <span className="mr-auto text-sm text-gray-800">Tutup aduan {t.id} tanpa pengesahan sekolah?</span>
          <Button variant="secondary" onClick={() => setSah(false)}>Batal</Button>
          <Button onClick={() => laksana(t.id, "tutup") && tutup()} className="bg-gray-800 hover:bg-gray-900">Ya, tutup aduan</Button>
        </div>
      ) : (
        <Button variant="secondary" onClick={() => setSah(true)}>Tutup aduan tanpa pengesahan</Button>
      ))}
    </Panel>
  );
}

/* ── Pengesahan sekolah: penilaian, ulasan, gambar selepas; atau buka semula ── */
export function BorangPengesahan({ tiket: t, laksana, tutup, makluman }: Prop & { makluman: (m: string, j?: JenisMakluman) => void }) {
  const id = useId();
  const [mod, setMod] = useState<"sah" | "buka">("sah");
  const [bintang, setBintang] = useState(0);
  const [ulasan, setUlasan] = useState("");
  const [sebab, setSebab] = useState("");
  const [gambar, setGambar] = useState<string[]>([]);
  const [proses, setProses] = useState(false);
  const [ralat, setRalat] = useState<string | null>(null);
  const LABEL = ["", "Tidak memuaskan", "Kurang memuaskan", "Sederhana", "Memuaskan", "Sangat memuaskan"];

  const tambahGambar = async (e: ChangeEvent<HTMLInputElement>) => {
    const fail = [...(e.target.files || [])];
    e.target.value = "";
    const baki = MAKS_GAMBAR - gambar.length;
    if (fail.length > baki) makluman(`Maksimum ${MAKS_GAMBAR} gambar. ${fail.length - baki} gambar tidak ditambah.`, "ralat");
    setProses(true);
    const baharu: string[] = [];
    for (const f of fail.slice(0, baki)) {
      try {
        baharu.push(await kecilkanGambar(f));
      } catch {
        makluman(`${f.name} bukan gambar yang sah.`, "ralat");
      }
    }
    setGambar((g) => [...g, ...baharu].slice(0, MAKS_GAMBAR));
    setProses(false);
  };

  const sahkan = () => {
    if (!bintang) return setRalat("Pilih penilaian kerja pembaikan.");
    if (laksana(t.id, "sahkan", { penilaian: bintang, nota: ulasan.trim(), gambar })) tutup();
  };
  const buka = () => {
    if (!sebab.trim()) return setRalat("Nyatakan sebab aduan dibuka semula.");
    if (laksana(t.id, "buka", { nota: sebab.trim() })) tutup();
  };

  return (
    <Panel tajuk="Sahkan kerja pembaikan" ikon={<Check className="size-4 text-emerald-700" aria-hidden />} tona="hijau">
      <p className="text-sm text-gray-700">PPD melaporkan kerja pembaikan telah siap{t.kontraktor ? ` (oleh ${t.kontraktor})` : ""}. Semak di tapak, kemudian sahkan atau buka semula aduan.</p>
      <div className="inline-flex rounded-md bg-white p-1 ring-1 ring-gray-200" role="radiogroup" aria-label="Keputusan semakan">
        {([["sah", "Kerja memuaskan"], ["buka", "Belum selesai"]] as const).map(([k, l]) => (
          <button key={k} type="button" role="radio" aria-checked={mod === k} onClick={() => { setMod(k); setRalat(null); }} className={cn("rounded px-3 py-1.5 text-sm font-medium", mod === k ? (k === "sah" ? "bg-emerald-700 text-white" : "bg-red-700 text-white") : "text-gray-700 hover:bg-gray-100")}>{l}</button>
        ))}
      </div>

      {mod === "sah" ? (
        <>
          <fieldset>
            <legend className="text-sm font-medium text-gray-900">Penilaian kerja <span className="text-red-700" aria-hidden>*</span></legend>
            <div className="mt-1 flex flex-wrap items-center gap-1" role="radiogroup" aria-label="Penilaian 1 hingga 5" aria-describedby={`${id}-pb`}>
              {[1, 2, 3, 4, 5].map((n) => (
                <button key={n} type="button" role="radio" aria-checked={bintang === n} aria-label={`${n}: ${LABEL[n]}`} onClick={() => { setBintang(n); setRalat(null); }} className="rounded p-0.5 focus-visible:outline-2 focus-visible:outline-[#c8962a]">
                  <Star className={cn("size-7", n <= bintang ? "fill-amber-400 text-amber-500" : "text-gray-300")} aria-hidden />
                </button>
              ))}
              <span className="ml-2 text-sm text-gray-700">{LABEL[bintang]}</span>
            </div>
            <Bantu id={`${id}-pb`} ralat={ralat} />
          </fieldset>
          <div>
            <Label htmlFor={`${id}-u`}>Ulasan <span className="font-normal text-gray-500">(pilihan)</span></Label>
            <Textarea id={`${id}-u`} rows={2} value={ulasan} onChange={(e) => setUlasan(e.target.value)} placeholder="Contoh: Paip berfungsi baik. Kawasan dibersihkan." />
          </div>
          <div>
            <p className="text-sm font-medium text-gray-900">Gambar selepas pembaikan <span className="font-normal text-gray-500">(pilihan, sehingga {MAKS_GAMBAR})</span></p>
            <div className="mt-1.5 flex flex-wrap items-center gap-2">
              {gambar.map((g, i) => (
                <span key={i} className="relative">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={g} alt={`Gambar selepas ${i + 1}`} className="size-16 rounded-md border border-gray-200 object-cover" />
                  <button type="button" onClick={() => setGambar((x) => x.filter((_, k) => k !== i))} className="absolute -top-1.5 -right-1.5 grid size-5 place-items-center rounded-full bg-gray-900 text-white" aria-label={`Buang gambar ${i + 1}`}><Trash2 className="size-3" aria-hidden /></button>
                </span>
              ))}
              {gambar.length < MAKS_GAMBAR && (
                <label className="inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-md border border-dashed border-gray-300 bg-white px-3 text-sm font-medium text-gray-700 hover:border-[#13406e]">
                  <ImagePlus className="size-4" aria-hidden /> {proses ? "Memproses…" : "Tambah gambar"}
                  <input type="file" accept="image/*" multiple className="sr-only" onChange={tambahGambar} disabled={proses} />
                </label>
              )}
            </div>
          </div>
          <Button onClick={sahkan} disabled={proses} className="min-h-11 bg-emerald-700 hover:bg-emerald-800"><Check className="size-4" aria-hidden /> Sahkan kerja selesai</Button>
        </>
      ) : (
        <>
          <div>
            <Label htmlFor={`${id}-s`}>Sebab dibuka semula <span className="text-red-700" aria-hidden>*</span></Label>
            <Textarea id={`${id}-s`} rows={3} value={sebab} onChange={(e) => { setSebab(e.target.value); setRalat(null); }} placeholder="Contoh: Paip masih bocor di sambungan bawah sinki." aria-invalid={!!ralat} aria-describedby={`${id}-sb`} className={cn(ralat && ralatKelas)} />
            <Bantu id={`${id}-sb`} ralat={ralat}>Aduan akan kembali ke status Dalam Kerja dan PPD dimaklumkan melalui garis masa.</Bantu>
          </div>
          <Button variant="danger" onClick={buka} className="min-h-11"><RotateCcw className="size-4" aria-hidden /> Buka semula aduan</Button>
        </>
      )}
    </Panel>
  );
}
