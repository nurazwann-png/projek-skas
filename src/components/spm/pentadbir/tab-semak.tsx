"use client";

import { BellRing, CalendarClock, CheckCircle2, UserRoundX } from "lucide-react";
import { useState } from "react";
import { Badge, Button, Callout, Card, Label, Metrik, ProgressBar, Select, TajukBahagian } from "@/components/tremor/ui";
import { simpanStor } from "@/lib/spm/guru";
import { UJIAN } from "@/lib/spm/analitik";
import type { KelasIsi } from "@/lib/spm/pentadbir";
import { tarikhPanjang, tarikhPendek, type PropTabSekolah } from "./kongsi";

const inisial = (nama: string) =>
  nama.split(" ").filter((w) => w && !/^(bin|binti|anak|ustaz|ustazah|en\.?|pn\.?|cik)$/i.test(w)).slice(0, 2).map((w) => w[0]).join("").toUpperCase();

/* ── Semak Pengisian: kemajuan pengisian markah setiap guru + peringatan ── */
/* Kelas guru yang telah berpindah: Pentadbir menyerahkan setiap kelas kepada guru di sekolah ini.
   Kelas boleh diserahkan kepada guru berbeza; kelas yang belum dipilih kekal menunggu. Markah kekal. */
function SerahKelas({ kelas, guru, k, data, segar, makluman }: { kelas: KelasIsi[]; guru: string } & Pick<PropTabSekolah, "k" | "data" | "segar" | "makluman">) {
  const [pilih, setPilih] = useState<Record<string, string>>({});
  const calon = (window.PPDAuth?.users() || []).filter((u) => u.kodSekolah === k.sekolah.kod && !(u as { keluar?: unknown }).keluar)
    .sort((a, b) => a.nama.localeCompare(b.nama, "ms"));
  const dipilih = kelas.filter((x) => pilih[x.id]);
  const semuaKe = (uid: string) => setPilih(uid ? Object.fromEntries(kelas.map((x) => [x.id, uid])) : {});
  const serah = () => {
    if (!dipilih.length) return;
    const ke = new Map(dipilih.map((x) => [x.id, calon.find((u) => u.id === pilih[x.id])]));
    const ok = simpanStor(data, (semua) => {
      for (const x of semua) {
        const g = ke.get(x.id);
        if (g) { x.guruId = g.id; x.guru = g.nama; delete x.guruAsal; delete x.berpindah; }
      }
    });
    setPilih({});
    segar();
    if (ok) {
      const nama = [...new Set([...ke.values()].map((g) => g?.nama).filter(Boolean))];
      makluman(`${dipilih.length} kelas ${guru} diserahkan kepada ${nama.join(", ")}`);
    }
  };
  const pilihan = calon.map((u) => <option key={u.id} value={u.id}>{u.nama}</option>);
  return (
    <Callout variant="warning" tajuk="Guru telah berpindah" ikon={<UserRoundX className="size-4" aria-hidden />} className="mt-3">
      <p>Pilih guru penerima bagi setiap kelas. Kelas boleh diserahkan kepada guru yang berbeza, dan markah yang sedia ada kekal.</p>
      {kelas.length > 1 && (
        <div className="mt-2 max-w-sm">
          <Label htmlFor={`serah-semua-${kelas[0].id}`}>Pintasan: semua kelas kepada</Label>
          <Select id={`serah-semua-${kelas[0].id}`} value="" onChange={(e) => semuaKe(e.target.value)}>
            <option value="">Pilih guru…</option>
            {pilihan}
          </Select>
        </div>
      )}
      <ul className="mt-3 divide-y divide-amber-200 rounded-md border border-amber-200 bg-white/60">
        {kelas.map((x) => (
          <li key={x.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5 px-3 py-2">
            <label htmlFor={`serah-${x.id}`} className="min-w-0 text-sm font-medium text-gray-900">
              {x.label} <span className="font-normal text-gray-500">· {x.subjek}</span>
            </label>
            <Select id={`serah-${x.id}`} className="w-full sm:w-72" value={pilih[x.id] || ""} onChange={(e) => setPilih((p) => ({ ...p, [x.id]: e.target.value }))}>
              <option value="">Belum dipilih</option>
              {pilihan}
            </Select>
          </li>
        ))}
      </ul>
      <div className="mt-2 flex flex-wrap items-center justify-end gap-2">
        {dipilih.length > 0 && dipilih.length < kelas.length && <span className="text-xs text-gray-600">{kelas.length - dipilih.length} kelas lagi kekal menunggu</span>}
        <Button onClick={serah} disabled={!dipilih.length}>{dipilih.length ? `Serahkan ${dipilih.length} kelas` : "Serahkan kelas"}</Button>
      </div>
    </Callout>
  );
}

export function TabSemakPengisian({ k, data, pengguna, segar, makluman }: PropTabSekolah) {
  const { pengisian: p, pe } = k;
  const baki = p.baki;
  const hantar = (kl: KelasIsi) => {
    data.peringatan.hantar(kl.id, { id: pengguna.id, nama: pengguna.nama });
    segar();
    makluman(`Peringatan dihantar kepada ${kl.guru} (${kl.subjek} · ${kl.label})`);
  };

  return (
    <div className="space-y-5">
      <TajukBahagian tajuk="Semak pengisian data" sub={`${k.sekolah.nama} · kemajuan pengisian markah oleh guru mata pelajaran`} />

      <Callout variant={baki <= 3 ? "error" : baki <= 7 ? "warning" : "default"} tajuk={pe.label} ikon={<CalendarClock className="size-4" aria-hidden />}>
        Tarikh akhir pengisian <b>{tarikhPanjang(pe.tarikhAkhir)}</b> ({baki > 0 ? `${baki} hari lagi` : baki === 0 ? "hari ini" : `lewat ${-baki} hari`}).
      </Callout>

      <dl className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        {UJIAN.map((u) => {
          const n = p.lengkap[u.key];
          const semua = n === p.bilKelas;
          return <Metrik key={u.key} label={`Pengisian ${u.label}${u.key === pe.key ? " (semasa)" : ""}`} nilai={`${n}/${p.bilKelas}`} tona={semua ? "baik" : "sederhana"} nota={semua ? "Semua kelas lengkap" : `${p.bilKelas - n} kelas belum lengkap`} />;
        })}
      </dl>

      <ul className="space-y-3">
        {p.guru.map((g) => (
          <li key={g.guru}>
            <Card className="p-4 sm:p-5">
              <div className="flex items-center gap-3">
                <span className="grid size-10 shrink-0 place-items-center rounded-full bg-primer/10 text-sm font-semibold text-primer" aria-hidden>{inisial(g.guru)}</span>
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-semibold text-gray-900">{g.guru}</div>
                  <div className="text-xs text-gray-500">{g.subjek.join(", ")} · {g.kelas.length} kelas · {g.jumlah} murid</div>
                </div>
                {g.kelas.some((x) => x.berpindah) ? <Badge variant="warning">Telah berpindah</Badge>
                  : g.pct === 100 && <Badge variant="success"><CheckCircle2 className="size-3.5" aria-hidden /> Lengkap</Badge>}
              </div>
              {g.kelas.some((x) => x.berpindah) && <SerahKelas kelas={g.kelas.filter((x) => x.berpindah)} guru={g.guru} k={k} data={data} segar={segar} makluman={makluman} />}
              <ProgressBar nilai={g.pct} tona={g.pct === 100 ? "emerald" : g.pct < 50 ? "red" : "amber"} label={`${g.pct}%`} className="mt-3" />
              <ul className="mt-3 divide-y divide-gray-100 rounded-md border border-gray-200">
                {g.kelas.map((kl) => (
                  <li key={kl.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-3 py-2 text-sm">
                    <span className="min-w-0">
                      <span className="font-medium text-gray-900">{kl.label}</span>
                      {g.subjek.length > 1 && <span className="ml-1.5 text-xs text-gray-500">{kl.subjek}</span>}
                      <span className="mx-1.5 text-gray-300" aria-hidden>·</span>
                      {kl.belum ? <span className="font-medium text-amber-700">{kl.belum} daripada {kl.jumlah} belum diisi</span> : <span className="font-medium text-emerald-700">Lengkap</span>}
                    </span>
                    {kl.belum > 0 && !kl.berpindah && (
                      <span className="flex flex-wrap items-center gap-2">
                        {kl.peringatan && <span className="text-xs text-gray-500">Peringatan dihantar {tarikhPendek(kl.peringatan.t)}</span>}
                        <Button variant={kl.peringatan ? "ghost" : "secondary"} className="px-2.5 py-1.5" onClick={() => hantar(kl)} aria-label={`${kl.peringatan ? "Hantar semula" : "Hantar"} peringatan kepada ${kl.guru} bagi ${kl.subjek} ${kl.label}`}>
                          <BellRing className="size-4" aria-hidden /> {kl.peringatan ? "Hantar semula" : "Hantar peringatan"}
                        </Button>
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            </Card>
          </li>
        ))}
      </ul>
      <p className="text-xs text-gray-500">Peringatan muncul dalam &quot;Tugasan Saya&quot; guru berkenaan di papan pemuka portal. Murid tidak hadir (TH) dikira telah diisi.</p>
    </div>
  );
}
