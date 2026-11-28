/* QCore : affichage et correction des questions (partagé par le puissance 4 et le quiz) */
const QCore = (() => {
  const SUP = {'⁰':'0','¹':'1','²':'2','³':'3','⁴':'4','⁵':'5','⁶':'6','⁷':'7','⁸':'8','⁹':'9','⁻':'-','⁺':'+'};
  const TYPES = {qcm:'QCM', vf:'Vrai ou faux', courte:'Réponse courte', trous:'Texte à trous', classement:'Classement', repere:'Repère sur schéma', curseur:'Curseur'};
  const TYPE_FROM_LABEL = {};
  Object.entries(TYPES).forEach(([k, v]) => TYPE_FROM_LABEL[plain(v)] = k);
  function plain(s) { return (s ?? '').toString().normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim(); }
  function norm(s) {
    let t = plain(s).replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹⁻⁺]/g, c => SUP[c]).replace(/[’`]/g, "'");
    t = t.replace(/^(le |la |les |un |une |des |l'|d')/, '');
    t = t.replace(/rho/g, 'ρ').replace(/delta/g, 'δ').replace(/ohms?/g, 'ω');
    t = t.replace(/[\s^]+/g, '').replace(/,/g, '.').replace(/[×*]/g, 'x').replace(/[.!]+$/, '');
    return t;
  }
  function numOf(s) {
    const m = plain(s).replace(/\s/g, '').replace(/,/g, '.').match(/^-?\d+(\.\d+)?/);
    return m ? parseFloat(m[0]) : null;
  }
  const isNum = a => /^-?\d+([.,]\d+)?$/.test(a.replace(/\s/g, ''));
  function checkText(input, answers) {
    if (!input || !input.trim()) return false;
    for (const a of answers) {
      if (isNum(a)) {
        const n = numOf(input);
        if (n !== null && Math.abs(n - parseFloat(a.replace(/\s/g, '').replace(',', '.'))) < 1e-9) return true;
      } else {
        const A = norm(a), I = norm(input);
        if (A === I || A.replace(/[sx]$/, '') === I.replace(/[sx]$/, '')) return true;
      }
    }
    return false;
  }
  const shuffle = arr => { const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const esc = s => (s ?? '').toString().replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
  const split = s => (s ?? '').toString().split('|').map(x => x.trim()).filter(Boolean);

  /* Convertit une ligne du tableur en question */
  function fromRow(r, i) {
    const get = (...keys) => { for (const k of Object.keys(r)) { const p = plain(k); if (keys.some(x => p.startsWith(x))) return r[k]; } return ''; };
    const type = TYPE_FROM_LABEL[plain(get('type'))];
    if (!type) return null;
    const q = { id: String(get('n') || i), chap: parseInt(get('chapitre')) || 0, type, niveau: parseInt(get('niveau')) || 1,
      q: String(get('question')).trim(), answers: split(get('bonne')), wrong: split(get('mauvaise')),
      schema: String(get('schema')).trim().replace(/\.(png|jpe?g|gif|webp)$/i, ''), zones: [], rem: String(get('remarque') || '').trim() };
    const z = String(get('zone') || '').trim();
    if (z) q.zones = z.split('+').map(s => s.split(',').map(Number)).filter(a => a.length === 4 && a.every(n => !isNaN(n)));
    const num = v => parseFloat(String(v).replace(/\s/g, '').replace(',', '.'));
    if (type === 'curseur') {
      const c = split(get('curseur'));
      q.slider = { min: num(c[0]), max: num(c[1]), step: num(c[2]) || 1, unit: c[3] || '' };
      const m = String(q.answers[0] || '').trim().split(/\s*(?:à|;)\s*|\s+[-–]\s+/i).map(num);
      q.range = m.length >= 2 ? [Math.min(m[0], m[1]), Math.max(m[0], m[1])] : [m[0], m[0]];
      if ([q.slider.min, q.slider.max, q.range[0]].some(isNaN)) return null;
    }
    if (!q.q) return null;
    if (type === 'repere' && (!q.schema || !q.zones.length)) return null;
    if (type !== 'repere' && !q.answers.length) return null;
    return q;
  }

  /* Correction */
  function check(q, ans) {
    switch (q.type) {
      case 'qcm': return ans === q.answers[0];
      case 'vf': return plain(ans) === plain(q.answers[0]);
      case 'courte': case 'trous': return checkText(ans, q.answers);
      case 'classement': return Array.isArray(ans) && ans.join('|') === q.answers.join('|');
      case 'curseur': return typeof ans === 'number' && ans >= q.range[0] - 1e-9 && ans <= q.range[1] + 1e-9;
      case 'repere': return !!ans && q.zones.some(([l, t, r, b]) => ans.x >= l && ans.x <= r && ans.y >= t && ans.y <= b);
    }
    return false;
  }
  /* Curseur : unité « 10^ m » => valeurs affichées en puissances de 10 (10⁻¹⁰ m) */
  const SUP10 = { '0': '⁰', '1': '¹', '2': '²', '3': '³', '4': '⁴', '5': '⁵', '6': '⁶', '7': '⁷', '8': '⁸', '9': '⁹', '-': '⁻' };
  function sliderText(q, v, withUnit = true) {
    const { step, unit } = q.slider, u = String(unit || '').trim();
    const dec = (String(step).split('.')[1] || '').length;
    const n = (Math.round(v / step) * step).toFixed(dec);
    if (/^10\s*\^/.test(u)) return '10' + n.replace(/[-\d]/g, c => SUP10[c] || c) + (withUnit ? u.replace(/^10\s*\^/, '').replace(/^\s*/, ' ').replace(/^ $/, '') : '');
    return n.replace('.', ',') + (withUnit && u ? ' ' + u : '');
  }
  function answerText(q) {
    if (q.type === 'classement') return q.answers.join('  →  ');
    if (q.type === 'repere') return 'Zone encadrée en vert';
    if (q.type === 'curseur') return q.range[0] === q.range[1] ? sliderText(q, q.range[0]) : `entre ${sliderText(q, q.range[0], false)} et ${sliderText(q, q.range[1])}`;
    return q.answers[0];
  }

  /* Affichage.  opts : { images, mode:'auto'|'teacher'|'remote', onAnswer(ans), choices (ordre imposé) }
     Renvoie { reveal(), getAnswer(), lock() } */
  function render(el, q, opts = {}) {
    const images = opts.images || {};
    el.innerHTML = '';
    if (el.dataset.base === undefined) el.dataset.base = el.className;
    el.className = (el.dataset.base + ' qc qc-' + q.type).trim();
    let answered = false, current = null;
    const head = document.createElement('div');
    head.className = 'qc-head';
    head.innerHTML = `<span class="qc-tag">Chapitre ${q.chap}</span><span class="qc-tag">${TYPES[q.type]}</span>` + (q.niveau ? `<span class="qc-tag qc-niv">Niveau ${q.niveau}</span>` : '');
    el.appendChild(head);
    const text = document.createElement('div');
    text.className = 'qc-text';
    el.appendChild(text);
    const body = document.createElement('div');
    body.className = 'qc-body';
    el.appendChild(body);
    const foot = document.createElement('div');
    foot.className = 'qc-foot';
    el.appendChild(foot);
    const submit = ans => { if (answered) return; answered = true; current = ans; el.classList.add('qc-done'); opts.onAnswer && opts.onAnswer(ans); };
    const validateBtn = (fn) => {
      if (opts.mode === 'teacher') return;
      const b = document.createElement('button'); b.className = 'qc-validate'; b.textContent = 'Valider';
      b.onclick = () => { const a = fn(); if (a == null || a === '') { b.classList.add('shake'); setTimeout(() => b.classList.remove('shake'), 400); return; } b.disabled = true; submit(a); };
      foot.appendChild(b);
    };
    let ctl = {};
    if (q.type === 'trous') {
      const parts = q.q.split(/_{2,}/);
      text.innerHTML = esc(parts[0]) + '<input class="qc-input qc-inline" autocomplete="off" autocapitalize="off" spellcheck="false">' + esc(parts.slice(1).join(' '));
      const inp = text.querySelector('input');
      if (opts.mode === 'teacher') { inp.placeholder = '…'; }
      inp.addEventListener('keydown', e => { if (e.key === 'Enter') foot.querySelector('.qc-validate')?.click(); });
      if (opts.mode !== 'teacher') body.appendChild(symbolBar(inp));
      validateBtn(() => inp.value.trim());
      ctl.reveal = () => { inp.value = q.answers[0]; inp.classList.add('qc-good'); inp.disabled = true; };
    } else {
      text.textContent = q.q;
    }
    if (q.type === 'qcm' || q.type === 'vf') {
      const choices = opts.choices || (q.type === 'vf' ? ['Vrai', 'Faux'] : shuffle([q.answers[0], ...q.wrong]));
      ctl.choices = choices;
      const grid = document.createElement('div'); grid.className = 'qc-choices n' + choices.length;
      choices.forEach((c, i) => {
        const b = document.createElement('button'); b.className = 'qc-choice c' + i;
        b.innerHTML = (q.type === 'qcm' ? `<span class="qc-letter">${'ABCD'[i]}</span>` : '') + `<span>${esc(c)}</span>`;
        b.dataset.val = c;
        if (opts.mode !== 'teacher') b.onclick = () => { if (answered) return; b.classList.add('qc-picked'); submit(c); };
        grid.appendChild(b);
      });
      body.appendChild(grid);
      ctl.reveal = () => grid.querySelectorAll('.qc-choice').forEach(b => {
        const good = q.type === 'vf' ? plain(b.dataset.val) === plain(q.answers[0]) : b.dataset.val === q.answers[0];
        b.classList.add(good ? 'qc-good' : 'qc-bad');
      });
    }
    if (q.type === 'courte') {
      const inp = document.createElement('input'); inp.className = 'qc-input'; inp.placeholder = opts.mode === 'teacher' ? '' : 'Ta réponse…';
      inp.autocomplete = 'off'; inp.setAttribute('autocapitalize', 'off'); inp.spellcheck = false;
      if (opts.mode === 'teacher') inp.style.display = 'none';
      inp.addEventListener('keydown', e => { if (e.key === 'Enter') foot.querySelector('.qc-validate')?.click(); });
      body.appendChild(inp);
      if (opts.mode !== 'teacher') body.appendChild(symbolBar(inp));
      validateBtn(() => inp.value.trim());
      ctl.reveal = () => { const r = document.createElement('div'); r.className = 'qc-answer'; r.textContent = 'Réponse : ' + q.answers[0]; body.appendChild(r); };
    }
    if (q.type === 'classement') {
      const items = opts.choices || (() => { let s; do { s = shuffle(q.answers); } while (q.answers.length > 1 && s.join('|') === q.answers.join('|')); return s; })();
      ctl.choices = items;
      const list = document.createElement('div'); list.className = 'qc-order';
      items.forEach(t => { const d = document.createElement('div'); d.className = 'qc-item'; d.innerHTML = `<span class="qc-grip">☰</span><span>${esc(t)}</span>`; d.dataset.val = t; list.appendChild(d); });
      body.appendChild(list);
      makeSortable(list, () => answered);
      validateBtn(() => [...list.children].map(c => c.dataset.val));
      ctl.reveal = () => {
        const cur = [...list.children].map(c => c.dataset.val);
        list.innerHTML = '';
        q.answers.forEach((t, i) => { const d = document.createElement('div'); d.className = 'qc-item ' + (cur[i] === t ? 'qc-good' : 'qc-fix'); d.innerHTML = `<span class="qc-grip">${i + 1}</span><span>${esc(t)}</span>`; list.appendChild(d); });
      };
    }
    if (q.schema && q.type !== 'repere' && images[q.schema]) {
      const fig = document.createElement('div'); fig.className = 'qc-fig';
      const im = document.createElement('img'); im.src = images[q.schema]; im.alt = ''; fig.appendChild(im);
      body.prepend(fig);
    }
    if (q.type === 'curseur') {
      const { min, max, step, unit } = q.slider;
      const fmt = v => sliderText(q, v, false);
      const box = document.createElement('div'); box.className = 'qc-slider';
      const val = document.createElement('div'); val.className = 'qc-sval';
      const track = document.createElement('div'); track.className = 'qc-strack';
      const inp = document.createElement('input'); inp.type = 'range'; inp.min = min; inp.max = max; inp.step = step;
      inp.value = Math.round(((min + max) / 2) / step) * step;
      const scale = document.createElement('div'); scale.className = 'qc-sscale';
      scale.innerHTML = `<span>${fmt(min)}</span><span>${fmt(max)}</span>`;
      const show = () => { val.textContent = sliderText(q, +inp.value); inp.style.setProperty('--p', ((inp.value - min) / (max - min) * 100) + '%'); };
      inp.addEventListener('input', show); show();
      track.appendChild(inp); box.append(val, track, scale); body.appendChild(box);
      if (opts.mode === 'teacher') { inp.disabled = true; val.textContent = '?'; inp.classList.add('qc-hidden-thumb'); }
      validateBtn(() => +inp.value);
      const pct = v => ((v - min) / (max - min) * 100) + '%';
      ctl.reveal = () => {
        const z = document.createElement('div'); z.className = 'qc-szone';
        const [a, b] = q.range; z.style.left = pct(a); z.style.width = `max(10px, ${pct(b - a + min)})`;
        if (a === b) z.style.transform = 'translateX(-50%)';
        track.appendChild(z);
        val.textContent = answerText(q); val.classList.add('qc-good-text'); inp.classList.remove('qc-hidden-thumb');
      };
      ctl.addMarks = list => list.forEach(m => { const d = document.createElement('div'); d.className = 'qc-smark ' + (m.ok ? 'ok' : 'ko'); d.style.left = pct(m.v); track.appendChild(d); });
    }
    if (q.type === 'repere') {
      const outer = document.createElement('div'); outer.className = 'qc-map';
      const wrap = document.createElement('div'); wrap.className = 'qc-stage'; outer.appendChild(wrap);
      const img = document.createElement('img'); img.alt = q.schema; img.draggable = false;
      img.onload = () => wrap.style.setProperty('--ar', img.naturalWidth / img.naturalHeight);
      img.src = images[q.schema] || '';
      wrap.appendChild(img);
      if (!images[q.schema]) { const w = document.createElement('div'); w.className = 'qc-answer'; w.textContent = 'Image manquante : ' + q.schema; wrap.appendChild(w); }
      let pin = null, pos = null;
      if (opts.mode !== 'teacher') {
        wrap.addEventListener('pointerdown', e => {
          if (answered) return;
          const r = img.getBoundingClientRect();
          pos = { x: (e.clientX - r.left) / r.width * 100, y: (e.clientY - r.top) / r.height * 100 };
          if (pos.x < 0 || pos.x > 100 || pos.y < 0 || pos.y > 100) return;
          if (!pin) { pin = document.createElement('div'); pin.className = 'qc-pin'; wrap.appendChild(pin); }
          pin.style.left = pos.x + '%'; pin.style.top = pos.y + '%';
          submit(pos);
        });
      }
      body.appendChild(outer);
      ctl.wrap = wrap;
      ctl.reveal = () => q.zones.forEach(([l, t, r, b]) => { const z = document.createElement('div'); z.className = 'qc-zone'; Object.assign(z.style, { left: l + '%', top: t + '%', width: (r - l) + '%', height: (b - t) + '%' }); wrap.appendChild(z); });
      ctl.addPins = (list) => list.forEach(p => { const d = document.createElement('div'); d.className = 'qc-pin small ' + (p.ok ? 'ok' : 'ko'); d.style.left = p.x + '%'; d.style.top = p.y + '%'; wrap.appendChild(d); });
    }
    const baseReveal = ctl.reveal;
    ctl.reveal = () => {
      if (el.classList.contains('qc-revealed')) return;
      el.classList.add('qc-revealed'); answered = true;
      el.querySelectorAll('input').forEach(i => i.disabled = true);
      foot.querySelectorAll('.qc-validate').forEach(b => b.remove());
      el.querySelectorAll('.qc-symbols').forEach(b => b.remove());
      baseReveal && baseReveal();
      if (q.rem) { const r = document.createElement('div'); r.className = 'qc-rem'; r.textContent = q.rem; el.appendChild(r); }
    };
    ctl.lock = () => { answered = true; el.querySelectorAll('input,button').forEach(i => i.disabled = true); };
    ctl.getAnswer = () => current;
    return ctl;
  }

  /* Rangée de symboles sous un champ de saisie */
  const SYMBOLS = ['ρ', 'Δ', 'Ω', '×', '²', '³', '⁺', '⁻'];
  function symbolBar(inp) {
    const bar = document.createElement('div'); bar.className = 'qc-symbols';
    SYMBOLS.forEach(c => {
      const b = document.createElement('button'); b.type = 'button'; b.textContent = c;
      b.addEventListener('pointerdown', e => e.preventDefault());
      b.addEventListener('click', () => {
        if (inp.disabled) return;
        const a = inp.selectionStart ?? inp.value.length, z = inp.selectionEnd ?? inp.value.length;
        inp.value = inp.value.slice(0, a) + c + inp.value.slice(z);
        inp.focus(); inp.setSelectionRange(a + c.length, a + c.length);
      });
      bar.appendChild(b);
    });
    return bar;
  }

  /* Glisser-déposer tactile pour le classement */
  function makeSortable(list, locked) {
    let drag = null, startY = 0, offset = 0;
    list.addEventListener('pointerdown', e => {
      const it = e.target.closest('.qc-item'); if (!it || locked()) return;
      e.preventDefault(); drag = it; startY = e.clientY; offset = 0;
      it.setPointerCapture(e.pointerId); it.classList.add('qc-drag');
    });
    list.addEventListener('pointermove', e => {
      if (!drag) return;
      const dy = e.clientY - startY;
      const sibs = [...list.children], i = sibs.indexOf(drag);
      const next = sibs[i + 1], prev = sibs[i - 1];
      const gap = 8;
      if (next && dy - offset > next.offsetHeight / 2 + gap / 2) { list.insertBefore(next, drag); offset += next.offsetHeight + gap; }
      else if (prev && dy - offset < -(prev.offsetHeight / 2 + gap / 2)) { list.insertBefore(drag, prev); offset -= prev.offsetHeight + gap; }
      drag.style.transform = `translateY(${dy - offset}px)`;
    });
    const end = () => { if (!drag) return; drag.style.transform = ''; drag.classList.remove('qc-drag'); drag = null; };
    list.addEventListener('pointerup', end); list.addEventListener('pointercancel', end);
  }

  /* Lecture d'un fichier xlsx (nécessite XLSX) */
  async function readXlsx(file) {
    const buf = await file.arrayBuffer();
    const wb = XLSX.read(buf, { type: 'array' });
    const name = wb.SheetNames.find(n => plain(n).startsWith('question')) || wb.SheetNames[0];
    const rows = XLSX.utils.sheet_to_json(wb.Sheets[name], { defval: '', raw: false });
    return rows.map(fromRow).filter(Boolean);
  }
  const readImage = f => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsDataURL(f); });

  /* Confettis */
  function confetti(n = 140, ms = 2600) {
    const cv = document.createElement('canvas');
    cv.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:9999';
    document.body.appendChild(cv);
    const dpr = window.devicePixelRatio || 1, W = innerWidth, H = innerHeight;
    cv.width = W * dpr; cv.height = H * dpr;
    const ctx = cv.getContext('2d'); ctx.scale(dpr, dpr);
    const cols = ['#e21b3c', '#1368ce', '#d89e00', '#26890c', '#ff7ab6', '#7c3aed', '#ffd54a'];
    const ps = Array.from({ length: n }, () => ({
      x: W / 2 + (Math.random() - .5) * W * .3, y: H * .35, vx: (Math.random() - .5) * 16, vy: -Math.random() * 16 - 6,
      w: 7 + Math.random() * 7, h: 10 + Math.random() * 10, r: Math.random() * 6, vr: (Math.random() - .5) * .4, c: cols[Math.floor(Math.random() * cols.length)] }));
    const t0 = performance.now();
    (function frame(t) {
      const k = (t - t0) / ms; ctx.clearRect(0, 0, W, H);
      ps.forEach(p => { p.vy += .45; p.vx *= .99; p.x += p.vx; p.y += p.vy; p.r += p.vr;
        ctx.save(); ctx.globalAlpha = Math.max(0, 1 - Math.max(0, k - .7) / .3); ctx.translate(p.x, p.y); ctx.rotate(p.r); ctx.fillStyle = p.c; ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h * Math.abs(Math.cos(p.r * 2))); ctx.restore(); });
      if (k < 1) requestAnimationFrame(frame); else cv.remove();
    })(t0);
  }
  const DURATION = { qcm: 20, vf: 20, courte: 30, trous: 30, classement: 30, repere: 20, curseur: 25 };

  return { DURATION, confetti, TYPES, render, check, answerText, shuffle, esc, readXlsx, readImage, fromRow, plain, checkText };
})();
if (typeof module !== 'undefined') module.exports = QCore;
