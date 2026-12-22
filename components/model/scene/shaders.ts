/**
 * The shaders of the model. Everything is lit the same way: one sun (or moon)
 * with a soft shadow, light from the sky and from the ground, haze with
 * distance and one gentle tone curve.
 */
/** Below this many pixels (length, width and height together) a house is left
 * out, and from this many it stands whole. */
export const HOUSE_GONE = 2.2;
export const HOUSE_WHOLE = 3.6;

export const common = /* glsl */ `
precision highp float;
uniform vec3 uSun, uSunColor, uSky, uGround, uHaze;
uniform float uNight, uTime, uHazeFrom, uHazeTo;
uniform vec4 uSeason; // spring, summer, autumn, winter
uniform vec4 uLod; // the eye; the width of a pixel a kilometre away, or (below zero) everywhere
uniform float uTreeShare;
uniform float uTreeSize; // how many of the trees are drawn from this far
vec3 seasonal(vec3 a, vec3 b, vec3 c, vec3 d) {
  return a * uSeason.x + b * uSeason.y + c * uSeason.z + d * uSeason.w;
}
float hash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}
`;

export const lit = /* glsl */ `
uniform highp sampler2DShadow uShadow;
uniform mat4 uShadowMatrix;
uniform float uShadowTexel, uShadowBias;
float shadowAt(vec3 world, float slope) {
  vec3 p = (uShadowMatrix * vec4(world, 1.0)).xyz;
  if (any(lessThan(p, vec3(0.0))) || any(greaterThan(p, vec3(1.0)))) return 1.0;
  p.z -= uShadowBias * (1.0 + 2.0 * slope);
  float s = 0.0, r = uShadowTexel * 1.1;
  s += texture(uShadow, p);
  s += texture(uShadow, p + vec3(r, r * 0.4, 0.0));
  s += texture(uShadow, p + vec3(-r, -r * 0.4, 0.0));
  s += texture(uShadow, p + vec3(-r * 0.4, r, 0.0));
  s += texture(uShadow, p + vec3(r * 0.4, -r, 0.0));
  return s * 0.2;
}
vec3 light(vec3 albedo, vec3 n, vec3 world, float open) {
  float facing = dot(n, uSun);
  float direct = max(facing, 0.0);
  if (direct > 0.0) direct *= shadowAt(world, 1.0 - facing);
  vec3 around = mix(uGround, uSky, n.y * 0.5 + 0.5) * open;
  return albedo * (uSunColor * direct * mix(1.0, open, 0.35) + around);
}
vec3 finish(vec3 color, float distance) {
  color = mix(color, uHaze * 1.05, smoothstep(uHazeFrom, uHazeTo, distance) * 0.72);
  // a filmic curve: soft in the lights, a little firmer in the shadows
  color *= 0.56;
  color = color * (2.51 * color + 0.03) / (color * (2.43 * color + 0.59) + 0.14);
  float grey = dot(color, vec3(0.3, 0.59, 0.11));
  color = mix(vec3(grey), color, 1.04);
  return pow(clamp(color, 0.0, 1.0), vec3(1.0 / 2.2));
}
`;

export const terrainVertex = /* glsl */ `
${common}
out vec3 vWorld;
out float vHeight;
attribute float metres;
void main() {
  vWorld = position;
  vHeight = metres;
  gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0);
}
`;

export const terrainFragment = /* glsl */ `
${common}
${lit}
in vec3 vWorld;
in float vHeight;
out vec4 outColor;
uniform sampler2D uWater, uLand, uRoads, uBuilt, uNormals;
uniform vec2 uSize;
uniform float uGlow;
float landAt(vec2 uv, float part) {
  // three maps under one another in one picture
  return texture(uLand, vec2(uv.x, (clamp(uv.y, 0.002, 0.998) + part) / 3.0)).r;
}
float edge(float field, float width) {
  float w = max(fwidth(field), width);
  return smoothstep(0.5 - w, 0.5 + w, field);
}
float ripple(vec2 p) {
  return sin(p.x * 210.0 + uTime * 0.9 + sin(p.y * 90.0 + uTime * 0.4)) * 0.5
    + sin(p.y * 260.0 - uTime * 0.7 + sin(p.x * 130.0)) * 0.5;
}
void main() {
  vec2 uv = vWorld.xz / uSize + 0.5;
  vec4 packed_ = texture(uNormals, uv);
  vec3 n = normalize(vec3(packed_.x * 2.0 - 1.0, 0.55, packed_.y * 2.0 - 1.0));
  float distance = length(cameraPosition - vWorld);

  float water = edge(texture(uWater, uv).r, 0.02);
  float wood = edge(landAt(uv, 0.0), 0.05);
  float park = edge(landAt(uv, 1.0), 0.05);
  float farm = edge(landAt(uv, 2.0), 0.05);
  float road = texture(uRoads, uv).r;
  float built = texture(uBuilt, uv).r;

  vec3 paper = seasonal(vec3(0.50, 0.445, 0.33), vec3(0.50, 0.43, 0.31),
    vec3(0.50, 0.40, 0.285), vec3(0.56, 0.59, 0.64));
  vec3 meadow = seasonal(vec3(0.29, 0.41, 0.13), vec3(0.235, 0.335, 0.115),
    vec3(0.42, 0.37, 0.15), vec3(0.60, 0.64, 0.70));
  vec3 forest = seasonal(vec3(0.17, 0.27, 0.09), vec3(0.12, 0.205, 0.075),
    vec3(0.31, 0.19, 0.075), vec3(0.235, 0.225, 0.22));
  // fields: long strips, each a little different, as they are ploughed
  vec2 turned = mat2(0.86, 0.5, -0.5, 0.86) * vWorld.xz;
  vec2 cell = floor(turned * vec2(1.1, 3.1));
  float tone = hash(cell);
  vec3 field = seasonal(
    mix(vec3(0.38, 0.47, 0.18), vec3(0.50, 0.40, 0.26), step(0.45, tone)),
    mix(vec3(0.56, 0.41, 0.17), vec3(0.30, 0.37, 0.14), step(0.45, tone)),
    mix(vec3(0.46, 0.33, 0.20), vec3(0.58, 0.46, 0.24), step(0.5, tone)),
    mix(vec3(0.63, 0.67, 0.73), vec3(0.58, 0.60, 0.64), step(0.6, tone)));
  field *= 0.94 + 0.12 * tone;

  // from afar the streets take on the colour of the roofs above them
  float afar = smoothstep(5.0, 22.0, distance);
  vec3 town = mix(paper * 0.84, seasonal(vec3(0.44, 0.27, 0.18), vec3(0.45, 0.265, 0.175),
    vec3(0.43, 0.25, 0.165), vec3(0.53, 0.43, 0.39)), 0.15 + 0.6 * afar);
  vec3 color = mix(paper, town, smoothstep(0.05, 0.75, built));
  color = mix(color, meadow, park * 0.92);
  color = mix(color, field, farm);
  // snow lies between the bare trees, which from afar melt into one tone
  color = mix(color, mix(forest, vec3(0.44, 0.48, 0.54), uSeason.w * (0.35 + 0.4 * afar)), wood);
  color *= 0.97 + 0.06 * hash(floor(vWorld.xz * 160.0));
  float roadShown = smoothstep(0.12, 0.5, road);
  color = mix(color, seasonal(vec3(0.80, 0.74, 0.62), vec3(0.82, 0.75, 0.61),
    vec3(0.78, 0.70, 0.58), vec3(0.50, 0.49, 0.49)), roadShown * mix(0.72, 0.5, afar));
  color *= 1.0 - 0.7 * uNight * roadShown;

  // contour lines every 20 metres: this is still a map
  float level = vHeight / 20.0;
  float line = abs(fract(level - 0.5) - 0.5) / max(fwidth(level), 1e-4);
  float contour = (1.0 - smoothstep(0.4, 1.3, line)) * (1.0 - smoothstep(0.25, 0.6, fwidth(level)));
  color *= 1.0 - 0.17 * contour * (1.0 - water) * (1.0 - 0.7 * built);

  float open = 1.0 - 0.38 * smoothstep(0.1, 0.9, built);
  // the low sun of winter draws long shadows: from afar they would be a blur
  float hush = uSeason.w * afar * (1.0 - uNight);
  n = normalize(mix(n, vec3(0.0, 1.0, 0.0), 0.35 * hush));
  vec3 shaded = light(color, n, vWorld, open);
  shaded = mix(shaded, color * (uSunColor * max(n.y * uSun.y, 0.0) * 0.8 + uSky), 0.45 * hush) * (1.0 + 0.22 * hush);
  // lamps along the streets: a warm ribbon close by, a glow from afar
  float core = smoothstep(0.35, 1.0, road);
  shaded += mix(vec3(1.0, 0.56, 0.24), vec3(1.0, 0.44, 0.12), afar) * uNight * core * core * mix(0.17, 0.95, afar);
  shaded += vec3(1.0, 0.46, 0.17) * uNight * smoothstep(0.1, 1.0, built) * mix(0.03, 0.16, afar);

  // the river: deep in the middle, lighter at the banks, and it moves
  float depth = smoothstep(0.5, 0.95, texture(uWater, uv).r);
  float near = 1.0 - smoothstep(6.0, 24.0, distance);
  float wave = ripple(vWorld.xz);
  float wave2 = ripple(vWorld.xz + 0.0025);
  vec3 wn = normalize(vec3((wave - wave2) * 0.10 * (0.25 + near), 1.0, wave * 0.05 * (0.25 + near)));
  vec3 view = normalize(cameraPosition - vWorld);
  float fresnel = 0.06 + 0.6 * pow(1.0 - max(dot(view, wn), 0.0), 3.0);
  vec3 deep = mix(vec3(0.055, 0.235, 0.27), vec3(0.018, 0.115, 0.155), depth);
  float shadow = shadowAt(vWorld, 0.0);
  vec3 river = deep * (uSunColor * 0.42 * max(uSun.y, 0.25) * (0.45 + 0.55 * shadow) + uSky * 0.9);
  river = mix(river, uHaze * (1.0 - 0.45 * uNight), fresnel);
  vec3 halfway = normalize(view + uSun);
  river += uSunColor * shadow * (pow(max(dot(wn, halfway), 0.0), 180.0) * 0.9
    + pow(max(dot(wn, halfway), 0.0), 24.0) * 0.07);
  river += (0.012 + 0.02 * wave * near) * uSky;
  float bank = water * (1.0 - smoothstep(0.5, 0.66, texture(uWater, uv).r));
  river += bank * 0.10 * (uSky + uSunColor * 0.3);
  // lamps of the city on the water
  river += uNight * vec3(1.0, 0.56, 0.22) * smoothstep(0.05, 0.5, built) * 0.16 * (0.6 + 0.4 * wave);
  shaded = mix(shaded, river, water);

  outColor = vec4(finish(shaded, distance), 1.0);
}
`;

/** The cut sides of the piece of land: layers of earth under the grass. */
export const sideFragment = /* glsl */ `
${common}
${lit}
in vec3 vWorld;
in float vHeight;
out vec4 outColor;
void main() {
  vec3 n = normalize(cross(dFdx(vWorld), dFdy(vWorld)));
  float below = vHeight;
  float along = vWorld.x + vWorld.z;
  float wobble = sin(along * 2.1) * 0.018 + sin(along * 5.7 + 1.0) * 0.008;
  float d = below + wobble;
  vec3 color = vec3(0.30, 0.235, 0.15);
  color = mix(color, vec3(0.46, 0.34, 0.215), smoothstep(0.045, 0.06, d));
  color = mix(color, vec3(0.60, 0.485, 0.33), smoothstep(0.20, 0.215, d));
  color = mix(color, vec3(0.43, 0.335, 0.25), smoothstep(0.42, 0.435, d));
  color = mix(color, vec3(0.53, 0.445, 0.34), smoothstep(0.62, 0.635, d));
  color *= 0.95 + 0.1 * hash(floor(vec2(along * 40.0, d * 90.0)));
  vec3 shaded = light(color, n, vWorld, 0.8);
  outColor = vec4(finish(shaded, length(cameraPosition - vWorld)), 1.0);
}
`;

/** Houses: one box with a gabled or flat roof, placed ninety thousand times. */
export const houseVertex = /* glsl */ `
${common}
attribute vec3 place;
attribute vec4 dims;   // length, width, height, roof height; km
attribute vec4 more;   // cos, sin of the turn, a random number, flat roof
attribute vec3 kind;   // 1 wall, 2 slope, 3 gable; ridge side; unused
out vec3 vWorld;
out vec3 vNormal;
out vec3 vLocal;
out vec4 vMore;
flat out float vKind;
void main() {
  vec3 p = position;
  float roof = dims.w;
  // a house smaller than a pixel sinks into the ground before it is left out
  float pixel = uLod.w > 0.0 ? uLod.w * distance(uLod.xyz, place) : -uLod.w;
  float seen = (dims.x + dims.y + dims.z) / pixel;
  float grown = smoothstep(${HOUSE_GONE.toFixed(1)}, ${HOUSE_WHOLE.toFixed(1)}, seen);
  vec3 local = vec3(p.x * dims.x, 0.0, p.z * dims.y);
  local.y = p.y < 1.5 ? p.y * (dims.z + 0.03) - 0.03 : dims.z + roof;
  local.y = mix(-0.03, local.y, grown);
  vec3 n = normal;
  if (kind.x == 2.0) n = normalize(vec3(0.0, dims.y * 0.5, sign(normal.z) * roof));
  vec2 t = more.xy;
  mat2 turn = mat2(t.x, t.y, -t.y, t.x);
  local.xz = turn * local.xz;
  n.xz = turn * n.xz;
  vWorld = place + local;
  vNormal = n;
  vLocal = vec3(kind.y > 0.5 ? p.z * dims.y : p.x * dims.x, local.y, p.y);
  vMore = vec4(more.z, more.w, dims.z, dims.x);
  vKind = kind.x;
  gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0);
}
`;
export const houseFragment = /* glsl */ `
${common}
${lit}
in vec3 vWorld;
in vec3 vNormal;
in vec3 vLocal;
in vec4 vMore;
flat in float vKind;
out vec4 outColor;
void main() {
  vec3 n = normalize(vNormal);
  float seed = vMore.x, flatRoof = vMore.y;
  float distance = length(cameraPosition - vWorld);
  vec3 wall = mix(vec3(0.80, 0.69, 0.50), vec3(0.86, 0.79, 0.66), fract(seed * 7.0));
  wall = mix(wall, vec3(0.77, 0.58, 0.42), step(0.86, fract(seed * 13.0)));
  wall = mix(wall, mix(vec3(0.76, 0.74, 0.68), vec3(0.85, 0.82, 0.74), seed), flatRoof);
  vec3 color;
  float open = 1.0;
  vec3 glow = vec3(0.0);
  if (vKind == 2.0) {
    // tiles in many tempers of one clay; flat roofs in stone and gravel
    vec3 tile = mix(vec3(0.60, 0.215, 0.105), vec3(0.72, 0.33, 0.17), seed);
    tile = mix(tile, vec3(0.42, 0.20, 0.13), step(0.8, fract(seed * 5.0)));
    tile = mix(tile, vec3(0.30, 0.29, 0.29), step(0.93, fract(seed * 11.0)));
    vec3 slab = mix(vec3(0.60, 0.57, 0.51), vec3(0.73, 0.69, 0.61), seed);
    color = mix(tile, slab, flatRoof);
    color = mix(color, vec3(0.84, 0.86, 0.88), uSeason.w * (0.06 + 0.40 * fract(seed * 17.0)));
  } else {
    color = wall;
    open = mix(0.52, 1.0, clamp(vLocal.z, 0.0, 1.0));
    // windows: rows by storeys; far away they melt into an even tone
    vec2 grid = vec2(vLocal.x / 0.0062, vLocal.y / 0.0068);
    vec2 cell = floor(grid), f = fract(grid);
    float fine = 1.0 - smoothstep(0.25, 0.75, max(fwidth(grid.x), fwidth(grid.y)));
    float pane = step(0.28, f.x) * step(f.x, 0.72) * step(0.25, f.y) * step(f.y, 0.78);
    float litUp = step(0.70, hash(cell + seed * 91.0));
    color *= 1.0 - 0.42 * mix(0.2, pane, fine);
    float awake = step(0.35, fract(seed * 29.0)); // some houses sleep already
    // the street lamps reach the lower storeys only
    float street = exp(-vLocal.y * 95.0) * 0.16;
    glow = mix(vec3(1.0, 0.50, 0.17), vec3(1.0, 0.72, 0.42), fract(seed * 37.0))
      * (mix(1.15 * awake * pow(fract(seed * 53.0), 2.5) + 0.10, pane * litUp * 1.9 * awake, fine) + street) * uNight;
  }
  vec3 shaded = light(color, n, vWorld, open) + glow;
  outColor = vec4(finish(shaded, distance), 1.0);
}
`;

/** Trees: a round crown, its size and colour by the season. */
export const treeVertex = /* glsl */ `
${common}
attribute vec3 place;
attribute vec3 more; // size in km, random number, rank among its neighbours
out vec3 vWorld;
out vec3 vNormal;
out vec2 vMore;
void main() {
  float evergreen = step(0.72, more.y);
  float bare = uSeason.w * (1.0 - evergreen);
  vec3 p = position;
  float turn = more.y * 40.0;
  float bump = 1.0 + 0.24 * sin(turn + p.x * 5.0 + p.z * 4.0) * (0.6 + p.y);
  p *= bump;
  vec3 stretch = mix(vec3(1.0, 1.12, 1.0), vec3(0.72 * (1.25 - p.y), 1.75, 0.72 * (1.25 - p.y)), evergreen);
  // from afar fewer trees stand for all of them, each a little larger
  float size = more.x * uTreeSize * inversesqrt(uTreeShare) * (1.0 - smoothstep(uTreeShare * 1.06 - 0.06, uTreeShare * 1.06, more.z));
  p *= stretch * mix(1.0, 0.72, bare) * size;
  p.y += size * 0.62;
  vWorld = place + p;
  vNormal = normalize(position + vec3(0.0, 0.25, 0.0));
  vMore = vec2(more.y, evergreen);
  gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0);
}
`;
export const treeFragment = /* glsl */ `
${common}
${lit}
in vec3 vWorld;
in vec3 vNormal;
in vec2 vMore;
out vec4 outColor;
void main() {
  vec3 n = normalize(vNormal);
  float seed = fract(vMore.x * 9.0);
  vec3 leaf = seasonal(
    mix(vec3(0.32, 0.47, 0.13), vec3(0.42, 0.52, 0.18), seed),
    mix(vec3(0.15, 0.29, 0.085), vec3(0.27, 0.38, 0.12), seed),
    mix(mix(vec3(0.50, 0.17, 0.05), vec3(0.60, 0.30, 0.07), smoothstep(0.0, 0.4, seed)),
      mix(vec3(0.58, 0.41, 0.10), vec3(0.27, 0.30, 0.09), smoothstep(0.55, 1.0, seed)), step(0.45, seed)),
    mix(vec3(0.22, 0.17, 0.145), vec3(0.34, 0.28, 0.24), seed));
  // some fruit trees blossom in spring
  leaf = mix(leaf, vec3(0.86, 0.68, 0.70), uSeason.x * step(0.9, seed));
  vec3 needle = mix(vec3(0.09, 0.20, 0.11), vec3(0.13, 0.25, 0.13), seed);
  vec3 color = mix(leaf, needle, vMore.y);
  color = mix(color, vec3(0.86, 0.88, 0.90), uSeason.w * smoothstep(0.35, 0.95, n.y) * 0.62);
  float open = 0.55 + 0.45 * clamp(n.y * 0.5 + 0.6, 0.0, 1.0);
  outColor = vec4(finish(light(color, n, vWorld, open), length(cameraPosition - vWorld)), 1.0);
}
`;

/** Landmarks, bridges, boats and the gardens' miniatures. */
export const propVertex = /* glsl */ `
${common}
attribute vec3 tint;
attribute float kind;
out vec3 vWorld;
out vec3 vNormal;
out vec3 vTint;
flat out int vKind;
out float vLantern;
out vec2 vPlot;
out float vCity;
void main() {
  vec4 world = modelMatrix * vec4(position, 1.0);
  vWorld = world.xyz;
  vNormal = mat3(modelMatrix) * normal;
  vTint = tint;
  vKind = int(kind + 0.5);
  // the plots of the gardens (drawn small) are lit by their own lanterns
  float small = step(length(modelMatrix[0].xyz), 0.5);
  vPlot = position.xz;
  vCity = 1.0 - small;
  vLantern = small * exp(-dot(position.xz, position.xz) / 420.0) * smoothstep(-3.0, 0.0, position.y);
  gl_Position = projectionMatrix * viewMatrix * world;
}
`;
export const propFragment = /* glsl */ `
${common}
${lit}
in vec3 vWorld;
in vec3 vNormal;
in vec3 vTint;
flat in int vKind;
in float vLantern;
in vec2 vPlot;
in float vCity;
out vec4 outColor;
// must match Kind in props.ts
void main() {
  vec3 n = normalize(vNormal);
  vec3 color = vTint;
  vec3 glow = vec3(0.0);
  float snow = smoothstep(0.55, 0.9, n.y) * uSeason.w;
  if (vKind == 1) { // leaves
    color = seasonal(color * vec3(1.35, 1.3, 1.1), color, vec3(0.70, 0.40, 0.11) * (0.65 + color.g), vec3(0.36, 0.31, 0.27));
  } else if (vKind == 2) { // grass, mown in stripes, with a little life in it
    color *= vec3(0.80, 0.80, 0.86);
    color *= 0.955 + 0.09 * step(0.5, fract((vPlot.x * 0.8 + vPlot.y * 0.6) * 0.2));
    color *= 0.94 + 0.12 * hash(floor(vPlot * 1.6));
    color = seasonal(color * vec3(1.1, 1.15, 1.0), color, mix(color, vec3(0.50, 0.42, 0.17), 0.5), mix(color, vec3(0.78, 0.80, 0.80), 0.8));
    snow = 0.0;
  } else if (vKind == 3) { // crops
    color = seasonal(mix(color, vec3(0.42, 0.55, 0.18), 0.45), color, mix(color, vec3(0.55, 0.38, 0.14), 0.4), mix(color, vec3(0.30, 0.24, 0.18), 0.72));
  } else if (vKind == 4) { // a lamp or a lit window
    glow = vec3(1.0, 0.62, 0.26) * uNight * 1.7;
  } else if (vKind == 5) { // blossom
    color = seasonal(color, color, mix(color, vec3(0.62, 0.34, 0.12), 0.6), vec3(0.40, 0.34, 0.29));
  } else if (vKind == 6) { // fruit: ripe from summer to autumn
    color = seasonal(vec3(0.88, 0.72, 0.74), color * vec3(0.75, 1.05, 0.8), color, vec3(0.40, 0.34, 0.30));
  } else if (vKind == 7) { // cloth that glows from inside after dark
    glow = color * vec3(1.0, 0.62, 0.30) * uNight * 0.62;
    snow *= 0.35;
  } else if (vKind == 8) { // animals and people's things: no snow on them
    snow = 0.0;
  }
  color *= 1.0 + 0.35 * vCity;
  color = mix(color, vec3(0.80, 0.85, 0.92), snow * 0.78);
  // the city floods its landmarks with light after dark
  glow += color * vec3(1.0, 0.66, 0.34) * vCity * uNight * (0.95 - 0.55 * n.y);
  vec3 shaded = light(color, n, vWorld, 0.92) + glow;
  shaded += color * vec3(1.0, 0.60, 0.28) * vLantern * uNight * (0.55 + 0.45 * n.y) * 1.05;
  outColor = vec4(finish(shaded, length(cameraPosition - vWorld)), 1.0);
}
`;

export const depthFragment = /* glsl */ `
precision highp float;
out vec4 outColor;
void main() { outColor = vec4(1.0); }
`;

/** The soft shadow of the whole piece of land on the table under it. */
export const tableFragment = /* glsl */ `
${common}
in vec3 vWorld;
out vec4 outColor;
uniform vec2 uSize;
void main() {
  vec2 q = abs(vWorld.xz - vec2(0.5, 0.7)) - uSize * 0.5;
  float d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0);
  float a = (1.0 - smoothstep(-0.6, 5.0, d));
  outColor = vec4(vec3(0.10, 0.075, 0.06) * a * a * 0.42, a * a * 0.42);
}
`;
