/* ═══════════════════════════════════════════════════════════════════
   SHADER ENGINE — shared rendering engine for the homepage background
   (js/shaders/background.js), plus the organism layer it draws on top
   of (microbial-core.js / bokeh-core.js). Was the "background lab" that
   ran several switchable experiments side by side (`?bg=...`); that
   switcher is gone now that one has been chosen permanently — this file
   is just the engine underneath it.

   What this file does:
   • creates the WebGL2 context on the page's #aurora canvas
   • reads the SAME palette as the rest of the page (css/shared.css →
     :root.aurora-depth) and blends hero → pale blue → black using the
     page's scroll journey
   • smooths the mouse (position, velocity, a trail of ripples) and scroll
     (position, velocity, "shimmer" = how hard you're scrolling)
   • idles gracefully: with no mouse it wanders on its own, so touch screens
     and still cursors still look alive
   • exposes standard uniforms to shaders (see COMMON below)
   ═══════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';

  const Lab = (window.BgLab = {});

  /* ── GLSL shared by every fragment shader ───────────────────── */
  const COMMON = `#version 300 es
precision highp float;
uniform vec2  u_res;                       // drawing-buffer size in pixels
uniform float u_time;                      // seconds
uniform vec2  u_mouse;                     // smoothed pointer, 0..1, y up
uniform vec2  u_mouseVel;                  // pointer velocity, screens/sec
uniform float u_scroll;                    // 0..1 whole-page scroll
uniform float u_scrollY;                   // scroll in CSS px
uniform float u_scrollVel;                 // px/sec (smoothed)
uniform float u_shimmer;                   // 0..1 how hard you are scrolling right now
uniform float u_p1;                        // 0..1  hero -> pale-blue section
uniform float u_p2;                        // 0..1  -> black contact section
uniform vec3  u_ground;                    // palette, already blended for the current scroll position
uniform vec3  u_sky;                       //   (cursor colour: pale sky in the hero, white in the blue section)
uniform vec3  u_lilac;                     //   (band colour: lilac-pink in the hero, periwinkle in the blue section)
uniform vec3  u_overlap;                   //   (overlap colour: white in the hero, pale lavender in the blue section)
uniform vec3  u_accent;                    // this page's --rd-blue (per-page identity, e.g. emerald on systems.html), read once
uniform vec3  u_trail[8];                  // recent pointer points: xy = uv, z = age in seconds (99 = unused)
const vec3 GLOW  = vec3(0.62, 0.72, 1.00); // periwinkle — how things glow on the black section
const vec3 GLOW2 = vec3(0.80, 0.68, 0.96); // lilac glow
float hash21(vec2 p){ p = fract(p*vec2(123.34, 456.21)); p += dot(p, p+45.32); return fract(p.x*p.y); }
vec2  hash22(vec2 p){ float n = hash21(p); return vec2(n, hash21(p+n+17.7)); }
float vnoise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(hash21(i),hash21(i+vec2(1,0)),f.x), mix(hash21(i+vec2(0,1)),hash21(i+vec2(1,1)),f.x), f.y); }
`;
  const VS_FULL = `#version 300 es
void main(){ vec2 p = vec2(float((gl_VertexID<<1)&2), float(gl_VertexID&2)); gl_Position = vec4(p*2.-1., 0., 1.); }`;

  Lab.run = function (opts) {
    const canvas = document.getElementById('aurora');
    const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, depth: false, stencil: false, powerPreference: 'high-performance' });
    if (!gl) { console.warn('WebGL2 is not available — homepage background will not render.'); return; }
    canvas.style.width = '100%'; canvas.style.height = '100%';

    const reduced = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
    const S = {
      gl, canvas, time: 0, dt: 0.016, timeScale: reduced ? 0.25 : 1,
      scale: opts.scale || 1, W: 2, H: 2, dpr: 1,
      p1: 0, p2: 0, scrollY: window.scrollY, scrollVel: 0, shimmer: 0, scroll01: 0,
      mouse: { x: .5, y: .5, vx: 0, vy: 0 },
      trail: new Float32Array(24).fill(99), slot: 0,
      pal: { ground: [1, 1, 1], sky: [1, 1, 1], lilac: [1, 1, 1], overlap: [1, 1, 1], accent: [0, 0, 1] },
      frag: body => COMMON + body, VS_FULL, COMMON
    };
    for (let i = 0; i < 8; i++) S.trail[i * 3 + 2] = 99;

    /* palette: three stops per layer, exactly like the aurora reads them */
    const cs = getComputedStyle(document.documentElement);
    const num = n => parseFloat(cs.getPropertyValue(n)) || 0;
    const tri = n => ['r', 'g', 'b'].map(c => num(`--aur-${n}-${c}`) / 255);
    const STOPS = {};
    [['ground', 'ground'], ['sky', 'cursor'], ['lilac', 'band'], ['overlap', 'overlap']].forEach(([k, css]) =>
      STOPS[k] = [tri(css + '-start'), tri(css + '-end'), tri(css + '-night')]);
    const lp = (a, b, t) => a + (b - a) * t;

    /* accent: this page's --rd-blue (a hex colour, not a palette stop) — read once, doesn't
       change with scroll. Lets the WebGL layer's hover-tint follow each page's own identity
       (blue on index.html, emerald on systems.html) instead of a hardcoded colour. */
    (function () {
      let hex = (cs.getPropertyValue('--rd-blue') || '#0000ff').trim().replace('#', '');
      if (hex.length === 3) hex = hex.split('').map(c => c + c).join('');
      const n = parseInt(hex, 16) || 0x0000ff;
      S.pal.accent = [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255];
    })();
    function palette() {
      for (const k in STOPS) {
        const [a, b, n] = STOPS[k];
        S.pal[k] = [0, 1, 2].map(i => lp(lp(a[i], b[i], S.p1), n[i], S.p2));
      }
    }

    /* GL helpers */
    S.program = function (vsSrc, fsSrc) {
      const mk = (type, src) => {
        const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
        if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) console.error(opts.id + ' shader error:\n' + gl.getShaderInfoLog(s));
        return s;
      };
      const p = gl.createProgram();
      gl.attachShader(p, mk(gl.VERTEX_SHADER, vsSrc)); gl.attachShader(p, mk(gl.FRAGMENT_SHADER, fsSrc));
      gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) console.error(opts.id + ' link error:\n' + gl.getProgramInfoLog(p));
      p._loc = {};
      return p;
    };
    const loc = (p, n) => (n in p._loc) ? p._loc[n] : (p._loc[n] = gl.getUniformLocation(p, n));
    S.set = function (p, n, v) {                       // number → float, array → vec2/3/4
      const l = loc(p, n); if (l === null) return;
      if (typeof v === 'number') gl.uniform1f(l, v);
      else if (v.length === 2) gl.uniform2f(l, v[0], v[1]);
      else if (v.length === 3) gl.uniform3f(l, v[0], v[1], v[2]);
      else if (v.length === 4) gl.uniform4f(l, v[0], v[1], v[2], v[3]);
    };
    S.setInt = (p, n, v) => { const l = loc(p, n); if (l !== null) gl.uniform1i(l, v); };
    S.setMat4 = (p, n, m) => { const l = loc(p, n); if (l !== null) gl.uniformMatrix4fv(l, false, m); };
    S.useCommon = function (p) {                       // select program + upload the standard uniforms
      gl.useProgram(p);
      S.set(p, 'u_res', [S.W, S.H]); S.set(p, 'u_time', S.time);
      S.set(p, 'u_mouse', [S.mouse.x, S.mouse.y]); S.set(p, 'u_mouseVel', [S.mouse.vx, S.mouse.vy]);
      S.set(p, 'u_scroll', S.scroll01); S.set(p, 'u_scrollY', S.scrollY); S.set(p, 'u_scrollVel', S.scrollVel);
      S.set(p, 'u_shimmer', S.shimmer); S.set(p, 'u_p1', S.p1); S.set(p, 'u_p2', S.p2);
      S.set(p, 'u_ground', S.pal.ground); S.set(p, 'u_sky', S.pal.sky);
      S.set(p, 'u_lilac', S.pal.lilac); S.set(p, 'u_overlap', S.pal.overlap);
      S.set(p, 'u_accent', S.pal.accent);
      const l = loc(p, 'u_trail'); if (l !== null) gl.uniform3fv(l, S.trail);
    };
    S.drawFull = () => gl.drawArrays(gl.TRIANGLES, 0, 3);

    S.resize = function () {
      S.dpr = Math.min(window.devicePixelRatio || 1, opts.dprCap || 1);
      S.W = Math.max(2, Math.round(innerWidth * S.dpr * S.scale));
      S.H = Math.max(2, Math.round(innerHeight * S.dpr * S.scale));
      canvas.width = S.W; canvas.height = S.H;
      gl.viewport(0, 0, S.W, S.H);
      if (opts.resize) opts.resize(S);
    };

    /* pointer */
    const M = S.mouse; let tx = .5, ty = .5, lastMove = 0, lastTx = .5, lastTy = .5, idleEmit = 0;
    window.addEventListener('pointermove', e => {
      tx = e.clientX / innerWidth; ty = 1 - e.clientY / innerHeight; lastMove = performance.now();
    }, { passive: true });
    S.emit = function (x, y) {                         // drop a ripple point into the trail ring
      const s = S.slot++ % 8;
      S.trail[s * 3] = x; S.trail[s * 3 + 1] = y; S.trail[s * 3 + 2] = 0;
      if (opts.onTrail) opts.onTrail(S, s, x, y);
    };

    if (opts.setup) opts.setup(S);
    S.resize();
    let rT; window.addEventListener('resize', () => { clearTimeout(rT); rT = setTimeout(S.resize, 120); });

    let last = performance.now();
    function frame(now) {
      requestAnimationFrame(frame);
      if (document.hidden) { last = now; return; }
      const dt = Math.min(Math.max((now - last) / 1000, 0.001), 0.05); last = now;
      S.dt = dt; S.time += dt * S.timeScale;

      const [tp1, tp2] = window.__journey.targets();
      const ez = 1 - Math.exp(-dt * 5);
      S.p1 += (tp1 - S.p1) * ez; S.p2 += (tp2 - S.p2) * ez;
      palette();

      const idle = now - lastMove > 3500;
      if (idle) { tx = .5 + .3 * Math.sin(S.time * .23); ty = .5 + .2 * Math.sin(S.time * .31 + 1.3); }
      const ek = 1 - Math.exp(-dt * (idle ? 2 : 14));
      const px = M.x, py = M.y;
      M.x += (tx - M.x) * ek; M.y += (ty - M.y) * ek;
      const ev = 1 - Math.exp(-dt * 8);
      M.vx += ((M.x - px) / dt - M.vx) * ev; M.vy += ((M.y - py) / dt - M.vy) * ev;
      const asp = innerWidth / innerHeight;
      if (Math.hypot((M.x - lastTx) * asp, M.y - lastTy) > 0.035) { S.emit(M.x, M.y); lastTx = M.x; lastTy = M.y; }
      if (idle && now - idleEmit > 1600) { S.emit(M.x, M.y); idleEmit = now; }
      for (let i = 0; i < 8; i++) if (S.trail[i * 3 + 2] < 90) S.trail[i * 3 + 2] += dt;

      const y = window.scrollY;
      S.scrollVel += ((y - S.scrollY) / dt - S.scrollVel) * (1 - Math.exp(-dt * 10));
      S.scrollY = y; S.scroll01 = y / Math.max(1, window.__layout.maxY);
      const target = Math.min(Math.abs(S.scrollVel) / 2200, 1);
      S.shimmer += (target - S.shimmer) * (1 - Math.exp(-dt * (target > S.shimmer ? 12 : 2.2)));

      const g = S.pal.ground;
      document.documentElement.style.backgroundColor = `rgb(${g[0] * 255 | 0},${g[1] * 255 | 0},${g[2] * 255 | 0})`;

      opts.frame(S, dt);
    }
    requestAnimationFrame(frame);
    return S;
  };
})();
