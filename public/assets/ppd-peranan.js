/* Tukar peranan aktif dari dalam mana-mana aplikasi portal (SK@S, Analitik SPM, e-Fasiliti, Analisis PPK, Laporan).
   PPDPeranan.buka(butang) memaparkan senarai peranan di bawah butang; pilihan menukar peranan dan memuat semula halaman
   supaya aplikasi dibina semula mengikut peranan baharu. Peranan hanya boleh dipilih daripada yang dimiliki pengguna. */
(function () {
  if (window.PPDPeranan || !window.PPDAuth) return;
  const A = window.PPDAuth;
  const css = document.createElement('style');
  css.textContent = `
.pp-menu{position:fixed;z-index:950;min-width:240px;max-width:calc(100vw - 24px);padding:8px;background:#fff;border:1px solid #dde3eb;border-radius:14px;box-shadow:0 18px 44px rgba(2,12,27,.22);font:13px/1.4 'Public Sans',system-ui,sans-serif;color:#1a2433}
.pp-menu .lbl{display:block;padding:4px 8px 6px;font-size:11px;font-weight:700;letter-spacing:.05em;text-transform:uppercase;color:#6b7686}
.pp-menu button{display:flex;align-items:center;gap:10px;width:100%;padding:8px 10px;border:0;border-radius:9px;background:none;font:inherit;font-weight:600;color:inherit;cursor:pointer;text-align:left}
.pp-menu button:hover{background:#f2f5f9}
.pp-menu button:focus-visible{outline:2px solid #c8962a;outline-offset:1px}
.pp-menu button[aria-checked="true"]{background:color-mix(in srgb,var(--lv) 10%,#fff);color:var(--lv);cursor:default}
.pp-menu .dot{width:9px;height:9px;border-radius:50%;background:var(--lv);flex-shrink:0}
.pp-menu small{display:block;font-size:11px;font-weight:500;color:#6b7686}
.pp-menu .aktif{margin-left:auto;font-size:10.5px;font-weight:700}`;
  document.head.appendChild(css);

  let menu = null, asal = null;
  function tutup() {
    if (!menu) return;
    menu.remove(); menu = null;
    document.removeEventListener('pointerdown', luar, true);
    document.removeEventListener('keydown', kekunci, true);
    if (asal) { asal.setAttribute('aria-expanded', 'false'); asal.focus(); asal = null; }
  }
  function luar(e) { if (menu && !menu.contains(e.target) && e.target !== asal && !asal?.contains(e.target)) tutup(); }
  function kekunci(e) { if (e.key === 'Escape') { e.preventDefault(); tutup(); } }

  function levels() {
    const s = A.session(), u = s && A.findById(s.uid);
    return u ? { u, aktif: s.level, senarai: A.levelsFor(u) } : null;
  }

  function buka(butang) {
    if (menu) { tutup(); return; }
    const x = levels();
    if (!x || x.senarai.length < 2) return;
    asal = butang;
    menu = document.createElement('div');
    menu.className = 'pp-menu'; menu.setAttribute('role', 'radiogroup'); menu.setAttribute('aria-label', 'Tukar peranan aktif');
    menu.innerHTML = '<span class="lbl">Tukar peranan</span>' + x.senarai.map(l => {
      const apps = A.rolesAtLevel(x.u, l).map(r => A.ROLES[r].app).filter(Boolean).map(a => A.APPS[a].label);
      const on = l === x.aktif;
      return `<button type="button" role="radio" aria-checked="${on}" data-lv="${l}" style="--lv:${A.LEVELS[l].color}"><span class="dot"></span><span>${A.LEVELS[l].label}${apps.length ? `<small>${A.esc(apps.join(', '))}</small>` : ''}</span>${on ? '<span class="aktif">Aktif</span>' : ''}</button>`;
    }).join('');
    document.body.appendChild(menu);
    // Letak di bawah butang; jika ruang di bawah tidak cukup (contohnya butang di kaki sidebar), buka ke atas
    const r = butang.getBoundingClientRect(), w = menu.offsetWidth, h = menu.offsetHeight;
    menu.style.top = (r.bottom + 6 + h <= innerHeight - 8 ? r.bottom + 6 : Math.max(8, r.top - h - 6)) + 'px';
    menu.style.left = Math.max(8, Math.min(r.right - w, innerWidth - w - 8)) + 'px';
    butang.setAttribute('aria-expanded', 'true');
    menu.querySelectorAll('button').forEach(b => b.addEventListener('click', () => {
      if (b.dataset.lv === x.aktif) { tutup(); return; }
      A.setLevel(b.dataset.lv);
      tutup();
      location.reload();
    }));
    (menu.querySelector('[aria-checked="true"]') || menu.querySelector('button')).focus();
    document.addEventListener('pointerdown', luar, true);
    document.addEventListener('keydown', kekunci, true);
  }

  /** Bilangan peranan pengguna (butang tukar hanya dipaparkan jika lebih daripada satu). */
  const bilangan = () => (levels()?.senarai.length || 0);
  window.PPDPeranan = { buka, tutup, bilangan };
})();
