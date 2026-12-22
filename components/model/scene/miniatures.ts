/**
 * The thirteen gardens as miniatures. Each is built from what the atlas says
 * about the garden (lib/gardens.ts, lib/garden-visits.ts): a tipi and a book
 * box in Troja, a yurt in Na Polské, a polytunnel in Prales. They are drawn
 * impressions, not plans, and about seven times larger than life; "About the
 * map" and the garden panel say so.
 *
 * Units: roughly metres, on a round plot of radius PLOT.
 */
import { Builder, Kind, seeded } from './builder';

export const PLOT = 34;
type Garden = {
  b: Builder;
  random: () => number;
};
const TAU = Math.PI * 2;
const WOOD = '#a9794a';
const DARK_WOOD = '#6f4a2c';
const PALE_WOOD = '#cfa671';
const SOIL = '#4b3320';
const GREENS = ['#6f8f35', '#557b2e', '#8aa544', '#42682c', '#7f9a55'];
const SPARKS = ['#c5402f', '#e59a2c', '#8d4a8f', '#e8c546'];
const PATH = '#d6bf95';
const STONE = '#a59c8b';

const pick = <T>(random: () => number, list: readonly T[]) =>
  list[Math.floor(random() * list.length)];

function plot({ b, random }: Garden, grass = '#7d9a43') {
  // turf on a rim of stone; the skirt hides the slope the plot stands on
  b.cone([0, -46, 0], PLOT + 1.4, PLOT + 1.4, 45.4, 48, '#6e5037', Kind.bare, {
    cap: '#c9b08a',
  });
  b.cone([0, -0.7, 0], PLOT, PLOT - 0.4, 0.7, 48, grass, Kind.grass);
  for (let i = 0; i < 26; i++) {
    const [angle, r] = [random() * TAU, Math.sqrt(random()) * (PLOT - 3)];
    b.ball(
      [Math.cos(angle) * r, 0, Math.sin(angle) * r],
      0.5 + random() * 0.4,
      pick(random, GREENS),
      Kind.grass,
      { tall: 0.7 },
    );
  }
}

function path(
  { b }: Garden,
  points: readonly (readonly [number, number])[],
  width = 2.6,
  color = PATH,
) {
  for (let i = 1; i < points.length; i++) {
    const [[x0, z0], [x1, z1]] = [points[i - 1], points[i]];
    const length = Math.hypot(x1 - x0, z1 - z0);
    b.box(
      [(x0 + x1) / 2, 0, (z0 + z1) / 2],
      [length, 0.16, width],
      color,
      Kind.plain,
      -Math.atan2(z1 - z0, x1 - x0),
    );
    b.cone([x1, 0, z1], width / 2, width / 2, 0.16, 12, color);
  }
}

function bed(
  { b, random }: Garden,
  x: number,
  z: number,
  w: number,
  d: number,
  turn = 0,
  { high = 0.9, frame = WOOD, spark = 0.18 } = {},
) {
  b.at(x, 0, z, turn, () => {
    b.box([0, 0, 0], [w, high, d], frame, Kind.plain, 0, PALE_WOOD);
    b.box([0, high - 0.12, 0], [w - 0.5, 0.2, d - 0.5], SOIL, Kind.bare);
    const along = Math.max(2, Math.round(w / 1.25));
    const across = Math.max(1, Math.round(d / 1.25));
    for (let i = 0; i < along; i++) {
      const green = pick(random, GREENS);
      for (let j = 0; j < across; j++) {
        const px = ((i + 0.5) / along - 0.5) * (w - 0.7);
        const pz = ((j + 0.5) / across - 0.5) * (d - 0.7);
        const r = 0.45 + random() * 0.28;
        b.ball([px, high + r * 0.5, pz], r, green, Kind.crop, {
          tall: 0.8 + random() * 0.9,
        });
        if (random() < spark)
          b.ball(
            [px + 0.2, high + r * 1.3, pz + 0.2],
            0.24,
            pick(random, SPARKS),
            Kind.fruit,
          );
      }
    }
  });
}

function tree(
  { b, random }: Garden,
  x: number,
  z: number,
  r: number,
  { fruit = '', leaf = pick(random, GREENS), base = 0 } = {},
) {
  const h = r * 1.15;
  b.cone([x, base, z], r * 0.14, r * 0.09, h * 1.2, 6, DARK_WOOD, Kind.bare);
  const parts = 5;
  for (let i = 0; i < parts; i++) {
    const angle = (i / parts) * TAU + random();
    const off = i === 0 ? 0 : r * 0.5;
    b.ball(
      [
        x + Math.cos(angle) * off,
        base + h + r * (i === 0 ? 0.75 : 0.3 + random() * 0.25),
        z + Math.sin(angle) * off,
      ],
      r * (i === 0 ? 0.72 : 0.58),
      leaf,
      Kind.leaf,
      { detail: 1 },
    );
  }
  if (fruit)
    for (let i = 0; i < 12; i++) {
      const [angle, lift] = [random() * TAU, random()];
      const reach = r * (0.86 + 0.2 * (1 - lift));
      b.ball(
        [
          x + Math.cos(angle) * reach,
          base + h + r * (lift * 0.9),
          z + Math.sin(angle) * reach,
        ],
        r * 0.085 + 0.1,
        fruit,
        Kind.fruit,
      );
    }
}
function spruce({ b }: Garden, x: number, z: number, h: number) {
  b.cone([x, 0, z], h * 0.04, h * 0.03, h * 0.25, 5, DARK_WOOD);
  for (let i = 0; i < 3; i++)
    b.cone(
      [x, h * (0.16 + i * 0.24), z],
      h * (0.27 - i * 0.065),
      0,
      h * 0.4,
      9,
      i === 1 ? '#2f5535' : '#274a30',
    );
}
function shrub(
  { b, random }: Garden,
  x: number,
  z: number,
  r: number,
  berry = '',
) {
  b.ball([x, r * 0.6, z], r, pick(random, GREENS), Kind.leaf, {
    detail: 1,
    tall: 0.85,
  });
  if (berry)
    for (let i = 0; i < 9; i++) {
      const [angle, y] = [random() * TAU, random() * 0.8];
      b.ball(
        [
          x + Math.cos(angle) * r * 0.95,
          r * (0.4 + y),
          z + Math.sin(angle) * r * 0.95,
        ],
        0.24,
        berry,
        Kind.fruit,
      );
    }
}
function flowers(
  { b, random }: Garden,
  x: number,
  z: number,
  spread: number,
  count: number,
  palette: readonly string[],
) {
  for (let i = 0; i < count; i++) {
    const [angle, r] = [random() * TAU, Math.sqrt(random()) * spread];
    const [px, pz] = [x + Math.cos(angle) * r, z + Math.sin(angle) * r];
    b.cone([px, 0, pz], 0.12, 0.05, 1, 3, '#6d8a3d', Kind.leaf);
    b.ball([px, 1.1, pz], 0.34, pick(random, palette), Kind.flower);
  }
}
const COATS = [
  '#3f6b82',
  '#b1502f',
  '#c9973b',
  '#5c7a4a',
  '#7a4d72',
  '#d8cdb8',
];
function person(
  { b, random }: Garden,
  x: number,
  z: number,
  { size = 1, sits = false, base = 0 } = {},
) {
  const coat = pick(random, COATS);
  const legs = sits ? 0.35 : 1;
  b.cone(
    [x, base, z],
    0.32 * size,
    0.3 * size,
    legs * size,
    6,
    '#3d3a44',
    Kind.bare,
  );
  b.cone(
    [x, base + legs * size, z],
    0.44 * size,
    0.24 * size,
    1.05 * size,
    7,
    coat,
    Kind.bare,
  );
  b.ball(
    [x, base + (legs + 1.32) * size, z],
    0.3 * size,
    pick(random, ['#e6b48c', '#c98e66', '#f0c8a4', '#8f5f42']),
    Kind.bare,
    { detail: 1 },
  );
}
function table(g: Garden, x: number, z: number, turn = 0, people = 4) {
  g.b.at(x, 0, z, turn, () => {
    g.b.box([0, 1, 0], [5, 0.2, 1.9], PALE_WOOD);
    for (const side of [-1, 1]) {
      g.b.box([side * 1.9, 0, 0], [0.25, 1, 1.5], DARK_WOOD);
      g.b.box([0, 0.5, side * 1.8], [5, 0.18, 0.6], PALE_WOOD);
    }
    for (let i = 0; i < people; i++)
      person(g, -1.8 + (i >> 1) * 1.8, i % 2 ? 1.8 : -1.8, {
        sits: true,
        base: 0.5,
      });
    g.b.ball([0.4, 1.35, 0], 0.3, '#ffcf7a', Kind.lamp);
  });
}
function compost(
  { b, random }: Garden,
  x: number,
  z: number,
  turn = 0,
  bins = 3,
) {
  b.at(x, 0, z, turn, () => {
    for (let i = 0; i < bins; i++) {
      const px = (i - (bins - 1) / 2) * 2.7;
      for (let row = 0; row < 4; row++)
        for (const side of [-1, 1]) {
          b.box([px, row * 0.5, side * 1.15], [2.4, 0.34, 0.14], WOOD);
          b.box([px + side * 1.15, row * 0.5, 0], [0.14, 0.34, 2.3], WOOD);
        }
      b.box([px, 0, 0], [2.1, 0.8 + random() * 0.8, 2.1], '#5a4128', Kind.bare);
    }
  });
}
function house(
  { b, random }: Garden,
  x: number,
  z: number,
  [w, h, d]: readonly [number, number, number],
  turn: number,
  wall: string,
  { roof = '#a94a2c', pitch = 0.5, storey = 2.6 } = {},
) {
  b.at(x, 0, z, turn, () => {
    b.box([0, -6, 0], [w, h + 6, d], wall);
    if (pitch > 0)
      b.roof([0, h, 0], [w + 0.6, d * pitch, d + 0.8], roof, 0, wall);
    else b.box([0, h, 0], [w + 0.3, 0.5, d + 0.3], roof);
    const floors = Math.max(1, Math.floor(h / storey));
    const columns = Math.max(1, Math.floor(w / 2.3));
    for (let floor = 0; floor < floors; floor++)
      for (let column = 0; column < columns; column++)
        for (const side of [-1, 1])
          b.box(
            [
              ((column + 0.5) / columns - 0.5) * w,
              floor * storey + 0.9,
              (side * d) / 2,
            ],
            [1, 1.3, 0.16],
            '#5d6f7c',
            random() < 0.62 ? Kind.lamp : Kind.bare,
          );
  });
}
function shed({ b }: Garden, x: number, z: number, turn = 0, green = false) {
  b.at(x, 0, z, turn, () => {
    b.box([0, 0, 0], [4.4, 2.8, 3.4], WOOD);
    b.box([0.3, 0, 1.72], [1.3, 2.1, 0.12], DARK_WOOD);
    if (green) {
      b.box([0, 2.8, 0], [5.2, 0.35, 4.2], DARK_WOOD);
      b.box([0, 3.15, 0], [4.9, 0.3, 3.9], '#7f9a45', Kind.grass);
    } else b.roof([0, 2.8, 0], [5.1, 1.5, 4.4], '#8a4a30', 0, WOOD);
  });
}
function fence(
  { b }: Garden,
  points: readonly (readonly [number, number])[],
  color = PALE_WOOD,
) {
  for (let i = 1; i < points.length; i++) {
    const [[x0, z0], [x1, z1]] = [points[i - 1], points[i]];
    const posts = Math.max(1, Math.round(Math.hypot(x1 - x0, z1 - z0) / 2.4));
    for (let p = 0; p <= posts; p++) {
      const t = p / posts;
      b.box(
        [x0 + (x1 - x0) * t, 0, z0 + (z1 - z0) * t],
        [0.25, 1.7, 0.25],
        color,
      );
    }
    for (const y of [0.7, 1.4]) b.beam([x0, y, z0], [x1, y, z1], 0.09, color);
  }
}
function pergola(g: Garden, x: number, z: number, turn = 0, green = true) {
  const { b, random } = g;
  b.at(x, 0, z, turn, () => {
    for (const px of [-3.4, 0, 3.4])
      for (const pz of [-2.4, 2.4]) b.box([px, 0, pz], [0.35, 3.6, 0.35], WOOD);
    for (const pz of [-2.4, 2.4]) b.box([0, 3.6, pz], [8.2, 0.35, 0.3], WOOD);
    for (let i = 0; i < 9; i++)
      b.box([-3.8 + i * 0.95, 3.95, 0], [0.22, 0.25, 6.2], PALE_WOOD);
    if (green)
      for (let i = 0; i < 16; i++)
        b.ball(
          [-3.8 + random() * 7.6, 4.2, -2.8 + random() * 5.6],
          0.7 + random() * 0.4,
          pick(random, GREENS),
          Kind.leaf,
          { tall: 0.55 },
        );
  });
}
/** Small lamps on a string between posts. */
function lanterns(
  { b }: Garden,
  points: readonly (readonly [number, number])[],
  height = 4.4,
) {
  for (const [x, z] of points)
    b.cone([x, 0, z], 0.14, 0.11, height, 5, DARK_WOOD);
  for (let i = 1; i < points.length; i++) {
    const [[x0, z0], [x1, z1]] = [points[i - 1], points[i]];
    const count = Math.round(Math.hypot(x1 - x0, z1 - z0) / 1.7);
    for (let k = 1; k < count; k++) {
      const t = k / count;
      b.ball(
        [
          x0 + (x1 - x0) * t,
          height - 1.1 * 4 * t * (1 - t),
          z0 + (z1 - z0) * t,
        ],
        0.26,
        '#ffd58a',
        Kind.lamp,
      );
    }
  }
}
function firePit({ b }: Garden, x: number, z: number) {
  for (let i = 0; i < 10; i++) {
    const angle = (i / 10) * TAU;
    b.ball(
      [x + Math.cos(angle) * 1.5, 0.25, z + Math.sin(angle) * 1.5],
      0.45,
      STONE,
    );
  }
  for (let i = 0; i < 3; i++)
    b.beam(
      [x + Math.cos(i * 2.1) * 0.9, 0.1, z + Math.sin(i * 2.1) * 0.9],
      [x, 1.3, z],
      0.16,
      DARK_WOOD,
    );
  b.cone([x, 0.2, z], 0.6, 0, 1.6, 6, '#e8842c', Kind.lamp);
  for (let i = 0; i < 5; i++) {
    const angle = (i / 5) * TAU + 0.4;
    b.at(x + Math.cos(angle) * 3.6, 0, z + Math.sin(angle) * 3.6, -angle, () =>
      b.box([0, 0, 0], [0.8, 0.7, 2.2], '#8a6038'),
    );
  }
}
function bookBox({ b }: Garden, x: number, z: number, turn = 0) {
  b.at(x, 0, z, turn, () => {
    b.box([0, 0, 0], [0.5, 1.7, 0.5], DARK_WOOD);
    b.box([0, 1.7, 0], [2.4, 2.8, 1.3], WOOD);
    b.box([0, 1.9, 0.62], [2, 2.4, 0.14], '#54371f', Kind.bare);
    const spines = ['#b8412e', '#2f6470', '#d7a23b', '#e9dfc9', '#6b7f3f'];
    for (let shelf = 0; shelf < 2; shelf++)
      for (let i = 0; i < 6; i++)
        b.box(
          [-0.75 + i * 0.3, 2.05 + shelf * 1.15, 0.72],
          [0.24, 0.85 + (i % 3) * 0.1, 0.2],
          spines[(i + shelf * 2) % spines.length],
          Kind.bare,
        );
    b.roof([0, 4.5, 0], [3, 0.9, 2.1], '#8a4a30', 0, WOOD);
  });
}
function barrel({ b }: Garden, x: number, z: number) {
  b.cone([x, 0, z], 0.8, 0.8, 1.9, 10, '#3f6f86', Kind.plain, {
    cap: '#7fa9b5',
  });
}
function animal(
  { b }: Garden,
  x: number,
  z: number,
  turn: number,
  size: number,
  color: string,
  neck = 0.5,
) {
  b.at(
    x,
    0,
    z,
    turn,
    () => {
      b.ball([0, 1.25, 0], 0.55, color, Kind.bare, {
        detail: 1,
        wide: 1.75,
        tall: 0.95,
      });
      for (const px of [-0.6, 0.6])
        for (const pz of [-0.25, 0.25])
          b.box([px, 0, pz], [0.16, 1.1, 0.16], color, Kind.bare);
      b.beam([0.75, 1.4, 0], [1.15, 1.5 + neck, 0], 0.18, color, Kind.bare);
      b.ball([1.35, 1.55 + neck, 0], 0.24, color, Kind.bare, { wide: 1.6 });
      b.beam([-0.9, 1.5, 0], [-1.15, 0.9, 0], 0.07, '#3a2a20', Kind.bare);
    },
    size,
  );
}
function hen({ b }: Garden, x: number, z: number, turn: number, color: string) {
  b.at(x, 0, z, turn, () => {
    b.ball([0, 0.65, 0], 0.48, color, Kind.bare, { wide: 1.25 });
    b.ball([0.5, 1.15, 0], 0.22, color, Kind.bare);
    b.ball([0.52, 1.4, 0], 0.11, '#c8352a', Kind.bare);
    b.triangle(
      [-0.4, 0.7, 0.15],
      [-0.4, 0.7, -0.15],
      [-0.95, 1.35, 0],
      color,
      Kind.bare,
    );
  });
}

const plans: Record<string, (g: Garden) => void> = {
  /** Hens at large, goats, a shared field in long rows. */
  metrofarm(g) {
    const { b, random } = g;
    plot(g, '#86a047');
    path(
      g,
      [
        [-30, 6],
        [-8, 4],
        [12, 6],
        [31, 2],
      ],
      3,
    );
    for (let row = 0; row < 8; row++) {
      const z = -25 + row * 3.1;
      const half = Math.sqrt(30 ** 2 - z ** 2) - 3;
      b.box([0, 0, z], [half * 2, 0.35, 1.5], SOIL, Kind.bare);
      const green = GREENS[row % GREENS.length];
      for (let x = -half + 1; x < half - 0.5; x += 1.55)
        b.ball([x, 0.75, z], 0.62, green, Kind.crop, {
          tall: row % 3 === 1 ? 1.7 : 0.9,
        });
    }
    fence(g, [
      [3, 10],
      [25, 9],
      [22, 22],
      [8, 27],
      [3, 10],
    ]);
    b.at(19, 0, 13, -0.4, () => {
      b.box([0, 0.7, 0], [4.6, 2.3, 3], '#b4573a');
      b.roof([0, 3, 0], [5.4, 1.5, 3.9], '#6b4a34', 0, '#b4573a');
      b.beam([-2.4, 0.7, 0.6], [-4.6, 0, 0.6], 0.3, PALE_WOOD);
    });
    animal(g, 9.5, 16, 0.6, 1.15, '#efe7d8', 0.35);
    animal(g, 13, 20.5, 2.4, 1.05, '#8a6547', 0.35);
    for (let i = 0; i < 9; i++)
      hen(
        g,
        -8 + random() * 26,
        9 + random() * 9,
        random() * TAU,
        pick(random, ['#b9652f', '#f1e8d6', '#5b3a28']),
      );
    for (const [x, z] of [
      [-22, 13],
      [-14, 12],
      [-20, 20],
      [-11, 20],
    ])
      bed(g, x, z, 5.4, 3, 0.1);
    compost(g, -5, 27, 0.2);
    shed(g, -25, 4, 1.3);
    for (let i = 0; i < 3; i++)
      b.box(
        [-3 + i * 1.7, 0.1, 1.2],
        [1.4, 0.9, 1.1],
        PALE_WOOD,
        Kind.plain,
        0.2,
        GREENS[i],
      );
    person(g, -3, -5.4);
    person(g, 8, -11.6);
    person(g, 1, 14);
    tree(g, 28, -12, 4.2);
    tree(g, -27, -14, 4);
  },

  /** A step-free garden: wide paths, high beds, a polytunnel. */
  prales(g) {
    const { b } = g;
    plot(g, '#88a24c');
    path(
      g,
      [
        [0, 32],
        [0, 8],
        [0, -10],
      ],
      6,
      '#d9cbb0',
    );
    path(
      g,
      [
        [-26, 8],
        [0, 8],
        [26, 8],
      ],
      5,
      '#d9cbb0',
    );
    b.at(-15, 0, -13, 0.12, () => {
      const [length, r] = [22, 5.6];
      for (let i = 0; i < 12; i++) {
        const [a0, a1] = [(i / 12) * Math.PI, ((i + 1) / 12) * Math.PI];
        const p = (a: number, x: number) =>
          [x, Math.sin(a) * r * 0.95, -Math.cos(a) * r] as const;
        b.quad(
          p(a0, length / 2),
          p(a0, -length / 2),
          p(a1, -length / 2),
          p(a1, length / 2),
          i % 2 ? '#dfeae6' : '#eef4f0',
          Kind.glowing,
        );
      }
      for (let rib = 0; rib <= 6; rib++)
        for (let i = 0; i < 10; i++) {
          const x = (rib / 6 - 0.5) * length;
          const [a0, a1] = [(i / 10) * Math.PI, ((i + 1) / 10) * Math.PI];
          b.beam(
            [x, Math.sin(a0) * r * 0.97, -Math.cos(a0) * r * 1.02],
            [x, Math.sin(a1) * r * 0.97, -Math.cos(a1) * r * 1.02],
            0.13,
            '#8fa29a',
          );
        }
      for (const end of [-1, 1]) {
        for (let i = 0; i < 10; i++) {
          const [a0, a1] = [(i / 10) * Math.PI, ((i + 1) / 10) * Math.PI];
          const p = (a: number) =>
            [
              (end * length) / 2,
              Math.sin(a) * r * 0.95,
              -Math.cos(a) * r,
            ] as const;
          if (end > 0)
            b.triangle(
              [length / 2, 0, 0],
              p(a1),
              p(a0),
              '#cfdeda',
              Kind.glowing,
            );
          else
            b.triangle(
              [-length / 2, 0, 0],
              p(a0),
              p(a1),
              '#cfdeda',
              Kind.glowing,
            );
        }
        b.box([(end * length) / 2, 0, 0], [0.3, 3.2, 2.4], '#6f8580');
      }
    });
    for (const [x, z, t] of [
      [-14, 1, 0],
      [-22, 16, 0.1],
      [-11, 17, 0],
      [11, 17, 0],
      [21, 15, -0.1],
      [12, 0, 0],
    ])
      bed(g, x, z, 7, 3.2, t, { high: 2, spark: 0.3 });
    // a grower in a wheelchair at a high bed
    b.at(7, 0, 13.4, 0, () => {
      for (const side of [-0.75, 0.75])
        for (let i = 0; i < 12; i++) {
          const [a0, a1] = [(i / 12) * TAU, ((i + 1) / 12) * TAU];
          b.beam(
            [Math.cos(a0) * 0.9, 0.95 + Math.sin(a0) * 0.9, side],
            [Math.cos(a1) * 0.9, 0.95 + Math.sin(a1) * 0.9, side],
            0.08,
            '#2d2f36',
            Kind.bare,
          );
        }
      person(g, 0, 0, { sits: true, base: 0.9 });
    });
    person(g, -11, 13.6);
    b.at(17, 0, -12, -0.2, () => {
      for (const px of [-5, 0, 5])
        for (const pz of [-2.6, 2.6]) b.box([px, 0, pz], [0.4, 3.6, 0.4], WOOD);
      b.box([0, 3.6, 0], [12.4, 0.5, 7], DARK_WOOD);
      b.box([0, 4.1, 0], [12, 0.35, 6.6], '#86a24a', Kind.grass);
      table(g, -2, 0, 0, 4);
    });
    for (let i = 0; i < 3; i++) barrel(g, -1.6 - i * 2, -18);
    compost(g, 3, -24, 0);
    for (const [x, z, r] of [
      [27, -3, 4.4],
      [24, 24, 3.6],
      [-27, 2, 3.8],
      [12, -25, 4.6],
      [-10, -27, 4],
    ])
      tree(g, x, z, r);
  },

  /** An old orchard, a community house, a stage for events. */
  kotlaska(g) {
    const { b, random } = g;
    plot(g, '#7f9c40');
    path(
      g,
      [
        [4, 32],
        [2, 16],
        [-4, 4],
        [-12, -6],
      ],
      2.8,
    );
    for (let row = 0; row < 4; row++)
      for (let column = 0; column < 4; column++) {
        const [x, z] = [3 + column * 7.6 + (row % 2) * 2, -25 + row * 7.6];
        if (Math.hypot(x, z) < PLOT - 5)
          tree(g, x, z, 3.1 + random() * 0.6, {
            fruit: (row + column) % 3 ? '#c93b2b' : '#e0c04a',
          });
      }
    house(g, -17, -12, [15, 5.4, 8.5], 0.35, '#e6cf9f');
    b.at(-19, 0, 8, 0.9, () => {
      b.box([0, 0, 0], [8, 0.9, 5], PALE_WOOD);
      for (const px of [-3.7, 3.7])
        b.box([px, 0.9, -2.2], [0.3, 4.4, 0.3], DARK_WOOD);
      b.box([0, 5, -2.2], [7.8, 0.3, 0.3], DARK_WOOD);
      person(g, 0, 0, { base: 0.9 });
      person(g, 1.8, -0.5, { base: 0.9 });
    });
    for (let i = 0; i < 6; i++)
      person(g, -11 + (i % 3) * 1.6, 11 + Math.floor(i / 3) * 1.8, {
        size: i % 2 ? 0.75 : 1,
      });
    for (const [x, z] of [
      [10, 12],
      [18, 11],
      [11, 19],
      [19, 19],
    ])
      bed(g, x, z, 6, 3, 0);
    lanterns(g, [
      [-26, 10],
      [-14, 17],
      [-3, 22],
      [6, 27],
    ]);
    table(g, -6, 25, 0.4, 6);
    compost(g, 26, 5, 1.5, 2);
  },

  /** The tipi, the book box, the public composter and the swap shelf. */
  troja(g) {
    const { b } = g;
    plot(g, '#7a9a45');
    path(
      g,
      [
        [-6, 32],
        [-4, 18],
        [2, 8],
        [14, 2],
        [31, 3],
      ],
      2.6,
    );
    b.at(-6, 0, -7, 0.3, () => {
      const [r, h] = [7.8, 13.6];
      b.cone(
        [0, 0, 0],
        r,
        r * 0.86,
        h * 0.13,
        20,
        ['#c4502f', '#d9a441'],
        Kind.glowing,
        { cap: '#f1e6cc' },
      );
      b.cone(
        [0, h * 0.13, 0],
        r * 0.86,
        r * 0.3,
        h * 0.57,
        20,
        '#f3e9d2',
        Kind.glowing,
      );
      b.cone(
        [0, h * 0.7, 0],
        r * 0.3,
        r * 0.09,
        h * 0.2,
        20,
        '#c4502f',
        Kind.glowing,
      );
      for (let i = 0; i < 9; i++) {
        const a = (i / 9) * TAU;
        b.beam(
          [Math.cos(a) * 0.5, h * 0.88, Math.sin(a) * 0.5],
          [-Math.cos(a) * 1.7, h * 1.12, -Math.sin(a) * 1.7],
          0.13,
          DARK_WOOD,
        );
      }
      // the way in, with its two flaps turned back
      b.triangle(
        [-1.9, 0.1, 7.5],
        [1.9, 0.1, 7.5],
        [0, 7, 4.1],
        '#54321f',
        Kind.lamp,
      );
      b.triangle(
        [1.9, 0, 7.6],
        [4, 0, 7.4],
        [0.1, 7.1, 4.2],
        '#e4d3ae',
        Kind.glowing,
      );
      b.triangle(
        [-4, 0, 7.4],
        [-1.9, 0, 7.6],
        [-0.1, 7.1, 4.2],
        '#e4d3ae',
        Kind.glowing,
      );
      b.cone(
        [0, h * 0.4, 0],
        r * 0.565,
        r * 0.51,
        h * 0.055,
        20,
        ['#2f6f78', '#f3e9d2'],
        Kind.glowing,
      );
    });
    bookBox(g, 15, 9, -0.5);
    compost(g, 18, -5, 0.2);
    b.at(23, 0, 11, -0.8, () => {
      b.box([0, 0, 0], [4, 3.2, 1], WOOD);
      for (let i = 0; i < 8; i++)
        b.box(
          [-1.5 + (i % 4), 0.6 + Math.floor(i / 4) * 1.4, 0.5],
          [0.7, 0.8, 0.5],
          ['#d7a23b', '#2f6470', '#e9dfc9', '#b8412e'][i % 4],
          Kind.bare,
        );
      b.box([0, 3.2, 0], [4.6, 0.25, 1.8], '#8a4a30');
    });
    for (const [x, z, t] of [
      [-20, 10, 0.2],
      [-22, 17, 0.2],
      [-13, 20, 0.1],
      [8, 20, -0.1],
      [15, 23, -0.1],
    ])
      bed(g, x, z, 6, 3, t);
    person(g, 5, 10);
    person(g, 6.2, 11.2, { size: 0.66 });
    person(g, -15, 14);
    person(g, 12.5, 11.4);
    for (const [x, z, r] of [
      [-26, -6, 4.6],
      [-18, -22, 4.4],
      [6, -27, 5],
      [24, -17, 4.6],
      [28, 1, 3.2],
    ])
      tree(g, x, z, r);
    fence(g, [
      [-31, 9],
      [-28, 18],
      [-20, 27],
      [-9, 32],
    ]);
    flowers(g, 2, 26, 4, 14, ['#e59a2c', '#f0dd72', '#b8412e']);
  },

  /** A garden closed in by town houses: fire pit, grill, sandpit, swing. */
  mecislavka(g) {
    const { b } = g;
    plot(g, '#7f9546');
    house(g, 0, -26.5, [38, 15, 9], 0, '#e2c490', { storey: 3.4 });
    house(g, -26, -6, [30, 14, 9], Math.PI / 2, '#dcb07e', { storey: 3.4 });
    house(g, 26, -6, [30, 15, 9], Math.PI / 2, '#e8d6b0', { storey: 3.4 });
    path(
      g,
      [
        [0, 32],
        [0, 14],
        [-2, 0],
        [2, -16],
      ],
      3,
      '#cdb18a',
    );
    path(
      g,
      [
        [-18, 6],
        [0, 8],
        [18, 6],
      ],
      2.4,
      '#cdb18a',
    );
    firePit(g, -10.5, -6.5);
    b.at(9, 0, -10, 0.3, () => {
      b.box([0, 0, 0], [3.8, 1.5, 1.8], '#a25a3c');
      b.box([0, 1.5, 0], [3, 0.16, 1.4], '#2b2a2c', Kind.lamp);
      person(g, 0.4, 2);
    });
    b.box([14, 0, 3], [6, 0.7, 5], PALE_WOOD, Kind.plain, 0.1, '#ead9a4');
    person(g, 13, 2.6, { size: 0.62, base: 0.5 });
    person(g, 15, 3.6, { size: 0.62, base: 0.5 });
    b.at(-14, 0, 5, 0.3, () => {
      for (const px of [-2.4, 2.4])
        for (const pz of [-1.4, 1.4])
          b.beam([px, 0, pz], [px, 4.6, 0], 0.15, DARK_WOOD);
      b.beam([-2.6, 4.6, 0], [2.6, 4.6, 0], 0.17, DARK_WOOD);
      for (const px of [-0.8, 0.8])
        b.beam([px, 4.6, 0], [px, 1.2, 0.9], 0.05, '#cbb78f');
      b.box([0, 1.1, 0.9], [1.9, 0.16, 0.7], '#c5402f');
      person(g, 0, 0.9, { size: 0.62, sits: true, base: 1.2 });
    });
    for (const [x, z] of [
      [-13, 15],
      [-6, 21],
      [9, 14],
      [15, 18],
      [8, 22],
    ])
      bed(g, x, z, 5.6, 2.8, 0);
    compost(g, -17, 23, 0.7, 2);
    lanterns(
      g,
      [
        [-18, -14],
        [-4, -10],
        [6, -16],
        [18, -14],
      ],
      5,
    );
    tree(g, -14, -14, 3.4);
    tree(g, 16, -14, 3.6, { fruit: '#c93b2b' });
    tree(g, 22, 20, 3.4);
  },

  /** Growing together between tall estate blocks. */
  vidimova(g) {
    plot(g, '#83a04a');
    house(g, -14, -25, [26, 23, 8], 0.16, '#e9e2d0', {
      roof: '#c9c2b4',
      pitch: 0,
      storey: 2.9,
    });
    house(g, 18, -22, [20, 28, 8], -0.32, '#dfd3b8', {
      roof: '#c9c2b4',
      pitch: 0,
      storey: 2.9,
    });
    house(g, -29, 3, [22, 18, 7], 1.5, '#d9dfd9', {
      roof: '#c9c2b4',
      pitch: 0,
      storey: 2.9,
    });
    path(
      g,
      [
        [8, 32],
        [5, 16],
        [-3, 6],
        [-18, 8],
      ],
      2.8,
    );
    const paints = [
      '#4d8593',
      '#c97b84',
      '#d9a441',
      '#6f9668',
      '#9a77a6',
      '#cf6b43',
    ];
    [
      [-11, 17],
      [-3, 24],
      [14, 9],
      [23, 6],
      [16, 19],
      [-17, 25],
      [4, -4],
      [14, -3],
    ].forEach(([x, z], i) =>
      bed(g, x, z, 6.4, 3.4, 0.05 * (i % 3), {
        high: 1.6,
        frame: paints[i % paints.length],
        spark: 0.3,
      }),
    );
    table(g, -8, 0, 0.3, 6);
    table(g, -9.5, -6, 0.3, 4);
    person(g, 10, 12);
    person(g, 20, 14.5);
    person(g, -14, 21);
    for (const [x, z, r] of [
      [25, -5, 4],
      [-1, -13, 4.4],
      [27, 14, 3.6],
      [-19, -8, 3.6],
    ])
      tree(g, x, z, r);
    tree(g, 6, -16, 3.4, { leaf: '#b8c46a' });
    compost(g, 24, 22, -0.8, 2);
    flowers(g, 0, 15, 3, 16, ['#e0557a', '#f0dd72', '#ffffff']);
  },

  /** School grounds: a school, a blackboard, a table under a sail. */
  prokopka(g) {
    const { b } = g;
    plot(g, '#86a14a');
    house(g, 5, -23, [34, 10.5, 10], 0.05, '#efd48c', {
      roof: '#b04f30',
      pitch: 0.42,
      storey: 3.3,
    });
    b.box([5, 0, -17.4], [4, 5, 2], '#f6e8c4');
    path(
      g,
      [
        [5, -16],
        [3, -4],
        [-4, 8],
        [-5, 32],
      ],
      3,
    );
    b.at(14, 0, -4, -0.2, () => {
      for (const [x, z, h] of [
        [-5, -4, 5.4],
        [5, -4, 4],
        [5, 4, 5.4],
        [-5, 4, 4],
      ])
        b.cone([x, 0, z], 0.17, 0.13, h, 5, DARK_WOOD);
      b.triangle([-5, 5.3, -4], [-5, 3.9, 4], [5, 5.3, 4], '#f4ead2');
      b.triangle([-5, 5.3, -4], [5, 5.3, 4], [5, 3.9, -4], '#f4ead2');
      b.triangle([-5, 3.9, 4], [-5, 5.3, -4], [5, 5.3, 4], '#f4ead2');
      b.triangle([5, 5.3, 4], [-5, 5.3, -4], [5, 3.9, -4], '#f4ead2');
      table(g, 0, 0, 0, 6);
    });
    b.at(22, 0, 5, -1.1, () => {
      for (const px of [-1.6, 1.6])
        b.beam([px, 0, 0.5], [px, 4, -0.3], 0.13, WOOD);
      b.box([0, 1.6, 0.1], [3.8, 2.3, 0.2], '#2e4a40', Kind.bare);
      b.box([-0.4, 2.8, 0.22], [1.8, 0.12, 0.05], '#f2efe2', Kind.bare);
      b.box([0.1, 2.3, 0.22], [2.2, 0.12, 0.05], '#f2efe2', Kind.bare);
    });
    for (let i = 0; i < 5; i++)
      person(g, 16 + (i % 3) * 1.6, 9 + Math.floor(i / 3) * 1.8, {
        size: 0.68,
      });
    for (const [x, z] of [
      [-14, 4],
      [-22, 2],
      [-15, 12],
      [-23, 11],
      [-14, 20],
      [5, 14],
      [13, 20],
      [5, 22],
    ])
      bed(g, x, z, 6, 3.2, 0.03);
    shed(g, -23, -9, 0.5);
    person(g, 0, 17);
    tree(g, -29, -2, 3.4, { fruit: '#c93b2b' });
    tree(g, -14, -14, 4, { fruit: '#c93b2b' });
    tree(g, 28, -8, 3.6);
    tree(g, 25, 19, 3.8);
    flowers(g, -8, 27, 4, 20, ['#f0a63a', '#6d62a8', '#ffffff']);
  },

  /** Five hectares by the forest: hives, a pergola, a paddock with horses. */
  'velky-haj'(g) {
    const { b, random } = g;
    plot(g, '#84994a');
    for (let i = 0; i < 24; i++) {
      const angle = Math.PI * (1.02 + (i / 24) * 0.96);
      const r = 23 + (i % 3) * 3.6;
      const [x, z] = [Math.cos(angle) * r, Math.sin(angle) * r];
      if (i % 4 === 3) tree(g, x, z, 4 + random());
      else spruce(g, x, z, 11 + random() * 6);
    }
    fence(g, [
      [3, -13],
      [27, -10],
      [29, 5],
      [8, 7],
      [3, -13],
    ]);
    animal(g, 13, -5, 0.4, 1.9, '#7b4527', 0.95);
    animal(g, 21, 0, 2.6, 1.8, '#c9a06a', 0.95);
    pergola(g, -15, -4, 0.35);
    table(g, -15, -4, 0.35, 4);
    [
      ['#e2b64a', -10],
      ['#4f8a96', -5.4],
      ['#efe6cf', -0.8],
      ['#c96d4a', 3.8],
    ].forEach(([paint, x]) => {
      const px = Number(x);
      b.box([px, 0, 14], [2, 0.5, 2], DARK_WOOD);
      b.box([px, 0.5, 14], [2.2, 1.5, 2.1], String(paint));
      b.box([px, 2, 14], [2, 1, 1.9], '#efe0ba');
      b.box([px, 3, 14], [2.5, 0.25, 2.4], '#8f9aa0');
      b.box([px, 0.7, 15.1], [1.2, 0.2, 0.1], '#3a2a20', Kind.bare);
      for (let i = 0; i < 4; i++)
        b.ball(
          [px - 1.5 + random() * 3, 2 + random() * 3, 16 + random() * 2],
          0.14,
          '#e8b431',
          Kind.bare,
        );
    });
    b.at(8, 0, 15, 0, () => {
      person(g, 0, 0);
      b.cone([0, 2.65, 0], 0.62, 0.3, 0.3, 8, '#f4efdf', Kind.bare);
    });
    for (const [x, z] of [
      [-22, 10],
      [-23, 17],
      [-14, 22],
      [17, 15],
      [22, 21],
    ])
      bed(g, x, z, 6.4, 3, 0.1);
    path(
      g,
      [
        [0, 32],
        [-2, 20],
        [-6, 9],
        [-13, 2],
      ],
      2.6,
    );
    flowers(g, 5, 25, 6, 34, ['#e8e2ee', '#d1507a', '#f0dd72', '#6f7cc4']);
  },

  /** The outdoor living room of Liboc: a gazebo, edible shrubs. */
  liboza(g) {
    const { b } = g;
    plot(g, '#7a9a40');
    path(
      g,
      [
        [0, 32],
        [0, 16],
        [2, 4],
      ],
      2.8,
    );
    path(
      g,
      [
        [-24, 8],
        [-8, 9],
        [2, 14],
        [22, 12],
      ],
      2.2,
    );
    b.at(3, 0, -6, 0, () => {
      b.cone([0, 0, 0], 7.4, 7.4, 0.8, 8, PALE_WOOD, Kind.plain, {
        flat: true,
      });
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * TAU;
        const next = ((i + 1) / 8) * TAU;
        b.cone(
          [Math.cos(a) * 6.6, 0.8, Math.sin(a) * 6.6],
          0.26,
          0.22,
          4.6,
          6,
          WOOD,
        );
        if (i !== 1 && i !== 2)
          for (const y of [1.4, 2.2])
            b.beam(
              [Math.cos(a) * 6.6, y, Math.sin(a) * 6.6],
              [Math.cos(next) * 6.6, y, Math.sin(next) * 6.6],
              0.12,
              WOOD,
            );
      }
      b.cone([0, 5.3, 0], 8.6, 1.5, 4, 8, ['#b0633c', '#a35834'], Kind.plain, {
        flat: true,
      });
      b.cone([0, 9.3, 0], 2, 0, 2, 8, '#8f4a2c', Kind.plain, { flat: true });
      b.ball([0, 4.4, 0], 0.6, '#ffd58a', Kind.lamp, { detail: 1 });
      b.at(0, 0.8, 0, 0.4, () => table(g, 0, 0, 0, 6));
    });
    const berries = ['#7a1f3a', '#c5322d', '#2f2a4f'];
    [
      [-14, -2],
      [-18, 2.5],
      [-22, -3],
      [-15, -9],
      [17, 3],
      [21, -2],
      [25, 4],
      [19, -9],
      [-7, 15],
      [8, 20],
    ].forEach(([x, z], i) =>
      shrub(g, x, z, 2 + (i % 3) * 0.35, berries[i % 3]),
    );
    for (const [x, z] of [
      [-18, 15],
      [-10, 21],
      [15, 18],
      [21, 21],
      [-23, 21],
    ])
      if (Math.hypot(x, z) < 30) bed(g, x, z, 6, 3, 0);
    compost(g, 24, 12, 1.2);
    b.cone([-4, 0, 20], 0.8, 1, 0.7, 10, '#b98b4e');
    for (let i = 0; i < 5; i++)
      b.ball(
        [-4 + Math.cos(i * 1.3) * 0.5, 0.9, 20 + Math.sin(i * 1.3) * 0.5],
        0.36,
        berries[i % 3],
        Kind.fruit,
      );
    person(g, -11, 17.4);
    person(g, 5, 16);
    lanterns(
      g,
      [
        [-12, -14],
        [-5, 4],
        [11, 4],
        [16, -14],
      ],
      5.2,
    );
    for (const [x, z, r] of [
      [-24, -14, 4.8],
      [-12, -24, 5],
      [4, -27, 4.6],
      [18, -22, 5],
      [28, -9, 4],
    ])
      tree(g, x, z, r);
  },

  /** A growers' club with its caravan, tools and pumpkins at the back. */
  prazelenina(g) {
    const { b, random } = g;
    plot(g, '#83a046');
    path(
      g,
      [
        [-4, 32],
        [-4, 12],
        [6, 2],
        [20, 4],
      ],
      2.8,
    );
    b.at(8, 0, -7, -0.18, () => {
      const [w, d] = [13, 5.2];
      b.box([0, 1.5, 0], [w, 2.2, d], '#2f7f83');
      b.box([0, 3.7, 0], [w, 2.4, d], '#f0dfae');
      for (let i = 0; i < 8; i++) {
        const [a0, a1] = [(i / 8) * Math.PI, ((i + 1) / 8) * Math.PI];
        const p = (a: number, x: number) =>
          [x, 6.1 + Math.sin(a) * 1.5, -Math.cos(a) * (d / 2 + 0.25)] as const;
        b.quad(
          p(a0, w / 2 + 0.3),
          p(a0, -w / 2 - 0.3),
          p(a1, -w / 2 - 0.3),
          p(a1, w / 2 + 0.3),
          '#c9502f',
        );
        b.triangle(
          [w / 2 + 0.3, 6.1, 0],
          p(a1, w / 2 + 0.3),
          p(a0, w / 2 + 0.3),
          '#f0dfae',
        );
        b.triangle(
          [-w / 2 - 0.3, 6.1, 0],
          p(a0, -w / 2 - 0.3),
          p(a1, -w / 2 - 0.3),
          '#f0dfae',
        );
      }
      for (const px of [-4, 4])
        for (const pz of [-2.7, 2.7])
          b.at(px, 1.15, pz, 0, () => {
            for (let i = 0; i < 12; i++) {
              const [a0, a1] = [(i / 12) * TAU, ((i + 1) / 12) * TAU];
              const p = (a: number, z: number) =>
                [Math.cos(a) * 1.15, Math.sin(a) * 1.15, z] as const;
              b.quad(
                p(a0, 0.2),
                p(a1, 0.2),
                p(a1, -0.2),
                p(a0, -0.2),
                '#34302e',
                Kind.bare,
              );
              b.triangle(
                [0, 0, 0.21],
                p(a0, 0.2),
                p(a1, 0.2),
                i % 2 ? '#d9a441' : '#8d3a26',
                Kind.bare,
              );
            }
          });
      b.box([3.6, 1.5, d / 2 + 0.05], [1.9, 4, 0.15], '#8d3a26');
      for (const px of [-4.6, -1.6]) {
        b.box([px, 3.5, d / 2 + 0.05], [2.1, 1.6, 0.15], '#ffd58a', Kind.lamp);
        b.box([px, 5.3, d / 2 + 0.6], [2.6, 0.14, 1.5], '#c9502f');
      }
      for (let step = 0; step < 3; step++)
        b.box(
          [3.6, 0, d / 2 + 0.6 + step * 0.6],
          [2, 1.35 - step * 0.45, 0.6],
          WOOD,
        );
    });
    table(g, 2, 5, 0.3, 4);
    for (const [x, z] of [
      [-13, 4],
      [-21, 5],
      [-13, 11],
      [-21, 12],
      [-13, 18],
      [5, 15],
      [13, 14],
      [6, 22],
    ])
      bed(g, x, z, 6.2, 3.2, 0);
    // tools leaning on a rack
    b.at(20, 0, 8, -1, () => {
      b.beam([-3, 2.4, 0], [3, 2.4, 0], 0.12, DARK_WOOD);
      for (const px of [-3, 3]) b.box([px, 0, 0], [0.25, 2.5, 0.25], DARK_WOOD);
      for (let i = 0; i < 6; i++) {
        b.beam([-2.4 + i, 0, 1], [-2.4 + i, 3.4, -0.1], 0.07, PALE_WOOD);
        b.box([-2.4 + i, 0, 1.05], [0.6, 0.7, 0.12], '#6b7276', Kind.bare);
      }
    });
    // sprawling plants on the shared beds at the back
    for (let i = 0; i < 26; i++) {
      const [x, z] = [-20 + random() * 24, -25 + random() * 13];
      if (Math.hypot(x, z) > 30) continue;
      b.ball(
        [x, 0.35, z],
        1.3 + random() * 0.6,
        pick(random, GREENS),
        Kind.crop,
        { tall: 0.35 },
      );
      if (i % 2)
        b.ball(
          [x + 0.6, 0.7, z + 0.5],
          0.8,
          i % 4 === 1 ? '#e07b26' : '#7d9a35',
          Kind.fruit,
          { detail: 1, tall: 0.75 },
        );
    }
    person(g, -9, 8);
    person(g, 9, 11.4);
    lanterns(
      g,
      [
        [-3, -13],
        [-2, 1],
        [14, 3],
        [22, -4],
      ],
      5.2,
    );
    for (const [x, z, r] of [
      [25, -14, 4.6],
      [17, -23, 4.4],
      [27, 12, 3.4],
      [-28, -6, 4],
    ])
      tree(g, x, z, r);
  },

  /** A park on a slope: terraces, a winding way, a bench with a view. */
  'na-plani'(g) {
    const { b, random } = g;
    plot(g, '#86a34c');
    const steps = [
      [33.4, 0, 0],
      [27, 2.4, -5],
      [20, 4.8, -9.5],
      [12.5, 7.2, -14],
    ] as const;
    steps.slice(1).forEach(([r, y, z]) => {
      b.cone([0, y - 2.4, z], r + 0.5, r, 2.2, 36, STONE);
      b.cone([0, y - 0.25, z], r, r - 0.2, 0.25, 36, '#8aa84f', Kind.grass);
    });
    const onStep = (level: number, draw: () => void) =>
      b.at(0, steps[level][1], 0, 0, draw);
    onStep(0, () => {
      path(
        g,
        [
          [-28, 12],
          [-14, 27],
          [4, 28.5],
          [20, 23],
        ],
        2.2,
      );
      flowers(g, -24, 17, 3, 14, ['#ffffff', '#e59a2c', '#8d6fb4']);
      tree(g, 27, 12, 3.4);
    });
    onStep(1, () => {
      path(
        g,
        [
          [20, 9],
          [6, 17],
          [-10, 15],
          [-20, 6],
        ],
        2,
      );
      bed(g, -4, 12.8, 6, 2.2, 0.08);
      bed(g, 4.5, 12.6, 6, 2.2, -0.1);
      bed(g, 13, 9.6, 5, 2.2, -0.5);
      person(g, 0, 15.8);
      tree(g, -22.5, -6, 3.6);
      tree(g, 23, -4, 3.8);
    });
    onStep(2, () => {
      path(
        g,
        [
          [-15, -2],
          [-4, 6.4],
          [9, 6],
        ],
        2,
      );
      bed(g, -6, 2.6, 5, 2, 0.35);
      bed(g, 1.6, 4, 5, 2, 0);
      shed(g, 12.6, -2, -0.5, true);
      person(g, 6.5, 6.6);
      tree(g, -15.6, -9, 3.2);
    });
    onStep(3, () => {
      b.at(0, 0, -8.5, 0, () => {
        b.box([0, 0.8, 0], [5, 0.2, 1.2], PALE_WOOD);
        b.box([0, 1.2, -0.6], [5, 1, 0.16], PALE_WOOD);
        for (const px of [-2, 2]) b.box([px, 0, 0], [0.3, 0.8, 1], DARK_WOOD);
        person(g, -1, 0, { sits: true, base: 0.95 });
        person(g, 0.6, 0, { sits: true, base: 0.95 });
      });
      tree(g, -6, -18, 4.4);
      tree(g, 6.4, -19, 4);
      flowers(g, 4, -6, 3, 14, ['#ffffff', '#f0dd72', '#d1507a']);
    });
    for (let i = 0; i < 8; i++) {
      const angle = Math.PI * (1.15 + i * 0.1);
      const r = 30.4 + random();
      tree(g, Math.cos(angle) * r, Math.sin(angle) * r, 3.4 + random());
    }
  },

  /** Permaculture: many small beds, a pumpkin patch, strawberries. */
  'zizkovska-zahradka'(g) {
    const { b, random } = g;
    plot(g, '#7b9340');
    for (let row = 0; row < 6; row++)
      for (let column = 0; column < 7; column++) {
        const [x, z] = [-20 + column * 5.4, -21 + row * 4.9];
        if (Math.hypot(x, z) < 28.5)
          bed(g, x, z, 4.2, 3.2, 0.04 * ((row + column) % 3), {
            high: 0.6,
            spark: 0.24,
          });
      }
    b.box([19, 0, -3], [11, 0.4, 14], SOIL, Kind.bare, 0.1);
    for (let i = 0; i < 24; i++) {
      const [x, z] = [14.5 + random() * 9.5, -9 + random() * 12];
      b.ball([x, 0.6, z], 1.1, pick(random, GREENS), Kind.crop, { tall: 0.35 });
      if (i % 2)
        b.ball(
          [x + 0.5, 1, z + 0.4],
          0.75 + random() * 0.4,
          '#e2761f',
          Kind.fruit,
          { detail: 1, tall: 0.75 },
        );
    }
    // strawberries on straw
    b.box([-15, 0, 14], [11, 0.3, 6.5], '#d8bd74', Kind.plain, 0.08);
    for (let i = 0; i < 26; i++) {
      const [x, z] = [-19.6 + (i % 7) * 1.55, 11.8 + Math.floor(i / 7) * 1.5];
      b.ball([x, 0.6, z], 0.5, '#5d8a35', Kind.crop, { tall: 0.7 });
      b.ball([x + 0.3, 0.55, z + 0.4], 0.22, '#d32f2b', Kind.fruit);
    }
    path(
      g,
      [
        [2, 32],
        [2, 16],
        [2, 10],
      ],
      2.6,
      '#b99a6b',
    );
    b.at(12, 0, 17, -0.4, () => {
      pergola(g, 0, 0, 0);
      table(g, 0, 0, 0, 4);
    });
    compost(g, -4, 23, 0.1);
    b.ball([-22, 0.6, 7], 2.2, '#8a5a30', Kind.bare, { detail: 1, tall: 0.6 });
    shed(g, 23, 11, -0.9);
    for (const [x, z, fruit] of [
      [-28, -8, '#c93b2b'],
      [-23, -19, '#e0c04a'],
      [27, -14, '#c93b2b'],
      [-9, -30, '#7a3a68'],
      [10, -29, '#c93b2b'],
      [-27, 13, '#7a3a68'],
    ] as const)
      tree(g, x, z, 3.2, { fruit });
    person(g, -1.4, -13);
    person(g, 4, 3);
    person(g, -10, 9.6);
  },

  /** A yurt on a former field, a fire pit, a wood with hiding places. */
  'na-polske'(g) {
    const { b, random } = g;
    plot(g, '#8f9f4c');
    path(
      g,
      [
        [-4, 32],
        [-3, 16],
        [2, 4],
      ],
      2.6,
    );
    b.at(3, 0, -6, 0, () => {
      const [r, h] = [9, 5];
      b.cone([0, 0, 0], r + 0.9, r + 0.9, 0.6, 24, PALE_WOOD);
      b.cone([0, 0.6, 0], r, r, h, 28, '#f1e7d0', Kind.glowing);
      b.cone(
        [0, 1.4, 0],
        r + 0.08,
        r + 0.08,
        0.5,
        28,
        ['#b8512f', '#2f6f78', '#d9a441', '#2f6f78'],
        Kind.glowing,
      );
      b.cone(
        [0, h - 0.4, 0],
        r + 0.08,
        r + 0.08,
        0.6,
        28,
        ['#b8512f', '#d9a441'],
        Kind.glowing,
      );
      b.cone([0, h + 0.6, 0], r + 0.5, 1.7, 4.2, 28, '#e6d8b8', Kind.glowing);
      b.cone([0, h + 4.8, 0], 1.7, 1.4, 0.8, 12, '#b8512f', Kind.plain, {
        cap: '#5b3a28',
      });
      b.box([0, 0.6, r - 0.2], [2.8, 4.1, 0.6], '#a9472a');
      b.box([0, 0.9, r + 0.12], [2.1, 3.5, 0.12], '#ffcf7a', Kind.lamp);
      for (const a of [0.8, 2.35]) {
        b.at(Math.cos(a) * r, 2.3, Math.sin(a) * r, -a + Math.PI / 2, () =>
          b.box([0, 0, 0], [1.7, 1.5, 0.2], '#ffcf7a', Kind.lamp),
        );
      }
    });
    firePit(g, -17, 3);
    pergola(g, -20, -11, 0.7);
    // the little wood and its hiding places
    for (let i = 0; i < 15; i++) {
      const angle = -1.35 + (i / 15) * 1.9;
      const r = 25 + (i % 3) * 2.8;
      tree(g, Math.cos(angle) * r, Math.sin(angle) * r, 3.2 + random() * 1.2);
    }
    b.at(18, 0, 6, 0.4, () => {
      for (let i = 0; i < 9; i++) {
        const a = (i / 9) * TAU;
        if (i === 2) continue;
        b.beam(
          [Math.cos(a) * 3, 0, Math.sin(a) * 3],
          [Math.cos(a) * 1.9, 2.9, Math.sin(a) * 1.9],
          0.14,
          '#8a7a3e',
        );
        b.beam(
          [Math.cos(a) * 1.9, 2.9, Math.sin(a) * 1.9],
          [0, 4, 0],
          0.12,
          '#8a7a3e',
        );
        b.ball(
          [Math.cos(a) * 2.6, 1.8, Math.sin(a) * 2.6],
          0.9,
          pick(random, GREENS),
          Kind.leaf,
        );
      }
    });
    person(g, 15.5, 9.4, { size: 0.64 });
    person(g, 18.6, 10.4, { size: 0.64 });
    person(g, 13.6, 7.6, { size: 0.6 });
    for (const [x, z, t] of [
      [-15, 15, 0.2],
      [-22, 13, 0.2],
      [-12, 22, 0.1],
      [6, 16, -0.1],
      [13, 20, -0.2],
      [5, 23, 0],
    ])
      bed(g, x, z, 6, 3, t);
    person(g, 1, 19);
    flowers(g, -25, 4, 4, 16, ['#ffffff', '#f0dd72', '#6f7cc4']);
    tree(g, -28, -3, 3.6);
    tree(g, -14, -24, 4.4);
    tree(g, -4, -27, 4);
  },
};

export const miniatureIds = Object.keys(plans);
export function buildMiniature(id: string) {
  const b = new Builder();
  const plan = plans[id];
  let seed = 7;
  for (const letter of id) seed = (seed * 31 + letter.charCodeAt(0)) >>> 0;
  plan?.({ b, random: seeded(seed) });
  return b.build();
}
