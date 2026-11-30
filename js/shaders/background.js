/* ═══════════════════════════════════════════════════════════════════
   HOMEPAGE BACKGROUND — the permanent choice (was "Opal" in a set of
   four background-lab experiments; the other three and the switcher
   have been removed).

   A shifting opal sheen — like mother-of-pearl or a soap film — drifts
   across a white/grey base, mapped through the same palette as Haze
   (sky/lilac/mint/peach, receding into violet with depth) via
   `hazeRamp()`. Grainy, soft, never boring while idle.

   Mouse  → the sheen locally shifts colour around the cursor, like
            tilting a soap film or an opal in the light — a real hue
            change where you are, not a flat brightness overlay.
   Scroll → the colour phase advances with how far down the page you
            are (not just with time), so scrolling visibly cycles the
            sheen through the ramp; scrolling fast adds turbulence.
   Black  → settles toward true black by Contact.

   On top: the organism/connecting-line layer from bokeh-core.js
   (unchanged) — chaotic and isolated near the surface, calm and
   connected at depth, melting into a soft out-of-focus glow instead of
   vanishing wherever it crosses `.bg-sensitive` text.
   ═══════════════════════════════════════════════════════════════════ */
BgLab.run({
  id: 'background', scale: 0.9, dprCap: 1.4,
  setup(S) {
    S.progBG = S.program(S.VS_FULL, S.frag(`
out vec4 o;
float fbm(vec2 p){
  float v = 0.0, a = 0.5;
  for (int i = 0; i < 4; i++){ v += a*vnoise(p); p *= 2.05; a *= 0.55; }
  return v;
}
vec2 warp(vec2 p, float t){
  float n1 = fbm(p*1.2 + vec2(0.0, t*0.03));
  float n2 = fbm(p*1.2 + vec2(6.1, t*0.026) + 4.4);
  return p + vec2(n1, n2) * 0.65;
}
vec3 hazeRamp(float x, float depth){
  vec3 c0 = mix(u_sky, vec3(0.62,0.66,0.92), depth);
  vec3 c1 = mix(u_lilac, vec3(0.70,0.62,0.92), depth);
  vec3 c2 = mix(vec3(0.80,0.93,0.90), vec3(0.66,0.72,0.90), depth);
  vec3 c3 = mix(vec3(1.00,0.90,0.82), vec3(0.72,0.66,0.88), depth);
  vec3 c4 = mix(u_overlap, vec3(0.66,0.64,0.94), depth);
  float s = fract(x) * 5.0;
  if (s < 1.0) return mix(c0, c1, s);
  if (s < 2.0) return mix(c1, c2, s-1.0);
  if (s < 3.0) return mix(c2, c3, s-2.0);
  if (s < 4.0) return mix(c3, c4, s-3.0);
  return mix(c4, c0, s-4.0);
}
void main(){
  vec2 uv = gl_FragCoord.xy/u_res;
  float asp = u_res.x/u_res.y;
  vec2 p = vec2(uv.x*asp, uv.y);
  float night = u_p2;
  float depth = clamp(u_p1*0.6 + u_p2*0.4, 0.0, 1.0);

  vec2 mAsp = vec2(u_mouse.x*asp, u_mouse.y);
  float dm = length(p - mAsp);
  float touch = exp(-dm*dm*3.0);

  vec2 w = warp(p*0.85 + u_mouseVel*0.02*touch, u_time + u_shimmer*2.0);
  float hue = fbm(w*1.6) + u_time*0.006 + u_scroll*0.9 + touch*0.35;
  float amt = smoothstep(0.25, 0.75, fbm(w*1.1 + 8.2));

  vec3 col = mix(u_ground, hazeRamp(hue, depth), amt * 0.62 * (1.0 - night));
  col = mix(col, hazeRamp(hue + 0.5, depth), touch * 0.30 * (1.0 - night));

  col = mix(col, vec3(0.0), night);

  float g1 = hash21(gl_FragCoord.xy + fract(u_time)*131.0);
  float g2 = hash21(gl_FragCoord.xy*1.7 + fract(u_time)*77.0 + 9.0);
  col += (g1*0.6 + g2*0.4 - 0.5) * 0.05;

  o = vec4(clamp(col,0.,1.),1.0);
}`));
    S.core = BokehCore.build(S);
  },
  frame(S) {
    const gl = S.gl;
    gl.disable(gl.BLEND);
    S.useCommon(S.progBG); S.drawFull();

    const depth = Math.min(Math.max(S.p1 * 0.6 + S.p2 * 0.4, 0), 1);
    const rects = MicrobialCore.textRects('.bg-sensitive');
    S.core.draw(depth, rects);
  }
});
