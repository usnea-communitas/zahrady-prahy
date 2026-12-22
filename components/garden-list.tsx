'use client';

import { Check, Footprints, MapPin, Search, X } from 'lucide-react';

import { useLocale } from '@/components/i18n/LocaleProvider';
import { openWords, TodayBoard } from '@/components/today';
import type { AtlasNavigation } from '@/lib/atlas-navigation';
import {
  categoryLabels,
  filterOptions,
  gardens,
  resultAnswer,
  walkUrl,
  type FilterId,
  type Garden,
  type GardenCategory,
} from '@/lib/gardens';
import { cover, smallDrawing } from '@/lib/look';
import type { ModelLabel } from '@/lib/model/labels';
import { countMarks, type MyGardens } from '@/lib/my-gardens';
import { isPlainClick, routePath } from '@/lib/routes';
import type { Clock } from '@/lib/today';

type Props = {
  navigation: AtlasNavigation;
  onNavigate: (patch: Partial<AtlasNavigation>) => void;
  found: readonly Garden[];
  /** Districts, parks and landmarks the search names. */
  places: readonly ModelLabel[];
  onPlace: (place: ModelLabel) => void;
  clock: Clock | null;
  planned: string | null;
  marks: MyGardens;
  wanted: readonly string[];
  onSelect: (id: string) => void;
};

/** Everything beside the map while no garden is open: search, what is open
 * today, and the gardens themselves. */
export function GardenList({
  navigation,
  onNavigate,
  found,
  places,
  onPlace,
  clock,
  planned,
  marks,
  wanted,
  onSelect,
}: Props) {
  const { locale, t } = useLocale();
  const { query, filters, category } = navigation;
  const isSearch = Boolean(query || category || filters.length);
  const walk = walkUrl(wanted);
  const { been, want } = countMarks(marks);
  const reset = () => onNavigate({ query: '', filters: [], category: null });
  const toggle = (id: FilterId) =>
    onNavigate({
      filters: filters.includes(id)
        ? filters.filter((other) => other !== id)
        : [...filters, id],
    });

  return (
    <>
      <search className="search-block">
        <div className="search-shell">
          <Search aria-hidden="true" />
          <input
            type="text"
            enterKeyHint="search"
            autoComplete="off"
            value={query}
            onChange={(event) =>
              onNavigate({ query: event.target.value.slice(0, 200) })
            }
            placeholder={t.header.searchPlaceholder}
            aria-label={t.header.searchLabel}
          />
          {query && (
            <button
              className="clear-search"
              type="button"
              onClick={() => onNavigate({ query: '' })}
              aria-label={t.header.clearSearch}
            >
              <X />
            </button>
          )}
        </div>
      </search>

      {places.length > 0 && (
        <div className="directory-places">
          <strong>{t.directory.places}</strong>
          {places.map((place) => (
            <button key={place.id} type="button" onClick={() => onPlace(place)}>
              <MapPin aria-hidden="true" /> {place.name[locale]}
            </button>
          ))}
        </div>
      )}

      {!isSearch && (
        <TodayBoard clock={clock} planned={planned} onSelect={onSelect} />
      )}

      {walk && !isSearch && (
        <p className="directory-route">
          <a href={walk} target="_blank" rel="noreferrer">
            <Footprints aria-hidden="true" />
            {t.directory.route(wanted.length)}
          </a>
          <small>{t.directory.routeNote}</small>
        </p>
      )}

      <section className="garden-directory" aria-labelledby="directory-title">
        <div className="directory-heading">
          <h2 id="directory-title" aria-live="polite">
            {isSearch
              ? t.directory.found(found.length)
              : t.directory.title(gardens.length)}
          </h2>
          {isSearch && (
            <button className="text-action" type="button" onClick={reset}>
              {t.empty.reset}
            </button>
          )}
        </div>
        <fieldset className="wishes" id="garden-filters">
          <legend>{t.filterTray.title}</legend>
          {filterOptions.map(({ id, label }) => {
            const isOn = filters.includes(id);
            return (
              <button
                key={id}
                type="button"
                aria-pressed={isOn}
                onClick={() => toggle(id)}
              >
                {isOn && <Check aria-hidden="true" />}
                {label[locale]}
              </button>
            );
          })}
          <select
            className={category ? 'is-on' : undefined}
            value={category ?? ''}
            aria-label={t.filterTray.kinds}
            onChange={(event) =>
              onNavigate({
                category: (event.target.value || null) as GardenCategory | null,
              })
            }
          >
            <option value="">{t.filterTray.allKinds}</option>
            {Object.entries(categoryLabels).map(([id, label]) => (
              <option key={id} value={id}>
                {label[locale]}
              </option>
            ))}
          </select>
        </fieldset>
        {!isSearch && been + want > 0 && (
          <p className="directory-marks">
            {t.directory.marks(been, want, gardens.length)}
          </p>
        )}
        {found.length === 0 && (
          <p className="directory-empty">{t.empty.hint}</p>
        )}
        <ul className={isSearch ? 'garden-rows' : 'garden-labels'}>
          {found.map((garden) => {
            const { id } = garden;
            const open = openWords(id, clock, planned, t);
            const answer = resultAnswer(garden, query, filters, locale);
            return (
              <li key={id} className={`cover-${cover(id)}`}>
                <a
                  href={routePath({ locale, gardenId: id })}
                  onClick={(event) => {
                    if (!isPlainClick(event)) return;
                    event.preventDefault();
                    onSelect(id);
                  }}
                >
                  <img
                    src={smallDrawing(id)}
                    srcSet={`${smallDrawing(id)} 200w, /gardens/${id}-medium.webp 440w`}
                    sizes={isSearch ? '96px' : '200px'}
                    alt=""
                    width={200}
                    height={200}
                    loading="lazy"
                    decoding="async"
                  />
                  <span className="label-text">
                    <strong lang="cs">{garden.name}</strong>
                    <small>
                      {garden.district}, {garden.area[locale]}
                    </small>
                    {open && (
                      <small className="directory-open" data-open={open.state}>
                        {open.words}
                      </small>
                    )}
                    {marks[id] && (
                      <small className="directory-mark">
                        {marks[id] === 'been' ? t.map.markBeen : t.map.markWant}
                      </small>
                    )}
                    {isSearch && answer && (
                      <small className="directory-answer">
                        {answer.before}
                        {answer.found && <mark>{answer.found}</mark>}
                        {answer.after}
                      </small>
                    )}
                  </span>
                </a>
              </li>
            );
          })}
        </ul>
      </section>
    </>
  );
}
