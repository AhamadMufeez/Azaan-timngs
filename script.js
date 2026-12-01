/* SKSSF Azaan Timings Generator
   Pure HTML + CSS + vanilla JS + Canvas. Works offline from index.html. */
(function () {
  'use strict';

  // ---- Template geometry (pixels of the ORIGINAL 1254 x 1254 poster) -------
  // Measured from the poster's actual pixels. Everything is drawn in this
  // coordinate space and scaled when a different export size is chosen.
  const BASE = 1254;

  const BARS = {            // green timing bars: x range 254-614
    fajr:    { top: 348,  bottom: 445  },
    dhuhr:   { top: 475,  bottom: 574  },
    asr:     { top: 603,  bottom: 702  },
    maghrib: { top: 734,  bottom: 832  },
    isha:    { top: 866,  bottom: 964  },
    sunrise: { top: 993,  bottom: 1091 }
  };
  const BAR_RIGHT = 614;
  const TIME_RIGHT_EDGE = BAR_RIGHT - 16;   // right padding inside the bar

  const PILLS = {           // white rounded placeholders in the arch
    hijri:     { x1: 834, x2: 1004, y1: 743, y2: 828  },
    gregorian: { x1: 834, x2: 1007, y1: 937, y2: 1021 }
  };

  const FONT_FAMILY = '"SKSSF Roboto", Roboto, "Segoe UI", Arial, Helvetica, sans-serif';
  const TIME_COLOR = '#ffffff';
  const DATE_COLOR = '#0a4d1c';

  // ---- Timetable (exact values from the December timetable image) ----------
  // Each entry: first day, last day, then h.mm strings exactly as printed.
  const TIMETABLE = [
    { from: 1,  to: 3,  fajr: '5.16', dhuhr: '12.23', asr: '3.40', maghrib: '6.05', isha: '7.21', sunrise: '6.36' },
    { from: 4,  to: 6,  fajr: '5.18', dhuhr: '12.24', asr: '3.40', maghrib: '6.06', isha: '7.22', sunrise: '6.38' },
    { from: 7,  to: 9,  fajr: '5.20', dhuhr: '12.26', asr: '3.42', maghrib: '6.07', isha: '7.23', sunrise: '6.40' },
    { from: 10, to: 12, fajr: '5.21', dhuhr: '12.27', asr: '3.43', maghrib: '6.08', isha: '7.25', sunrise: '6.41' },
    { from: 13, to: 15, fajr: '5.22', dhuhr: '12.28', asr: '3.44', maghrib: '6.09', isha: '7.25', sunrise: '6.43' },
    { from: 16, to: 18, fajr: '5.24', dhuhr: '12.30', asr: '3.46', maghrib: '6.11', isha: '7.27', sunrise: '6.44' },
    { from: 19, to: 21, fajr: '5.25', dhuhr: '12.31', asr: '3.47', maghrib: '6.12', isha: '7.28', sunrise: '6.46' },
    { from: 22, to: 24, fajr: '5.27', dhuhr: '12.33', asr: '3.48', maghrib: '6.14', isha: '7.30', sunrise: '6.48' },
    { from: 25, to: 27, fajr: '5.28', dhuhr: '12.34', asr: '3.50', maghrib: '6.15', isha: '7.31', sunrise: '6.50' },
    { from: 28, to: 31, fajr: '5.30', dhuhr: '12.36', asr: '3.52', maghrib: '6.17', isha: '7.33', sunrise: '6.50' }
  ];

  // Order, labels and AM/PM suffix for each prayer
  const PRAYERS = [
    { key: 'fajr',    label: 'Fajr',    period: 'AM' },
    { key: 'dhuhr',   label: 'Dhuhr',   period: 'PM' },
    { key: 'asr',     label: 'Asr',     period: 'PM' },
    { key: 'maghrib', label: 'Maghrib', period: 'PM' },
    { key: 'isha',    label: 'Isha',    period: 'PM' },
    { key: 'sunrise', label: 'Sunrise', period: 'AM' }
  ];

  const FILENAME = 'SKSSF_Azaan_Timings_December_2026.png';

  // ---- DOM ------------------------------------------------------------------
  const form      = document.getElementById('poster-form');
  const inGreg    = document.getElementById('gregorian');
  const inHijri   = document.getElementById('hijri');
  const selFormat = document.getElementById('gformat');
  const selSize   = document.getElementById('size');
  const btnDl     = document.getElementById('download');
  const statusEl  = document.getElementById('status');
  const caption   = document.getElementById('caption');
  const canvas    = document.getElementById('poster');
  const usedBox   = document.getElementById('timings-used');
  const usedList  = document.getElementById('timings-list');
  const ctx       = canvas.getContext('2d');

  let templateImg = null;
  let hasGenerated = false;

  // ---- Helpers --------------------------------------------------------------
  function setStatus(msg, kind) {
    statusEl.textContent = msg || '';
    statusEl.className = 'status' + (kind ? ' ' + kind : '');
  }

  function formatTime(raw, period) {
    // "5.16" -> "05:16 AM"; the dot in the timetable is a time separator.
    const parts = String(raw).split('.');
    if (parts.length !== 2 || !/^\d{1,2}$/.test(parts[0]) || !/^\d{2}$/.test(parts[1])) return null;
    return parts[0].padStart(2, '0') + ':' + parts[1] + ' ' + period;
  }

  function parseGregorian(value) {
    // value is "YYYY-MM-DD" from <input type="date">
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value || '');
    if (!m) return null;
    const y = +m[1], mo = +m[2], d = +m[3];
    const check = new Date(y, mo - 1, d);
    if (check.getFullYear() !== y || check.getMonth() !== mo - 1 || check.getDate() !== d) return null;
    return { year: y, month: mo, day: d };
  }

  function findRow(day) {
    return TIMETABLE.find(r => day >= r.from && day <= r.to) || null;
  }

  function loadImage(src) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error('Could not load poster template'));
      img.src = src;
    });
  }

  async function loadFont() {
    if (!window.FONT_DATA_URI || !('FontFace' in window)) return;
    try {
      const face = new FontFace('SKSSF Roboto', 'url(' + window.FONT_DATA_URI + ')', { weight: '700' });
      await face.load();
      document.fonts.add(face);
    } catch (e) { /* fall back to system fonts */ }
  }

  async function loadTemplate() {
    // The poster is embedded as a data URI so the canvas is never "tainted"
    // (browsers block PNG export when an image is loaded from file://).
    const src = window.POSTER_DATA_URI || 'original-poster.png';
    templateImg = await loadImage(src);
  }

  // ---- Drawing --------------------------------------------------------------
  function fitText(text, maxWidth, maxSize, minSize, weight) {
    let size = maxSize;
    ctx.font = weight + ' ' + size + 'px ' + FONT_FAMILY;
    while (size > minSize && ctx.measureText(text).width > maxWidth) {
      size -= 1;
      ctx.font = weight + ' ' + size + 'px ' + FONT_FAMILY;
    }
    return size;
  }

  // Draw glyphs centred on a visual (cap-height) midline rather than the
  // em box, so text looks vertically centred in its bar or pill.
  function drawCentred(text, cx, cy, size) {
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(text, cx, cy + size * 0.355);   // Roboto cap-height ~0.711em
  }

  function drawTemplate(size) {
    canvas.width = size;
    canvas.height = size;
    const k = size / BASE;
    ctx.setTransform(k, 0, 0, k, 0, 0);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(templateImg, 0, 0, BASE, BASE);
  }

    function drawTime(prayerKey, text) {
    const bar = BARS[prayerKey];
    const cy = bar.top + 71;   // centre of the lower band, directly under the prayer name
    const m = /^(\d{2}:\d{2}) (AM|PM)$/.exec(text);
    const main = m[1], period = m[2];

    const mainSize = 40, periodSize = 22, gap = 8;
    ctx.fillStyle = TIME_COLOR;
    ctx.font = '700 ' + periodSize + 'px ' + FONT_FAMILY;
    const periodW = ctx.measureText(period).width;
    ctx.font = '700 ' + mainSize + 'px ' + FONT_FAMILY;
    const mainW = ctx.measureText(main).width;

    const total = mainW + gap + periodW;
    const left = 268;          // same left edge as the prayer name

    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.font = '700 ' + mainSize + 'px ' + FONT_FAMILY;
    ctx.fillText(main, left, cy + mainSize * 0.355);
    ctx.font = '700 ' + periodSize + 'px ' + FONT_FAMILY;
    ctx.fillText(period, left + mainW + gap, cy + mainSize * 0.355);   // shared baseline
    }
   
  function drawPill(pill, text) {
    const cx = (pill.x1 + pill.x2) / 2;
    const cy = (pill.y1 + pill.y2) / 2;
    const maxW = (pill.x2 - pill.x1) - 40;       // keep clear of the rounded ends
    const size = fitText(text, maxW, 56, 18, 700);
    ctx.fillStyle = DATE_COLOR;
    drawCentred(text, cx, cy, size);
  }

  function renderPoster(size, data) {
    drawTemplate(size);
    PRAYERS.forEach(p => drawTime(p.key, data.times[p.key]));
    drawPill(PILLS.hijri, data.hijri);
    drawPill(PILLS.gregorian, data.gregorianText);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
  }

  // ---- Validation -------------------------------------------------------------
  function validate() {
    inGreg.classList.remove('invalid');
    inHijri.classList.remove('invalid');

    const g = parseGregorian(inGreg.value);
    if (!g) {
      inGreg.classList.add('invalid');
      return { error: 'Please select a Gregorian date.' };
    }
    if (g.year !== 2026 || g.month !== 12) {
      inGreg.classList.add('invalid');
      return { error: 'The Gregorian date must be in December 2026.' };
    }

    const hijri = inHijri.value.trim().replace(/\s+/g, ' ');
    if (!hijri) {
      inHijri.classList.add('invalid');
      return { error: 'Please enter the Hijri date.' };
    }

    const row = findRow(g.day);
    if (!row) {
      inGreg.classList.add('invalid');
      return { error: 'No timetable entry found for ' + g.day + ' December.' };
    }

    const times = {};
    for (const p of PRAYERS) {
      const t = formatTime(row[p.key], p.period);
      if (!t) return { error: 'Timing for ' + p.label + ' is missing or invalid in the timetable.' };
      times[p.key] = t;
    }

    const dd = String(g.day).padStart(2, '0');
    const gregorianText = selFormat.value === 'full' ? dd + '-12-2026' : String(g.day);

    return { ok: true, g, row, times, hijri, gregorianText };
  }

  // ---- UI wiring ----------------------------------------------------------------
  function showTimings(row, times) {
    usedList.innerHTML = '';
    PRAYERS.forEach(p => {
      const dt = document.createElement('dt'); dt.textContent = p.label;
      const dd = document.createElement('dd'); dd.textContent = times[p.key];
      usedList.append(dt, dd);
    });
    usedBox.hidden = false;
  }

  async function onGenerate(e) {
    e.preventDefault();
    const v = validate();
    if (!v.ok) {
      setStatus(v.error, 'error');
      btnDl.disabled = true;
      hasGenerated = false;
      return;
    }
    if (!templateImg) {
      try { await loadTemplate(); }
      catch (err) { setStatus(err.message, 'error'); return; }
    }
    renderPoster(parseInt(selSize.value, 10), v);
    hasGenerated = true;
    btnDl.disabled = false;
    showTimings(v.row, v.times);
    const label = String(v.row.from).padStart(2, '0') + '\u2013' + String(v.row.to).padStart(2, '0');
    setStatus('Poster generated using timetable row ' + label + ' December.', 'ok');
    caption.textContent = 'Preview at ' + canvas.width + ' \u00d7 ' + canvas.height + ' px. This is exactly what will be downloaded.';
    if (window.matchMedia('(max-width: 820px)').matches) {
      canvas.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }

  function onDownload() {
    if (!hasGenerated) return;
    canvas.toBlob(function (blob) {
      if (!blob) { setStatus('Could not export the image in this browser.', 'error'); return; }
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = FILENAME;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 2000);
    }, 'image/png');
  }

  function markStale() {
    if (!hasGenerated) return;
    hasGenerated = false;
    btnDl.disabled = true;
    setStatus('Inputs changed. Press GENERATE POSTER to update the image.', '');
  }

  async function init() {
    // Default Gregorian date: today if it is in December 2026, otherwise 1 December.
    const now = new Date();
    inGreg.value = (now.getFullYear() === 2026 && now.getMonth() === 11)
      ? '2026-12-' + String(now.getDate()).padStart(2, '0')
      : '2026-12-01';

    await loadFont();
    try {
      await loadTemplate();
      drawTemplate(BASE);   // show the untouched template as the initial preview
      ctx.setTransform(1, 0, 0, 1, 0, 0);
    } catch (err) {
      setStatus(err.message, 'error');
    }

    form.addEventListener('submit', onGenerate);
    btnDl.addEventListener('click', onDownload);
    [inGreg, inHijri, selFormat, selSize].forEach(el => {
      el.addEventListener('input', markStale);
      el.addEventListener('change', markStale);
    });
  }

  init();
})();
