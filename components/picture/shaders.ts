/**
 * The painting comes alive here. The first pair redraws the painting for every
 * point of the stage: `guide` says where there is water, where leaves and
 * where a window or a lamp shines at night; `course` says which way the river
 * runs. The paint itself moves, nothing is painted over the city. The second
 * pair draws the few things that travel: boats, birds and smoke.
 */
export const paintingVertex = `#version 300 es
in vec2 corner;
uniform vec2 centre, half_;
out vec2 p;
void main() {
  p = centre + corner * half_;
  gl_Position = vec4(corner.x, -corner.y, 0., 1.);
}`;

const common = `
uniform vec4 plane;
uniform float time, night, wide;
uniform vec3 tint;
uniform vec4 season;
float hash(vec2 p) {
  p = fract(p * vec2(.1031, .11369));
  p += dot(p, p.yx + 19.19);
  return fract(p.x * p.y * 95.4307);
}
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x),
             mix(hash(i + vec2(0, 1)), hash(i + 1.), f.x), f.y);
}
vec3 evening(vec3 c) {
  float grey = dot(c, vec3(.3, .55, .15));
  vec3 blue = mix(vec3(grey), c, .72) * vec3(.2, .31, .5);
  return mix(c * tint, blue, night);
}`;

export const paintingFragment = `#version 300 es
precision highp float;
in vec2 p;
out vec4 colour;
uniform sampler2D painting, guide, course;
${common}
vec2 uv(vec2 p) { return (p - plane.xy) / plane.zw; }
/** The same sharpness everywhere: a graphics card cannot work it out at the
 * edge of a branch, such as the one around the water. */
vec2 across, down;
vec3 paint(vec2 p) { return textureGrad(painting, uv(p), across, down).rgb; }

/** Leaves, grass and roofs take the colours of a season. */
vec3 seasoned(vec3 c, float leaf, vec2 p) {
  float light = dot(c, vec3(.3, .59, .11));
  float grass = smoothstep(.03, .12, c.g - c.b) * smoothstep(-.10, .0, c.g - c.r) * (1. - leaf)
    * smoothstep(.9, 1.7, p.y);
  float roof = smoothstep(.12, .26, c.r - c.g) * smoothstep(.22, .4, c.r);
  float tree = noise(p * 5.5);
  float grove = noise(p * 1.3 + 7.);
  float green = max(leaf, grass * .8);
  vec3 spring = mix(c, c * vec3(1.02, 1.34, .92) + vec3(.0, .015, .0), green);
  float blossom = leaf * smoothstep(.62, .74, tree) * smoothstep(.16, .36, light);
  spring = mix(spring, vec3(.95, .82, .82) * (.45 + light * 1.25), blossom * .8);
  vec3 rust = mix(vec3(1.75, .92, .3), vec3(1.7, 1.25, .34), smoothstep(.3, .7, tree));
  rust = mix(rust, vec3(1.1, 1.02, .6), smoothstep(.55, .8, grove) * .7);
  vec3 autumn = mix(c, light * 1.32 * rust, leaf * .9);
  autumn = mix(autumn, c * vec3(1.12, 1., .78), grass * .5);
  // snow lies on what faces the sky: the lit side of roofs, crowns and lawns
  vec3 white = vec3(.88, .92, .97) * (.56 + light * .74);
  vec3 winter = mix(c, vec3(light) * vec3(.99, .99, 1.02), .42);
  winter = mix(winter, light * vec3(1.28, 1.14, 1.02) + vec3(.05, .05, .06), leaf);
  winter = mix(winter, white, leaf * smoothstep(.24, .5, light) * .85);
  winter = mix(winter, white, grass * .8);
  winter = mix(winter, white, roof * smoothstep(.27, .45, light + noise(p * 7.) * .06) * .85);
  winter = mix(winter, vec3(.93, .93, .94) * (.5 + light * .5), .45 * smoothstep(1.7, .7, p.y));
  return c * season.y + spring * season.x + autumn * season.z + winter * season.w;
}

void main() {
  across = dFdx(uv(p));
  down = dFdy(uv(p));
  vec4 at = texture(guide, uv(p));
  vec4 run = texture(course, uv(p));
  float water = at.r, leaf = at.g;
  float sky = 1. - smoothstep(.45, .78, p.y);

  // wind goes through the trees in waves
  float gust = noise(p * .5 - vec2(time * .16, time * .05));
  vec2 sway = vec2(sin(time * 1.5 + p.x * 4.2 + p.y * 2.1), .45 * sin(time * 1.9 + p.x * 3.1))
    * leaf * (.004 + .017 * gust * gust);

  // the river and the clouds are carried by two copies that take turns
  vec2 flow = (run.rg * 2. - 1.) * smoothstep(.55, 1., water);
  vec2 drift = flow * .2 + vec2(sky * .3, 0.);
  float pace = sky > .01 ? .018 : .15;
  float offset = sky > .01 ? 0. : noise(p * 1.7) * .6;
  float a = fract(time * pace + offset), b = fract(a + .5);
  vec3 c;
  if (water > .5 || sky > .01) {
    vec2 ripple = water * .006 * vec2(sin(p.y * 38. + time * 1.7), cos(p.x * 31. - time * 1.3));
    c = mix(paint(p + ripple - drift * (a - .5)), paint(p + ripple - drift * (b - .5)),
            abs(a * 2. - 1.));
  } else c = paint(p + sway);

  c = seasoned(c, leaf, p);

  // sun on the ripples
  float bright = smoothstep(.34, .62, dot(c, vec3(.33)));
  float wink = noise(p * 13. + flow * -time * .5 + time * .7);
  c += water * bright * smoothstep(.5, .85, wink) * .4 * (1. - night);
  c += water * (noise(p * vec2(3., 9.) + vec2(0., time * .22)) - .5) * .05;

  // shadows of slow clouds over the land
  float cloud = noise(p * .34 + vec2(time * .03, time * .008)) * .65
    + noise(p * .9 + vec2(time * .045, 0.)) * .35;
  c *= 1. + (1. - sky) * (1. - night) * (.09 - .24 * smoothstep(.4, .7, cloud));

  // haze over the hills
  float far = smoothstep(2.1, .7, p.y) * (1. - sky);
  c = mix(c, vec3(.89, .79, .63), far * .3 * noise(vec2(p.x * .5 + time * .035, p.y * 2.)));

  c = evening(c);
  if (night > .01) {
    // homes light up one after another
    vec2 cell = floor(p * 9.);
    float home = smoothstep(hash(cell) * .9, hash(cell) * .9 + .12, night * 1.05);
    float lamp = at.b * home;
    c += lamp * vec3(1., .72, .34) * .95;
    c += run.b * night * vec3(.62, .36, .13) * (1. + .35 * water * sin(p.y * 46. + time * 1.1));
    vec2 starry = p * 14.;
    float star = step(.985, hash(floor(starry) + 3.)) * smoothstep(.3, .0, length(fract(starry) - .5));
    c += (1. - smoothstep(-.6, .5, p.y)) * star * night * (.5 + .3 * sin(time + starry.x));
  }
  colour = vec4(c, 1.);
}`;

export const moverVertex = `#version 300 es
in vec2 corner;
uniform vec2 centre, half_, place, size;
uniform float angle;
out vec2 q, p;
void main() {
  q = corner;
  vec2 d = corner * size;
  float s = sin(angle), k = cos(angle);
  p = place + vec2(d.x * k - d.y * s, d.x * s + d.y * k);
  vec2 e = (p - centre) / half_;
  gl_Position = vec4(e.x, -e.y, 0., 1.);
}`;

/** kind: 0 a boat (sheet 0 or 1) with its wake, 1 a bird, 2 smoke. */
export const moverFragment = `#version 300 es
precision highp float;
in vec2 q, p;
out vec4 colour;
uniform sampler2D boats, guide;
uniform int kind;
uniform float which, beat, alpha;
${common}
void main() {
  if (kind == 0) {
    // the boat fills the upper part of its card, the wake what is behind it
    float open = smoothstep(.45, .7, texture(guide, (p - plane.xy) / plane.zw).r);
    vec2 t = vec2(q.x * 1.9 * .5 + .5, (q.y + 1.) * .5 / .42);
    vec4 boat = texture(boats, vec2((t.x + which) * .5, t.y))
      * step(max(abs(t.x - .5), abs(t.y - .5)), .5);
    float behind = (q.y + .1) / 1.1;
    float edge = abs(abs(q.x) - (.24 + .62 * behind));
    float foam = smoothstep(.16, .0, edge) * smoothstep(0., .1, behind) * smoothstep(1., .1, behind);
    foam += smoothstep(.3, 0., abs(q.x)) * smoothstep(0., .06, behind) * smoothstep(.7, .05, behind) * .7;
    foam *= .55 + .45 * noise(vec2(q.x * 9., q.y * 12. - time * 2.4));
    vec3 c = evening(boat.rgb / max(boat.a, .001));
    c += night * boat.a * vec3(.34, .22, .08) * smoothstep(.5, .1, length(t - .5));
    vec3 white = evening(vec3(.86, .93, .93));
    float f = foam * .5 * (1. - boat.a);
    colour = vec4(c * boat.a + white * f, boat.a + f) * open * alpha;
  } else if (kind == 1) {
    float x = abs(q.x);
    float wing = -beat * .55 * sin(min(x, 1.) * 2.2) + x * x * .28;
    float thick = mix(.17, .015, smoothstep(.0, 1., x));
    float d = abs(q.y - wing) - thick;
    float body = length(q * vec2(5.5, 2.6)) - .8;
    float ink = max(smoothstep(.05, -.03, d) * step(x, .98), smoothstep(.1, -.1, body));
    colour = vec4(evening(vec3(.17, .15, .14)), 1.) * ink * alpha;
  } else {
    float rise = (1. - q.y) * .5;
    float bend = (noise(vec2(rise * 2.2 - time * .22, which * 9.)) - .5) * 1.1 * rise + rise * .35;
    float puff = noise(vec2(q.x * 2.4 - bend * 2., rise * 4.5 - time * .5) + which * 5.);
    float body = smoothstep(.12 + .5 * rise, 0., abs(q.x - bend)) * smoothstep(1., .35, rise)
      * smoothstep(0., .06, rise);
    float a = body * (.35 + .65 * puff) * alpha;
    colour = vec4(evening(vec3(.93, .89, .82)), 1.) * a;
  }
}`;
