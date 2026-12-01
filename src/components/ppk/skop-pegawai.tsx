"use client";

import { Pencil } from "lucide-react";
import { useMemo, useState } from "react";
import { Badge, Button, Card, Input, Modal, Table, TableRoot, Td, Th, TajukBahagian } from "@/components/tremor/ui";
import type { PPDAuthApi, Pengguna } from "@/lib/portal/stor";
import { SEKTOR, type DataSet, type SektorId } from "@/lib/ppk/jenis";
import type { SkopPegawai } from "@/lib/ppk/stor";

// Superadmin menetapkan sektor dan skop SISC+: pegawai hanya melihat sekolah/panitia yang ditugaskan.
// Pegawai tanpa skop (Sektor, Admin) melihat seluruh daerah.
export function SkopPegawaiKad({ auth, skop, ubahSkop, namaSekolah, dataUji }: { auth: PPDAuthApi; skop: Record<string, SkopPegawai>; ubahSkop: (s: Record<string, SkopPegawai>) => void; namaSekolah: Map<string, string>; dataUji: DataSet }) {
  const pegawai = useMemo(() => auth.users().filter((u) => auth.aksesApp(u, "ppk") && !u.roles.includes("superadmin") && !u.roles.includes("admin_ppk")), [auth]);
  const panitia = useMemo(() => [...new Set((dataUji.pdpc?.baris || []).map((r) => r.Panitia).filter(Boolean))].sort(), [dataUji]);
  const [edit, setEdit] = useState<Pengguna | null>(null);
  const [pilih, setPilih] = useState<Required<SkopPegawai>>({ sekolah: [], panitia: [], sektor: [] });
  const [cari, setCari] = useState("");
  const togol = (k: "sekolah" | "panitia", v: string) => setPilih((p) => ({ ...p, [k]: p[k].includes(v) ? p[k].filter((x) => x !== v) : [...p[k], v] }));
  const togolSektor = (v: SektorId) => setPilih((p) => ({ ...p, sektor: p.sektor.includes(v) ? p.sektor.filter((x) => x !== v) : [...p.sektor, v] }));
  const sekolah = [...namaSekolah].filter(([kod, nama]) => !cari || nama.includes(cari.toUpperCase()) || kod.includes(cari.toUpperCase()));

  return (
    <Card>
      <TajukBahagian tajuk="Sektor dan skop pegawai" sub="Setiap pegawai melihat analisis bagi sektornya sahaja (wajib ditetapkan). Sekolah dan panitia (pilihan) mengehadkan lagi paparan, contohnya bagi SISC+. Superadmin dan Admin Analisis PPK melihat analisis menyeluruh." />
      <TableRoot className="mt-3">
        <Table>
          <thead><tr><Th>Pegawai</Th><Th>Sektor</Th><Th>Sekolah</Th><Th>Panitia</Th><Th><span className="sr-only">Ubah</span></Th></tr></thead>
          <tbody>
            {pegawai.map((u) => {
              const s = skop[u.id];
              return (
                <tr key={u.id}>
                  <Td><b>{u.nama}</b><div className="text-xs text-gray-500">{u.emel}</div></Td>
                  <Td className="text-xs">{s?.sektor?.length ? SEKTOR.filter((x) => s.sektor!.includes(x.id)).map((x) => x.label).join(", ") : <Badge variant="warning">Belum ditetapkan</Badge>}</Td>
                  <Td className="text-xs">{s?.sekolah.length ? `${s.sekolah.length} sekolah` : <Badge variant="neutral">Seluruh daerah</Badge>}</Td>
                  <Td className="text-xs">{s?.panitia.length ? s.panitia.join(", ") : <Badge variant="neutral">Semua</Badge>}</Td>
                  <Td><Button variant="ghost" onClick={() => { setEdit(u); setPilih({ sekolah: [...(s?.sekolah || [])], panitia: [...(s?.panitia || [])], sektor: [...(s?.sektor || [])] }); setCari(""); }}><Pencil className="size-4" aria-hidden /> Ubah</Button></Td>
                </tr>
              );
            })}
            {!pegawai.length && <tr><Td colSpan={5} className="text-sm text-gray-500">Tiada pegawai PPD lain.</Td></tr>}
          </tbody>
        </Table>
      </TableRoot>

      <Modal buka={!!edit} tutup={() => setEdit(null)} tajuk={edit ? `Sektor dan skop ${edit.nama}` : ""} sub="Sektor wajib. Kosongkan sekolah dan panitia untuk seluruh daerah.">
        <div className="space-y-4">
          <div>
            <h4 className="text-sm font-semibold">Sektor ({pilih.sektor.length})</h4>
            <div className="mt-2 flex flex-wrap gap-2">
              {SEKTOR.map((x) => (
                <label key={x.id} className="flex items-center gap-2 rounded-md px-2 py-1 text-sm ring-1 ring-gray-200 ring-inset"><input type="checkbox" className="size-4" checked={pilih.sektor.includes(x.id)} onChange={() => togolSektor(x.id)} />{x.label}</label>
              ))}
            </div>
            {!pilih.sektor.length && <p className="mt-1 text-xs text-amber-700">Tanpa sektor, pegawai ini tidak dapat melihat sebarang analisis.</p>}
          </div>
          <div>
            <div className="flex items-center justify-between gap-2"><h4 className="text-sm font-semibold">Sekolah ({pilih.sekolah.length})</h4><Input className="max-w-52" placeholder="Cari sekolah" value={cari} onChange={(e) => setCari(e.target.value)} aria-label="Cari sekolah" /></div>
            <div className="mt-2 grid max-h-56 gap-1 overflow-y-auto sm:grid-cols-2">
              {sekolah.map(([kod, nama]) => (
                <label key={kod} className="flex items-center gap-2 rounded px-1 py-0.5 text-sm hover:bg-gray-50"><input type="checkbox" className="size-4" checked={pilih.sekolah.includes(kod)} onChange={() => togol("sekolah", kod)} /><span className="truncate">{nama}</span></label>
              ))}
            </div>
          </div>
          <div>
            <h4 className="text-sm font-semibold">Panitia ({pilih.panitia.length})</h4>
            <div className="mt-2 flex flex-wrap gap-2">
              {panitia.map((p) => (
                <label key={p} className="flex items-center gap-2 rounded-md px-2 py-1 text-sm ring-1 ring-gray-200 ring-inset"><input type="checkbox" className="size-4" checked={pilih.panitia.includes(p)} onChange={() => togol("panitia", p)} />{p}</label>
              ))}
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setEdit(null)}>Batal</Button>
            <Button onClick={() => { if (edit) ubahSkop({ ...skop, [edit.id]: pilih }); setEdit(null); }}>Simpan skop</Button>
          </div>
        </div>
      </Modal>
    </Card>
  );
}
