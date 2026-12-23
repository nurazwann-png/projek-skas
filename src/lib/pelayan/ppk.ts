// Analisis PPK hanya untuk pegawai PPD: Superadmin, Admin Analisis PPK, atau pengguna di pejabat PPD (bukan sekolah).
// Sepadan dengan aksesApp(u, 'ppk') dalam public/assets/ppd-auth.js.
import { bacaKoleksi, type PenggunaStor } from "./stor";

export async function pegawaiPpd(aktor: PenggunaStor): Promise<boolean> {
  if (aktor.belumSah) return false;
  if (aktor.apps?.length && !aktor.apps.includes("ppk")) return false;
  if (aktor.roles.some((r) => r === "superadmin" || r === "admin_ppk")) return true;
  const org = (await bacaKoleksi<{ kod: string; jenis?: string }[]>("ppd_organisasi")) || [];
  return org.find((o) => o.kod === aktor.kodSekolah)?.jenis === "Pejabat";
}
