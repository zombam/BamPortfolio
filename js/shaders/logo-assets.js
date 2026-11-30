/* ═══════════════════════════════════════════════════════════════════
   LOGO ASSETS — turns one of the くB彡 mark's SVG pieces (media/logo/)
   into a WebGL texture, so a shader can sample the real silhouette
   instead of an approximation. Rasterizes the SVG's <path> data onto an
   offscreen canvas at a modest size (these are simple flat marks, not
   detailed art) and uploads that as a texture. Cached per (url, size).
   ═══════════════════════════════════════════════════════════════════ */
window.LogoAssets = (function () {
  const cache = {};

  function blankTexture(gl) {                       // used until the real one has loaded
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 0]));
    return t;
  }

  async function loadTexture(gl, url, longEdge) {
    const key = url + '|' + longEdge;
    if (cache[key]) return cache[key];

    const svgText = await fetch(url).then(r => r.text());
    const doc = new DOMParser().parseFromString(svgText, 'image/svg+xml');
    const svgEl = doc.querySelector('svg');
    const vb = (svgEl.getAttribute('viewBox') || '0 0 100 100').trim().split(/[\s,]+/).map(Number);
    const vw = vb[2] || 100, vh = vb[3] || 100;
    const scale = longEdge / Math.max(vw, vh);
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(vw * scale));
    canvas.height = Math.max(1, Math.round(vh * scale));
    const ctx = canvas.getContext('2d');
    ctx.scale(scale, scale);
    ctx.fillStyle = '#fff';
    doc.querySelectorAll('path').forEach(p => { const d = p.getAttribute('d'); if (d) ctx.fill(new Path2D(d)); });

    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, canvas);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

    const result = { tex, aspect: canvas.width / canvas.height };
    cache[key] = result;
    return result;
  }

  return { loadTexture, blankTexture };
})();
