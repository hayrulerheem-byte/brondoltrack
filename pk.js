/* BrondolTrack – mod Pekebun Kecil */
/* versi: manual-v6-20261204 */
(function () {
  'use strict';
  const S = window.BT_SHARED;
  if (!S) { console.error('BT_SHARED tiada'); return; }
  const MPOB = S.MPOB, BULAN_MS = S.BULAN_MS;
  const $ = s => document.querySelector(s);
  const $$ = s => Array.from(document.querySelectorAll(s));

  const KEY = {
    kebun: 'brondoltrack.pk.kebun.v1',
    rekod: 'brondoltrack.pk.rekod.v1',
    init: 'brondoltrack.pk.init.v1',
    preload: 'brondoltrack.pk.preload.v1'
  };
  const EKAR_HA = 0.40468564224;
  const HAD_PEKEBUN_KECIL_HA = 40.46;
  /* Purata hasil BTS pekebun kecil persendirian (tan/ha/tahun), tinjauan 2023/24.
     Sumber: PNB Research Institute (2025), The Realities and Prospects of Sustainability
     among Oil Palm Smallholders in Malaysia. */
  const HASIL_NEGERI = { 'Perak': 20, 'Melaka': 18, 'Selangor': 17, 'Kedah': 17, 'Kelantan': 17, 'Johor': 13 };
  const HASIL_PURATA = 14.95;
  const GUGUR_MIN = 0.03, GUGUR_MAX = 0.05; /* MPOB TT 419 */
  const NEGERI = ['Johor','Kedah','Kelantan','Melaka','Negeri Sembilan','Pahang','Perak','Perlis','Pulau Pinang','Sabah','Sarawak','Selangor','Terengganu','W.P. Kuala Lumpur','W.P. Labuan','W.P. Putrajaya'];
  const SIAPA = { sendiri: 'Sendiri', keluarga: 'Keluarga', upahan: 'Upahan' };

  function pad(n) { return String(n).padStart(2, '0'); }
  function hariISO(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function parseISO(s) { const [y, m, d] = (s || '').split('-').map(Number); return y ? new Date(y, m - 1, d) : new Date(); }
  function fmtTarikh(s) { const d = parseISO(s); return d.getDate() + ' ' + BULAN_MS[d.getMonth()] + ' ' + d.getFullYear(); }
  function fmtTarikhPendek(s) { const d = parseISO(s); return d.getDate() + ' ' + BULAN_MS[d.getMonth()].slice(0, 3); }
  function namaBulan(ym) { const [y, m] = ym.split('-').map(Number); return BULAN_MS[m - 1] + ' ' + y; }
  function nombor(n, dp) { return (Number(n) || 0).toLocaleString('ms-MY', { minimumFractionDigits: dp || 0, maximumFractionDigits: dp == null ? 0 : dp }); }
  function rm(n) { return 'RM ' + nombor(n, 2); }
  function kgTeks(n) { const v = Math.round((Number(n) || 0) * 10) / 10; return nombor(v, Number.isInteger(v) ? 0 : 1); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }
  function toast(m) {
    let t = $('#toast');
    if (!t) return;
    t.textContent = m; t.classList.add('show');
    clearTimeout(toast._t); toast._t = setTimeout(() => t.classList.remove('show'), 2400);
  }
  function load(k, fb) { try { const v = localStorage.getItem(k); return v == null ? fb : JSON.parse(v); } catch (e) { return fb; } }
  function save(k, v) { localStorage.setItem(k, JSON.stringify(v)); }

  /* ---------- data ---------- */
  const KEBUN_DEF = { nama: '', pemilik: '', luas: 0, unit: 'ekar', kampung: '', daerah: '', negeri: 'Johor', lesen: '', hargaTan: MPOB.rmTan };
  function kebunGet() { return Object.assign({}, KEBUN_DEF, load(KEY.kebun, {})); }
  function rekodAll() { const r = load(KEY.rekod, []); return Array.isArray(r) ? r : []; }
  function rekodSave(r) { save(KEY.rekod, r); }
  function hargaTan(k) { k = k || kebunGet(); return Number(k.hargaTan) > 0 ? Number(k.hargaTan) : MPOB.rmTan; }
  function luasHa(k) { k = k || kebunGet(); const v = Number(k.luas) || 0; return k.unit === 'ha' ? v : v * EKAR_HA; }
  function luasEkar(k) { k = k || kebunGet(); const v = Number(k.luas) || 0; return k.unit === 'ha' ? v / EKAR_HA : v; }
  function teksLuas(k) {
    k = k || kebunGet();
    if (!(Number(k.luas) > 0)) return '';
    const e = luasEkar(k), h = luasHa(k);
    return k.unit === 'ha' ? nombor(h, 2) + ' ha (' + nombor(e, 1) + ' ekar)' : nombor(e, 2).replace(/[.,]00$/, '') + ' ekar (' + nombor(h, 2) + ' ha)';
  }
  function teksLokasi(k) {
    k = k || kebunGet();
    return [k.kampung, k.daerah, k.negeri].filter(Boolean).join(', ');
  }
  function ymOf(d) { return d.slice(0, 7); }
  function bulanSemasa() { return hariISO(new Date()).slice(0, 7); }
  function bulanAda(ym) { return rekodAll().some(r => ymOf(r.tarikh) === ym); }
  function bulanPaparan() {
    const now = bulanSemasa();
    if (bulanAda(now)) return now;
    const all = rekodAll().map(r => ymOf(r.tarikh)).sort();
    return all.length ? all[all.length - 1] : now;
  }
  function ringkas(ym) {
    const k = kebunGet(), tan = hargaTan(k), kg = tan / 1000;
    const rs = rekodAll().filter(r => ymOf(r.tarikh) === ym).sort((a, b) => a.tarikh.localeCompare(b.tarikh) || (a.id > b.id ? 1 : -1));
    let gugur = 0, bts = 0, jam = 0, upah = 0;
    const hari = new Set();
    const harian = {};
    rs.forEach(r => {
      const g = Number(r.kg) || 0;
      gugur += g; bts += Number(r.bts) || 0; jam += Number(r.jam) || 0; upah += r.siapa === 'upahan' ? (Number(r.upah) || 0) : 0;
      if (g > 0) hari.add(r.tarikh);
      harian[r.tarikh] = (harian[r.tarikh] || 0) + g;
    });
    const jualGugur = gugur * kg, jualBts = bts * kg;
    return {
      ym, rs, gugur, bts, jam, upah, hari: hari.size, harian,
      jualGugur, jualBts, jumlah: jualGugur + jualBts, bersih: jualGugur + jualBts - upah,
      tan, peratus: bts > 0 ? gugur / bts * 100 : null
    };
  }
  function enamBulan(ym) {
    const [y, m] = ym.split('-').map(Number);
    const out = [];
    for (let i = 5; i >= 0; i--) {
      const d = new Date(y, m - 1 - i, 1);
      const k = d.getFullYear() + '-' + pad(d.getMonth() + 1);
      out.push({ ym: k, label: BULAN_MS[d.getMonth()].slice(0, 3), bersih: ringkas(k).bersih });
    }
    return out;
  }

  /* ---------- data kebun awal (model, bukan data sebenar) ---------- */
  function rekodAwal() {
    /* Hasil BTS ~13 t/ha/tahun (purata pekebun kecil persendirian Johor, PNBRI 2023/24) bagi 4 ekar (1.62 ha),
       ikut corak bermusim; buah gugur kira-kira 4% daripada berat BTS (julat MPOB 3%-5%). */
    const pusingan = [
      { m: 6,  hari: [[2, 3], [13, 14], [24, 25]],  bts: [540, 550, 530], gugur: [[10, 11], [11, 10], [11, 11]] },
      { m: 7,  hari: [[4, 5], [15, 16], [26, 27]],  bts: [570, 580, 570], gugur: [[11, 12], [11, 11], [11, 12]] },
      { m: 8,  hari: [[3, 4], [14, 15], [25, 26]],  bts: [600, 600, 590], gugur: [[12, 12], [12, 12], [12, 12]] },
      { m: 9,  hari: [[2, 3], [13, 14], [24, 25]],  bts: [610, 600, 600], gugur: [[12, 12], [12, 12], [12, 12]] },
      { m: 10, hari: [[5, 6], [16, 17], [27, 28]],  bts: [620, 610, 600], gugur: [[12, 13], [12, 12], [12, 13]] },
      { m: 11, hari: [[4, 5], [15, 16], [26, 27]],  bts: [590, 590, 580], gugur: [[11, 12], [12, 11], [12, 12]] }
    ];
    const nota = { '2026-10-16': 'Tanah lembap', '2026-11-15': 'Hujan pagi' };
    const out = [];
    pusingan.forEach(b => {
      b.hari.forEach((hh, i) => {
        const t1 = '2026-' + pad(b.m) + '-' + pad(hh[0]);
        const t2 = '2026-' + pad(b.m) + '-' + pad(hh[1]);
        const upahan = i === 1;
        out.push({ id: 'a' + t1, tarikh: t1, kg: b.gugur[i][0], bts: 0, siapa: 'sendiri', upah: 0, jam: 2, nota: nota[t1] || '' });
        out.push({ id: 'a' + t2, tarikh: t2, kg: b.gugur[i][1], bts: b.bts[i], siapa: upahan ? 'upahan' : 'keluarga', upah: upahan ? 50 : 0, jam: upahan ? 4 : 1.5, nota: nota[t2] || '' });
      });
    });
    return out;
  }
  function muatDataKebun(senyap) {
    if (!senyap && rekodAll().length && !confirm('Ganti maklumat dan rekod kebun sekarang dengan Data Kebun Pak Hamid (Jun hingga November 2026)?')) return null;
    save(KEY.kebun, { nama: 'Kebun Pak Hamid', pemilik: 'Hamid bin Salleh', luas: 4, unit: 'ekar', kampung: 'Rengit', daerah: 'Batu Pahat', negeri: 'Johor', lesen: '', hargaTan: MPOB.rmTan });
    rekodSave(rekodAwal());
    save(KEY.init, true); save(KEY.preload, true);
    renderSemua();
    if (!senyap) toast('Data kebun dimuatkan');
    return rekodAll().length;
  }
  function mulaKosong() {
    if (!confirm('Padam semua maklumat dan rekod kebun dalam telefon ini, dan mula dengan data anda sendiri?')) return;
    save(KEY.kebun, Object.assign({}, KEBUN_DEF));
    rekodSave([]);
    save(KEY.init, true); save(KEY.preload, false);
    renderSemua();
    resetForm();
    showPk('pk-kebun');
    toast('Sedia untuk data anda');
  }

  /* ---------- skrin ---------- */
  function showPk(id) {
    $$('.pkscreen').forEach(s => s.classList.toggle('active', s.id === id));
    $$('#navPk button').forEach(b => b.classList.toggle('sel', b.dataset.pks === id));
    window.scrollTo(0, 0);
    if (id === 'pk-bulan') renderBulan();
    if (id === 'pk-bantuan') renderBantuan();
    if (id === 'pk-kebun') renderKebun();
  }

  /* ---------- skrin Rekod ---------- */
  let sedangSunting = null;
  function resetForm() {
    sedangSunting = null;
    $('#pkId').value = '';
    $('#pkTarikh').value = hariISO(new Date());
    $('#pkKg').value = ''; $('#pkBts').value = ''; $('#pkUpah').value = ''; $('#pkJam').value = ''; $('#pkNota').value = '';
    setSiapa('sendiri');
    $('#pkSimpan').textContent = '💾 Simpan Rekod';
    $('#pkBatal').classList.add('hidden'); $('#pkPadam').classList.add('hidden');
  }
  function setSiapa(v) {
    $$('#pkSiapaSeg button').forEach(b => b.classList.toggle('sel', b.dataset.who === v));
    $('#pkUpahWrap').classList.toggle('hidden', v !== 'upahan');
  }
  function siapaNow() { const b = $('#pkSiapaSeg button.sel'); return b ? b.dataset.who : 'sendiri'; }
  function simpanRekod(e) {
    e.preventDefault();
    const kg = Number($('#pkKg').value) || 0;
    const bts = Number($('#pkBts').value) || 0;
    if (kg <= 0 && bts <= 0) { toast('Masukkan berat buah gugur (kg)'); $('#pkKg').focus(); return; }
    const siapa = siapaNow();
    const rec = {
      id: $('#pkId').value || ('r' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5)),
      tarikh: $('#pkTarikh').value || hariISO(new Date()),
      kg, bts, siapa,
      upah: siapa === 'upahan' ? (Number($('#pkUpah').value) || 0) : 0,
      jam: Number($('#pkJam').value) || 0,
      nota: $('#pkNota').value.trim()
    };
    const all = rekodAll();
    const i = all.findIndex(r => r.id === rec.id);
    if (i >= 0) all[i] = rec; else all.push(rec);
    rekodSave(all); save(KEY.init, true);
    const ubah = i >= 0;
    resetForm(); renderRekod();
    toast(ubah ? 'Rekod dikemas kini' : 'Rekod disimpan');
  }
  function suntingRekod(id) {
    const r = rekodAll().find(x => x.id === id);
    if (!r) return;
    sedangSunting = id;
    $('#pkId').value = r.id; $('#pkTarikh').value = r.tarikh;
    $('#pkKg').value = r.kg || ''; $('#pkBts').value = r.bts || '';
    $('#pkUpah').value = r.upah || ''; $('#pkJam').value = r.jam || ''; $('#pkNota').value = r.nota || '';
    setSiapa(r.siapa || 'sendiri');
    $('#pkSimpan').textContent = '💾 Kemas kini rekod';
    $('#pkBatal').classList.remove('hidden'); $('#pkPadam').classList.remove('hidden');
    $('#pkForm').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
  function padamRekod() {
    if (!sedangSunting) return;
    if (!confirm('Padam rekod ini?')) return;
    rekodSave(rekodAll().filter(r => r.id !== sedangSunting));
    resetForm(); renderRekod(); toast('Rekod dipadam');
  }
  function renderRekod() {
    const k = kebunGet();
    $('#pkFarmName').textContent = k.nama || 'Kebun saya';
    const ym = bulanPaparan(), r = ringkas(ym);
    $('#pkBulanKg').textContent = kgTeks(r.gugur);
    $('#pkBulanRm').textContent = rm(r.bersih);
    $('#pkBulanKg').nextElementSibling.textContent = 'kg buah gugur, ' + namaBulan(ym);
    $('#pkBulanRm').nextElementSibling.textContent = 'pendapatan, ' + namaBulan(ym);
    $('#pkBanner').hidden = !load(KEY.preload, false);
    const list = rekodAll().sort((a, b) => b.tarikh.localeCompare(a.tarikh) || (a.id < b.id ? 1 : -1)).slice(0, 12);
    $('#pkList').innerHTML = list.length ? list.map(x => {
      const sub = [SIAPA[x.siapa] || 'Sendiri'];
      if (x.bts > 0) sub.push('BTS dijual ' + kgTeks(x.bts) + ' kg');
      if (x.siapa === 'upahan' && x.upah > 0) sub.push('upah ' + rm(x.upah));
      if (x.nota) sub.push(esc(x.nota));
      return '<div class="item" data-id="' + esc(x.id) + '"><div class="meta"><b>' + esc(fmtTarikh(x.tarikh)) + '</b><span class="muted">' + sub.join(' · ') + '</span></div><div class="kg">' + kgTeks(x.kg) + ' kg</div></div>';
    }).join('') : '<div class="empty">Belum ada rekod. Isi borang di atas.</div>';
  }

  /* ---------- skrin Bulan ---------- */
  function lukisBar(canvas, nilai, label, o) {
    o = o || {};
    const dpr = window.devicePixelRatio || 1;
    const w = canvas.clientWidth || 320, h = o.h || 190;
    canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr); canvas.style.height = h + 'px';
    const g = canvas.getContext('2d');
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, w, h);
    const padL = 8, padR = 8, padT = 26, padB = 24;
    const max = Math.max.apply(null, nilai.concat([1])) * 1.08;
    const n = nilai.length, bw = (w - padL - padR) / n;
    const maxIdx = nilai.indexOf(Math.max.apply(null, nilai));
    g.strokeStyle = '#dfe8e1'; g.lineWidth = 1;
    g.beginPath(); g.moveTo(padL, h - padB + .5); g.lineTo(w - padR, h - padB + .5); g.stroke();
    g.textAlign = 'center';
    nilai.forEach((v, i) => {
      const bh = Math.max(v > 0 ? 3 : 0, (h - padT - padB) * v / max);
      const x = padL + i * bw + bw * 0.15, bwid = bw * 0.7, y = h - padB - bh;
      g.fillStyle = (i === maxIdx && v > 0) ? '#f4c430' : '#2a7444';
      g.beginPath();
      if (g.roundRect) g.roundRect(x, y, bwid, bh, 3); else g.rect(x, y, bwid, bh);
      g.fill();
      if (o.nilaiAtas && v > 0) { g.fillStyle = '#123a21'; g.font = '700 11px system-ui,sans-serif'; g.fillText(o.nilaiAtas(v), x + bwid / 2, y - 5); }
      if (!o.labelJarang || i === 0 || (i + 1) % o.labelJarang === 0) { g.fillStyle = '#5c6f62'; g.font = '11px system-ui,sans-serif'; g.fillText(label[i], x + bwid / 2, h - 8); }
    });
    if (o.tajuk) { g.textAlign = 'left'; g.fillStyle = '#5c6f62'; g.font = '12px system-ui,sans-serif'; g.fillText(o.tajuk, padL, 14); }
  }
  function renderBulan() {
    const sel = $('#pkBulanSel');
    if (!sel.value) sel.value = bulanPaparan();
    const ym = sel.value || bulanPaparan();
    const r = ringkas(ym);
    $('#sKg').textContent = kgTeks(r.gugur); $('#sBts').textContent = kgTeks(r.bts);
    $('#sHari').textContent = r.hari; $('#sJam').textContent = kgTeks(r.jam);
    $('#sPerc').textContent = r.peratus != null ? 'Buah gugur ialah kira-kira ' + nombor(r.peratus, 1) + '% daripada BTS yang dijual bulan ini.' : '';
    $('#iGugur').textContent = rm(r.jualGugur); $('#iBts').textContent = rm(r.jualBts);
    $('#iJumlah').textContent = rm(r.jumlah); $('#iUpah').textContent = rm(r.upah);
    $('#iBersih').textContent = rm(r.bersih);
    $('#iNota').textContent = 'Harga ' + rm(r.tan) + ' setiap tan' + (Math.abs(r.tan - MPOB.rmTan) < 0.005 ? ' (rujukan MPOB, ' + MPOB.bulan + ', wilayah ' + MPOB.wilayah + ')' : ' (harga anda)') + '. Harga yang sama digunakan untuk buah gugur dan BTS.';
    const [y, m] = ym.split('-').map(Number);
    const dim = new Date(y, m, 0).getDate();
    const nilai = [], label = [];
    for (let d = 1; d <= dim; d++) { const t = ym + '-' + pad(d); nilai.push(r.harian[t] || 0); label.push(String(d)); }
    lukisBar($('#pkChartHari'), nilai, label, { labelJarang: 5, tajuk: r.gugur > 0 ? 'Tertinggi: ' + kgTeks(Math.max.apply(null, nilai)) + ' kg' : 'Tiada rekod bulan ini' });
    const e6 = enamBulan(ym);
    lukisBar($('#pkChartBulan'), e6.map(x => x.bersih), e6.map(x => x.label), { nilaiAtas: v => nombor(v, 0), tajuk: 'Selepas tolak upah' });
  }

  /* ---------- skrin Kebun ---------- */
  function isiNegeri() {
    const s = $('#kNegeri');
    if (!s.options.length) s.innerHTML = NEGERI.map(n => '<option>' + n + '</option>').join('');
  }
  function renderKebun() {
    isiNegeri();
    const k = kebunGet();
    $('#kNama').value = k.nama; $('#kPemilik').value = k.pemilik; $('#kLuas').value = k.luas || '';
    $$('#kUnitSeg button').forEach(b => b.classList.toggle('sel', b.dataset.unit === k.unit));
    $('#kKampung').value = k.kampung; $('#kDaerah').value = k.daerah; $('#kNegeri').value = k.negeri; $('#kLesen').value = k.lesen;
    $('#kHarga').value = hargaTan(k);
    notaLuas(); notaHarga();
  }
  function unitNow() { const b = $('#kUnitSeg button.sel'); return b ? b.dataset.unit : 'ekar'; }
  function notaLuas() {
    const v = Number($('#kLuas').value) || 0;
    if (!(v > 0)) { $('#kLuasNota').textContent = ''; return; }
    const u = unitNow();
    const ha = u === 'ha' ? v : v * EKAR_HA;
    $('#kLuasNota').textContent = u === 'ekar' ? '= ' + nombor(ha, 2) + ' hektar' : '= ' + nombor(ha / EKAR_HA, 1) + ' ekar';
    if (ha >= HAD_PEKEBUN_KECIL_HA) $('#kLuasNota').textContent += '. Pekebun kecil biasanya kurang daripada 40.46 ha (100 ekar).';
  }
  function notaHarga() {
    const v = Number($('#kHarga').value) || 0;
    $('#kHargaNota').textContent = Math.abs(v - MPOB.rmTan) < 0.005
      ? 'Harga rujukan MPOB: ' + MPOB.jenis + ', wilayah ' + MPOB.wilayah + ', ' + MPOB.bulan + ' = ' + rm(MPOB.rmTan) + ' setiap tan. Sumber: ' + MPOB.sumber + '. Tukar kepada harga yang anda terima.'
      : 'Harga anda sendiri. Harga rujukan MPOB (' + MPOB.bulan + ', ' + MPOB.wilayah + '): ' + rm(MPOB.rmTan) + ' setiap tan.';
  }
  function simpanKebun() {
    const luas = Number($('#kLuas').value) || 0;
    const k = {
      nama: $('#kNama').value.trim(), pemilik: $('#kPemilik').value.trim(), luas, unit: unitNow(),
      kampung: $('#kKampung').value.trim(), daerah: $('#kDaerah').value.trim(), negeri: $('#kNegeri').value,
      lesen: $('#kLesen').value.trim(), hargaTan: Number($('#kHarga').value) > 0 ? Number($('#kHarga').value) : MPOB.rmTan
    };
    save(KEY.kebun, k); save(KEY.init, true);
    renderRekod(); toast('Maklumat kebun disimpan');
  }

  /* ---------- skrin Bantuan: anggaran tambahan ---------- */
  function anggaran(k) {
    k = k || kebunGet();
    const ha = luasHa(k);
    if (!(ha > 0)) return null;
    const ref = HASIL_NEGERI[k.negeri] || HASIL_PURATA;
    const btsTahun = ha * ref * 1000;
    const kgMin = btsTahun * GUGUR_MIN, kgMax = btsTahun * GUGUR_MAX, kg = hargaTan(k) / 1000;
    return { ha, ref, rujukNegeri: !!HASIL_NEGERI[k.negeri], btsTahun, kgMin, kgMax, rmMin: kgMin * kg, rmMax: kgMax * kg };
  }
  function renderBantuan() {
    const k = kebunGet(), a = anggaran(k);
    let h;
    if (!a) {
      h = '<p style="margin-top:0">Isi luas kebun di skrin <b>Kebun</b> untuk lihat anggaran tambahan pendapatan kebun anda.</p>';
    } else {
      h = '<p style="margin-top:0">Untuk <b>' + esc(teksLuas(k)) + '</b>' + (k.negeri ? ', ' + esc(k.negeri) : '') + ':</p>' +
        '<div class="tipnum"><b>RM ' + nombor(a.rmMin / 12, 0) + ' hingga RM ' + nombor(a.rmMax / 12, 0) + '</b><span>anggaran nilai buah gugur setiap bulan (RM ' + nombor(a.rmMin, 0) + ' hingga RM ' + nombor(a.rmMax, 0) + ' setahun)</span></div>' +
        '<p>Pengiraan: ' + nombor(a.ha, 2) + ' ha × ' + nombor(a.ref, a.ref % 1 ? 2 : 0) + ' tan BTS/ha/tahun = kira-kira ' + nombor(a.btsTahun / 1000, 1) + ' tan BTS setahun. Buah gugur yang tidak dikutip ialah 3% hingga 5% daripada berat tandan, iaitu ' + nombor(a.kgMin, 0) + ' hingga ' + nombor(a.kgMax, 0) + ' kg setahun. Nilai pada harga ' + rm(hargaTan(k)) + ' setiap tan.</p>' +
        '<p class="muted">' + (a.rujukNegeri ? 'Hasil ' + esc(k.negeri) + ': purata pekebun kecil persendirian dalam tinjauan 2023/24.' : 'Purata hasil pekebun kecil dalam tinjauan 2023/24 digunakan kerana tiada angka khusus bagi negeri anda.') + '</p>';
    }
    h += '<p class="muted"><b>Ini anggaran sahaja.</b> Hasil sebenar bergantung musim, umur pokok, baja dan harga yang anda terima. Jumlah ini ialah buah gugur yang mungkin tertinggal jika tidak dikutip, bukan ukuran roller cage kami.</p>';
    $('#pkTip').innerHTML = h;
  }

  /* ---------- PDF satu muka surat ---------- */
  function binaPDF(ym, pilih) {
    const { jsPDF } = window.jspdf;
    const k = kebunGet(), r = ringkas(ym);
    const doc = new jsPDF({ unit: 'mm', format: 'a4' });
    const W = 210, M = 14;
    const ink = [28, 42, 32], hijau = [31, 90, 52], hijauTua = [18, 58, 33], muda = [232, 243, 234], kuning = [244, 196, 48], kelabu = [92, 111, 98];

    doc.setFillColor.apply(doc, hijauTua); doc.rect(0, 0, W, 26, 'F');
    doc.setFillColor.apply(doc, kuning); doc.rect(0, 26, W, 1.6, 'F');
    doc.setTextColor(255, 255, 255); doc.setFont('helvetica', 'bold'); doc.setFontSize(17);
    doc.text('Rekod Hasil Bulanan Pekebun Kecil', M, 12);
    doc.setFont('helvetica', 'normal'); doc.setFontSize(11);
    doc.text('Buah gugur / biji lerai  |  ' + namaBulan(ym), M, 19.5);
    doc.setFontSize(9); doc.text('BrondolTrack', W - M, 12, { align: 'right' });

    /* maklumat kebun */
    let y = 36;
    doc.setTextColor.apply(doc, ink);
    const info = [
      ['Nama kebun', k.nama || '-'],
      ['Pemilik', k.pemilik || '-'],
      ['Luas', teksLuas(k) || '-'],
      ['Lokasi', teksLokasi(k) || '-'],
      ['No. lesen MPOB', k.lesen || '-']
    ];
    doc.autoTable({
      startY: y, margin: { left: M, right: M }, theme: 'plain',
      body: info, styles: { fontSize: 10, cellPadding: { top: 1.2, bottom: 1.2, left: 1, right: 1 }, textColor: ink },
      columnStyles: { 0: { cellWidth: 38, fontStyle: 'bold', textColor: hijau }, 1: { cellWidth: 'auto' } }
    });
    y = doc.lastAutoTable.finalY + 5;

    /* kotak ringkasan */
    const kotak = [[kgTeks(r.gugur), 'kg buah gugur'], [kgTeks(r.bts), 'kg BTS dijual'], [String(r.hari), 'hari mengutip'], [kgTeks(r.jam), 'jam bekerja']];
    const bw = (W - 2 * M - 3 * 4) / 4;
    kotak.forEach((b, i) => {
      const x = M + i * (bw + 4);
      doc.setFillColor.apply(doc, muda); doc.roundedRect(x, y, bw, 18, 2, 2, 'F');
      doc.setTextColor.apply(doc, hijau); doc.setFont('helvetica', 'bold'); doc.setFontSize(15);
      doc.text(b[0], x + bw / 2, y + 8.5, { align: 'center' });
      doc.setTextColor.apply(doc, kelabu); doc.setFont('helvetica', 'normal'); doc.setFontSize(8.5);
      doc.text(b[1], x + bw / 2, y + 14, { align: 'center' });
    });
    y += 24;

    /* pendapatan */
    doc.setTextColor.apply(doc, hijau); doc.setFont('helvetica', 'bold'); doc.setFontSize(11);
    doc.text('Pendapatan bulan ini', M, y); y += 2;
    const sama = Math.abs(r.tan - MPOB.rmTan) < 0.005;
    doc.autoTable({
      startY: y, margin: { left: M, right: M }, theme: 'grid',
      head: [['Perkara', 'Kuantiti', 'Jumlah (RM)']],
      body: [
        ['Jualan buah gugur', kgTeks(r.gugur) + ' kg', nombor(r.jualGugur, 2)],
        ['Jualan BTS', kgTeks(r.bts) + ' kg', nombor(r.jualBts, 2)],
        ['Jumlah jualan', '', nombor(r.jumlah, 2)],
        ['Tolak: upah pekerja upahan', '', nombor(r.upah, 2)],
        ['Pendapatan selepas upah', '', nombor(r.bersih, 2)]
      ],
      headStyles: { fillColor: hijau, textColor: 255, fontSize: 9.5 },
      styles: { fontSize: 10, cellPadding: 1.8, textColor: ink, lineColor: [215, 226, 218] },
      columnStyles: { 1: { halign: 'right', cellWidth: 36 }, 2: { halign: 'right', cellWidth: 40 } },
      didParseCell: d => { if (d.section === 'body' && (d.row.index === 2 || d.row.index === 4)) { d.cell.styles.fontStyle = 'bold'; if (d.row.index === 4) d.cell.styles.fillColor = [255, 244, 205]; } }
    });
    y = doc.lastAutoTable.finalY + 2.5;
    doc.setTextColor.apply(doc, kelabu); doc.setFont('helvetica', 'normal'); doc.setFontSize(8);
    const hargaTeks = sama
      ? 'Harga: ' + rm(r.tan) + ' setiap tan (rujukan MPOB, ' + MPOB.jenis + ', wilayah ' + MPOB.wilayah + ', ' + MPOB.bulan + '). Sumber: ' + MPOB.sumber
      : 'Harga: ' + rm(r.tan) + ' setiap tan (harga yang dimasukkan pekebun). Rujukan MPOB ' + MPOB.bulan + ', wilayah ' + MPOB.wilayah + ': ' + rm(MPOB.rmTan) + ' setiap tan.';
    const hl = doc.splitTextToSize(hargaTeks, W - 2 * M);
    doc.text(hl, M, y + 2.5); y += 2.5 + hl.length * 3.6 + 3;

    /* carta */
    if (pilih.carta) {
      doc.setTextColor.apply(doc, hijau); doc.setFont('helvetica', 'bold'); doc.setFontSize(11);
      doc.text('Buah gugur setiap hari (kg)', M, y); y += 3;
      const [yy, mm] = ym.split('-').map(Number);
      const dim = new Date(yy, mm, 0).getDate();
      const ch = 32, cw = W - 2 * M;
      const vals = []; for (let d = 1; d <= dim; d++) vals.push(r.harian[ym + '-' + pad(d)] || 0);
      const mx = Math.max.apply(null, vals.concat([1]));
      doc.setDrawColor(215, 226, 218); doc.line(M, y + ch, M + cw, y + ch);
      const bwid = cw / dim;
      vals.forEach((v, i) => {
        if (v <= 0) return;
        const bh = (ch - 5) * v / mx;
        doc.setFillColor.apply(doc, v === mx ? kuning : hijau);
        doc.rect(M + i * bwid + bwid * 0.15, y + ch - bh, bwid * 0.7, bh, 'F');
        doc.setTextColor.apply(doc, ink); doc.setFont('helvetica', 'normal'); doc.setFontSize(6.5);
        doc.text(kgTeks(v), M + i * bwid + bwid / 2, y + ch - bh - 0.8, { align: 'center' });
      });
      doc.setTextColor.apply(doc, kelabu); doc.setFontSize(6.5);
      for (let d = 1; d <= dim; d++) if (d === 1 || d % 5 === 0 || d === dim) doc.text(String(d), M + (d - 1) * bwid + bwid / 2, y + ch + 3.2, { align: 'center' });
      y += ch + 8;
    }

    /* senarai rekod */
    doc.setTextColor.apply(doc, hijau); doc.setFont('helvetica', 'bold'); doc.setFontSize(11);
    doc.text('Rekod harian', M, y); y += 2;
    const baris = r.rs.map(x => [fmtTarikh(x.tarikh), kgTeks(x.kg), x.bts > 0 ? kgTeks(x.bts) : '-', SIAPA[x.siapa] || 'Sendiri', x.siapa === 'upahan' && x.upah > 0 ? nombor(x.upah, 2) : '-', x.jam > 0 ? kgTeks(x.jam) : '-', x.nota || '']);
    if (!baris.length) baris.push(['Tiada rekod bagi bulan ini', '', '', '', '', '', '']);
    doc.autoTable({
      startY: y, margin: { left: M, right: M, bottom: 30 }, theme: 'striped',
      head: [['Tarikh', 'Buah gugur (kg)', 'BTS dijual (kg)', 'Pengutip', 'Upah (RM)', 'Jam', 'Catatan']],
      body: baris,
      headStyles: { fillColor: hijau, textColor: 255, fontSize: pilih.fs },
      styles: { fontSize: pilih.fs, cellPadding: pilih.pad, textColor: ink },
      alternateRowStyles: { fillColor: [244, 248, 244] },
      columnStyles: { 1: { halign: 'right' }, 2: { halign: 'right' }, 4: { halign: 'right' }, 5: { halign: 'right' } }
    });
    y = doc.lastAutoTable.finalY;

    /* kaki */
    const fy = 283;
    doc.setDrawColor(215, 226, 218); doc.line(M, fy - 12, W - M, fy - 12);
    doc.setTextColor.apply(doc, kelabu); doc.setFont('helvetica', 'normal'); doc.setFontSize(7.5);
    const kaki = 'Rekod ini dijana oleh BrondolTrack daripada catatan yang dimasukkan sendiri oleh pekebun. Ia bukan dokumen rasmi agensi dan tidak disahkan oleh pihak ketiga. Dijana pada ' + fmtTarikh(hariISO(new Date())) + '.';
    doc.text(doc.splitTextToSize(kaki, W - 2 * M - 62), M, fy - 8);
    doc.setDrawColor.apply(doc, ink); doc.line(W - M - 54, fy - 4, W - M, fy - 4);
    doc.setFontSize(8); doc.text('Tandatangan pekebun', W - M - 27, fy - 0.5, { align: 'center' });
    return doc;
  }
  function janaPDF(ym, simpan) {
    ym = ym || ($('#pkBulanSel') && $('#pkBulanSel').value) || bulanPaparan();
    if (!window.jspdf) { toast('PDF belum sedia'); return null; }
    const cubaan = [
      { carta: true, fs: 9, pad: 1.6 },
      { carta: false, fs: 9, pad: 1.4 },
      { carta: false, fs: 7.5, pad: 0.7 },
      { carta: false, fs: 6.5, pad: 0.4 }
    ];
    let doc = null;
    for (let i = 0; i < cubaan.length; i++) {
      doc = binaPDF(ym, cubaan[i]);
      if (doc.getNumberOfPages() === 1) break;
    }
    while (doc.getNumberOfPages() > 1) doc.deletePage(doc.getNumberOfPages());
    const nama = 'Rekod_Hasil_Bulanan_Pekebun_Kecil_' + namaBulan(ym).replace(' ', '') + '.pdf';
    if (simpan !== false) doc.save(nama);
    return { doc, nama };
  }

  /* ---------- bind ---------- */
  function renderSemua() { renderRekod(); renderKebun(); renderBantuan(); if ($('#pk-bulan').classList.contains('active')) renderBulan(); }
  function bind() {
    $$('#navPk button').forEach(b => b.addEventListener('click', () => showPk(b.dataset.pks)));
    $('#pkForm').addEventListener('submit', simpanRekod);
    $('#pkBatal').addEventListener('click', () => { resetForm(); });
    $('#pkPadam').addEventListener('click', padamRekod);
    $$('#pkSiapaSeg button').forEach(b => b.addEventListener('click', () => setSiapa(b.dataset.who)));
    $$('.quick button').forEach(b => b.addEventListener('click', () => {
      if (b.dataset.add) { const v = (Number($('#pkKg').value) || 0) + Number(b.dataset.add); $('#pkKg').value = Math.round(v * 10) / 10; }
      else $('#pkKg').value = '';
    }));
    $('#pkList').addEventListener('click', e => { const it = e.target.closest('.item'); if (it) suntingRekod(it.dataset.id); });
    $('#pkBulanSel').addEventListener('change', renderBulan);
    $('#pkPDF').addEventListener('click', () => { const r = janaPDF(); if (r) toast('PDF dimuat turun'); });
    $$('#kUnitSeg button').forEach(b => b.addEventListener('click', () => {
      const dari = unitNow(), ke = b.dataset.unit;
      if (dari !== ke) {
        const v = Number($('#kLuas').value) || 0;
        if (v > 0) $('#kLuas').value = Math.round((ke === 'ha' ? v * EKAR_HA : v / EKAR_HA) * 100) / 100;
      }
      $$('#kUnitSeg button').forEach(x => x.classList.toggle('sel', x === b));
      notaLuas();
    }));
    $('#kLuas').addEventListener('input', notaLuas);
    $('#kHarga').addEventListener('input', notaHarga);
    $('#kGunaMpob').addEventListener('click', () => { $('#kHarga').value = MPOB.rmTan; notaHarga(); });
    $('#kSimpan').addEventListener('click', simpanKebun);
    $('#kMuat').addEventListener('click', () => muatDataKebun(false));
    $('#kMula').addEventListener('click', mulaKosong);
    $('#pkMulaBanner').addEventListener('click', mulaKosong);
    window.addEventListener('resize', () => { if ($('#pk-bulan').classList.contains('active')) renderBulan(); });
  }

  function init() {
    isiNegeri();
    bind();
    if (!load(KEY.init, false) && !rekodAll().length) muatDataKebun(true);
    resetForm();
    $('#pkBulanSel').value = bulanPaparan();
    renderSemua();
    window.BrondolPK = {
      VERSION: S.VERSION,
      muatDataKebun, mulaKosong, janaPDF,
      kebun: kebunGet, rekod: rekodAll, ringkasan: ringkas, anggaran,
      enter: function () { $('#pkBulanSel').value = bulanPaparan(); renderSemua(); showPk('pk-rekod'); }
    };
  }
  init();
})();
