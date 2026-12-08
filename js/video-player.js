/* ╔═══════════════════════════════════════════════════════════════╗
   ║  VIDEO PLAYER — autoplaying project videos with controls       ║
   ║  window.VideoPlayer.enhance(root)                              ║
   ║                                                                ║
   ║  Wraps every <video data-vp> under `root` in a .vp box and     ║
   ║  adds a small control bar: play/pause, a draggable timeline,   ║
   ║  time readout and a sound toggle. Videos start muted + inline  ║
   ║  (the only way browsers allow autoplay), loop, pause while     ║
   ║  scrolled off-screen and resume when back (unless the visitor  ║
   ║  paused them). prefers-reduced-motion → start paused.          ║
   ║  Looks: css/video-player.css. Used by project-template.html.   ║
   ║  Project CARDS keep their own hover-to-play (project-card.js). ║
   ╚═══════════════════════════════════════════════════════════════╝ */
window.VideoPlayer = (function () {
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const ICON = {
    play:  '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 2.5v11l9-5.5z" fill="currentColor"/></svg>',
    pause: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 2.5h3v11H4zM9 2.5h3v11H9z" fill="currentColor"/></svg>',
    muted: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M2 6h3l4-3v10l-4-3H2z" fill="currentColor"/><path d="M11 6l4 4M15 6l-4 4" stroke="currentColor" stroke-width="1.3" fill="none"/></svg>',
    sound: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M2 6h3l4-3v10l-4-3H2z" fill="currentColor"/><path d="M11 5.5a3.5 3.5 0 0 1 0 5M12.8 3.6a6 6 0 0 1 0 8.8" stroke="currentColor" stroke-width="1.3" fill="none"/></svg>'
  };

  const fmt = s => {
    if (!isFinite(s) || s < 0) s = 0;
    const m = Math.floor(s / 60), r = Math.floor(s % 60);
    return m + ':' + (r < 10 ? '0' : '') + r;
  };

  // one shared observer: pause off-screen videos, resume on return
  let io = null;
  function observer() {
    if (!io) io = new IntersectionObserver(entries => {
      entries.forEach(e => {
        const v = e.target, st = v.__vp;
        if (!st) return;
        st.visible = e.isIntersecting;
        if (e.isIntersecting) { if (!st.userPaused) v.play().catch(() => {}); }
        else if (!v.paused) { st.autoPaused = true; v.pause(); }
      });
    }, { threshold: 0.15 });
    return io;
  }

  function wire(v) {
    if (v.__vp) return;
    v.muted = true; v.loop = true; v.playsInline = true;
    v.removeAttribute('controls');
    v.removeAttribute('autoplay');           // we start it ourselves when visible
    v.setAttribute('playsinline', '');
    v.preload = 'auto';

    const box = document.createElement('div');
    box.className = 'vp is-paused';
    v.parentNode.insertBefore(box, v);
    box.appendChild(v);

    box.insertAdjacentHTML('beforeend', `
      <div class="vp-bar">
        <button type="button" class="vp-btn vp-play" aria-label="Pause video">${ICON.pause}</button>
        <div class="vp-track" role="slider" tabindex="0" aria-label="Video timeline"
             aria-valuemin="0" aria-valuemax="0" aria-valuenow="0" aria-valuetext="0:00">
          <div class="vp-rail"><div class="vp-buf"></div><div class="vp-fill"></div></div>
          <div class="vp-thumb"></div>
        </div>
        <span class="vp-time"><span class="vp-cur">0:00</span> / <span class="vp-dur">0:00</span></span>
        <button type="button" class="vp-btn vp-mute" aria-label="Turn sound on">${ICON.muted}</button>
      </div>`);

    const playBtn = box.querySelector('.vp-play');
    const muteBtn = box.querySelector('.vp-mute');
    const track   = box.querySelector('.vp-track');
    const fill    = box.querySelector('.vp-fill');
    const buf     = box.querySelector('.vp-buf');
    const thumb   = box.querySelector('.vp-thumb');
    const curEl   = box.querySelector('.vp-cur');
    const durEl   = box.querySelector('.vp-dur');

    const st = v.__vp = { userPaused: reduced, autoPaused: false, visible: false, dragging: false, wasPlaying: false };

    // ── progress drawing (rAF while playing, so the bar glides instead of ticking 4×/s)
    function draw() {
      const d = v.duration || 0, t = v.currentTime || 0;
      const f = d ? Math.min(1, t / d) : 0;
      fill.style.transform = `scaleX(${f})`;
      thumb.style.left = (f * 100) + '%';
      curEl.textContent = fmt(t);
      track.setAttribute('aria-valuenow', Math.round(t));
      track.setAttribute('aria-valuetext', fmt(t) + ' of ' + fmt(d));
    }
    let raf = 0;
    function loop() { draw(); raf = v.paused ? 0 : requestAnimationFrame(loop); }

    function syncState() {
      const p = v.paused;
      box.classList.toggle('is-paused', p);
      playBtn.innerHTML = p ? ICON.play : ICON.pause;
      playBtn.setAttribute('aria-label', p ? 'Play video' : 'Pause video');
      if (!p && !raf) raf = requestAnimationFrame(loop);
      draw();
    }
    v.addEventListener('play', syncState);
    v.addEventListener('pause', syncState);
    v.addEventListener('seeked', draw);
    v.addEventListener('loadedmetadata', () => {
      durEl.textContent = fmt(v.duration);
      track.setAttribute('aria-valuemax', Math.round(v.duration || 0));
      draw();
    });
    v.addEventListener('progress', () => {
      const d = v.duration; if (!d || !v.buffered.length) return;
      buf.style.transform = `scaleX(${Math.min(1, v.buffered.end(v.buffered.length - 1) / d)})`;
    });
    v.addEventListener('volumechange', () => {
      muteBtn.innerHTML = v.muted ? ICON.muted : ICON.sound;
      muteBtn.setAttribute('aria-label', v.muted ? 'Turn sound on' : 'Mute sound');
    });

    function toggle() {
      if (v.paused) { st.userPaused = false; v.play().catch(() => {}); }
      else { st.userPaused = true; v.pause(); }
    }
    playBtn.addEventListener('click', e => { e.stopPropagation(); toggle(); });
    muteBtn.addEventListener('click', e => { e.stopPropagation(); v.muted = !v.muted; });

    // clicking the picture itself also toggles (mouse only — on touch, a tap
    // just reveals the controls so scrolling past doesn't stop the video)
    v.addEventListener('click', () => {
      if (matchMedia('(hover: hover)').matches) toggle();
      else box.classList.add('show-bar');
    });

    // ── dragging the timeline (mouse, pen and touch via pointer events)
    function seekTo(clientX) {
      const r = track.getBoundingClientRect();
      const f = Math.min(1, Math.max(0, (clientX - r.left) / r.width));
      if (v.duration) { v.currentTime = f * v.duration; draw(); }
    }
    track.addEventListener('pointerdown', e => {
      if (e.button !== 0) return;
      e.preventDefault();
      track.setPointerCapture(e.pointerId);
      st.dragging = true; st.wasPlaying = !v.paused;
      box.classList.add('is-dragging');
      if (st.wasPlaying) v.pause();
      seekTo(e.clientX);
    });
    track.addEventListener('pointermove', e => { if (st.dragging) seekTo(e.clientX); });
    const endDrag = e => {
      if (!st.dragging) return;
      st.dragging = false;
      box.classList.remove('is-dragging');
      try { track.releasePointerCapture(e.pointerId); } catch (_) {}
      if (st.wasPlaying) v.play().catch(() => {});
    };
    track.addEventListener('pointerup', endDrag);
    track.addEventListener('pointercancel', endDrag);

    // keyboard: ←/→ 5s, Home/End, space toggles
    track.addEventListener('keydown', e => {
      const d = v.duration || 0; let t = v.currentTime;
      if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') t -= 5;
      else if (e.key === 'ArrowRight' || e.key === 'ArrowUp') t += 5;
      else if (e.key === 'Home') t = 0;
      else if (e.key === 'End') t = d;
      else if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); toggle(); return; }
      else return;
      e.preventDefault();
      v.currentTime = Math.min(d, Math.max(0, t)); draw();
    });

    // custom cursor label ("Play"/"Pause") over the picture
    const lbl = document.querySelector('.cur-label');
    if (lbl) {
      v.addEventListener('mousemove', () => { lbl.textContent = v.paused ? 'Play' : 'Pause'; lbl.classList.add('show'); });
      v.addEventListener('mouseleave', () => lbl.classList.remove('show'));
    }

    // tap-outside hides the touch control bar again after a while
    let hideT = 0;
    box.addEventListener('pointerdown', e => {
      if (e.pointerType !== 'mouse') {
        box.classList.add('show-bar');
        clearTimeout(hideT);
        hideT = setTimeout(() => { if (!v.paused && !st.dragging) box.classList.remove('show-bar'); }, 3000);
      }
    });

    syncState();
    observer().observe(v);
  }

  function enhance(root) {
    (root || document).querySelectorAll('video[data-vp]').forEach(wire);
  }

  return { enhance };
})();
