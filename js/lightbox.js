/* ╔═══════════════════════════════════════════════════════════════╗
   ║  LIGHTBOX — click an image to see it full size                 ║
   ║  window.Lightbox.enhance(root, selector?)                      ║
   ║                                                                ║
   ║  Wraps every image matched by `selector` (default: the images  ║
   ║  of image-pair blocks) in a <button>, and opens a full-screen  ║
   ║  view on click. Images that share a .pair-grid are one group:  ║
   ║  ←/→ (or the Prev/Next buttons, or a swipe) moves between      ║
   ║  them. Esc, the Close button, a click on the backdrop or a     ║
   ║  swipe down closes it. Focus is kept inside while open and     ║
   ║  given back to the image you opened it from.                   ║
   ║                                                                ║
   ║  Full view asks Sanity's CDN for a bigger width than the page  ║
   ║  uses (sized to the screen, up to 3200px), and shows the       ║
   ║  already-loaded smaller copy until the big one arrives.        ║
   ║  Videos are left alone (js/video-player.js handles them).      ║
   ║  Looks: css/lightbox.css. Used by project-template.html.       ║
   ╚═══════════════════════════════════════════════════════════════╝ */
window.Lightbox = (function () {
  const SANITY_IMG = /^https:\/\/cdn\.sanity\.io\/images\//;
  const FULL_W = [1600, 2400, 3200];
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // the original upload's URL, with no resize params
  function baseSrc(img) {
    const s = img.getAttribute('src') || '';
    return SANITY_IMG.test(s) ? s.split('?')[0] : s;
  }
  // the smallest width that fills this screen at this pixel density
  function fullUrl(src) {
    if (!SANITY_IMG.test(src)) return src;
    const need = Math.max(window.innerWidth, window.innerHeight) * (window.devicePixelRatio || 1);
    const w = FULL_W.find(x => x >= need) || FULL_W[FULL_W.length - 1];
    return `${src}?w=${w}&fit=max&auto=format`;
  }

  let box = null, imgEl, capEl, countEl, prevBtn, nextBtn, closeBtn;
  let items = [], idx = 0, opener = null, loadToken = 0;

  function build() {
    box = document.createElement('div');
    box.className = 'lb';
    box.setAttribute('role', 'dialog');
    box.setAttribute('aria-modal', 'true');
    box.setAttribute('aria-label', 'Image viewer');
    box.hidden = true;
    box.innerHTML = `
      <div class="lb-top">
        <span class="lb-count" aria-live="polite"></span>
        <button type="button" class="lb-btn lb-close">Close<span class="lb-x" aria-hidden="true"></span></button>
      </div>
      <div class="lb-stage">
        <button type="button" class="lb-btn lb-prev" aria-label="Previous image"><span aria-hidden="true">←</span> Prev</button>
        <figure class="lb-fig"><img class="lb-img" alt="" draggable="false"><figcaption class="lb-cap"></figcaption></figure>
        <button type="button" class="lb-btn lb-next" aria-label="Next image">Next <span aria-hidden="true">→</span></button>
      </div>`;
    document.body.appendChild(box);
    imgEl = box.querySelector('.lb-img');
    capEl = box.querySelector('.lb-cap');
    countEl = box.querySelector('.lb-count');
    prevBtn = box.querySelector('.lb-prev');
    nextBtn = box.querySelector('.lb-next');
    closeBtn = box.querySelector('.lb-close');

    closeBtn.addEventListener('click', close);
    prevBtn.addEventListener('click', () => go(-1));
    nextBtn.addEventListener('click', () => go(1));
    // a click on the empty backdrop closes; a click on the picture or a button doesn't
    box.addEventListener('click', e => { if (e.target === box || e.target.classList.contains('lb-stage') || e.target.classList.contains('lb-top')) close(); });
    box.addEventListener('keydown', onKey);
    wireSwipe();
    wireCursorLabel();
  }

  function onKey(e) {
    if (e.key === 'Escape') { e.preventDefault(); close(); }
    else if (e.key === 'ArrowLeft')  { e.preventDefault(); go(-1); }
    else if (e.key === 'ArrowRight') { e.preventDefault(); go(1); }
    else if (e.key === 'Tab') {   // keep focus inside the viewer
      const f = [...box.querySelectorAll('button')].filter(b => !b.hidden);
      const first = f[0], last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
  }

  // touch: swipe sideways = prev/next, swipe down = close. The picture follows the finger.
  function wireSwipe() {
    let x0 = 0, y0 = 0, dx = 0, dy = 0, on = false;
    const stage = box.querySelector('.lb-stage');
    stage.addEventListener('touchstart', e => {
      if (e.touches.length !== 1 || (window.visualViewport && window.visualViewport.scale > 1.01)) { on = false; return; }
      on = true; x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; dx = dy = 0;
      imgEl.style.transition = 'none';
    }, { passive: true });
    stage.addEventListener('touchmove', e => {
      if (!on || e.touches.length !== 1) { on = false; imgEl.style.translate = ''; return; }
      dx = e.touches[0].clientX - x0; dy = e.touches[0].clientY - y0;
      const horiz = Math.abs(dx) > Math.abs(dy);
      imgEl.style.translate = horiz ? (items.length > 1 ? dx * 0.6 : dx * 0.15) + 'px 0' : '0 ' + Math.max(0, dy) * 0.6 + 'px';
    }, { passive: true });
    stage.addEventListener('touchend', () => {
      if (!on) return; on = false;
      imgEl.style.transition = ''; imgEl.style.translate = '';
      if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy)) go(dx < 0 ? 1 : -1);
      else if (dy > 80 && dy > Math.abs(dx)) close();
    });
  }

  // the site's custom cursor shows a small "Close" label over the backdrop
  function wireCursorLabel() {
    const lbl = document.querySelector('.cur-label');
    if (!lbl) return;
    box.addEventListener('mousemove', e => {
      const bg = e.target === box || e.target.classList.contains('lb-stage') || e.target.classList.contains('lb-top');
      if (bg) { lbl.textContent = 'Close'; lbl.classList.add('show'); } else lbl.classList.remove('show');
    });
    box.addEventListener('mouseleave', () => lbl.classList.remove('show'));
  }

  function show(i) {
    idx = (i + items.length) % items.length;
    const it = items[idx];
    const token = ++loadToken;
    // show the copy the page already loaded at once, then swap in the big one
    imgEl.classList.add('is-loading');
    imgEl.removeAttribute('srcset');
    imgEl.src = it.img.currentSrc || it.img.src;
    imgEl.alt = it.img.alt || '';
    const big = new Image();
    big.decoding = 'async';
    big.onload = () => { if (token === loadToken) { imgEl.src = big.src; imgEl.classList.remove('is-loading'); } };
    big.onerror = () => { if (token === loadToken) imgEl.classList.remove('is-loading'); };
    big.src = fullUrl(it.src);
    capEl.textContent = it.caption;
    capEl.hidden = !it.caption;
    capEl.parentNode.classList.toggle('has-cap', !!it.caption);
    const many = items.length > 1;
    prevBtn.hidden = nextBtn.hidden = !many;
    countEl.textContent = many ? `${String(idx + 1).padStart(2, '0')} / ${String(items.length).padStart(2, '0')}` : '';
    // warm the neighbour so arrowing across is instant
    if (many) { const n = items[(idx + 1) % items.length]; new Image().src = fullUrl(n.src); }
  }

  function go(step) { if (items.length > 1) show(idx + step); }

  function open(group, i, from) {
    if (!box) build();
    items = group; opener = from;
    box.hidden = false;
    document.documentElement.classList.add('lb-open');
    show(i);
    requestAnimationFrame(() => box.classList.add('is-open'));
    closeBtn.focus({ preventScroll: true });
  }

  function close() {
    if (!box || box.hidden) return;
    loadToken++;
    box.classList.remove('is-open');
    document.documentElement.classList.remove('lb-open');
    const lbl = document.querySelector('.cur-label'); if (lbl) lbl.classList.remove('show');
    const done = () => { box.hidden = true; imgEl.removeAttribute('src'); };
    if (reduced) done(); else setTimeout(done, 250);
    if (opener) opener.focus({ preventScroll: true });
  }

  function enhance(root, selector) {
    root = root || document;
    const imgs = [...root.querySelectorAll(selector || '.block-image-pair figure > img')];
    const groups = new Map();   // group element → [{img, src, caption, btn}]
    imgs.forEach(img => {
      if (img.closest('.lb-trigger')) return;
      const fig = img.closest('figure');
      const cap = fig && fig.querySelector('figcaption');
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'lb-trigger';
      img.parentNode.insertBefore(btn, img);
      btn.appendChild(img);
      btn.insertAdjacentHTML('beforeend', '<span class="lb-hint" aria-hidden="true">View<span class="lb-plus"></span></span><span class="lb-vh">, open full size</span>');
      if (!img.alt) btn.setAttribute('aria-label', 'Open image full size');
      const key = img.closest('.pair-grid') || fig || btn;
      if (!groups.has(key)) groups.set(key, []);
      const list = groups.get(key);
      const item = { img, src: baseSrc(img), caption: cap ? cap.textContent.trim() : '', btn };
      list.push(item);
      btn.addEventListener('click', () => open(list, list.indexOf(item), btn));
    });
    // cursor label "View" over a trigger, like project cards
    const lbl = document.querySelector('.cur-label');
    if (lbl) imgs.forEach(img => {
      const btn = img.closest('.lb-trigger'); if (!btn || btn.__lbl) return; btn.__lbl = true;
      btn.addEventListener('mouseenter', () => { lbl.textContent = 'View'; lbl.classList.add('show'); });
      btn.addEventListener('mouseleave', () => lbl.classList.remove('show'));
    });
  }

  return { enhance, close };
})();
