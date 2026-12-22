/** What a garden record consists of, and the words for its kinds and features. */
import type { Localized } from './i18n.ts';

export type GardenCategory =
  | 'community'
  | 'urban-farm'
  | 'education'
  | 'courtyard'
  | 'nature';

export const categoryLabels: Record<GardenCategory, Localized> = {
  community: { cs: 'Komunitní zahrada', en: 'Community garden' },
  'urban-farm': { cs: 'Městská farma', en: 'Urban farm' },
  education: { cs: 'Vzdělávací zahrada', en: 'Educational garden' },
  courtyard: { cs: 'Vnitroblok', en: 'Courtyard garden' },
  nature: { cs: 'Přírodní zahrada', en: 'Natural garden' },
};

export type GardenTag =
  | 'beds'
  | 'volunteering'
  | 'animals'
  | 'compost'
  | 'accessible'
  | 'eco-centre'
  | 'orchard'
  | 'children'
  | 'events'
  | 'families'
  | 'book-box'
  | 'public'
  | 'housing-estate'
  | 'neighbourhood'
  | 'school'
  | 'workshops'
  | 'new-place'
  | 'ecology';

export const tagLabels: Record<GardenTag, Localized> = {
  beds: { cs: 'záhonky', en: 'garden beds' },
  volunteering: { cs: 'dobrovolnictví', en: 'volunteering' },
  animals: { cs: 'zvířata', en: 'animals' },
  compost: { cs: 'kompost', en: 'compost' },
  accessible: { cs: 'bezbariérové', en: 'wheelchair accessible' },
  'eco-centre': { cs: 'ekocentrum', en: 'eco-centre' },
  orchard: { cs: 'sad', en: 'orchard' },
  children: { cs: 'pro děti', en: 'for children' },
  events: { cs: 'akce', en: 'events' },
  families: { cs: 'rodiny', en: 'families' },
  'book-box': { cs: 'knihobudka', en: 'book exchange box' },
  public: { cs: 'veřejná', en: 'public' },
  'housing-estate': { cs: 'sídliště', en: 'housing estate' },
  neighbourhood: { cs: 'sousedství', en: 'neighbourhood' },
  school: { cs: 'školní', en: 'school grounds' },
  workshops: { cs: 'workshopy', en: 'workshops' },
  'new-place': { cs: 'nové místo', en: 'new place' },
  ecology: { cs: 'ekologie', en: 'ecology' },
};

/** A garden without its visiting facts, which `gardens.ts` adds. */
export type Garden = {
  artPosition: { x: number; y: number };
  id: string;
  /** Proper name as the garden calls itself (Czech). */
  name: string;
  /** Optional English gloss of the name, shown next to it in the English UI. */
  gloss?: string;
  /** Neighbourhood, a proper noun. */
  district: string;
  /** Administrative district, e.g. Praha 7 / Prague 7. */
  area: Localized;
  description: Localized;
  tags: GardenTag[];
  lat: number;
  lon: number;
  locationStatus?: Localized;
  sourceUrl: string;
  illustration: string;
  category: GardenCategory;
};
