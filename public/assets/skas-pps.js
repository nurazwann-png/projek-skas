/* SK@S: Agihan Aspek Kepada Pasukan Pelaksana Standard (PPS), Komponen Pengurusan Kami.
   Pentadbir Sekolah memuat naik senarai staf dengan jawatan/tugas; sistem mencadangkan PPS bagi setiap
   aspek Standard 1 hingga 3.3 mengikut Panduan Pelaksanaan SKPM Kualiti@Sekolah 2026 (Jadual 1, Lampiran D).
   Data disimpan melalui /api/skas/pps (bukan data kongsi). Dipanggil oleh skas-preview.html: viewPPS(), bindPPS(). */
(function () {
  const E = (s) => PPDAuth.esc(String(s == null ? '' : s));
  const P = { dimuat: false, memuat: false, data: null, aspek: [], ubah: false, sibuk: false, ralat: '', info: null, mod: 'aspek', tambah: null, cari: '', buka: new Set(), std: '1' };
  const segar = () => setState({});

  const STANDARD = {
    '1':   { tajuk: 'Standard 1: Kepemimpinan', panduan: 'Semua Guru Penolong Kanan (GPK), diketuai GPK Pentadbiran. Libatkan GPK Pendidikan Khas dan GPK Tingkatan 6 jika ada; dapatkan maklumat dan evidens prasekolah daripada guru prasekolah.' },
    '2':   { tajuk: 'Standard 2: Pengurusan Organisasi', panduan: 'Berdasarkan tugas yang diketuai GPK: 2.1 pengurus sumber manusia dan LADAP; 2.2 Pegawai Aset; 2.3 pegawai dan AJK kewangan (Pembantu Tadbir Kewangan wajib bagi 2.3.1); 2.4 Guru Perpustakaan dan Media; 2.5 JK persekitaran dan suasana; 2.6 penyelaras dan AJK perpaduan; 2.7 penyelaras hubungan ibu bapa dan komuniti.' },
    '3.1': { tajuk: 'Standard 3.1: Pengurusan Kurikulum', panduan: '3.1.1, 3.1.3 dan 3.1.4 diketuai GPK Pentadbiran (3.1.3 bersama SU Kurikulum; 3.1.4 bersama SU Peperiksaan). 3.1.2: semua Ketua Panitia dan guru berkaitan.' },
    '3.2': { tajuk: 'Standard 3.2: Pengurusan Kokurikulum', panduan: 'Diketuai GPK Kokurikulum, bersama SU Kokurikulum (3.2.1, 3.2.5, 3.2.7), SU Sukan (3.2.6) dan penyelaras unit (3.2.5). 3.2.2, 3.2.3 dan 3.2.4: Guru Penasihat unit masing-masing sahaja.' },
    '3.3': { tajuk: 'Standard 3.3: Pengurusan Hal Ehwal Murid', panduan: '3.3.1 hingga 3.3.5: GPK HEM dan SU HEM, bersama guru yang diberi tugas berkaitan. 3.3.6 dan 3.3.7: Guru Bimbingan dan Kaunseling.' },
  };

  /* ── Gaya (sekali sahaja) ── */
  if (!document.getElementById('pps-gaya')) {
    const st = document.createElement('style'); st.id = 'pps-gaya';
    st.textContent = `
.pps{display:flex;flex-direction:column;gap:16px;max-width:1100px}
.pps-hero{position:relative;overflow:hidden;border-radius:16px;padding:22px 24px;color:#fff;background:linear-gradient(130deg,#0b2a4a 0%,#13406e 55%,#1d5fa0 100%);box-shadow:var(--shadow)}
.pps-hero::after{content:"";position:absolute;right:-60px;top:-60px;width:220px;height:220px;border-radius:50%;background:radial-gradient(circle,rgba(255,255,255,.14),transparent 70%)}
.pps-hero h2{margin:0;font-size:20px;font-weight:800;letter-spacing:-.01em}
.pps-hero p{margin:6px 0 0;font-size:13px;line-height:1.55;color:rgba(255,255,255,.82);max-width:64ch}
.pps-hero .pps-rujuk{display:inline-flex;align-items:center;gap:6px;margin-top:12px;font-size:11px;font-weight:600;letter-spacing:.02em;padding:4px 10px;border-radius:999px;background:rgba(255,255,255,.12);color:#fff}
.pps-tindak{display:flex;flex-wrap:wrap;gap:8px;margin-top:16px;position:relative;z-index:1}
.pps-tindak .btn{background:#fff;color:#0b2a4a}
.pps-tindak .btn.pps-lut{background:rgba(255,255,255,.12);color:#fff;border:1px solid rgba(255,255,255,.3)}
.pps-kad{background:var(--surface);border:1px solid var(--border);border-radius:14px;box-shadow:var(--shadow-sm)}
.pps-drop{display:flex;flex-direction:column;align-items:center;text-align:center;gap:10px;padding:34px 20px;border:2px dashed var(--border-2);border-radius:14px;background:var(--surface2);cursor:pointer;transition:border-color .15s,background .15s}
.pps-drop:hover,.pps-drop.atas{border-color:var(--navy-hi);background:color-mix(in srgb,var(--navy-hi) 6%,var(--surface))}
.pps-drop svg{width:34px;height:34px;color:var(--navy-hi)}
.pps-drop b{font-size:15px;color:var(--t1)} .pps-drop span{font-size:12.5px;color:var(--t3)}
.pps-langkah{display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:12px;padding:16px}
.pps-langkah div{display:flex;gap:10px;font-size:12.5px;color:var(--t2);line-height:1.5}
.pps-langkah i{flex:none;width:24px;height:24px;border-radius:50%;display:grid;place-items:center;font-style:normal;font-size:12px;font-weight:800;color:#fff;background:var(--navy-2)}
.pps-stat{display:grid;grid-template-columns:repeat(auto-fit,minmax(135px,1fr));gap:12px}
.pps-stat>div{padding:14px 16px}
.pps-stat small{display:block;font-size:11px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:var(--t3)}
.pps-stat b{display:block;margin-top:4px;font-size:24px;font-weight:800;color:var(--t1);font-variant-numeric:tabular-nums}
.pps-stat em{font-style:normal;font-size:12px;color:var(--t3)}
.pps-bar{height:6px;border-radius:99px;background:var(--surface2);overflow:hidden;margin-top:8px}.pps-bar i{display:block;height:100%;background:linear-gradient(90deg,#10b981,#059669)}
.pps-nota{display:flex;gap:10px;align-items:flex-start;padding:12px 14px;border-radius:12px;font-size:12.5px;line-height:1.55}
.pps-nota svg{flex:none;width:18px;height:18px;margin-top:1px}
.pps-nota.biru{background:color-mix(in srgb,var(--navy-hi) 8%,var(--surface));color:var(--t2);border:1px solid color-mix(in srgb,var(--navy-hi) 20%,transparent)}
.pps-nota.kuning{background:var(--warn-l);color:var(--t1);border:1px solid color-mix(in srgb,var(--warn) 30%,transparent)}
.pps-nota.merah{background:var(--danger-l);color:var(--danger);border:1px solid color-mix(in srgb,var(--danger) 30%,transparent)}
.pps-simpan{position:sticky;top:8px;z-index:5;display:flex;flex-wrap:wrap;align-items:center;gap:10px;justify-content:space-between;padding:12px 14px;border-radius:12px;background:#fffbeb;border:1px solid #fcd34d;box-shadow:var(--shadow)}
.pps-simpan span{font-size:13px;font-weight:600;color:#92400e}
.pps-tab{display:inline-flex;gap:4px;padding:4px;border-radius:12px;background:var(--surface2);border:1px solid var(--border)}
.pps-tab button{border:0;background:none;font:inherit;font-size:13px;font-weight:600;color:var(--t2);padding:7px 14px;border-radius:9px;cursor:pointer}
.pps-tab button[aria-selected=true],.pps-tab button[aria-checked=true]{background:var(--surface);color:var(--navy-2);box-shadow:var(--shadow-sm)}
.pps-std{overflow:hidden}
.pps-std-hd{display:flex;flex-wrap:wrap;gap:6px 12px;align-items:baseline;justify-content:space-between;padding:14px 16px;border-bottom:1px solid var(--border);background:var(--surface2)}
.pps-std-hd h3{margin:0;font-size:14.5px;font-weight:800;color:var(--navy)}
.pps-std-hd p{margin:0;font-size:12px;color:var(--t3);flex-basis:100%}
.pps-std-hd .pps-kira{font-size:12px;font-weight:700;color:var(--t2)}
.pps-kump{padding:8px 16px 2px;font-size:11px;font-weight:800;letter-spacing:.07em;text-transform:uppercase;color:var(--t3)}
.pps-asp{display:grid;grid-template-columns:72px minmax(0,1fr);gap:4px 12px;padding:10px 16px;border-top:1px solid color-mix(in srgb,var(--border) 60%,transparent)}
.pps-asp:first-of-type{border-top:0}
.pps-asp>code{font:700 12px/1.6 ui-monospace,Consolas,monospace;color:var(--navy-2)}
.pps-asp-n{font-size:13px;color:var(--t1);line-height:1.45}
.pps-chips{grid-column:2;display:flex;flex-wrap:wrap;gap:6px;margin-top:6px;align-items:center}
.pps-chip{display:inline-flex;align-items:center;gap:6px;max-width:100%;padding:4px 6px 4px 10px;border-radius:999px;font-size:12px;font-weight:600;background:var(--chip);color:var(--chip-fg);border:1px solid color-mix(in srgb,var(--chip-fg) 18%,transparent)}
.pps-chip span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.pps-chip.ai{background:var(--violet-l);color:var(--violet);border-color:color-mix(in srgb,var(--violet) 25%,transparent)}
.pps-chip.manual{background:var(--gold-l);color:var(--gold);border-color:color-mix(in srgb,var(--gold) 25%,transparent)}
.pps-chip sup{font-size:9px;font-weight:800;letter-spacing:.04em;padding:1px 5px;border-radius:99px;background:currentColor;color:#fff;vertical-align:0}
.pps-chip sup b{color:var(--surface)}
.pps-chip button{border:0;background:none;color:inherit;opacity:.55;cursor:pointer;width:18px;height:18px;border-radius:50%;display:grid;place-items:center;font-size:14px;line-height:1}
.pps-chip button:hover{opacity:1;background:color-mix(in srgb,currentColor 12%,transparent)}
.pps-kosong{font-size:12px;font-weight:600;color:var(--danger);display:inline-flex;align-items:center;gap:5px}
.pps-tambah{border:1px dashed var(--border-2);background:none;color:var(--t2);font:inherit;font-size:12px;font-weight:600;padding:4px 10px;border-radius:999px;cursor:pointer}
.pps-tambah:hover{border-color:var(--navy-hi);color:var(--navy-hi)}
.pps-pilih{display:flex;gap:6px;flex-wrap:wrap;align-items:center}
.pps-pilih select{font:inherit;font-size:12.5px;padding:5px 8px;border-radius:8px;border:1px solid var(--border-2);background:var(--surface);color:var(--t1);max-width:280px}
.pps-jad{width:100%;border-collapse:collapse;font-size:12.5px}
.pps-jad th{text-align:left;font-size:11px;letter-spacing:.06em;text-transform:uppercase;color:var(--t3);padding:10px 12px;border-bottom:1px solid var(--border);background:var(--surface2)}
.pps-jad td{padding:10px 12px;border-bottom:1px solid color-mix(in srgb,var(--border) 60%,transparent);vertical-align:top;color:var(--t1)}
.pps-jad td.n{font-weight:700;min-width:180px}.pps-jad td.j{color:var(--t2);min-width:200px}
.pps-kod{display:inline-block;margin:0 4px 4px 0;font:600 11px ui-monospace,Consolas,monospace;padding:2px 6px;border-radius:6px;background:var(--chip);color:var(--chip-fg)}
.pps-skrol{overflow-x:auto}
.pps-cari{font:inherit;font-size:13px;padding:8px 12px;border-radius:10px;border:1px solid var(--border-2);background:var(--surface);min-width:min(260px,100%)}
.pps-pencerap{display:grid;grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:8px;padding:16px}
.pps-pencerap label{display:flex;gap:10px;align-items:flex-start;padding:10px 12px;border-radius:10px;border:1px solid var(--border);cursor:pointer;font-size:12.5px}
.pps-pencerap label:has(input:checked){border-color:color-mix(in srgb,var(--ok) 45%,transparent);background:var(--ok-l)}
.pps-pencerap small{display:block;color:var(--t3);font-size:11.5px;margin-top:2px}
.pps-kp{padding:4px 16px 16px}
.pps-kp-asp{display:grid;grid-template-columns:repeat(auto-fit,minmax(230px,1fr));gap:6px 14px;margin:6px 0 12px;font-size:12px;color:var(--t2);line-height:1.45}
.pps-kp-asp div{display:flex;gap:8px}.pps-kp-asp code{font:700 11.5px/1.5 ui-monospace,Consolas,monospace;color:var(--navy-2);flex:none}
.pps-kp-asp .x{color:var(--danger)}
.pps-kpj{width:100%;border-collapse:collapse;font-size:13px;border:1px solid var(--border)}
.pps-kpj th{background:#3a87c8;color:#fff;font-size:12.5px;font-weight:700;padding:10px 12px;border:1px solid color-mix(in srgb,#fff 25%,#3a87c8);text-align:left}
.pps-kpj th.c,.pps-kpj td.c{text-align:center}
.pps-kpj td{padding:10px 12px;border:1px solid var(--border);vertical-align:top;color:var(--t1);line-height:1.5}
.pps-kpj tbody tr:nth-child(odd) td{background:var(--surface2)}
.pps-kpj td.mp{font-weight:600;min-width:110px}.pps-kpj td.nm{min-width:140px}.pps-kpj td.jw{color:var(--t2);min-width:130px}
.pps-kpj td.jw i{font-style:normal;color:var(--t3)}
.pps-kpj .lbl{margin-left:6px;font-size:9.5px;font-weight:800;letter-spacing:.04em;padding:1px 6px;border-radius:99px;vertical-align:1px}
.pps-kpj .lbl.ai{background:var(--violet-l);color:var(--violet)}.pps-kpj .lbl.manual{background:var(--gold-l);color:var(--gold)}
.pps-kpj .sbhg{display:block;font-size:11px;color:var(--t3);margin-top:2px}
.pps-kpj input,.pps-kpj select{font:inherit;font-size:12.5px;padding:5px 8px;border-radius:7px;border:1px solid var(--border-2);background:var(--surface);color:var(--t1);width:100%;min-width:120px}
.pps-ik{display:inline-flex;gap:4px;justify-content:center}
.pps-ik button{border:1px solid var(--border-2);background:var(--surface);color:var(--t2);width:28px;height:28px;border-radius:7px;cursor:pointer;display:grid;place-items:center;font-size:13px}
.pps-ik button:hover{border-color:var(--navy-hi);color:var(--navy-hi)}.pps-ik button.del:hover{border-color:var(--danger);color:var(--danger)}
.pps-ik button.ok{background:var(--navy-2);border-color:var(--navy-2);color:#fff;width:auto;padding:0 10px;font-size:12px;font-weight:700}
.pps-ad{border-top:1px solid color-mix(in srgb,var(--border) 60%,transparent)}
.pps-ad>summary{list-style:none;display:grid;grid-template-columns:72px minmax(0,1fr) auto 18px;gap:12px;align-items:center;padding:11px 16px;cursor:pointer;user-select:none}
.pps-ad>summary::-webkit-details-marker{display:none}
.pps-ad>summary:hover{background:color-mix(in srgb,var(--navy-hi) 5%,transparent)}
.pps-ad>summary:focus-visible{outline:2px solid var(--navy-hi);outline-offset:-2px}
.pps-ad>summary code{font:700 12px/1.6 ui-monospace,Consolas,monospace;color:var(--navy-2)}
.pps-ad>summary .n{font-size:13px;color:var(--t1);line-height:1.45}
.pps-ad>summary .b{font-size:11.5px;font-weight:700;padding:2px 9px;border-radius:99px;white-space:nowrap;background:var(--ok-l);color:var(--ok)}
.pps-ad>summary .b.x{background:var(--danger-l);color:var(--danger)}
.pps-ad>summary svg{width:16px;height:16px;color:var(--t3);transition:transform .15s}
.pps-ad[open]>summary svg{transform:rotate(180deg)}
.pps-ad[open]>summary{background:var(--surface2)}
.pps-ad-isi{padding:6px 16px 14px 100px}
.pps-ad-isi .pps-chips{margin-top:0}
.pps-ad-isi.lebar{padding:6px 16px 16px}
.pps-semua{display:flex;gap:6px;flex-wrap:wrap}
@media (max-width:600px){.pps-ad>summary{grid-template-columns:62px minmax(0,1fr) 18px}.pps-ad>summary .b{grid-column:2;justify-self:start;grid-row:2}.pps-ad>summary svg{grid-row:1;grid-column:3}.pps-ad-isi{padding-left:16px}}
.pps-ad>summary .b.k{background:var(--warn-l);color:#b45309}
.pps-min{display:flex;flex-wrap:wrap;align-items:center;gap:8px;font-size:12px;font-weight:600;color:var(--t2);margin-bottom:10px}
.pps-min i{width:9px;height:9px;border-radius:50%;background:var(--border-2);display:inline-block}
.pps-min i.on{background:var(--ok)}.pps-min.k i.on{background:#f59e0b}.pps-min.k{color:#b45309}.pps-min.x{color:var(--danger)}
.pps-org{list-style:none;margin:0;padding:0;display:grid;grid-template-columns:repeat(auto-fill,minmax(min(300px,100%),1fr));gap:10px}
.pps-o{position:relative;display:grid;grid-template-columns:38px minmax(0,1fr);gap:4px 12px;padding:12px 38px 12px 12px;border-radius:12px;border:1px solid var(--border);background:var(--surface);box-shadow:var(--shadow-sm)}
.pps-o .av{grid-row:span 2;width:38px;height:38px;border-radius:50%;display:grid;place-items:center;font-size:13px;font-weight:800;color:#fff;background:linear-gradient(135deg,#13406e,#1d5fa0)}
.pps-o.ai .av{background:linear-gradient(135deg,#6d28d9,#8b5cf6)}.pps-o.manual .av{background:linear-gradient(135deg,#a16207,#d97706)}.pps-o.lengkap .av{background:linear-gradient(135deg,#0f766e,#14b8a6)}
.pps-o b{font-size:13px;color:var(--t1);line-height:1.35;overflow-wrap:anywhere}
.pps-o .jw{display:block;font-size:11.5px;font-weight:700;letter-spacing:.02em;color:var(--navy-2);margin-top:2px;text-transform:uppercase;line-height:1.35}
.pps-o .js{grid-column:1/-1;margin:6px 0 0;padding:8px 10px;border-radius:8px;background:var(--surface2);font-size:11.5px;line-height:1.5;color:var(--t2);display:flex;gap:7px}
.pps-o .js svg{flex:none;width:13px;height:13px;margin-top:2px;color:var(--t3)}
.pps-o .tag{margin-left:6px;font-size:9.5px;font-weight:800;letter-spacing:.04em;padding:1px 6px;border-radius:99px;vertical-align:1px;white-space:nowrap}
.pps-o .tag.ai{background:var(--violet-l);color:var(--violet)}.pps-o .tag.manual{background:var(--gold-l);color:var(--gold)}.pps-o .tag.lengkap{background:#ccfbf1;color:#0f766e}
.pps-o .del{position:absolute;top:8px;right:8px;border:0;background:none;color:var(--t3);width:26px;height:26px;border-radius:7px;cursor:pointer;font-size:16px;line-height:1}
.pps-o .del:hover{background:var(--danger-l);color:var(--danger)}
.pps-cad{margin-top:12px;padding:12px;border-radius:12px;border:1px dashed color-mix(in srgb,#0f766e 45%,transparent);background:color-mix(in srgb,#14b8a6 6%,var(--surface))}
.pps-cad>small{display:block;font-size:11px;font-weight:800;letter-spacing:.06em;text-transform:uppercase;color:#0f766e;margin-bottom:8px}
.pps-cad-r{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:4px 12px;align-items:center;padding:8px 0;border-top:1px solid color-mix(in srgb,var(--border) 60%,transparent)}
.pps-cad-r:first-of-type{border-top:0}
.pps-cad-r b{font-size:12.5px}.pps-cad-r .jw{font-size:11px;font-weight:700;color:var(--navy-2);text-transform:uppercase;margin-left:6px}
.pps-cad-r p{grid-column:1;margin:0;font-size:11.5px;color:var(--t2);line-height:1.45}
.pps-cad-r button{grid-row:1/span 2;grid-column:2;border:0;background:#0f766e;color:#fff;font:inherit;font-size:12px;font-weight:700;padding:6px 12px;border-radius:8px;cursor:pointer}
.pps-cad-r button:hover{background:#115e59}
.pps-bawah{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-top:10px}
.pps-s4-tetap{display:flex;flex-wrap:wrap;gap:14px 28px;padding:14px 16px;border-bottom:1px solid var(--border)}
.pps-s4-tetap>div{display:flex;flex-direction:column;gap:6px}
.pps-s4-tetap small{font-size:11px;font-weight:800;letter-spacing:.06em;text-transform:uppercase;color:var(--t3)}
.pps-s4-tetap em{font-style:normal;font-size:11.5px;color:var(--t3);max-width:46ch;line-height:1.45}
.pps-dasar{margin:14px 16px 0;padding:12px 14px;border-radius:12px;background:color-mix(in srgb,var(--navy-hi) 7%,var(--surface));border:1px solid color-mix(in srgb,var(--navy-hi) 20%,transparent);font-size:12.5px;line-height:1.55;color:var(--t2)}
.pps-dasar b{color:var(--navy)}
.pps-dasar ul{margin:6px 0 0;padding-left:18px}
.pps-s4-gp{padding:14px 16px 4px}
.pps-s4-gp h4{margin:0 0 8px;display:flex;align-items:center;gap:8px;font-size:12px;font-weight:800;letter-spacing:.05em;text-transform:uppercase;color:var(--t2)}
.pps-s4-gp h4 span{font-size:10.5px;font-weight:800;padding:2px 8px;border-radius:99px;letter-spacing:.03em}
.pps-s4-gp h4 span.y{background:var(--ok-l);color:var(--ok)}.pps-s4-gp h4 span.t{background:var(--surface2);color:var(--t3)}
.pps-s4-gp .pps-pencerap{padding:0 0 10px}
.pps-pil{display:grid;grid-template-columns:repeat(auto-fit,minmax(100px,1fr));gap:6px}
.pps-pil button{min-width:0;display:flex;flex-direction:column;align-items:flex-start;gap:2px;text-align:left;font:inherit;cursor:pointer;padding:9px 11px;border-radius:14px;border:1px solid var(--border);background:var(--surface);color:var(--t2);box-shadow:var(--shadow-sm);transition:border-color .15s,background .15s}
.pps-pil button:hover{border-color:var(--navy-hi)}
.pps-pil button span{overflow-wrap:anywhere}
.pps-pil button b{font-size:13px;font-weight:800;color:var(--navy)}
.pps-pil button span{font-size:11.5px;line-height:1.35;color:var(--t2)}
.pps-pil button i{margin-top:4px;font-style:normal;font-size:10.5px;font-weight:800;padding:2px 8px;border-radius:99px;background:var(--ok-l);color:var(--ok)}
.pps-pil button i.k{background:var(--warn-l);color:#b45309}
.pps-pil button[aria-selected=true]{background:linear-gradient(135deg,#0b2a4a,#1d5fa0);border-color:transparent;color:#fff}
.pps-pil button[aria-selected=true] b,.pps-pil button[aria-selected=true] span{color:#fff}
.pps-pil button[aria-selected=true] i{background:rgba(255,255,255,.18);color:#fff}
.pps.baca [data-pps-tambah],.pps.baca [data-pps-buang],.pps.baca .pps-cad,.pps.baca [data-pps-lengkap],.pps.baca [data-pps-s4-guna],.pps.baca .pps-kpj th:last-child,.pps.baca .pps-kpj td:last-child,.pps.baca .pps-bawah{display:none!important}
.pps.baca .pps-o{padding-right:12px}
.pps.baca .pps-tab button[disabled]{cursor:default}
.pps-pantau-hd{display:flex;flex-wrap:wrap;gap:10px 16px;align-items:center;justify-content:space-between}
.pps-balik{border:1px solid var(--border-2);background:var(--surface);color:var(--t2);font:inherit;font-size:12.5px;font-weight:700;padding:7px 12px;border-radius:9px;cursor:pointer}
.pps-balik:hover{border-color:var(--navy-hi);color:var(--navy-hi)}
.pps-lencana{display:inline-flex;align-items:center;gap:5px;font-size:11px;font-weight:800;padding:3px 9px;border-radius:99px;white-space:nowrap}
.pps-lencana.ok{background:var(--ok-l);color:var(--ok)}.pps-lencana.k{background:var(--warn-l);color:#b45309}.pps-lencana.x{background:var(--danger-l);color:var(--danger)}.pps-lencana.t{background:var(--surface2);color:var(--t3)}
.pps-jad tr.klik{cursor:pointer}.pps-jad tr.klik:hover td{background:color-mix(in srgb,var(--navy-hi) 5%,transparent)}
.pps-muat{display:flex;align-items:center;gap:12px;padding:20px;font-size:13.5px;color:var(--t2)}
.pps-pusing{width:22px;height:22px;border-radius:50%;border:3px solid var(--border);border-top-color:var(--navy-hi);animation:pps-p 0.8s linear infinite}
@keyframes pps-p{to{transform:rotate(360deg)}}
`;
    document.head.appendChild(st);
  }

  const ikon = {
    muat: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg>',
    turun: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>',
    info: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg>',
    amaran: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>',
    buku: '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2"><path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/></svg>',
  };

  /* ── Data ── */
  async function muat() {
    if (P.memuat) return;
    P.memuat = true;
    try {
      const r = await fetch('/api/skas/pps', { cache: 'no-store' });
      const j = await r.json();
      if (!r.ok) throw new Error(j.ralat || 'Gagal memuatkan agihan.');
      P.data = j.agihan; P.aspek = j.aspek || []; P.ralat = '';
    } catch (e) { P.ralat = e.message; }
    P.dimuat = true; P.memuat = false; segar();
  }
  function bacaFail(f) {
    return new Promise((ok, gagal) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(',')[1] || ''); r.onerror = () => gagal(new Error('Fail tidak dapat dibaca.')); r.readAsDataURL(f); });
  }
  // f: fail yang dimuat naik, atau { name, senarai } daripada senarai guru sistem
  async function analisis(f) {
    if (!f) return;
    const sistem = Array.isArray(f.senarai);
    if (!sistem && !/\.(xlsx|csv)$/i.test(f.name)) { P.ralat = 'Hanya fail Excel (.xlsx) atau CSV dibenarkan.'; return segar(); }
    if (!sistem && f.size > 2e6) { P.ralat = 'Fail melebihi 2 MB.'; return segar(); }
    if (P.ubah && !P.sahGanti) { P.sahGanti = f; return segar(); }
    P.sahGanti = null; P.sistem = null; P.sibuk = 'analisis'; P.ralat = ''; segar();
    try {
      const body = sistem ? { mod: 'analisis', namaFail: f.name, senarai: f.senarai } : { mod: 'analisis', namaFail: f.name, data: await bacaFail(f) };
      const r = await fetch('/api/skas/pps', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      const j = await r.json();
      if (!r.ok) throw new Error(j.ralat || 'Analisis gagal.');
      P.data = j.cadangan; P.ubah = true; P.mod = 'aspek';
      if (!P.aspek.length) { const c = P.data; await muat(); P.data = c; }
      const bilLengkap = lengkapkan(P.data);
      P.data.pencerap = cadangPencerap(P.data);
      P.info = { ai: j.ai, tugasAi: j.tugasDisemakAi, bilAi: Object.values(j.cadangan.agihan).flat().filter((t) => t.sumber === 'ai').length, bilLengkap };
    } catch (e) { P.ralat = e.message; }
    P.sibuk = false; segar();
  }
  // Senarai guru sekolah dalam sistem (akaun SK@S + jawatan profil); pentadbir tambah tugas sebelum analisis
  async function bukaSistem() {
    P.sibuk = 'sistem'; P.ralat = ''; segar();
    try {
      const r = await fetch('/api/skas/pps?mod=sistem', { cache: 'no-store' });
      const j = await r.json();
      if (!r.ok) throw new Error(j.ralat || 'Gagal memuatkan senarai guru.');
      if (!j.guru.length) throw new Error('Tiada guru berdaftar bagi sekolah ini dalam sistem.');
      // Isi tugas daripada agihan tersimpan (padanan nama), tanpa mengulang jawatan profil
      const lama = new Map((P.data?.guru || []).map((g) => [g.nama, g.jawatan]));
      P.sistem = { cari: '', guru: j.guru.map((g) => {
        const tg = String(lama.get(g.nama) || '').split(/\s*;\s*/).filter((x) => x && x.toUpperCase() !== g.jawatan.toUpperCase());
        return { nama: g.nama, jawatan: g.jawatan, mp: g.mp, tugas: tg.join('; ') };
      }) };
    } catch (e) { P.ralat = e.message; }
    P.sibuk = false; segar();
  }
  function paparSistem() {
    const q = P.sistem.cari.trim().toUpperCase();
    const bilTugas = P.sistem.guru.filter((g) => g.tugas.trim() || !/^guru$/i.test(g.jawatan)).length;
    return `<section class="pps-kad"><div class="pps-std-hd"><h3>Senarai guru dalam SK@S (${P.sistem.guru.length})</h3><span class="pps-kira">${bilTugas} ada jawatan/tugas khusus</span>
      <p>Nama dan jawatan diambil daripada akaun guru sekolah ini. Tambah tugas setiap guru (contoh: Ketua Panitia Matematik; Guru Penasihat Kelab Sains; SU Peperiksaan), pisahkan dengan koma bertitik (;). Guru tanpa tugas khusus tidak akan dicadangkan sebagai PPS.</p></div>
      <div style="padding:12px 16px;display:flex;flex-wrap:wrap;gap:8px;align-items:center;justify-content:space-between"><input class="pps-cari" type="search" placeholder="Cari nama atau jawatan" value="${E(P.sistem.cari)}" data-pps-sis-cari aria-label="Cari guru">
        <span style="display:flex;gap:8px"><button type="button" class="btn btn-ghost" data-pps-sis-batal>Batal</button><button type="button" class="btn btn-pri" data-pps-sis-analisis>Cadangkan PPS</button></span></div>
      <div class="pps-skrol"><table class="pps-jad"><thead><tr><th>Nama</th><th>Jawatan (profil)</th><th style="min-width:280px">Tugas tambahan</th></tr></thead><tbody>
      ${P.sistem.guru.map((g, i) => (q && !g.nama.includes(q) && !g.jawatan.toUpperCase().includes(q) && !g.tugas.toUpperCase().includes(q) ? '' : `<tr><td class="n">${E(g.nama)}</td><td class="j">${E(g.jawatan)}${g.mp ? `<br><small style="color:var(--t3)">${E(g.mp)}</small>` : ''}</td>
        <td><input class="pps-cari" style="width:100%" data-pps-sis-tugas="${i}" value="${E(g.tugas)}" placeholder="Contoh: Ketua Panitia ${E(g.mp || 'Matematik')}" aria-label="Tugas tambahan ${E(g.nama)}"></td></tr>`)).join('')}
      </tbody></table></div></section>`;
  }

  async function simpan() {
    P.sibuk = 'simpan'; segar();
    try {
      const r = await fetch('/api/skas/pps', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ agihan: P.data }) });
      const j = await r.json();
      if (!r.ok) throw new Error(j.ralat || 'Gagal menyimpan.');
      P.data = j.agihan; P.ubah = false; P.ralat = ''; P.info = null;
      PPDUI?.toast?.('Agihan PPS disimpan');
    } catch (e) { P.ralat = e.message; }
    P.sibuk = false; segar();
  }
  async function padam() {
    P.sibuk = 'padam'; segar();
    try { const r = await fetch('/api/skas/pps', { method: 'DELETE' }); if (!r.ok) throw new Error((await r.json()).ralat || 'Gagal memadam.'); P.data = null; P.ubah = false; P.info = null; }
    catch (e) { P.ralat = e.message; }
    P.sahPadam = false; P.sibuk = false; segar();
  }

  /* ── Eksport ── */
  // Teks bermula = + - @ diawali ' supaya Excel tidak menjalankannya sebagai formula
  const selCsv = (v) => { let s = String(v ?? ''); if (typeof v === 'string' && /^[=+\-@\t\r]/.test(s)) s = "'" + s; return `"${s.replace(/"/g, '""')}"`; };
  const csv = (baris) => '﻿' + baris.map((r) => r.map(selCsv).join(',')).join('\r\n');
  function muatTurun(nama, isi) {
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([isi], { type: 'text/csv;charset=utf-8' })); a.download = nama; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  }
  function templat() {
    muatTurun('Templat_Senarai_Staf_PPS.csv', csv([
      ['Bil', 'Nama', 'Jawatan / Tugas (pisahkan dengan ;)'],
      [1, 'NAMA PENGETUA / GURU BESAR', 'Pengetua'],
      [2, 'NAMA STAF', 'Penolong Kanan Pentadbiran'],
      [3, 'NAMA STAF', 'Penolong Kanan HEM'],
      [4, 'NAMA STAF', 'Penolong Kanan Kokurikulum'],
      [5, 'NAMA STAF', 'Ketua Panitia Matematik; Guru Penasihat Kelab Sains; SU Peperiksaan'],
      [6, 'NAMA STAF', 'Guru Bimbingan dan Kaunseling'],
      [7, 'NAMA PEMBANTU TADBIR', 'Pembantu Tadbir (Kewangan)'],
      [8, 'NAMA STAF', 'SU Sukan; Guru Penasihat Bola Sepak'],
      [9, 'NAMA STAF', 'Guru Penasihat Pengakap; Guru Penasihat Persatuan Bahasa Melayu'],
    ]));
  }
  function eksport() {
    const d = P.data, nama = (id) => d.guru.find((g) => g.id === id)?.nama || '';
    const baris = [['Standard', 'Aspek', 'Nama Aspek / Standard Kualiti', 'PPS', 'Jawatan / Tugas']];
    for (const a of P.aspek) {
      const t = d.agihan[a.kod] || [];
      baris.push([STANDARD[a.standard].tajuk, a.kod, a.nama, t.map((x) => nama(x.guru) + (x.mp ? ` (${x.mp})` : '')).join('\n'), t.map((x) => d.guru.find((g) => g.id === x.guru)?.jawatan || '').join('\n')]);
    }
    baris.push([], ['Standard 4: Pembelajaran dan Pemudahcaraan', '', 'PPS: semua guru yang melaksanakan pencerapan PdP', d.pencerap.map(nama).join('\n')]);
    muatTurun(`Agihan_PPS_${(typeof SEKOLAH_KOD !== 'undefined' && SEKOLAH_KOD) || 'sekolah'}_${d.tahun}.csv`, csv(baris));
  }

  /* ── Paparan ── */
  function chip(t, kod) {
    const g = P.data.guru.find((x) => x.id === t.guru); if (!g) return '';
    const label = t.sumber === 'ai' ? '<sup>AI</sup>' : t.sumber === 'manual' ? '<sup>MANUAL</sup>' : '';
    const tip = t.sumber === 'manual' ? 'Ditambah secara manual' : (t.sebab || g.jawatan);
    return `<span class="pps-chip ${t.sumber}" title="${E(tip)}"><span>${E(g.nama)}</span>${label}<button type="button" data-pps-buang="${kod}|${g.id}" aria-label="Buang ${E(g.nama)} daripada aspek ${kod}">×</button></span>`;
  }
/* ── PPS: minimum, jawatan, justifikasi, cadangan pelengkap ── */
  const MIN = 3;
  const TERHAD = (kod) => kod.startsWith('3.1.2.') || ['3.2.2.1', '3.2.3.1', '3.2.4.1'].includes(kod); // Ketua Panitia / Guru Penasihat sahaja
  const RE_GPK = /penolong kanan|\bgpk\b|\bpk\b/i;
  const tugasGuru = (g) => String(g?.jawatan || '').split(/[;\n,|•]+|\s\/\s/).map((x) => x.trim()).filter(Boolean);
  const pisahSebab = (t, g) => {
    const s = String(t.sebab || ''), i = s.indexOf(': ');
    const tg = i > 0 ? s.slice(0, i) : '';
    const sah = tg && String(g?.jawatan || '').toUpperCase().includes(tg.toUpperCase());
    return { jawatan: (sah ? tg : tugasGuru(g)[0] || '–').toUpperCase(), sebab: sah ? s.slice(i + 2) : s };
  };
  function justifikasi(t, g) {
    const { sebab } = pisahSebab(t, g);
    if (t.sumber === 'manual') return 'Dilantik secara manual oleh Pentadbir Sekolah. Panduan perkara 5(a)(i): PPS dipilih selaras dengan tugas dan tanggungjawab guru.';
    if (t.sumber === 'ai') return `Cadangan AI: ${sebab || 'tugas berkaitan aspek ini.'} Sila sahkan.`;
    if (!sebab) return 'Selaras dengan tugas dan tanggungjawab guru (perkara 5(a)(i)).';
    return /Jadual|perkara/.test(sebab) ? sebab : `${sebab}. Selaras dengan tugas dan tanggungjawab guru (perkara 5(a)(i)).`;
  }
  const inisial = (n) => String(n).replace(/\b(BIN|BINTI|BT|B|A\/L|A\/P|ANAK)\b/g, ' ').trim().split(/\s+/).slice(0, 2).map((x) => x[0]).join('');
  // Calon pelengkap: guru yang memegang tugas dalam standard yang sama (Jadual 1: kesesuaian tugas), kemudian ahli SLT (GPK). Beban paling rendah didahulukan.
  function calonPelengkap(d, kod) {
    const asp = P.aspek.find((a) => a.kod === kod); if (!asp || TERHAD(kod)) return [];
    const ada = new Set((d.agihan[kod] || []).map((t) => t.guru));
    const beban = {}, dlm = {};
    for (const a of P.aspek) for (const t of d.agihan[a.kod] || []) { beban[t.guru] = (beban[t.guru] || 0) + 1; if (a.standard === asp.standard && a.kod !== kod) (dlm[t.guru] ||= []).push({ kod: a.kod, t }); }
    return d.guru.filter((g) => !d.pgb.includes(g.id) && !ada.has(g.id)).map((g) => {
      const k = (dlm[g.id] || []).map((x) => x.kod), gpkT = tugasGuru(g).find((x) => RE_GPK.test(x));
      const tg = dlm[g.id] ? pisahSebab(dlm[g.id].find((x) => x.t.sumber !== 'lengkap')?.t || dlm[g.id][0].t, g).jawatan : (gpkT || '').toUpperCase();
      const awal = tg && tg !== '–' ? `${tg}: ` : '';
      if (k.length) return { g, skor: 2, tugas: tg, sebab: `${awal}Memegang tugas berkaitan ${STANDARD[asp.standard].tajuk} (aspek ${k.slice(0, 3).join(', ')}${k.length > 3 ? '…' : ''}). Jadual 1: PPS dipilih berdasarkan kesesuaian tugas; setiap aspek boleh diuruskan lebih daripada seorang PPS (perkara 5(a)(ii)).` };
      if (gpkT) return { g, skor: 1, tugas: tg, sebab: `${awal}Ahli SLT (Guru Penolong Kanan). Jadual 1: aspek ${STANDARD[asp.standard].tajuk.split(':')[0]} diketuai oleh GPK; setiap aspek boleh diuruskan lebih daripada seorang PPS (perkara 5(a)(ii)).` };
      return null;
    }).filter(Boolean).sort((x, y) => y.skor - x.skor || (beban[x.g.id] || 0) - (beban[y.g.id] || 0) || x.g.nama.localeCompare(y.g.nama, 'ms'));
  }
  // Lengkapkan setiap aspek (kecuali senarai Ketua Panitia/Guru Penasihat) hingga minimum 3 PPS
  function lengkapkan(d) {
    let n = 0;
    for (const a of P.aspek) {
      const s = (d.agihan[a.kod] ||= []);
      if (TERHAD(a.kod) || s.length >= MIN) continue;
      for (const c of calonPelengkap(d, a.kod).slice(0, MIN - s.length)) { s.push({ guru: c.g.id, sumber: 'lengkap', sebab: c.sebab }); n++; }
    }
    return n;
  }
  const bilKurang = (d) => P.aspek.filter((a) => new Set((d.agihan[a.kod] || []).map((t) => t.guru)).size < MIN);
  const IK_BUKU = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/></svg>';
  function kadOrang(t, kod) {
    const g = P.data.guru.find((x) => x.id === t.guru); if (!g) return '';
    const tag = { ai: 'AI', manual: 'MANUAL', lengkap: 'PELENGKAP' }[t.sumber];
    return `<li class="pps-o ${t.sumber}"><span class="av" aria-hidden="true">${E(inisial(g.nama))}</span><div><b>${E(g.nama)}</b>${tag ? `<span class="tag ${t.sumber}">${tag}</span>` : ''}<span class="jw">${E(pisahSebab(t, g).jawatan)}</span></div>
      <p class="js">${IK_BUKU}<span>${E(justifikasi(t, g))}</span></p><button type="button" class="del" data-pps-buang="${kod}|${g.id}" title="Buang" aria-label="Buang ${E(g.nama)} daripada aspek ${kod}">×</button></li>`;
  }
  const meterMin = (n) => `<div class="pps-min ${n >= MIN ? '' : n ? 'k' : 'x'}">${Array.from({ length: Math.max(MIN, n) }, (_, i) => `<i class="${i < n ? 'on' : ''}"></i>`).join('')}<span>${n >= MIN ? `${n} PPS · memenuhi minimum ${MIN}` : `${n} daripada minimum ${MIN} PPS · perlu ${MIN - n} lagi`}</span></div>`;

  const CHEV = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="6 9 12 15 18 9"/></svg>';
  const lipat = (id, kod, nama, bil, isi, paksa, lebar) => `<details class="pps-ad" data-pps-buka="${id}"${P.buka.has(id) || paksa ? ' open' : ''}><summary><code>${kod}</code><span class="n">${nama}</span><span class="b${bil >= MIN ? '' : bil ? ' k' : ' x'}">${bil ? `${bil}${bil < MIN ? `/${MIN}` : ''} PPS` : 'Belum ada PPS'}</span>${CHEV}</summary><div class="pps-ad-isi${lebar ? ' lebar' : ''}">${isi}</div></details>`;
  function paparAspek() {
    const d = P.data;
    const kumpul = {};
    for (const a of P.aspek) (kumpul[a.standard] ||= []).push(a);
    if (!kumpul[P.std]) P.std = Object.keys(kumpul)[0];
    // Pil standard: satu standard dipaparkan pada satu masa; bilangan aspek kurang 3 PPS ditunjukkan pada pil
    const pil = `<div class="pps-pil" role="tablist" aria-label="Pilih standard">${Object.entries(kumpul).map(([std, sn]) => {
      const baris = new Set(sn.map((a) => kumpSenarai(a.kod) || a.kod)); // 3.1.2.1–3.1.2.4 dikira satu baris
      const kurang = new Set(sn.filter((a) => new Set((d.agihan[a.kod] || []).map((t) => t.guru)).size < MIN).map((a) => kumpSenarai(a.kod) || a.kod)).size;
      return `<button type="button" role="tab" aria-selected="${P.std === std}" data-pps-std="${std}"><b>Standard ${std}</b><span>${STANDARD[std].tajuk.split(': ')[1]}</span><i class="${kurang ? 'k' : ''}">${kurang ? `${kurang} kurang ${MIN} PPS` : `${baris.size} aspek ✓`}</i></button>`;
    }).join('')}</div>`;
    return pil + Object.entries(kumpul).filter(([std]) => std === P.std).map(([std, senarai]) => {
      const diisi = senarai.filter((a) => (d.agihan[a.kod] || []).length).length;
      let kumpLepas = '';
      const isi = senarai.map((a) => {
        const kk = kumpSenarai(a.kod);
        if (kk) { const kods = kodKump(kk); kumpLepas = a.kumpulan; return a.kod === kods[0] ? paparSenarai(kk, senarai.filter((x) => kods.includes(x.kod))) : ''; }
        const t = d.agihan[a.kod] || [];
        const kepala = a.kumpulan !== kumpLepas ? `<div class="pps-kump">${E(a.kumpulan)}</div>` : '';
        kumpLepas = a.kumpulan;
        const sedang = P.tambah === a.kod;
        const calon = d.guru.filter((g) => !d.pgb.includes(g.id) && !t.some((x) => x.guru === g.id));
        const cad = t.length < MIN ? calonPelengkap(d, a.kod).slice(0, MIN - t.length) : [];
        return kepala + lipat(a.kod, a.kod, E(a.nama), t.length, `${meterMin(t.length)}
          <ul class="pps-org">${t.map((x) => kadOrang(x, a.kod)).join('')}</ul>
          ${cad.length ? `<div class="pps-cad"><small>Cadangan sistem untuk melengkapkan ${MIN} PPS</small>${cad.map((c) => `<div class="pps-cad-r"><div><b>${E(c.g.nama)}</b><span class="jw">${E(c.tugas)}</span></div><p>${E(pisahSebab({ sebab: c.sebab }, c.g).sebab)}</p><button type="button" data-pps-lantik="${a.kod}|${c.g.id}">+ Lantik</button></div>`).join('')}</div>` : ''}
          <div class="pps-bawah">${sedang ? `<span class="pps-pilih"><select data-pps-pilih="${a.kod}" aria-label="Pilih staf untuk aspek ${a.kod}"><option value="">Pilih staf…</option>${calon.map((g) => `<option value="${g.id}">${E(g.nama)}${g.jawatan ? ' · ' + E(g.jawatan.slice(0, 50)) : ''}</option>`).join('')}</select><button type="button" class="pps-tambah" data-pps-tambah="">Batal</button></span>`
            : `<button type="button" class="pps-tambah" data-pps-tambah="${a.kod}">+ Tambah PPS lain</button>`}</div>`, sedang);
      }).join('');
      return `<section class="pps-kad pps-std"><div class="pps-std-hd"><h3>${E(STANDARD[std].tajuk)}</h3><span class="pps-kira">${diisi}/${senarai.length} aspek berisi</span><p>Panduan: ${E(STANDARD[std].panduan)}</p></div>${isi}</section>`;
    }).join('');
  }
  /* Aspek yang disenaraikan mengikut unit: 3.1.2 (Ketua Panitia ikut mata pelajaran), 3.2.2/3.2.3/3.2.4 (Guru Penasihat ikut unit) */
  const SENARAI = {
    '3.1.2':   { lajur: 'Mata Pelajaran', contoh: 'Contoh: MATEMATIK', tambah: '+ Tambah Ketua Panitia', kosong: 'Belum ada Ketua Panitia. Tambah PPS bagi setiap mata pelajaran.', tugas: /panitia|bidang|jabatan|guru kanan|gkmp|\bk[pb]\b/i },
    '3.2.2.1': { lajur: 'Kelab dan Persatuan', contoh: 'Contoh: KELAB SAINS', tambah: '+ Tambah Guru Penasihat', kosong: 'Belum ada Guru Penasihat kelab atau persatuan.', jawatan: 'GURU PENASIHAT' },
    '3.2.3.1': { lajur: 'Badan Beruniform', contoh: 'Contoh: PENGAKAP', tambah: '+ Tambah Guru Penasihat', kosong: 'Belum ada Guru Penasihat badan beruniform.', jawatan: 'GURU PENASIHAT' },
    '3.2.4.1': { lajur: 'Sukan dan Permainan', contoh: 'Contoh: BOLA SEPAK', tambah: '+ Tambah Guru Penasihat', kosong: 'Belum ada Guru Penasihat sukan atau permainan.', jawatan: 'GURU PENASIHAT' },
  };
  const kumpSenarai = (kod) => (kod.startsWith('3.1.2.') ? '3.1.2' : SENARAI[kod] ? kod : null);
  const kodKump = (kk) => (kk === '3.1.2' ? P.aspek.filter((a) => a.kod.startsWith('3.1.2.')).map((a) => a.kod) : [kk]);
  const pecahUnit = (mp) => String(mp || '').split(' / ').map((x) => x.trim()).filter(Boolean);
  function barisKump(asp) {
    const d = P.data, m = new Map();
    for (const a of asp) for (const t of d.agihan[a.kod] || []) {
      const r = m.get(t.guru) || { guru: t.guru, mp: '', kod: [], sumber: t.sumber };
      if (!r.mp && t.mp) r.mp = t.mp;
      if (t.sumber === 'peraturan') r.sumber = 'peraturan';
      r.kod.push(a.kod); m.set(t.guru, r);
    }
    const nama = (id) => d.guru.find((g) => g.id === id)?.nama || '';
    // Satu baris bagi setiap unit / mata pelajaran
    const out = [];
    for (const r of m.values()) { if (!nama(r.guru)) continue; const u = pecahUnit(r.mp); (u.length ? u : ['']).forEach((unit, i) => out.push({ ...r, unit, i })); }
    return out.sort((x, y) => (!x.unit - !y.unit) || x.unit.localeCompare(y.unit, 'ms') || nama(x.guru).localeCompare(nama(y.guru), 'ms'));
  }
  function paparSenarai(kk, asp) {
    const d = P.data, c = SENARAI[kk], baris = barisKump(asp), semua = asp.length;
    const calon = d.guru.filter((g) => !d.pgb.includes(g.id));
    const tugasan = (g) => String(g.jawatan || '').split(/[;\n,|•]+|\s\/\s/).map((x) => x.trim()).filter(Boolean);
    const jawatan = (g) => {
      const tg = tugasan(g);
      const utama = c.jawatan || (tg.find((x) => c.tugas.test(x)) || tg[0] || '').toUpperCase();
      return `${E(utama) || '–'}${tg.length > 1 ? ' <i>(ada memegang jawatan lain)</i>' : ''}`;
    };
    const rows = baris.map((r, n) => {
      const g = d.guru.find((x) => x.id === r.guru), kunci = `${kk}|${r.guru}|${r.i}`, ubah = P.ubahMp === kunci;
      const lbl = r.sumber === 'ai' ? '<span class="lbl ai">AI</span>' : r.sumber === 'manual' ? '<span class="lbl manual">MANUAL</span>' : '';
      const sbhg = r.kod.length < semua ? `<span class="sbhg">Aspek ${r.kod.join(', ')} sahaja</span>` : '';
      return `<tr><td class="c">${n + 1}</td>
        <td class="mp">${ubah ? `<input data-pps-mp-input="${kunci}" value="${E(r.unit)}" placeholder="${E(c.contoh)}" aria-label="${E(c.lajur)} bagi ${E(g.nama)}">` : (E(r.unit) || '<span style="color:var(--danger);font-weight:600">Belum dinyatakan</span>')}</td>
        <td class="nm">${E(g.nama)}${lbl}${sbhg}</td><td class="jw">${jawatan(g)}</td>
        <td class="c"><span class="pps-ik">${ubah ? `<button type="button" class="ok" data-pps-mp-simpan>Simpan</button><button type="button" data-pps-mp-batal aria-label="Batal">×</button>`
          : `<button type="button" data-pps-mp-ubah="${kunci}" title="Ubah ${E(c.lajur.toLowerCase())}" aria-label="Ubah ${E(c.lajur.toLowerCase())} ${E(g.nama)}">✎</button><button type="button" class="del" data-pps-kp-buang="${kunci}" title="Buang baris ini" aria-label="Buang ${E(g.nama)} (${E(r.unit)})">🗑</button>`}</span></td></tr>`;
    }).join('');
    const sedang = P.tambah === kk;
    const tambah = sedang ? `<tr><td class="c">+</td><td class="mp"><input data-pps-kp-mp placeholder="${E(c.contoh)}" aria-label="${E(c.lajur)}"></td>
        <td colspan="2"><select data-pps-kp-guru aria-label="Pilih staf"><option value="">Pilih staf…</option>${calon.map((g) => `<option value="${g.id}">${E(g.nama)}${g.jawatan ? ' · ' + E(g.jawatan.slice(0, 50)) : ''}</option>`).join('')}</select></td>
        <td class="c"><span class="pps-ik"><button type="button" class="ok" data-pps-kp-tambah="${kk}">Tambah</button><button type="button" data-pps-tambah="" aria-label="Batal">×</button></span></td></tr>` : '';
    const kodS = kk === '3.1.2' ? '3.1.2' : asp[0].kod;
    const namaS = kk === '3.1.2' ? `${E(asp[0].kumpulan.replace(/^[\d.]+\s*/, ''))} <span style="color:var(--t3)">(${asp[0].kod} hingga ${asp[asp.length - 1].kod})</span>` : E(asp[0].nama);
    const bilS = new Set(baris.map((r) => r.guru)).size;
    return `<div class="pps-kump">${E(asp[0].kumpulan)}</div>` + lipat(kk, kodS, namaS, bilS, `<div class="pps-kp" style="padding:0">
      ${meterMin(bilS)}${bilS < MIN ? `<div class="pps-nota kuning" style="margin-bottom:10px">${ikon.amaran}<div>Aspek ini memerlukan sekurang-kurangnya ${MIN} PPS. Mengikut Jadual 1, tambah ${kk === '3.1.2' ? 'Ketua Panitia atau guru berkaitan mata pelajaran' : 'Guru Penasihat unit'} sahaja.</div></div>` : ''}
      <div class="pps-kp-asp"${asp.length > 1 ? '' : ' hidden'}>${asp.map((a) => `<div><code>${a.kod}</code><span${(d.agihan[a.kod] || []).length ? '' : ' class="x"'}>${E(a.nama)}</span></div>`).join('')}</div>
      <div class="pps-skrol"><table class="pps-kpj"><thead><tr><th class="c" style="width:44px">Bil</th><th>${E(c.lajur)}</th><th>Nama PPS</th><th>Jawatan</th><th class="c" style="width:80px">Tindakan</th></tr></thead>
      <tbody>${rows || (sedang ? '' : `<tr><td colspan="5" style="text-align:center;color:var(--danger);font-weight:600">${E(c.kosong)}</td></tr>`)}${tambah}</tbody></table></div>
      ${sedang ? '' : `<div style="margin-top:10px"><button type="button" class="pps-tambah" data-pps-tambah="${kk}">${E(c.tambah)}</button></div>`}</div>`, sedang || (P.ubahMp || '').startsWith(kk + '|'), true);
  }

  function paparGuru() {
    const d = P.data, q = P.cari.trim().toUpperCase();
    const kodGuru = (id) => P.aspek.filter((a) => (d.agihan[a.kod] || []).some((t) => t.guru === id)).map((a) => a.kod);
    const senarai = d.guru.filter((g) => !q || g.nama.includes(q) || g.jawatan.toUpperCase().includes(q));
    return `<section class="pps-kad"><div class="pps-std-hd"><h3>Ikut staf (${d.guru.length})</h3><input class="pps-cari" type="search" placeholder="Cari nama atau tugas" value="${E(P.cari)}" data-pps-cari aria-label="Cari guru"></div>
      <div class="pps-skrol"><table class="pps-jad"><thead><tr><th>Nama</th><th>Jawatan / tugas</th><th>Aspek PPS</th></tr></thead><tbody>
      ${senarai.map((g) => { const k = kodGuru(g.id); return `<tr><td class="n">${E(g.nama)}${d.pgb.includes(g.id) ? '<br><span class="pps-kod" style="background:var(--gold-l);color:var(--gold)">PGB · ketua semua standard</span>' : ''}</td><td class="j">${E(g.jawatan) || '–'}</td><td>${k.map((x) => `<span class="pps-kod">${x}</span>`).join('') || (d.pencerap.includes(g.id) ? '<span style="color:var(--t3)">Standard 4 sahaja</span>' : '<span style="color:var(--t3)">–</span>')}</td></tr>`; }).join('')}
      </tbody></table></div></section>`;
  }
  /* Standard 4: pencerap mengikut peringkat sekolah.
     Rendah: PGB dan Penolong Kanan sahaja. Menengah: PGB dan Penolong Kanan; sekolah besar ditambah Ketua Bidang dan Ketua Panitia. */
  const PERANAN_S4 = [
    ['pgb', 'Pengetua / Guru Besar'],
    ['pk', 'Penolong Kanan'],
    ['kb', 'Ketua Bidang / Guru Kanan Mata Pelajaran'],
    ['kp', 'Ketua Panitia'],
    ['lain', 'Guru lain'],
  ];
  function peranS4(d, g) {
    if (d.pgb.includes(g.id)) return 'pgb';
    const t = tugasGuru(g);
    if (t.some((x) => /penolong kanan|\bgpk\b|^pk\b/i.test(x))) return 'pk';
    if (t.some((x) => /ketua bidang|\bkb\b|guru kanan|\bgkmp\b|ketua jabatan/i.test(x))) return 'kb';
    if (t.some((x) => /ketua panitia|\bkp\b|panitia/i.test(x))) return 'kp';
    return 'lain';
  }
  const namaSekolah = () => P.lihat?.nama || (typeof SEKOLAH_SAYA !== 'undefined' && SEKOLAH_SAYA) || '';
  function peringkatDikesan() {
    const n = namaSekolah().toUpperCase();
    if (/^(SMK|SMKA|SM\b|SBP|SEKOLAH MENENGAH|KOLEJ|MRSM|SMA\b|SMJK)/.test(n)) return 'menengah';
    if (/^(SK\b|SJK|SRA?\b|SEKOLAH KEBANGSAAN|SEKOLAH RENDAH)/.test(n)) return 'rendah';
    return '';
  }
  // Sekolah besar (lalai): Gred A dalam Profil Sekolah, atau ≥ 1,000 murid, atau ≥ 60 staf dalam senarai
  function besarDikesan(d) {
    let p = {};
    try { p = (typeof PPDData !== 'undefined' && PPDData.skas?.profilSekolah?.(P.lihat?.kod || SEKOLAH_KOD)) || {}; } catch { p = {}; }
    if (/^\s*(gred\s*)?a\b/i.test(String(p.gred || ''))) return { besar: true, sebab: 'Gred A dalam Profil Sekolah' };
    if (Number(p.bilMurid) >= 1000) return { besar: true, sebab: `${Number(p.bilMurid).toLocaleString('ms-MY')} murid dalam Profil Sekolah` };
    if (d.guru.length >= 60) return { besar: true, sebab: `${d.guru.length} staf dalam senarai` };
    return { besar: false, sebab: `${d.guru.length} staf dalam senarai${p.bilMurid ? `, ${p.bilMurid} murid` : ''}` };
  }
  const tetapS4 = (d) => ({ peringkat: d.peringkat || peringkatDikesan() || 'menengah', besar: typeof d.besar === 'boolean' ? d.besar : besarDikesan(d).besar });
  function perananLayak(d) {
    const { peringkat, besar } = tetapS4(d);
    return new Set(peringkat === 'menengah' && besar ? ['pgb', 'pk', 'kb', 'kp'] : ['pgb', 'pk']);
  }
  function cadangPencerap(d) { const ok = perananLayak(d); return d.guru.filter((g) => ok.has(peranS4(d, g))).map((g) => g.id); }

  function paparPencerap() {
    const d = P.data, { peringkat, besar } = tetapS4(d), ok = perananLayak(d), auto = peringkatDikesan(), bd = besarDikesan(d);
    const pil = (nama, nilai, label, aktif) => `<button type="button" role="radio" aria-checked="${aktif}" data-pps-s4="${nama}|${nilai}"${P.baca ? ' disabled' : ''}>${label}</button>`;
    const tetap = `<div class="pps-s4-tetap">
      <div><small>Peringkat sekolah</small><div class="pps-tab" role="radiogroup" aria-label="Peringkat sekolah">${pil('peringkat', 'rendah', 'Sekolah rendah', peringkat === 'rendah')}${pil('peringkat', 'menengah', 'Sekolah menengah', peringkat === 'menengah')}</div>
        <em>${auto ? `Dikesan daripada nama sekolah (${E(namaSekolah())}).` : 'Tidak dapat dikesan daripada nama sekolah; sila pilih.'}</em></div>
      ${peringkat === 'menengah' ? `<div><small>Sekolah besar?</small><div class="pps-tab" role="radiogroup" aria-label="Sekolah besar">${pil('besar', '1', 'Ya', besar)}${pil('besar', '0', 'Tidak', !besar)}</div>
        <em>Cadangan sistem: ${bd.besar ? 'Ya' : 'Tidak'} (${E(bd.sebab)}). Sekolah besar: Gred A, ≥ 1,000 murid atau ≥ 60 staf.</em></div>` : ''}
    </div>`;
    const dasar = `<div class="pps-dasar"><b>Komposisi pencerap PdP:</b> Pengetua/Guru Besar, Penolong Kanan, Ketua Bidang dan Ketua Panitia.
      <ul><li><b>Sekolah rendah:</b> Guru Besar dan Penolong Kanan sahaja.</li><li><b>Sekolah menengah:</b> Pengetua dan Penolong Kanan; jika sekolah besar, tambah Ketua Bidang dan Ketua Panitia.</li></ul>
      <div style="margin-top:6px">Cadangan bagi sekolah ini: <b>${[...ok].map((k) => PERANAN_S4.find((x) => x[0] === k)[1]).join(', ')}</b>. PGB turut menjadi PPS Standard 4 (perkara 5(a)(iv)).
      <button type="button" class="pps-tambah" data-pps-s4-guna style="margin-left:6px">Guna semula cadangan</button></div></div>`;
    const kump = PERANAN_S4.map(([k, label]) => {
      // Hanya peranan yang layak; peranan lain dipaparkan hanya jika ada guru yang sudah ditanda (supaya boleh dinyahtanda)
      const gs = d.guru.filter((g) => peranS4(d, g) === k && (ok.has(k) || d.pencerap.includes(g.id))); if (!gs.length) return '';
      const dipilih = gs.filter((g) => d.pencerap.includes(g.id)).length;
      return `<div class="pps-s4-gp"><h4>${E(label)} <span class="${ok.has(k) ? 'y' : 't'}">${ok.has(k) ? 'Dicadangkan' : 'Tidak dicadangkan'}</span><span class="t">${dipilih}/${gs.length} dipilih</span></h4>
        <div class="pps-pencerap">${gs.map((g) => `<label><input type="checkbox" data-pps-pencerap="${g.id}"${d.pencerap.includes(g.id) ? ' checked' : ''}${P.baca ? ' disabled' : ''}><span><b>${E(g.nama)}</b><small>${E(g.jawatan) || '–'}</small></span></label>`).join('')}</div></div>`;
    }).join('');
    return `<section class="pps-kad"><div class="pps-std-hd"><h3>Standard 4: Pembelajaran dan Pemudahcaraan</h3><span class="pps-kira">${d.pencerap.length} pencerap</span>
      <p>PPS Standard 4 ialah guru yang diberi tanggungjawab melaksanakan pencerapan PdP; PGB turut terlibat (perkara 5(a)(iv) dan (v)). Standard 4 menilai enam aspek: 4.1 Guru sebagai Perancang, 4.2 Pengawal, 4.3 Pembimbing, 4.4 Pendorong, 4.5 Penilai dan 4.6 Murid sebagai Pembelajar Aktif. Semua guru yang mengajar perlu menguasai Standard 4.</p></div>
      ${tetap}${dasar}${kump}<div style="height:8px"></div></section>`;
  }


  /* Semakan pematuhan Jadual 1 dan perkara 5(a) */
  function pematuhan(d) {
    const guruDgn = (re) => d.guru.filter((g) => !d.pgb.includes(g.id) && tugasGuru(g).some((x) => re.test(x)));
    const dlm = (kod, id) => (d.agihan[kod] || []).some((t) => t.guru === id);
    const kodStd = (std) => P.aspek.filter((a) => a.standard === std).map((a) => a.kod);
    const nm = (g) => g.nama;
    const out = [];
    out.push(d.pgb.length ? { ok: true, t: 'PGB dikenal pasti sebagai ketua semua standard (perkara 5(a)(iv))' } : { ok: false, t: 'PGB tidak dikenal pasti dalam senarai', b: 'Pastikan jawatan ditulis "Pengetua" atau "Guru Besar".' });
    const gpk = guruDgn(/penolong kanan|\bgpk\b|^pk\b/i), s1 = kodStd('1');
    const gpkKurang = gpk.filter((g) => s1.some((k) => !dlm(k, g.id)));
    out.push(!gpk.length ? { ok: false, t: 'Tiada Guru Penolong Kanan dalam senarai (Standard 1)' } : gpkKurang.length ? { ok: false, t: 'Semua GPK ialah PPS Standard 1 (Jadual 1)', b: `Belum lengkap: ${gpkKurang.map(nm).join(', ')}` } : { ok: true, t: `Semua GPK (${gpk.length}) ialah PPS Standard 1 (Jadual 1)` });
    const pt = guruDgn(/pembantu tadbir|\bpt\b.*kewangan|kerani kewangan/i);
    out.push(!pt.length ? { ok: null, t: 'Pembantu Tadbir (Kewangan) tiada dalam senarai', b: 'Perkara 5(a)(vii): Pembantu Tadbir (Kewangan) hendaklah menjadi PPS aspek 2.3.1. Tambah dalam senarai jika ada.' } : pt.some((g) => dlm('2.3.1', g.id)) ? { ok: true, t: 'Pembantu Tadbir (Kewangan) ialah PPS aspek 2.3.1 (perkara 5(a)(vii))' } : { ok: false, t: 'Pembantu Tadbir (Kewangan) belum dilantik bagi aspek 2.3.1 (perkara 5(a)(vii))' });
    const gbk = guruDgn(/kaunselor|kaunseling|\bgbk\b|guru bimbingan/i);
    out.push(!gbk.length ? { ok: null, t: 'Guru Bimbingan dan Kaunseling tiada dalam senarai', b: 'Perkara 5(a)(vi): GBK ialah PPS aspek 3.3.6 dan 3.3.7.' } : ['3.3.6.1', '3.3.7.1'].every((k) => gbk.some((g) => dlm(k, g.id))) ? { ok: true, t: 'Guru Bimbingan dan Kaunseling ialah PPS aspek 3.3.6 dan 3.3.7 (perkara 5(a)(vi))' } : { ok: false, t: 'Guru Bimbingan dan Kaunseling belum dilantik bagi 3.3.6 dan 3.3.7 (perkara 5(a)(vi))' });
    const kp = guruDgn(/ketua panitia|\bkp\b|ketua bidang|guru kanan/i), kpTiada = kp.filter((g) => !dlm('3.1.2.1', g.id));
    out.push(!kp.length ? { ok: null, t: 'Tiada Ketua Panitia dalam senarai (3.1.2)' } : kpTiada.length ? { ok: false, t: 'Semua Ketua Panitia ialah PPS 3.1.2 (Jadual 1)', b: `Belum dilantik: ${kpTiada.map(nm).join(', ')}` } : { ok: true, t: `Semua Ketua Panitia (${kp.length}) ialah PPS 3.1.2 (Jadual 1)` });
    const kurang = bilKurang(d);
    out.push(kurang.length ? { ok: false, t: `Setiap aspek mempunyai sekurang-kurangnya ${MIN} PPS`, b: `${kurang.length} aspek belum cukup: ${kurang.slice(0, 8).map((a) => a.kod).join(', ')}${kurang.length > 8 ? '…' : ''}` } : { ok: true, t: `Setiap aspek mempunyai sekurang-kurangnya ${MIN} PPS` });
    out.push(d.pgb.every((id) => d.pencerap.includes(id)) && d.pencerap.length ? { ok: true, t: `Pencerap Standard 4 ditetapkan (${d.pencerap.length} orang, termasuk PGB)` } : { ok: false, t: 'Pencerap Standard 4 perlu termasuk PGB (perkara 5(a)(iv), (v))' });
    return out;
  }
  function paparPematuhan(d) {
    const s = pematuhan(d), lulus = s.filter((x) => x.ok).length, gagal = s.filter((x) => x.ok === false).length;
    const ik = (ok) => ok ? '<span style="color:var(--ok);font-weight:800">✓</span>' : ok === false ? '<span style="color:var(--danger);font-weight:800">✕</span>' : '<span style="color:#b45309;font-weight:800">!</span>';
    return `<details class="pps-kad pps-ad" data-pps-buka="_pematuhan"${P.buka.has('_pematuhan') || gagal ? ' open' : ''} style="border-top:0">
      <summary style="grid-template-columns:minmax(0,1fr) auto 18px"><span class="n"><b>Semakan pematuhan panduan</b></span><span class="b${gagal ? ' x' : ''}">${lulus}/${s.length} dipenuhi</span>${CHEV}</summary>
      <ul style="list-style:none;margin:0;padding:4px 16px 14px;display:flex;flex-direction:column;gap:8px">${s.map((x) => `<li style="display:grid;grid-template-columns:18px minmax(0,1fr);gap:8px;font-size:12.5px;line-height:1.5">${ik(x.ok)}<span>${E(x.t)}${x.b ? `<br><span style="color:var(--t3)">${E(x.b)}</span>` : ''}</span></li>`).join('')}</ul></details>`;
  }

  window.viewPPS = function () {
    if (P.baca) { Object.assign(P, { baca: false, lihat: null, data: null, dimuat: false, ubah: false, info: null, buka: new Set(), std: '1', mod: 'aspek' }); }
    if (!P.dimuat) { setTimeout(muat, 0); return '<div class="pps"><div class="pps-kad pps-muat"><span class="pps-pusing"></span>Memuatkan agihan PPS…</div></div>'; }
    const d = P.data;
    const hero = `<div class="pps-hero"><h2>Agihan Aspek Kepada PPS</h2>
      <p>Muat naik senarai staf sekolah (guru dan anggota pentadbiran) bersama jawatan dan tugas. Sistem mencadangkan Pasukan Pelaksana Standard (PPS) bagi setiap aspek Komponen Pengurusan Kami (Standard 1 hingga 3.3) mengikut panduan Jemaah Nazir. Semak, ubah jika perlu, kemudian simpan.</p>
      <span class="pps-rujuk">${ikon.buku} Panduan Pelaksanaan SKPM Kualiti@Sekolah 2026 · Jadual 1 dan Lampiran D</span>
      <div class="pps-tindak"><button type="button" class="btn" data-pps-fail><span style="display:inline-flex;width:15px;height:15px">${ikon.muat}</span> ${d ? 'Muat naik senarai baharu' : 'Muat naik senarai staf'}</button>
      <button type="button" class="btn pps-lut" data-pps-sistem>${ikon.buku} Guna senarai guru SK@S</button>
      <button type="button" class="btn pps-lut" data-pps-templat>${ikon.turun} Templat senarai staf</button>
      ${d ? `<button type="button" class="btn pps-lut" data-pps-eksport>${ikon.turun} Muat turun agihan (Excel)</button>` : ''}</div>
      <input type="file" accept=".xlsx,.csv" hidden data-pps-input></div>`;
    const ralat = P.ralat ? `<div class="pps-nota merah" role="alert">${ikon.amaran}<div>${E(P.ralat)}</div></div>` : '';
    const ganti = P.sahGanti ? `<div class="pps-nota kuning">${ikon.amaran}<div style="flex:1">Agihan semasa belum disimpan. Analisis ${Array.isArray(P.sahGanti.senarai) ? '' : 'fail '}<b>${E(P.sahGanti.name)}</b> akan menggantikannya.<div style="display:flex;gap:8px;margin-top:8px"><button type="button" class="btn btn-pri" data-pps-ganti>Teruskan</button><button type="button" class="btn btn-ghost" data-pps-batal-ganti>Batal</button></div></div></div>` : '';
    if (P.sibuk === 'sistem') return `<div class="pps">${hero}<div class="pps-kad pps-muat"><span class="pps-pusing"></span>Memuatkan senarai guru sekolah…</div></div>`;
    if (P.sistem) return `<div class="pps">${hero}${ralat}${ganti}${paparSistem()}</div>`;
    if (P.sibuk === 'analisis') return `<div class="pps">${hero}<div class="pps-kad pps-muat"><span class="pps-pusing"></span>Membaca senarai staf dan mencadangkan PPS mengikut panduan… Tugas yang tidak dikenali disemak oleh AI (tanpa nama guru).</div></div>`;
    if (!d) return `<div class="pps">${hero}${ralat}
      <div class="pps-kad"><div style="padding:16px"><div class="pps-drop" data-pps-drop tabindex="0" role="button" aria-label="Muat naik senarai staf">${ikon.muat}<b>Seret fail senarai staf ke sini</b><span>atau klik untuk memilih · Excel (.xlsx) atau CSV · maksimum 2 MB</span></div></div>
      <div class="pps-langkah"><div><i>1</i><span>Muat turun templat, atau guna senarai sedia ada yang mempunyai lajur <b>Nama</b> dan <b>Jawatan/Tugas</b>.</span></div>
      <div><i>2</i><span>Senaraikan semua tugas setiap staf dalam satu sel, dipisahkan dengan koma bertitik (;).</span></div>
      <div><i>3</i><span>Sistem mengisi PPS mengikut Jadual 1. Semak cadangan, kemudian tekan <b>Simpan</b>.</span></div></div></div></div>`;

    const bilGuruAspek = new Set(Object.values(d.agihan).flat().map((t) => t.guru)).size;
    const diisi = P.aspek.filter((a) => (d.agihan[a.kod] || []).length).length;
    const kosong = P.aspek.filter((a) => !(d.agihan[a.kod] || []).length);
    const bilAi = Object.values(d.agihan).flat().filter((t) => t.sumber === 'ai').length;
    const kurang = bilKurang(d);
    const pct = P.aspek.length ? Math.round((diisi / P.aspek.length) * 100) : 0;
    const nama = (id) => d.guru.find((g) => g.id === id)?.nama || '';
    const stat = `<div class="pps-stat">
      <div class="pps-kad"><small>Staf dalam senarai</small><b>${d.guru.length}</b><em>${bilGuruAspek} dilantik PPS</em></div>
      <div class="pps-kad"><small>Aspek berisi</small><b>${diisi}<span style="font-size:15px;color:var(--t3)"> / ${P.aspek.length}</span></b><div class="pps-bar"><i style="width:${pct}%"></i></div></div>
      <div class="pps-kad"><small>Aspek kurang ${MIN} PPS</small><b style="color:${kurang.length ? '#b45309' : 'var(--ok)'}">${kurang.length}</b><em>${kurang.length ? kurang.slice(0, 4).map((a) => a.kod).join(', ') + (kurang.length > 4 ? '…' : '') : `Semua aspek ≥ ${MIN} PPS`}${kosong.length ? ` · ${kosong.length} kosong` : ''}</em></div>
      <div class="pps-kad"><small>Cadangan AI</small><b style="color:var(--violet)">${bilAi}</b><em>Semak sebelum simpan</em></div></div>`;
    const nota = [
      d.pgb.length ? `<div class="pps-nota biru">${ikon.info}<div><b>${E(d.pgb.map(nama).join(', '))}</b> dikenal pasti sebagai PGB: ketua bagi semua standard dan tidak dinamakan sebagai PPS kecuali Standard 4 (perkara 5(a)(iv)).</div></div>` : `<div class="pps-nota kuning">${ikon.amaran}<div>Pengetua atau Guru Besar tidak dikenal pasti dalam senarai. Pastikan jawatan PGB ditulis "Pengetua" atau "Guru Besar".</div></div>`,
      P.info?.ai === 'gagal' ? `<div class="pps-nota kuning">${ikon.amaran}<div>AI tidak dapat dihubungi; ${P.info.tugasAi} tugas yang tidak dikenali belum dipadankan. Tambah PPS secara manual atau cuba muat naik semula.</div></div>` : '',
      P.info?.ai === 'ok' && P.info.tugasAi ? `<div class="pps-nota biru">${ikon.info}<div>${P.info.tugasAi} tugas tidak terdapat dalam Jadual 1 dan disemak oleh AI; ${P.info.bilAi} cadangan bertanda <b style="color:var(--violet)">AI</b>. Hanya teks tugas dihantar kepada AI, bukan nama guru.</div></div>` : '',
      P.info?.bilLengkap ? `<div class="pps-nota biru">${ikon.info}<div>${P.info.bilLengkap} PPS bertanda <b style="color:#0f766e">PELENGKAP</b> ditambah supaya setiap aspek mempunyai sekurang-kurangnya ${MIN} PPS. Mereka dipilih daripada guru yang memegang tugas dalam standard yang sama, kemudian ahli SLT, dengan beban tugas paling rendah didahulukan. Semak sebelum simpan.</div></div>` : '',
    ].join('');
    const bar = P.ubah ? `<div class="pps-simpan"><span>Agihan belum disimpan${d.namaFail ? ` · daripada ${E(d.namaFail)}` : ''}</span><div style="display:flex;gap:8px"><button type="button" class="btn btn-ghost" data-pps-buang-draf>Buang</button><button type="button" class="btn btn-pri" data-pps-simpan${P.sibuk ? ' disabled' : ''}>${P.sibuk === 'simpan' ? 'Menyimpan…' : 'Simpan agihan'}</button></div></div>`
      : `<div style="font-size:12px;color:var(--t3)">Disimpan${d.namaOleh ? ` oleh ${E(d.namaOleh)}` : ''}${d.t ? ` pada ${new Date(d.t).toLocaleString('ms-MY', { dateStyle: 'medium', timeStyle: 'short' })}` : ''}${d.namaFail ? ` · fail ${E(d.namaFail)}` : ''}. ${P.sahPadam ? `<b>Padam agihan ini?</b> <button type="button" class="pps-tambah" data-pps-padam-ya style="color:var(--danger);border-color:var(--danger)">Ya, padam</button> <button type="button" class="pps-tambah" data-pps-padam-batal>Batal</button>` : '<button type="button" class="pps-tambah" data-pps-padam>Padam agihan</button>'}</div>`;
    const tab = `<div class="pps-tab" role="tablist">${[['aspek', 'Ikut aspek'], ['guru', 'Ikut staf'], ['pencerap', 'Standard 4']].map(([k, l]) => `<button type="button" role="tab" aria-selected="${P.mod === k}" data-pps-mod="${k}">${l}</button>`).join('')}</div>`;
    const calonAda = P.aspek.some((a) => (d.agihan[a.kod] || []).length < MIN && calonPelengkap(d, a.kod).length);
    const semua = P.mod === 'aspek' ? `<div class="pps-semua"><button type="button" class="pps-tambah" data-pps-semua="1">Buka semua</button><button type="button" class="pps-tambah" data-pps-semua="0">Tutup semua</button><button type="button" class="pps-tambah" data-pps-semua="x">Buka yang kurang ${MIN} PPS</button>${calonAda ? `<button type="button" class="pps-tambah" data-pps-lengkap style="border-style:solid;border-color:#0f766e;color:#0f766e">Lengkapkan minimum ${MIN} PPS</button>` : ''}</div>` : '';
    const isi = P.mod === 'guru' ? paparGuru() : P.mod === 'pencerap' ? paparPencerap() : paparAspek();
    return `<div class="pps">${hero}${ralat}${ganti}${bar}${stat}${nota}${paparPematuhan(d)}<div style="display:flex;flex-wrap:wrap;gap:10px;align-items:center;justify-content:space-between">${tab}${semua}</div>${isi}</div>`;
  };

  addEventListener('beforeunload', (e) => { if (P.ubah) { e.preventDefault(); e.returnValue = ''; } });

  window.bindPPS = function () {
    const root = document.querySelector('.pps'); if (!root) return;
    const input = root.querySelector('[data-pps-input]');
    const buka = () => input?.click();
    root.querySelector('[data-pps-fail]')?.addEventListener('click', buka);
    input?.addEventListener('change', () => analisis(input.files[0]));
    const drop = root.querySelector('[data-pps-drop]');
    if (drop) {
      drop.addEventListener('click', buka);
      drop.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); buka(); } });
      drop.addEventListener('dragover', (e) => { e.preventDefault(); drop.classList.add('atas'); });
      drop.addEventListener('dragleave', () => drop.classList.remove('atas'));
      drop.addEventListener('drop', (e) => { e.preventDefault(); drop.classList.remove('atas'); analisis(e.dataTransfer.files[0]); });
    }
    root.querySelector('[data-pps-templat]')?.addEventListener('click', templat);
    root.querySelector('[data-pps-sistem]')?.addEventListener('click', bukaSistem);
    root.querySelector('[data-pps-sis-batal]')?.addEventListener('click', () => { P.sistem = null; segar(); });
    root.querySelectorAll('[data-pps-sis-tugas]').forEach((i) => i.addEventListener('input', () => { P.sistem.guru[+i.dataset.ppsSisTugas].tugas = i.value; }));
    root.querySelector('[data-pps-sis-analisis]')?.addEventListener('click', () => analisis({ name: 'Senarai guru SK@S', senarai: P.sistem.guru.map((g) => ({ nama: g.nama, jawatan: [g.jawatan, g.tugas.trim()].filter(Boolean).join('; ') })) }));
    const sisCari = root.querySelector('[data-pps-sis-cari]');
    sisCari?.addEventListener('input', () => { P.sistem.cari = sisCari.value; const pos = sisCari.selectionStart; segar(); const c2 = document.querySelector('[data-pps-sis-cari]'); if (c2) { c2.focus(); c2.setSelectionRange(pos, pos); } });
    root.querySelector('[data-pps-eksport]')?.addEventListener('click', eksport);
    root.querySelector('[data-pps-simpan]')?.addEventListener('click', simpan);
    root.querySelector('[data-pps-ganti]')?.addEventListener('click', () => { const f = P.sahGanti; P.ubah = false; analisis(f); });
    root.querySelector('[data-pps-batal-ganti]')?.addEventListener('click', () => { P.sahGanti = null; segar(); });
    root.querySelector('[data-pps-buang-draf]')?.addEventListener('click', () => { P.dimuat = false; P.ubah = false; P.info = null; P.data = null; segar(); });
    root.querySelector('[data-pps-padam]')?.addEventListener('click', () => { P.sahPadam = true; segar(); });
    root.querySelector('[data-pps-padam-batal]')?.addEventListener('click', () => { P.sahPadam = false; segar(); });
    root.querySelector('[data-pps-padam-ya]')?.addEventListener('click', padam);
    root.querySelectorAll('[data-pps-mod]').forEach((b) => b.addEventListener('click', () => { P.mod = b.dataset.ppsMod; P.tambah = null; P.ubahMp = null; segar(); }));
    root.querySelectorAll('[data-pps-tambah]').forEach((b) => b.addEventListener('click', () => { P.tambah = b.dataset.ppsTambah || null; segar(); setTimeout(() => document.querySelector(SENARAI[P.tambah] ? '[data-pps-kp-mp]' : `[data-pps-pilih="${P.tambah}"]`)?.focus(), 0); }));
    root.querySelectorAll('[data-pps-pilih]').forEach((s) => s.addEventListener('change', () => {
      if (!s.value) return;
      (P.data.agihan[s.dataset.ppsPilih] ||= []).push({ guru: s.value, sumber: 'manual', sebab: '' });
      P.tambah = null; P.ubah = true; segar();
    }));
    root.querySelectorAll('[data-pps-buang]').forEach((b) => b.addEventListener('click', () => {
      const [kod, id] = b.dataset.ppsBuang.split('|');
      P.data.agihan[kod] = (P.data.agihan[kod] || []).filter((t) => t.guru !== id); P.ubah = true; segar();
    }));
    // Senarai unit: kunci "kumpulan|guru|indeks unit"
    const unitGuru = (kk, id) => { for (const k of kodKump(kk)) { const t = (P.data.agihan[k] || []).find((x) => x.guru === id); if (t) return pecahUnit(t.mp); } return []; };
    const setUnit = (kk, id, u) => kodKump(kk).forEach((k) => (P.data.agihan[k] || []).forEach((t) => { if (t.guru === id) { if (u.length) t.mp = u.join(' / '); else delete t.mp; } }));
    const buangGuru = (kk, id) => kodKump(kk).forEach((k) => { P.data.agihan[k] = (P.data.agihan[k] || []).filter((t) => t.guru !== id); });
    const bersih = (v) => v.trim().replace(/\s*\/\s*/g, ' - ').toUpperCase().slice(0, 80);
    root.querySelectorAll('[data-pps-mp-ubah]').forEach((b) => b.addEventListener('click', () => { P.ubahMp = b.dataset.ppsMpUbah; segar(); setTimeout(() => document.querySelector('[data-pps-mp-input]')?.focus(), 0); }));
    root.querySelector('[data-pps-mp-batal]')?.addEventListener('click', () => { P.ubahMp = null; segar(); });
    const mpIn = root.querySelector('[data-pps-mp-input]');
    const mpSimpan = () => {
      const [kk, id, i] = mpIn.dataset.ppsMpInput.split('|'), u = unitGuru(kk, id), v = bersih(mpIn.value);
      if (v) u[+i] = v; else u.splice(+i, 1);
      setUnit(kk, id, u.filter(Boolean)); P.ubahMp = null; P.ubah = true; segar();
    };
    root.querySelector('[data-pps-mp-simpan]')?.addEventListener('click', mpSimpan);
    mpIn?.addEventListener('keydown', (e) => { if (e.key === 'Enter') mpSimpan(); if (e.key === 'Escape') { P.ubahMp = null; segar(); } });
    root.querySelectorAll('[data-pps-kp-buang]').forEach((b) => b.addEventListener('click', () => {
      const [kk, id, i] = b.dataset.ppsKpBuang.split('|'), u = unitGuru(kk, id);
      u.splice(+i, 1);
      u.length ? setUnit(kk, id, u) : buangGuru(kk, id); P.ubah = true; segar();
    }));
    root.querySelector('[data-pps-kp-tambah]')?.addEventListener('click', (e) => {
      const kk = e.currentTarget.dataset.ppsKpTambah, id = root.querySelector('[data-pps-kp-guru]').value, mp = bersih(root.querySelector('[data-pps-kp-mp]').value);
      if (!id) return root.querySelector('[data-pps-kp-guru]').focus();
      const ada = kodKump(kk).some((k) => (P.data.agihan[k] || []).some((t) => t.guru === id));
      if (ada) { const u = unitGuru(kk, id); if (mp && !u.includes(mp)) setUnit(kk, id, [...u, mp]); }
      else kodKump(kk).forEach((k) => (P.data.agihan[k] ||= []).push({ guru: id, sumber: 'manual', sebab: '', ...(mp ? { mp } : {}) }));
      P.tambah = null; P.ubah = true; segar();
    });
    root.querySelectorAll('[data-pps-lantik]').forEach((b) => b.addEventListener('click', () => {
      const [kod, id] = b.dataset.ppsLantik.split('|'), c = calonPelengkap(P.data, kod).find((x) => x.g.id === id);
      if (c) { (P.data.agihan[kod] ||= []).push({ guru: id, sumber: 'lengkap', sebab: c.sebab }); P.ubah = true; segar(); }
    }));
    root.querySelector('[data-pps-lengkap]')?.addEventListener('click', () => { const n = lengkapkan(P.data); if (n) { P.info = { ...(P.info || {}), bilLengkap: n }; P.ubah = true; } segar(); });
    root.querySelectorAll('[data-pps-std]').forEach((b) => b.addEventListener('click', () => { P.std = b.dataset.ppsStd; P.tambah = null; P.ubahMp = null; segar(); }));
    root.querySelectorAll('[data-pps-buka]').forEach((el) => el.addEventListener('toggle', () => { el.open ? P.buka.add(el.dataset.ppsBuka) : P.buka.delete(el.dataset.ppsBuka); }));
    root.querySelectorAll('[data-pps-semua]').forEach((b) => b.addEventListener('click', () => {
      const m = b.dataset.ppsSemua, el = [...root.querySelectorAll('[data-pps-buka]')];
      P.buka = new Set(m === '1' ? el.map((x) => x.dataset.ppsBuka) : m === 'x' ? el.filter((x) => x.querySelector('.b.x, .b.k')).map((x) => x.dataset.ppsBuka) : []);
      segar();
    }));
    root.querySelectorAll('[data-pps-s4]').forEach((b) => b.addEventListener('click', () => {
      const [k, v] = b.dataset.ppsS4.split('|');
      if (k === 'peringkat') P.data.peringkat = v; else P.data.besar = v === '1';
      P.data.pencerap = cadangPencerap(P.data); P.ubah = true; segar();
    }));
    root.querySelector('[data-pps-s4-guna]')?.addEventListener('click', () => { P.data.pencerap = cadangPencerap(P.data); P.ubah = true; segar(); });
    root.querySelectorAll('[data-pps-pencerap]').forEach((c) => c.addEventListener('change', () => {
      const id = c.dataset.ppsPencerap, s = new Set(P.data.pencerap);
      c.checked ? s.add(id) : s.delete(id); P.data.pencerap = [...s]; P.ubah = true; segar();
    }));
    const cari = root.querySelector('[data-pps-cari]');
    cari?.addEventListener('input', () => { P.cari = cari.value; const pos = cari.selectionStart; segar(); const c2 = document.querySelector('[data-pps-cari]'); if (c2) { c2.focus(); c2.setSelectionRange(pos, pos); } });
  };
  /* ── Pemantauan Admin PPD (baca sahaja) ──────────────────────────────
     Semua sekolah: status agihan, aspek kurang 3 PPS, semakan pematuhan. Klik sekolah untuk lihat agihan tanpa ubah. */
  const Q = { dimuat: false, memuat: false, sekolah: [], ralat: '', cari: '', tapis: 'semua' };
  async function muatPantau() {
    if (Q.memuat) return;
    Q.memuat = true;
    try {
      const r = await fetch('/api/skas/pps?mod=pantau', { cache: 'no-store' });
      const j = await r.json();
      if (!r.ok) throw new Error(j.ralat || 'Gagal memuatkan agihan sekolah.');
      Q.sekolah = j.sekolah; P.aspek = j.aspek || []; Q.ralat = '';
    } catch (e) { Q.ralat = e.message; }
    Q.dimuat = true; Q.memuat = false; segar();
  }
  function ringkasSekolah(x) {
    if (!x.agihan) return { status: 'belum' };
    const d = x.agihan, prev = P.lihat; P.lihat = x; // konteks sekolah untuk semakan Standard 4
    const s = pematuhan(d); P.lihat = prev;
    const kurang = bilKurang(d).length, lulus = s.filter((y) => y.ok).length, gagal = s.filter((y) => y.ok === false).length;
    return { status: gagal ? 'perhatian' : 'lengkap', kurang, lulus, jumlah: s.length, staf: d.guru.length, pps: new Set(Object.values(d.agihan).flat().map((t) => t.guru)).size, pencerap: d.pencerap.length, t: d.t, oleh: d.namaOleh };
  }
  function paparSenaraiPantau() {
    const baris = Q.sekolah.map((x) => ({ x, r: ringkasSekolah(x) }));
    const bil = { semua: baris.length, belum: baris.filter((b) => b.r.status === 'belum').length, perhatian: baris.filter((b) => b.r.status === 'perhatian').length, lengkap: baris.filter((b) => b.r.status === 'lengkap').length };
    const q = Q.cari.trim().toUpperCase();
    const tapis = baris.filter((b) => (Q.tapis === 'semua' || b.r.status === Q.tapis) && (!q || b.x.nama.toUpperCase().includes(q) || b.x.kod.includes(q)))
      .sort((a, b) => ({ perhatian: 0, lengkap: 1, belum: 2 }[a.r.status] - { perhatian: 0, lengkap: 1, belum: 2 }[b.r.status]) || a.x.nama.localeCompare(b.x.nama, 'ms'));
    const lencana = (r) => r.status === 'belum' ? '<span class="pps-lencana t">Belum disimpan</span>' : r.status === 'perhatian' ? '<span class="pps-lencana k">Perlu perhatian</span>' : '<span class="pps-lencana ok">✓ Lengkap</span>';
    const tarikh = (t) => t ? new Date(t).toLocaleDateString('ms-MY', { day: 'numeric', month: 'short', year: 'numeric' }) : '–';
    const disimpan = bil.semua - bil.belum;
    return `<div class="pps-hero"><h2>Agihan PPS Sekolah</h2>
        <p>Pemantauan agihan Pasukan Pelaksana Standard (PPS) yang ditetapkan oleh setiap sekolah. Paparan ini <b>baca sahaja</b>: agihan ditetapkan dan dikemas kini oleh Pentadbir SK@S sekolah (JK SKPM).</p>
        <span class="pps-rujuk">${ikon.buku} Panduan Pelaksanaan SKPM Kualiti@Sekolah 2026 · perkara 5(a) dan Jadual 1</span></div>
      <div class="pps-stat">
        <div class="pps-kad"><small>Sekolah menyimpan agihan</small><b>${disimpan}<span style="font-size:15px;color:var(--t3)"> / ${bil.semua}</span></b><div class="pps-bar"><i style="width:${bil.semua ? Math.round((disimpan / bil.semua) * 100) : 0}%"></i></div></div>
        <div class="pps-kad"><small>Lengkap</small><b style="color:var(--ok)">${bil.lengkap}</b><em>Semua semakan pematuhan dipenuhi</em></div>
        <div class="pps-kad"><small>Perlu perhatian</small><b style="color:#b45309">${bil.perhatian}</b><em>Ada semakan belum dipenuhi</em></div>
        <div class="pps-kad"><small>Belum disimpan</small><b style="color:var(--t2)">${bil.belum}</b><em>Belum menetapkan PPS</em></div></div>
      <section class="pps-kad"><div class="pps-std-hd"><div class="pps-tab" role="tablist">${[['semua', 'Semua'], ['belum', 'Belum disimpan'], ['perhatian', 'Perlu perhatian'], ['lengkap', 'Lengkap']].map(([k, l]) => `<button type="button" role="tab" aria-selected="${Q.tapis === k}" data-pps-tapis="${k}">${l} (${bil[k]})</button>`).join('')}</div>
        <input class="pps-cari" type="search" placeholder="Cari sekolah atau kod" value="${E(Q.cari)}" data-pps-pantau-cari aria-label="Cari sekolah"></div>
      <div class="pps-skrol"><table class="pps-jad"><thead><tr><th>Sekolah</th><th>Status</th><th>Pematuhan</th><th>Aspek kurang ${MIN} PPS</th><th>PPS / staf</th><th>Pencerap</th><th>Dikemas kini</th></tr></thead><tbody>
      ${tapis.map(({ x, r }) => `<tr${x.agihan ? ` class="klik" tabindex="0" data-pps-lihat="${x.kod}" aria-label="Lihat agihan ${E(x.nama)}"` : ''}><td class="n">${E(x.nama)}<br><span style="font-weight:500;color:var(--t3);font-size:11.5px">${E(x.kod)}</span></td><td>${lencana(r)}</td>
        ${r.status === 'belum' ? '<td colspan="5" style="color:var(--t3)">Sekolah belum menyimpan agihan PPS.</td>' : `<td><b>${r.lulus}/${r.jumlah}</b></td><td>${r.kurang ? `<span style="color:#b45309;font-weight:700">${r.kurang}</span>` : '<span style="color:var(--ok);font-weight:700">0</span>'}</td><td>${r.pps} / ${r.staf}</td><td>${r.pencerap}</td><td class="j">${tarikh(r.t)}${r.oleh ? `<br><span style="font-size:11.5px;color:var(--t3)">${E(r.oleh)}</span>` : ''}</td>`}</tr>`).join('') || '<tr><td colspan="7" style="text-align:center;color:var(--t3)">Tiada sekolah.</td></tr>'}
      </tbody></table></div></section>`;
  }
  function paparLihat() {
    const d = P.data, x = P.lihat;
    const semua = P.mod === 'aspek' ? `<div class="pps-semua"><button type="button" class="pps-tambah" data-pps-semua="1">Buka semua</button><button type="button" class="pps-tambah" data-pps-semua="0">Tutup semua</button><button type="button" class="pps-tambah" data-pps-semua="x">Buka yang kurang ${MIN} PPS</button></div>` : '';
    const tab = `<div class="pps-tab" role="tablist">${[['aspek', 'Ikut aspek'], ['guru', 'Ikut staf'], ['pencerap', 'Standard 4']].map(([k, l]) => `<button type="button" role="tab" aria-selected="${P.mod === k}" data-pps-mod="${k}">${l}</button>`).join('')}</div>`;
    const isi = P.mod === 'guru' ? paparGuru() : P.mod === 'pencerap' ? paparPencerap() : paparAspek();
    return `<div class="pps-pantau-hd"><button type="button" class="pps-balik" data-pps-balik>← Semua sekolah</button><span class="pps-lencana t">Baca sahaja</span></div>
      <div class="pps-hero" style="padding:18px 22px"><h2>${E(x.nama)} <span style="font-weight:600;opacity:.7;font-size:15px">${E(x.kod)}</span></h2>
        <p>Agihan PPS ${d.tahun}${d.namaOleh ? ` · disimpan oleh ${E(d.namaOleh)}` : ''}${d.t ? ` pada ${new Date(d.t).toLocaleString('ms-MY', { dateStyle: 'medium', timeStyle: 'short' })}` : ''} · ${d.guru.length} staf dalam senarai</p></div>
      ${paparPematuhan(d)}<div style="display:flex;flex-wrap:wrap;gap:10px;align-items:center;justify-content:space-between">${tab}${semua}</div>${isi}`;
  }
  window.resetPPSPantau = () => { Q.dimuat = false; P.lihat = null; P.data = null; };
  window.viewPPSPantau = function () {
    if (!Q.dimuat) { setTimeout(muatPantau, 0); return '<div class="pps"><div class="pps-kad pps-muat"><span class="pps-pusing"></span>Memuatkan agihan PPS sekolah…</div></div>'; }
    if (Q.ralat) return `<div class="pps"><div class="pps-nota merah" role="alert">${ikon.amaran}<div>${E(Q.ralat)}</div></div></div>`;
    return `<div class="pps baca">${P.baca && P.lihat ? paparLihat() : paparSenaraiPantau()}</div>`;
  };
  window.bindPPSPantau = function () {
    const root = document.querySelector('.pps'); if (!root) return;
    if (P.baca && P.lihat) {
      window.bindPPS(); // tab, pil standard, buka/tutup aspek (kawalan ubah tidak dipaparkan)
      root.querySelector('[data-pps-balik]')?.addEventListener('click', () => { P.lihat = null; P.data = null; segar(); });
      return;
    }
    const lihat = (kod) => {
      const x = Q.sekolah.find((y) => y.kod === kod); if (!x?.agihan) return;
      Object.assign(P, { baca: true, lihat: x, data: JSON.parse(JSON.stringify(x.agihan)), ubah: false, info: null, buka: new Set(), std: '1', mod: 'aspek', tambah: null, ubahMp: null, cari: '' });
      segar(); scrollTo({ top: 0 });
    };
    root.querySelectorAll('[data-pps-lihat]').forEach((tr) => {
      tr.addEventListener('click', () => lihat(tr.dataset.ppsLihat));
      tr.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); lihat(tr.dataset.ppsLihat); } });
    });
    root.querySelectorAll('[data-pps-tapis]').forEach((b) => b.addEventListener('click', () => { Q.tapis = b.dataset.ppsTapis; segar(); }));
    const c = root.querySelector('[data-pps-pantau-cari]');
    c?.addEventListener('input', () => { Q.cari = c.value; const pos = c.selectionStart; segar(); const c2 = document.querySelector('[data-pps-pantau-cari]'); if (c2) { c2.focus(); c2.setSelectionRange(pos, pos); } });
  };
})();
