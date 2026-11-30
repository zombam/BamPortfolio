/* ═══════════════════════════════════════════════════════════════════
   MICROBIAL CORE — the organism + connecting-line engine from option 4,
   factored out so every "microbial family" background (the original,
   plus the 4 gradient/readability variants below) draws the exact same
   liked mechanic instead of a re-implementation each time.

   Also holds the shared TEXT-SAFETY approach: `TEXT_FN` is a GLSL
   function, `textKeep(uv)`, that returns 1 outside any registered
   "no-background" text block and fades to 0 (with a soft feather)
   inside one — used by both this file (to fade organisms/lines under
   text) and a variant's own gradient shader (to calm itself under text
   too). `textRects()` reads those blocks' live screen positions (they
   scroll with the page; the canvas doesn't, so this is re-measured on
   scroll/resize, not once).
   ═══════════════════════════════════════════════════════════════════ */
window.MicrobialCore = (function () {
  const TEXT_FN = `
uniform vec4 u_textRects[14]; uniform float u_textCount;
float textKeep(vec2 uv){
  float k = 1.0;
  for (int i = 0; i < 14; i++){
    if (float(i) >= u_textCount) break;
    vec4 r = u_textRects[i];
    float fx = smoothstep(r.x-0.012, r.x, uv.x) * (1.0 - smoothstep(r.z, r.z+0.012, uv.x));
    float fy = smoothstep(r.y-0.012, r.y, uv.y) * (1.0 - smoothstep(r.w, r.w+0.012, uv.y));
    k = min(k, 1.0 - fx*fy);
  }
  return k;
}`;

  // reads .bg-sensitive elements' live viewport rects into a flat [x0,y0,x1,y1]*14
  // array in the same uv space as the shader (0..1, y=1 top — matches u_mouse).
  // Measures the RENDERED TEXT ITSELF via a Range, not el.getBoundingClientRect() —
  // an element's own box can end up wider than its text — and a Range over its
  // contents is immune to that: it always tightly wraps the glyphs.
  //
  // A 2-line heading (e.g. "Featured" / "works", very different widths) needs its
  // OWN line measured separately: one rect for the whole element would be sized to
  // the WIDER line but stretched across BOTH lines' height, so under the shorter
  // line the effect would cover empty space next to it with no text there at all —
  // exactly the "box stretches to the right" bug. So any direct <span>/.ln children
  // are measured individually instead of the parent as one block.
  function textRects(selector, pad, max) {
    max = max || 14; pad = pad != null ? pad : 0.006;
    const out = new Float32Array(max * 4);
    let n = 0;
    const addRect = target => {
      if (n >= max) return;
      let r;
      try { const range = document.createRange(); range.selectNodeContents(target); r = range.getBoundingClientRect(); }
      catch (e) { r = target.getBoundingClientRect(); }
      if (!r || r.width <= 0 || r.height <= 0) return;
      out[n*4]   = r.left / innerWidth - pad;
      out[n*4+1] = 1 - r.bottom / innerHeight - pad;
      out[n*4+2] = r.right / innerWidth + pad;
      out[n*4+3] = 1 - r.top / innerHeight + pad;
      n++;
    };
    document.querySelectorAll(selector).forEach(el => {
      const lines = el.querySelectorAll(':scope > span, :scope > .ln');
      if (lines.length > 1) lines.forEach(addRect);
      else addRect(el);
    });
    return { rects: out, count: n };
  }

  // exported so a custom point-renderer (e.g. bokeh.js) can build its own vertex
  // shader that still places organisms identically to build()'s line renderer.
  const ORG_FN = `
vec2 organismPosAsp(vec2 id, vec2 gridN, float depth, float asp, out float warmth){
  vec2 c = (id + 0.5) / gridN;
  vec2 cAsp = vec2(c.x*asp, c.y) + (hash22(id+41.3)-0.5) * 0.012;
  float ph = hash21(id) * 6.2831853;
  float jAmp = mix(0.034, 0.007, depth);
  float jSpd = mix(2.0, 0.35, depth);
  vec2 wob = vec2(sin(u_time*jSpd + ph), cos(u_time*jSpd*0.8 + ph*1.7)) * jAmp;
  vec2 pAsp = cAsp + wob;
  vec2 mAsp = vec2(u_mouse.x*asp, u_mouse.y);
  float d = distance(pAsp, mAsp);
  warmth = smoothstep(0.34, 0.0, d);
  vec2 dir = (d > 1e-5) ? (mAsp - pAsp)/d : vec2(0.0);
  pAsp += dir * warmth * 0.045;
  return pAsp;
}`;

  function build(S) {
    const gl = S.gl;
    const GX = 26, GY = 16;

    const LN_VS = S.COMMON + TEXT_FN + ORG_FN + `
uniform vec2 u_gridN; uniform float u_depth; uniform vec2 u_dir; uniform vec2 u_dims;
out float v_alpha;
void main(){
  float asp = u_res.x/u_res.y;
  float vid = float(gl_VertexID);
  float pairIndex = floor(vid*0.5);
  float isTo = mod(vid, 2.0);
  float col = mod(pairIndex, u_dims.x);
  float row = floor(pairIndex/u_dims.x);
  vec2 idA = vec2(col, row);
  vec2 idB = idA + u_dir;
  float wA, wB;
  vec2 posA = organismPosAsp(idA, u_gridN, u_depth, asp, wA);
  vec2 posB = organismPosAsp(idB, u_gridN, u_depth, asp, wB);
  float d = distance(posA, posB);
  float nearT = mix(0.075, 0.16, u_depth);
  float farT  = nearT*2.0;
  float alpha = smoothstep(farT, nearT, d) * mix(0.10, 0.85, u_depth);
  alpha += max(wA,wB) * 0.55;
  vec2 mine = (isTo > 0.5) ? posB : posA;
  vec2 uv = mine/vec2(asp,1.0);
  float keep = min(textKeep(uv), textKeep((isTo > 0.5 ? posA : posB)/vec2(asp,1.0)));
  v_alpha = clamp(alpha, 0.0, 1.0) * keep;
  gl_Position = vec4(uv*2.0-1.0, 0.0, 1.0);
}`;
    const LN_FS = S.COMMON + `
in float v_alpha; out vec4 o;
void main(){
  if (v_alpha < 0.01) discard;
  vec3 col = mix(u_lilac, vec3(0.19,0.20,0.27), u_p2);   // muted slate at night, not bright periwinkle — a web of vivid lines over black reads as clutter, not atmosphere
  vec3 accentTint = mix(u_accent, vec3(0.19,0.20,0.27), 0.55*u_p2);   // this page's own accent colour, not a hardcoded blue — dimmed toward night's slate
  col = mix(col, accentTint, 0.15);
  o = vec4(col, v_alpha * mix(0.75, 0.34, u_p2));
}`;

    const progLN = S.program(LN_VS, LN_FS);

    function setTextUniform(p, rects, count) {
      const loc = gl.getUniformLocation(p, 'u_textRects');
      if (loc) gl.uniform4fv(loc, rects);
      S.set(p, 'u_textCount', count);
    }
    const commonUniforms = p => {
      S.set(p, 'u_res', [S.W, S.H]); S.set(p, 'u_time', S.time); S.set(p, 'u_mouse', [S.mouse.x, S.mouse.y]);
      S.set(p, 'u_p1', S.p1); S.set(p, 'u_p2', S.p2);
      S.set(p, 'u_ground', S.pal.ground); S.set(p, 'u_sky', S.pal.sky);
      S.set(p, 'u_lilac', S.pal.lilac); S.set(p, 'u_overlap', S.pal.overlap);
      S.set(p, 'u_accent', S.pal.accent);
    };
    const norm = textRects => ({
      rects: (textRects && textRects.rects) || new Float32Array(32),
      count: (textRects && textRects.count) || 0
    });

    function drawLines(depth, textRects) {
      const { rects, count } = norm(textRects);
      gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      gl.bindVertexArray(null);
      gl.useProgram(progLN); commonUniforms(progLN); setTextUniform(progLN, rects, count);
      S.set(progLN, 'u_gridN', [GX, GY]); S.set(progLN, 'u_depth', depth);
      S.set(progLN, 'u_dir', [1, 0]); S.set(progLN, 'u_dims', [GX - 1, GY]);
      gl.drawArrays(gl.LINES, 0, (GX - 1) * GY * 2);
      S.set(progLN, 'u_dir', [0, 1]); S.set(progLN, 'u_dims', [GX, GY - 1]);
      gl.drawArrays(gl.LINES, 0, GX * (GY - 1) * 2);
      gl.disable(gl.BLEND);
    }
    return { GX, GY, drawLines };
  }

  return { build, textRects, TEXT_FN, ORG_FN, GX: 26, GY: 16 };
})();
