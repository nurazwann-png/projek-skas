// Kitaran TNA, trend daerah dan impak latihan (tempatan). Snapshot individu kekal dalam peti bersulit pelayar;
// hanya agregat daerah (bilangan guru kritikal ikut domain) dikongsi ke pelayan.
import type { Guru, Hasil } from "./enjin";
import type { Kehadiran, Kitaran, Snapshot } from "./stor";

export function janaSnapshot(h: Hasil, label: string, versi: number | null): Snapshot {
  const nama = new Map(h.domain.map((d) => [d.id, d.nama]));
  return {
    id: `k${Date.now().toString(36)}`, label, t: Date.now(), versi,
    guru: h.guru.map((g) => ({
      id: g.id, pdpc: g.pdpc, sgm: g.sgm, keutamaan: g.keutamaan,
      domain: Object.fromEntries(Object.entries(g.domain).map(([id, s]) => [nama.get(id) || id, s.skor])),
      kritikal: g.kritikal.map((id) => nama.get(id) || id),
    })),
  };
}
export function janaKitaran(h: Hasil, s: Snapshot): Kitaran {
  return {
    id: s.id, label: s.label, t: s.t, versi: s.versi, bilGuru: h.guru.length,
    bilKritikal: h.guru.filter((g) => g.kritikal.length).length, sekolahTinggi: h.sekolah.filter((x) => x.tinggi).length,
    domain: Object.fromEntries(h.domain.map((d) => [d.nama, h.guru.filter((g) => g.domain[d.id]?.kritikal).length])),
    // Median skor guru kritikal: untuk cadangan 3P/peringkat dalam paparan pegawai (tanpa data individu)
    median: Object.fromEntries(h.domain.map((d) => {
      const s = h.guru.map((g) => g.domain[d.id]).filter((x) => x?.kritikal && typeof x.skor === "number").map((x) => x!.skor as number).sort((a, b) => a - b);
      return [d.nama, s.length ? (s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2) : null];
    })),
  };
}

export interface BarisImpak {
  domain: string;
  hadir: { n: number; perubahan: number | null; pulih: number; pdpc: number | null };
  tidakHadir: { n: number; perubahan: number | null; pulih: number; pdpc: number | null };
}
const purata = (a: number[]) => (a.length ? Math.round((a.reduce((x, y) => x + y, 0) / a.length) * 10) / 10 : null);

// Guru yang KRITIKAL pada kitaran asas bagi domain itu: bandingkan yang menghadiri kursus dengan yang tidak.
// perubahan = skor keperluan semasa − asas (negatif = keperluan berkurang); pulih = tidak lagi kritikal.
export function kiraImpak(asas: Snapshot, kini: Hasil, hadir: Kehadiran): BarisImpak[] {
  const semasa = new Map<string, Guru>(kini.guru.map((g) => [g.id, g]));
  const namaKeId = new Map(kini.domain.map((d) => [d.nama, d.id]));
  const domain = [...new Set(asas.guru.flatMap((g) => g.kritikal))];
  return domain.map((nama) => {
    const did = namaKeId.get(nama);
    const kumpulan = (ya: boolean) => {
      const ahli = asas.guru.filter((g) => g.kritikal.includes(nama) && !!hadir[nama]?.[g.id] === ya && semasa.has(g.id));
      const ubah: number[] = [], ubahPdpc: number[] = [];
      let pulih = 0;
      for (const g of ahli) {
        const k = semasa.get(g.id)!;
        const s0 = g.domain[nama], s1 = did ? k.domain[did]?.skor : null;
        if (s0 != null && s1 != null) ubah.push(s1 - s0);
        if (g.pdpc != null && k.pdpc != null) ubahPdpc.push(k.pdpc - g.pdpc);
        if (did && !k.domain[did]?.kritikal) pulih++;
      }
      return { n: ahli.length, perubahan: purata(ubah), pulih, pdpc: purata(ubahPdpc) };
    };
    return { domain: nama, hadir: kumpulan(true), tidakHadir: kumpulan(false) };
  }).filter((b) => b.hadir.n + b.tidakHadir.n > 0);
}
