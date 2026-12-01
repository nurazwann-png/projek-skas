// Analisis PPK hanya untuk pegawai PPD: Superadmin, Admin PPD, atau pengguna di pejabat PPD (bukan sekolah).
import { bacaKoleksi, type PenggunaStor } from "./stor";

export async function pegawaiPpd(aktor: PenggunaStor): Promise<boolean> {
  if (aktor.apps?.length && !aktor.apps.includes("ppk")) return false;
  if (aktor.roles.some((r) => r === "superadmin" || r.startsWith("admin_"))) return true;
  const org = (await bacaKoleksi<{ kod: string; jenis?: string }[]>("ppd_organisasi")) || [];
  return org.find((o) => o.kod === aktor.kodSekolah)?.jenis === "Pejabat";
}
