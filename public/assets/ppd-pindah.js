/* Pertukaran sekolah / pejabat — pengguna sekolah DAN pegawai PPD (ppd-dalat.html).
   - Pengguna: mohon tukar (ke sekolah lain, ke PPD Dalat, atau keluar dari Daerah Dalat); batal; lihat keputusan.
   - Superadmin: lulus / tolak permohonan, pindah terus mana-mana pengguna, aktifkan semula akaun keluar daerah.
   Semua kesan (peranan, rekod SK@S, kelas SPM, skop PPK, log audit) dilaksanakan di pelayan: /api/pengguna/pindah. */
(function () {
  if (window.PPDPindah) return;
  const API = '/api/pengguna/pindah';
  const KELUAR = '__keluar';
  const A = window.PPDAuth;
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const tarikh = t => new Date(t).toLocaleDateString('ms-MY', { day: 'numeric', month: 'short', year: 'numeric' });
  const namaOrg = kod => kod === KELUAR ? 'Keluar dari Daerah Dalat' : ((A.orgByKod(kod) || {}).nama || kod || '-');
  const labelPeranan = r => (A.ROLES[r] && A.ROLES[r].label) || r;
  let cache = null, cacheT = 0;
  const dengar = new Set();

  const gaya = document.createElement('style');
  gaya.textContent = `
.pdh-box{max-width:520px;max-height:88vh;overflow-y:auto}
.pdh-h{display:flex;justify-content:space-between;align-items:flex-start;gap:12px;margin-bottom:12px}
.pdh-h b{font-size:16px;font-weight:800;color:var(--t1)}
.pdh-h small{display:block;font-size:12px;color:var(--t3);margin-top:2px}
.pdh-x{background:none;border:0;cursor:pointer;color:var(--t3);padding:10px;margin:-6px;font-size:20px;line-height:1}
.pdh-isi{display:flex;flex-direction:column;gap:12px;font-size:13px;color:var(--t2)}
.pdh-isi label{display:block;font-size:12px;font-weight:700;color:var(--t1);margin-bottom:4px}
.pdh-kini{display:flex;gap:10px;align-items:center;padding:10px 12px;border:1px solid var(--border);border-radius:8px;background:var(--surface-2,#f8fafc)}
.pdh-kini span{font-size:11px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:var(--t3)}
.pdh-kini b{color:var(--t1)}
.pdh-kesan{border:1px solid #e5c066;background:#fbf3e1;color:#7a5410;border-radius:8px;padding:10px 12px}
.pdh-kesan ul{margin:6px 0 0;padding-left:18px}
.pdh-kesan li{margin:2px 0}
.pdh-tb{display:flex;flex-wrap:wrap;gap:8px;justify-content:flex-end}
.pdh-btn{border:1px solid var(--border);background:var(--surface);color:var(--t1);border-radius:8px;padding:0 14px;min-height:38px;font:inherit;font-size:13px;font-weight:600;cursor:pointer}
.pdh-btn.utama{background:var(--navy,#13406e);border-color:var(--navy,#13406e);color:#fff}
.pdh-btn.bahaya{color:#b42318}
.pdh-btn:disabled{opacity:.55;cursor:default}
.pdh-ralat{color:#b42318;font-size:12.5px}
.pdh-status{border-radius:8px;padding:10px 12px;border:1px solid var(--border)}
.pdh-status.menunggu{background:#eef4fb;border-color:#b9cde4}
.pdh-status.lulus{background:#e7f6ee;border-color:#9fd8b8}
.pdh-status.tolak{background:#fdecea;border-color:#f3b8b1}
.pdh-panel{border:1px solid var(--border);border-radius:10px;padding:12px;margin-bottom:12px;background:var(--surface)}
.pdh-panel h4{margin:0 0 8px;font-size:12px;font-weight:800;letter-spacing:.05em;text-transform:uppercase;color:var(--t1)}
.pdh-kad{border:1px solid var(--border);border-radius:8px;padding:10px 12px;display:flex;flex-direction:column;gap:6px;margin-top:8px}
.pdh-kad .m{font-size:12px;color:var(--t3)}
.pdh-kad .tb{display:flex;flex-wrap:wrap;gap:6px}
.pdh-kad .tb .pdh-btn{min-height:32px;padding:0 11px;font-size:12.5px}
.upg-pindah{border:1px solid var(--border);background:var(--surface);color:var(--t2);border-radius:7px;padding:0 10px;min-height:30px;font:inherit;font-size:12px;font-weight:600;cursor:pointer}`;
  document.head.appendChild(gaya);

  async function panggil(badan) {
    const res = await fetch(API, badan ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(badan) } : { cache: 'no-store' });
    const j = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(j.ralat || 'Permintaan gagal. Cuba lagi.');
    return j;
  }
  async function status(paksa) {
    if (!paksa && cache && Date.now() - cacheT < 30000) return cache;
    try { cache = await panggil(); cacheT = Date.now(); } catch { cache = cache || { saya: null }; }
    return cache;
  }
  // Selepas perubahan: muat semula stor kongsi supaya peranan, sekolah dan kelas terkini kelihatan
  function berubah() {
    cache = null;
    try { window.PPDSegerak && PPDSegerak.muat(); } catch {}
    dengar.forEach(f => { try { f(); } catch {} });
  }

  /* Modal ringkas (guna gaya .modal-ov / .modal-box papan pemuka) */
  function modal(tajuk, sub) {
    const ov = document.createElement('div');
    ov.className = 'modal-ov'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true');
    ov.style.cssText = 'align-items:flex-start;padding-top:40px;z-index:10001';
    ov.innerHTML = `<div class="modal-box pdh-box"><div class="pdh-h"><div><b id="pdh-t">${esc(tajuk)}</b>${sub ? `<small>${esc(sub)}</small>` : ''}</div>
      <button type="button" class="pdh-x" aria-label="Tutup">&times;</button></div><div class="pdh-isi"></div></div>`;
    ov.setAttribute('aria-labelledby', 'pdh-t');
    const asal = document.activeElement;
    const tutup = () => { ov.remove(); document.removeEventListener('keydown', esc_); if (asal && asal.focus) asal.focus(); };
    const esc_ = e => { if (e.key === 'Escape') { e.stopPropagation(); tutup(); } };
    ov.addEventListener('click', e => { if (e.target === ov || e.target.closest('.pdh-x')) tutup(); });
    document.addEventListener('keydown', esc_);
    document.body.appendChild(ov);
    setTimeout(() => (ov.querySelector('select, textarea, input, .pdh-btn') || ov.querySelector('.pdh-x')).focus(), 30);
    return { isi: ov.querySelector('.pdh-isi'), tutup };
  }

  // Pilihan destinasi: pejabat dahulu, kemudian sekolah (abjad), dan keluar daerah
  function pilihan(kecuali) {
    const org = A.organisasi().filter(o => o.kod !== kecuali);
    const kump = (j, l) => {
      const ls = org.filter(o => o.jenis === j).sort((a, b) => a.nama.localeCompare(b.nama, 'ms'));
      return ls.length ? `<optgroup label="${l}">${ls.map(o => `<option value="${esc(o.kod)}">${esc(o.nama)} (${esc(o.kod)})</option>`).join('')}</optgroup>` : '';
    };
    return `<option value="">Pilih…</option>${kump('Pejabat', 'Pejabat')}${kump('Sekolah', 'Sekolah')}<optgroup label="Lain-lain"><option value="${KELUAR}">Keluar dari Daerah Dalat</option></optgroup>`;
  }

  // Ramalan kesan (sama dengan peraturan pelayan dalam pindahPengguna)
  function kesan(u, ke) {
    if (!ke) return '';
    const keluar = ke === KELUAR;
    const oLama = A.orgByKod(u.kodSekolah), oBaru = keluar ? null : A.orgByKod(ke);
    const pejabatLama = oLama && oLama.jenis === 'Pejabat', pejabatBaru = oBaru && oBaru.jenis === 'Pejabat';
    const tarik = (u.roles || []).filter(r => keluar || r.startsWith('sekolah_') || (!pejabatBaru && r.startsWith('admin_')));
    const kelas = window.PPDData ? PPDData.spm.kelas().filter(k => k.guruId === u.id).length : 0;
    const rekod = window.PPDData ? PPDData.skas.rekod(u.id).length : 0;
    const apps = keluar ? [] : ['skas', 'spm', 'ppk', 'pbppp'].filter(a => A.aksesApp({ ...u, kodSekolah: ke, org: oBaru.nama, roles: (u.roles || []).filter(r => !tarik.includes(r)) }, a)).map(a => A.APPS[a].label);
    const li = [];
    if (keluar) li.push('Akaun tidak lagi boleh log masuk. Superadmin boleh mengaktifkan semula jika pengguna kembali ke Daerah Dalat.');
    if (tarik.length) li.push(`Peranan ditarik: <b>${esc(tarik.map(labelPeranan).join(', '))}</b>`);
    else li.push('Tiada peranan ditarik.');
    if (tarik.includes('superadmin')) li.push('<b>Superadmin:</b> pastikan ada Superadmin lain yang aktif.');
    if (rekod) li.push(`${rekod} rekod SK@S kekal dikira untuk <b>${esc(oLama ? oLama.nama : 'sekolah lama')}</b>.`);
    if (kelas) li.push(`${kelas} kelas SPM dilepaskan; Pentadbir sekolah lama menyerahkannya kepada guru lain (markah kekal).`);
    if (pejabatLama && !pejabatBaru) li.push('Tidak lagi menggunakan Analisis PPK dan MyKeberhasilan PBPPP. Admin PBPPP perlu menetapkan semula PP1/PP2 yang dipegang pegawai ini.');
    if (!keluar) li.push(`Aplikasi selepas berpindah: <b>${esc(apps.join(', ') || 'e-Fasiliti sahaja')}</b>${apps.length ? ' dan e-Fasiliti' : ''}.`);
    return `<div class="pdh-kesan"><b>Apa yang akan berlaku</b><ul>${li.map(x => `<li>${x}</li>`).join('')}</ul></div>`;
  }

  /* ── Pengguna: mohon tukar sekolah / pejabat ── */
  async function mohon() {
    const u = A.currentUser();
    if (!u) return;
    const m = modal('Tukar sekolah atau pejabat', 'Permohonan disemak dan diluluskan oleh Superadmin PPD Dalat');
    m.isi.innerHTML = '<p>Memuatkan…</p>';
    const s = await status(true);
    const kini = `<div class="pdh-kini"><div><span>${A.orgByKod(u.kodSekolah) && A.orgByKod(u.kodSekolah).jenis === 'Pejabat' ? 'Pejabat semasa' : 'Sekolah semasa'}</span><br><b>${esc(u.org || namaOrg(u.kodSekolah))}</b></div></div>`;
    const p = s.saya;
    if (p && p.status === 'menunggu') {
      m.isi.innerHTML = `${kini}<div class="pdh-status menunggu"><b>Permohonan sedang disemak</b><br>Ke: <b>${esc(namaOrg(p.ke))}</b>${p.keTeks ? ` (${esc(p.keTeks)})` : ''}<br>Dihantar ${tarikh(p.t)} · Sebab: ${esc(p.sebab)}</div>
        <div class="pdh-tb"><button type="button" class="pdh-btn bahaya" data-t="batal">Batal permohonan</button><button type="button" class="pdh-btn utama" data-t="tutup">Tutup</button></div>`;
    } else if (p) {
      m.isi.innerHTML = `${kini}<div class="pdh-status ${p.status}"><b>Permohonan ${p.status === 'lulus' ? 'diluluskan' : 'tidak diluluskan'}</b><br>Ke: ${esc(namaOrg(p.ke))} · oleh ${esc(p.olehKeputusan || 'Superadmin')} pada ${tarikh(p.tKeputusan || p.t)}${p.ulasan ? `<br>Ulasan: ${esc(p.ulasan)}` : ''}</div>
        <div class="pdh-tb"><button type="button" class="pdh-btn utama" data-t="faham">Faham</button></div>`;
    } else {
      m.isi.innerHTML = `${kini}
        <div><label for="pdh-ke">Sekolah atau pejabat baharu</label><select class="inp" id="pdh-ke">${pilihan(u.kodSekolah)}</select></div>
        <div id="pdh-luar" hidden><label for="pdh-keteks">Destinasi baharu (pilihan)</label><input class="inp" id="pdh-keteks" maxlength="120" placeholder="Contoh: PPD Mukah, atau SMK di daerah lain"></div>
        <div><label for="pdh-sebab">Sebab atau rujukan surat pertukaran</label><textarea class="inp" id="pdh-sebab" rows="3" maxlength="300" placeholder="Contoh: Surat arahan pertukaran JPN Sarawak bertarikh 2 Januari 2027, berkuat kuasa 15 Januari 2027"></textarea></div>
        <div id="pdh-kesan"></div>
        <div class="pdh-ralat" id="pdh-ralat" hidden></div>
        <div class="pdh-tb"><button type="button" class="pdh-btn" data-t="tutup">Batal</button><button type="button" class="pdh-btn utama" data-t="hantar">Hantar permohonan</button></div>`;
      const pilih = m.isi.querySelector('#pdh-ke');
      pilih.addEventListener('change', () => {
        m.isi.querySelector('#pdh-luar').hidden = pilih.value !== KELUAR;
        m.isi.querySelector('#pdh-kesan').innerHTML = kesan(u, pilih.value);
      });
    }
    m.isi.addEventListener('click', async e => {
      const t = e.target.closest('[data-t]');
      if (!t) return;
      const ralat = m.isi.querySelector('#pdh-ralat');
      try {
        if (t.dataset.t === 'tutup') return m.tutup();
        t.disabled = true;
        if (t.dataset.t === 'batal') { await panggil({ tindakan: 'batal' }); berubah(); m.tutup(); return toast('Permohonan dibatalkan'); }
        if (t.dataset.t === 'faham') { await panggil({ tindakan: 'faham' }); berubah(); return m.tutup(); }
        if (t.dataset.t === 'hantar') {
          await panggil({ tindakan: 'mohon', ke: m.isi.querySelector('#pdh-ke').value, keTeks: m.isi.querySelector('#pdh-keteks').value, sebab: m.isi.querySelector('#pdh-sebab').value });
          berubah(); m.tutup(); toast('Permohonan dihantar kepada Superadmin');
        }
      } catch (err) { t.disabled = false; if (ralat) { ralat.textContent = err.message; ralat.hidden = false; } else toast(err.message); }
    });
  }

  /* ── Superadmin: pindah terus / lulus permohonan / aktifkan semula ── */
  function pindah(uid, o = {}) {
    const u = A.findById(uid);
    if (!u) return;
    const m = modal(o.permohonan ? 'Luluskan pertukaran' : u.keluar ? 'Aktifkan semula akaun' : 'Pindah sekolah atau pejabat', `${u.nama} · ${u.emel}`);
    const p = o.permohonan;
    m.isi.innerHTML = `<div class="pdh-kini"><div><span>${u.keluar ? 'Keluar daerah sejak' : 'Kini di'}</span><br><b>${esc(u.keluar ? `${tarikh(u.keluar.t)} (dahulu ${namaOrg(u.keluar.dari)})` : (u.org || namaOrg(u.kodSekolah)))}</b></div></div>
      ${p ? `<div class="pdh-status menunggu">Dipohon ke <b>${esc(namaOrg(p.ke))}</b>${p.keTeks ? ` (${esc(p.keTeks)})` : ''} pada ${tarikh(p.t)}<br>Sebab: ${esc(p.sebab)}</div>`
        : `<div><label for="pdh-ke">${u.keluar ? 'Kembali ke' : 'Pindah ke'}</label><select class="inp" id="pdh-ke">${pilihan(u.keluar ? '' : u.kodSekolah)}</select></div>
      <div id="pdh-luar" hidden><label for="pdh-keteks">Destinasi baharu (pilihan)</label><input class="inp" id="pdh-keteks" maxlength="120" placeholder="Contoh: PPD Mukah"></div>
      <div><label for="pdh-sebab">Sebab atau rujukan surat (untuk log audit)</label><textarea class="inp" id="pdh-sebab" rows="2" maxlength="300"></textarea></div>`}
      <div id="pdh-kesan">${p ? kesan(u, p.ke) : ''}</div>
      <div class="pdh-ralat" id="pdh-ralat" hidden></div>
      <div class="pdh-tb"><button type="button" class="pdh-btn" data-t="tutup">Batal</button><button type="button" class="pdh-btn utama" data-t="sah">${p ? 'Luluskan' : u.keluar ? 'Aktifkan semula' : 'Pindahkan'}</button></div>`;
    const pilih = m.isi.querySelector('#pdh-ke');
    if (pilih) pilih.addEventListener('change', () => {
      m.isi.querySelector('#pdh-luar').hidden = pilih.value !== KELUAR;
      m.isi.querySelector('#pdh-kesan').innerHTML = kesan(u, pilih.value);
    });
    m.isi.addEventListener('click', async e => {
      const t = e.target.closest('[data-t]');
      if (!t) return;
      if (t.dataset.t === 'tutup') return m.tutup();
      const ralat = m.isi.querySelector('#pdh-ralat');
      t.disabled = true;
      try {
        const h = p ? await panggil({ tindakan: 'lulus', uid })
          : await panggil({ tindakan: 'pindah', uid, ke: pilih.value, keTeks: m.isi.querySelector('#pdh-keteks').value, sebab: m.isi.querySelector('#pdh-sebab').value });
        berubah();
        const bahagian = [h.perananDitarik.length ? `${h.perananDitarik.length} peranan ditarik` : '', h.rekodDicop ? `${h.rekodDicop} rekod SK@S kekal di ${h.dari}` : '', h.kelasDilepas ? `${h.kelasDilepas} kelas SPM dilepaskan` : '', h.ppPbppp ? `${h.ppPbppp} PYD perlu PP baharu` : ''].filter(Boolean);
        m.isi.innerHTML = `<div class="pdh-status lulus"><b>${esc(u.nama)}</b> kini: <b>${esc(h.ke)}</b>${bahagian.length ? `<br>${esc(bahagian.join(' · '))}` : ''}</div>
          ${h.ppPbppp ? '<div class="pdh-kesan">Maklumkan Admin PBPPP untuk menetapkan semula PP1/PP2 bagi PYD berkenaan.</div>' : ''}
          ${h.kelasDilepas ? '<div class="pdh-kesan">Pentadbir SPM sekolah lama akan melihat kelas ini di tab Semak Pengisian untuk diserahkan kepada guru lain.</div>' : ''}
          <div class="pdh-tb"><button type="button" class="pdh-btn utama" data-t="tutup">Selesai</button></div>`;
        if (o.selepas) o.selepas();
      } catch (err) { t.disabled = false; ralat.textContent = err.message; ralat.hidden = false; }
    });
  }

  function tolak(uid, nama, selepas) {
    const m = modal('Tolak permohonan', nama);
    m.isi.innerHTML = `<div><label for="pdh-ulasan">Ulasan kepada pemohon (pilihan)</label><textarea class="inp" id="pdh-ulasan" rows="3" maxlength="300" placeholder="Contoh: Sila lampirkan surat arahan pertukaran"></textarea></div>
      <div class="pdh-ralat" id="pdh-ralat" hidden></div>
      <div class="pdh-tb"><button type="button" class="pdh-btn" data-t="tutup">Batal</button><button type="button" class="pdh-btn bahaya" data-t="tolak">Tolak permohonan</button></div>`;
    m.isi.addEventListener('click', async e => {
      const t = e.target.closest('[data-t]');
      if (!t) return;
      if (t.dataset.t === 'tutup') return m.tutup();
      t.disabled = true;
      try { await panggil({ tindakan: 'tolak', uid, ulasan: m.isi.querySelector('#pdh-ulasan').value }); berubah(); m.tutup(); toast('Permohonan ditolak'); if (selepas) selepas(); }
      catch (err) { t.disabled = false; const r = m.isi.querySelector('#pdh-ralat'); r.textContent = err.message; r.hidden = false; }
    });
  }

  /* Panel Superadmin dalam Urus Pengguna: permohonan menunggu + akaun keluar daerah */
  async function panel(el, selepas) {
    if (!el) return;
    const s = await status(true);
    const menunggu = s.menunggu || [], keluar = s.keluar || [];
    if (!menunggu.length && !keluar.length) { el.innerHTML = ''; el.hidden = true; return; }
    el.hidden = false;
    el.innerHTML = `${menunggu.length ? `<div class="pdh-panel"><h4>Permohonan tukar sekolah (${menunggu.length})</h4>${menunggu.map(p => `<div class="pdh-kad">
        <div><b>${esc(p.nama)}</b>: ${esc(namaOrg(p.dari))} → <b>${esc(namaOrg(p.ke))}</b>${p.keTeks ? ` (${esc(p.keTeks)})` : ''}</div>
        <div class="m">${tarikh(p.t)} · ${esc(p.sebab)}</div>
        <div class="tb"><button type="button" class="pdh-btn utama" data-lulus="${esc(p.uid)}">Semak &amp; luluskan</button><button type="button" class="pdh-btn bahaya" data-tolak="${esc(p.uid)}" data-nama="${esc(p.nama)}">Tolak</button></div></div>`).join('')}</div>` : ''}
      ${keluar.length ? `<details class="pdh-panel"><summary style="cursor:pointer;font-weight:700;color:var(--t1)">Akaun keluar daerah (${keluar.length})</summary>${keluar.map(k => `<div class="pdh-kad">
        <div><b>${esc(k.nama)}</b> · ${esc(k.emel)}</div>
        <div class="m">Keluar ${tarikh(k.keluar.t)} dari ${esc(namaOrg(k.keluar.dari))}${k.keluar.ke ? ` ke ${esc(k.keluar.ke)}` : ''}</div>
        <div class="tb"><button type="button" class="pdh-btn" data-aktif="${esc(k.id)}">Aktifkan semula</button></div></div>`).join('')}</details>` : ''}`;
    el.onclick = e => {
      const l = e.target.closest('[data-lulus]'), t = e.target.closest('[data-tolak]'), a = e.target.closest('[data-aktif]');
      const semula = () => { panel(el, selepas); if (selepas) selepas(); };
      if (l) pindah(l.dataset.lulus, { permohonan: menunggu.find(p => p.uid === l.dataset.lulus), selepas: semula });
      if (t) tolak(t.dataset.tolak, t.dataset.nama, semula);
      if (a) pindah(a.dataset.aktif, { selepas: semula });
    };
  }

  function toast(m) { if (window.toast) window.toast(m); else if (window.PPDUI && PPDUI.toast) PPDUI.toast(m); }

  window.PPDPindah = { mohon, pindah, panel, status, KELUAR, apabilaBerubah: f => dengar.add(f) };
})();
