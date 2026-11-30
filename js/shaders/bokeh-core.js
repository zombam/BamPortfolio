/* ═══════════════════════════════════════════════════════════════════
   BOKEH CORE — the organism + connecting-line engine from option 4c,
   factored out so all 4 background variants below draw the exact same
   liked mechanic, differing only in what gradient sits behind it.

   Readability (unchanged from 4c): connecting lines fade near
   `.bg-sensitive` text (MicrobialCore's line renderer, reused as-is —
   thin structures should vanish under defocus before a light source
   does); organisms themselves melt from a sharp little core into a
   soft out-of-focus glow instead of disappearing, and keep a small
   permanent halo everywhere so the near-text state reads as more of the
   same effect, not a special case.

   Organism shape (changed): originally a texture of the くB彡 logo's
   twin-lobe cell mark (media/logo/mark-cell.svg via LogoAssets), but its
   crisp branded silhouette read as too sharp/eye-catching against the
   calm gradient — flagged as "too distracting". Replaced with a fully
   procedural abstract blob (a circular smoothstep with a gentle angular
   wobble, no texture, no LogoAssets dependency for this renderer).

   Night-safe colour (new): on the black Contact section a bright white
   bokeh blob behind text would be the most eye-catching thing on the
   page — exactly the "distracting" the user flagged. The defocus blend
   target now depends on u_p2 (how close to full black the page is): a
   near-white blend by day, a dim, desaturated slate blend at night, so
   the glow recedes instead of popping.
   ═══════════════════════════════════════════════════════════════════ */
window.BokehCore = (function () {
  function build(S) {
    const gl = S.gl;
    const core = MicrobialCore.build(S);

    const PT_VS = S.COMMON + MicrobialCore.TEXT_FN + MicrobialCore.ORG_FN + `
uniform vec2 u_gridN; uniform float u_depth, u_dpr;
out float v_warmth; out float v_depth; out float v_tilt; out float v_defocus; out float v_hue;
void main(){
  float asp = u_res.x/u_res.y;
  float id = float(gl_VertexID);
  vec2 gid = vec2(mod(id, u_gridN.x), floor(id/u_gridN.x));
  float warmth;
  vec2 posAsp = organismPosAsp(gid, u_gridN, u_depth, asp, warmth);
  vec2 uv = posAsp / vec2(asp, 1.0);
  gl_Position = vec4(uv*2.0-1.0, 0.0, 1.0);
  float keep = textKeep(uv);
  v_defocus = 1.0 - keep;
  gl_PointSize = u_dpr * mix(15.0, 21.0, u_depth) * (1.0 + warmth*0.5) * mix(1.0, 2.6, v_defocus);
  v_warmth = warmth; v_depth = u_depth;
  v_tilt = (hash21(gid+3.3)-0.5)*0.6;
  v_hue = hash21(gid+8.8);
}`;
    const PT_FS = S.COMMON + `
in float v_warmth; in float v_depth; in float v_tilt; in float v_defocus; in float v_hue;
out vec4 o;
void main(){
  vec2 c0 = gl_PointCoord*2.0 - 1.0;
  float soft = smoothstep(1.0, 0.0, length(c0));
  float haloA = soft*soft * mix(0.16, 0.62, v_defocus) * mix(1.0, 0.55, u_p2);

  // Abstract organism core: a plain soft-edged circle (no texture, no
  // silhouette to read as a shape) — replaces the old logo-shaped sprite,
  // which was too sharp/branded and drew too much attention against the
  // calm gradient. Deliberately featureless so it never competes for
  // attention the way a recognizable mark does.
  float sharpA = smoothstep(0.62, 0.30, length(c0));
  sharpA *= (1.0 - v_defocus*0.94);

  float a = max(sharpA, haloA);
  if (a < 0.02) discard;
  a *= mix(1.0, 0.42, u_p2);   // organisms as a whole go quieter once the page is black — a bright field of shapes there reads as clutter, not atmosphere

  vec3 cool = mix(u_sky, u_lilac, 0.5 + 0.4*(v_hue-0.5));
  vec3 NIGHT_COOL = vec3(0.19, 0.20, 0.27);   // muted slate — GLOW (bright periwinkle) was too vivid against true black
  vec3 col = mix(cool, NIGHT_COOL, u_p2);
  vec3 touchDay = mix(u_accent, vec3(1.0), 0.22);      // this page's own accent colour, lightened for the "glow" feel
  vec3 touchNight = mix(u_accent, NIGHT_COOL, 0.55);   // dimmer & desaturated toward night's slate
  vec3 touchTint = mix(touchDay, touchNight, u_p2);
  col = mix(col, touchTint, v_warmth*0.85 + smoothstep(0.6,1.0,v_depth)*0.12);
  vec3 dayTarget   = mix(u_ground, vec3(1.0), 0.6);
  vec3 nightTarget = mix(u_ground, vec3(0.19,0.20,0.27), 0.4);
  col = mix(col, mix(dayTarget, nightTarget, u_p2), v_defocus*0.5);
  o = vec4(col, a);
}`;
    const progPT = S.program(PT_VS, PT_FS);

    return {
      draw(depth, rects) {
        core.drawLines(depth, rects);

        gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
        gl.bindVertexArray(null);
        gl.useProgram(progPT);
        S.set(progPT, 'u_res', [S.W, S.H]); S.set(progPT, 'u_time', S.time); S.set(progPT, 'u_mouse', [S.mouse.x, S.mouse.y]);
        S.set(progPT, 'u_p1', S.p1); S.set(progPT, 'u_p2', S.p2);
        S.set(progPT, 'u_ground', S.pal.ground); S.set(progPT, 'u_sky', S.pal.sky);
        S.set(progPT, 'u_lilac', S.pal.lilac); S.set(progPT, 'u_overlap', S.pal.overlap);
        S.set(progPT, 'u_accent', S.pal.accent);
        const loc = gl.getUniformLocation(progPT, 'u_textRects');
        if (loc) gl.uniform4fv(loc, rects.rects);
        S.set(progPT, 'u_textCount', rects.count);
        S.set(progPT, 'u_gridN', [MicrobialCore.GX, MicrobialCore.GY]); S.set(progPT, 'u_depth', depth); S.set(progPT, 'u_dpr', S.dpr * S.scale);
        gl.drawArrays(gl.POINTS, 0, MicrobialCore.GX * MicrobialCore.GY);
        gl.disable(gl.BLEND);
      }
    };
  }
  return { build };
})();
