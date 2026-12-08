/* ╔═══════════════════════════════════════════════════════════════╗
   ║  PAGE CHROME — everything every REDESIGN 2026 page shares that ║
   ║  isn't content: the WebGL background, custom cursor, depth     ║
   ║  meter, logo, top nav, footer, scroll reveal, night theme, and ║
   ║  the repeated About / Capabilities / Contact sections.         ║
   ║                                                                ║
   ║  Used by systems.html, graphics.html, about.html and           ║
   ║  project-template.html (index.html predates it and still       ║
   ║  carries its own copy). Pair it with css/page.css.             ║
   ╚═══════════════════════════════════════════════════════════════╝

   HOW A PAGE USES IT
   • <body data-page="systems|graphics|about"> marks the active nav link.
   • Page content goes in <div class="page"> as a list of <section>s. A
     section's `data-zone="Name"` is the label the depth meter shows while
     it's on screen. The first section must be #hero.
   • A section with data-partial="about" | "capabilities" | "contact" is
     filled in here, so the same copy isn't pasted into every page. To make
     one page different, leave the placeholder out and write its own markup.
   • Load order at the end of <body>: sanity-data.js, project-card.js,
     page-chrome.js, then the page's own loader script.
   • Add data-defer-bg to this <script> tag if the page needs to pick its
     colour identity (<html> class) after loading data — then call
     PageChrome.startBackground() when ready (project-template.html does).

   WHAT'S CONFIGURABLE IN ONE PLACE: nav links (NAV), footer (FOOTER),
   the shared sections (PARTIALS), the contact form key (WEB3FORMS_KEY). */
(function () {
  'use strict';

  const script  = document.currentScript;
  const deferBg = !!(script && script.hasAttribute('data-defer-bg'));

  /* ── content you may want to edit ─────────────────────────────── */
  const WEB3FORMS_KEY = '';   // ← paste your Web3Forms access key here — ONE key for every page that uses this file (index.html still has its own). While empty the Send button opens the visitor's mail app instead.
  const TO_EMAIL = 'n.watcharawittayakul@icloud.com';

  const NAV = [
    ['systems',  'systems.html',  'Systems'],
    ['graphics', 'graphics.html', 'Graphics'],
    ['about',    'about.html',    'About'],
    ['contact',  '#contact',      'Contact']
  ];
  const FOOTER_LINKS = [['index.html', 'Home'], ['systems.html', 'Systems'], ['graphics.html', 'Graphics'], ['about.html', 'About']];

  const LOGO_PATH = 'M489,551 L490,573 L493,594 L504,628 L511,641 L522,656 L537,671 L547,678 L561,659 L574,638 L569,635 L557,623 L546,605 L539,581 L537,551 Z M376,551 L377,575 L383,607 L390,626 L398,641 L408,655 L423,670 L434,678 L454,650 L461,638 L457,636 L443,622 L433,605 L426,581 L424,551 Z M263,551 L263,563 L266,590 L270,607 L276,624 L283,638 L294,654 L311,671 L321,678 L348,639 L338,631 L329,621 L319,603 L312,576 L311,551 Z M263,335 L263,437 L266,453 L281,482 L309,504 L333,511 L355,511 L384,501 L400,488 L427,506 L446,511 L468,511 L489,505 L506,495 L521,480 L531,463 L537,441 L537,335 Z M425,383 L488,383 L489,384 L489,438 L487,444 L482,452 L474,459 L468,462 L460,463 L459,464 L449,463 L438,458 L428,447 L424,436 L424,384 Z M312,383 L375,383 L376,384 L376,438 L374,444 L369,452 L361,459 L355,462 L347,463 L346,464 L336,463 L325,458 L316,449 L311,437 L311,384 Z M222,272 L260,301 L368,158 L393,144 L415,146 L434,160 L540,301 L578,271 L460,118 L425,99 L391,96 L364,103 L334,124 Z';

  /* ── shared sections (the same copy on every page that includes them) ── */
  const PARTIALS = {
    about: {
      zone: 'About',
      html: `
    <div class="about-inner reveal">
      <div class="rd-eyebrow"><span class="rd-eyebrow-th">เกี่ยวกับฉัน</span><span>/</span><span>About me</span></div>
      <div class="about-row bg-sensitive">
        <h2 class="rd-h2">A <span class="accent">technologist</span> trained first as a <span class="accent">fine artist</span></h2>
        <div class="about-body">
          <p>I'm Bam, a London-based <span class="accent">Creative Technologist</span> and <span class="accent">Designer</span>. I blend real-time computation with polished visual craft to build interactive, data-driven experiences.</p>
          <p>Often drawing structural inspiration from oceanology and octopus neurobiology, I transform complex technical logic into intuitive, living digital interfaces.</p>
          <p>M.Sc. Creative Computing, UAL (Distinction, 2025). B.A. Fine &amp; Applied Arts, Chulalongkorn University (2nd Class Honours, 2019).</p>
        </div>
      </div>
      <a href="about.html" class="rd-link rd-link--flush">Full background <span class="rd-ic rd-ic--arrow" aria-hidden="true"></span></a>
    </div>`
    },
    capabilities: {
      zone: 'Toolkit',
      html: `
    <h2 class="rd-h2 cap-title reveal bg-sensitive"><span class="ln">Tools, techniques,</span><span class="ln accent">ways of thinking</span></h2>
    <div class="cap-grid reveal">
      <article class="cap-cell">
        <div class="cap-head"><span class="cap-n">01</span><h3 class="cap-name">Real-Time &amp;<br>Interactive Systems</h3></div>
        <p class="cap-desc">Crafting immersive, data-driven visual experiences and live generative installations from concept to on-site execution.</p>
        <div class="cap-tools"><span class="cap-tool">TouchDesigner</span><span class="cap-tool">Houdini</span><span class="cap-tool">p5.js</span></div>
      </article>
      <article class="cap-cell">
        <div class="cap-head"><span class="cap-n">02</span><h3 class="cap-name">AI Development &amp;<br>Generative Workflows</h3></div>
        <p class="cap-desc">Bridging cutting-edge AI with front-end execution through custom API pipelines, generative model fine-tuning, and prompt-driven prototyping.</p>
        <div class="cap-tools"><span class="cap-tool">ComfyUI</span><span class="cap-tool">Stable Diffusion</span><span class="cap-tool">LoRA</span><span class="cap-tool">Claude Code</span></div>
      </article>
      <article class="cap-cell">
        <div class="cap-head"><span class="cap-n">03</span><h3 class="cap-name">UX/UI &amp;<br>Motion Design</h3></div>
        <p class="cap-desc">Translating complex systems into intuitive user journeys, polished digital interfaces, and dynamic motion graphics.</p>
        <div class="cap-tools"><span class="cap-tool">Figma</span><span class="cap-tool">After Effects</span><span class="cap-tool">Illustrator</span><span class="cap-tool">Photoshop</span></div>
      </article>
      <article class="cap-cell">
        <div class="cap-head"><span class="cap-n">04</span><h3 class="cap-name">Creative Coding &amp;<br>Front-End Logic</h3></div>
        <p class="cap-desc">Bringing designs to life through robust web architectures, machine-learning-driven tracking logic, and seamless API integrations.</p>
        <div class="cap-tools"><span class="cap-tool">JavaScript</span><span class="cap-tool">p5.js</span><span class="cap-tool">HTML/CSS</span><span class="cap-tool">Python</span><span class="cap-tool">C++</span></div>
      </article>
      <article class="cap-cell">
        <div class="cap-head"><span class="cap-n">05</span><h3 class="cap-name">Physical Computing &amp;<br>Soft Robotics</h3></div>
        <p class="cap-desc">Blurring the boundary between digital and tactile through embodied AI, hardware integration, and organic silicone fabrication.</p>
        <div class="cap-tools"><span class="cap-tool">Soft Robotics</span><span class="cap-tool">Arduino</span><span class="cap-tool">Soldering</span><span class="cap-tool">Circuitry</span></div>
      </article>
      <article class="cap-cell">
        <div class="cap-head"><span class="cap-n">06</span><h3 class="cap-name">3D Modeling &amp;<br>Rapid Prototyping</h3></div>
        <p class="cap-desc">Crafting procedural simulations and 3D assets to transform abstract concepts into tangible hardware prototypes and virtual elements.</p>
        <div class="cap-tools"><span class="cap-tool">Blender</span><span class="cap-tool">Fusion 360</span><span class="cap-tool">3D Printing</span></div>
      </article>
    </div>`
    },
    contact: {
      zone: 'Contact',
      html: `
    <div class="contact-inner">
      <div class="contact-l reveal bg-sensitive">
        <div class="rd-eyebrow"><span class="rd-eyebrow-th">ติดต่อ</span><span>/</span><span>Contact</span></div>
        <h2 class="contact-h">Let's build<br>something alive</h2>
        <ul class="social-list">
          <li><a class="social-item" href="mailto:n.watcharawittayakul@icloud.com"><span class="rd-ic rd-ic--mail" aria-hidden="true"></span>n.watcharawittayakul@icloud.com</a></li>
          <li><a class="social-item" href="https://www.linkedin.com/in/natcha-watcharawittayakul" target="_blank" rel="noopener"><span class="rd-ic rd-ic--linkedin" aria-hidden="true"></span>linkedin.com/in/natcha-watcharawittayakul</a></li>
          <li><a class="social-item" href="https://www.behance.net/zombam" target="_blank" rel="noopener"><span class="rd-ic rd-ic--behance" aria-hidden="true"></span>behance.net/zombam</a></li>
          <li><a class="social-item" href="https://www.instagram.com/fluxyrium/" target="_blank" rel="noopener"><span class="rd-ic rd-ic--instagram" aria-hidden="true"></span>@fluxyrium</a></li>
        </ul>
      </div>
      <form class="form-wrap reveal" id="contact-form" novalidate>
        <div class="f-row">
          <div class="f-field"><label class="f-lbl" for="fn">Name</label><input type="text" id="fn" name="name" placeholder="Your name" autocomplete="name" required></div>
          <div class="f-field"><label class="f-lbl" for="fe">Email</label><input type="email" id="fe" name="email" placeholder="your@email.com" autocomplete="email" required></div>
        </div>
        <div class="f-field"><label class="f-lbl" for="fm">Message</label><textarea id="fm" name="message" placeholder="Tell me about your project or idea....." required></textarea></div>
        <input type="checkbox" name="botcheck" class="hp" tabindex="-1" autocomplete="off" aria-hidden="true">
        <button type="submit" class="rd-link rd-link--light" id="fsub"><span id="fsub-label">Send message</span> <span class="rd-ic rd-ic--send" aria-hidden="true"></span></button>
        <p class="f-status" id="f-status" role="status" aria-live="polite"></p>
      </form>
    </div>`
    }
  };

  /* ── 1. MARKUP: fixed chrome around the page ──────────────────── */
  function mountMarkup() {
    const page = document.querySelector('.page');
    const current = document.body.dataset.page || '';

    const fixed = document.createElement('div');
    fixed.innerHTML = `
<a href="#hero" class="skip-link">Skip to content</a>
<canvas id="aurora" aria-hidden="true"></canvas>
<div class="cur-dot"></div>
<div class="cur-ring"></div>
<div class="cur-label"></div>
<div class="depth-meter" aria-hidden="true" style="--chrome-o:0">
  <span class="dm-done"></span>
  <span class="dm-todo"></span>
  <span class="dm-spark"></span>
  <div class="dm-readout">
    <span class="dm-zone" id="dm-zone">Surface</span>
    <span class="dm-depth" id="dm-depth">Zone 01 · 0 px</span>
  </div>
</div>
<a href="index.html" class="brand-mark" title="Back to homepage" aria-label="Bam — homepage">
  <span class="glyph"><svg viewBox="0 0 801 801" fill-rule="evenodd" aria-hidden="true"><path d="${LOGO_PATH}" fill="currentColor"/></svg></span>
</a>
<nav class="rd-nav is-hidden" aria-label="Main" style="--chrome-o:0">
  <div class="rd-nav-links">
    ${NAV.map(([key, href, label]) => `<a href="${href}"${key === current ? ' aria-current="page"' : ''}>${label}</a>`).join('')}
  </div>
</nav>`;
    while (fixed.firstElementChild) document.body.insertBefore(fixed.firstElementChild, page || document.body.firstChild);

    const footer = document.createElement('footer');
    footer.className = 'footer';
    footer.innerHTML = `
  <span>© 2025 Natcha Watcharawittayakul · London</span>
  <div class="footer-links">${FOOTER_LINKS.map(([href, label]) => `<a href="${href}">${label}</a>`).join('')}</div>
  <span>Interaction · Data · Nature · Code</span>`;
    if (page) page.after(footer); else document.body.appendChild(footer);

    document.querySelectorAll('[data-partial]').forEach(el => {
      const p = PARTIALS[el.dataset.partial];
      if (!p) return;
      el.innerHTML = p.html;
      if (!el.dataset.zone) el.dataset.zone = p.zone;
    });
  }

  /* ── 2. LAYOUT CACHE + SCROLL JOURNEY (read by js/shaders/lab.js) ── */
  const ss = (a, b, x) => { const k = Math.max(0, Math.min((x - a) / (b - a), 1)); return k * k * (3 - 2 * k); };
  const L = window.__layout = { heroH: 0, contactTop: Infinity, maxY: 1, tops: [], labels: [] };
  function measure() {
    const secs = Array.from(document.querySelectorAll('.page > section'));
    const y = window.scrollY;
    const contact = document.getElementById('contact');
    L.heroH = secs[0] ? secs[0].offsetHeight : 0;
    L.tops = secs.map(e => e.getBoundingClientRect().top + y);
    L.labels = secs.map(e => e.dataset.zone || (e.id ? e.id.charAt(0).toUpperCase() + e.id.slice(1) : 'Section'));
    L.contactTop = contact ? contact.getBoundingClientRect().top + y : Infinity;
    L.maxY = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
  }
  window.__journey = { targets() {
    const y = window.scrollY, vh = window.innerHeight;
    const blackAt = Math.min(L.contactTop - vh * 0.6, L.maxY);
    return [ ss(L.heroH * 0.10, L.heroH * 0.85, y), isFinite(blackAt) ? ss(blackAt - vh * 0.55, blackAt, y) : 0 ];
  } };

  /* ── 3. WEBGL BACKGROUND: opal sheen + microbial organisms ──────
     Reads this page's palette (<html class="aurora-depth …">) once when it
     starts, which is why a page that decides its identity late defers it. */
  let bgStarted = false;
  function startBackground() {
    if (bgStarted) return; bgStarted = true;
    const load = src => new Promise(r => { const s = document.createElement('script'); s.src = src; s.onload = r; document.body.appendChild(s); });
    load('js/shaders/lab.js')
      .then(() => load('js/shaders/microbial-core.js'))
      .then(() => load('js/shaders/bokeh-core.js'))
      .then(() => load('js/shaders/background.js'));
  }

  /* ── 4. CHROME: nav + depth meter + hero frame fade, night, zone label ── */
  function wireChrome() {
    const root    = document.documentElement;
    const nav     = document.querySelector('.rd-nav');
    const meter   = document.querySelector('.depth-meter');
    const fadeEls = [nav, meter, document.querySelector('.corner-ticks'), document.querySelector('.scroll-cue')].filter(Boolean);
    const zoneEl  = document.getElementById('dm-zone');
    const depthEl = document.getElementById('dm-depth');
    let lastO = -1, night = false, zone = -1, lastText = '';

    function onScroll() {
      const y = window.scrollY, vh = window.innerHeight;

      const o = ss(24, vh * 0.38, y);
      if (o !== lastO) {
        lastO = o;
        const v = o.toFixed(3);
        fadeEls.forEach(e => e.style.setProperty('--chrome-o', v));
        nav.classList.toggle('is-hidden', o < 0.05);
      }

      const n = window.__journey.targets()[1] > 0.45;
      if (n !== night) { night = n; root.classList.toggle('is-night', n); }

      let idx = 0;
      for (let i = 0; i < L.tops.length; i++) if (L.tops[i] - y <= vh * 0.4) idx = i;
      if (idx !== zone) {
        zone = idx;
        zoneEl.textContent = L.labels[idx] || '';
        zoneEl.classList.remove('swap'); void zoneEl.offsetWidth; zoneEl.classList.add('swap');
      }

      const depth = Math.min(Math.max(y, 0), L.maxY);
      meter.style.setProperty('--p', (depth / L.maxY).toFixed(4));
      const text = `Zone ${String(idx + 1).padStart(2, '0')} · ${Math.round(depth)} px`;
      if (text !== lastText) { depthEl.textContent = text; lastText = text; }
    }

    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    window.addEventListener('load', () => { measure(); onScroll(); });
    if ('ResizeObserver' in window) new ResizeObserver(() => { measure(); onScroll(); }).observe(document.querySelector('.page'));
  }

  /* ── 5. SCROLL REVEAL (call PageChrome.reveal(root) after injecting more) ── */
  let io = null;
  function reveal(root) {
    if (!io) io = new IntersectionObserver(entries => {
      entries.forEach(e => { if (e.isIntersecting) { e.target.classList.add('visible'); io.unobserve(e.target); } });
    }, { threshold: 0.08, rootMargin: '0px 0px -40px 0px' });
    (root || document).querySelectorAll('.reveal:not(.visible)').forEach(el => io.observe(el));
  }

  /* ── 6. CURSOR: sparkle + ring; the sparkle spins over any link/button ── */
  function wireCursor() {
    const dot  = document.querySelector('.cur-dot');
    const ring = document.querySelector('.cur-ring');
    const lbl  = document.querySelector('.cur-label');
    if (!dot || !ring) return;
    let rx = 0, ry = 0, cx = 0, cy = 0, easing = false;

    document.addEventListener('mousemove', e => {
      cx = e.clientX; cy = e.clientY;
      const pos = cx + 'px ' + cy + 'px';
      dot.style.translate = pos;
      if (lbl) lbl.style.translate = pos;
      easing = true;
    }, { passive: true });

    (function loop() {
      if (easing) {
        rx += (cx - rx) * .1; ry += (cy - ry) * .1;
        ring.style.translate = rx + 'px ' + ry + 'px';
        if (Math.abs(cx - rx) < .05 && Math.abs(cy - ry) < .05) easing = false;
      }
      requestAnimationFrame(loop);
    })();

    const onLink = el => !!(el && el.closest && el.closest('a[href], button, [role="slider"]'));
    document.addEventListener('mouseover', e => { if (onLink(e.target)) { ring.classList.add('big'); dot.classList.add('spin'); } });
    document.addEventListener('mouseout',  e => { if (onLink(e.target) && !onLink(e.relatedTarget)) { ring.classList.remove('big'); dot.classList.remove('spin'); } });
  }

  /* ── 7. CAPABILITY BOXES: a soft light follows the cursor inside the box ── */
  function wireCapLight() {
    document.addEventListener('mousemove', e => {
      const cell = e.target.closest && e.target.closest('.cap-cell');
      if (!cell) return;
      const r = cell.getBoundingClientRect();
      cell.style.setProperty('--mx', (e.clientX - r.left) + 'px');
      cell.style.setProperty('--my', (e.clientY - r.top) + 'px');
    }, { passive: true });
  }

  /* ── 8. CONTACT FORM (Web3Forms; falls back to the visitor's mail app) ── */
  function wireContactForm() {
    const form   = document.getElementById('contact-form');
    if (!form) return;
    const btn    = document.getElementById('fsub');
    const label  = document.getElementById('fsub-label');
    const status = document.getElementById('f-status');

    form.addEventListener('submit', async e => {
      e.preventDefault();
      if (form.botcheck.checked) return;
      if (!form.reportValidity()) return;

      const name = form.name.value.trim(), email = form.email.value.trim(), message = form.message.value.trim();
      const subject = `Portfolio enquiry from ${name}`;

      if (!WEB3FORMS_KEY) {
        window.location.href = `mailto:${TO_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(message + '\n\n— ' + name + ' (' + email + ')')}`;
        status.textContent = 'Opening your email app…';
        return;
      }

      btn.disabled = true; label.textContent = 'Sending…'; status.textContent = '';
      try {
        const res = await fetch('https://api.web3forms.com/submit', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
          body: JSON.stringify({ access_key: WEB3FORMS_KEY, subject, from_name: 'Portfolio contact form', name, email, message })
        });
        const json = await res.json();
        if (!json.success) throw new Error(json.message || 'Send failed');
        form.reset();
        label.textContent = 'Sent';
        status.textContent = 'Thank you — your message is on its way. I will reply soon.';
      } catch (err) {
        btn.disabled = false; label.textContent = 'Send message';
        status.textContent = `Sorry, that did not send. Please email ${TO_EMAIL} directly.`;
      }
    });
  }

  /* ── boot ───────────────────────────────────────────────────── */
  function boot() {
    mountMarkup();
    measure();
    wireChrome();
    reveal();
    wireCursor();
    wireCapLight();
    wireContactForm();
    if (!deferBg) startBackground();
  }
  if (document.body) boot(); else document.addEventListener('DOMContentLoaded', boot);

  window.PageChrome = { startBackground, reveal, measure };
})();
