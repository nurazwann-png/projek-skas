import type { Metadata } from "next";
import { PpkApp } from "@/components/ppk/ppk-app";

export const metadata: Metadata = {
  title: "Analisis PPK · Portal PPD Dalat",
  description: "Analisis Keperluan Latihan Guru (TNA) untuk pegawai PPD Dalat",
};

export default function HalamanPpk() {
  return <PpkApp />;
}
