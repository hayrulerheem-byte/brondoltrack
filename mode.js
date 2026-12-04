/* BrondolTrack – pemilihan mod: laman utama, pekebun kecil, estet */
/* versi: manual-v6-20261204 */
(function () {
  'use strict';
  const KEY = 'brondoltrack.mode.v1';
  const HASH = { pk: '#pekebun', estet: '#estet', home: '#utama' };
  const SUB = {
    home: 'Roller cage manual · Buah gugur / biji lerai',
    pk: 'Rekod kebun · Buah gugur / biji lerai',
    estet: 'Penjejak aktiviti · Buah gugur / biji lerai'
  };
  const TITLE = {
    home: 'BrondolTrack – Roller Cage Manual untuk Buah Gugur',
    pk: 'BrondolTrack – Rekod Kebun Pekebun Kecil',
    estet: 'BrondolTrack – Penjejak Aktiviti Pekerja'
  };
  const body = document.body;
  function saved() { try { const v = localStorage.getItem(KEY); return v === 'pk' || v === 'estet' ? v : ''; } catch (e) { return ''; } }
  function remember(m) { try { localStorage.setItem(KEY, m); } catch (e) {} body.dataset.saved = m; }
  function fromHash() {
    const h = (location.hash || '').toLowerCase();
    return h === '#pekebun' ? 'pk' : h === '#estet' ? 'estet' : h === '#utama' ? 'home' : '';
  }
  function go(m, simpan) {
    if (simpan && (m === 'pk' || m === 'estet')) remember(m);
    body.classList.remove('mode-home', 'mode-pk', 'mode-estet');
    body.classList.add('mode-' + m);
    const sub = document.getElementById('hdrSub'); if (sub) sub.textContent = SUB[m];
    document.title = TITLE[m];
    if (m === 'pk' && window.BrondolPK) window.BrondolPK.enter();
    if (m === 'estet') { const b = document.querySelector('#navEstet button.sel') || document.querySelector('#navEstet button'); if (b) b.click(); }
    if (location.hash !== HASH[m]) { try { history.replaceState(null, '', HASH[m]); } catch (e) {} }
    window.scrollTo(0, 0);
  }
  function mula() {
    body.dataset.saved = saved();
    document.querySelectorAll('[data-mode]').forEach(b => b.addEventListener('click', () => go(b.dataset.mode, true)));
    document.querySelectorAll('[data-gohome]').forEach(b => b.addEventListener('click', () => go('home', false)));
    const hb = document.getElementById('btnHome'); if (hb) hb.addEventListener('click', () => go('home', false));
    window.addEventListener('hashchange', () => { const m = fromHash(); if (m) go(m, m !== 'home'); });
    const h = fromHash();
    go(h || saved() || 'home', !!h && h !== 'home');
    window.BrondolMode = { go, saved };
  }
  mula();
})();
