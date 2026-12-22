/**
 * Search over everything the atlas knows about a garden, in both languages,
 * and the sentence that answers it. Admitted gaps stay out: "we did not find
 * step-free access" must not answer a search for step-free access.
 */
import {
  visitFacts,
  type GardenVisit,
  type VisitFactKey,
} from './garden-visits.ts';
import { categoryLabels, tagLabels, type Garden } from './garden-catalogue.ts';
import type { Locale, Localized } from './i18n.ts';

const locales: readonly Locale[] = ['cs', 'en'];

/** Lower case without accents, letter for letter, so places in the plain text
 * are places in the original. */
const plain = (value: string) =>
  Array.from(value, (letter) =>
    letter
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .toLowerCase()
      .slice(0, letter.length),
  ).join('');
export function normalizeSearch(value: string) {
  return plain(value.normalize('NFC')).trim();
}

/** Words people use for the same thing, as beginnings without accents. A word
 * that begins like one of a group finds what the whole group finds. */
const sameThing: readonly (readonly string[])[] = [
  ['pes', 'psa', 'psi', 'psu', 'psem', 'dog', 'pejsk'],
  ['pronaj', 'pronajm', 'rent'],
  ['hrist', 'playground', 'piskovist', 'sandpit', 'houpac', 'swing'],
  ['zahon', 'bed', 'beds', 'plot'],
  ['deti', 'dite', 'child', 'children', 'kid', 'kids'],
  ['bezbarier', 'wheelchair', 'vozick', 'step-free', 'step free'],
  ['kava', 'kavarn', 'coffee', 'cafe', 'bar'],
  ['ohnist', 'ohen', 'fire', 'gril', 'grill', 'barbecue', 'bbq'],
  ['vcel', 'bee', 'bees', 'beehive', 'ul', 'uly'],
  ['wc', 'zachod', 'toalet', 'toilet', 'socialni'],
  ['bus', 'buses', 'autobus', 'mhd', 'zastav'],
  ['dobrovoln', 'volunteer', 'brigad', 'work party', 'pomoc'],
  ['slepic', 'hen', 'hens', 'chicken'],
  ['kun', 'kone', 'konmi', 'horse', 'horses'],
  ['koza', 'kozy', 'kozick', 'goat', 'goats'],
  ['cena', 'cenik', 'price', 'cost', 'costs', 'kc', 'czk', 'poplat', 'fee'],
  ['permakultur', 'permacultur'],
  ['parkov', 'car park', 'parking'],
];
/** Beginnings too short to stand for longer words ("bar" is not "barvy"). */
const wholeWords = new Set(
  'pes psa psi psu bed beds bar kid kids bee bees ul uly hen hens kun kone fee kc czk koza kozy cost costs fire cafe wc bus buses'.split(
    ' ',
  ),
);

type Passage = { text: Localized; key?: VisitFactKey; own?: boolean };

/** Everything searchable about a garden; `own` is what its row already says. */
function passages(garden: Garden, visit: GardenVisit): Passage[] {
  const same = (text: string): Localized => ({ cs: text, en: text });
  return [
    { text: same(`${garden.name} ${garden.gloss ?? ''}`), own: true },
    { text: same(garden.district), own: true },
    { text: garden.area, own: true },
    { text: categoryLabels[garden.category], own: true },
    { text: garden.description },
    ...garden.tags.map((tag) => ({ text: tagLabels[tag], own: true })),
    ...visitFacts(visit)
      .filter(({ fact }) => fact.state === 'published')
      .map(({ key, fact }) => ({ key, text: fact.text })),
  ];
}

type Indexed = Passage & { plain: Record<Locale, string> };
const indexes = new Map<string, Indexed[]>();
function indexOf(garden: Garden, visit: GardenVisit) {
  let index = indexes.get(garden.id);
  if (!index) {
    index = passages(garden, visit).map((passage) => ({
      ...passage,
      plain: { cs: plain(passage.text.cs), en: plain(passage.text.en) },
    }));
    indexes.set(garden.id, index);
  }
  return index;
}

/** Whether a passage answers a word, in either language. A bare number names
 * a district, a house or a bus, never an hour, an area or a price. */
function says(passage: Indexed, word: RegExp) {
  const { key, own } = passage;
  if (word.source.includes('\\d') && !own)
    if (key !== 'entrance' && key !== 'transport') return false;
  return locales.some((locale) => word.test(passage.plain[locale]));
}

const letters = 'a-z0-9';
function pattern(word: string) {
  const forms = sameThing.find((group) =>
    group.some((form) =>
      wholeWords.has(form) || form.length < 4
        ? form === word
        : word.startsWith(form),
    ),
  );
  // A number is a whole number: "praha 3" must not find Praha 13.
  const one = (form: string) =>
    form.replace(/[^a-z0-9 ]/g, '\\$&') +
    (/^\d+$/.test(form)
      ? '(?!\\d)'
      : wholeWords.has(form)
        ? `(?![${letters}])`
        : '');
  const all = [...new Set([word, ...(forms ?? [])])].map(one);
  return new RegExp(`(?<![${letters}])(?:${all.join('|')})`);
}
export type SearchableGarden = Garden & { visit: GardenVisit };

/**
 * The words of a query as patterns. Czech bends its words, so a word nobody
 * uses in that form is tried without its last one or two letters.
 */
function patterns(query: string, all: readonly SearchableGarden[]) {
  return normalizeSearch(query)
    .split(/\s+/)
    .filter(Boolean)
    .map((word) => {
      const shorter = [word, word.slice(0, -1), word.slice(0, -2)].filter(
        (form, i) => i === 0 || (form.length >= 4 && !/\d/.test(form)),
      );
      const known = shorter
        .map(pattern)
        .find((form) =>
          all.some((garden) =>
            indexOf(garden, garden.visit).some((passage) =>
              says(passage, form),
            ),
          ),
        );
      return known ?? pattern(word);
    });
}
let last: { query: string; found: RegExp[] } | null = null;
function wordsOf(query: string, all: readonly SearchableGarden[]) {
  if (last?.query !== query) last = { query, found: patterns(query, all) };
  return last.found;
}

/** Whether a garden answers every word of a query, in either language. */
export function gardenMatches(
  garden: SearchableGarden,
  query: string,
  all: readonly SearchableGarden[],
) {
  const index = indexOf(garden, garden.visit);
  return wordsOf(query, all).every((word) =>
    index.some((passage) => says(passage, word)),
  );
}

/** Sentences end with a full stop before a capital, not in "10. 2. 2026". */
export function sentences(text: string) {
  return text.split(/(?<=[.!?])\s+(?=\p{Lu})/u);
}
/** One sentence that answers, cut where the found words begin and end. */
export type Answer = { before: string; found: string; after: string };
function answerIn(text: string, word: RegExp): Answer | null {
  for (const sentence of sentences(text)) {
    const match = word.exec(plain(sentence));
    if (!match) continue;
    // the whole word, not only its beginning
    const rest = /^[\p{L}\p{N}]*/u.exec(
      sentence.slice(match.index + match[0].length),
    )![0];
    const end = match.index + match[0].length + rest.length;
    return {
      before: sentence.slice(0, match.index),
      found: sentence.slice(match.index, end),
      after: sentence.slice(end),
    };
  }
  return null;
}

/** Why a garden is among the results, when its name and place do not say. */
export function searchAnswer(
  garden: SearchableGarden,
  query: string,
  locale: Locale,
  all: readonly SearchableGarden[],
): Answer | null {
  const index = indexOf(garden, garden.visit);
  for (const word of wordsOf(query, all)) {
    const isShown = index.some(
      (passage, i) => i < 3 && passage.own && says(passage, word),
    );
    if (isShown) continue;
    const passage = index.find((item) => !item.own && says(item, word));
    if (!passage) continue;
    const text = passage.text[locale];
    return answerIn(text, word) ?? { before: text, found: '', after: '' };
  }
  return null;
}

/** The sentence of a garden's facts that a filter stands on. */
export function factAnswer(
  garden: SearchableGarden,
  key: VisitFactKey | 'description',
  word: Localized<RegExp>,
  locale: Locale,
): Answer | null {
  const text =
    key === 'description' ? garden.description : garden.visit[key]?.text;
  return text ? answerIn(text[locale], word[locale]) : null;
}
