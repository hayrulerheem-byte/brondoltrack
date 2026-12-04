/* BrondolTrack – penjejak aktiviti pekerja, roller cage manual */
/* versi: manual-v6-20261204 */
(function () {
  'use strict';

  const VERSION = 'manual-v6-20261204';

  /* Harga rasmi MPOB, Oktober 2026, wilayah Selatan (pintu kilang).
     Sumber: https://bepi.mpob.gov.my/images/infografik/Harga_Panduan_BTS_MPOB.png
     RM 47.04 bagi setiap 1% OER × 19.50% OER = RM 917.28/tan. */
    const NORM = {
    luasBlokHa: 28,
    luasKawasanHa: 112,
    nisbahAll: 10,
    nisbahHarvest: 27,
    minUpahBulan: 1700,
    minUpahHari6: 65.38
  };
const MPOB = {
    jenis: 'Harga Panduan BTS (FFB)',
    wilayah: 'Selatan',
    bulan: 'Oktober 2026',
    rmPerOer: 47.04,
    oer: 19.50,
    rmTan: 917.28,
    rmKg: 0.91728,
    sumber: 'https://bepi.mpob.gov.my/images/infografik/Harga_Panduan_BTS_MPOB.png'
  };
  function mpobTeks(tan, kg) {
    tan = Number(tan); kg = Number(kg);
    return 'Kadar berdasarkan harga MPOB ' + MPOB.jenis + ', wilayah ' + MPOB.wilayah + ', ' + MPOB.bulan +
      ': RM ' + tan.toFixed(2) + '/tan = RM ' + kg.toFixed(5).replace(/0+$/,'').replace(/\.$/,'') + '/kg';
  }
  const $ = s => document.querySelector(s);
  const $$ = s => Array.from(document.querySelectorAll(s));

  const KEY = {
    pekerja: 'brondoltrack.pekerja.v5',
    log: 'brondoltrack.log.v5',
    gaji: 'brondoltrack.gaji.v5',
    tetapan: 'brondoltrack.tetapan.v5',
    sesi: 'brondoltrack.sesi.v5'
  };

  const BULAN_MS = ['Januari','Februari','Mac','April','Mei','Jun','Julai','Ogos','September','Oktober','November','Disember'];

  let caraMasa = 'jam';
  let jenisGaji = 'kg';
  let weekAnchor = mondayOf(new Date());
  let dashTab = 'minggu';

  const sesi = {
    running: false,
    mula: null,
    pekerjaId: '',
    timer: null,
    beg: 0
  };

  function uid() {
    return 'id-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  }
  function pad(n) { return String(n).padStart(2, '0'); }
  function toast(m) {
    const t = $('#toast');
    if (!t) return;
    t.textContent = m;
    t.classList.add('show');
    clearTimeout(t._h);
    t._h = setTimeout(() => t.classList.remove('show'), 2400);
  }
  function load(k, fallback) {
    try {
      const v = JSON.parse(localStorage.getItem(k));
      return v == null ? fallback : v;
    } catch (e) {
      return fallback;
    }
  }
  function save(k, v) { localStorage.setItem(k, JSON.stringify(v)); }

  function hariISO(d) {
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  }
  function parseISO(s) {
    const [y, m, d] = (s || '').split('-').map(Number);
    if (!y) return new Date();
    return new Date(y, m - 1, d);
  }
  function fmtTarikh(s) {
    const d = typeof s === 'string' ? (s.includes('T') ? new Date(s) : parseISO(s)) : s;
    return d.getDate() + ' ' + BULAN_MS[d.getMonth()] + ' ' + d.getFullYear();
  }
  function fmtTarikhMasa(d) {
    return fmtTarikh(d) + ', ' + pad(d.getHours()) + ':' + pad(d.getMinutes());
  }
  function fmtKg(n) { return (Number(n) || 0).toFixed(1); }
  function fmtJam(n) { return (Number(n) || 0).toFixed(2); }
  function rm(n) {
    return 'RM ' + (Number(n) || 0).toLocaleString('ms-MY', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }
  function jamAntara(mula, tamat) {
    if (!mula || !tamat) return 0;
    const [h1, m1] = mula.split(':').map(Number);
    const [h2, m2] = tamat.split(':').map(Number);
    let min = (h2 * 60 + m2) - (h1 * 60 + m1);
    if (min < 0) min += 24 * 60;
    return Math.round((min / 60) * 100) / 100;
  }
  function mondayOf(d) {
    const x = new Date(d.getFullYear(), d.getMonth(), d.getDate());
    const day = x.getDay();
    const diff = day === 0 ? -6 : 1 - day;
    x.setDate(x.getDate() + diff);
    return x;
  }
  function sundayOf(mon) {
    const x = new Date(mon);
    x.setDate(x.getDate() + 6);
    return x;
  }
  function monthRange(ym) {
    const [y, m] = ym.split('-').map(Number);
    const start = y + '-' + pad(m) + '-01';
    const last = new Date(y, m, 0).getDate();
    const end = y + '-' + pad(m) + '-' + pad(last);
    return { start, end, y, m, label: BULAN_MS[m - 1] + ' ' + y };
  }
  function csvQ(v) {
    v = String(v ?? '');
    return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v;
  }
  function downloadText(name, text, mime) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([text], { type: mime || 'text/plain' }));
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  function pekerjaAll() { return load(KEY.pekerja, []); }
  function logAll() { return load(KEY.log, []); }
  function gajiAll() { return load(KEY.gaji, {}); }
  function tetapanGet() {
    return Object.assign({
      ladang: '', blok: '', alamat: '',
      luasBlokHa: NORM.luasBlokHa,
      luasHa: NORM.luasKawasanHa,
      nisbahHa: NORM.nisbahAll,
      mpobTan: MPOB.rmTan, mpobKg: MPOB.rmKg
    }, load(KEY.tetapan, {}));
  }
  function kadarMpobKg() {
    const t = tetapanGet();
    const kg = Number(t.mpobKg);
    if (kg > 0) return kg;
    const tan = Number(t.mpobTan);
    if (tan > 0) return tan / 1000;
    return MPOB.rmKg;
  }
  function nilaiHasil(kg) { return (Number(kg) || 0) * kadarMpobKg(); }
  function nPekerjaPanduan(luas, nisbah) {
    const L = Number(luas) || 0;
    const N = Number(nisbah) || 0;
    if (L <= 0 || N <= 0) return 0;
    return Math.max(1, Math.round(L / N));
  }
  function teksLuas(tet) {
    const kawasan = Number(tet.luasHa);
    const blok = Number(tet.luasBlokHa);
    if (kawasan > 0 && blok > 0) return kawasan + ' ha (blok utama ' + blok + ' ha)';
    if (kawasan > 0) return kawasan + ' ha';
    if (blok > 0) return 'blok utama ' + blok + ' ha';
    return '—';
  }
  function isiPanduanPekerja() {
    const el = document.getElementById('panduanPekerja');
    if (!el) return;
    const luas = Number($('#tLuas') && $('#tLuas').value) || 0;
    const nisbah = Number($('#tNisbah') && $('#tNisbah').value) || NORM.nisbahAll;
    if (luas <= 0) {
      el.textContent = 'Isi luas kawasan kerja untuk melihat panduan bilangan pekerja.';
      return;
    }
    const all = nPekerjaPanduan(luas, nisbah);
    const hc = nPekerjaPanduan(luas, NORM.nisbahHarvest);
    el.textContent = 'Pekerja diperlukan (panduan): ' + all + ' orang keseluruhan ('
      + luas + ' ha ÷ ' + nisbah + ' ha/orang). Kira-kira ' + hc
      + ' orang penuai dan pengutip (27 ha/orang). Aplikasi ini menjejak pengutip buah gugur — biasanya 1–2 orang dalam kumpulan tuai bagi kawasan sebegitu, atau hingga 4 orang dalam kumpulan komersial yang lebih besar.';
  }
  function workerById(id) { return pekerjaAll().find(w => w.id === id) || null; }
  function workerLabel(w) { return w ? (w.nama + ' (' + w.idPekerja + ')') : 'Pekerja dipadam'; }
  function getBonus(ym, pid) {
    const g = gajiAll();
    return Number((g[ym] && g[ym][pid] && g[ym][pid].bonus) || 0);
  }
  function setBonus(ym, pid, bonus) {
    const g = gajiAll();
    if (!g[ym]) g[ym] = {};
    if (!g[ym][pid]) g[ym][pid] = {};
    g[ym][pid].bonus = Number(bonus) || 0;
    save(KEY.gaji, g);
  }

  function logsIn(start, end, pekerjaId) {
    return logAll().filter(l =>
      l.tarikh >= start && l.tarikh <= end && (!pekerjaId || l.pekerjaId === pekerjaId)
    );
  }

  function statsForWorker(w, logs) {
    const mine = logs.filter(l => l.pekerjaId === w.id);
    const days = new Set(mine.map(l => l.tarikh)).size;
    const kg = mine.reduce((s, l) => s + (Number(l.kg) || 0), 0);
    const beg = mine.reduce((s, l) => s + (Number(l.beg) || 0), 0);
    const jam = mine.reduce((s, l) => s + (Number(l.jam) || 0), 0);
    return {
      pekerja: w,
      days, kg, beg, jam,
      kgHari: days ? kg / days : 0,
      kgJam: jam ? kg / jam : 0
    };
  }

  function gajiKira(stat, ym) {
    const w = stat.pekerja;
    const bonus = getBonus(ym, w.id);
    const asas = w.jenisGaji === 'harian'
      ? stat.days * (Number(w.kadar) || 0)
      : stat.kg * (Number(w.kadar) || 0);
    return { asas, bonus, jumlah: asas + bonus, kadar: Number(w.kadar) || 0, jenis: w.jenisGaji };
  }

  function kadarTeks(w) {
    const k = Number(w.kadar) || 0;
    return w.jenisGaji === 'harian'
      ? rm(k) + '/hari'
      : rm(k) + '/kg';
  }

  /* ---------- Navigasi ---------- */
  function show(id) {
    $$('.screen').forEach(s => s.classList.toggle('active', s.id === id));
    $$('#navEstet button').forEach(b => b.classList.toggle('sel', b.dataset.s === id));
    if (id === 's-dash') renderDash();
    if (id === 's-log') { fillPekerjaSelects(); renderLogList(); renderSesi(); }
    if (id === 's-pekerja') renderPekerja();
    if (id === 's-info') fillTetapanForm();
    window.scrollTo(0, 0);
  }

  /* ---------- Pekerja ---------- */
  function fillPekerjaSelects() {
    const list = pekerjaAll().slice().sort((a, b) => a.nama.localeCompare(b.nama, 'ms'));
    const opts = list.length
      ? list.map(w => '<option value="' + w.id + '">' + escapeHtml(workerLabel(w)) + '</option>').join('')
      : '<option value="">— Tiada pekerja. Tambah dahulu —</option>';
    const allOpt = '<option value="">Semua pekerja</option>' + (list.length
      ? list.map(w => '<option value="' + w.id + '">' + escapeHtml(workerLabel(w)) + '</option>').join('')
      : '');
    ['#lPekerja', '#sessPekerja'].forEach(sel => {
      const el = $(sel);
      if (!el) return;
      const prev = el.value;
      el.innerHTML = opts;
      if (prev && list.some(w => w.id === prev)) el.value = prev;
    });
    const fLog = $('#fLogPekerja');
    if (fLog) {
      const prev = fLog.value;
      fLog.innerHTML = allOpt;
      if (prev) fLog.value = prev;
    }
    const fLap = $('#fPekerjaLaporan');
    if (fLap) {
      const prev = fLap.value;
      fLap.innerHTML = allOpt;
      if (prev) fLap.value = prev;
    }
  }
  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  function resetPForm() {
    $('#pForm').reset();
    $('#pId').value = '';
    jenisGaji = 'kg';
    $$('#jenisSeg button').forEach(b => b.classList.toggle('sel', b.dataset.jenis === 'kg'));
    $('#pKadarLabel').textContent = 'Kadar (RM/kg)';
    $('#pKadar').placeholder = '0.45';
    $('#pFormTitle').textContent = '👷 Tambah pekerja';
    $('#btnBatalP').classList.add('hidden');
  }

  function renderPekerja() {
    const list = pekerjaAll().slice().sort((a, b) => a.nama.localeCompare(b.nama, 'ms'));
    $('#pCount').textContent = list.length;
    const box = $('#pekerjaList');
    if (!list.length) {
      box.innerHTML = '<div class="empty">Belum ada pekerja. Tambah nama, ID dan kadar upah di atas.</div>';
      return;
    }
    const ym = ($('#fBulan') && $('#fBulan').value) || hariISO(new Date()).slice(0, 7);
    const { start, end } = monthRange(ym);
    const logs = logsIn(start, end);
    box.innerHTML = list.map(w => {
      const st = statsForWorker(w, logs);
      return '<div class="wcard">' +
        '<h3>' + escapeHtml(w.nama) + '</h3>' +
        '<div class="muted">ID ' + escapeHtml(w.idPekerja) + ' · ' + escapeHtml(kadarTeks(w)) + '</div>' +
        '<div class="muted">Bulan ini: ' + fmtKg(st.kg) + ' kg · ' + st.days + ' hari</div>' +
        '<div class="row" style="margin-top:8px">' +
        '<button type="button" class="btn ghost sm" data-editp="' + w.id + '">Sunting</button>' +
        '<button type="button" class="btn sm del" data-delp="' + w.id + '" style="background:#fdecea;color:#c0392b">Padam</button>' +
        '</div></div>';
    }).join('');
  }

  /* ---------- Log ---------- */
  function resetLogForm() {
    $('#logForm').reset();
    $('#lId').value = '';
    $('#lTarikh').value = hariISO(new Date());
    $('#lBeg').value = '0';
    caraMasa = 'jam';
    $$('#caraSeg button').forEach(b => b.classList.toggle('sel', b.dataset.cara === 'jam'));
    $('#lJamWrap').classList.remove('hidden');
    $('#lWaktuWrap').classList.add('hidden');
    $('#btnBatalEdit').classList.add('hidden');
    $('#btnSimpanLog').textContent = '💾 Simpan log';
    fillBlokList();
  }

  function fillBlokList() {
    const blocks = [...new Set(logAll().map(l => l.blok).filter(Boolean))].sort();
    const t = tetapanGet();
    if (t.blok && !blocks.includes(t.blok)) blocks.unshift(t.blok);
    $('#blokList').innerHTML = blocks.map(b => '<option value="' + escapeHtml(b) + '">').join('');
  }

  function jamDariBorang() {
    if (caraMasa === 'waktu') return jamAntara($('#lMula').value, $('#lTamat').value);
    return Number($('#lJam').value) || 0;
  }

  function renderLogList() {
    fillPekerjaSelects();
    const pid = $('#fLogPekerja').value;
    const dari = $('#fLogDari').value;
    const hingga = $('#fLogHingga').value;
    let rows = logAll().slice().sort((a, b) => (a.tarikh + (a.masaMula || '')).localeCompare(b.tarikh + (b.masaMula || '')) * -1);
    if (pid) rows = rows.filter(l => l.pekerjaId === pid);
    if (dari) rows = rows.filter(l => l.tarikh >= dari);
    if (hingga) rows = rows.filter(l => l.tarikh <= hingga);
    $('#logCount').textContent = rows.length;
    const box = $('#logList');
    if (!rows.length) {
      box.innerHTML = '<div class="empty">Tiada log untuk tapisan ini.</div>';
      return;
    }
    box.innerHTML = rows.map(l => {
      const w = workerById(l.pekerjaId);
      const nama = w ? w.nama : (l.pekerjaNama || 'Pekerja dipadam');
      const rate = l.jam ? (l.kg / l.jam) : 0;
      return '<div class="item">' +
        '<div class="meta"><b>' + escapeHtml(nama) + '</b>' +
        '<div class="muted">' + fmtTarikh(l.tarikh) + (l.blok ? ' · Blok ' + escapeHtml(l.blok) : '') + '</div>' +
        '<div class="muted">' + (l.beg || 0) + ' beg · ' + fmtJam(l.jam) + ' jam' +
        (rate ? ' · ' + fmtKg(rate) + ' kg/j' : '') +
        (l.nota ? ' · ' + escapeHtml(l.nota) : '') + '</div></div>' +
        '<div class="kg">' + fmtKg(l.kg) + '<div class="muted" style="font-weight:600;font-size:11px">kg</div></div>' +
        '<button type="button" class="iconbtn" data-editl="' + l.id + '" title="Sunting">✎</button>' +
        '<button type="button" class="del" data-dell="' + l.id + '" title="Padam">✕</button>' +
        '</div>';
    }).join('');
  }

  function editLog(id) {
    const l = logAll().find(x => x.id === id);
    if (!l) return;
    fillPekerjaSelects();
    $('#lId').value = l.id;
    $('#lPekerja').value = l.pekerjaId;
    $('#lTarikh').value = l.tarikh;
    $('#lBlok').value = l.blok || '';
    $('#lKg').value = l.kg;
    $('#lBeg').value = l.beg || 0;
    caraMasa = l.caraMasa === 'waktu' ? 'waktu' : 'jam';
    $$('#caraSeg button').forEach(b => b.classList.toggle('sel', b.dataset.cara === caraMasa));
    $('#lJamWrap').classList.toggle('hidden', caraMasa !== 'jam');
    $('#lWaktuWrap').classList.toggle('hidden', caraMasa !== 'waktu');
    $('#lJam').value = l.jam || '';
    $('#lMula').value = l.masaMula || '';
    $('#lTamat').value = l.masaTamat || '';
    $('#lNota').value = l.nota || '';
    $('#btnBatalEdit').classList.remove('hidden');
    $('#btnSimpanLog').textContent = '💾 Kemaskini log';
    show('s-log');
    window.scrollTo(0, 0);
  }

  /* ---------- Sesi (pilihan) ---------- */
  function persistSesi() {
    const copy = Object.assign({}, sesi);
    delete copy.timer;
    save(KEY.sesi, copy);
  }

  function fmtTimer(ms) {
    const s = Math.max(0, Math.floor(ms / 1000));
    return pad(Math.floor(s / 3600)) + ':' + pad(Math.floor((s % 3600) / 60)) + ':' + pad(s % 60);
  }

  function renderSesi() {
    const pill = $('#connPill');
    if (sesi.running) {
      pill.textContent = 'Sesi berjalan';
      pill.classList.add('on');
      $('#btnSessStart').disabled = true;
      $('#btnSessEnd').disabled = false;
      $('#sessPekerja').disabled = true;
      $('#sessTimer').textContent = fmtTimer(Date.now() - sesi.mula);
    } else {
      pill.textContent = 'Sedia';
      pill.classList.remove('on');
      $('#btnSessStart').disabled = false;
      $('#btnSessEnd').disabled = true;
      $('#sessPekerja').disabled = false;
      $('#sessTimer').textContent = '00:00:00';
    }
    $('#liveBeg').textContent = sesi.running ? sesi.beg : 0;
    if (sesi.pekerjaId && $('#sessPekerja')) $('#sessPekerja').value = sesi.pekerjaId;
  }

  function tickSesi() {
    if (!sesi.running) return;
    $('#sessTimer').textContent = fmtTimer(Date.now() - sesi.mula);
  }

  function mulaSesi() {
    if (sesi.running) return;
    const pid = $('#sessPekerja').value;
    if (!pid) { toast('Tambah dan pilih pekerja dahulu'); return; }
    sesi.running = true;
    sesi.mula = Date.now();
    sesi.pekerjaId = pid;
    sesi.beg = 0;
    clearInterval(sesi.timer);
    sesi.timer = setInterval(tickSesi, 500);
    persistSesi();
    renderSesi();
    toast('Sesi dimulakan');
  }

  function bukaTamatSesi() {
    if (!sesi.running) return;
    const w = workerById(sesi.pekerjaId);
    $('#endRingkasan').textContent = [
      (w ? w.nama : 'Pekerja'),
      fmtTimer(Date.now() - sesi.mula),
      sesi.beg + ' beg'
    ].join(' · ') + '. Nilai ini akan diisi ke borang log (hasil kutipan kg masih perlu dimasukkan).';
    $('#endModal').classList.add('show');
  }

  function isiBorangDariSesi() {
    const mula = new Date(sesi.mula);
    const tamat = new Date();
    fillPekerjaSelects();
    $('#lId').value = '';
    $('#lPekerja').value = sesi.pekerjaId;
    $('#lTarikh').value = hariISO(mula);
    $('#lBeg').value = sesi.beg;
    caraMasa = 'waktu';
    $$('#caraSeg button').forEach(b => b.classList.toggle('sel', b.dataset.cara === 'waktu'));
    $('#lJamWrap').classList.add('hidden');
    $('#lWaktuWrap').classList.remove('hidden');
    $('#lMula').value = pad(mula.getHours()) + ':' + pad(mula.getMinutes());
    $('#lTamat').value = pad(tamat.getHours()) + ':' + pad(tamat.getMinutes());
    $('#lJam').value = jamAntara($('#lMula').value, $('#lTamat').value);
    tutupSesi(false);
    $('#endModal').classList.remove('show');
    toast('Lengkapkan hasil kutipan (kg) dan blok, kemudian simpan log');
    $('#lKg').focus();
  }

  function tutupSesi(buang) {
    clearInterval(sesi.timer);
    sesi.timer = null;
    sesi.running = false;
    sesi.mula = null;
    if (buang) sesi.beg = 0;
    persistSesi();
    renderSesi();
  }

  function pulihSesi() {
    const saved = load(KEY.sesi, null);
    if (!saved || !saved.running || !saved.mula) return;
    Object.assign(sesi, saved, { timer: null, beg: saved.beg || 0 });
    delete sesi.gpsOn; delete sesi.watchId; delete sesi.laluan;
    delete sesi.jarakM; delete sesi.gpsMula; delete sesi.gpsAkhir;
    sesi.timer = setInterval(tickSesi, 500);
  }

  /* ---------- Carta ---------- */
  function drawBars(canvas, data) {
    const ctx = canvas.getContext('2d');
    const W = canvas.width = canvas.clientWidth || 300;
    const H = canvas.height = Number(canvas.getAttribute('height')) || 220;
    ctx.clearRect(0, 0, W, H);
    if (!data.length || data.every(d => d[1] <= 0)) {
      ctx.fillStyle = '#5c6f62';
      ctx.font = '14px system-ui';
      ctx.textAlign = 'center';
      ctx.fillText('Tiada data untuk tempoh ini', W / 2, H / 2);
      return;
    }
    const L = 36, T = 22, B = 36, max = Math.max(...data.map(d => d[1]), 1);
    const bw = (W - L - 8) / data.length;
    ctx.font = '11px system-ui';
    ctx.strokeStyle = '#e4e9e5';
    ctx.fillStyle = '#5c6f62';
    ctx.textAlign = 'right';
    for (let i = 0; i <= 4; i++) {
      const y = T + (H - T - B) * i / 4;
      ctx.beginPath(); ctx.moveTo(L, y); ctx.lineTo(W - 6, y); ctx.stroke();
      ctx.fillText(String(Math.round(max * (1 - i / 4))), L - 5, y + 4);
    }
    data.forEach(([k, v], i) => {
      const h = (H - T - B) * v / max;
      const x = L + i * bw + bw * 0.18;
      const w = bw * 0.64;
      const y = H - B - h;
      const g = ctx.createLinearGradient(0, y, 0, H - B);
      g.addColorStop(0, '#2a7444');
      g.addColorStop(1, '#1f5a34');
      ctx.fillStyle = g;
      if (ctx.roundRect) { ctx.beginPath(); ctx.roundRect(x, y, w, h, [8, 8, 0, 0]); ctx.fill(); }
      else ctx.fillRect(x, y, w, h);
      ctx.fillStyle = '#f4c430';
      ctx.fillRect(x, y, w, 4);
      ctx.fillStyle = '#1c2a20';
      ctx.textAlign = 'center';
      ctx.font = 'bold 11px system-ui';
      ctx.fillText(v.toFixed(0), x + w / 2, Math.max(12, y - 5));
      ctx.font = '11px system-ui';
      ctx.fillStyle = '#5c6f62';
      const label = k.length > 10 ? k.slice(0, 9) + '…' : k;
      ctx.fillText(label, x + w / 2, H - B + 16);
    });
  }

  /* ---------- Prestasi ---------- */
  function setMonthInputs(ym) {
    ['#fBulan', '#fBulanGaji', '#fBulanLaporan'].forEach(s => { if ($(s)) $(s).value = ym; });
  }

  function currentMonth() {
    return ($('#fBulan') && $('#fBulan').value) || hariISO(new Date()).slice(0, 7);
  }

  function ringkasan(start, end, pekerjaId) {
    const logs = logsIn(start, end, pekerjaId);
    let workers = pekerjaAll();
    if (pekerjaId) workers = workers.filter(w => w.id === pekerjaId);
    const stats = workers.map(w => statsForWorker(w, logs)).sort((a, b) => b.kg - a.kg);
    const totalKg = stats.reduce((s, x) => s + x.kg, 0);
    const workerDays = stats.reduce((s, x) => s + x.days, 0);
    const totalJam = stats.reduce((s, x) => s + x.jam, 0);
    const totalBeg = stats.reduce((s, x) => s + x.beg, 0);
    return { logs, stats, totalKg, workerDays, totalJam, totalBeg, avgKgHari: workerDays ? totalKg / workerDays : 0 };
  }

  function renderWeek() {
    const mon = weekAnchor;
    const sun = sundayOf(mon);
    const start = hariISO(mon), end = hariISO(sun);
    $('#weekLabel').textContent = mon.getDate() + '–' + sun.getDate() + ' ' + BULAN_MS[sun.getMonth()] + ' ' + sun.getFullYear();
    const r = ringkasan(start, end);
    $('#weekStats').innerHTML =
      statBox(fmtKg(r.totalKg), 'hasil kutipan (kg)') +
      statBox(r.workerDays, 'hari pekerja') +
      statBox(fmtKg(r.avgKgHari), 'purata kg/hari') +
      statBox(fmtJam(r.totalJam), 'jumlah jam');
    drawBars($('#chartWeek'), r.stats.filter(s => s.kg > 0).map(s => [s.pekerja.nama.split(' ')[0], s.kg]));
    const tbl = $('#tblWeek');
    tbl.querySelector('thead').innerHTML = '<tr><th>Pekerja</th><th class="n">Hari</th><th class="n">kg</th><th class="n">kg/hari</th><th class="n">kg/jam</th></tr>';
    tbl.querySelector('tbody').innerHTML = r.stats.length
      ? r.stats.map(s => '<tr><td>' + escapeHtml(s.pekerja.nama) + '</td><td class="n">' + s.days + '</td><td class="n">' + fmtKg(s.kg) + '</td><td class="n">' + fmtKg(s.kgHari) + '</td><td class="n">' + fmtKg(s.kgJam) + '</td></tr>').join('')
      : '<tr><td colspan="5" class="muted">Tiada log minggu ini.</td></tr>';
  }

  function statBox(v, label) {
    return '<div class="stat"><b>' + v + '</b><span>' + label + '</span></div>';
  }

  function renderMonth() {
    const ym = currentMonth();
    const { start, end, label } = monthRange(ym);
    const r = ringkasan(start, end);
    $('#monthStats').innerHTML =
      statBox(fmtKg(r.totalKg), 'hasil kutipan (kg) · ' + label) +
      statBox(r.workerDays, 'hari pekerja') +
      statBox(fmtKg(r.avgKgHari), 'purata kg/hari') +
      statBox(rm(nilaiHasil(r.totalKg)), 'nilai hasil (MPOB)');
    drawBars($('#chartBulan'), r.stats.filter(s => s.kg > 0).map(s => [s.pekerja.nama.split(' ')[0], s.kg]));
    const ranked = r.stats.filter(s => s.days > 0);
    const rk = $('#tblRank');
    rk.querySelector('thead').innerHTML = '<tr><th>#</th><th>Pekerja</th><th class="n">kg</th><th class="n">kg/hari</th><th class="n">kg/jam</th></tr>';
    rk.querySelector('tbody').innerHTML = ranked.length
      ? ranked.map((s, i) => '<tr><td><span class="rank r' + (i + 1) + '">' + (i + 1) + '</span></td><td>' + escapeHtml(s.pekerja.nama) + '<div class="muted">ID ' + escapeHtml(s.pekerja.idPekerja) + '</div></td><td class="n">' + fmtKg(s.kg) + '</td><td class="n">' + fmtKg(s.kgHari) + '</td><td class="n">' + fmtKg(s.kgJam) + '</td></tr>').join('')
      : '<tr><td colspan="5" class="muted">Tiada prestasi untuk bulan ini.</td></tr>';
    const tb = $('#tblBulan');
    tb.querySelector('thead').innerHTML = '<tr><th>Pekerja</th><th class="n">Hari</th><th class="n">Beg</th><th class="n">kg</th><th class="n">Jam</th><th class="n">kg/hari</th><th class="n">kg/jam</th></tr>';
    tb.querySelector('tbody').innerHTML = r.stats.map(s => '<tr><td>' + escapeHtml(s.pekerja.nama) + '</td><td class="n">' + s.days + '</td><td class="n">' + s.beg + '</td><td class="n">' + fmtKg(s.kg) + '</td><td class="n">' + fmtJam(s.jam) + '</td><td class="n">' + fmtKg(s.kgHari) + '</td><td class="n">' + fmtKg(s.kgJam) + '</td></tr>').join('')
      || '<tr><td colspan="7" class="muted">Tiada data.</td></tr>';
  }

  function renderGaji() {
    const ym = $('#fBulanGaji').value || currentMonth();
    if ($('#fBulanGaji').value !== ym) $('#fBulanGaji').value = ym;
    const { start, end } = monthRange(ym);
    const r = ringkasan(start, end);
    let total = 0;
    const rows = r.stats.map(s => {
      const g = gajiKira(s, ym);
      total += g.jumlah;
      return { s, g };
    });
    $('#gajiTotal').textContent = rm(total);
    const tb = $('#tblGaji');
    tb.querySelector('thead').innerHTML = '<tr><th>Pekerja</th><th>Upah</th><th class="n">Nilai hasil</th><th class="n">Upah asas</th><th class="n">Bonus</th><th class="n">Jumlah upah</th></tr>';
    tb.querySelector('tbody').innerHTML = rows.map(({ s, g }) =>
      '<tr><td>' + escapeHtml(s.pekerja.nama) + '<div class="muted">' + s.days + ' hari · ' + fmtKg(s.kg) + ' kg</div></td>' +
      '<td>' + escapeHtml(kadarTeks(s.pekerja)) + '</td>' +
      '<td class="n">' + rm(nilaiHasil(s.kg)) + '</td>' +
      '<td class="n">' + rm(g.asas) + '</td>' +
      '<td class="n"><input type="number" min="0" step="0.01" inputmode="decimal" data-bonus="' + s.pekerja.id + '" value="' + (g.bonus || '') + '" style="min-height:40px;width:96px;text-align:right" aria-label="Bonus"></td>' +
      '<td class="n"><b>' + rm(g.jumlah) + '</b></td></tr>'
    ).join('') || '<tr><td colspan="6" class="muted">Tiada pekerja.</td></tr>';
  }

  function renderDash() {
    fillPekerjaSelects();
    renderWeek();
    renderMonth();
    renderGaji();
  }

  function showDashTab(tab) {
    dashTab = tab;
    $$('#dashSeg button').forEach(b => b.classList.toggle('sel', b.dataset.tab === tab));
    ['minggu', 'bulan', 'gaji', 'laporan'].forEach(t => {
      const el = $('#tab-' + t);
      if (el) el.classList.toggle('hidden', t !== tab);
    });
    if (tab === 'minggu') renderWeek();
    if (tab === 'bulan') renderMonth();
    if (tab === 'gaji') renderGaji();
  }

  /* ---------- CSV & JSON ---------- */
  function eksportLogCsv() {
    const all = logAll().slice().sort((a, b) => a.tarikh.localeCompare(b.tarikh));
    if (!all.length) { toast('Tiada log untuk dieksport'); return; }
    const head = ['Tarikh','ID Pekerja','Nama','Blok','Hasil kutipan (kg)','Beg/tong','Jam','Masa mula','Masa tamat','kg/jam','Nilai hasil (RM)','Nota'];
    const rows = all.map(l => {
      const w = workerById(l.pekerjaId);
      return [l.tarikh, w ? w.idPekerja : '', w ? w.nama : (l.pekerjaNama || ''), l.blok || '', Number(l.kg).toFixed(2), l.beg || 0, fmtJam(l.jam), l.masaMula || '', l.masaTamat || '', l.jam ? (l.kg / l.jam).toFixed(2) : '', nilaiHasil(l.kg).toFixed(2), l.nota || ''];
    });
    const csv = '\ufeff' + [head, ...rows].map(r => r.map(csvQ).join(',')).join('\r\n');
    downloadText('BrondolTrack_log_' + hariISO(new Date()) + '.csv', csv, 'text/csv;charset=utf-8');
    toast('CSV log dieksport (' + all.length + ' rekod)');
  }

  function eksportGajiCsv() {
    const ym = $('#fBulanGaji').value || currentMonth();
    const { start, end, label } = monthRange(ym);
    const r = ringkasan(start, end);
    if (!r.stats.length) { toast('Tiada data gaji'); return; }
    const head = ['Bulan','ID','Nama','Jenis upah','Kadar upah','Hari','Hasil kutipan (kg)','Jam','kg/hari','kg/jam','Nilai hasil MPOB (RM)','Upah asas (RM)','Bonus (RM)','Jumlah upah (RM)'];
    const rows = r.stats.map(s => {
      const g = gajiKira(s, ym);
      return [label, s.pekerja.idPekerja, s.pekerja.nama, s.pekerja.jenisGaji === 'harian' ? 'Upah harian' : 'Kadar upah per kg', g.kadar, s.days, s.kg.toFixed(2), fmtJam(s.jam), fmtKg(s.kgHari), fmtKg(s.kgJam), nilaiHasil(s.kg).toFixed(2), g.asas.toFixed(2), g.bonus.toFixed(2), g.jumlah.toFixed(2)];
    });
    const csv = '\ufeff' + [head, ...rows].map(r => r.map(csvQ).join(',')).join('\r\n');
    downloadText('BrondolTrack_gaji_' + ym + '.csv', csv, 'text/csv;charset=utf-8');
    toast('CSV gaji dieksport');
  }

  function backupJson() {
    const data = {
      versi: VERSION,
      dijana: new Date().toISOString(),
      pekerja: pekerjaAll(),
      log: logAll(),
      gaji: gajiAll(),
      tetapan: tetapanGet()
    };
    downloadText('BrondolTrack_sandaran_' + hariISO(new Date()) + '.json', JSON.stringify(data, null, 2), 'application/json');
    toast('Sandaran JSON dimuat turun');
  }

  function restoreJson(text) {
    let data;
    try { data = JSON.parse(text); } catch (e) { toast('Fail JSON tidak sah'); return; }
    if (!data || !Array.isArray(data.pekerja) || !Array.isArray(data.log)) {
      toast('Struktur sandaran tidak dikenali');
      return;
    }
    if (!confirm('Pulihkan data ini? Semua data semasa akan diganti.')) return;
    save(KEY.pekerja, data.pekerja);
    save(KEY.log, data.log);
    save(KEY.gaji, data.gaji || {});
    if (data.tetapan) save(KEY.tetapan, data.tetapan);
    fillPekerjaSelects();
    fillTetapanForm();
    renderPekerja();
    renderLogList();
    renderDash();
    toast('Data dipulihkan');
  }

  /* ---------- PDF ---------- */
  function janaPDF(bulan, pekerjaId, opts) {
    opts = opts || {};
    const download = opts.download !== false;
    const API = window.jspdf;
    const JsPDF = API && (API.jsPDF || API);
    if (!JsPDF) {
      toast('Pustaka PDF gagal dimuatkan');
      return Promise.reject(new Error('jsPDF tidak dimuatkan'));
    }
    const ym = bulan || currentMonth();
    const { start, end, label } = monthRange(ym);
    const tet = tetapanGet();
    const ladang = tet.ladang || 'Ladang (belum dinamakan)';
    const blok = tet.blok || '—';
    const r = ringkasan(start, end, pekerjaId || null);
    const now = new Date();
    const rujukan = 'BT/' + ym.replace('-', '/') + '/' + now.getFullYear() + pad(now.getMonth() + 1) + pad(now.getDate()) + '-' + pad(now.getHours()) + pad(now.getMinutes());
    const skop = pekerjaId
      ? (() => { const w = workerById(pekerjaId); return w ? ('Pekerja: ' + w.nama + ' (' + w.idPekerja + ')') : 'Seorang pekerja'; })()
      : 'Semua pekerja';
    const namaFail = opts.filename || (
      'Laporan_Bulanan_Hasil_Kutipan_' + label.replace(/\s+/g, '') +
      (pekerjaId ? '_' + slug((workerById(pekerjaId) || {}).idPekerja || 'pekerja') : '') +
      '.pdf'
    );

    const doc = new JsPDF({ unit: 'mm', format: 'a4', orientation: 'portrait' });
    const pageW = 210, margin = 16, right = pageW - margin;
    const green = [31, 90, 52];
    const ink = [28, 42, 32];

    function footerAll() {
      const pages = doc.getNumberOfPages();
      for (let i = 1; i <= pages; i++) {
        doc.setPage(i);
        doc.setDrawColor(...green);
        doc.setLineWidth(0.4);
        doc.line(margin, 284, right, 284);
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(8);
        doc.setTextColor(90);
        const left = ladang + '  ·  BrondolTrack  ·  AGR675 UiTM Jasin';
        doc.text(left, margin, 289, { maxWidth: 120 });
        doc.text('Muka surat ' + i + ' daripada ' + pages, right, 289, { align: 'right' });
        doc.setTextColor(...ink);
      }
    }

    // Header
    doc.setFillColor(...green);
    doc.rect(0, 0, pageW, 28, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(15);
    doc.text(ladang, pageW / 2, 11, { align: 'center', maxWidth: 178 });
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    if (tet.alamat) doc.text(tet.alamat, pageW / 2, 17, { align: 'center' });
    doc.text('Bahagian / Blok: ' + blok, pageW / 2, tet.alamat ? 23 : 22, { align: 'center' });
    // If alamat present, blok may overlap slightly - adjust
    doc.setTextColor(...ink);
    let y = 36;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(13);
    doc.text('LAPORAN BULANAN HASIL KUTIPAN BUAH GUGUR', pageW / 2, y, { align: 'center' });
    y += 5;
    doc.setFont('helvetica', 'italic');
    doc.setFontSize(9);
    doc.text('Kutipan menggunakan roller cage manual', pageW / 2, y, { align: 'center' });
    y += 6;
    doc.setDrawColor(...green);
    doc.setLineWidth(0.6);
    doc.line(margin, y, right, y);
    y += 8;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    const meta = [
      ['No. rujukan', rujukan],
      ['Bulan laporan', label],
      ['Tarikh dijana', fmtTarikhMasa(now)],
      ['Skop', skop],
      ['Luas kawasan', teksLuas(tet)]
    ];
    meta.forEach((row, i) => {
      const col = i % 2;
      const rowi = Math.floor(i / 2);
      const x = margin + col * 90;
      const yy = y + rowi * 6;
      doc.setFont('helvetica', 'bold');
      doc.text(row[0] + ':', x, yy);
      doc.setFont('helvetica', 'normal');
      doc.text(String(row[1]), x + 32, yy, { maxWidth: 56 });
    });
    y += Math.ceil(meta.length / 2) * 6 + 4;
    const tetTan = Number(tet.mpobTan) > 0 ? Number(tet.mpobTan) : MPOB.rmTan;
    const tetKg = kadarMpobKg();
    doc.setFont('helvetica', 'italic');
    doc.setFontSize(7.5);
    doc.setTextColor(60);
    doc.text(mpobTeks(tetTan, tetKg) + '  (pintu kilang, ' + MPOB.rmPerOer.toFixed(2) + ' x ' + MPOB.oer.toFixed(2) + '% OER). Ini nilai hasil BTS, bukan upah pekerja.', margin, y, { maxWidth: pageW - margin * 2 });
    doc.setTextColor(...ink);
    y += 8;

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(...green);
    doc.text('1. Ringkasan bulanan', margin, y);
    doc.setTextColor(...ink);
    y += 3;
    doc.autoTable({
      startY: y,
      margin: { left: margin, right: margin, top: 32, bottom: 20 },
      theme: 'grid',
      styles: { font: 'helvetica', fontSize: 9, cellPadding: 2.2, textColor: ink },
      headStyles: { fillColor: green, textColor: 255, fontStyle: 'bold', halign: 'center' },
      body: [[
        fmtKg(r.totalKg) + ' kg',
        String(r.workerDays),
        fmtKg(r.avgKgHari) + ' kg',
        rm(nilaiHasil(r.totalKg)),
        fmtJam(r.totalJam) + ' jam'
      ]],
      head: [['Hasil kutipan', 'Hari pekerja', 'Purata kg/hari', 'Nilai hasil (MPOB)', 'Jumlah jam']],
      columnStyles: { 0: { halign: 'center' }, 1: { halign: 'center' }, 2: { halign: 'center' }, 3: { halign: 'center' }, 4: { halign: 'center' } }
    });
    y = doc.lastAutoTable.finalY + 10;

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(...green);
    doc.text('2. Prestasi, nilai hasil dan upah pekerja', margin, y);
    doc.setTextColor(...ink);
    y += 3;
    const bodyGaji = r.stats.map(s => {
      const g = gajiKira(s, ym);
      return [
        s.pekerja.idPekerja,
        s.pekerja.nama,
        String(s.days),
        fmtKg(s.kg),
        nilaiHasil(s.kg).toFixed(2),
        kadarTeks(s.pekerja),
        g.asas.toFixed(2),
        g.bonus.toFixed(2),
        g.jumlah.toFixed(2)
      ];
    });
    const totalGaji = r.stats.reduce((sum, s) => sum + gajiKira(s, ym).jumlah, 0);
    const totalNilai = nilaiHasil(r.totalKg);
    if (bodyGaji.length) {
      bodyGaji.push([
        { content: 'JUMLAH', colSpan: 3, styles: { fontStyle: 'bold', halign: 'right' } },
        { content: fmtKg(r.totalKg), styles: { fontStyle: 'bold', halign: 'right' } },
        { content: totalNilai.toFixed(2), styles: { fontStyle: 'bold', halign: 'right' } },
        '',
        { content: r.stats.reduce((sum, s) => sum + gajiKira(s, ym).asas, 0).toFixed(2), styles: { fontStyle: 'bold', halign: 'right' } },
        { content: r.stats.reduce((sum, s) => sum + gajiKira(s, ym).bonus, 0).toFixed(2), styles: { fontStyle: 'bold', halign: 'right' } },
        { content: totalGaji.toFixed(2), styles: { fontStyle: 'bold', halign: 'right' } }
      ]);
    }
    doc.autoTable({
      startY: y,
      margin: { left: margin, right: margin, top: 32, bottom: 20 },
      theme: 'grid',
      styles: { font: 'helvetica', fontSize: 7.5, cellPadding: 1.6, textColor: ink, overflow: 'linebreak' },
      headStyles: { fillColor: green, textColor: 255, fontStyle: 'bold', halign: 'center', valign: 'middle' },
      columnStyles: {
        2: { halign: 'right' }, 3: { halign: 'right' }, 4: { halign: 'right' },
        6: { halign: 'right' }, 7: { halign: 'right' }, 8: { halign: 'right' }
      },
      head: [[
        'ID', 'Nama', 'Hari', 'Hasil (kg)', 'Nilai hasil (RM)',
        'Kadar upah', 'Upah (RM)', 'Bonus (RM)', 'Jumlah upah (RM)'
      ]],
      body: bodyGaji.length ? bodyGaji : [['—', 'Tiada data', '', '', '', '', '', '', '']]
    });
    y = doc.lastAutoTable.finalY + 10;

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(...green);
    doc.text('3. Kedudukan prestasi', margin, y);
    doc.setTextColor(...ink);
    y += 3;
    const ranked = r.stats.filter(s => s.days > 0);
    doc.autoTable({
      startY: y,
      margin: { left: margin, right: margin, top: 32, bottom: 20 },
      theme: 'grid',
      styles: { font: 'helvetica', fontSize: 9, cellPadding: 2, textColor: ink },
      headStyles: { fillColor: green, textColor: 255, fontStyle: 'bold', halign: 'center' },
      columnStyles: { 0: { halign: 'center' }, 3: { halign: 'right' }, 4: { halign: 'right' }, 5: { halign: 'right' } },
      head: [['Kedudukan', 'ID', 'Nama', 'Jumlah kg', 'kg/hari', 'kg/jam']],
      body: ranked.length
        ? ranked.map((s, i) => [String(i + 1), s.pekerja.idPekerja, s.pekerja.nama, fmtKg(s.kg), fmtKg(s.kgHari), fmtKg(s.kgJam)])
        : [['—', '—', 'Tiada data', '', '', '']]
    });
    y = doc.lastAutoTable.finalY + 10;

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(...green);
    if (y > 260) { doc.addPage(); y = 20; }
    doc.text('4. Lampiran: Log harian terperinci', margin, y);
    doc.setTextColor(...ink);
    y += 3;
    const logRows = r.logs.slice().sort((a, b) => (a.tarikh + a.pekerjaNama).localeCompare(b.tarikh + b.pekerjaNama)).map(l => {
      const w = workerById(l.pekerjaId);
      return [
        l.tarikh,
        w ? w.idPekerja : '',
        w ? w.nama : (l.pekerjaNama || ''),
        l.blok || '',
        String(l.beg || 0),
        fmtKg(l.kg),
        fmtJam(l.jam),
        l.nota || ''
      ];
    });
    doc.autoTable({
      startY: y,
      margin: { left: margin, right: margin, top: 32, bottom: 20 },
      theme: 'grid',
      styles: { font: 'helvetica', fontSize: 7.5, cellPadding: 1.5, textColor: ink, overflow: 'linebreak' },
      headStyles: { fillColor: green, textColor: 255, fontStyle: 'bold', halign: 'center' },
      columnStyles: { 4: { halign: 'right' }, 5: { halign: 'right' }, 6: { halign: 'right' } },
      head: [['Tarikh', 'ID', 'Nama', 'Blok', 'Beg', 'kg', 'Jam', 'Nota']],
      body: logRows.length ? logRows : [['—', '', 'Tiada log harian dalam bulan ini', '', '', '', '', '']]
    });
    y = doc.lastAutoTable.finalY + 10;

    if (y > 200) { doc.addPage(); y = 20; }
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(...green);
    doc.text('5. Pengesahan', margin, y);
    doc.setTextColor(...ink);
    y += 5;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    const disclaim = 'Laporan ini dijana oleh aplikasi BrondolTrack daripada rekod yang dimasukkan secara manual oleh penyelia atau mandur di lapangan. Nilai hasil menggunakan kadar rujukan MPOB (harga BTS di pintu kilang), bukan upah pekerja. Tiada sensor, motor atau automasi terlibat. Sila semak angka sebelum diluluskan.';
    doc.text(disclaim, margin, y, { maxWidth: pageW - margin * 2, align: 'justify' });
    y += 14;

    const colW = (pageW - margin * 2) / 3;
    const boxes = [
      ['Disediakan oleh', '(Mandur)'],
      ['Disemak oleh', '(Penolong Pengurus)'],
      ['Diluluskan oleh', '(Pengurus)']
    ];
    boxes.forEach((b, i) => {
      const x = margin + i * colW;
      doc.setDrawColor(180);
      doc.setLineWidth(0.2);
      doc.rect(x + 1, y, colW - 4, 58);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.5);
      doc.text(b[0], x + 4, y + 6);
      doc.setFont('helvetica', 'italic');
      doc.setFontSize(8);
      doc.text(b[1], x + 4, y + 11);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.text('Tandatangan: ________________', x + 4, y + 22);
      doc.text('Nama: ______________________', x + 4, y + 30);
      doc.text('Tarikh: ____________________', x + 4, y + 38);
      doc.text('Cop / stamp:', x + 4, y + 46);
      doc.rect(x + 28, y + 42, 28, 13);
    });

    footerAll();

    const base64 = doc.output('datauristring').split(',')[1];
    if (download) doc.save(namaFail);
    return Promise.resolve({
      filename: namaFail,
      base64,
      pages: doc.getNumberOfPages(),
      rujukan
    });
  }

  function slug(s) {
    return String(s || 'ladang').replace(/[^a-zA-Z0-9]+/g, '_').replace(/^_|_$/g, '').slice(0, 40) || 'ladang';
  }

  /* ---------- Data pekerja (muat siap) ---------- */
  const LADANG_SEDIA = {
    ladang: 'Ladang Sri Jasin Sawit',
    blok: 'Peringkat 2, Blok 7B',
    alamat: 'Jasin, Melaka',
    luasBlokHa: NORM.luasBlokHa,
    luasHa: NORM.luasKawasanHa,
    nisbahHa: NORM.nisbahAll,
    mpobTan: MPOB.rmTan,
    mpobKg: MPOB.rmKg
  };

  function muatDataPekerja(senyap) {
    if (!senyap && (pekerjaAll().length || logAll().length)) {
      if (!confirm('Ganti pekerja dan log sedia ada dengan data yang disediakan (2 pengutip buah gugur, rekod November–Disember 2026)?')) return null;
    }
    save(KEY.tetapan, Object.assign({}, tetapanGet(), LADANG_SEDIA));

    const want = [
      { id: 'w-pkj-001', nama: 'Muhammad Rizal bin Yusuf', idPekerja: 'PKJ-001', jenisGaji: 'harian', kadar: 80 },
      { id: 'w-pkj-002', nama: 'Selvam a/l Muthusamy', idPekerja: 'PKJ-002', jenisGaji: 'harian', kadar: 75 }
    ];
    save(KEY.pekerja, want);

    const blocks = ['7A', '7B', '8A', '8B'];
    const skips = [
      d => d.getDay() === 0 || d.getDate() === 11,
      d => d.getDay() === 0 || d.getDate() === 13 || d.getDate() === 27
    ];
    const logs = [];
    function maybeLog(y, m, d, w, idx) {
      const dt = new Date(y, m - 1, d);
      if (dt.getMonth() !== m - 1) return;
      if (skips[idx](dt)) return;
      const tarikh = hariISO(dt);
      const seed = d * 5 + idx * 19 + m * 3;
      // 145–210 kg/hari: near published manual output, limited by fruit available on 112 ha
      const kg = Math.round(145 + (seed % 58) + idx * 6);
      const jam = [6.5, 7, 7.5, 8, 8][seed % 5];
      const beg = Math.max(1, Math.round(kg / 20));
      const blok = blocks[(d + idx) % blocks.length];
      logs.push({
        id: 'log-' + w.idPekerja + '-' + tarikh,
        pekerjaId: w.id,
        pekerjaNama: w.nama,
        tarikh, blok, kg, beg,
        caraMasa: 'jam',
        jam,
        masaMula: '',
        masaTamat: '',
        nota: d % 9 === 0 ? 'Kawasan berlumpur' : (d % 7 === 0 ? 'Banyak pelepah' : '')
      });
    }
    want.forEach((w, i) => {
      for (let d = 1; d <= 30; d++) maybeLog(2026, 11, d, w, i);
      for (let d = 1; d <= 4; d++) maybeLog(2026, 12, d, w, i);
    });
    save(KEY.log, logs);

    const g = {};
    g['2026-11'] = {
      'w-pkj-001': { bonus: 40 },
      'w-pkj-002': { bonus: 30 }
    };
    save(KEY.gaji, g);

    fillPekerjaSelects();
    fillTetapanForm();
    renderPekerja();
    renderLogList();
    renderDash();
    if (!senyap) toast('Data pekerja dimuatkan');
    return { pekerja: pekerjaAll().length, log: logAll().length };
  }

  /* ---------- Tetapan ---------- */
  function isiKadarMpobNota() {
    const tan = Number($('#tMpobTan') && $('#tMpobTan').value) || MPOB.rmTan;
    const kg = Number($('#tMpobKg') && $('#tMpobKg').value) || (tan / 1000);
    if ($('#mpobNota')) $('#mpobNota').textContent = mpobTeks(tan, kg) + ' (pintu kilang).';
  }
  function fillTetapanForm() {
    const t = tetapanGet();
    if ($('#tLadang')) $('#tLadang').value = t.ladang || '';
    if ($('#tBlok')) $('#tBlok').value = t.blok || '';
    if ($('#tAlamat')) $('#tAlamat').value = t.alamat || '';
    if ($('#tLuasBlok')) $('#tLuasBlok').value = (t.luasBlokHa != null ? t.luasBlokHa : NORM.luasBlokHa);
    if ($('#tLuas')) $('#tLuas').value = (t.luasHa != null ? t.luasHa : NORM.luasKawasanHa);
    if ($('#tNisbah')) $('#tNisbah').value = (t.nisbahHa != null ? t.nisbahHa : NORM.nisbahAll);
    if ($('#tMpobTan')) $('#tMpobTan').value = (t.mpobTan != null ? t.mpobTan : MPOB.rmTan);
    if ($('#tMpobKg')) $('#tMpobKg').value = (t.mpobKg != null ? t.mpobKg : MPOB.rmKg);
    isiKadarMpobNota();
    isiPanduanPekerja();
  }

  /* ---------- Init & events ---------- */
  function bind() {
    $$('#navEstet button').forEach(b => b.addEventListener('click', () => show(b.dataset.s)));

    $$('#caraSeg button').forEach(b => b.addEventListener('click', () => {
      caraMasa = b.dataset.cara;
      $$('#caraSeg button').forEach(x => x.classList.toggle('sel', x === b));
      $('#lJamWrap').classList.toggle('hidden', caraMasa !== 'jam');
      $('#lWaktuWrap').classList.toggle('hidden', caraMasa !== 'waktu');
    }));
    ['#lMula', '#lTamat'].forEach(s => $(s).addEventListener('change', () => {
      const j = jamAntara($('#lMula').value, $('#lTamat').value);
      if (j) $('#lJam').value = j;
    }));

    $$('#jenisSeg button').forEach(b => b.addEventListener('click', () => {
      jenisGaji = b.dataset.jenis;
      $$('#jenisSeg button').forEach(x => x.classList.toggle('sel', x === b));
      $('#pKadarLabel').textContent = jenisGaji === 'harian' ? 'Upah harian (RM/hari)' : 'Kadar (RM/kg)';
      $('#pKadar').placeholder = jenisGaji === 'harian' ? '75' : '0.30';
    }));

    $('#pForm').addEventListener('submit', e => {
      e.preventDefault();
      const list = pekerjaAll();
      const id = $('#pId').value || uid();
      const rec = {
        id,
        nama: $('#pNama').value.trim(),
        idPekerja: $('#pKod').value.trim(),
        jenisGaji,
        kadar: Number($('#pKadar').value) || 0
      };
      if (!rec.nama || !rec.idPekerja) { toast('Nama dan ID pekerja wajib diisi'); return; }
      const dup = list.find(w => w.id !== id && w.idPekerja.toLowerCase() === rec.idPekerja.toLowerCase());
      if (dup) { toast('ID pekerja sudah digunakan'); return; }
      const idx = list.findIndex(w => w.id === id);
      if (idx >= 0) list[idx] = Object.assign({}, list[idx], rec);
      else list.push(rec);
      save(KEY.pekerja, list);
      resetPForm();
      fillPekerjaSelects();
      renderPekerja();
      toast(idx >= 0 ? 'Pekerja dikemaskini' : 'Pekerja ditambah');
    });
    $('#btnBatalP').addEventListener('click', resetPForm);
    $('#pekerjaList').addEventListener('click', e => {
      const ed = e.target.closest('[data-editp]');
      const del = e.target.closest('[data-delp]');
      if (ed) {
        const w = workerById(ed.dataset.editp);
        if (!w) return;
        $('#pId').value = w.id;
        $('#pNama').value = w.nama;
        $('#pKod').value = w.idPekerja;
        jenisGaji = w.jenisGaji === 'harian' ? 'harian' : 'kg';
        $$('#jenisSeg button').forEach(b => b.classList.toggle('sel', b.dataset.jenis === jenisGaji));
        $('#pKadarLabel').textContent = jenisGaji === 'harian' ? 'Upah harian (RM/hari)' : 'Kadar (RM/kg)';
        $('#pKadar').value = w.kadar;
        $('#pFormTitle').textContent = '👷 Sunting pekerja';
        $('#btnBatalP').classList.remove('hidden');
        window.scrollTo(0, 0);
      }
      if (del) {
        const w = workerById(del.dataset.delp);
        if (!w) return;
        const n = logAll().filter(l => l.pekerjaId === w.id).length;
        const msg = n
          ? 'Padam ' + w.nama + '? ' + n + ' log lama akan dikekalkan dengan nama ini.'
          : 'Padam pekerja ' + w.nama + '?';
        if (!confirm(msg)) return;
        save(KEY.pekerja, pekerjaAll().filter(x => x.id !== w.id));
        fillPekerjaSelects();
        renderPekerja();
        toast('Pekerja dipadam');
      }
    });

    $('#logForm').addEventListener('submit', e => {
      e.preventDefault();
      const pid = $('#lPekerja').value;
      const w = workerById(pid);
      if (!pid || !w) { toast('Pilih pekerja dahulu'); return; }
      const jam = jamDariBorang();
      const rec = {
        id: $('#lId').value || uid(),
        pekerjaId: pid,
        pekerjaNama: w.nama,
        tarikh: $('#lTarikh').value,
        blok: $('#lBlok').value.trim(),
        kg: Number($('#lKg').value) || 0,
        beg: Number($('#lBeg').value) || 0,
        caraMasa,
        jam,
        masaMula: caraMasa === 'waktu' ? $('#lMula').value : '',
        masaTamat: caraMasa === 'waktu' ? $('#lTamat').value : '',
        nota: $('#lNota').value.trim()
      };
      const list = logAll();
      const idx = list.findIndex(x => x.id === rec.id);
      if (idx >= 0) {
        list[idx] = Object.assign({}, list[idx], rec);
      } else list.push(rec);
      save(KEY.log, list);
      resetLogForm();
      $('#lPekerja').value = pid;
      renderLogList();
      toast(idx >= 0 ? 'Log dikemaskini' : 'Log disimpan');
    });
    $('#btnBatalEdit').addEventListener('click', resetLogForm);
    $('#logList').addEventListener('click', e => {
      const ed = e.target.closest('[data-editl]');
      const del = e.target.closest('[data-dell]');
      if (ed) editLog(ed.dataset.editl);
      if (del) {
        if (!confirm('Padam log ini?')) return;
        save(KEY.log, logAll().filter(l => l.id !== del.dataset.dell));
        renderLogList();
        toast('Log dipadam');
      }
    });
    ['#fLogPekerja', '#fLogDari', '#fLogHingga'].forEach(s => $(s).addEventListener('change', renderLogList));

    $('#btnSessStart').addEventListener('click', mulaSesi);
    $('#btnSessEnd').addEventListener('click', bukaTamatSesi);
    $('#btnBegPlus').addEventListener('click', () => {
      if (!sesi.running) { toast('Mulakan sesi dahulu, atau isi beg terus dalam log'); return; }
      sesi.beg += 1;
      persistSesi();
      renderSesi();
      if (navigator.vibrate) navigator.vibrate(20);
    });
    $('#btnEndIsi').addEventListener('click', isiBorangDariSesi);
    $('#btnResume').addEventListener('click', () => $('#endModal').classList.remove('show'));
    $('#btnDiscard').addEventListener('click', () => {
      if (!confirm('Buang sesi ini? Masa sesi tidak akan disimpan.')) return;
      $('#endModal').classList.remove('show');
      tutupSesi(true);
      toast('Sesi dibuang');
    });

    $$('#dashSeg button').forEach(b => b.addEventListener('click', () => showDashTab(b.dataset.tab)));
    $('#btnWeekPrev').addEventListener('click', () => { weekAnchor.setDate(weekAnchor.getDate() - 7); renderWeek(); });
    $('#btnWeekNext').addEventListener('click', () => { weekAnchor.setDate(weekAnchor.getDate() + 7); renderWeek(); });
    ['#fBulan', '#fBulanGaji', '#fBulanLaporan'].forEach(s => {
      $(s).addEventListener('change', e => {
        setMonthInputs(e.target.value);
        renderMonth();
        renderGaji();
      });
    });
    $('#tblGaji').addEventListener('change', e => {
      const inp = e.target.closest('[data-bonus]');
      if (!inp) return;
      setBonus(currentMonth(), inp.dataset.bonus, inp.value);
      renderGaji();
    });

    $('#btnCsvLog').addEventListener('click', eksportLogCsv);
    $('#btnCsvGaji').addEventListener('click', eksportGajiCsv);
    $('#btnBackup').addEventListener('click', backupJson);
    $('#btnRestore').addEventListener('click', () => $('#fileRestore').click());
    $('#fileRestore').addEventListener('change', e => {
      const f = e.target.files && e.target.files[0];
      e.target.value = '';
      if (!f) return;
      const reader = new FileReader();
      reader.onload = () => restoreJson(String(reader.result || ''));
      reader.readAsText(f);
    });
    $('#btnPDF').addEventListener('click', () => {
      const ym = $('#fBulanLaporan').value || currentMonth();
      const pid = $('#fPekerjaLaporan').value || null;
      janaPDF(ym, pid, { download: true }).then(r => {
        toast('PDF dimuat turun (' + r.pages + ' muka surat)');
      }).catch(err => toast('Gagal jana PDF: ' + err.message));
    });

    $('#btnSaveTetapan').addEventListener('click', () => {
      const tan = Number($('#tMpobTan').value) || 0;
      const kg = Number($('#tMpobKg').value) || (tan / 1000);
      save(KEY.tetapan, {
        ladang: $('#tLadang').value.trim(),
        blok: $('#tBlok').value.trim(),
        alamat: $('#tAlamat').value.trim(),
        luasBlokHa: Number($('#tLuasBlok') && $('#tLuasBlok').value) || 0,
        luasHa: Number($('#tLuas') && $('#tLuas').value) || 0,
        nisbahHa: Number($('#tNisbah') && $('#tNisbah').value) || NORM.nisbahAll,
        mpobTan: tan,
        mpobKg: kg
      });
      isiKadarMpobNota();
      isiPanduanPekerja();
      renderDash();
      toast('Tetapan ladang disimpan');
    });
    if ($('#tMpobTan')) $('#tMpobTan').addEventListener('input', () => {
      const tan = Number($('#tMpobTan').value) || 0;
      if ($('#tMpobKg')) $('#tMpobKg').value = tan ? (tan / 1000) : '';
      isiKadarMpobNota();
    });
    if ($('#tMpobKg')) $('#tMpobKg').addEventListener('input', () => {
      const kg = Number($('#tMpobKg').value) || 0;
      if ($('#tMpobTan')) $('#tMpobTan').value = kg ? (kg * 1000) : '';
      isiKadarMpobNota();
    });
    ['#tLuas', '#tNisbah', '#tLuasBlok'].forEach(s => {
      if ($(s)) $(s).addEventListener('input', isiPanduanPekerja);
    });
    $('#btnMuatData').addEventListener('click', () => muatDataPekerja(false));
    $('#btnClearAll').addEventListener('click', () => {
      if (!confirm('Padam SEMUA pekerja, log, gaji dan tetapan? Tindakan ini tidak boleh dibatalkan.')) return;
      [KEY.pekerja, KEY.log, KEY.gaji, KEY.tetapan, KEY.sesi].forEach(k => localStorage.removeItem(k));
      resetPForm();
      resetLogForm();
      fillPekerjaSelects();
      fillTetapanForm();
      renderPekerja();
      renderLogList();
      renderDash();
      toast('Semua data dipadam');
    });

    window.addEventListener('resize', () => {
      if ($('#s-dash').classList.contains('active')) {
        if (dashTab === 'minggu') renderWeek();
        if (dashTab === 'bulan') renderMonth();
      }
    });
  }

  function init() {
    bind();
    const ym = hariISO(new Date()).slice(0, 7);
    setMonthInputs(ym);
    resetLogForm();
    resetPForm();
    fillPekerjaSelects();
    fillTetapanForm();
    if (!pekerjaAll().length) muatDataPekerja(true);
    pulihSesi();
    renderSesi();
    renderPekerja();
    renderLogList();
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('./sw.js').catch(() => {});
    }
    window.BT_SHARED = { MPOB, BULAN_MS, mpobTeks, VERSION };
    window.BrondolTrack = {
      VERSION,
      muatDataPekerja,
      janaPDF,
      pekerja: pekerjaAll,
      logs: logAll,
      tetapan: tetapanGet,
      ringkasan,
      monthRange,
      currentMonth
    };
  }

  init();
})();
