/* BrondolTrack – penjejak aktiviti pekerja, roller cage manual */
/* versi: manual-v3-20261204 */
(function () {
  'use strict';

  const VERSION = 'manual-v3-20261204';
  const $ = s => document.querySelector(s);
  const $$ = s => Array.from(document.querySelectorAll(s));

  const KEY = {
    pekerja: 'brondoltrack.pekerja.v3',
    log: 'brondoltrack.log.v3',
    gaji: 'brondoltrack.gaji.v3',
    tetapan: 'brondoltrack.tetapan.v3',
    sesi: 'brondoltrack.sesi.v3'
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
    gpsOn: false,
    watchId: null,
    timer: null,
    beg: 0,
    jarakM: 0,
    laluan: [],
    gpsMula: null,
    gpsAkhir: null,
    acc: null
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
  function fmtJarak(m) {
    if (m == null || !isFinite(m)) return '—';
    if (m < 1000) return Math.round(m) + ' m';
    return (m / 1000).toFixed(2) + ' km';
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
  function haversine(a, b) {
    const R = 6371000;
    const toRad = d => d * Math.PI / 180;
    const dLat = toRad(b.lat - a.lat);
    const dLon = toRad(b.lng - a.lng);
    const s = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLon / 2) ** 2;
    return 2 * R * Math.asin(Math.sqrt(s));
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
    return Object.assign({ ladang: '', blok: '', alamat: '' }, load(KEY.tetapan, {}));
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
    $$('nav button').forEach(b => b.classList.toggle('sel', b.dataset.s === id));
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
    $('#pKadar').placeholder = 'cth. 0.45';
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
    $('#lGpsNote').classList.add('hidden');
    $('#lGpsNote').textContent = '';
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
    if (l.gpsMula || l.jarakM) {
      $('#lGpsNote').classList.remove('hidden');
      $('#lGpsNote').textContent = 'GPS: ' + (l.gpsMula || '—') + (l.jarakM ? ' · ' + fmtJarak(l.jarakM) : '');
    }
    $('#btnBatalEdit').classList.remove('hidden');
    $('#btnSimpanLog').textContent = '💾 Kemaskini log';
    show('s-log');
    window.scrollTo(0, 0);
  }

  /* ---------- Sesi (pilihan) ---------- */
  function persistSesi() {
    const copy = Object.assign({}, sesi);
    delete copy.timer;
    delete copy.watchId;
    save(KEY.sesi, copy);
  }

  function fmtTimer(ms) {
    const s = Math.max(0, Math.floor(ms / 1000));
    return pad(Math.floor(s / 3600)) + ':' + pad(Math.floor((s % 3600) / 60)) + ':' + pad(s % 60);
  }

  function stopWatch() {
    if (sesi.watchId != null && navigator.geolocation) {
      navigator.geolocation.clearWatch(sesi.watchId);
    }
    sesi.watchId = null;
  }

  function startWatch() {
    stopWatch();
    if (!sesi.gpsOn || !navigator.geolocation) return;
    sesi.watchId = navigator.geolocation.watchPosition(onPos, onPosErr, {
      enableHighAccuracy: true,
      maximumAge: 2000,
      timeout: 15000
    });
  }

  function onPos(p) {
    const lat = p.coords.latitude, lng = p.coords.longitude;
    const acc = p.coords.accuracy;
    sesi.acc = acc;
    const pt = { lat, lng, t: Date.now() };
    const gps = lat.toFixed(5) + ', ' + lng.toFixed(5);
    if (!sesi.gpsMula) sesi.gpsMula = gps;
    sesi.gpsAkhir = gps;
    if (sesi.laluan.length) {
      const prev = sesi.laluan[sesi.laluan.length - 1];
      const d = haversine(prev, pt);
      const dt = (pt.t - prev.t) / 1000;
      if (d >= 1 && !(dt > 0 && d / dt > 8)) {
        sesi.jarakM += d;
        sesi.laluan.push(pt);
      }
    } else {
      sesi.laluan.push(pt);
    }
    if (sesi.laluan.length > 400) {
      sesi.laluan = sesi.laluan.filter((_, i, a) => i === 0 || i === a.length - 1 || i % 2 === 0);
    }
    persistSesi();
    renderSesi();
  }
  function onPosErr(e) {
    const el = $('#liveGps');
    if (el) el.textContent = 'GPS tidak tersedia: ' + (e.message || 'ditolak atau gagal');
  }

  function drawRoute() {
    const cnv = $('#routeCanvas');
    if (!cnv) return;
    const pts = sesi.laluan;
    if (!sesi.running || pts.length < 2) {
      cnv.classList.add('hidden');
      return;
    }
    cnv.classList.remove('hidden');
    const w = cnv.width = cnv.clientWidth || 300;
    const h = cnv.height = 120;
    const ctx = cnv.getContext('2d');
    ctx.clearRect(0, 0, w, h);
    const lats = pts.map(p => p.lat), lngs = pts.map(p => p.lng);
    const minLa = Math.min(...lats), maxLa = Math.max(...lats);
    const minLo = Math.min(...lngs), maxLo = Math.max(...lngs);
    const padX = 12, padY = 12;
    const spanLa = Math.max(maxLa - minLa, 0.00001);
    const spanLo = Math.max(maxLo - minLo, 0.00001);
    const xy = p => [
      padX + (p.lng - minLo) / spanLo * (w - padX * 2),
      h - padY - (p.lat - minLa) / spanLa * (h - padY * 2)
    ];
    ctx.strokeStyle = '#2a7444';
    ctx.lineWidth = 2.5;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    pts.forEach((p, i) => {
      const [x, y] = xy(p);
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    });
    ctx.stroke();
    const [x0, y0] = xy(pts[0]);
    const [x1, y1] = xy(pts[pts.length - 1]);
    ctx.fillStyle = '#1f5a34';
    ctx.beginPath(); ctx.arc(x0, y0, 4, 0, 7); ctx.fill();
    ctx.fillStyle = '#e0661f';
    ctx.beginPath(); ctx.arc(x1, y1, 4, 0, 7); ctx.fill();
  }

  function renderSesi() {
    const pill = $('#connPill');
    if (sesi.running) {
      pill.textContent = 'Sesi berjalan';
      pill.classList.add('on');
      $('#btnSessStart').disabled = true;
      $('#btnSessEnd').disabled = false;
      $('#sessPekerja').disabled = true;
      $('#gpsToggle').disabled = true;
      $('#sessTimer').textContent = fmtTimer(Date.now() - sesi.mula);
    } else {
      pill.textContent = 'Sedia';
      pill.classList.remove('on');
      $('#btnSessStart').disabled = false;
      $('#btnSessEnd').disabled = true;
      $('#sessPekerja').disabled = false;
      $('#gpsToggle').disabled = false;
      $('#sessTimer').textContent = '00:00:00';
    }
    $('#liveBeg').textContent = sesi.running ? sesi.beg : 0;
    $('#liveJarak').textContent = sesi.running && sesi.gpsOn ? fmtJarak(sesi.jarakM) : '—';
    if (!sesi.running) {
      $('#liveGps').textContent = 'GPS tidak dijejaki';
    } else if (!sesi.gpsOn) {
      $('#liveGps').textContent = 'GPS dimatikan untuk sesi ini';
    } else if (sesi.gpsAkhir) {
      $('#liveGps').textContent = 'Lokasi: ' + sesi.gpsAkhir + (sesi.acc ? ' · ketepatan ±' + Math.round(sesi.acc) + ' m' : '');
    } else {
      $('#liveGps').textContent = 'Mencari lokasi GPS…';
    }
    if ($('#gpsToggle')) $('#gpsToggle').checked = !!sesi.gpsOn;
    if (sesi.pekerjaId && $('#sessPekerja')) $('#sessPekerja').value = sesi.pekerjaId;
    drawRoute();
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
    sesi.gpsOn = $('#gpsToggle').checked;
    sesi.beg = 0;
    sesi.jarakM = 0;
    sesi.laluan = [];
    sesi.gpsMula = null;
    sesi.gpsAkhir = null;
    sesi.acc = null;
    clearInterval(sesi.timer);
    sesi.timer = setInterval(tickSesi, 500);
    if (sesi.gpsOn) {
      if (!navigator.geolocation) toast('GPS tidak disokong pada peranti ini');
      else startWatch();
    }
    persistSesi();
    renderSesi();
    toast('Sesi dimulakan');
  }

  function bukaTamatSesi() {
    if (!sesi.running) return;
    const minit = Math.max(1, Math.round((Date.now() - sesi.mula) / 60000));
    const w = workerById(sesi.pekerjaId);
    const bahagian = [
      (w ? w.nama : 'Pekerja'),
      fmtTimer(Date.now() - sesi.mula),
      sesi.beg + ' beg',
      sesi.gpsOn ? fmtJarak(sesi.jarakM) : 'tanpa GPS'
    ].join(' · ');
    $('#endRingkasan').textContent = bahagian + '. Nilai ini akan diisi ke borang log (kg masih perlu dimasukkan).';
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
    const bits = [];
    if (sesi.gpsMula) bits.push('GPS mula: ' + sesi.gpsMula);
    if (sesi.gpsAkhir) bits.push('tamat: ' + sesi.gpsAkhir);
    if (sesi.jarakM) bits.push('jarak ' + fmtJarak(sesi.jarakM));
    $('#lGpsNote').classList.toggle('hidden', !bits.length);
    $('#lGpsNote').textContent = bits.join(' · ');
    if (bits.length) {
      const n = $('#lNota').value;
      if (!n) $('#lNota').value = bits.join(' · ');
    }
    tutupSesi(false);
    $('#endModal').classList.remove('show');
    toast('Lengkapkan kg dan blok, kemudian simpan log');
    $('#lKg').focus();
  }

  function tutupSesi(buang) {
    clearInterval(sesi.timer);
    sesi.timer = null;
    stopWatch();
    sesi.running = false;
    sesi.mula = null;
    if (buang) {
      sesi.beg = 0;
      sesi.jarakM = 0;
      sesi.laluan = [];
      sesi.gpsMula = sesi.gpsAkhir = null;
    }
    persistSesi();
    renderSesi();
  }

  function pulihSesi() {
    const saved = load(KEY.sesi, null);
    if (!saved || !saved.running || !saved.mula) return;
    Object.assign(sesi, saved, { timer: null, watchId: null });
    sesi.timer = setInterval(tickSesi, 500);
    if (sesi.gpsOn) startWatch();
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
      statBox(fmtKg(r.totalKg), 'jumlah kg') +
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
      statBox(fmtKg(r.totalKg), 'jumlah kg · ' + label) +
      statBox(r.workerDays, 'hari pekerja') +
      statBox(fmtKg(r.avgKgHari), 'purata kg/hari') +
      statBox(r.stats.filter(s => s.days > 0).length + '/' + r.stats.length, 'pekerja aktif');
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
    tb.querySelector('thead').innerHTML = '<tr><th>Pekerja</th><th>Kadar</th><th class="n">Asas</th><th class="n">Bonus</th><th class="n">Jumlah</th></tr>';
    tb.querySelector('tbody').innerHTML = rows.map(({ s, g }) =>
      '<tr><td>' + escapeHtml(s.pekerja.nama) + '<div class="muted">' + s.days + ' hari · ' + fmtKg(s.kg) + ' kg</div></td>' +
      '<td>' + escapeHtml(kadarTeks(s.pekerja)) + '</td>' +
      '<td class="n">' + rm(g.asas) + '</td>' +
      '<td class="n"><input type="number" min="0" step="0.01" inputmode="decimal" data-bonus="' + s.pekerja.id + '" value="' + (g.bonus || '') + '" style="min-height:40px;width:96px;text-align:right" aria-label="Bonus"></td>' +
      '<td class="n"><b>' + rm(g.jumlah) + '</b></td></tr>'
    ).join('') || '<tr><td colspan="5" class="muted">Tiada pekerja.</td></tr>';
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
    const head = ['Tarikh','ID Pekerja','Nama','Blok','kg','Beg/tong','Jam','Masa mula','Masa tamat','kg/jam','GPS mula','GPS tamat','Jarak (m)','Nota'];
    const rows = all.map(l => {
      const w = workerById(l.pekerjaId);
      return [l.tarikh, w ? w.idPekerja : '', w ? w.nama : (l.pekerjaNama || ''), l.blok || '', Number(l.kg).toFixed(2), l.beg || 0, fmtJam(l.jam), l.masaMula || '', l.masaTamat || '', l.jam ? (l.kg / l.jam).toFixed(2) : '', l.gpsMula || '', l.gpsAkhir || '', l.jarakM ? Math.round(l.jarakM) : '', l.nota || ''];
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
    const head = ['Bulan','ID','Nama','Jenis upah','Kadar','Hari','kg','Jam','kg/hari','kg/jam','Gaji kasar (RM)','Bonus (RM)','Jumlah (RM)'];
    const rows = r.stats.map(s => {
      const g = gajiKira(s, ym);
      return [label, s.pekerja.idPekerja, s.pekerja.nama, s.pekerja.jenisGaji === 'harian' ? 'Upah harian' : 'Kadar per kg', g.kadar, s.days, s.kg.toFixed(2), fmtJam(s.jam), fmtKg(s.kgHari), fmtKg(s.kgJam), g.asas.toFixed(2), g.bonus.toFixed(2), g.jumlah.toFixed(2)];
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
    const namaFail = 'Laporan_Brondolan_' + slug(ladang) + '_' + ym + (pekerjaId ? '_' + slug((workerById(pekerjaId) || {}).idPekerja || 'pekerja') : '') + '.pdf';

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
    doc.text('LAPORAN BULANAN KUTIPAN BRONDOLAN', pageW / 2, y, { align: 'center' });
    y += 6;
    doc.setFont('helvetica', 'italic');
    doc.setFontSize(9);
    doc.text('Rekod roller cage manual (ditolak dengan tangan, tanpa sensor atau automasi)', pageW / 2, y, { align: 'center' });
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
      ['Skop', skop]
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
    y += 16;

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
        String(r.totalBeg),
        fmtJam(r.totalJam) + ' jam'
      ]],
      head: [['Jumlah brondolan', 'Hari pekerja', 'Purata kg/hari', 'Jumlah beg/tong', 'Jumlah jam']],
      columnStyles: { 0: { halign: 'center' }, 1: { halign: 'center' }, 2: { halign: 'center' }, 3: { halign: 'center' }, 4: { halign: 'center' } }
    });
    y = doc.lastAutoTable.finalY + 10;

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(...green);
    doc.text('2. Prestasi dan gaji pekerja', margin, y);
    doc.setTextColor(...ink);
    y += 3;
    const bodyGaji = r.stats.map(s => {
      const g = gajiKira(s, ym);
      return [
        s.pekerja.idPekerja,
        s.pekerja.nama,
        String(s.days),
        fmtKg(s.kg),
        fmtKg(s.kgHari),
        fmtKg(s.kgJam),
        kadarTeks(s.pekerja),
        g.asas.toFixed(2),
        g.bonus.toFixed(2),
        g.jumlah.toFixed(2)
      ];
    });
    const totalGaji = r.stats.reduce((sum, s) => sum + gajiKira(s, ym).jumlah, 0);
    if (bodyGaji.length) {
      bodyGaji.push([
        { content: 'JUMLAH', colSpan: 3, styles: { fontStyle: 'bold', halign: 'right' } },
        { content: fmtKg(r.totalKg), styles: { fontStyle: 'bold', halign: 'right' } },
        '', '', '',
        { content: '', styles: {} },
        '',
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
        5: { halign: 'right' }, 7: { halign: 'right' }, 8: { halign: 'right' }, 9: { halign: 'right' }
      },
      head: [[
        'ID', 'Nama', 'Hari', 'Jumlah kg', 'kg/hari', 'kg/jam',
        'Kadar', 'Gaji kasar (RM)', 'Bonus (RM)', 'Jumlah (RM)'
      ]],
      body: bodyGaji.length ? bodyGaji : [['—', 'Tiada data', '', '', '', '', '', '', '', '']]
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
    const disclaim = 'Laporan ini dijana oleh aplikasi BrondolTrack daripada rekod yang dimasukkan secara manual oleh penyelia atau mandur di lapangan. Tiada sensor, motor atau automasi terlibat. Sila semak angka sebelum diluluskan.';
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

  /* ---------- Data contoh ---------- */
  function addContoh(senyap) {
    const tet = tetapanGet();
    if (!tet.ladang) {
      save(KEY.tetapan, { ladang: 'Ladang Demo UiTM Jasin', blok: 'Bahagian A', alamat: 'Jasin, Melaka' });
      fillTetapanForm();
    }
    let pekerja = pekerjaAll();
    const want = [
      { id: 'contoh-p01', nama: 'Ahmad bin Hassan', idPekerja: 'P01', jenisGaji: 'kg', kadar: 0.45 },
      { id: 'contoh-p02', nama: 'Faizal bin Omar', idPekerja: 'P02', jenisGaji: 'kg', kadar: 0.45 },
      { id: 'contoh-p03', nama: 'Hafiz bin Ismail', idPekerja: 'P03', jenisGaji: 'harian', kadar: 85 }
    ];
    want.forEach(w => {
      if (!pekerja.some(x => x.id === w.id || x.idPekerja === w.idPekerja)) pekerja.push(w);
    });
    save(KEY.pekerja, pekerja);

    const existing = new Set(logAll().map(l => l.tarikh + '|' + l.pekerjaId));
    const logs = logAll();
    const blocks = ['B12', 'B14', 'A3', 'A5'];
    const workers = [
      { id: 'contoh-p01', nama: 'Ahmad bin Hassan', skip: d => d.getDay() === 0 || (d.getDate() % 11 === 0) },
      { id: 'contoh-p02', nama: 'Faizal bin Omar', skip: d => d.getDay() === 0 || d.getDate() === 13 || d.getDate() === 26 },
      { id: 'contoh-p03', nama: 'Hafiz bin Ismail', skip: d => d.getDay() === 0 || d.getDay() === 6 || d.getDate() === 11 }
    ];
    function maybeLog(y, m, d, w, idx) {
      const dt = new Date(y, m - 1, d);
      if (dt.getMonth() !== m - 1) return;
      if (w.skip(dt)) return;
      const tarikh = hariISO(dt);
      const key = tarikh + '|' + w.id;
      if (existing.has(key)) return;
      const seed = d * 3 + idx * 17 + m * 5;
      const kg = Math.round((48 + (seed % 35) + idx * 4) * 10) / 10;
      const jam = [6.5, 7, 7.5, 8, 8][seed % 5];
      const beg = Math.max(1, Math.round(kg / 22));
      const blok = blocks[(d + idx) % blocks.length];
      logs.push({
        id: 'contoh-' + w.id + '-' + tarikh,
        pekerjaId: w.id,
        pekerjaNama: w.nama,
        tarikh, blok, kg, beg,
        caraMasa: 'jam',
        jam,
        masaMula: '',
        masaTamat: '',
        nota: d % 9 === 0 ? 'Kawasan berlumpur' : (d % 7 === 0 ? 'Banyak pelepah' : ''),
        gpsMula: null, gpsAkhir: null, jarakM: 0,
        contoh: true
      });
      existing.add(key);
    }
    for (let d = 1; d <= 30; d++) workers.forEach((w, i) => maybeLog(2026, 11, d, w, i));
    for (let d = 1; d <= 4; d++) workers.forEach((w, i) => maybeLog(2026, 12, d, w, i));
    save(KEY.log, logs);

    const g = gajiAll();
    if (!g['2026-11']) g['2026-11'] = {};
    g['2026-11']['contoh-p01'] = { bonus: 30 };
    g['2026-11']['contoh-p02'] = { bonus: 20 };
    g['2026-11']['contoh-p03'] = { bonus: 15 };
    save(KEY.gaji, g);

    fillPekerjaSelects();
    fillTetapanForm();
    renderPekerja();
    renderLogList();
    renderDash();
    if (!senyap) toast('Data contoh ditambah (November–Disember 2026)');
    return { pekerja: pekerjaAll().length, log: logAll().length };
  }

  /* ---------- Tetapan ---------- */
  function fillTetapanForm() {
    const t = tetapanGet();
    if ($('#tLadang')) $('#tLadang').value = t.ladang || '';
    if ($('#tBlok')) $('#tBlok').value = t.blok || '';
    if ($('#tAlamat')) $('#tAlamat').value = t.alamat || '';
  }

  /* ---------- Init & events ---------- */
  function bind() {
    $$('nav button').forEach(b => b.addEventListener('click', () => show(b.dataset.s)));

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
      $('#pKadar').placeholder = jenisGaji === 'harian' ? 'cth. 85' : 'cth. 0.45';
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
        nota: $('#lNota').value.trim(),
        gpsMula: null,
        gpsAkhir: null,
        jarakM: 0
      };
      const note = $('#lGpsNote').textContent || '';
      if (note.includes('GPS') || note.includes('jarak')) {
        rec.nota = rec.nota || note;
      }
      const list = logAll();
      const idx = list.findIndex(x => x.id === rec.id);
      if (idx >= 0) {
        rec.gpsMula = list[idx].gpsMula;
        rec.gpsAkhir = list[idx].gpsAkhir;
        rec.jarakM = list[idx].jarakM;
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
    $('#gpsToggle').addEventListener('change', () => { sesi.gpsOn = $('#gpsToggle').checked; });
    $('#btnEndIsi').addEventListener('click', isiBorangDariSesi);
    $('#btnResume').addEventListener('click', () => $('#endModal').classList.remove('show'));
    $('#btnDiscard').addEventListener('click', () => {
      if (!confirm('Buang sesi ini? Masa dan jarak tidak akan disimpan.')) return;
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
      save(KEY.tetapan, {
        ladang: $('#tLadang').value.trim(),
        blok: $('#tBlok').value.trim(),
        alamat: $('#tAlamat').value.trim()
      });
      toast('Tetapan ladang disimpan');
    });
    $('#btnContoh').addEventListener('click', () => addContoh(false));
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
      if (sesi.running) drawRoute();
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
    pulihSesi();
    renderSesi();
    renderPekerja();
    renderLogList();
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('./sw.js').catch(() => {});
    }
    window.BrondolTrack = {
      VERSION,
      addContoh,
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
