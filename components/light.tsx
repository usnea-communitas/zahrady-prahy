'use client';

// The light over both maps. They rest in the daylight of a summer day; the
// visitor may ask for the present moment, for an hour of today, which also
// says what will be open then, or for the colours of another season.
import { Clock3, Flower2, Leaf, Snowflake, Sun, SunMoon } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';

import { useLocale } from '@/components/i18n/LocaleProvider';
import { dayStrip } from '@/lib/model/sky';
import {
  clockText,
  pragueClock,
  pragueMoment,
  seasons,
  sunTimes,
  type SeasonId,
} from '@/lib/model/sun';
import { DAYLIGHT } from '@/lib/picture/still';

const seasonIcons = {
  spring: Flower2,
  summer: Sun,
  autumn: Leaf,
  winter: Snowflake,
} satisfies Record<SeasonId, typeof Sun>;

/** Nothing chosen (daylight), the present kept up with, or minutes since midnight. */
type Hour = 'rest' | 'now' | number;
export type View = 'drawing' | 'model';

export function useLight() {
  const [now, setNow] = useState<Date | null>(null);
  const [hour, setHour] = useState<Hour>('rest');
  const [season, setSeason] = useState<SeasonId>('summer');
  // the clock in Prague, once the page runs in a browser
  useEffect(() => {
    const tick = () => setNow(new Date());
    tick();
    const timer = setInterval(tick, 60_000);
    return () => clearInterval(timer);
  }, []);
  return useMemo(() => {
    if (!now) return null;
    const today = pragueClock(now);
    const minutes = typeof hour === 'number' ? hour : today.minutes;
    return {
      hour,
      setHour,
      season,
      setSeason,
      minutes,
      moment: hour === 'rest' ? DAYLIGHT : pragueMoment(today, minutes),
      strip: dayStrip(today),
      ...sunTimes(today),
      /** The chosen hour of today for "what is open", or null for now. */
      planned:
        typeof hour === 'number' ? clockText(hour).padStart(5, '0') : null,
    };
  }, [now, hour, season]);
}
export type Light = NonNullable<ReturnType<typeof useLight>>;

export function LightDock({ light }: { light: Light }) {
  const { t } = useLocale();
  const [open, setOpen] = useState(false);
  const m = t.model;
  return (
    <div className="light-dock">
      <button
        type="button"
        className="light-toggle"
        aria-expanded={open}
        aria-controls="light-panel"
        onClick={() => setOpen(!open)}
      >
        <SunMoon aria-hidden="true" />
        <span>{m.light}</span>
        {typeof light.hour === 'number' && <b>{clockText(light.minutes)}</b>}
      </button>
      <fieldset className="light-panel" id="light-panel" hidden={!open}>
        <legend className="sr-only">{m.light}</legend>
        <div className="light-time">
          <button
            type="button"
            onClick={() => light.setHour(light.hour === 'now' ? 'rest' : 'now')}
            aria-pressed={light.hour === 'now'}
            title={m.nowTitle}
          >
            <Clock3 aria-hidden="true" /> {m.now}
          </button>
          <div className="light-day">
            <input
              type="range"
              min={0}
              max={1435}
              step={5}
              value={light.minutes}
              onChange={(event) => light.setHour(Number(event.target.value))}
              aria-label={m.time}
              aria-valuetext={clockText(light.minutes)}
              style={{ background: light.strip }}
            />
            <span
              aria-hidden="true"
              style={{ left: `${(light.sunrise / 1440) * 100}%` }}
            >
              {clockText(light.sunrise)}
            </span>
            <span
              aria-hidden="true"
              style={{ left: `${(light.sunset / 1440) * 100}%` }}
            >
              {clockText(light.sunset)}
            </span>
          </div>
          <output aria-hidden="true">{clockText(light.minutes)}</output>
        </div>
        <div className="light-seasons">
          {seasons.map((id) => {
            const Icon = seasonIcons[id];
            return (
              <button
                key={id}
                type="button"
                aria-pressed={light.season === id}
                onClick={() => light.setSeason(id)}
              >
                <Icon aria-hidden="true" /> {m.seasons[id]}
              </button>
            );
          })}
        </div>
        <p>{m.lightNote}</p>
      </fieldset>
    </div>
  );
}
