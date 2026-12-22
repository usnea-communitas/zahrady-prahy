/**
 * A few buildings everyone finds their way by, the bridges and the boats.
 * They stand at their real places; their shapes are simplified and they are
 * drawn larger than life, like the houses.
 */
import { bridges } from '@/lib/model/places.generated';
import { toModel } from '@/lib/model/geo';
import { Builder, Kind } from './builder';

type Ground = (x: number, z: number) => number;
/** One unit here is one metre, drawn 1.9 times higher and wider than real. */
const LIFE = 0.0019;
const STONE = '#cdb78f';
const DARK = '#5a5148';
const COPPER = '#6f9a86';
const TILE = '#a8482a';

function spire(
  b: Builder,
  x: number,
  z: number,
  w: number,
  h: number,
  top: number,
  color = DARK,
) {
  b.box([x, 0, z], [w, h, w], STONE);
  b.cone([x, h, z], w * 0.68, 0, top, 4, color, Kind.plain, {
    flat: true,
    from: Math.PI / 4,
    to: Math.PI * 2.25,
  });
}

const landmarks: {
  lat: number;
  lon: number;
  turn: number;
  draw: (b: Builder) => void;
}[] = [
  {
    // Prague Castle with the cathedral of Saint Vitus
    lat: 50.0905,
    lon: 14.4005,
    turn: 0.22,
    draw(b) {
      const wing = (x: number, z: number, w: number, d: number, h = 19) => {
        b.box([x, -14, z], [w, h + 14, d], '#e3cd9e');
        b.roof([x, h, z], [w + 1, 8, d + 1], TILE);
      };
      wing(-70, 34, 120, 17);
      wing(62, 32, 120, 15, 17);
      wing(-122, 2, 15, 80);
      wing(-60, -34, 100, 14);
      wing(52, -34, 90, 13, 15);
      wing(128, 4, 14, 70, 15);
      // Saint Vitus: nave, choir, the great south tower, the west front
      b.box([0, 0, 0], [84, 30, 22], '#a39576');
      b.roof([0, 30, 0], [84, 17, 23], '#4d5a5c');
      b.box([8, 0, 0], [20, 30, 46], '#a39576');
      b.at(8, 30, 0, Math.PI / 2, () =>
        b.roof([0, 0, 0], [46, 16, 20], '#4d5a5c'),
      );
      b.cone([42, 0, 0], 13, 13, 27, 10, '#a39576');
      b.cone([42, 27, 0], 13, 0, 13, 10, '#4d5a5c');
      for (let i = -3; i <= 3; i++)
        for (const side of [-1, 1]) {
          b.beam([i * 11, 24, side * 10], [i * 11, 8, side * 19], 1, '#8f8265');
          b.cone([i * 11, 0, side * 19], 1.6, 0.2, 26, 4, '#8f8265');
        }
      b.box([16, 0, 20], [13, 62, 13], '#a39576');
      b.cone([16, 62, 20], 8, 6, 9, 8, COPPER);
      b.cone([16, 71, 20], 4.4, 3.6, 9, 8, COPPER);
      b.cone([16, 80, 20], 3.4, 0, 17, 8, COPPER);
      for (const z of [-7.5, 7.5]) {
        b.box([-43, 0, z], [10, 50, 10], '#a39576');
        b.cone([-43, 50, z], 6.6, 0, 32, 8, DARK);
      }
      // Saint George's: two white towers behind
      for (const z of [-12, -2]) spire(b, 84, z, 7, 32, 12, DARK);
    },
  },
  {
    // the lookout tower on Petřín
    lat: 50.0835,
    lon: 14.3951,
    turn: 0.3,
    draw(b) {
      const legs = 4;
      for (let i = 0; i < legs; i++) {
        const a = (i / legs) * Math.PI * 2 + Math.PI / 4;
        const p = (r: number, y: number) =>
          [Math.cos(a) * r, y, Math.sin(a) * r] as const;
        const q = (r: number, y: number) =>
          [
            Math.cos(a + Math.PI / 2) * r,
            y,
            Math.sin(a + Math.PI / 2) * r,
          ] as const;
        b.beam(p(15, 0), p(8, 24), 1.5, '#6a5b4e');
        b.beam(p(8, 24), p(4.6, 54), 1.2, '#6a5b4e');
        for (const [r0, y0, r1, y1] of [
          [13, 8, 9.6, 18],
          [8, 24, 6.2, 38],
          [6.2, 38, 4.8, 52],
        ] as const) {
          b.beam(p(r0, y0), q(r1, y1), 0.55, '#7c6c5d');
          b.beam(q(r0, y0), p(r1, y1), 0.55, '#7c6c5d');
        }
      }
      b.cone([0, 20, 0], 10.5, 10.5, 3, 8, '#7c6c5d');
      b.cone([0, 52, 0], 6.8, 6.8, 5, 8, '#8d7a66', Kind.lamp);
      b.cone([0, 57, 0], 5, 0, 9, 8, DARK);
      b.beam([0, 62, 0], [0, 74, 0], 0.5, DARK);
    },
  },
  {
    // the television tower in Žižkov
    lat: 50.081,
    lon: 14.4513,
    turn: 0.4,
    draw(b) {
      const grey = '#c9cdcf';
      b.cone([0, 0, 0], 5.4, 4.6, 134, 12, grey);
      b.cone([0, 134, 0], 2.6, 2, 44, 8, '#e5e2dc');
      b.cone([0, 178, 0], 1.7, 0.5, 38, 6, '#c5472f');
      for (let i = 0; i < 2; i++) {
        const a = Math.PI * 0.62 + i * Math.PI * 0.76;
        const [x, z] = [Math.cos(a) * 12, Math.sin(a) * 12];
        b.cone([x, 0, z], 3.4, 3, 104 - i * 12, 10, grey);
        b.beam([x, 98 - i * 12, z], [0, 98 - i * 12, 0], 2, grey);
      }
      for (const [y, h] of [
        [62, 11],
        [92, 11],
      ] as const)
        for (let i = 0; i < 3; i++) {
          const a = i * ((Math.PI * 2) / 3) + 0.4;
          b.box(
            [Math.cos(a) * 9, y, Math.sin(a) * 9],
            [15, h, 10],
            '#aab4ba',
            Kind.plain,
            -a,
          );
          b.box(
            [Math.cos(a) * 9, y + 4, Math.sin(a) * 9],
            [15.4, 3, 10.4],
            '#48525a',
            Kind.lamp,
            -a,
          );
        }
    },
  },
  {
    // the church of Saint Peter and Paul at Vyšehrad
    lat: 50.0645,
    lon: 14.4178,
    turn: 0.15,
    draw(b) {
      b.box([8, 0, 0], [44, 19, 18], '#9d8f74');
      b.roof([8, 19, 0], [44, 12, 19], '#4b4f52');
      for (const z of [-7, 7]) {
        b.box([-17, 0, z], [8, 36, 8], '#9d8f74');
        b.cone([-17, 36, z], 5.4, 0, 25, 8, DARK);
      }
    },
  },
  {
    // Our Lady before Týn, and the tower of the Old Town Hall
    lat: 50.0877,
    lon: 14.4229,
    turn: 0.1,
    draw(b) {
      b.box([10, 0, 0], [44, 27, 24], STONE);
      b.roof([10, 27, 0], [44, 17, 25], '#6b4334');
      for (const z of [-10, 10]) {
        b.box([-15, 0, z], [10, 50, 10], '#8f8068');
        b.cone([-15, 50, z], 7.2, 0, 32, 8, '#3d3b3d');
        for (let i = 0; i < 4; i++) {
          const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
          b.cone(
            [-15 + Math.cos(a) * 6, 50, z + Math.sin(a) * 6],
            1.6,
            0,
            14,
            5,
            '#3d3b3d',
          );
        }
      }
      spire(b, -112, 6, 10, 46, 24, '#4d5a5c');
    },
  },
  {
    // the National Museum above Wenceslas Square
    lat: 50.0789,
    lon: 14.4307,
    turn: -0.7,
    draw(b) {
      b.box([0, 0, 0], [100, 24, 44], '#d9c59d');
      b.roof([0, 24, 0], [102, 8, 46], '#596064');
      b.box([0, 24, 14], [22, 14, 20], '#d9c59d');
      b.cone([0, 38, 14], 12, 7, 11, 8, COPPER, Kind.plain, { flat: true });
      b.cone([0, 49, 14], 5, 0, 10, 8, '#c9a24a');
      for (const x of [-45, 45]) spire(b, x, 14, 11, 28, 11, '#596064');
    },
  },
  {
    // the National Theatre at the river
    lat: 50.081,
    lon: 14.4134,
    turn: 1.4,
    draw(b) {
      b.box([0, 0, 0], [60, 24, 36], '#d3bd90');
      b.cone([0, 24, 0], 25, 17, 14, 4, '#54707e', Kind.plain, {
        flat: true,
        from: Math.PI / 4,
        to: Math.PI * 2.25,
      });
      b.cone([0, 38, 0], 17.5, 16, 1.6, 4, '#dcae4c', Kind.plain, {
        flat: true,
        from: Math.PI / 4,
        to: Math.PI * 2.25,
      });
    },
  },
  {
    // the memorial on Vítkov
    lat: 50.0886,
    lon: 14.4497,
    turn: 0.05,
    draw(b) {
      b.box([14, 0, 0], [60, 20, 20], '#d5cbb7');
      b.box([14, 20, 0], [26, 10, 21], '#d5cbb7');
      b.box([-40, 0, 0], [12, 10, 6], '#a99f8c');
      b.ball([-40, 15, 0], 4, '#4b5a4c', Kind.plain, { detail: 1, wide: 1.8 });
      b.beam([-37, 16, 0], [-33, 22, 0], 1.6, '#4b5a4c');
      b.beam([-40, 18, 0], [-40, 25, 0], 1.4, '#4b5a4c');
    },
  },
];

export function buildLandmarks(ground: Ground) {
  const b = new Builder();
  for (const { lat, lon, turn, draw } of landmarks) {
    const { x, z } = toModel({ lat, lon });
    b.at(x, ground(x, z) - 0.004, z, turn, () => draw(b), LIFE);
  }

  for (const bridge of bridges) {
    const points = bridge.points;
    const first = points[0];
    const last = points[points.length - 1];
    const isCharles = bridge.name === 'Karlův most';
    const y0 = ground(...first) + 0.012;
    const y1 = ground(...last) + 0.012;
    const total = points
      .slice(1)
      .reduce(
        (sum, p, i) =>
          sum + Math.hypot(p[0] - points[i][0], p[1] - points[i][1]),
        0,
      );
    const width = (bridge.width / 1000) * 1.7;
    let walked = 0;
    const deck = isCharles ? '#b39a70' : '#cfc4ae';
    for (let i = 1; i < points.length; i++) {
      const [a, c] = [points[i - 1], points[i]];
      const length = Math.hypot(c[0] - a[0], c[1] - a[1]);
      const pieces = Math.max(1, Math.round(length / 0.05));
      const turn = -Math.atan2(c[1] - a[1], c[0] - a[0]);
      for (let k = 0; k < pieces; k++) {
        const t = (walked + ((k + 0.5) / pieces) * length) / total;
        const x = a[0] + ((c[0] - a[0]) * (k + 0.5)) / pieces;
        const z = a[1] + ((c[1] - a[1]) * (k + 0.5)) / pieces;
        // both ends are level with the banks; the middle rises a little
        const y =
          Math.max(y0 + (y1 - y0) * t, Math.min(y0, y1)) +
          0.012 * Math.sin(Math.PI * t);
        b.box(
          [x, y, z],
          [length / pieces + 0.001, 0.011, width],
          deck,
          Kind.plain,
          turn,
        );
        for (const side of [-1, 1])
          b.at(x, y + 0.011, z, turn, () =>
            b.box(
              [0, 0, (side * width) / 2],
              [length / pieces + 0.001, 0.005, 0.003],
              isCharles ? '#8d7a58' : '#e6ddca',
            ),
          );
        if (k % 2 === (isCharles ? 0 : 1) || isCharles)
          b.box(
            [x, y - 0.09, z],
            [
              isCharles ? 0.017 : 0.011,
              0.092,
              width * (isCharles ? 1.25 : 0.9),
            ],
            isCharles ? '#9b855f' : '#b8ac95',
            Kind.plain,
            turn,
          );
        if (k % 2 === 0)
          b.ball([x, y + 0.026, z], 0.0036, '#ffd58a', Kind.lamp);
      }
      walked += length;
    }
    if (isCharles) {
      const angle = -Math.atan2(last[1] - first[1], last[0] - first[0]);
      for (const [p, y] of [
        [first, y0],
        [last, y1],
      ] as const)
        b.at(
          p[0],
          y,
          p[1],
          angle,
          () => spire(b, 0, 0, 13, 32, 22, '#3f3f43'),
          LIFE,
        );
    }
  }
  return b.build();
}

export function buildBoat(hull: string) {
  const b = new Builder();
  b.at(
    0,
    0,
    0,
    0,
    () => {
      b.quad(
        [-20, 0, -5],
        [-20, 5, -6],
        [14, 5, -6],
        [14, 0, -5],
        hull,
        Kind.bare,
      );
      b.quad([14, 0, 5], [14, 5, 6], [-20, 5, 6], [-20, 0, 5], hull, Kind.bare);
      b.quad([14, 0, -5], [14, 5, -6], [26, 6, 0], [24, 0, 0], hull, Kind.bare);
      b.quad([24, 0, 0], [26, 6, 0], [14, 5, 6], [14, 0, 5], hull, Kind.bare);
      b.quad([-20, 5, 6], [14, 5, 6], [14, 5, -6], [-20, 5, -6], '#d8c39a');
      b.triangle([14, 5, 6], [26, 6, 0], [14, 5, -6], '#d8c39a');
      b.quad(
        [-20, 0, 5],
        [-20, 5, 6],
        [-20, 5, -6],
        [-20, 0, -5],
        hull,
        Kind.bare,
      );
      b.box([-4, 5, 0], [24, 5, 8.6], '#f5ecd8');
      b.box([-4, 6.4, 0], [24.3, 2, 8.9], '#64788a', Kind.lamp);
      b.box([-4, 10, 0], [26, 0.9, 10], '#f8f3e6');
      b.box([5, 10.9, 0], [5, 3.6, 5], '#f5ecd8');
    },
    0.0021,
  );
  return b.build();
}
