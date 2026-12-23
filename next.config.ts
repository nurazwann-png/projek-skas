import type { NextConfig } from "next";

// CSP penuh dijalankan dalam mod Report-Only dahulu (halaman lama masih banyak skrip sebaris dan onclick=);
// pelanggaran dilaporkan ke /api/csp-laporan (log Cloud Run). Arahan yang selamat dikuatkuasakan sekarang.
const CSP_LAPOR = [
  "default-src 'self'",
  // 'unsafe-eval' hanya dalam pembangunan (React dev menggunakan eval)
  `script-src 'self' 'unsafe-inline'${process.env.NODE_ENV === "development" ? " 'unsafe-eval'" : ""} https://cdnjs.cloudflare.com https://unpkg.com https://maps.googleapis.com https://accounts.google.com`,
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com https://cdnjs.cloudflare.com https://accounts.google.com",
  "font-src 'self' data: https://fonts.gstatic.com",
  "img-src 'self' data: blob: https:",
  "connect-src 'self' https://*.googleapis.com https://maps.gstatic.com https://router.project-osrm.org https://accounts.google.com https://cdnjs.cloudflare.com https://unpkg.com https://fonts.googleapis.com https://fonts.gstatic.com",
  "frame-src 'self' blob: data: https://accounts.google.com",
  "worker-src 'self' blob:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'self'",
  "report-uri /api/csp-laporan",
].join("; ");
const PENGEPALA_KESELAMATAN = [
  { key: "Content-Security-Policy", value: "frame-ancestors 'self'; object-src 'none'; base-uri 'self'" },
  { key: "Content-Security-Policy-Report-Only", value: CSP_LAPOR },
  { key: "X-Frame-Options", value: "SAMEORIGIN" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(self), geolocation=(self), microphone=(), payment=(), usb=(), interest-cohort=()" },
  { key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" },
];

const nextConfig: NextConfig = {
  // Imej kontena kecil untuk Cloud Run (.next/standalone)
  output: "standalone",
  cacheComponents: true,
  partialPrefetching: true,
  // Pemacu pangkalan data dimuat terus oleh Node (tidak dibundel)
  serverExternalPackages: ["pg", "@electric-sql/pglite"],
  // MyKeberhasilan PBPPP: aplikasi Vite statik dalam public/pbppp (dibina oleh scripts/bina-pbppp.ps1)
  // Pengepala keselamatan bagi semua laluan (halaman React, HTML dalam public/ dan API)
  async headers() {
    return [{ source: "/:path*", headers: PENGEPALA_KESELAMATAN }];
  },
  async rewrites() {
    return [
      { source: "/pbppp", destination: "/pbppp/index.html" },
      { source: "/pbppp/", destination: "/pbppp/index.html" },
    ];
  },
  experimental: {
    // Semak Pencapaian: sijil PDF/gambar sehingga 10MB dihantar sebagai base64 (~13.4MB)
    proxyClientMaxBodySize: "16mb",
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
