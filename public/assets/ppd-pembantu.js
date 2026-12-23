/* Pembantu AI Portal PPD Dalat: butang terapung + panel perbualan.
   Soalan dihantar ke /api/ai/pembantu; AI membaca data portal melalui alat di pelayan (mengikut skop peranan pengguna).
   Tindakan yang dicadangkan AI (peringatan pengisian markah) hanya dilaksanakan selepas pengguna menekan "Hantar".
   Pembantu juga membimbing penggunaan setiap aplikasi (panduan langkah demi langkah mengikut peranan) dan boleh
   memaparkan butang pautan ke halaman berkaitan. Ia tidak berkongsi maklumat sensitif (ditapis juga di pelayan). */
(function () {
  // Peranan aktif (pelayan hanya menggunakannya untuk MENGECILKAN skop data, bukan membesarkan)
  const tahapAktif = () => { try { const x = window.PPDAuth && PPDAuth.session(); return x ? x.level : undefined; } catch { return undefined; } };
  if (window.PPDPembantu || !window.PPDAuth || !PPDAuth.session()) return;
  const esc = PPDAuth.esc;
  const css = document.createElement('style');
  css.textContent = `
.pb-btn{position:fixed;right:max(18px,env(safe-area-inset-right,0px));bottom:max(18px,env(safe-area-inset-bottom,0px));z-index:65;display:inline-flex;align-items:center;gap:9px;height:50px;padding:0 18px 0 14px;border:0;border-radius:999px;cursor:pointer;color:#fff;font:700 13.5px/1 'Public Sans',system-ui,sans-serif;background:linear-gradient(135deg,#13406e,#0b2a4a);box-shadow:0 10px 28px rgba(7,28,51,.35),inset 0 0 0 1px rgba(229,192,102,.55);transition:transform .18s}
.pb-btn:hover{transform:translateY(-2px)}
.pb-btn:focus-visible,.pb-x:focus-visible,.pb-hantar:focus-visible{outline:3px solid #c8962a;outline-offset:2px}
.pb-btn svg{width:20px;height:20px;fill:none;stroke:#f3d68a;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
.pb-panel{position:fixed;right:max(18px,env(safe-area-inset-right,0px));bottom:max(18px,env(safe-area-inset-bottom,0px));z-index:901;width:min(420px,calc(100vw - 24px));height:min(620px,calc(100dvh - 36px));display:flex;flex-direction:column;background:#fff;border:1px solid #e2e8f0;border-radius:18px;box-shadow:0 28px 70px rgba(2,12,27,.38);overflow:hidden;font:14px/1.55 'Public Sans',system-ui,sans-serif;color:#1a2433}
.pb-kepala{display:flex;align-items:center;gap:10px;padding:14px 16px;color:#fff;background:radial-gradient(90% 140% at 100% 0%,rgba(229,192,102,.25),transparent 60%),linear-gradient(150deg,#0b2a4a,#071c33)}
.pb-kepala b{display:block;font-size:14.5px}.pb-kepala small{display:block;font-size:11.5px;color:#c3d0df}
.pb-x{margin-left:auto;width:34px;height:34px;border:0;border-radius:10px;background:rgba(255,255,255,.12);color:#fff;cursor:pointer;font-size:18px;line-height:1}
.pb-log{flex:1;overflow-y:auto;padding:14px;display:flex;flex-direction:column;gap:10px;background:#f6f8fb}
.pb-m{max-width:88%;padding:10px 13px;border-radius:14px;white-space:pre-wrap;overflow-wrap:anywhere;font-size:13.5px}
.pb-m.saya{align-self:flex-end;background:#13406e;color:#fff;border-bottom-right-radius:4px}
.pb-m.ai{align-self:flex-start;background:#fff;border:1px solid #e2e8f0;border-bottom-left-radius:4px}
.pb-m.info{align-self:flex-start;background:#fbf3e1;color:#7a5410;border:1px solid #e5c066}
.pb-m.ralat{align-self:flex-start;background:#fdecea;color:#8a1c12;border:1px solid #f3c2bc}
.pb-fikir{align-self:flex-start;color:#6b7686;font-size:12.5px;padding:4px 6px}
.pb-cadang{align-self:stretch;background:#fbf3e1;border:1px solid #ecd9a6;border-radius:14px;padding:12px 13px;font-size:13px}
.pb-cadang b{display:block;margin-bottom:6px}.pb-cadang ul{margin:0 0 10px 18px;padding:0}.pb-cadang li{margin:2px 0}
.pb-cadang button{border:0;border-radius:8px;padding:8px 14px;font:700 12.5px/1 inherit;cursor:pointer;margin-right:8px}
.pb-ya{background:#0b2a4a;color:#fff}.pb-tak{background:#fff;color:#475467;box-shadow:inset 0 0 0 1px #e2e8f0}
.pb-pautan{align-self:flex-start;display:flex;flex-wrap:wrap;gap:6px}
.pb-pautan a{display:inline-flex;align-items:center;gap:6px;text-decoration:none;background:#0b2a4a;color:#fff;border-radius:999px;padding:8px 14px;font:700 12.5px/1.2 inherit}
.pb-pautan a:hover{background:#13406e}.pb-pautan a:focus-visible{outline:3px solid #c8962a;outline-offset:2px}
.pb-cth{display:flex;flex-wrap:wrap;gap:6px}
.pb-cth button{border:1px solid #e2e8f0;background:#fff;border-radius:999px;padding:7px 12px;font:600 12.5px/1.2 inherit;color:#13406e;cursor:pointer;text-align:left}
.pb-cth button:hover{border-color:#13406e;background:#e6eef7}
.pb-borang{display:flex;gap:8px;padding:12px;border-top:1px solid #e2e8f0;background:#fff}
.pb-borang textarea{flex:1;min-height:44px;max-height:120px;resize:none;border:1px solid #e2e8f0;border-radius:12px;padding:10px 12px;font:inherit;font-size:16px;color:inherit}
.pb-borang textarea:focus{outline:2px solid #c8962a;border-color:#c8962a}
.pb-hantar{width:46px;border:0;border-radius:12px;background:#0b2a4a;color:#fff;cursor:pointer}.pb-hantar:disabled{opacity:.5;cursor:default}
.pb-hantar svg{width:18px;height:18px;fill:none;stroke:currentColor;stroke-width:2.2;stroke-linecap:round;stroke-linejoin:round}
.pb-lampir{width:44px;border:1px solid #e2e8f0;border-radius:12px;background:#fff;color:#13406e;cursor:pointer;display:grid;place-items:center}
.pb-lampir:hover{background:#e6eef7}.pb-lampir:focus-visible{outline:3px solid #c8962a;outline-offset:2px}
.pb-lampir svg{width:19px;height:19px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
.pb-pratonton{display:flex;align-items:center;gap:10px;padding:10px 12px 0;background:#fff}
.pb-pratonton img{height:56px;max-width:120px;object-fit:cover;border-radius:8px;border:1px solid #e2e8f0}
.pb-pratonton span{flex:1;font-size:12px;color:#475467}
.pb-pratonton button{border:0;background:#f2f4f7;border-radius:8px;width:36px;height:36px;cursor:pointer;font-size:16px;color:#475467}
.pb-m.saya img{display:block;max-width:100%;max-height:160px;border-radius:8px;margin-bottom:6px}
.pb-panel.seret{outline:3px dashed #c8962a;outline-offset:-6px}
.pb-nota{font-size:11px;color:#6b7686;padding:0 14px 10px;background:#fff}
@media (max-width:560px){.pb-btn span{display:none}.pb-btn{width:50px;padding:0;justify-content:center}
/* Ruang di hujung halaman supaya butang terapung tidak menutup butang terakhir borang */
body{padding-bottom:max(84px,env(safe-area-inset-bottom,0px))}
/* Sembunyikan butang semasa menaip di telefon supaya tidak menutup medan */
body:has(input:focus,textarea:focus,select:focus) .pb-btn:not(:focus){display:none}}
/* Analisis PPK: data yang dihantar oleh alat yang dijalankan di pelayar */
.pb-jejak{align-self:stretch;font-size:12px;background:#f7f9fc;border:1px solid #e2e8f0;border-radius:10px;padding:7px 10px}
.pb-jejak summary{cursor:pointer;font-weight:600;color:#344054}
.pb-jejak ol{margin:6px 0 0;padding-left:18px}
.pb-jejak pre{margin:3px 0 6px;max-height:150px;overflow:auto;background:#fff;border:1px solid #e4e7ec;border-radius:6px;padding:6px;font:10.5px/1.4 ui-monospace,Consolas,monospace;white-space:pre-wrap}
.pb-mb{align-self:flex-start;display:flex;flex-wrap:wrap;align-items:center;gap:6px;margin:-4px 0 2px;font-size:12px;color:#5b6b7f}
.pb-mb>button{display:inline-grid;place-items:center;min-width:36px;min-height:32px;border:1px solid #e2e8f0;background:#fff;color:#5b6b7f;border-radius:8px;cursor:pointer;line-height:1}
.pb-mb>button:hover{background:#f1f5f9}.pb-mb>button:focus-visible,.pb-mb-borang :focus-visible{outline:3px solid #c8962a;outline-offset:2px}
.pb-mb>button[aria-pressed=true]{background:#e8eef6;border-color:#13406e;color:#13406e}
.pb-mb-borang{align-self:stretch;display:flex;flex-direction:column;gap:6px;background:#fff;border:1px solid #e2e8f0;border-radius:12px;padding:10px;font-size:13px}
.pb-mb-borang fieldset{border:0;margin:0;padding:0;display:flex;flex-wrap:wrap;gap:6px}
.pb-mb-borang legend{font-weight:600;margin-bottom:4px}
.pb-mb-borang label.pil{display:inline-flex;align-items:center;gap:4px;border:1px solid #e2e8f0;border-radius:999px;padding:4px 10px;cursor:pointer}
.pb-mb-borang textarea{font:inherit;font-size:16px;border:1px solid #cbd5e1;border-radius:8px;padding:6px 8px;min-height:52px;resize:vertical}
@media (pointer:fine){.pb-mb-borang textarea{font-size:13px}}
.pb-mb-borang .tb{display:flex;gap:6px;justify-content:flex-end}
.pb-mb-borang .tb button{border-radius:8px;padding:6px 12px;font:600 13px inherit;cursor:pointer;border:1px solid #cbd5e1;background:#fff}
.pb-mb-borang .tb button.utama{background:#13406e;border-color:#13406e;color:#fff}
.pb-draf{align-self:flex-start;border:1px solid #1e40af;background:#fff;color:#1e40af;border-radius:10px;padding:8px 12px;font:600 13px/1.2 inherit;cursor:pointer}
.pb-sah{display:flex;gap:8px;margin-top:8px;flex-wrap:wrap}.pb-sah button{border-radius:8px;padding:6px 12px;font:600 13px/1.2 inherit;cursor:pointer;border:1px solid #1e40af}
.pb-sah button[data-ya]{background:#1e40af;color:#fff}.pb-sah button[data-tidak]{background:#fff;color:#1e40af}.pb-sah button:focus-visible{outline:3px solid #c8962a;outline-offset:2px}
.pb-draf:hover{background:#eef2ff}.pb-draf:focus-visible{outline:3px solid #c8962a;outline-offset:2px}
@media print{.pb-btn,.pb-panel{display:none!important}}
@media (prefers-reduced-motion:reduce){.pb-btn{transition:none}.pb-btn:hover{transform:none}}`;
  document.head.appendChild(css);

  const IKON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3l1.8 4.6L18 9l-4.2 1.4L12 15l-1.8-4.6L6 9l4.2-1.4z"/><path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z"/></svg>';
  const btn = document.createElement('button');
  btn.type = 'button'; btn.className = 'pb-btn'; btn.setAttribute('aria-haspopup', 'dialog');
  btn.innerHTML = IKON + '<span>Tanya Pembantu</span>';
  btn.setAttribute('aria-label', 'Buka Pembantu AI');
  btn.title = 'Bimbingan cara menggunakan portal';
  document.body.appendChild(btn);

  let panel = null, sibuk = false, gambar = null; // gambar: { media_type, data, url }
  // Kecilkan tangkapan skrin (sisi terpanjang 1600px, JPEG) supaya cepat dihantar; tiada apa disimpan
  function sediaGambar(fail) {
    return new Promise((ok, gagal) => {
      if (!fail || !/^image\//.test(fail.type)) return gagal(new Error('Hanya fail gambar (PNG atau JPEG) diterima.'));
      if (fail.size > 15 * 1024 * 1024) return gagal(new Error('Gambar terlalu besar (maksimum 15 MB).'));
      const url = URL.createObjectURL(fail), img = new Image();
      img.onload = () => {
        const k = Math.min(1, 1600 / Math.max(img.width, img.height));
        const c = document.createElement('canvas');
        c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
        const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(img, 0, 0, c.width, c.height);
        URL.revokeObjectURL(url);
        const durl = c.toDataURL('image/jpeg', 0.85);
        ok({ media_type: 'image/jpeg', data: durl.split(',')[1], url: durl });
      };
      img.onerror = () => { URL.revokeObjectURL(url); gagal(new Error('Gambar tidak dapat dibaca.')); };
      img.src = url;
    });
  }
  async function lampir(fail) {
    try { gambar = await sediaGambar(fail); paparPratonton(); fokus(panel.querySelector('textarea')); }
    catch (e) { tambah(esc(e.message), 'pb-m ralat'); }
  }
  function paparPratonton() {
    let p = panel.querySelector('.pb-pratonton');
    if (!gambar) { if (p) p.remove(); return; }
    if (!p) { p = document.createElement('div'); p.className = 'pb-pratonton'; panel.querySelector('.pb-borang').before(p); }
    p.innerHTML = `<img src="${gambar.url}" alt="Tangkapan skrin dilampirkan"><span>Tangkapan skrin dilampirkan. Taip soalan anda atau terus hantar.</span><button type="button" aria-label="Buang gambar">×</button>`;
    p.querySelector('button').onclick = () => { gambar = null; paparPratonton(); };
  }
  const perbualan = []; // {role, content}
  // Contoh soalan mengikut jenis pengguna: pegawai PPD, admin, atau guru/sekolah
  // Soalan khusus aplikasi yang sedang dibuka didahulukan
  const CONTOH_APP = [
    [/^\/skas/, ['Cara rekod pencapaian dengan Semak Pencapaian', 'Apa beza 5.4.1 dan 5.4.2?']],
    [/^\/spm/, ['Bagaimana nak isi markah murid?', 'Cara muat naik markah guna Excel']],
    [/^\/e-fasiliti/, ['Bagaimana nak lapor kerosakan fasiliti?', 'Cara sahkan kerja pembaikan siap']],
    // Dinilai semasa panel dibuka: jambatan Analisis PPK hanya wujud selepas aplikasi dimuatkan
    [/^\/ppk/, () => window.PPDEjenPpk?.ringkas?.().sedia
      ? ['Sekolah mana paling memerlukan latihan, dan dalam domain apa?', 'Kami hanya mampu melatih 150 guru tahun ini. Ambang apa yang sesuai?', 'Cara rancang latihan dalam Latihan Saya']
      : ['Cara rancang latihan dalam Latihan Saya', 'Kenapa latihan saya dipulangkan?']],
    [/^\/laporan/, ['Cara cetak atau simpan laporan PDF']],
  ];
  function contoh() {
    let app = (CONTOH_APP.find(([re]) => re.test(location.pathname)) || [, []])[1];
    if (typeof app === 'function') app = app();
    return [...new Set([...app, ...contohPeranan()])].slice(0, 5);
  }
  function contohPeranan() {
    const u = PPDAuth.session(), lv = tahapAktif();
    const org = u && PPDAuth.orgByKod ? (PPDAuth.orgByKod(u.kodSekolah) || {}) : {};
    if (lv === 'pengguna' && org.jenis === 'Pejabat') return ['Bagaimana nak mula isi borang MyKeberhasilan PBPPP?', 'Siapa PYD seliaan saya dan apa yang perlu saya buat?', 'Cara rekod latihan dalam Analisis PPK', 'Bagaimana nak lapor kerosakan fasiliti?', 'Arah dari PPD Dalat ke SMK Dalat'];
    if (lv === 'superadmin' || lv === 'admin') return ['Kelas mana yang belum lengkap isi markah?', 'Bagaimana nak buat pengumuman untuk semua pengguna?', 'Cara tetapkan peperiksaan dan tempoh pengisian markah SPM', 'Aduan fasiliti mana yang paling lama terbuka?', 'Sediakan draf laporan ringkas untuk mesyuarat minggu ini'];
    return ['Bagaimana nak isi markah murid?', 'Cara rekod pencapaian dalam SK@S', 'Bagaimana nak lapor kerosakan fasiliti?', 'Cara lengkapkan Profil Saya', 'Apa tugasan yang belum saya siapkan?'];
  }

  // Tindakan tulis yang dicadangkan AI (isi_draf_latihan) mesti disahkan oleh pegawai di skrin sebelum dijalankan,
  // supaya arahan tersembunyi dalam data (prompt injection) tidak boleh mencipta draf tanpa disedari.
  function sahkanTindakan(input) {
    const ringkas = [
      input.tajuk && `<b>${esc(String(input.tajuk).slice(0, 200))}</b>`,
      input.tarikhMula && `Tarikh: ${esc(input.tarikhMula)}${input.tarikhTamat && input.tarikhTamat !== input.tarikhMula ? ' hingga ' + esc(input.tarikhTamat) : ''}`,
      input.peserta && `Peserta: ${esc(input.peserta)}`, input.domain && `Domain: ${esc(input.domain)}`,
    ].filter(Boolean).join('<br>');
    const d = tambah(`Pembantu mahu mencipta <b>draf latihan</b> dalam Latihan Saya:<br>${ringkas || '(tiada butiran)'}<div class="pb-sah"><button type="button" data-ya>Cipta draf</button><button type="button" data-tidak>Batal</button></div>`, 'pb-m ai');
    return new Promise(selesai => {
      const ya = d.querySelector('[data-ya]'), tidak = d.querySelector('[data-tidak]');
      const tamat = v => { ya.disabled = tidak.disabled = true; d.querySelector('.pb-sah').insertAdjacentHTML('afterend', `<div style="margin-top:6px;font-size:12px;opacity:.8">${v ? 'Disahkan.' : 'Dibatalkan.'}</div>`); selesai(v); };
      ya.onclick = () => tamat(true); tidak.onclick = () => tamat(false);
      ya.focus();
    });
  }
  function tambah(html, kelas) {
    const log = panel.querySelector('.pb-log');
    const d = document.createElement('div');
    d.className = kelas; d.innerHTML = html;
    log.appendChild(d); log.scrollTop = log.scrollHeight;
    return d;
  }
  const LABEL_ALAT = { ringkasan_sektor: 'Ringkasan sektor', cari_sekolah: 'Cari sekolah/panitia', simulasi_ambang: 'Simulasi ambang', semak_kualiti: 'Semakan kualiti data', senarai_latihan: 'Senarai latihan', isi_draf_latihan: 'Isi draf latihan' };
  function paparJejak(jejak) {
    const cantik = t => { try { return JSON.stringify(JSON.parse(t), null, 1); } catch { return t; } };
    tambah(`<details><summary>${jejak.length} analisis dijalankan di pelayar · lihat data yang dihantar</summary><ol>${jejak.map(x =>
      `<li><b>${esc(LABEL_ALAT[x.alat] || x.alat)}</b> ${Object.keys(x.input).length ? esc(JSON.stringify(x.input)) : ''}<pre>${esc(cantik(x.hasil))}</pre></li>`).join('')}</ol></details>`, 'pb-jejak');
  }
  function paparCadangan(senarai) {
    const d = tambah(`<b>Cadangan: hantar peringatan pengisian markah kepada ${senarai.length} kelas</b>
      <ul>${senarai.map(c => `<li>${esc(c.label)} · ${c.belumDiisi} belum diisi</li>`).join('')}</ul>
      <button type="button" class="pb-ya">Hantar peringatan</button><button type="button" class="pb-tak">Batal</button>`, 'pb-cadang');
    d.querySelector('.pb-tak').onclick = () => { d.innerHTML = 'Cadangan dibatalkan. Tiada peringatan dihantar.'; };
    d.querySelector('.pb-ya').onclick = async () => {
      d.querySelectorAll('button').forEach(b => { b.disabled = true; });
      try {
        const res = await fetch('/api/ai/pembantu/laksana', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ kelasIds: senarai.map(c => c.kelasId), tahap: tahapAktif() }) });
        const j = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(j.ralat || 'Gagal menghantar peringatan.');
        d.innerHTML = `<b>Peringatan dihantar kepada ${j.dihantar.length} kelas.</b>Guru akan melihatnya dalam Tugasan Saya dan dalam Analitik SPM.`;
        if (window.PPDSegerak) PPDSegerak.muat(); // segarkan salinan tempatan
      } catch (e) { d.innerHTML = esc(e.message); d.className = 'pb-m ralat'; }
    };
  }
  // Arah ialah paparan sahaja (tiada data diubah), jadi terus dipaparkan di peta tanpa pengesahan
  function bukaArah(c) {
    const ok = window.PPDLokasi?.arahKe && document.getElementById('lk-peta') && PPDLokasi.arahKe(c.asal.kod, c.tuju.kod);
    if (ok) {
      tambah(`Arah dari <b>${esc(c.asal.nama)}</b> ke <b>${esc(c.tuju.nama)}</b> dipaparkan di peta.`, 'pb-m info');
      // Telefon: tutup panel supaya peta kelihatan
      if (matchMedia('(max-width: 600px)').matches) tutup();
      return;
    }
    try { sessionStorage.setItem('ppd_arah_tertunda', JSON.stringify({ asal: c.asal.kod, tuju: c.tuju.kod })); } catch {}
    tambah(`Membuka peta untuk arah dari <b>${esc(c.asal.nama)}</b> ke <b>${esc(c.tuju.nama)}</b>…`, 'pb-m info');
    setTimeout(() => { location.href = '/ppd-dalat.html#lokasi'; }, 600);
  }
  async function hantar(teks) {
    teks = teks.trim();
    const g = gambar;
    if (g && !teks) teks = 'Terangkan bahagian dalam tangkapan skrin ini dan apa yang perlu saya buat.';
    if (!teks || sibuk) return;
    sibuk = true;
    const cth = panel.querySelector('.pb-cth'); if (cth) cth.remove();
    const ta = panel.querySelector('textarea'), bh = panel.querySelector('.pb-hantar');
    ta.value = ''; bh.disabled = true;
    // Sejarah perbualan hanya menyimpan teks; gambar dihantar sekali bersama soalan ini
    perbualan.push({ role: 'user', content: g ? `${teks}\n[Tangkapan skrin dilampirkan]` : teks });
    tambah((g ? `<img src="${g.url}" alt="Tangkapan skrin">` : '') + esc(teks), 'pb-m saya');
    gambar = null; paparPratonton();
    const f = tambah(g ? 'Pembantu sedang membaca tangkapan skrin…' : 'Pembantu sedang menyemak data…', 'pb-fikir');
    // Analisis PPK (jika sedang dibuka): alat analisis dijalankan di pelayar ini; hanya agregat dihantar
    const E = window.PPDEjenPpk;
    const asas = { tahap: tahapAktif(), halaman: location.pathname + location.hash, ppk: E ? E.ringkas() : undefined };
    const jejak = [];
    try {
      let j, cad = [], badan = { ...asas, mesej: perbualan, gambar: g ? { media_type: g.media_type, data: g.data } : undefined };
      for (let p = 0; ; p++) {
        const res = await fetch('/api/ai/pembantu', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(badan) });
        j = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(j.ralat || 'Pembantu tidak dapat dihubungi.');
        cad = cad.concat(j.cadangan || []);
        if (!j.tunggu) break;
        if (!E || p >= 7) throw new Error('Soalan ini memerlukan terlalu banyak langkah. Cuba soalan yang lebih khusus.');
        f.textContent = 'Pembantu sedang menganalisis data latihan di pelayar ini…';
        const hasil = [];
        for (const t of j.tunggu.alat) {
          let isi;
          if (t.name === 'isi_draf_latihan' && !(await sahkanTindakan(t.input || {}))) {
            isi = JSON.stringify({ ralat: 'Pegawai membatalkan penciptaan draf ini. Jangan cuba lagi melainkan diminta semula.' });
          } else {
            try { isi = E.jalankan(t.name, t.input || {}); } catch (e) { isi = JSON.stringify({ ralat: e.message }); }
          }
          jejak.push({ alat: t.name, input: t.input || {}, hasil: isi });
          hasil.push({ type: 'tool_result', tool_use_id: t.id, content: isi });
        }
        badan = { ...asas, teksAwal: j.tunggu.teksAwal || '', sambung: [...j.tunggu.mesej, { role: 'user', content: [...j.tunggu.hasil, ...hasil] }] };
      }
      f.remove();
      perbualan.push({ role: 'assistant', content: j.jawapan });
      if (jejak.length) paparJejak(jejak);
      const jawapan = String(j.jawapan).replace(/\*\*|__/g, '').replace(/^#+\s*/gm, '');
      tambah(esc(jawapan), 'pb-m ai');
      paparMaklumBalas(teks, jawapan, asas);
      for (const x of jejak.filter(x => x.alat === 'isi_draf_latihan')) {
        let h = {}; try { h = JSON.parse(x.hasil); } catch {}
        if (!h.id || !E?.bukaLatihan) continue;
        const b = tambah(`Buka draf: ${esc(h.tajuk || 'latihan')}`, 'pb-draf');
        b.setAttribute('role', 'button'); b.tabIndex = 0;
        b.onclick = b.onkeydown = e => { if (e.type === 'keydown' && e.key !== 'Enter' && e.key !== ' ') return; e.preventDefault?.(); tutup(true); E.bukaLatihan(h.id); };
      }
      const arah = cad.find(c => c.jenis === 'arah');
      const ingat = cad.filter(c => c.jenis === 'peringatan_markah');
      const pautan = cad.filter(c => c.jenis === 'pautan' && /^\/(?!\/)/.test(c.url));
      if (pautan.length) tambah(pautan.map(c => `<a href="${esc(c.url)}">${esc(c.label)} →</a>`).join(''), 'pb-pautan');
      if (ingat.length) paparCadangan(ingat);
      if (arah) bukaArah(arah);
    } catch (e) {
      f.remove(); perbualan.pop();
      if (g) { gambar = g; paparPratonton(); } // kekalkan gambar supaya boleh cuba semula
      tambah(esc(e.message || 'Ralat tidak dijangka.'), 'pb-m ralat');
    }
    sibuk = false; bh.disabled = false; fokus(ta);
  }
  // Maklum balas 👍/👎 pada setiap jawapan. Disimpan di pelayan (selepas ditapis) untuk penambahbaikan oleh Superadmin.
  function paparMaklumBalas(soalan, jawapan, asas) {
    const d = tambah('<span>Membantu?</span><button type="button" aria-pressed="false" aria-label="Jawapan ini membantu" title="Membantu"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 10v12"/><path d="M15 5.88 14 10h5.83a2 2 0 0 1 1.92 2.56l-2.33 8A2 2 0 0 1 17.5 22H4a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2h2.76a2 2 0 0 0 1.79-1.11L12 2a3.13 3.13 0 0 1 3 3.88Z"/></svg></button><button type="button" aria-pressed="false" aria-label="Jawapan ini tidak membantu" title="Tidak membantu"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M17 14V2"/><path d="M9 18.12 10 14H4.17a2 2 0 0 1-1.92-2.56l2.33-8A2 2 0 0 1 6.5 2H20a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-2.76a2 2 0 0 0-1.79 1.11L12 22a3.13 3.13 0 0 1-3-3.88Z"/></svg></button>', 'pb-mb');
    const [suka, tidak] = d.querySelectorAll('button');
    const kirim = async (nilai, tambahan) => {
      try {
        const res = await fetch('/api/ai/pembantu/maklum-balas', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ nilai, soalan, jawapan, halaman: asas.halaman, tahap: asas.tahap, ...tambahan }) });
        if (!res.ok) throw new Error();
        d.innerHTML = '<span>Terima kasih atas maklum balas anda.</span>';
      } catch { d.innerHTML = '<span>Maklum balas tidak dapat dihantar. Cuba lagi kemudian.</span>'; }
    };
    suka.onclick = () => { suka.setAttribute('aria-pressed', 'true'); tidak.disabled = suka.disabled = true; kirim(1); };
    tidak.onclick = () => {
      tidak.setAttribute('aria-pressed', 'true'); suka.disabled = tidak.disabled = true;
      const id = 'pbmb' + Math.random().toString(36).slice(2, 8);
      const f = document.createElement('form');
      f.className = 'pb-mb-borang';
      f.innerHTML = `<fieldset><legend>Apa masalahnya?</legend>
        <label class="pil"><input type="radio" name="${id}" value="salah"> Maklumat salah</label>
        <label class="pil"><input type="radio" name="${id}" value="tidak_jelas"> Tidak jelas</label>
        <label class="pil"><input type="radio" name="${id}" value="tidak_menjawab"> Tidak menjawab soalan</label>
        <label class="pil"><input type="radio" name="${id}" value="lain"> Lain-lain</label></fieldset>
        <label for="${id}k">Komen (pilihan). Jangan masukkan maklumat peribadi.</label>
        <textarea id="${id}k" maxlength="500" placeholder="Contoh: butang yang disebut tiada di skrin saya"></textarea>
        <div class="tb"><button type="button" class="batal">Langkau</button><button type="submit" class="utama">Hantar</button></div>`;
      d.after(f); f.scrollIntoView({ block: 'nearest' });
      f.querySelector('input').focus();
      f.querySelector('.batal').onclick = () => { f.remove(); kirim(-1, {}); };
      f.onsubmit = e => {
        e.preventDefault();
        const sebab = (f.querySelector('input:checked') || {}).value;
        const komen = f.querySelector('textarea').value.trim();
        f.remove(); kirim(-1, { sebab, komen });
      };
    };
  }
  // soalan (pilihan): dihantar terus, contohnya daripada butang "Tanya Pembantu tentang ini" dalam Analisis PPK
  function buka(soalan) {
    if (typeof soalan === 'string' && soalan.trim()) { buka(); hantar(soalan); return; }
    if (panel) { panel.hidden = false; btn.hidden = true; fokus(panel.querySelector('textarea')); return; }
    panel = document.createElement('div');
    panel.className = 'pb-panel'; panel.setAttribute('role', 'dialog'); panel.setAttribute('aria-label', 'Pembantu AI');
    panel.innerHTML = `<div class="pb-kepala">${IKON.replace('<svg', '<svg style="width:22px;height:22px;fill:none;stroke:#f3d68a;stroke-width:2;stroke-linecap:round;stroke-linejoin:round"')}
        <div><b>Pembantu Portal</b><small>Bimbingan penggunaan dan data portal mengikut peranan anda</small></div>
        <button type="button" class="pb-x" aria-label="Tutup pembantu">×</button></div>
      <div class="pb-log" aria-live="polite">
        ${window.PPDEjenPpk ? `<div class="pb-m info">Dalam Analisis PPK, saya juga menganalisis <b>keperluan latihan sektor anda</b> dan boleh mengisi draf latihan. Analisis dijalankan di pelayar ini; hanya agregat (bilangan dan peratus) dihantar ke AI, tanpa nama atau ID guru.</div>` : ''}
        <div class="pb-m ai">Saya boleh membimbing anda menggunakan setiap aplikasi portal langkah demi langkah, menyemak data dalam skop peranan anda, menyediakan draf ringkasan, dan menunjukkan arah ke sekolah. Keliru tentang sesuatu bahagian? Ambil tangkapan skrin (Win+Shift+S), tampal di sini dengan Ctrl+V, dan tanya.</div>
        <div class="pb-cth">${contoh().map(c => `<button type="button">${esc(c)}</button>`).join('')}</div>
      </div>
      <form class="pb-borang"><button type="button" class="pb-lampir" aria-label="Lampirkan tangkapan skrin" title="Lampirkan tangkapan skrin (atau tampal dengan Ctrl+V)"><svg viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="9" cy="10" r="1.8"/><path d="M21 16l-5-5-8 8"/></svg></button><input type="file" accept="image/png,image/jpeg,image/webp" hidden>
        <textarea rows="1" placeholder="Taip soalan atau tampal gambar…" aria-label="Soalan kepada pembantu"></textarea>
        <button class="pb-hantar" type="submit" aria-label="Hantar soalan"><svg viewBox="0 0 24 24"><line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/></svg></button></form>
      <div class="pb-nota">Jawapan dijana oleh AI dan mungkin tersilap. Jangan taip No. KP atau kata laluan; elakkan maklumat peribadi dalam tangkapan skrin.</div>`;
    document.body.appendChild(panel);
    btn.hidden = true;
    const ta = panel.querySelector('textarea');
    panel.querySelector('.pb-x').onclick = () => tutup();
    panel.querySelector('form').onsubmit = e => { e.preventDefault(); hantar(ta.value); };
    ta.onkeydown = e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); hantar(ta.value); } else if (e.key === 'Escape') tutup(); };
    panel.querySelectorAll('.pb-cth button').forEach(b => { b.onclick = () => hantar(b.textContent); });
    // Lampirkan tangkapan skrin: butang, tampal (Ctrl+V) atau seret ke panel
    const fi = panel.querySelector('input[type=file]');
    panel.querySelector('.pb-lampir').onclick = () => fi.click();
    fi.onchange = () => { if (fi.files[0]) lampir(fi.files[0]); fi.value = ''; };
    ta.addEventListener('paste', e => {
      const f = [...(e.clipboardData?.files || [])].find(x => /^image\//.test(x.type));
      if (f) { e.preventDefault(); lampir(f); }
    });
    panel.addEventListener('dragover', e => { if ([...e.dataTransfer.types].includes('Files')) { e.preventDefault(); panel.classList.add('seret'); } });
    panel.addEventListener('dragleave', e => { if (!panel.contains(e.relatedTarget)) panel.classList.remove('seret'); });
    panel.addEventListener('drop', e => {
      panel.classList.remove('seret');
      const f = [...(e.dataTransfer?.files || [])].find(x => /^image\//.test(x.type));
      if (f) { e.preventDefault(); lampir(f); }
    });
    fokus(ta);
    // Escape menutup panel dari mana-mana elemen di dalamnya, bukan hanya kotak teks
    panel.addEventListener('keydown', e => { if (e.key === 'Escape' && e.target !== ta) tutup(); });
  }
  // senyap: ditutup oleh skrip lain (contohnya lawatan berpandu), jadi fokus tidak dipindahkan ke butang
  const fokus = el => { if (matchMedia('(pointer:fine)').matches) el.focus(); };
  function tutup(senyap) { if (!panel || panel.hidden) return; panel.hidden = true; btn.hidden = false; if (!senyap) btn.focus(); }
  btn.onclick = () => buka();
  window.PPDPembantu = { buka, tutup };
})();
