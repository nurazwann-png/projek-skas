// Pelaksana alat Ejen PPK di PELAYAR. Setiap alat bekerja pada data yang sudah dihadkan ikut skop dan sektor
// pegawai, dan memulangkan agregat sahaja (bilangan, peratus, nama sekolah/panitia; kumpulan < 5 guru digabung).
import { analisis, hadkanSektor, type Hasil } from "./enjin";
import { MIN_KUMPULAN, type NamaAlat } from "./ejen-alat";
import { SET_DATA, type DataSet, type Peraturan } from "./jenis";
import { semakKualiti } from "./kualiti";

export interface KonteksEjen {
  hasil: Hasil; // sudah dihadkan ikut sektor
  peraturan: Peraturan; // domain sektor sahaja
  peraturanPenuh: Peraturan; // untuk simulasi (dikira semula, kemudian dihadkan)
  data: DataSet; // sudah dihadkan ikut skop
  namaSekolah: Map<string, string>;
  idDomain: Set<string>;
  isyaratDibenar: { pembelajaran: boolean; pembangunan: boolean };
  versi: number | null;
  sektor: string[];
}

const pct = (n: number, d: number) => (d ? Math.round((n / d) * 100) : 0);
const bilKritikal = (h: Hasil, id: string) => h.guru.filter((g) => g.domain[id]?.kritikal).length;

function ringkas(h: Hasil, p: Peraturan) {
  const guruKritikal = h.guru.filter((g) => g.kritikal.length).length;
  return {
    guru: h.guru.length,
    sekolah: h.sekolah.filter((s) => s.bilGuru > 0).length,
    guruKritikal,
    peratusGuruKritikal: pct(guruKritikal, h.guru.length),
    sekolahBerkeperluanTinggi: h.sekolah.filter((s) => s.tinggi).length,
    ambangSekolah: p.ambangSekolah,
    domain: p.domain.map((d) => ({ nama: d.nama, ambang: d.ambang, pemberat: d.pemberat, guruKritikal: bilKritikal(h, d.id), peratus: pct(bilKritikal(h, d.id), h.guru.length), kursus: d.kursus })),
    tempatKursusDiperlukan: p.domain.reduce((a, d) => a + bilKritikal(h, d.id), 0),
  };
}

export function jalankanAlat(nama: NamaAlat | string, input: Record<string, unknown>, k: KonteksEjen): unknown {
  const { hasil: h, peraturan: p } = k;
  switch (nama) {
    case "ringkasan_sektor": {
      const isy = (j: string) => h.isyarat.filter((x) => x.jenis === j).length;
      return {
        sektor: k.sektor,
        versiPeraturan: k.versi ? `v${k.versi}` : null,
        sumberPeraturan: p.sumber,
        ...ringkas(h, p),
        diagnosis: {
          ...(k.isyaratDibenar.pembelajaran ? { jurangPersepsiSSKD: isy("persepsi"), inflasiPBD: isy("inflasi") } : {}),
          ...(k.isyaratDibenar.pembangunan ? { sekolahSahsiahDanPdpcRendah: isy("sahsiah"), korelasiSahsiahPdpc: h.korelasiSahsiahPdpc } : {}),
        },
      };
    }
    case "cari_sekolah": {
      const dm = typeof input.domain === "string" ? p.domain.find((d) => d.nama.toLowerCase() === input.domain!.toString().toLowerCase()) : undefined;
      if (input.domain && !dm) return { ralat: `Domain "${input.domain}" tiada dalam sektor anda.`, domainSah: p.domain.map((d) => d.nama) };
      const had = Math.min(30, Math.max(1, Number(input.had) || 10));
      const kritikal = (g: Hasil["guru"][number]) => (dm ? !!g.domain[dm.id]?.kritikal : g.kritikal.length > 0);
      // Kumpulkan ikut sekolah atau panitia, kemudian gabungkan kumpulan kecil
      const kunci = (g: Hasil["guru"][number]) => (input.pecahan === "panitia" ? g.panitia || "(tiada panitia)" : g.sekolah);
      const kump = new Map<string, { n: number; kritikal: number }>();
      for (const g of h.guru) { const x = kump.get(kunci(g)) || { n: 0, kritikal: 0 }; x.n++; if (kritikal(g)) x.kritikal++; kump.set(kunci(g), x); }
      const besar = [...kump].filter(([, x]) => x.n >= MIN_KUMPULAN);
      const kecil = [...kump].filter(([, x]) => x.n < MIN_KUMPULAN);
      const baris = besar.map(([nama, x]) => ({ nama, guru: x.n, guruKritikal: x.kritikal, peratus: pct(x.kritikal, x.n) }));
      if (kecil.length) {
        const n = kecil.reduce((a, [, x]) => a + x.n, 0), kr = kecil.reduce((a, [, x]) => a + x.kritikal, 0);
        baris.push({ nama: `${kecil.length} kumpulan kecil (digabung)`, guru: n, guruKritikal: kr, peratus: pct(kr, n) });
      }
      return { pecahan: input.pecahan === "panitia" ? "panitia" : "sekolah", domain: dm?.nama ?? "semua domain sektor", ambang: dm?.ambang, senarai: baris.sort((a, b) => b.peratus - a.peratus || b.guruKritikal - a.guruKritikal).slice(0, had) };
    }
    case "simulasi_ambang": {
      const perubahan = Array.isArray(input.perubahan) ? (input.perubahan as { domain?: unknown; ambang?: unknown }[]) : [];
      const sah: string[] = [], ditolak: string[] = [];
      const sim: Peraturan = structuredClone(k.peraturanPenuh);
      for (const c of perubahan) {
        const d = sim.domain.find((x) => x.nama.toLowerCase() === String(c.domain).toLowerCase() && k.idDomain.has(x.id));
        const v = Number(c.ambang);
        if (!d || !(v >= 0 && v <= 100)) { ditolak.push(String(c.domain)); continue; }
        d.ambang = v; sah.push(`${d.nama} → ${v}`);
      }
      if (typeof input.ambangSekolah === "number") sim.ambangSekolah = Math.max(0, Math.min(100, input.ambangSekolah));
      const baru = hadkanSektor(analisis(k.data, sim, k.namaSekolah), k.idDomain, k.isyaratDibenar.pembelajaran, k.isyaratDibenar.pembangunan);
      const pSim = { ...sim, domain: sim.domain.filter((d) => k.idDomain.has(d.id)) };
      return { perubahanDiguna: sah, ditolak: ditolak.length ? { domain: ditolak, sebab: "tiada dalam sektor anda atau ambang tidak sah" } : undefined, semasa: ringkas(h, p), simulasi: ringkas(baru, pSim), nota: "Simulasi sahaja; peraturan sebenar tidak berubah. Pengesahan dibuat oleh Admin Analisis PPK di Tab 1." };
    }
    case "semak_kualiti":
      return {
        isu: semakKualiti(k.data).map((x) => ({ set: SET_DATA.find((s) => s.id === x.set)?.tajuk, tahap: x.tahap, perkara: x.teks })),
        pemautan: h.padanan.map((x) => ({ set: SET_DATA.find((s) => s.id === x.set)?.tajuk, baris: x.baris, dipadankan: x.padan })),
      };
    default:
      return { ralat: "Alat tidak dikenali." };
  }
}
