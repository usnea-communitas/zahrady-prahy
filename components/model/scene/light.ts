/** The light over the model: its colours by the height of the sun. */
import { Color, Vector3, Vector4 } from 'three';

import { seasons, sunPosition, type SeasonId } from '@/lib/model/sun';

type Look = {
  sun: string;
  power: number;
  sky: string;
  skyPower: number;
  ground: string;
  haze: string;
};
/** Keys by the sun's height in degrees; colours between them are mixed. */
const looks: [number, Look][] = [
  [
    -10,
    {
      sun: '#a9bcf0',
      power: 0.36,
      sky: '#40527f',
      skyPower: 0.5,
      ground: '#2a2a40',
      haze: '#161d36',
    },
  ],
  [
    -4,
    {
      sun: '#c9a9cf',
      power: 0.45,
      sky: '#6a76a8',
      skyPower: 0.85,
      ground: '#4a3f5c',
      haze: '#5b5a86',
    },
  ],
  [
    1.5,
    {
      sun: '#ff9d5c',
      power: 1.9,
      sky: '#98a4cf',
      skyPower: 0.95,
      ground: '#8a6a63',
      haze: '#e7b39a',
    },
  ],
  [
    9,
    {
      sun: '#ffc184',
      power: 2.75,
      sky: '#a9bfdc',
      skyPower: 0.95,
      ground: '#97826c',
      haze: '#ecd3b6',
    },
  ],
  [
    24,
    {
      sun: '#ffe6bf',
      power: 2.9,
      sky: '#b4cfe6',
      skyPower: 1,
      ground: '#a2937a',
      haze: '#e3dfd0',
    },
  ],
  [
    55,
    {
      sun: '#fff4dd',
      power: 2.8,
      sky: '#bcd8ec',
      skyPower: 1.08,
      ground: '#a89c84',
      haze: '#dfe5de',
    },
  ],
];

export type LightState = {
  direction: Vector3;
  sun: Color;
  sky: Color;
  ground: Color;
  haze: Color;
  /** 0 by day, 1 at night: windows and lanterns. */
  night: number;
  season: Vector4;
};

export function seasonWeights(season: SeasonId) {
  const at = seasons.indexOf(season);
  return new Vector4(...seasons.map((_, index) => Number(index === at)));
}

const RAD = Math.PI / 180;
export function lightAt(moment: Date, season: SeasonId): LightState {
  const { azimuth, altitude } = sunPosition(moment);
  let index = looks.findIndex(([height]) => altitude < height);
  if (index < 0) index = looks.length;
  const low = looks[Math.max(0, index - 1)];
  const high = looks[Math.min(looks.length - 1, index)];
  const t = high[0] === low[0] ? 0 : (altitude - low[0]) / (high[0] - low[0]);
  const mixed = (key: 'sun' | 'sky' | 'ground' | 'haze') =>
    new Color(low[1][key]).lerp(new Color(high[1][key]), t);
  const number = (key: 'power' | 'skyPower') =>
    low[1][key] + (high[1][key] - low[1][key]) * t;
  // After dusk a drawn moon stands in the south-east; the two fade into each
  // other while neither throws a shadow worth looking at.
  const isNight = altitude < -4;
  const height = (isNight ? 38 : Math.max(altitude, 7)) * RAD;
  const turn = (isNight ? 128 : azimuth) * RAD;
  // snow throws the light of the sky and the sun back into the shadows, which
  // are then lighter and less blue
  const snowy = season === 'winter' && !isNight;
  const snow = snowy ? 1.55 : 1;
  return {
    direction: new Vector3(
      Math.sin(turn) * Math.cos(height),
      Math.sin(height),
      -Math.cos(turn) * Math.cos(height),
    ),
    sun: mixed('sun').multiplyScalar(number('power')),
    sky: mixed('sky')
      .lerp(new Color('#d8d2cf'), snowy ? 0.42 : 0)
      .multiplyScalar(number('skyPower') * snow),
    ground: mixed('ground').multiplyScalar(number('skyPower') * 0.85 * snow),
    haze: mixed('haze'),
    night: Math.min(1, Math.max(0, (3 - altitude) / 8)),
    season: seasonWeights(season),
  };
}
