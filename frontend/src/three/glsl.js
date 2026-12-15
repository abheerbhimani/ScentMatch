// Shared GLSL. The six family atmospheres (DESIGN.md → Family atmospheres) are written once here and used
// by the homepage world's backdrop and the catalogue's animated background, so a family's light is the
// same wherever it appears. Every atmosphere is a natural light phenomenon, not a decorative gradient.

// Simplex noise: Ian McEwan, Stefan Gustavson (Ashima Arts / stegu), MIT licence.
export const NOISE = /* glsl */ `
vec3 sm_mod289(vec3 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
vec4 sm_mod289(vec4 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
vec4 sm_permute(vec4 x) { return sm_mod289(((x * 34.0) + 10.0) * x); }
vec4 sm_taylorInvSqrt(vec4 r) { return 1.79284291400159 - 0.85373472095314 * r; }
float snoise(vec3 v) {
  const vec2 C = vec2(1.0 / 6.0, 1.0 / 3.0);
  const vec4 D = vec4(0.0, 0.5, 1.0, 2.0);
  vec3 i = floor(v + dot(v, C.yyy));
  vec3 x0 = v - i + dot(i, C.xxx);
  vec3 g = step(x0.yzx, x0.xyz);
  vec3 l = 1.0 - g;
  vec3 i1 = min(g.xyz, l.zxy);
  vec3 i2 = max(g.xyz, l.zxy);
  vec3 x1 = x0 - i1 + C.xxx;
  vec3 x2 = x0 - i2 + C.yyy;
  vec3 x3 = x0 - D.yyy;
  i = sm_mod289(i);
  vec4 p = sm_permute(sm_permute(sm_permute(i.z + vec4(0.0, i1.z, i2.z, 1.0)) + i.y + vec4(0.0, i1.y, i2.y, 1.0)) + i.x + vec4(0.0, i1.x, i2.x, 1.0));
  float n_ = 0.142857142857;
  vec3 ns = n_ * D.wyz - D.xzx;
  vec4 j = p - 49.0 * floor(p * ns.z * ns.z);
  vec4 x_ = floor(j * ns.z);
  vec4 y_ = floor(j - 7.0 * x_);
  vec4 x = x_ * ns.x + ns.yyyy;
  vec4 y = y_ * ns.x + ns.yyyy;
  vec4 h = 1.0 - abs(x) - abs(y);
  vec4 b0 = vec4(x.xy, y.xy);
  vec4 b1 = vec4(x.zw, y.zw);
  vec4 s0 = floor(b0) * 2.0 + 1.0;
  vec4 s1 = floor(b1) * 2.0 + 1.0;
  vec4 sh = -step(h, vec4(0.0));
  vec4 a0 = b0.xzyw + s0.xzyw * sh.xxyy;
  vec4 a1 = b1.xzyw + s1.xzyw * sh.zzww;
  vec3 p0 = vec3(a0.xy, h.x);
  vec3 p1 = vec3(a0.zw, h.y);
  vec3 p2 = vec3(a1.xy, h.z);
  vec3 p3 = vec3(a1.zw, h.w);
  vec4 norm = sm_taylorInvSqrt(vec4(dot(p0, p0), dot(p1, p1), dot(p2, p2), dot(p3, p3)));
  p0 *= norm.x; p1 *= norm.y; p2 *= norm.z; p3 *= norm.w;
  vec4 m = max(0.5 - vec4(dot(x0, x0), dot(x1, x1), dot(x2, x2), dot(x3, x3)), 0.0);
  m = m * m;
  return 105.0 * dot(m * m, vec4(dot(p0, x0), dot(p1, x1), dot(p2, x2), dot(p3, x3)));
}
float fbm3(vec3 p) {
  float a = 0.5, s = 0.0;
  for (int i = 0; i < 4; i++) { s += a * snoise(p); p = p * 2.03 + vec3(1.7, 9.2, 3.1); a *= 0.5; }
  return s;
}
float hash12(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}
vec2 hash22(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973));
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.xx + p3.yz) * p3.zy);
}
// Distance to the nearest of a jittered grid of points (Worley F1).
float worley(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  float d = 8.0;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec2 g = vec2(float(x), float(y));
    vec2 r = g + hash22(i + g) - f;
    d = min(d, dot(r, r));
  }
  return sqrt(d);
}
// Out-of-focus points of light: soft discs on a jittered grid, each light deciding its own presence and size, so
// no disc is ever cut by its cell.
float bokeh(vec2 p, float keep) {
  vec2 i = floor(p), f = fract(p);
  float b = 0.0;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec2 g = vec2(float(x), float(y));
    vec2 id = i + g;
    float h = hash12(id * 1.37 + 0.71);
    if (h < keep) continue;
    float rad = 0.18 + 0.16 * hash12(id + 5.3);
    float d = length(g + hash22(id) - f);
    b = max(b, smoothstep(rad, rad * 0.72, d) * (0.5 + 0.5 * hash12(id + 9.1)));
  }
  return b;
}
// Caustics: light focused by a moving water surface gathers along the ridges of a noise field. Two warped
// layers of ridged noise give the bright, branching network seen on a pool floor.
float caustics(vec2 p, float t) {
  float c = 0.0;
  vec2 q = p;
  float amp = 1.0;
  for (int i = 0; i < 3; i++) {
    float n = snoise(vec3(q, t * 0.32 + float(i) * 5.3));
    c += amp * pow(1.0 - abs(n), 7.0);
    q = q * 1.83 + vec2(n * 0.55, -n * 0.38);
    amp *= 0.55;
  }
  return c;
}
`

// The six atmospheres, each a function of a 2D backdrop coordinate (p, roughly -1..1 across the view),
// time t, and the family's palette (deep, mid, light). They return linear colour before tone mapping.
export const ATMOSPHERES = /* glsl */ `
// Fresh/Citrus: morning sun broken by a canopy. Gaps in the leaves throw soft discs of the sun.
vec3 atmCitrus(vec2 p, float t, vec3 deep, vec3 mid, vec3 light) {
  float canopy = fbm3(vec3(p * 1.15 + vec2(t * 0.012, 0.0), t * 0.03));
  float gaps = smoothstep(0.02, 0.42, canopy);
  float d = worley(p * 3.1 + vec2(t * 0.015, -t * 0.006) + canopy * 0.6);
  float discs = smoothstep(0.46, 0.16, d) * gaps;
  float haze = smoothstep(1.4, -0.2, length(p - vec2(0.45, 0.55)));
  vec3 c = mix(deep, mid, 0.35 + 0.35 * haze);
  c += light * (discs * 0.55 + gaps * 0.08) * (0.4 + 0.6 * haze);
  return c;
}
// Aquatic: caustics through a slow swell, shafts of light falling from the surface above.
vec3 atmAquatic(vec2 p, float t, vec3 deep, vec3 mid, vec3 light) {
  float depth = smoothstep(-1.1, 1.1, p.y);
  float c = caustics(p * 2.2 + vec2(0.0, t * 0.02), t);
  float rays = pow(0.5 + 0.5 * sin(p.x * 5.5 + snoise(vec3(p.x * 1.4, t * 0.08, 0.0)) * 1.6), 5.0) * depth;
  vec3 col = mix(deep, mid, 0.25 + 0.55 * depth);
  col += light * (c * 0.16 * (0.35 + depth) + rays * 0.07);
  return col;
}
// Floral: light through petals and silk. A satin field whose folds catch a soft blush highlight.
vec3 atmFloral(vec2 p, float t, vec3 deep, vec3 mid, vec3 light) {
  vec2 q = p * vec2(1.0, 1.25);
  float w = snoise(vec3(q * 0.7, t * 0.025));
  float h = sin(q.x * 3.1 + q.y * 1.2 + w * 2.2) * 0.5 + 0.18 * snoise(vec3(q * 2.1, t * 0.03));
  vec2 e = vec2(0.01, 0.0);
  float hx = sin((q.x + e.x) * 3.1 + q.y * 1.2 + w * 2.2) * 0.5 - sin(q.x * 3.1 + q.y * 1.2 + w * 2.2) * 0.5;
  float hy = sin(q.x * 3.1 + (q.y + e.x) * 1.2 + w * 2.2) * 0.5 - sin(q.x * 3.1 + q.y * 1.2 + w * 2.2) * 0.5;
  vec3 n = normalize(vec3(-hx / e.x * 0.28, -hy / e.x * 0.28, 1.0));
  vec3 L = normalize(vec3(-0.45, 0.6, 0.65));
  float diff = clamp(dot(n, L), 0.0, 1.0);
  float sheen = pow(clamp(dot(reflect(-L, n), vec3(0.0, 0.0, 1.0)), 0.0, 1.0), 14.0);
  float glow = smoothstep(1.5, 0.0, length(p - vec2(0.15, 0.35)));
  vec3 c = mix(deep, mid, diff * 0.55 * (0.45 + 0.55 * glow));
  c += light * sheen * 0.16 * glow + light * h * 0.015;
  return c;
}
// Woody: low raking beams through dust in a dark workshop.
vec3 atmWoody(vec2 p, float t, vec3 deep, vec3 mid, vec3 light) {
  vec2 dir = normalize(vec2(0.9, -0.44));
  float across = dot(p, vec2(-dir.y, dir.x));
  float along = dot(p, dir);
  float beams = pow(0.5 + 0.5 * sin(across * 3.4 + 0.9 + snoise(vec3(across * 0.8, 0.0, t * 0.04)) * 0.8), 7.0);
  float dust = 0.55 + 0.45 * fbm3(vec3(p * 2.4 + dir * t * 0.05, t * 0.04));
  float source = smoothstep(1.6, -0.6, along + 0.4);
  vec3 c = mix(deep, mid, 0.25 * source);
  c += light * beams * dust * source * 0.22;
  return c;
}
// Amber: the glow inside resin, out-of-focus inclusions and layered depth. The glow sits behind the subject.
uniform vec2 uGlowAt;
vec3 atmAmber(vec2 p, float t, vec3 deep, vec3 mid, vec3 light) {
  float r = length(p - uGlowAt);
  float core = exp(-r * r * 1.7);
  float layers = fbm3(vec3(p * 1.4, t * 0.02)) * 0.5 + 0.5;
  float bok = bokeh(p * 4.0 + vec2(0.0, t * 0.01), 0.7);
  vec3 c = mix(deep, mid, core * (0.55 + 0.45 * layers));
  c += light * (core * core * 0.22 + bok * 0.05 * core);
  return c;
}
// Gourmand: a warm room the colour of cocoa, a caramel glow behind the subject, faint out-of-focus lights and
// the slow folds of something viscous turning in the dark.
vec3 atmGourmand(vec2 p, float t, vec3 deep, vec3 mid, vec3 light) {
  float r = length((p - uGlowAt) * vec2(0.8, 1.0));
  float glow = exp(-r * r * 1.3);
  vec2 q = p * 0.8;
  vec2 warp = vec2(fbm3(vec3(q, t * 0.015)), fbm3(vec3(q + 4.2, t * 0.015)));
  float folds = fbm3(vec3(q + warp * 1.2, t * 0.012)) * 0.5 + 0.5;
  float bok = bokeh(p * 3.2 + vec2(t * 0.006, 0.0), 0.72);
  vec3 c = mix(deep, mid, glow * (0.6 + 0.25 * folds));
  c += light * (glow * glow * 0.12 + bok * 0.035 * (0.3 + glow));
  return c;
}
// The studio before the families: espresso, a warm pool of light directly behind the subject, so light
// passes through the glass and liquid toward the camera the way a product photographer backlights a bottle.
uniform vec3 uPoolAt; // centre x, y in backdrop coordinates, radius
vec3 atmStudio(vec2 p, float t, vec3 deep, vec3 mid, vec3 light) {
  vec2 d = (p - uPoolAt.xy) / vec2(uPoolAt.z * 1.15, uPoolAt.z);
  float pool = exp(-dot(d, d) * 1.4);
  float haze = exp(-dot(d, d) * 0.35);
  return mix(deep, mid, pool * 0.95 + haze * 0.2) + light * pool * pool * 0.42;
}
// Weighted sum of the families, skipping any with no weight (a uniform branch, coherent on the GPU).
uniform float uW[7];
uniform vec3 uDeep[7];
uniform vec3 uMid[7];
uniform vec3 uLight[7];
vec3 atmosphere(vec2 p, float t) {
  vec3 c = vec3(0.0);
  if (uW[0] > 0.001) c += uW[0] * atmCitrus(p, t, uDeep[0], uMid[0], uLight[0]);
  if (uW[1] > 0.001) c += uW[1] * atmAquatic(p, t, uDeep[1], uMid[1], uLight[1]);
  if (uW[2] > 0.001) c += uW[2] * atmFloral(p, t, uDeep[2], uMid[2], uLight[2]);
  if (uW[3] > 0.001) c += uW[3] * atmWoody(p, t, uDeep[3], uMid[3], uLight[3]);
  if (uW[4] > 0.001) c += uW[4] * atmAmber(p, t, uDeep[4], uMid[4], uLight[4]);
  if (uW[5] > 0.001) c += uW[5] * atmGourmand(p, t, uDeep[5], uMid[5], uLight[5]);
  if (uW[6] > 0.001) c += uW[6] * atmStudio(p, t, uDeep[6], uMid[6], uLight[6]);
  return c;
}
`
