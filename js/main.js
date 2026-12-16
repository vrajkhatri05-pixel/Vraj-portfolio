/* Vraj Khatri portfolio. No dependencies. */
(() => {
  const root = document.documentElement;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => [...c.querySelectorAll(s)];

  /* ---------- theme ---------- */
  const themeBtn = $('.theme');
  const themeMeta = $('meta[name=theme-color]');
  const store = (v) => { try { v == null ? localStorage.removeItem('theme') : localStorage.setItem('theme', v); } catch (_) {} };
  const stored = () => { try { const v = localStorage.getItem('theme'); return v === 'dark' || v === 'light' ? v : null; } catch (_) { return null; } };
  const applyTheme = (t, animate) => {
    if (animate) { root.classList.add('theme-anim'); setTimeout(() => root.classList.remove('theme-anim'), 500); }
    root.dataset.theme = t;
    if (themeMeta) themeMeta.content = t === 'dark' ? '#14120e' : '#ece8dd';
    const next = t === 'dark' ? 'Light' : 'Dark';
    themeBtn.setAttribute('aria-label', `Switch to ${next.toLowerCase()} theme`);
    $('.theme__label', themeBtn).textContent = next;
    root.dispatchEvent(new CustomEvent('themechange', { detail: t }));
  };
  applyTheme(root.dataset.theme === 'dark' ? 'dark' : 'light', false);
  themeBtn.addEventListener('click', () => {
    const t = root.dataset.theme === 'dark' ? 'light' : 'dark';
    store(t); applyTheme(t, true);
  });
  // follow the system setting until the visitor makes their own choice
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', e => { if (!stored()) applyTheme(e.matches ? 'dark' : 'light', true); });

  /* ---------- hero load-in + letter proximity ---------- */
  const hero = $('.hero');
  const letters = $$('.hero .l');
  letters.forEach((l, i) => l.style.setProperty('--i', i));
  const start = () => {
    hero.classList.add('is-ready');
    // after the entrance finishes, switch to the snappier hover transition
    setTimeout(() => letters.forEach(l => l.classList.add('is-live')), 1400);
  };
  (document.fonts ? document.fonts.ready : Promise.resolve()).then(() => requestAnimationFrame(start));
  setTimeout(start, 1500); // never leave the name hidden if fonts stall

  if (matchMedia('(pointer: fine)').matches) {
    let raf = 0, px = 0, py = 0, over = false;
    const lift = () => {
      raf = 0;
      for (const l of letters) {
        const r = l.getBoundingClientRect();
        const d = Math.hypot(px - (r.left + r.width / 2), py - (r.top + r.height / 2));
        const k = over && !reduced.matches ? Math.max(0, 1 - d / 280) : 0;
        l.style.setProperty('--lift', (-0.07 * k).toFixed(3) + 'em');
        l.style.color = k > .55 && !l.classList.contains('dot') ? 'var(--signal-ink)' : '';
      }
    };
    const queue = () => { if (!raf) raf = requestAnimationFrame(lift); };
    hero.addEventListener('pointermove', e => { px = e.clientX; py = e.clientY; over = true; queue(); });
    hero.addEventListener('pointerleave', () => { over = false; queue(); });
  }

  /* ---------- scroll reveals ---------- */
  const io = 'IntersectionObserver' in window
    ? new IntersectionObserver(entries => {
        for (const e of entries) if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target); }
      }, { rootMargin: '0px 0px -8% 0px', threshold: .08 })
    : null;
  // stagger siblings inside the same parent
  $$('.reveal').forEach(el => {
    const sibs = $$(':scope > .reveal', el.parentElement);
    el.style.setProperty('--d', Math.min(sibs.indexOf(el), 4));
    io ? io.observe(el) : el.classList.add('is-in');
  });
  $$('.grades').forEach(el => io ? io.observe(el) : el.classList.add('is-in'));

  /* ---------- nav: stuck border, active link, mobile menu ---------- */
  const bar = $('.bar');
  const links = $$('.bar__links a');
  const sections = $$('main section[id]').filter(s => links.some(a => a.hash === '#' + s.id));
  let ticking = false;
  const onScroll = () => {
    ticking = false;
    bar.classList.toggle('is-stuck', scrollY > 8);
    const mark = 140;
    let current = '';
    for (const s of sections) if (s.getBoundingClientRect().top <= mark) current = s.id;
    if (innerHeight + scrollY >= document.documentElement.scrollHeight - 4) current = sections.at(-1).id;
    for (const a of links) a.hash === '#' + current ? a.setAttribute('aria-current', 'location') : a.removeAttribute('aria-current');
  };
  addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(onScroll); } }, { passive: true });
  addEventListener('resize', onScroll);
  onScroll();

  const toggle = $('.bar__toggle');
  const menu = $('#menu');
  const setMenu = open => {
    toggle.setAttribute('aria-expanded', String(open));
    toggle.firstElementChild.textContent = open ? 'Close' : 'Menu';
    menu.hidden = !open;
    document.body.style.overflow = open ? 'hidden' : '';
  };
  toggle.addEventListener('click', () => setMenu(menu.hidden));
  menu.addEventListener('click', e => { if (e.target.closest('a')) setMenu(false); });
  addEventListener('keydown', e => { if (e.key === 'Escape' && !menu.hidden) { setMenu(false); toggle.focus(); } });
  matchMedia('(min-width: 721px)').addEventListener('change', e => e.matches && setMenu(false));

  /* ---------- rep-counting illustration (simulated signal) ---------- */
  const canvas = $('#scope-canvas');
  if (canvas) {
    const ctx = canvas.getContext('2d');
    const counter = $('#scope-n');
    const btn = $('#scope-toggle');
    const speedEl = $('#scope-speed');
    let INK, PAPER, SIGNAL, GRID, DIM;       // read from the theme's panel colours
    const palette = () => {
      const c = getComputedStyle(root), v = n => c.getPropertyValue(n).trim();
      INK = v('--pbg'); PAPER = v('--pfg'); SIGNAL = v('--psignal'); GRID = v('--pgrid'); DIM = v('--pmuted');
    };
    palette();
    const HI = .35, LO = -.15;               // threshold and reset level (hysteresis)
    const WINDOW = 6;                         // seconds visible
    const SAMPLES = 240;
    const buf = new Array(SAMPLES).fill(0);
    let t = 0, last = 0, reps = 0, armed = true, running = !reduced.matches, onScreen = true, raf = 0, w = 0, h = 0, dpr = 1;
    let marks = [];                           // [{t}] where reps were counted

    // one curl: smooth rise and fall, with a little shake on top
    const sig = x => {
      const curl = Math.sin(x * 2 * Math.PI / 2.2);
      const shaped = Math.sign(curl) * Math.pow(Math.abs(curl), .8);
      return shaped * .85 + .05 * Math.sin(x * 23) + .03 * Math.sin(x * 51 + 1);
    };

    const size = () => {
      const r = canvas.getBoundingClientRect();
      dpr = Math.min(devicePixelRatio || 1, 2);
      w = r.width; h = r.height;
      canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const Y = v => h * .5 - v * h * .36;

    const draw = () => {
      ctx.fillStyle = INK; ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = GRID; ctx.lineWidth = 1;
      ctx.beginPath();
      for (let i = 1; i < 6; i++) { const x = Math.round(w * i / 6) + .5; ctx.moveTo(x, 0); ctx.lineTo(x, h); }
      ctx.stroke();

      // threshold
      ctx.setLineDash([6, 6]); ctx.strokeStyle = DIM; ctx.beginPath();
      ctx.moveTo(0, Y(HI)); ctx.lineTo(w, Y(HI)); ctx.stroke(); ctx.setLineDash([]);
      ctx.font = '500 11px "Geist Mono", ui-monospace, monospace';
      ctx.fillStyle = INK; ctx.fillRect(8, Y(HI) - 22, 86, 18);
      ctx.fillStyle = DIM; ctx.fillText('THRESHOLD', 12, Y(HI) - 9);

      // rep marks
      for (const m of marks) {
        const x = w - (t - m) / WINDOW * w;
        if (x < 0) continue;
        ctx.strokeStyle = SIGNAL; ctx.beginPath(); ctx.moveTo(x + .5, Y(HI)); ctx.lineTo(x + .5, h - 14); ctx.stroke();
        ctx.fillStyle = SIGNAL; ctx.beginPath(); ctx.arc(x, Y(HI), 4.5, 0, 7); ctx.fill();
      }

      // trace
      ctx.strokeStyle = PAPER; ctx.lineWidth = 2; ctx.lineJoin = 'round'; ctx.beginPath();
      for (let i = 0; i < SAMPLES; i++) {
        const x = i / (SAMPLES - 1) * w, y = Y(buf[i]);
        i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
      }
      ctx.stroke();
    };

    const push = v => {
      buf.shift(); buf.push(v);
      if (armed && v > HI) { armed = false; reps++; counter.textContent = reps; marks.push(t); }
      else if (!armed && v < LO) armed = true;
    };

    const frame = now => {
      raf = 0;
      const dt = Math.min((now - last) / 1000, .1); last = now;
      const speed = parseFloat(speedEl.value);
      const step = WINDOW / SAMPLES;
      let acc = (frame.acc || 0) + dt * speed;
      while (acc >= step) { t += step; push(sig(t)); acc -= step; }
      frame.acc = acc;
      marks = marks.filter(m => t - m < WINDOW + .5);
      draw();
      loop();
    };
    const loop = () => { if (!raf && running && onScreen && !document.hidden) { last = performance.now(); raf = requestAnimationFrame(frame); } };

    // prime the buffer so the first paint already shows a curve
    for (let i = 0; i < SAMPLES; i++) { t += WINDOW / SAMPLES; buf.shift(); buf.push(sig(t)); }
    reps = 0; armed = true; marks = []; counter.textContent = '0';

    size(); draw();
    root.addEventListener('themechange', () => { palette(); draw(); });
    new ResizeObserver(() => { size(); draw(); }).observe(canvas);
    new IntersectionObserver(([e]) => { onScreen = e.isIntersecting; loop(); }).observe(canvas);
    document.addEventListener('visibilitychange', loop);

    const label = () => { btn.textContent = running ? 'Pause' : 'Play'; btn.setAttribute('aria-pressed', String(!running)); };
    btn.addEventListener('click', () => { running = !running; label(); if (running) loop(); else if (raf) { cancelAnimationFrame(raf); raf = 0; } });
    label(); loop();
  }

  /* ---------- copy email ---------- */
  const toast = $('#toast');
  let toastTimer = 0;
  const say = (msg) => { toast.textContent = msg; clearTimeout(toastTimer); toastTimer = setTimeout(() => (toast.textContent = ''), 3500); };
  const fallbackCopy = text => {
    const ta = document.createElement('textarea');
    ta.value = text; ta.setAttribute('readonly', ''); ta.style.cssText = 'position:fixed;opacity:0;top:0';
    document.body.appendChild(ta); ta.select();
    let ok = false; try { ok = document.execCommand('copy'); } catch (_) {}
    ta.remove(); return ok;
  };
  $$('.copy').forEach(b => b.addEventListener('click', async () => {
    const text = b.dataset.copy;
    let ok = false;
    try { await navigator.clipboard.writeText(text); ok = true; } catch (_) { ok = fallbackCopy(text); }
    b.classList.toggle('is-done', ok); b.classList.toggle('is-error', !ok);
    b.textContent = ok ? 'Copied' : 'Failed';
    say(ok ? `Copied ${text}` : `Couldn’t copy. Select the address and copy it by hand: ${text}`);
    setTimeout(() => { b.textContent = 'Copy'; b.classList.remove('is-done', 'is-error'); }, 2200);
  }));
})();
