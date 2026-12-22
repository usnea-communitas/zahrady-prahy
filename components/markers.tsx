'use client';

import { Bookmark, Check } from 'lucide-react';
import type { CSSProperties } from 'react';

import { useLocale } from '@/components/i18n/LocaleProvider';
import { openWords } from '@/components/today';
import { categoryLabels, type Garden } from '@/lib/gardens';
import { shortName, smallPicture } from '@/lib/look';
import type { MyGardens } from '@/lib/my-gardens';
import { gardenPoint, homeCamera, project } from '@/lib/model/camera';
import { gardenPlace, NUDGES, PLANE } from '@/lib/picture/camera';
import type { Clock } from '@/lib/today';

/** Where a garden stands on the still pictures: from the upper left corner of
 * the painting, and in screen units on a wide and a tall model. */
function placesOn({ id }: Garden): CSSProperties {
  const at = gardenPlace(id, 90);
  const [wide, tall] = (['wide', 'tall'] as const).map((layout) =>
    project(homeCamera(layout), gardenPoint(id)),
  );
  return {
    '--px': (at.x - PLANE.left).toFixed(3),
    '--py': (at.y - PLANE.top).toFixed(3),
    '--nx': NUDGES[id]?.x ?? 0,
    '--ny': NUDGES[id]?.y ?? 0,
    '--wx': wide.x.toFixed(4),
    '--wy': wide.y.toFixed(4),
    '--tx': tall.x.toFixed(4),
    '--ty': tall.y.toFixed(4),
    zIndex: Math.round(500 + at.y * 30),
  } as CSSProperties;
}

/** The gardens on either map: round pictures of them, each with its name. */
export function GardenMarkers({
  gardens,
  selectedId,
  clock,
  planned,
  marks,
  refs,
  onSelect,
}: {
  gardens: readonly Garden[];
  selectedId: string;
  clock: Clock | null;
  planned: string | null;
  marks: MyGardens;
  refs: React.RefObject<Record<string, HTMLElement | null>>;
  onSelect: (id: string) => void;
}) {
  const { locale, t } = useLocale();
  return (
    <fieldset className="garden-markers">
      <legend className="sr-only">{t.map.markersLegend}</legend>
      {gardens.map((garden) => {
        const { id } = garden;
        const mark = marks[id];
        const open = openWords(id, clock, planned, t);
        const words = [
          t.map.markerLabel(
            garden.name,
            garden.district,
            categoryLabels[garden.category][locale],
          ),
          open?.words,
          mark && (mark === 'been' ? t.map.markBeen : t.map.markWant),
        ];
        return (
          <button
            key={id}
            ref={(node) => {
              refs.current[id] = node;
            }}
            type="button"
            data-garden={id}
            data-open={open?.state}
            className={`garden-marker${selectedId === id ? ' is-selected' : ''}`}
            style={placesOn(garden)}
            onClick={() => onSelect(id)}
            aria-label={words.filter(Boolean).join(', ')}
            aria-pressed={selectedId === id}
          >
            <span className="marker-pin" aria-hidden="true">
              <img src={smallPicture(id)} alt="" width={240} height={240} />
            </span>
            <span className="marker-name" aria-hidden="true" lang="cs">
              {mark && (mark === 'been' ? <Check /> : <Bookmark />)}
              {shortName(id)}
            </span>
          </button>
        );
      })}
    </fieldset>
  );
}
