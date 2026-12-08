/* PROJECT CARD — the small ".pj" card's rendering logic, shared by
   index.html's Featured works grid, systems.html's Projects grid, and
   (later) graphics.html's — one copy of the markup/behaviour instead of
   three that can quietly drift apart. The CSS for this component lives in
   css/shared.css's "PROJECT CARD" section; this is its JS counterpart.
   Load this after js/sanity-data.js and before a page's own data-loader
   script, which calls ProjectCard.cardHTML()/wireMedia() per project. */
window.ProjectCard = (function () {
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[c]));

  // A gif's own file IS its animated frames — there's no such thing as a
  // gif "poster" the way <video poster> works, so an <img src="the.gif">
  // always plays immediately, even at rest. To get a real static frame we
  // paint the gif's current frame onto a same-size <canvas> that sits on
  // top of it; the canvas is what's visible at rest, and fades out on
  // hover to reveal the actual (playing) gif underneath. See wireMedia()
  // for the paint step — it needs the element in the DOM first.
  function mediaEl(p, sizes) {
    if (!p.src) return '';
    // Alt text: the Studio's "Alt text" field on the hero media if filled in,
    // otherwise the project title, so no project image is ever unlabelled.
    const alt = esc(p.alt || p.title || '');
    if (p.srcType === 'video') return `<video src="${esc(p.src)}" muted loop playsinline preload="metadata"></video>`;
    if (p.srcType === 'gif') {
      return `<img class="gif-real" ${imgAttrs(p.src, sizes)} alt="" onerror="this.parentElement.classList.remove('has-media');if(this.nextElementSibling)this.nextElementSibling.remove();this.remove()"><canvas class="gif-poster" aria-hidden="true"></canvas>`;
    }
    return `<img ${imgAttrs(p.src, sizes)} alt="" loading="lazy" onerror="this.parentElement.classList.remove('has-media');this.remove()">`;
  }

  // ── Responsive images from Sanity's image CDN ──
  // Sanity serves the ORIGINAL upload at asset->url (a 1–2 MB PNG, or a
  // 17 MB GIF, for a card that's ~600px wide). Its CDN resizes on the fly
  // from URL params, so we ask for several widths and let the browser pick
  // via srcset/sizes. fit=max never upscales past the original; auto=format
  // serves WebP/AVIF where supported — animated GIFs come back as animated
  // WebP (still animated, ~3–10× smaller), so the gif poster canvas trick
  // in wireMedia() works unchanged. Non-Sanity URLs pass through untouched.
  const SANITY_IMG = /^https:\/\/cdn\.sanity\.io\/images\//;
  const WIDTHS = [400, 600, 800, 1200, 1600, 2000];
  // Slot widths, as `sizes` strings (slightly generous upper bounds — the
  // page padding is ignored). Under 700px every grid is one column.
  const SIZES = {
    card: '(max-width: 700px) 100vw, 50vw',    // index.html's 2-column grid
    card3: '(max-width: 700px) 100vw, 34vw',   // systems/graphics 3-column grid
    feat: '(max-width: 900px) 100vw, 50vw',
    full: '100vw',
  };
  function imgUrl(src, w) {
    if (!src || !SANITY_IMG.test(src)) return src;
    return `${src}${src.includes('?') ? '&' : '?'}w=${w}&fit=max&auto=format`;
  }
  // `src="…" srcset="…" sizes="…"` for an <img>. `sizes` is a SIZES key
  // or a literal sizes string; defaults to the card slot.
  function imgAttrs(src, sizes) {
    if (!src || !SANITY_IMG.test(src)) return `src="${esc(src)}"`;
    const sz = typeof sizes === 'string' ? (SIZES[sizes] || sizes) : SIZES.card;
    const set = WIDTHS.map(w => `${imgUrl(src, w)} ${w}w`).join(', ');
    return `src="${esc(imgUrl(src, 1200))}" srcset="${esc(set)}" sizes="${esc(sz)}"`;
      return `<img class="gif-real" src="${esc(p.src)}" alt="${alt}" onerror="this.parentElement.classList.remove('has-media');if(this.nextElementSibling)this.nextElementSibling.remove();this.remove()"><canvas class="gif-poster" aria-hidden="true"></canvas>`;
    }
    return `<img src="${esc(p.src)}" alt="${alt}" loading="lazy" onerror="this.parentElement.classList.remove('has-media');this.remove()">`;
  }

  // A project's own Field of work categories only (pipe-joinable for a
  // data-attribute) — used by systems.html's filter bar to match on
  // category, and also for the .pj-tags line on the card (see cardHTML).
  function fieldOfWork(p) { return (p.fieldOfWork || []).filter(Boolean); }

  // Small joined line, shared by the two separate rows on a card (.pj-tags
  // for Field of work, .pj-tools for Tools) — same layout, two different
  // data sources AND two different separators on purpose: Field of work
  // reads as a category path ("Interaction design / Motion design"), Tools
  // reads as a plain list ("TouchDesigner, Python, ...") — so the separator
  // itself helps tell the two rows apart, not just their colour.
  function tagLine(list, sep, max) {
    sep = sep || '/';
    return list.slice(0, max || 3).map(t => `<span>${esc(t)}</span>`).join(`<span>${esc(sep)}</span>`);
  }

  // `sizes` (optional) is the image slot — see SIZES; defaults to 'card'.
  // Safe to pass straight to Array.map (a numeric index is ignored).
  function cardHTML(p, sizes) {
    const link = p.link || `project-template.html?id=${encodeURIComponent(p.id || '')}`;
    const external = /^https?:\/\//.test(link);
    return `<a class="pj" href="${esc(link)}" ${external ? 'target="_blank" rel="noopener"' : ''} data-field="${esc(fieldOfWork(p).join('|'))}">
      <div class="pj-media${p.src ? ' has-media' : ''}">${mediaEl(p, typeof sizes === 'string' ? sizes : 'card')}</div>
      <div class="pj-info">
        <p class="pj-tags">${tagLine(fieldOfWork(p))}</p>
        <h3 class="pj-title"><span class="pj-title-wrap">${esc(p.title)}<span class="rd-ic rd-ic--arrow18 pj-title-ic" aria-hidden="true"></span></span></h3>
        <p class="pj-desc">${esc(p.shortDesc || p.latin || '')}</p>
        <p class="pj-tools">${tagLine(p.tools || [], ', ')}</p>
        <p class="pj-year">${esc(p.year || '')}</p>
      </div>
    </a>`;
  }

  // The big spotlight / highlight card. ONE place to change its structure —
  // its looks live in css/shared.css's "FEATURED / HIGHLIGHT CARD" section,
  // and every page that shows a spotlight (systems.html, graphics.html)
  // calls renderFeatured() below instead of keeping its own markup.
  function featHTML(f) {
    const link = f.link || `project-template.html?id=${encodeURIComponent(f.id || '')}`;
    const external = /^https?:\/\//.test(link);
    return `<a class="feat-card" href="${esc(link)}" ${external ? 'target="_blank" rel="noopener"' : ''}>
      <div class="feat-media${f.src ? ' has-media' : ''}">${mediaEl(f, 'feat')}</div>
      <div class="feat-info">
        <p class="pj-tags">${tagLine(fieldOfWork(f))}</p>
        <h3 class="pj-title"><span class="pj-title-wrap">${esc(f.title)}<span class="rd-ic rd-ic--arrow18 pj-title-ic" aria-hidden="true"></span></span></h3>
        <p class="pj-desc">${esc(f.desc || f.shortDesc || '')}</p>
        <p class="pj-tools">${tagLine(f.tools || [], ', ')}</p>
      </div>
    </a>`;
  }

  function renderFeatured(wrap, f) {
    if (!wrap) return;
    if (!f) {   // no project marked "featured" for this portfolio — drop the whole section rather than show an empty box
      const sec = wrap.closest('section');
      if (sec) sec.style.display = 'none';
      return;
    }
    wrap.innerHTML = featHTML(f);
    wireMedia(wrap);
  }

  // ── Flat, filterable project grid (systems.html + graphics.html) ──
  // Every visible project out of a portfolio's Sanity groups, de-duplicated
  // by id and sorted newest → oldest (first 4-digit number in `year`;
  // unparsable years sink to the end). Groups only decide membership now,
  // not display — they no longer render as separate sections.
  function yearNum(p) { const m = String(p.year || '').match(/\d{4}/); return m ? parseInt(m[0], 10) : -Infinity; }
  function collectProjects(groups) {
    const seen = new Set(), list = [];
    (groups || []).forEach(g => (g.projects || []).forEach(p => {
      if (p && p.visible !== false && !seen.has(p.id)) { seen.add(p.id); list.push(p); }
    }));
    list.sort((a, b) => yearNum(b) - yearNum(a));
    return list;
  }

  // Filter bar: "All" + every distinct Field of work in use (alphabetical —
  // the list itself is managed as "Field of Work" documents in Sanity). A
  // project can carry several, so a chip matches when the card's value LIST
  // includes it. Projects with none set only show under "All".
  function filterBarHTML(projects) {
    const set = new Set();
    projects.forEach(p => fieldOfWork(p).forEach(f => set.add(f)));
    const fields = Array.from(set).sort((a, b) => a.localeCompare(b));
    const chip = (label, field, active) => `<button type="button" class="filter-chip${active ? ' is-active' : ''}" data-field="${esc(field)}">${esc(label)}</button>`;
    return [chip('All', '', true)].concat(fields.map(f => chip(f, f, false))).join('');
  }
  function wireFilter(bar, grid) {
    bar.addEventListener('click', e => {
      const btn = e.target.closest('.filter-chip');
      if (!btn) return;
      bar.querySelectorAll('.filter-chip').forEach(c => c.classList.toggle('is-active', c === btn));
      const field = btn.dataset.field;
      grid.querySelectorAll('.pj').forEach(card => {
        const fields = (card.dataset.field || '').split('|');
        card.classList.toggle('is-hidden', !!field && !fields.includes(field));
      });
    });
  }

  // One call for a whole "filter bar + grid of cards" block.
  function renderProjects(bar, grid, groups) {
    const projects = collectProjects(groups);
    if (!projects.length) { grid.innerHTML = '<p class="empty-note">Projects are on their way.</p>'; return projects; }
    bar.innerHTML = filterBarHTML(projects);
    grid.innerHTML = projects.map(p => cardHTML(p, 'card3')).join('');
    wireMedia(grid);
    wireFilter(bar, grid);
    return projects;
  }

  // Hover-to-play video heroes, paint each gif's frozen first frame onto
  // its poster canvas (the canvas fades out on hover via CSS in
  // shared.css, revealing the real, now-playing gif underneath), and swap
  // the custom cursor's label to "View" — identical on every page that
  // uses .pj cards.
  function wireMedia(root) {
    const lbl = document.querySelector('.cur-label');
    root.querySelectorAll('video').forEach(v => {
      const card = v.closest('a');
      if (!card) return;
      card.addEventListener('mouseenter', () => v.play().catch(() => {}));
      card.addEventListener('mouseleave', () => { v.pause(); v.currentTime = 0; });
    });
    root.querySelectorAll('.gif-real').forEach(img => {
      const canvas = img.nextElementSibling;
      if (!canvas || !canvas.classList.contains('gif-poster')) return;
      const draw = () => {
        const iw = img.naturalWidth, ih = img.naturalHeight;
        if (!iw || !ih) return;
        const cw = canvas.width = img.clientWidth || iw;
        const ch = canvas.height = img.clientHeight || ih;
        // Replicate object-fit:cover's crop so the frozen frame lines up
        // exactly with the playing gif it's masking.
        const scale = Math.max(cw / iw, ch / ih);
        const sw = cw / scale, sh = ch / scale;
        const sx = (iw - sw) / 2, sy = (ih - sh) / 2;
        canvas.getContext('2d').drawImage(img, sx, sy, sw, sh, 0, 0, cw, ch);
      };
      if (img.complete && img.naturalWidth) draw();
      else img.addEventListener('load', draw, { once: true });
    });
    root.querySelectorAll('a').forEach(el => {
      el.addEventListener('mouseenter', () => { if (lbl) { lbl.textContent = 'View'; lbl.classList.add('show'); } });
      el.addEventListener('mouseleave', () => { if (lbl) lbl.classList.remove('show'); });
    });
  }

  return { esc, mediaEl, imgUrl, imgAttrs, fieldOfWork, tagLine, cardHTML, featHTML, renderFeatured, collectProjects, renderProjects, wireMedia };
})();
