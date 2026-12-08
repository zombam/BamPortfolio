/* ═══════════════════════════════════════════════════════════════════
   About page portrait: the photo redrawn as a field of dots.
   - Dots swarm into place on load and drift a little, like the
     background's organisms. The cursor pushes them away; they spring back.
   - While the portrait is in view every dot is the same size and carries
     the photo's own colour, so it reads as the photo. Scrolling away tints
     the dots toward the page accent (--rd-blue-rgb) and turns them into a
     halftone (darker = bigger) so the one-colour version still reads.
   - Hover modes, chosen per figure with data-particles="…":
       push  (default) the cursor pushes dots away; they spring back.
       lens  a round magnifying lens under the cursor shows the real, sharp photo.
       glow  dots near the cursor light up in the accent colour and leave
             a fading trail, like plankton glowing when touched.
   - data-tint="0".."1" on the figure forces the scroll tint (preview page).
   Usage: <figure class="about-photo" data-particles="lens"><img …></figure>.
   The <img> stays in the DOM (alt text, no-JS fallback); it's only
   hidden once the canvas has drawn. Respects prefers-reduced-motion.
   ═══════════════════════════════════════════════════════════════════ */
(() => {
  'use strict';
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const PITCH = 3;          // CSS px between dot centres (smaller = finer detail, more dots)
  const REPEL = 70;         // CSS px cursor radius (push)
  const LENS = 78;          // CSS px lens radius (lens)
  const ZOOM = 1.6;         // lens magnification
  const GLOW = 52;          // CSS px glow radius (glow)
  const TINT_STEPS = 24;    // colour strings are cached per tint step

  document.querySelectorAll('[data-particles]').forEach(setup);

  function setup(fig) {
  const img = fig.querySelector('img');
  if (!img) return;
  const mode = fig.dataset.particles || 'push';

  const c = document.createElement('canvas');
  c.className = 'about-photo-dots';
  c.setAttribute('aria-hidden', 'true');
  const ctx = c.getContext('2d');

  let P = [], W = 0, H = 0, d = 1, acc = [0, 0, 255];
  let running = false, onScreen = true, tint = 0, tintStep = -1, ease = 0;
  const m = { x: -1e4, y: -1e4, on: 0, in: false, lx: 0, ly: 0 };

  function readAccent() {
    const v = getComputedStyle(document.documentElement).getPropertyValue('--rd-blue-rgb').split(',').map(n => +n.trim());
    if (v.length === 3 && v.every(n => !isNaN(n))) acc = v;
  }

  function cover(iw, ih, w, h) {
    const s = Math.max(w / iw, h / ih), sw = w / s, sh = h / s;
    return [(iw - sw) / 2, (ih - sh) / 2, sw, sh];
  }

  let src = null;   // a fully decoded copy of the photo (see init)

  // Returns false if the photo's pixels couldn't be read yet (all transparent).
  function build(first) {
    const r = fig.getBoundingClientRect();
    if (!r.width) return false;
    d = Math.min(devicePixelRatio || 1, 2);
    W = c.width = Math.round(r.width * d);
    H = c.height = Math.round(r.height * d);
    const step = PITCH * d;
    const cols = Math.floor(W / step), rows = Math.floor(H / step);
    const off = document.createElement('canvas');
    off.width = cols; off.height = rows;
    const o = off.getContext('2d');
    o.drawImage(src, ...cover(src.naturalWidth, src.naturalHeight, cols, rows), 0, 0, cols, rows);
    const px = o.getImageData(0, 0, cols, rows).data;
    let seen = 0;
    for (let i = 3; i < px.length; i += 4) if (px[i]) seen++;
    if (seen < cols * rows * .5) return false;
    const old = P; P = [];
    for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
      const i = (y * cols + x) * 4;
      const R = px[i], G = px[i + 1], B = px[i + 2];
      const dark = Math.pow(1 - (R * .299 + G * .587 + B * .114) / 255, 1.2);
      const hx = (x + .5) * step, hy = (y + .5) * step;
      const prev = old[P.length];
      let sx = hx, sy = hy;
      if (first && !reduced) {
        const a = Math.random() * Math.PI * 2, rr = (.6 + Math.random()) * Math.max(W, H);
        sx = W / 2 + Math.cos(a) * rr; sy = H / 2 + Math.sin(a) * rr;
      } else if (prev) { sx = prev.x; sy = prev.y; }
      P.push({ hx, hy, x: sx, y: sy, vx: 0, vy: 0, rgb: [R, G, B],
               // full: every dot the same size, so the photo's colours carry the image;
               // half: halftone, darker = bigger, so the single-colour tinted version still reads
               full: step * .56, half: Math.max(.35 * d, dark * step * .62), ph: Math.random() * 6.28, fill: '', e: 0,
               // glow: per-dot reach and fade rate, so the lit area has a ragged edge and a patchy trail
               reach: .7 + Math.random() * .6, fade: .94 + Math.random() * .03 });
    }
    tintStep = -1;
    return true;
  }

  // Tint: 0 while the portrait sits around the middle of the screen,
  // rising to 1 as it scrolls ~a quarter of a screen away (up or down).
  function measureTint() {
    if (fig.dataset.tint) return +fig.dataset.tint;
    const r = fig.getBoundingClientRect(), vh = innerHeight;
    const away = Math.abs((r.top + r.height / 2) - vh / 2) - vh * 0.03;
    return Math.min(1, Math.max(0, away / (vh * 0.2)));
  }

  function recolour(k) {
    const t = k / TINT_STEPS, e = ease = t * t * (3 - 2 * t);
    for (const p of P) {
      const [R, G, B] = p.rgb;
      p.fill = `rgb(${Math.round(R + (acc[0] - R) * e)},${Math.round(G + (acc[1] - G) * e)},${Math.round(B + (acc[2] - B) * e)})`;
    }
  }

  function frame(now) {
    if (!onScreen) { running = false; return; }
    const t = now / 1000;
    tint += (measureTint() - tint) * .08;
    const k = Math.round(tint * TINT_STEPS);
    if (k !== tintStep) { tintStep = k; recolour(k); }
    m.on += ((m.in ? 1 : 0) - m.on) * .1;
    m.lx += (m.x - m.lx) * .22; m.ly += (m.y - m.ly) * .22;
    ctx.clearRect(0, 0, W, H);

    // push: a strong repel. lens: a gentle push that piles dots into a rim
    // just outside the lens. glow: no push, dots light up instead.
    const lensR = LENS * d * m.on;
    const R = mode === 'push' ? REPEL * d : mode === 'lens' ? lensR + 14 * d : 0, R2 = R * R;
    const force = mode === 'push' ? 4.5 : 1.6;
    const G = GLOW * d, Gmax = G * 1.6, Gmax2 = Gmax * Gmax;
    // glow colour: the accent, lifted toward white more as the dots themselves turn accent
    const lift = .35 + .4 * ease;
    const gc = acc.map(v => Math.round(v + (255 - v) * lift));
    const mx = mode === 'lens' ? m.lx : m.x, my = mode === 'lens' ? m.ly : m.y;

    for (const p of P) {
      let ax = (p.hx - p.x) * .045, ay = (p.hy - p.y) * .045;
      if (!reduced) { ax += Math.sin(t * .8 + p.ph) * .03 * d; ay += Math.cos(t * .7 + p.ph) * .03 * d; }
      // glow: lit dots get random kicks (they scatter like stirred plankton) and drift outward a little
      if (mode === 'glow' && p.e > .03 && !reduced) {
        const k = p.e * 1.6 * d;
        ax += (Math.random() - .5) * k; ay += (Math.random() - .5) * k;
        const ox = p.x - mx, oy = p.y - my, ol = Math.hypot(ox, oy) + 1;
        ax += ox / ol * p.e * .35 * d; ay += oy / ol * p.e * .35 * d;
      }
      const dx = p.x - mx, dy = p.y - my, q = dx * dx + dy * dy;
      if (R && m.on > .01 && q < R2) { const f = (1 - q / R2) * force * d * m.on / Math.sqrt(q + 1); ax += dx * f; ay += dy * f; }
      p.vx = (p.vx + ax) * .82; p.vy = (p.vy + ay) * .82;
      p.x += p.vx; p.y += p.vy;
      const sp = Math.min(1, Math.hypot(p.vx, p.vy) / (6 * d));
      let r = (p.full + (p.half - p.full) * ease) * (1 - sp * .4);

      if (mode === 'lens' && lensR > 1 && q < lensR * lensR) continue;   // the photo shows here instead

      if (mode === 'glow') {
        if (m.on > .01 && q < Gmax2) {
          // organic outline: the reach wobbles with angle and time (a blob, not a circle)
          // and each dot has its own reach, so the edge is ragged
          const a = Math.atan2(dy, dx);
          const reach = G * p.reach * (.8 + .22 * Math.sin(3 * a + t * 1.3) + .14 * Math.sin(5 * a - t * 2.1 + 1.7) + .08 * Math.sin(2 * a + t * .7 + 4));
          const dist = Math.sqrt(q);
          if (dist < reach) { const f = 1 - dist / reach; p.e = Math.max(p.e, f * f * (3 - 2 * f) * m.on); }
        }
        p.e *= p.fade;                                 // fades out = the trail (patchy, each dot its own rate)
        if (p.e > .03) {
          const e = p.e;
          ctx.globalAlpha = e * .07;                     // soft halo; dense dots add up, so keep it faint
          ctx.fillStyle = `rgb(${gc})`;
          ctx.beginPath(); ctx.arc(p.x, p.y, r * (1.4 + 1.8 * e), 0, 6.2832); ctx.fill();
          const [R0, G0, B0] = p.rgb, k = ease;
          const br = R0 + (acc[0] - R0) * k, bg = G0 + (acc[1] - G0) * k, bb = B0 + (acc[2] - B0) * k;
          ctx.globalAlpha = .95;
          ctx.fillStyle = `rgb(${Math.round(br + (gc[0] - br) * e)},${Math.round(bg + (gc[1] - bg) * e)},${Math.round(bb + (gc[2] - bb) * e)})`;
          ctx.beginPath(); ctx.arc(p.x, p.y, r * (1 + .7 * e), 0, 6.2832); ctx.fill();
          continue;
        }
      }
      ctx.globalAlpha = .92 - sp * .4;
      ctx.fillStyle = p.fill;
      ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, 6.2832); ctx.fill();
    }
    ctx.globalAlpha = 1;

    if (mode === 'lens' && lensR > 1) {
      ctx.save();
      ctx.beginPath(); ctx.arc(m.lx, m.ly, lensR, 0, 6.2832); ctx.clip();
      const z = 1 + (ZOOM - 1) * m.on;               // magnify around the lens centre
      ctx.translate(m.lx, m.ly); ctx.scale(z, z); ctx.translate(-m.lx, -m.ly);
      ctx.drawImage(src, ...cover(src.naturalWidth, src.naturalHeight, W, H), 0, 0, W, H);
      ctx.restore();
      ctx.strokeStyle = `rgba(${acc},${.85 * m.on})`; ctx.lineWidth = d;
      ctx.beginPath(); ctx.arc(m.lx, m.ly, lensR, 0, 6.2832); ctx.stroke();
    }
    requestAnimationFrame(frame);
  }
  function start() { if (!running && onScreen) { running = true; requestAnimationFrame(frame); } }

  function init(tries = 0) {
    readAccent();
    if (!build(true)) {        // keep the plain photo showing and try again shortly
      if (tries < 10) setTimeout(() => init(tries + 1), 300);
      return;
    }
    fig.appendChild(c);
    fig.classList.add('has-dots');
    start();
    fig.addEventListener('pointermove', e => {
      const r = fig.getBoundingClientRect();
      m.x = (e.clientX - r.left) * d; m.y = (e.clientY - r.top) * d;
      if (!m.in) { m.lx = m.x; m.ly = m.y; }
      m.in = true;
    });
    fig.addEventListener('pointerleave', () => { m.in = false; });
    let rt;
    addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => build(false), 150); });
    // Stop drawing while the portrait is far off screen.
    new IntersectionObserver(([en]) => { onScreen = en.isIntersecting; start(); }, { rootMargin: '25% 0px' }).observe(fig);
  }

  // Sample from our own decoded copy rather than the page <img>: Safari
  // (decoding="async") can hand drawImage an undecoded image, which reads
  // back as all-transparent pixels and draws as a block of black dots.
  const load = () => {
    const im = new Image();
    im.src = img.currentSrc || img.src;
    (im.decode ? im.decode() : new Promise((ok, no) => { im.onload = ok; im.onerror = no; }))
      .then(() => { src = im; init(); })
      .catch(() => {});
  };
  if (img.complete && img.naturalWidth) load();
  else img.addEventListener('load', load, { once: true });
  }
})();
