/* Pengumuman dari dalam aplikasi: Admin aplikasi (SK@S, SPM, e-Fasiliti, Analisis PPK) menulis pengumuman yang terus
   dipaparkan di kad Pengumuman dashboard Portal PPD Dalat (koleksi ppd_pengumuman, disegerakkan; pelayan menerima
   tulisan daripada Admin PPD sahaja). Guna: PPDUmum.buka({ app: 'spm' }). Memerlukan ppd-auth.js dan ppd-data.js. */
(function () {
  const APP = {
    skas: { tag: 'SK@S', label: 'Admin SK@S', url: '/skas-preview.html' },
    spm: { tag: 'SPM', label: 'Admin SPM', url: '/spm' },
    efasiliti: { tag: 'e-Fasiliti', label: 'Admin e-Fasiliti', url: '/e-fasiliti' },
    ppk: { tag: 'Analisis PPK', label: 'Admin Analisis PPK', url: '/ppk' },
  };
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const kini = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kuching' });
  const baca = () => { try { const v = JSON.parse(localStorage.getItem('ppd_pengumuman') || 'null'); return Array.isArray(v) ? v : []; } catch { return []; } };
  const tulis = v => { try { localStorage.setItem('ppd_pengumuman', JSON.stringify(v)); return true; } catch { return false; } };
  const tarikh = s => s ? new Date(`${s}T00:00:00`).toLocaleDateString('ms-MY', { day: 'numeric', month: 'short', year: 'numeric' }) : 'Tiada tarikh tamat';

  function gaya() {
    if (document.getElementById('ppd-umum-gaya')) return;
    const st = document.createElement('style');
    st.id = 'ppd-umum-gaya';
    st.textContent = `
      .pu-ov{position:fixed;inset:0;z-index:950;display:flex;align-items:center;justify-content:center;padding:20px;background:rgba(7,28,51,.5)}
      .pu-kad{background:#fff;color:#0f172a;border-radius:16px;padding:22px 24px;max-width:520px;width:100%;box-shadow:0 20px 60px rgba(0,0,0,.25);max-height:90vh;overflow-y:auto;font:14px/1.45 system-ui,-apple-system,'Segoe UI',sans-serif;text-align:left}
      .pu-kad h2{margin:0;font-size:17px;font-weight:800;color:#0b1f3a}
      .pu-kad .pu-sub{font-size:12px;color:#64748b;margin:3px 0 16px}
      .pu-kad label{display:block;font-size:11.5px;font-weight:700;color:#334155;margin-bottom:4px}
      .pu-kad textarea,.pu-kad input,.pu-kad select{width:100%;box-sizing:border-box;border:1.5px solid #cbd5e1;border-radius:9px;padding:8px 10px;font:inherit;font-size:13.5px;background:#fff;color:#0f172a}
      .pu-kad textarea{resize:vertical;min-height:84px}
      .pu-kad textarea:focus,.pu-kad input:focus,.pu-kad select:focus{outline:none;border-color:#13406e;box-shadow:0 0 0 3px rgba(19,64,110,.12)}
      .pu-kad .pu-dua{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-top:12px}
      @media(max-width:480px){.pu-kad .pu-dua{grid-template-columns:1fr}}
      .pu-kad .pu-kira{font-size:11px;color:#64748b;text-align:right;margin-top:2px}
      .pu-kad .pu-ralat{color:#b42318;font-size:12px;font-weight:600;margin:8px 0 0}
      .pu-kad .pu-btn{display:flex;gap:10px;justify-content:flex-end;margin-top:16px}
      .pu-kad button{font:inherit;cursor:pointer}
      .pu-kad .pu-btn button{padding:9px 18px;border-radius:9px;font-size:13px;font-weight:700}
      .pu-kad .pu-batal{border:1.5px solid #cbd5e1;background:#fff;color:#0f172a}
      .pu-kad .pu-hantar{border:none;background:#0b1f3a;color:#fff}
      .pu-kad .pu-hantar:disabled{opacity:.5;cursor:default}
      .pu-kad h3{font-size:12px;font-weight:800;color:#334155;text-transform:uppercase;letter-spacing:.05em;margin:20px 0 6px;padding-top:14px;border-top:1px solid #e2e8f0}
      .pu-kad .pu-item{display:flex;gap:10px;align-items:flex-start;padding:9px 0;border-bottom:1px solid #f1f5f9}
      .pu-kad .pu-item p{margin:0;font-size:13px;color:#0f172a}
      .pu-kad .pu-meta{font-size:11px;color:#64748b;margin-top:2px}
      .pu-kad .pu-padam{flex-shrink:0;border:none;border-radius:7px;padding:5px 9px;font-size:11.5px;font-weight:700;background:#fdecea;color:#b42318}
      .pu-kad .pu-padam.sah{background:#b42318;color:#fff}
      .pu-kad .pu-kosong{font-size:12.5px;color:#64748b;padding:6px 0}`;
    document.head.appendChild(st);
  }

  function buka({ app, selepas } = {}) {
    const A = window.PPDAuth, D = window.PPDData, cfg = APP[app];
    const u = A && A.currentUser ? A.currentUser() : null;
    if (!cfg || !u || !D) return;
    gaya();
    document.getElementById('ppd-umum-modal')?.remove();
    const tamatLalai = D.tambahHari ? D.tambahHari(14) : '';
    const ov = document.createElement('div');
    ov.id = 'ppd-umum-modal'; ov.className = 'pu-ov';
    ov.innerHTML = `<div class="pu-kad" role="dialog" aria-modal="true" aria-labelledby="pu-tajuk">
      <h2 id="pu-tajuk">Pengumuman ${esc(cfg.tag)}</h2>
      <div class="pu-sub">Dipaparkan di kad Pengumuman dashboard Portal PPD Dalat, atas nama ${esc(cfg.label)} · ${esc(u.nama)}.</div>
      <label for="pu-teks">Kandungan</label>
      <textarea id="pu-teks" maxlength="300" placeholder="Contoh: Pengisian markah Percubaan SPM ditutup pada 30 November."></textarea>
      <div class="pu-kira"><span id="pu-bil">0</span>/300</div>
      <div class="pu-dua">
        <div><label for="pu-untuk">Untuk</label>
          <select id="pu-untuk"><option value="">Semua pengguna portal</option><option value="${esc(app)}">Pengguna ${esc(cfg.tag)} sahaja</option></select></div>
        <div><label for="pu-tamat">Papar sehingga</label><input id="pu-tamat" type="date" min="${kini()}" value="${esc(tamatLalai)}"></div>
      </div>
      <p class="pu-ralat" id="pu-ralat" hidden></p>
      <div class="pu-btn"><button type="button" class="pu-batal" id="pu-tutup">Tutup</button><button type="button" class="pu-hantar" id="pu-hantar" disabled>Terbitkan</button></div>
      <h3>Pengumuman ${esc(cfg.tag)} semasa</h3>
      <div id="pu-senarai"></div>
    </div>`;
    document.body.appendChild(ov);
    const $ = id => document.getElementById(id);

    const senarai = () => {
      const list = baca().filter(n => n && n.tag === cfg.tag);
      $('pu-senarai').innerHTML = list.length ? list.map(n => {
        const aktif = !n.tarikhAkhir || n.tarikhAkhir >= kini();
        return `<div class="pu-item"><div style="flex:1;min-width:0"><p>${esc(n.teks)}</p>
          <div class="pu-meta">${esc(n.hari)} ${esc(n.bulan)} · ${aktif ? `sehingga ${esc(tarikh(n.tarikhAkhir))}` : 'tamat'}${n.app ? ` · pengguna ${esc(cfg.tag)} sahaja` : ' · semua pengguna'}${n.dari ? ` · ${esc(n.dari)}` : ''}${n.auto ? ' · automatik' : ''}</div></div>
          <button type="button" class="pu-padam" data-id="${esc(n.id)}">Padam</button></div>`;
      }).join('') : '<div class="pu-kosong">Tiada pengumuman daripada aplikasi ini.</div>';
    };
    senarai();

    const tutup = () => ov.remove();
    ov.addEventListener('click', e => {
      if (e.target === ov) { tutup(); return; }
      const b = e.target.closest('.pu-padam');
      if (!b) return;
      if (!b.classList.contains('sah')) { b.classList.add('sah'); b.textContent = 'Sahkan padam'; return; }
      tulis(baca().filter(n => n.id !== b.dataset.id));
      senarai(); selepas?.();
    });
    ov.addEventListener('keydown', e => { if (e.key === 'Escape') tutup(); });
    $('pu-tutup').addEventListener('click', tutup);
    $('pu-teks').addEventListener('input', () => {
      const n = $('pu-teks').value.trim().length;
      $('pu-bil').textContent = $('pu-teks').value.length;
      $('pu-hantar').disabled = n < 5;
    });
    $('pu-teks').focus();
    $('pu-hantar').addEventListener('click', () => {
      const teks = $('pu-teks').value.replace(/\s+/g, ' ').trim();
      const tamat = $('pu-tamat').value;
      if (tamat && tamat < kini()) { $('pu-ralat').textContent = 'Tarikh tamat sudah berlalu.'; $('pu-ralat').hidden = false; return; }
      const ok = D.umumkan({
        id: `${app}_${Date.now().toString(36)}`, tag: cfg.tag, teks, tarikhAkhir: tamat,
        app: $('pu-untuk').value || undefined, url: cfg.url, dari: `${cfg.label} · ${u.nama}`, auto: false,
      });
      if (!ok) { $('pu-ralat').textContent = 'Pengumuman tidak dapat disimpan. Cuba lagi.'; $('pu-ralat').hidden = false; return; }
      $('pu-teks').value = ''; $('pu-bil').textContent = '0'; $('pu-hantar').disabled = true; $('pu-ralat').hidden = true;
      senarai(); selepas?.();
    });
  }

  window.PPDUmum = { buka, APP };
})();
