/* Profil Saya: satu profil pengguna untuk semua aplikasi portal (koleksi ppd_profil, disegerakkan ke pelayan).
   Dibuka dari menu profil di dashboard (Portal PPD Dalat); SK@S dan aplikasi lain membaca profil yang sama.
   Medan: nama (akaun), jawatan (senarai standard + taip), gred, mata pelajaran (sekolah), tahun mula berkhidmat. */
(function () {
  const JAWATAN_SEKOLAH = ['Pengetua', 'Guru Besar', 'Penolong Kanan Pentadbiran', 'Penolong Kanan Hal Ehwal Murid',
    'Penolong Kanan Kokurikulum', 'Penolong Kanan Petang', 'Penolong Kanan Pendidikan Khas', 'Penolong Kanan Tingkatan Enam',
    'Guru Kanan Mata Pelajaran', 'Guru Cemerlang', 'Guru'];
  const JAWATAN_PPD = ['Pegawai Pendidikan Daerah', 'Timbalan Pegawai Pendidikan Daerah', 'Ketua Sektor', 'Ketua Unit',
    'Penolong Pegawai Pendidikan Daerah', 'Pegawai Pendidikan'];
  const GRED = ['DG9', 'DG10', 'DG12', 'DG13', 'DG14', 'Gred Khas C (JUSA C)', 'Gred Khas B (JUSA B)', 'Gred Khas A (JUSA A)'];
  // Gred lama → gred baharu (DG41→DG9, DG44→DG10, DG48→DG12, DG52→DG13, DG54→DG14)
  const GRED_BAHARU = { DG41: 'DG9', DG44: 'DG10', DG48: 'DG12', DG52: 'DG13', DG54: 'DG14' };
  const gredBaharu = g => GRED_BAHARU[String(g || '').toUpperCase().replace(/\s+/g, '')] || String(g || '').trim();
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  const pejabat = u => { const o = (PPDAuth.organisasi ? PPDAuth.organisasi() : []).find(x => x.kod === u?.kodSekolah); return o?.jenis === 'Pejabat'; };
  const senaraiJawatan = u => (pejabat(u) ? JAWATAN_PPD : JAWATAN_SEKOLAH);

  /** HTML medan jawatan (senarai + "Lain-lain") dan gred. cls: kelas input; gayaLabel: gaya label (pilihan). */
  function medan(px, jawatan, gred, { cls = 'fi', gayaLabel = '', senarai = JAWATAN_SEKOLAH } = {}) {
    const j = jawatan || '', g = gredBaharu(gred);
    const lainJ = j && !senarai.includes(j), lainG = g && !GRED.includes(g);
    const lbl = t => gayaLabel ? `<label style="${gayaLabel}">${t}</label>` : `<label class="fl">${t}</label>`;
    const gaya = 'width:100%;box-sizing:border-box';
    return `<div class="fg">${lbl('Jawatan')}
        <select class="${cls}" id="${px}-jawatan" style="${gaya}">
          <option value="">-- Pilih jawatan --</option>
          ${senarai.map(x => `<option${x === j ? ' selected' : ''}>${esc(x)}</option>`).join('')}
          <option value="__lain"${lainJ ? ' selected' : ''}>Lain-lain (taip)</option>
        </select>
        <input class="${cls}" id="${px}-jawatan-lain" value="${esc(lainJ ? j : '')}" placeholder="Taip jawatan" maxlength="60" style="${gaya};margin-top:6px"${lainJ ? '' : ' hidden'}>
      </div>
      <div class="fg">${lbl('Gred')}
        <select class="${cls}" id="${px}-gred" style="${gaya}">
          <option value="">-- Pilih gred --</option>
          ${GRED.map(x => `<option${x === g ? ' selected' : ''}>${esc(x)}</option>`).join('')}
          <option value="__lain"${lainG ? ' selected' : ''}>Lain-lain (taip)</option>
        </select>
        <input class="${cls}" id="${px}-gred-lain" value="${esc(lainG ? g : '')}" placeholder="Contoh: N19, W29" maxlength="20" style="${gaya};margin-top:6px;text-transform:uppercase"${lainG ? '' : ' hidden'}>
      </div>`;
  }
  function pasang(px) {
    ['jawatan', 'gred'].forEach(k => {
      const sel = document.getElementById(`${px}-${k}`), lain = document.getElementById(`${px}-${k}-lain`);
      sel.addEventListener('change', () => { lain.hidden = sel.value !== '__lain'; if (!lain.hidden) lain.focus(); });
    });
  }
  function baca(px) {
    const v = k => {
      const sel = document.getElementById(`${px}-${k}`).value;
      return sel === '__lain' ? document.getElementById(`${px}-${k}-lain`).value.replace(/\s+/g, ' ').trim() : sel;
    };
    const g = v('gred');
    return { jawatan: v('jawatan'), gred: GRED.includes(g) ? g : gredBaharu(g.toUpperCase().replace(/\s+/g, '')) };
  }
  const teks = p => [p.jawatan, gredBaharu(p.gred)].filter(Boolean).join(' · ');
  const lengkap = p => Boolean(p && p.jawatan && p.gred);

  // Nama: pengguna boleh membetulkan nama sendiri dalam akaun portal
  async function simpanNama(u, nama) {
    try {
      const j = await (await fetch('/api/stor', { cache: 'no-store' })).json();
      const saya = (j.stor?.ppd_users || []).find(x => x.id === u.id);
      if (!saya) return { ok: false, mesej: 'Akaun anda tidak dijumpai.' };
      const res = await fetch('/api/stor', { method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ops: [{ k: 'ppd_users', set: { [u.id]: { ...saya, nama } } }] }) });
      const h = await res.json().catch(() => ({}));
      if (!res.ok || (h.ditolak || []).length) return { ok: false, mesej: (h.ditolak || [])[0]?.sebab || 'Pelayan menolak perubahan nama.' };
      if (window.PPDSegerak) await PPDSegerak.muat();
      return { ok: true };
    } catch { return { ok: false, mesej: 'Tidak dapat menghubungi pelayan. Cuba lagi.' }; }
  }

  function gaya() {
    if (document.getElementById('ppd-profil-gaya')) return;
    const st = document.createElement('style');
    st.id = 'ppd-profil-gaya';
    st.textContent = `
      .pp-ov{position:fixed;inset:0;z-index:900;display:flex;align-items:center;justify-content:center;padding:20px;background:rgba(7,28,51,.5)}
      .pp-kad{background:#fff;color:#0f172a;border-radius:16px;padding:24px;max-width:480px;width:100%;box-shadow:0 20px 60px rgba(0,0,0,.25);max-height:90vh;overflow-y:auto;font:14px/1.45 system-ui,-apple-system,'Segoe UI',sans-serif}
      .pp-kad h2{margin:0 0 2px;font-size:17px;font-weight:800;color:#0b1f3a}
      .pp-kad .pp-sub{font-size:12px;color:#64748b;margin-bottom:18px}
      .pp-kad .pp-grid{display:grid;gap:13px}
      .pp-kad .pp-dua{display:grid;grid-template-columns:1fr 1fr;gap:12px}
      @media(max-width:480px){.pp-kad .pp-dua{grid-template-columns:1fr}}
      .pp-kad .fg{display:flex;flex-direction:column;min-width:0}
      .pp-kad .fl{font-size:11.5px;font-weight:700;color:#334155;margin-bottom:4px}
      .pp-kad .pp-in{border:1.5px solid #cbd5e1;border-radius:9px;padding:8px 10px;font:inherit;font-size:13.5px;background:#fff;color:#0f172a}
      .pp-kad .pp-in:focus{outline:none;border-color:#13406e;box-shadow:0 0 0 3px rgba(19,64,110,.12)}
      .pp-kad .pp-in[readonly]{background:#f1f5f9;color:#475569}
      .pp-kad .pp-nota{font-size:11px;color:#64748b;margin-top:3px}
      .pp-kad .pp-guna{margin-top:14px;padding:10px 12px;border-radius:10px;background:#f1f5f9;font-size:11.5px;color:#475569}
      .pp-kad .pp-ralat{color:#b42318;font-size:12px;font-weight:600}
      .pp-kad .pp-btn{display:flex;gap:10px;justify-content:flex-end;margin-top:18px}
      .pp-kad .pp-btn button{padding:9px 18px;border-radius:9px;font:inherit;font-size:13px;font-weight:700;cursor:pointer}
      .pp-kad .pp-batal{border:1.5px solid #cbd5e1;background:#fff;color:#0f172a}
      .pp-kad .pp-simpan{border:none;background:#0b1f3a;color:#fff}
      .pp-kad .pp-simpan:disabled{opacity:.5}`;
    document.head.appendChild(st);
  }

  /** Buka borang Profil Saya. selepas(): dipanggil selepas disimpan. */
  function buka({ selepas } = {}) {
    const u = PPDAuth.currentUser ? PPDAuth.currentUser() : null;
    if (!u) return;
    gaya();
    document.getElementById('ppd-profil-modal')?.remove();
    const p = PPDData.skas.profil(u.id) || {};
    const org = (PPDAuth.organisasi ? PPDAuth.organisasi() : []).find(x => x.kod === u.kodSekolah);
    const sekolah = !pejabat(u);
    const ov = document.createElement('div');
    ov.id = 'ppd-profil-modal'; ov.className = 'pp-ov';
    ov.innerHTML = `<div class="pp-kad" role="dialog" aria-modal="true" aria-labelledby="pp-tajuk">
      <h2 id="pp-tajuk">Profil Saya</h2>
      <div class="pp-sub">Satu profil untuk semua aplikasi Portal PPD Dalat.</div>
      <div class="pp-grid">
        <div class="fg"><label class="fl" for="pp-nama">Nama Penuh</label><input class="pp-in" id="pp-nama" value="${esc(u.nama)}" maxlength="120" style="text-transform:uppercase"></div>
        <div class="pp-dua">
          <div class="fg"><label class="fl">E-mel</label><input class="pp-in" value="${esc(u.emel)}" readonly></div>
          <div class="fg"><label class="fl">${sekolah ? 'Sekolah' : 'Pejabat'}</label><input class="pp-in" value="${esc(org?.nama || u.kodSekolah || '')}" readonly></div>
        </div>
        <div class="pp-dua">${medan('pp', p.jawatan, p.gred, { cls: 'pp-in', senarai: senaraiJawatan(u) })}</div>
        <div class="pp-dua">
          ${sekolah ? `<div class="fg"><label class="fl" for="pp-mp">Mata Pelajaran</label><input class="pp-in" id="pp-mp" value="${esc(p.mataPelajaran || '')}" placeholder="cth. Matematik, Sains"></div>` : ''}
          <div class="fg"><label class="fl" for="pp-tahun">Tahun Mula Berkhidmat</label><input class="pp-in" id="pp-tahun" type="number" min="1970" max="${new Date().getFullYear()}" value="${esc(p.tahunMula || '')}" placeholder="cth. 2015"></div>
        </div>
      </div>
      <div class="pp-guna">Digunakan oleh SK@S (senarai guru dan PPS) dan MyKeberhasilan PBPPP (jawatan dan gred untuk pelantikan PP1/PP2). E-mel ialah akaun log masuk Google dan tidak boleh diubah.</div>
      <p class="pp-ralat" id="pp-ralat" hidden></p>
      <div class="pp-btn"><button type="button" class="pp-batal" id="pp-batal">Batal</button><button type="button" class="pp-simpan" id="pp-simpan">Simpan Profil</button></div>
    </div>`;
    document.body.appendChild(ov);
    pasang('pp');
    const tutup = () => ov.remove();
    ov.addEventListener('click', e => { if (e.target === ov) tutup(); });
    ov.addEventListener('keydown', e => { if (e.key === 'Escape') tutup(); });
    document.getElementById('pp-batal').addEventListener('click', tutup);
    document.getElementById('pp-nama').focus();
    document.getElementById('pp-simpan').addEventListener('click', async () => {
      const btn = document.getElementById('pp-simpan'), ralat = document.getElementById('pp-ralat');
      const nama = PPDAuth.besar(document.getElementById('pp-nama').value.trim() || u.nama);
      const { jawatan, gred } = baca('pp');
      const tahunMula = parseInt(document.getElementById('pp-tahun').value, 10) || null;
      const mp = sekolah ? document.getElementById('pp-mp').value.trim() : (p.mataPelajaran || '');
      btn.disabled = true; btn.textContent = 'Menyimpan…'; ralat.hidden = true;
      PPDData.skas.saveProfil(u.id, { ...PPDData.skas.profil(u.id), jawatan, gred, mataPelajaran: mp, tahunMula });
      if (nama !== u.nama) {
        const r = await simpanNama(u, nama);
        if (!r.ok) { ralat.textContent = `Profil disimpan, tetapi nama tidak dikemas kini: ${r.mesej}`; ralat.hidden = false; btn.disabled = false; btn.textContent = 'Simpan Profil'; selepas?.(); return; }
      }
      tutup();
      selepas?.();
    });
  }

  window.PPDProfil = { JAWATAN_SEKOLAH, JAWATAN_PPD, GRED, gredBaharu, medan, pasang, baca, teks, lengkap, buka, senaraiJawatan };
})();
