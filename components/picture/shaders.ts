/** The printing press of the picture map: flat inks on the ground, drawings
 * standing on it. Colours are the inks of app/styles/base.css. */

const inks = /* glsl */ `
const vec3 INK = vec3(.118, .165, .471);
const vec3 LEAF = vec3(.122, .541, .298);
const vec3 SKY = vec3(.486, .769, .925);
const vec3 YOLK = vec3(1., .773, .192);
`;

/** Night and season, the same on the ground and on the drawings. */
const light = /* glsl */ `
uniform float night;
uniform vec3 tint;
vec3 lit(vec3 c, float keep) {
  float grey = dot(c, vec3(.3, .59, .11));
  vec3 dark = mix(vec3(grey), c, .8) * vec3(.19, .27, .66) + vec3(.02, .03, .12);
  return mix(c * tint, dark, night * keep);
}
`;

export const groundVertex = /* glsl */ `#version 300 es
void main() {
  vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
  gl_Position = vec4(p * 2. - 1., .9999, 1.);
}`;

export const groundFragment = (gardens: number) => /* glsl */ `#version 300 es
precision highp float;
precision highp sampler2D;
uniform sampler2D shapes;
uniform vec3 view;
uniform vec2 stage;
uniform float ratio, time, grow;
uniform vec4 season; // spring, summer, autumn, winter
uniform vec3 gardens[${gardens}];
out vec4 colour;
${inks}${light}
const vec2 LAND = vec2(22.9, 16.7 * .92);

/** One of the five layers, in kilometres inside its edge. */
float inside(vec2 p, float layer, float reach) {
  vec2 uv = clamp(p / LAND + .5, vec2(.002, .004), vec2(.998, .996));
  uv.y = (uv.y + layer) / 5.;
  return (texture(shapes, uv).r - .502) * 2. * reach;
}
float hash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}
/** Short brush strokes in rows, drifting. */
float strokes(vec2 p, float size, float px, float speed) {
  p /= size;
  float row = floor(p.y);
  p.x += time * speed * (.6 + .4 * hash(vec2(row, 7.))) + hash(vec2(row, 3.)) * 9.;
  float cell = floor(p.x / 2.2);
  vec2 q = vec2(mod(p.x, 2.2) - 1.1, fract(p.y) - .5);
  float on = step(.45, hash(vec2(cell, row)));
  float reach = .34 + .34 * hash(vec2(row, cell));
  float wave = q.y - .13 * cos(q.x * 6.2);
  float d = max(abs(wave) - .075, abs(q.x) - reach);
  return on * (1. - smoothstep(-px / size, px / size, d));
}

void main() {
  vec2 at = vec2(gl_FragCoord.x, stage.y * ratio - gl_FragCoord.y) / ratio;
  vec2 p = view.xy + (at - stage * .5) / view.z;
  float px = .7 / view.z;
  float soft = max(px, .008);
#define CUT(d) smoothstep(-soft, soft, d)
  // the edges are cut by hand, not by a machine
  vec2 hand = p + .018 * vec2(sin(p.y * 9.), sin(p.x * 8.3));
  float river = inside(hand, 0., .22);
  float woods = inside(hand, 1., .22);
  float fields = inside(hand, 2., .22);
  float town = inside(hand, 3., .22);
  float streets = inside(p, 4., .09);

  // past the edge of the data only meadows and the river go on
  vec2 beyond = max(abs(p + .28 * vec2(sin(p.y * 1.7), sin(p.x * 2.1) + .5 * sin(p.x * 4.7))) - LAND * .5 + .42, 0.);
  float past = (beyond.x + beyond.y) * 1.4;
  woods -= past;
  fields -= past;
  town -= past * 2.;
  streets -= past * 3.;

  vec3 meadow = vec3(.68, .855, .365);
  meadow = mix(meadow, vec3(.74, .885, .40), season.x);
  meadow = mix(meadow, vec3(.835, .80, .36), season.z);
  meadow = mix(meadow, vec3(.905, .95, .975), season.w);
  vec3 c = meadow;

  // tufts of grass
  float tuft = strokes(p + 20., .16, px, 0.);
  c = mix(c, mix(LEAF, INK, season.w * .3), tuft * .16 * (1. - season.w * .5));

  // fields: two inks in ploughed stripes, each patch its own way
  vec2 bent = p + .16 * vec2(sin(p.y * 2.3 + p.x), sin(p.x * 1.9 - p.y * .7));
  bent = vec2(bent.x * .96 + bent.y * .28, bent.y * .96 - bent.x * .28);
  vec2 patchId = floor(bent / vec2(.82, .6));
  float turn = hash(patchId) * 3.14;
  float furrow = sin((p.x * cos(turn) + p.y * sin(turn)) * 62.);
  vec3 crop = mix(vec3(1., .872, .42), vec3(1., .82, .30), step(0., furrow));
  crop = mix(crop, mix(vec3(.765, .89, .42), vec3(.71, .86, .37), step(0., furrow)), step(.5, hash(patchId + 5.)));
  crop = mix(crop, mix(vec3(.80, .54, .27), vec3(.72, .46, .24), step(0., furrow)), season.z * .7);
  crop = mix(crop, mix(vec3(.93, .965, .985), vec3(.82, .885, .94), step(0., furrow)), season.w);
  c = mix(c, crop, CUT(fields));

  // the town is paler, with white streets
  vec3 paving = mix(vec3(.90, .945, .70), vec3(.955, .965, .985), season.w);
  paving = mix(paving, vec3(.945, .915, .68), season.z);
  c = mix(c, paving, CUT(town));
  float street = CUT(streets);
  c = mix(c, mix(vec3(1.), vec3(.80, .86, .93), season.w), street * mix(.75, 1., CUT(town)));

  // woods: a dark ink under a lighter one, as if cut from paper
  vec3 deep = mix(vec3(.09, .43, .26), vec3(.10, .47, .27), season.x);
  deep = mix(deep, vec3(.72, .33, .13), season.z);
  deep = mix(deep, vec3(.62, .73, .83), season.w);
  vec3 crown = mix(vec3(.16, .60, .32), vec3(.33, .70, .30), season.x);
  crown = mix(crown, vec3(.90, .53, .16), season.z);
  crown = mix(crown, vec3(.83, .895, .94), season.w);
  c = mix(c, deep, CUT(inside(hand - vec2(.0, .05), 1., .22) - past));
  c = mix(c, crown, CUT(woods));

  // the river: a dark bank on the far side, white strokes that drift
  float bank = inside(hand - vec2(0., .055), 0., .22);
  float open = CUT(river * mix(1.6, 1., grow) - (1. - grow) * .25);
  vec3 water = mix(SKY, vec3(.67, .85, .95), season.w * .7);
  water = mix(vec3(.255, .545, .82), water, CUT(bank));
  float level = log2(view.z / 40.);
  float size = .17 / exp2(floor(level));
  float blend = fract(level);
  float wave = mix(strokes(p, size, px, .22), strokes(p, size * .5, px, .22), smoothstep(.4, .9, blend));
  water = mix(water, vec3(1.), wave * smoothstep(.02, .07, bank) * .92);
  // a white line of foam along the shore
  water = mix(water, vec3(1.), .8 * CUT(.012 + px - abs(river - .035 - .008 * sin(time * .9 + p.x * 9.))) * CUT(bank - .02));
  // roads cross it on bridges
  float deck = smoothstep(-px, px, streets + .012);
  float edge = smoothstep(-px, px, streets + .035);
  c = mix(c, water, open);
  c = mix(c, INK, open * edge * (1. - deck) * .85);
  c = mix(c, vec3(1.), open * deck);

  // a little unevenness of ink on paper
  float grain = hash(floor(gl_FragCoord.xy / max(1., ratio * .75)));
  c *= 1. - .035 * grain;

  vec3 day = c;
  c = lit(c, 1.);
  // at night the gardens light up what is around them
  if (night > .01) {
    float glow = 0.;
    for (int i = 0; i < ${gardens}; i++) {
      vec2 d = (p - gardens[i].xy) / gardens[i].z;
      glow += exp(-dot(d, d) * 2.2);
    }
    c = mix(c, day * vec3(1., .86, .58), night * .72 * min(glow, 1.));
    // moonlight on the water, street lamps in the town
    c += night * open * wave * vec3(.16, .2, .3);
    c += night * street * CUT(town) * vec3(.30, .20, .03);
  }
  colour = vec4(c, 1.);
}`;

export const drawingVertex = /* glsl */ `#version 300 es
precision highp float;
layout(location = 0) in vec4 place; // x, y, width and height in pixels
layout(location = 1) in vec4 box;   // where it lies on its sheet
layout(location = 2) in vec4 look;  // what it is, sway, phase, how grown
layout(location = 3) in vec4 more;  // sheet, mirrored, lean, opacity
uniform vec3 view;
uniform vec2 stage;
uniform float time;
uniform vec4 sheets; // sizes of both
out vec2 uv;
out vec2 lampUv;
flat out vec4 what;
flat out vec2 kind;
flat out vec2 edge;
out float up;
void main() {
  vec2 corner = vec2(gl_VertexID & 1, gl_VertexID >> 1);
  up = corner.y;
  vec2 side = vec2((corner.x - .5) * mix(1., -1., more.y), corner.y);
  float grown = look.w;
  // it shoots up a little too far and settles
  float left = grown - 1.;
  float pop = 1. + left * left * (2.2 * left + 1.2);
  vec2 d = side * place.zw * vec2(mix(.6, 1., min(1., grown * 1.6)), pop);
  float wind = sin(time * 1.15 + look.z + place.x * .9) + .4 * sin(time * 2.3 + look.z * 2.);
  d.x += (wind * look.y + more.z) * corner.y * corner.y * place.w;
  vec2 at = (place.xy - view.xy) * view.z + stage * .5 + vec2(d.x, -d.y);
  vec2 clip = at / stage * 2. - 1.;
  // nearer to the south edge stands in front
  float depth = .5 - place.y * .03;
  gl_Position = vec4(clip.x, -clip.y, depth, 1.);
  vec2 px = box.xy + vec2(corner.x, 1. - corner.y) * box.zw;
  uv = px / mix(sheets.xy, sheets.zw, more.x);
  lampUv = uv;
  // the width of the white edge on the sheet
  edge = (box.z / place.z) * clamp(place.z * .02, 1.6, 4.) / sheets.zw;
  what = vec4(look.x, look.z, more.x, more.w);
  kind = vec2(place.x, place.y);
}`;

export const drawingFragment = /* glsl */ `#version 300 es
precision highp float;
uniform sampler2D town, yard, lamps;
uniform vec4 season;
uniform float time;
in vec2 uv;
in vec2 lampUv;
in float up;
flat in vec4 what;
flat in vec2 kind;
flat in vec2 edge;
out vec4 colour;
${inks}${light}
void main() {
  // both are read, so that the sizes for the far view are always known
  vec4 a = texture(town, uv, -.7), b = texture(yard, uv, -.6);
  vec4 c = what.z > .5 ? b : a;
  if (what.z > .5) { // the gardens are cut out with a white edge
    vec2 e = edge;
    float round = 0.;
    for (int i = 0; i < 12; i++) {
      float turn = float(i) * .5236;
      round = max(round, texture(yard, uv + e * vec2(cos(turn), sin(turn)), -1.).a);
    }
    c = c + vec4(1.) * smoothstep(.35, .75, round) * (1. - c.a);
  }
  float lamp = texture(lamps, lampUv).r;
  if (c.a < .02) discard;
  vec3 o = c.rgb / c.a;
  int is = int(what.x + .5);
  float phase = fract(what.y);
  float green = smoothstep(.03, .16, o.g - max(o.r * .98, o.b));
  float grey = dot(o, vec3(.3, .59, .11));
  if (is == 1 || is == 3) { // trees that lose their leaves; fruit trees
    vec3 fall = mix(vec3(1., .78, .20), vec3(.93, .36, .18), smoothstep(.2, .9, phase)) * (.55 + grey * .85);
    vec3 fresh = is == 3 ? mix(vec3(.98, .70, .80), vec3(1., .93, .95), smoothstep(.3, .62, grey)) : o * vec3(1.18, 1.1, .8);
    vec3 snow = mix(vec3(.64, .74, .87), vec3(.97, .985, 1.), smoothstep(.28, .55, grey));
    o = mix(o, mix(o, fall, season.z) , green);
    o = mix(o, fresh, green * season.x);
    o = mix(o, snow, green * season.w);
  } else if (is == 2) { // evergreens keep their green, with snow on top
    vec3 snow = mix(vec3(.16, .45, .40), vec3(.95, .98, 1.), smoothstep(.40, .56, grey));
    o = mix(o, snow, green * season.w * .9);
  } else if (is == 4) { // houses: snow on the red and green roofs
    float roof = max(smoothstep(.25, .45, o.r - max(o.g, o.b) - .06) * step(o.b, o.g + .12), green) * smoothstep(.35, .55, up);
    o = mix(o, vec3(.96, .975, 1.) * (.82 + .3 * grey), min(1., roof * 1.5) * season.w);
  }
  if (is == 5) o = mix(o, vec3(.94, .97, 1.), green * season.w * .45 * smoothstep(.75, .45, o.b + abs(o.r - .55)));
  vec3 shown = lit(o, is == 5 ? .3 : is == 6 ? .45 : 1.);
  if (is == 4 && night > .01) {
    // behind some windows somebody is at home
    float home = step(.3, fract(sin(dot(floor(lampUv * vec2(150., 60.)) + kind * 7., vec2(12.9, 78.2))) * 43758.5));
    shown = mix(shown, vec3(1., .80, .33), min(1., lamp * 1.7) * night * home);
  }
  colour = vec4(shown, 1.) * c.a * what.w;
}`;
