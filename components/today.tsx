'use client';

// What the sources' schedules say about today (lib/today.ts). The static pages
// cannot know the day they are read on, so all of this appears after hydration.
import { ArrowRight } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';

import { useLocale } from '@/components/i18n/LocaleProvider';
import { isPastFact, type VisitFact } from '@/lib/garden-visits';
import { gardens } from '@/lib/gardens';
import type { Dictionary } from '@/lib/i18n';
import { isPlainClick, routePath } from '@/lib/routes';
import {
  formatDay,
  formatHours,
  freelyOpen,
  isUncertainDay,
  nextOpenDay,
  nextOpening,
  openState,
  pragueClock,
  schedules,
  shortTime,
  type Clock,
} from '@/lib/today';

/**
 * The clock in Prague, kept current; null until the page runs. With `time`,
 * the hour chosen on the slider of the model stands in for the present one.
 */
export function usePragueClock(time: string | null = null) {
  const [clock, setClock] = useState<Clock | null>(null);
  useEffect(() => {
    const read = () => setClock(pragueClock(new Date()));
    read();
    const timer = setInterval(read, 60_000);
    // a phone taken out of the pocket hours later
    document.addEventListener('visibilitychange', read);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', read);
    };
  }, []);
  return useMemo(
    () => clock && (time ? { ...clock, time } : clock),
    [clock, time],
  );
}

/** What is open, in one line under the title; opens the list. */
export function OpenToday({
  clock,
  planned,
  onOpen,
}: {
  clock: Clock | null;
  planned: string | null;
  onOpen: () => void;
}) {
  const { t } = useLocale();
  if (!clock) return null;
  const states = gardens.map(({ id }) => openState(id, clock));
  const open = states.filter(Boolean).length;
  const [next] = nextOpenDay(clock);
  const text = states.includes('now')
    ? planned
      ? t.today.openAt(shortTime(planned), open)
      : t.today.openNow(open)
    : next?.date === clock.date
      ? t.today.opens(shortTime(next.from))
      : t.today.freelyCount(open);
  return (
    <button type="button" className="open-today" onClick={onOpen}>
      <i aria-hidden="true" /> {text} <ArrowRight aria-hidden="true" />
    </button>
  );
}

/** Beside a garden in the list, and in the name of its marker. */
export function openWords(
  id: string,
  clock: Clock | null,
  planned: string | null,
  t: Dictionary,
) {
  const state = clock && openState(id, clock);
  if (!state) return null;
  const now = planned ? t.today.isOpenAt(shortTime(planned)) : t.today.isOpen;
  return { state, words: state === 'now' ? now : t.today.isFree };
}

/** One line under "When to come": today, or the next time. */
export function OpeningNote({ gardenId }: { gardenId: string }) {
  const { locale, t } = useLocale();
  const clock = usePragueClock();
  const next = clock && nextOpening(gardenId, clock);
  if (!next) return null;
  const isToday = next.date === clock.date;
  const what = schedules[gardenId].what?.[locale];
  return (
    <span className="opening-note" data-now={next.now || undefined}>
      <strong>{isToday ? t.today.openToday : t.today.openNext}</strong>{' '}
      {isToday ? '' : `${formatDay(next.date, locale)}, `}
      {formatHours(next)}
      {next.now ? ` · ${t.today.now}` : ''}
      {what ? ` (${what})` : ''}
      {isUncertainDay(clock.date) ? (
        <small>{t.today.holiday}</small>
      ) : (
        next.skipped && (
          <small>{t.today.skipped(formatDay(next.skipped, locale))}</small>
        )
      )}
    </span>
  );
}

/** Says so when the season a fact speaks of is over. */
export function PastSeasonNote({ fact }: { fact: VisitFact }) {
  const { t } = useLocale();
  const clock = usePragueClock();
  if (!clock || !isPastFact(fact, clock.date)) return null;
  return <small className="past-season">{t.preview.pastSeason}</small>;
}

/** The answer to "Where to today?" at the top of the list. */
export function TodayBoard({
  clock,
  planned,
  onSelect,
}: {
  clock: Clock | null;
  planned: string | null;
  onSelect: (id: string) => void;
}) {
  const { locale, t } = useLocale();
  if (!clock) return null;
  const openings = nextOpenDay(clock);
  const day = openings[0]?.date;
  const link = (id: string) => {
    const garden = gardens.find((item) => item.id === id)!;
    return (
      <a
        href={routePath({ locale, gardenId: id })}
        lang="cs"
        onClick={(event) => {
          if (!isPlainClick(event)) return;
          event.preventDefault();
          onSelect(id);
        }}
      >
        {garden.name}
      </a>
    );
  };
  return (
    <section className="today-board" aria-labelledby="today-title">
      <h3 id="today-title">
        {!day || day === clock.date
          ? t.today.title
          : t.today.nextTitle(formatDay(day, locale))}
      </h3>
      {day && (
        <ul>
          {openings.map((opening) => {
            const what = schedules[opening.gardenId].what?.[locale];
            return (
              <li key={opening.gardenId}>
                {link(opening.gardenId)}
                <small data-now={opening.now || undefined}>
                  {formatHours(opening)}
                  {opening.now
                    ? ` · ${planned ? t.today.at(shortTime(planned)) : t.today.now}`
                    : ''}
                  {what ? ` · ${what}` : ''}
                </small>
              </li>
            );
          })}
        </ul>
      )}
      <p>
        {t.today.freely}{' '}
        {Object.entries(freelyOpen).map(([id, what], index) => (
          <span key={id}>
            {index > 0 && ', '}
            {link(id)}
            {what && ` (${what[locale]})`}
          </span>
        ))}
        .
      </p>
      {isUncertainDay(clock.date) && <p>{t.today.holiday}</p>}
      <p>{t.today.note}</p>
    </section>
  );
}
