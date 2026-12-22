/** Names written over the model, so a visitor finds their bearings. */
import type { Localized } from '../i18n.ts';
import { toModel } from './geo.ts';

const place = (
  id: string,
  lat: number,
  lon: number,
  lift: number,
  name: Localized,
) => ({ id, name, lift, ...toModel({ lat, lon }) });

export const landmarkLabels = [
  place('castle', 50.0905, 14.4005, 0.24, {
    en: 'Prague Castle',
    cs: 'Pražský hrad',
  }),
  place('petrin', 50.0835, 14.3951, 0.21, { en: 'Petřín', cs: 'Petřín' }),
  place('zizkov', 50.081, 14.4513, 0.46, {
    en: 'Žižkov Tower',
    cs: 'Žižkovský vysílač',
  }),
  place('vysehrad', 50.0645, 14.4178, 0.17, {
    en: 'Vyšehrad',
    cs: 'Vyšehrad',
  }),
] as const;
