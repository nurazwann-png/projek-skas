/* Penambahbaikan Pembantu AI (Superadmin) — dalam modal #modal-pbmb di ppd-dalat.html.
   AI hanya MENCADANGKAN nota daripada maklum balas 👎; Superadmin meluluskan, mengubah, mematikan atau memadam.
   Nota aktif dimasukkan ke arahan Pembantu untuk jawapan seterusnya. */
(function () {
  const API = '/api/ai/pembantu/penambahbaikan';
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const SEBAB = { salah: 'Maklumat salah', tidak_jelas: 'Tidak jelas', tidak_menjawab: 'Tidak menjawab soalan', lain: 'Lain-lain' };
  const tarikh = t => new Date(t).toLocaleDateString('ms-MY', { day: 'numeric', month: 'short', year: 'numeric' });
  let data = null, cadangan = null, sibuk = false;

  const gaya = document.createElement('style');
  gaya.textContent = `
#pbmb-isi{font-size:13px;color:var(--t2)}
#pbmb-isi h3{font-size:13px;font-weight:800;color:var(--t1);margin:18px 0 8px;text-transform:uppercase;letter-spacing:.04em}
#pbmb-isi .st{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}
#pbmb-isi .st div{border:1px solid var(--border);border-radius:8px;padding:10px}
#pbmb-isi .st b{display:block;font-size:20px;color:var(--t1)}
#pbmb-isi .kad{border:1px solid var(--border);border-radius:8px;padding:10px 12px;margin-bottom:8px;display:flex;flex-direction:column;gap:6px}
#pbmb-isi .kad.mati{opacity:.6}
#pbmb-isi .meta{font-size:11.5px;color:var(--t3)}
#pbmb-isi .tb{display:flex;flex-wrap:wrap;gap:6px}
#pbmb-isi button{border:1px solid var(--border);background:var(--surface);color:var(--t1);border-radius:7px;padding:6px 11px;min-height:34px;font:600 12.5px inherit;cursor:pointer}
#pbmb-isi button.utama{background:var(--navy,#13406e);border-color:var(--navy,#13406e);color:#fff}
#pbmb-isi button.bahaya{color:#b42318}
#pbmb-isi button:disabled{opacity:.55;cursor:default}
#pbmb-isi textarea{width:100%;box-sizing:border-box;font:inherit;font-size:13px;border:1px solid var(--border);border-radius:7px;padding:7px 9px;min-height:64px;resize:vertical}
#pbmb-isi .ralat{color:#b42318}
#pbmb-isi .nota-info{background:#fbf3e1;border:1px solid #e5c066;color:#7a5410;border-radius:8px;padding:8px 10px}
#pbmb-isi details summary{cursor:pointer;font-weight:600;color:var(--t1)}
@media (max-width:480px){#pbmb-isi .st{grid-template-columns:1fr}}`;
  document.head.appendChild(gaya);

  const isi = () => document.getElementById('pbmb-isi');
  async function panggil(badan) {
    const res = await fetch(API, badan ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(badan) } : undefined);
    const j = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(j.ralat || 'Permintaan gagal.');
    return j;
  }

  async function muat() {
    try { data = await panggil(); papar(); }
    catch (e) { isi().innerHTML = `<p class="ralat">${esc(e.message)}</p>`; }
  }

  function kadNota(n) {
    return `<div class="kad${n.aktif ? '' : ' mati'}" data-id="${esc(n.id)}">
      <div class="teks">${esc(n.teks)}</div>
      <div class="meta">${n.sumber === 'ai' ? 'Dicadangkan AI' : 'Ditulis manual'} · diluluskan ${esc(n.namaOleh)} · ${tarikh(n.t)}${n.aktif ? '' : ' · <b>tidak aktif</b>'}</div>
      <div class="tb"><button type="button" data-t="ubah">Ubah</button><button type="button" data-t="togol">${n.aktif ? 'Matikan' : 'Aktifkan'}</button><button type="button" class="bahaya" data-t="padam">Padam</button></div>
    </div>`;
  }

  function papar() {
    const s = data.stat, jumlah = s.suka + s.tidak;
    isi().innerHTML = `
      <div class="st">
        <div><b>${s.suka}</b>Jawapan membantu</div>
        <div><b>${s.tidak}</b>Tidak membantu${jumlah ? ` (${Math.round(s.tidak / jumlah * 100)}%)` : ''}</div>
        <div><b>${s.tidak30}</b>Tidak membantu, 30 hari terakhir</div>
      </div>
      <h3>Cadangan pembaikan oleh AI</h3>
      <p>AI meneliti maklum balas negatif dan mencadangkan nota panduan. Tiada apa berubah sehingga anda <b>meluluskan</b> setiap nota.</p>
      <div class="tb"><button type="button" class="utama" data-t="analisis" ${s.tidak ? '' : 'disabled'}>Analisis maklum balas</button></div>
      <div id="pbmb-cadangan">${paparCadangan()}</div>
      <h3>Nota aktif untuk Pembantu (${data.nota.filter(n => n.aktif).length})</h3>
      <div class="nota-info">Nota ini ditambah ke arahan Pembantu. Nota tidak boleh mengatasi perlindungan maklumat sensitif. Elakkan nama orang dan data peribadi.</div>
      <div id="pbmb-nota" style="margin-top:8px">${data.nota.map(kadNota).join('') || '<p>Belum ada nota.</p>'}</div>
      <details style="margin-top:6px"><summary>Tambah nota sendiri</summary>
        <label for="pbmb-baru" style="display:block;margin:8px 0 4px">Nota panduan (maks 500 aksara)</label>
        <textarea id="pbmb-baru" maxlength="500" placeholder="Contoh: Untuk soalan muat naik markah Excel, ingatkan bahawa templat mesti dimuat turun daripada butang Templat Excel."></textarea>
        <div class="tb" style="margin-top:6px"><button type="button" class="utama" data-t="tambah">Simpan &amp; aktifkan</button></div>
      </details>
      <h3>Maklum balas negatif terkini</h3>
      ${data.terkini.length ? data.terkini.map(x => `<details class="kad"><summary>${esc(x.soalan.slice(0, 120))}</summary>
        <div class="meta">${tarikh(x.t)} · ${esc(x.halaman || '-')}${x.sebab ? ` · ${SEBAB[x.sebab] || ''}` : ''}</div>
        ${x.komen ? `<div><b>Komen:</b> ${esc(x.komen)}</div>` : ''}
        <div style="white-space:pre-wrap"><b>Jawapan Pembantu:</b> ${esc(x.jawapan)}</div></details>`).join('') : '<p>Tiada maklum balas negatif.</p>'}`;
  }

  function paparCadangan() {
    if (!cadangan) return '';
    if (cadangan.ralat) return `<p class="ralat">${esc(cadangan.ralat)}</p>`;
    return `<p style="margin-top:10px"><b>Ringkasan (${cadangan.dianalisis} maklum balas):</b> ${esc(cadangan.ringkasan)}</p>` +
      (cadangan.cadangan.length ? cadangan.cadangan.map((c, i) => `<div class="kad" data-c="${i}">
        <label for="pbmb-c${i}" class="meta">Cadangan ${i + 1} · disokong ${c.bilangan} maklum balas. Anda boleh mengubah teks sebelum meluluskan.</label>
        <textarea id="pbmb-c${i}" maxlength="500">${esc(c.teks)}</textarea>
        <div class="meta">Alasan: ${esc(c.alasan)}</div>
        <div class="tb"><button type="button" class="utama" data-t="lulus">Luluskan</button><button type="button" data-t="abai">Abaikan</button></div>
      </div>`).join('') : '<p>Tiada cadangan baharu.</p>');
  }

  async function tindak(btn) {
    if (sibuk) return;
    const t = btn.dataset.t, kad = btn.closest('.kad'), id = kad?.dataset.id;
    const nota = id && data.nota.find(n => n.id === id);
    sibuk = true; btn.disabled = true;
    try {
      if (t === 'analisis') {
        btn.textContent = 'Menganalisis…';
        try { cadangan = await panggil({ tindakan: 'analisis' }); } catch (e) { cadangan = { ralat: e.message }; }
      } else if (t === 'lulus') {
        const i = +kad.dataset.c, c = cadangan.cadangan[i];
        await panggil({ tindakan: 'simpan', teks: kad.querySelector('textarea').value, sumber: 'ai', asas: c.alasan });
        cadangan.cadangan.splice(i, 1);
      } else if (t === 'abai') {
        cadangan.cadangan.splice(+kad.dataset.c, 1);
      } else if (t === 'tambah') {
        await panggil({ tindakan: 'simpan', teks: document.getElementById('pbmb-baru').value });
      } else if (t === 'togol') {
        await panggil({ tindakan: 'simpan', id, teks: nota.teks, aktif: !nota.aktif });
      } else if (t === 'ubah') {
        kad.querySelector('.teks').outerHTML = `<label class="meta" for="pbmb-u-${esc(id)}">Ubah nota</label><textarea id="pbmb-u-${esc(id)}" maxlength="500">${esc(nota.teks)}</textarea>`;
        kad.querySelector('.tb').innerHTML = '<button type="button" class="utama" data-t="simpan-ubah">Simpan</button><button type="button" data-t="batal">Batal</button>';
        kad.querySelector('textarea').focus();
        return;
      } else if (t === 'simpan-ubah') {
        await panggil({ tindakan: 'simpan', id, teks: kad.querySelector('textarea').value, aktif: nota.aktif });
      } else if (t === 'padam') {
        if (kad.dataset.sah !== '1') { kad.dataset.sah = '1'; btn.textContent = 'Sahkan padam'; return; }
        await panggil({ tindakan: 'padam', id });
      }
      data = await panggil();
      papar();
    } catch (e) {
      const p = document.createElement('p'); p.className = 'ralat'; p.textContent = e.message;
      (kad || isi()).appendChild(p);
    } finally {
      sibuk = false; if (document.contains(btn)) btn.disabled = false;
    }
  }

  document.addEventListener('click', e => {
    const b = e.target.closest('#pbmb-isi button[data-t]');
    if (b) tindak(b);
  });
  window.PPDPenambahbaikan = { muat };
})();
