"use client";

import { useEffect, useState } from "react";
import { CSS_SURAT, kepalaSuratHtml, type MaklumatSurat } from "@/lib/portal/kepala-surat";

// Kepala surat rasmi: tersembunyi di skrin, dipaparkan semasa mencetak.
// Rujukan dan tarikh dikira semula sejurus sebelum mencetak.
export function KepalaSurat(m: MaklumatSurat) {
  const [, setDetik] = useState(0);
  useEffect(() => {
    const segar = () => setDetik(Date.now());
    window.addEventListener("beforeprint", segar);
    return () => window.removeEventListener("beforeprint", segar);
  }, []);
  return (
    <>
      <style>{`@media print { ${CSS_SURAT} }`}</style>
      <div className="hidden print:block" dangerouslySetInnerHTML={{ __html: kepalaSuratHtml(m) }} />
    </>
  );
}
