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
  const namaOrg = kod => kod === KELUAR ? 'Keluar daerah / tidak aktif' : ((A.orgByKod(kod) || {}).nama || kod || 'Destinasi tidak diketahui');
  const labelPeranan = r => (A.ROLES[r] && A.ROLES[r].label) || r;
  let cache = null, cacheT = 0;
  const dengar = new Set();

  const gaya = document.createElement('style');
  gaya.textContent = `
.pdh-box{max-width:520px;max-height:88vh;overflow-y:auto}
.pdh-box.lebar{max-width:min(960px,calc(100vw - 32px));width:100%}
.pdh-alat{display:flex;align-items:center;gap:2px;margin:-6px -6px 0 0;flex-shrink:0}
.pdh-alat .pdh-x{margin:0;border-radius:8px}
.pdh-penuh{background:none;border:0;cursor:pointer;color:var(--t3);padding:10px;border-radius:8px;display:grid;place-items:center}
.pdh-penuh:hover,.pdh-alat .pdh-x:hover{background:var(--surface-2,#f1f4f8);color:var(--t1)}
.pdh-penuh svg{width:18px;height:18px;fill:none;stroke:currentColor;stroke-width:2.2;stroke-linecap:round;stroke-linejoin:round}
.pdh-penuh svg[hidden]{display:none}
.modal-ov.pdh-ov-penuh{padding:0!important;align-items:stretch!important}
.modal-ov.pdh-ov-penuh>.pdh-box{max-width:none;width:100%;max-height:none;height:100vh;height:100dvh;border-radius:0;border-left:0;border-right:0;border-bottom:0;padding:24px max(24px,calc((100vw - 1400px) / 2));animation:none}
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
.pdh-padam{display:flex;gap:12px;align-items:center;justify-content:space-between;flex-wrap:wrap;border-top:1px dashed var(--border,#d9dee5);padding-top:12px;margin-top:4px;font-size:12.5px;color:var(--t2,#4a5565)}
.pdh-padam>div{flex:1 1 240px;min-width:0}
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
#pdh-ahli{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(380px,100%),1fr));gap:8px;margin-top:8px}
#pdh-ahli b{overflow-wrap:anywhere;line-height:1.35}
#pdh-ahli .pdh-kad{flex-wrap:wrap}
#pdh-ahli .pdh-kad>div{flex:1 1 180px}
#pdh-ahli .pdh-kad{margin-top:0}
#pdh-ahli .pdh-btn{white-space:nowrap;flex:none}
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
  function modal(tajuk, sub, lebar) {
    const ov = document.createElement('div');
    ov.className = 'modal-ov'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true');
    ov.style.cssText = 'align-items:flex-start;padding-top:40px;z-index:10001';
    ov.innerHTML = `<div class="modal-box pdh-box${lebar ? ' lebar' : ''}"><div class="pdh-h"><div><b id="pdh-t">${esc(tajuk)}</b>${sub ? `<small>${esc(sub)}</small>` : ''}</div>
      <div class="pdh-alat">${lebar ? `<button type="button" class="pdh-penuh" aria-pressed="false"><svg viewBox="0 0 24 24" class="ik-besar"><path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7"/></svg><svg viewBox="0 0 24 24" class="ik-kecil" hidden><path d="M4 14h6v6M20 10h-6V4M14 10l7-7M3 21l7-7"/></svg></button>` : ''}<button type="button" class="pdh-x" aria-label="Tutup">&times;</button></div></div><div class="pdh-isi"></div></div>`;
    // Skrin penuh (tetingkap lebar sahaja): pilihan diingati dalam pelayar ini, seperti Urus Pengguna
    const bp = ov.querySelector('.pdh-penuh');
    const pasangPenuh = on => {
      ov.classList.toggle('pdh-ov-penuh', on);
      const lbl = on ? 'Kecilkan ke tetingkap' : 'Besarkan ke skrin penuh';
      bp.setAttribute('aria-pressed', on); bp.setAttribute('aria-label', lbl); bp.title = lbl;
      bp.querySelector('.ik-besar').toggleAttribute('hidden', on); bp.querySelector('.ik-kecil').toggleAttribute('hidden', !on); // SVG: .hidden tidak memberi kesan
    };
    if (bp) {
      let on = false;
      try { on = localStorage.getItem('ppd_pdh_penuh') === '1'; } catch {}
      pasangPenuh(on);
      bp.addEventListener('click', () => { const b = !ov.classList.contains('pdh-ov-penuh'); pasangPenuh(b); try { localStorage.setItem('ppd_pdh_penuh', b ? '1' : ''); } catch {} });
    }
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

  // Pilihan destinasi: pejabat dahulu, kemudian sekolah (abjad), dan keluar daerah.
  // dalam: penapis skop Admin aplikasi (sekolah dalam skopnya sahaja); kosong = semua (Superadmin / pengguna memohon)
  function pilihan(kecuali, dalam) {
    const org = A.organisasi().filter(o => o.kod !== kecuali && (!dalam || dalam(o.kod)));
    const kump = (j, l) => {
      const ls = org.filter(o => o.jenis === j).sort((a, b) => a.nama.localeCompare(b.nama, 'ms'));
      return ls.length ? `<optgroup label="${l}">${ls.map(o => `<option value="${esc(o.kod)}">${esc(o.nama)} (${esc(o.kod)})</option>`).join('')}</optgroup>` : '';
    };
    return `<option value="">Pilih…</option>${kump('Pejabat', 'Pejabat')}${kump('Sekolah', 'Sekolah')}<optgroup label="Lain-lain"><option value="${KELUAR}">Keluar dari Daerah Dalat, bersara atau berhenti</option></optgroup>`;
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
    if (keluar) li.push('Akaun tidak lagi boleh log masuk. Superadmin atau Admin aplikasi boleh mengaktifkan semula jika pengguna kembali ke Daerah Dalat.');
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
      m.isi.innerHTML = `${kini}<div class="pdh-status menunggu"><b>${p.dilapor ? `Dilaporkan telah berpindah oleh ${esc(p.dilapor.nama)}` : 'Permohonan sedang disemak'}</b><br>Ke: <b>${esc(namaOrg(p.ke))}</b>${p.keTeks ? ` (${esc(p.keTeks)})` : ''}<br>${tarikh(p.t)} · ${esc(p.sebab)}</div>
        ${p.dilapor ? '<p>Superadmin akan menyemak laporan ini. Jika anda masih bertugas di sini, tekan "Saya belum berpindah".</p>' : ''}
        <div class="pdh-tb"><button type="button" class="pdh-btn bahaya" data-t="batal">${p.dilapor ? 'Saya belum berpindah' : 'Batal permohonan'}</button><button type="button" class="pdh-btn utama" data-t="tutup">Tutup</button></div>`;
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

  // Penapis destinasi bagi tahap semasa: null untuk Superadmin, skop sekolah untuk Admin aplikasi
  function skopSemasa() {
    const s = A.session(), me = A.currentUser();
    return s && me && !(s.level === 'superadmin' && me.roles.includes('superadmin')) ? A.kodDalamSkop(me, s.level) : null;
  }

  /* ── Superadmin / Admin aplikasi: pindah terus / lulus permohonan / aktifkan semula ── */
  function pindah(uid, o = {}) {
    const u = A.findById(uid);
    if (!u) return;
    const dalam = skopSemasa();
    const m = modal(o.permohonan ? 'Luluskan pertukaran' : u.keluar ? 'Aktifkan semula akaun' : o.pilih === KELUAR ? 'Nyahaktif akaun' : 'Pindah sekolah atau pejabat', `${u.nama}${u.emel ? ' · ' + u.emel : ''}`);
    const p = o.permohonan, lap = o.laporan;
    m.isi.innerHTML = `<div class="pdh-kini"><div><span>${u.keluar ? 'Keluar daerah sejak' : 'Kini di'}</span><br><b>${esc(u.keluar ? `${tarikh(u.keluar.t)} (dahulu ${namaOrg(u.keluar.dari)})` : (u.org || namaOrg(u.kodSekolah)))}</b></div></div>
      ${lap ? `<div class="pdh-status menunggu">Dilaporkan telah berpindah oleh <b>${esc(lap.dilapor ? lap.dilapor.nama : '-')}</b> pada ${tarikh(lap.t)}${lap.sebab ? `<br>${esc(lap.sebab)}` : ''}<br>Pilih destinasi untuk melengkapkan pertukaran.</div>` : ''}
      ${p ? `<div class="pdh-status menunggu">${p.dilapor ? `Dilaporkan oleh ${esc(p.dilapor.nama)}: ke` : 'Dipohon ke'} <b>${esc(namaOrg(p.ke))}</b>${p.keTeks ? ` (${esc(p.keTeks)})` : ''} pada ${tarikh(p.t)}<br>Sebab: ${esc(p.sebab)}</div>`
        : `<div><label for="pdh-ke">${u.keluar ? 'Kembali ke' : o.pilih === KELUAR ? 'Sebab nyahaktif' : 'Pindah ke'}</label><select class="inp" id="pdh-ke">${pilihan(u.keluar ? '' : u.kodSekolah, dalam)}</select></div>
      ${dalam ? '<p class="m" style="margin:0;font-size:12px;color:var(--t3)">Senarai menunjukkan sekolah dalam skop aplikasi anda. Pertukaran ke pejabat PPD atau sekolah lain diputuskan oleh Superadmin.</p>' : ''}
      <div id="pdh-luar" hidden><label for="pdh-keteks">Destinasi baharu (pilihan)</label><input class="inp" id="pdh-keteks" maxlength="120" placeholder="Contoh: PPD Mukah"></div>
      <div><label for="pdh-sebab">Sebab atau rujukan surat (untuk log audit)</label><textarea class="inp" id="pdh-sebab" rows="2" maxlength="300"></textarea></div>`}
      <div id="pdh-kesan">${p ? kesan(u, p.ke) : ''}</div>
      <div class="pdh-ralat" id="pdh-ralat" hidden></div>
      <div class="pdh-tb"><button type="button" class="pdh-btn" data-t="tutup">Batal</button><button type="button" class="pdh-btn utama" data-t="sah">${p ? 'Luluskan' : u.keluar ? 'Aktifkan semula' : o.pilih === KELUAR ? 'Nyahaktif akaun' : 'Pindahkan'}</button></div>
      ${o.padam ? `<div class="pdh-padam"><div><b>Akaun ini tiada data</b><br>Tiada rekod SK@S, kelas SPM atau aduan. Jika akaun didaftarkan secara silap atau berganda, ia boleh dipadam terus.</div><button type="button" class="pdh-btn bahaya" data-t="padam">Padam terus</button></div>` : ''}`;
    const pilih = m.isi.querySelector('#pdh-ke');
    if (pilih) pilih.addEventListener('change', () => {
      m.isi.querySelector('#pdh-luar').hidden = pilih.value !== KELUAR;
      m.isi.querySelector('#pdh-kesan').innerHTML = kesan(u, pilih.value);
    });
    if (pilih && o.pilih) { pilih.value = o.pilih; pilih.dispatchEvent(new Event('change')); }
    if (lap && lap.sebab) m.isi.querySelector('#pdh-sebab').value = lap.sebab;
    m.isi.addEventListener('click', async e => {
      const t = e.target.closest('[data-t]');
      if (!t) return;
      if (t.dataset.t === 'tutup') return m.tutup();
      if (t.dataset.t === 'padam') {
        if (!(await window.PPDUI.confirm(`Padam ${u.nama}?`, 'Akaun dibuang sepenuhnya dan tidak boleh dikembalikan. Pengguna boleh mendaftar semula jika perlu.', { ok: 'Padam terus' }))) return;
        m.tutup(); return o.padam();
      }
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

  /* ── Ubah nama dan emel pengguna (Superadmin; Admin aplikasi: nama sahaja bagi pengguna sekolah dalam skopnya) ── */
  function ubah(uid, selepas) {
    const u = A.findById(uid);
    if (!u) return;
    // Emel ialah identiti log masuk: hanya Superadmin boleh menukarnya (disemak juga di pelayan)
    const sa = !skopSemasa();
    const m = modal('Ubah maklumat pengguna', `${u.org || namaOrg(u.kodSekolah)}`);
    m.isi.innerHTML = `<div><label for="pdh-nama">Nama penuh</label><input class="inp" id="pdh-nama" maxlength="120" value="${esc(u.nama)}"></div>
      <div><label for="pdh-emel">Emel rasmi</label><input class="inp" id="pdh-emel" type="email" maxlength="120" value="${esc(u.emel)}"${sa ? '' : ' readonly aria-readonly="true" style="opacity:.65"'}></div>
      <p class="m" style="margin:0;font-size:12px;color:var(--t3)">Pengguna log masuk dengan akaun Google bagi emel ini.${sa ? '' : ' Hanya Superadmin boleh menukar emel.'} Untuk menukar sekolah, gunakan Pindah.</p>
      <div class="pdh-ralat" id="pdh-ralat" hidden></div>
      <div class="pdh-tb"><button type="button" class="pdh-btn" data-t="tutup">Batal</button><button type="button" class="pdh-btn utama" data-t="simpan">Simpan</button></div>`;
    m.isi.addEventListener('click', e => {
      const t = e.target.closest('[data-t]');
      if (!t) return;
      if (t.dataset.t === 'tutup') return m.tutup();
      const nama = A.besar(m.isi.querySelector('#pdh-nama').value), emel = sa ? A.normEmail(m.isi.querySelector('#pdh-emel').value) : A.normEmail(u.emel);
      const ralat = m.isi.querySelector('#pdh-ralat');
      const gagal = x => { ralat.textContent = x; ralat.hidden = false; };
      if (nama.length < 3) return gagal('Masukkan nama penuh seperti dalam rekod rasmi.');
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emel) || !A.domainRasmi(emel)) return gagal(`Gunakan emel rasmi KPM (${A.DOMAIN_RASMI.map(d => '@' + d).join(' atau ')}).`);
      const lain = A.findByEmail(emel);
      if (lain && lain.id !== u.id) return gagal(`Emel ini sudah digunakan oleh ${lain.nama}.`);
      if (nama === u.nama && emel === A.normEmail(u.emel)) return m.tutup();
      A.saveUsers(A.users().map(x => x.id === u.id ? { ...x, nama, emel } : x));
      m.tutup();
      toast(`Maklumat ${nama} dikemas kini`);
      if (selepas) selepas();
    });
  }

  /* Panel dalam Urus Pengguna (Superadmin; Admin aplikasi bagi skopnya): permohonan menunggu + akaun keluar daerah */
  async function panel(el, selepas) {
    if (!el) return;
    const s = await status(true);
    const menunggu = s.menunggu || [], keluar = s.keluar || [];
    if (!menunggu.length && !keluar.length) { el.innerHTML = ''; el.hidden = true; return; }
    el.hidden = false;
    el.innerHTML = `${menunggu.length ? `<div class="pdh-panel"><h4>Permohonan tukar sekolah (${menunggu.length})</h4>${menunggu.map(p => `<div class="pdh-kad">
        <div><b>${esc(p.nama)}</b>: ${esc(namaOrg(p.dari))} → <b>${esc(namaOrg(p.ke))}</b>${p.keTeks ? ` (${esc(p.keTeks)})` : ''}</div>
        <div class="m">${tarikh(p.t)} · ${esc(p.sebab)}</div>
        ${p.dilapor ? `<div class="m">Dilaporkan oleh ${esc(p.dilapor.nama)} (Pentadbir sekolah)</div>` : ''}
        ${p.bolehLulus === false ? '<div class="m"><b>Destinasi di luar skop aplikasi anda.</b> Superadmin akan memutuskan permohonan ini.</div>'
          : `<div class="tb"><button type="button" class="pdh-btn utama" data-lulus="${esc(p.uid)}">${p.ke ? 'Semak &amp; luluskan' : 'Pilih destinasi &amp; pindahkan'}</button><button type="button" class="pdh-btn bahaya" data-tolak="${esc(p.uid)}" data-nama="${esc(p.nama)}">Tolak</button></div>`}</div>`).join('')}</div>` : ''}
      ${keluar.length ? `<details class="pdh-panel"><summary style="cursor:pointer;font-weight:700;color:var(--t1)">Akaun keluar daerah (${keluar.length})</summary>${keluar.map(k => `<div class="pdh-kad">
        <div><b>${esc(k.nama)}</b> · ${esc(k.emel)}</div>
        <div class="m">Keluar ${tarikh(k.keluar.t)} dari ${esc(namaOrg(k.keluar.dari))}${k.keluar.ke ? ` ke ${esc(k.keluar.ke)}` : ''}</div>
        <div class="tb"><button type="button" class="pdh-btn" data-aktif="${esc(k.id)}">Aktifkan semula</button></div></div>`).join('')}</details>` : ''}`;
    el.onclick = e => {
      const l = e.target.closest('[data-lulus]'), t = e.target.closest('[data-tolak]'), a = e.target.closest('[data-aktif]');
      const semula = () => { panel(el, selepas); if (selepas) selepas(); };
      if (l) {
        const p = menunggu.find(x => x.uid === l.dataset.lulus);
        if (p && !p.ke) pindah(p.uid, { laporan: p, selepas: semula }); else pindah(l.dataset.lulus, { permohonan: p, selepas: semula });
      }
      if (t) tolak(t.dataset.tolak, t.dataset.nama, semula);
      if (a) pindah(a.dataset.aktif, { selepas: semula });
    };
  }

  /* ── Pengesahan pendaftaran sendiri (Pentadbir sekolah, Admin, Superadmin) ── */
  const belumSah = kod => A.users().filter(u => u.belumSah && !u.keluar && (!kod || u.kodSekolah === kod)).sort((a, b) => a.belumSah - b.belumSah);
  // Sekolah yang ada sekurang-kurangnya seorang Pentadbir Sekolah yang sah (berdasarkan senarai pengguna yang dilihat)
  const adaPentadbir = kod => !!kod && A.users().some(u => u.kodSekolah === kod && !u.keluar && !u.belumSah && (u.roles || []).some(r => r.startsWith('sekolah_')));
  // Sekolah (bukan pejabat) tanpa Pentadbir Sekolah: untuk Superadmin dan Admin yang melihat semua pengguna
  const tanpaPentadbir = () => A.organisasi().filter(o => o.jenis !== 'Pejabat' && !adaPentadbir(o.kod));
  // Pengguna belum disahkan tidak melihat rakan sekolah: guna jawapan pelayan (ya/tidak sahaja). undefined = belum diketahui.
  const adaPentadbirSaya = () => (cache && typeof cache.adaPentadbir === 'boolean' ? cache.adaPentadbir : undefined);
  function kadSah(u, sekolahSahaja) {
    return `<div class="pdh-kad" data-uid="${esc(u.id)}">
      <div><b>${esc(u.nama)}</b> · ${esc(u.emel)}</div>
      <div class="m">${sekolahSahaja ? '' : `${esc(u.org || namaOrg(u.kodSekolah))} · `}mendaftar ${tarikh(u.belumSah)}</div>
      <div class="tb"><button type="button" class="pdh-btn utama" data-sah="1">Sahkan</button><button type="button" class="pdh-btn bahaya" data-sah="0">Bukan dari sekolah ini</button></div></div>`;
  }
  async function putusSah(uid, terima, el) {
    const u = A.findById(uid);
    if (!terima && !(await window.PPDUI.confirm(`Tolak pendaftaran ${u ? u.nama : ''}?`, 'Akaun ini akan dibuang. Jika pengguna sebenarnya bertugas di sekolah lain, mereka boleh mendaftar semula dengan sekolah yang betul.', { ok: 'Tolak & buang' }))) return false;
    try { await fetch('/api/pengguna/sah', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ uid, terima }) }).then(async r => { const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.ralat || 'Gagal.'); }); }
    catch (e) { toast(e.message); return false; }
    toast(terima ? `${u ? u.nama : 'Pengguna'} disahkan` : 'Pendaftaran ditolak');
    berubah();
    return true;
  }
  function panelSah(el, kod, selepas) {
    if (!el) return;
    const ls = belumSah(kod);
    if (!ls.length) { el.innerHTML = ''; el.hidden = true; return; }
    el.hidden = false;
    el.innerHTML = `<div class="pdh-panel"><h4>Pendaftaran menunggu pengesahan (${ls.length})</h4>
      <p class="m" style="margin:0 0 4px;font-size:12px;color:var(--t3)">Pengguna ini mendaftar sendiri. Sehingga disahkan, mereka hanya melihat data sendiri.</p>${ls.map(u => kadSah(u, !!kod)).join('')}</div>`;
    el.onclick = async e => {
      const b = e.target.closest('[data-sah]');
      if (!b) return;
      b.disabled = true;
      if (await putusSah(b.closest('[data-uid]').dataset.uid, b.dataset.sah === '1')) setTimeout(() => { panelSah(el, kod, selepas); if (selepas) selepas(); }, 60);
      else b.disabled = false;
    };
  }

  /* ── Pentadbir sekolah: pengguna sekolah (sahkan pendaftaran, laporkan guru yang telah berpindah) ── */
  async function sekolah() {
    const me = A.currentUser();
    if (!me) return;
    // Urus pengguna sekolah hanya dalam peranan aktif Pentadbir Sekolah; sebagai Pengguna Biasa, hanya permohonan pindah diri sendiri
    const s = A.session && A.session();
    if (!s || s.level !== 'sekolah') { toast('Tukar peranan kepada Pentadbir Sekolah untuk mengurus pengguna sekolah.'); return; }
    const m = modal('Pengguna sekolah', `${me.org || namaOrg(me.kodSekolah)} · pengesahan pendaftaran dan pertukaran guru`, true);
    const lukis = async () => {
      const st = await status(true);
      const lapor = new Map((st.sekolah || []).map(x => [x.uid, x]));
      const ahli = A.users().filter(u => u.kodSekolah === me.kodSekolah && !u.keluar && !u.belumSah && u.id !== me.id).sort((a, b) => a.nama.localeCompare(b.nama, 'ms'));
      m.isi.innerHTML = `<div id="pdh-sah"></div>
        <div class="pdh-panel"><h4>Guru dan staf (${ahli.length})</h4>
        <p style="margin:0 0 6px;font-size:12px;color:var(--t3)">Jika seseorang telah berpindah atau bersara tetapi belum memohon, laporkan di sini. Superadmin akan melengkapkan pertukaran dan kelas SPM mereka akan dilepaskan untuk diserahkan.</p>
        <input class="inp" id="pdh-cari" type="search" placeholder="Cari nama" aria-label="Cari nama" style="max-width:360px">
        <div id="pdh-ahli">${ahli.map(u => `<div class="pdh-kad" data-nama="${esc(u.nama.toLowerCase())}" style="flex-direction:row;align-items:center;justify-content:space-between;gap:8px">
          <div style="min-width:0"><b>${esc(u.nama)}</b>${lapor.has(u.id) ? `<div class="m">${lapor.get(u.id).dilapor ? 'Telah dilaporkan berpindah' : 'Telah memohon pertukaran'}, menunggu Superadmin</div>` : ''}</div>
          ${lapor.has(u.id) ? '' : `<button type="button" class="pdh-btn" style="min-height:32px;font-size:12.5px" data-lapor="${esc(u.id)}">Laporkan berpindah</button>`}</div>`).join('') || '<p>Tiada pengguna lain.</p>'}</div></div>`;
      panelSah(m.isi.querySelector('#pdh-sah'), me.kodSekolah, lukis);
      m.isi.querySelector('#pdh-cari').addEventListener('input', e => {
        const q = e.target.value.trim().toLowerCase();
        m.isi.querySelectorAll('#pdh-ahli [data-nama]').forEach(x => { x.hidden = !!q && !x.dataset.nama.includes(q); });
      });
    };
    m.isi.innerHTML = '<p>Memuatkan…</p>';
    m.isi.addEventListener('click', e => { const b = e.target.closest('[data-lapor]'); if (b) lapor(b.dataset.lapor, lukis); });
    lukis();
  }
  function lapor(uid, selepas) {
    const u = A.findById(uid);
    if (!u) return;
    const m = modal('Laporkan telah berpindah', u.nama);
    m.isi.innerHTML = `<div><label for="pdh-ke2">Ke mana (jika diketahui)</label><select class="inp" id="pdh-ke2"><option value="">Tidak diketahui</option>${pilihan(u.kodSekolah).replace('<option value="">Pilih…</option>', '')}</select></div>
      <div><label for="pdh-sebab2">Maklumat pertukaran</label><textarea class="inp" id="pdh-sebab2" rows="3" maxlength="300" placeholder="Contoh: Bertukar ke SMK Mukah berkuat kuasa 2 Januari 2027"></textarea></div>
      <div class="pdh-ralat" id="pdh-ralat" hidden></div>
      <div class="pdh-tb"><button type="button" class="pdh-btn" data-t="tutup">Batal</button><button type="button" class="pdh-btn utama" data-t="hantar">Hantar kepada Superadmin</button></div>`;
    m.isi.addEventListener('click', async e => {
      const t = e.target.closest('[data-t]');
      if (!t) return;
      if (t.dataset.t === 'tutup') return m.tutup();
      t.disabled = true;
      try {
        await panggil({ tindakan: 'lapor', uid, ke: m.isi.querySelector('#pdh-ke2').value, sebab: m.isi.querySelector('#pdh-sebab2').value });
        berubah(); m.tutup(); toast('Laporan dihantar kepada Superadmin'); if (selepas) selepas();
      } catch (err) { t.disabled = false; const r = m.isi.querySelector('#pdh-ralat'); r.textContent = err.message; r.hidden = false; }
    });
  }

  function toast(m) { if (window.toast) window.toast(m); else if (window.PPDUI && PPDUI.toast) PPDUI.toast(m); }

  window.PPDPindah = { mohon, pindah, ubah, panel, panelSah, sekolah, belumSah, adaPentadbir, tanpaPentadbir, adaPentadbirSaya, status, KELUAR, apabilaBerubah: f => dengar.add(f) };
})();
