'use client';

import {
  ArrowLeft,
  Bookmark,
  Check,
  Clock3,
  MapPin,
  Navigation,
  Printer,
  Share2,
} from 'lucide-react';
import { useState } from 'react';

import { useLocale } from '@/components/i18n/LocaleProvider';
import { OpeningNote, openWords, PastSeasonNote } from '@/components/today';
import { gardenShareUrl } from '@/lib/atlas-navigation';
import {
  type GardenVisit,
  type VisitFact,
  type VisitFactKey,
  visitCheckedAt,
  visitFacts,
} from '@/lib/garden-visits';
import {
  mapyUrl,
  navigationUrl,
  nearestGardens,
  tagLabels,
  type Garden,
} from '@/lib/gardens';
import { formatDate } from '@/lib/i18n';
import { cover, drawing, smallDrawing } from '@/lib/look';
import type { GardenMark } from '@/lib/my-gardens';
import { isPlainClick, routePath } from '@/lib/routes';
import {
  formatDay,
  formatHours,
  nextOpening,
  schedules,
  type Clock,
} from '@/lib/today';

/** The question each visiting fact answers. */
const visitFactLabels = {
  special: 'special',
  hours: 'when',
  access: 'access',
  entrance: 'where',
  transport: 'transport',
  accessibility: 'accessibility',
  participation: 'participation',
} as const satisfies Record<VisitFactKey, string>;

/** Three questions whose missing answer needs no words of its own. */
const plainGaps = new Set<VisitFactKey>([
  'hours',
  'transport',
  'accessibility',
]);
const isPlainGap = (key: VisitFactKey, fact: VisitFact) =>
  fact.state === 'not-found' && plainGaps.has(key);

function uniqueVisitSources(visit: GardenVisit) {
  const sources = visitFacts(visit).flatMap(({ fact }) => fact.sources);
  return sources.filter(
    ({ url }, index) =>
      sources.findIndex((candidate) => candidate.url === url) === index,
  );
}

/** What the sources leave out, in one line instead of three. */
function UnpublishedFacts({ visit }: { visit: GardenVisit }) {
  const { t } = useLocale();
  const missing = visitFacts(visit).filter(({ key, fact }) =>
    isPlainGap(key, fact),
  );
  if (!missing.length) return null;
  const what = missing
    .map(({ key }) => t.preview[visitFactLabels[key]])
    .map((label, i) => (i ? label.toLowerCase() : label))
    .join(', ');
  return (
    <div className="visit-fact">
      <dt>{t.preview.notPublished}</dt>
      <dd data-state="not-found">{t.preview.notPublishedText(what)}</dd>
    </div>
  );
}

/** What somebody on the way needs first: is it open, where is the way in. */
function GardenPractical({
  garden,
  clock,
  planned,
}: {
  garden: Garden;
  clock: Clock | null;
  planned: string | null;
}) {
  const { locale, t } = useLocale();
  const open = openWords(garden.id, clock, planned, t);
  const next = clock && nextOpening(garden.id, clock);
  const what = next && schedules[garden.id].what?.[locale];
  const { entrance } = garden.visit;
  if (!open && !next && !entrance) return null;
  return (
    <ul className="preview-practical">
      {(open || next) && (
        <li data-open={open?.state}>
          <Clock3 aria-hidden="true" />
          <span>
            {open && <strong>{open.words}</strong>}{' '}
            {next &&
              `${next.date === clock.date ? '' : `${formatDay(next.date, locale)}, `}${formatHours(next)}${what ? ` (${what})` : ''}`}
          </span>
        </li>
      )}
      {entrance && (
        <li>
          <MapPin aria-hidden="true" />
          <span>{entrance.text[locale]}</span>
        </li>
      )}
    </ul>
  );
}

type Props = {
  garden: Garden;
  clock: Clock | null;
  planned: string | null;
  mark: GardenMark | undefined;
  onMark: (mark: GardenMark) => void;
  onClose: () => void;
  onNearby: (id: string) => void;
};

/** One garden: everything the atlas knows, beside the map that shows it. */
export function GardenDetail({
  garden,
  clock,
  planned,
  mark,
  onMark,
  onClose,
  onNearby,
}: Props) {
  const { locale, t } = useLocale();
  const { id, visit } = garden;
  const [shared, setShared] = useState<'copied' | 'fallback' | ''>('');

  async function share() {
    const url = gardenShareUrl(new URL(window.location.href), id, locale).href;
    // A phone has its own share sheet; elsewhere the link is copied.
    if (
      typeof navigator.share === 'function' &&
      window.matchMedia('(pointer: coarse)').matches
    ) {
      try {
        await navigator.share({ title: garden.name, url });
        return;
      } catch (error) {
        if (error instanceof DOMException && error.name === 'AbortError')
          return;
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      setShared('copied');
    } catch {
      setShared('fallback');
    }
  }

  return (
    <article className="garden-preview" aria-labelledby="garden-name">
      <button className="preview-close" type="button" onClick={onClose}>
        <ArrowLeft aria-hidden="true" /> {t.preview.close}
      </button>
      <div className={`preview-cover cover-${cover(id)}`}>
        <img
          src={`/gardens/${id}-medium.webp`}
          srcSet={`/gardens/${id}-medium.webp 440w, ${drawing(id)} 960w`}
          sizes="(max-width: 1199px) and (orientation: portrait) 92vw, 380px"
          alt={t.preview.illustrationAlt(garden.name)}
          width={960}
          height={960}
        />
      </div>
      <div className="preview-body">
        <h2 id="garden-name" lang="cs">
          {garden.name}
        </h2>
        {locale !== 'cs' && garden.gloss && (
          <p className="preview-gloss">{garden.gloss}</p>
        )}
        <p className="preview-place">
          {garden.district}, {garden.area[locale]}{' '}
          {garden.locationStatus && <em>{garden.locationStatus[locale]}</em>}
        </p>
        <GardenPractical garden={garden} clock={clock} planned={planned} />
        <p className="preview-description">{garden.description[locale]}</p>
        <ul className="tag-list" aria-label={t.preview.tagsLabel}>
          {garden.tags.map((tag) => (
            <li key={tag}>{tagLabels[tag][locale]}</li>
          ))}
        </ul>
        <fieldset className="garden-marks">
          <legend className="sr-only">{t.preview.marksLabel}</legend>
          <button
            type="button"
            aria-pressed={mark === 'want'}
            onClick={() => onMark('want')}
          >
            <Bookmark aria-hidden="true" /> {t.preview.want}
          </button>
          <button
            type="button"
            aria-pressed={mark === 'been'}
            onClick={() => onMark('been')}
          >
            <Check aria-hidden="true" /> {t.preview.been}
          </button>
        </fieldset>

        <section className="visit-note" aria-label={t.preview.visit}>
          <dl className="visit-facts">
            {visitFacts(visit)
              .filter(({ key, fact }) => !isPlainGap(key, fact))
              .map(({ key, fact }) => (
                <div className="visit-fact" key={key}>
                  <dt>{t.preview[visitFactLabels[key]]}</dt>
                  <dd data-state={fact.state}>
                    {fact.text[locale]}
                    {fact.appliesTo && <small>{fact.appliesTo[locale]}</small>}
                    <PastSeasonNote fact={fact} />
                    {key === 'hours' && <OpeningNote gardenId={id} />}
                  </dd>
                </div>
              ))}
            <UnpublishedFacts visit={visit} />
          </dl>
          <div className="visit-sources">
            <h3>
              {t.preview.sourcesChecked(
                formatDate(visitCheckedAt(visit), locale),
              )}
            </h3>
            <ul>
              {uniqueVisitSources(visit).map((source) => (
                <li key={source.url}>
                  <a href={source.url} target="_blank" rel="noreferrer">
                    {source.label[locale]}
                  </a>
                </li>
              ))}
              <li>
                <a
                  className="source-link"
                  href={garden.sourceUrl}
                  target="_blank"
                  rel="noreferrer"
                >
                  {t.preview.sourceLink}
                </a>
              </li>
            </ul>
            <p className="visit-disclaimer">
              {t.preview.disclaimer}
              {garden.locationStatus ? t.preview.disclaimerAlsoApprox : ''}.
            </p>
          </div>
        </section>

        <section className="nearby" aria-labelledby="nearby-title">
          <h3 id="nearby-title">{t.preview.nearby}</h3>
          <ul>
            {nearestGardens(garden).map(
              ({ garden: other, km, approximate }) => (
                <li key={other.id} className={`cover-${cover(other.id)}`}>
                  <a
                    href={routePath({ locale, gardenId: other.id })}
                    onClick={(event) => {
                      if (!isPlainClick(event)) return;
                      event.preventDefault();
                      onNearby(other.id);
                    }}
                  >
                    <img
                      src={smallDrawing(other.id)}
                      alt=""
                      width={200}
                      height={200}
                      loading="lazy"
                    />
                    <span lang="cs">{other.name}</span>
                    <small>{t.preview.distance(km, approximate)}</small>
                  </a>
                </li>
              ),
            )}
          </ul>
          <p>{t.preview.nearbyNote}</p>
        </section>
        <button
          type="button"
          className="text-action print-link"
          onClick={() => window.print()}
        >
          <Printer aria-hidden="true" /> {t.preview.print}
        </button>
      </div>
      <div className="preview-actions">
        <a
          className="big-button"
          href={mapyUrl(garden)}
          target="_blank"
          rel="noreferrer"
          aria-label={t.preview.openInMapyLabel}
        >
          <Navigation aria-hidden="true" /> {t.preview.openInMapy}
        </a>
        <a
          className="big-button is-quiet"
          href={navigationUrl(garden)}
          target="_blank"
          rel="noreferrer"
          aria-label={t.preview.openInMapLabel}
        >
          {t.preview.openInMap}
        </a>
        <button
          type="button"
          className="round-button share-button"
          onClick={share}
          aria-label={t.preview.share}
          title={t.preview.share}
        >
          <Share2 />
        </button>
        <output className="share-feedback" aria-live="polite">
          {shared === 'copied'
            ? t.preview.shareCopied
            : shared === 'fallback'
              ? t.preview.shareFallback
              : ''}
        </output>
      </div>
    </article>
  );
}
