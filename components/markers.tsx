'use client';

import { Bookmark, Check } from 'lucide-react';
import type { CSSProperties } from 'react';

import { useLocale } from '@/components/i18n/LocaleProvider';
import type { View } from '@/components/light';
import { openWords } from '@/components/today';
import { categoryLabels, type Garden } from '@/lib/gardens';
import { shortName, smallDrawing } from '@/lib/look';
import type { MyGardens } from '@/lib/my-gardens';
import { gardenPoint, homeCamera, project } from '@/lib/model/camera';
import { HOME, nudge, placeOf } from '@/lib/picture/camera';
import type { Clock } from '@/lib/today';

/** Where a garden stands on the still pictures: in kilometres from the middle
 * of the drawn map, and in screen units on a wide and a tall model. */
function placesOn({ id, lat, lon }: Garden): CSSProperties {
  const at = placeOf({ lat, lon });
  const by = nudge(id, 50);
  const [wide, tall] = (['wide', 'tall'] as const).map((layout) =>
    project(homeCamera(layout), gardenPoint(id)),
  );
  return {
    '--px': (at.x + by.x - HOME.x).toFixed(3),
    '--py': (at.y + by.y - HOME.y).toFixed(3),
    '--wx': wide.x.toFixed(4),
    '--wy': wide.y.toFixed(4),
    '--tx': tall.x.toFixed(4),
    '--ty': tall.y.toFixed(4),
    zIndex: Math.round(500 + at.y * 20),
  } as CSSProperties;
}

/** The gardens on the map. On the drawing a button lies over the picture of
 * its garden; on the model it is a pin with that picture. */
export function GardenMarkers({
  gardens,
  view,
  selectedId,
  clock,
  planned,
  marks,
  refs,
  onSelect,
}: {
  gardens: readonly Garden[];
  view: View;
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
            {view === 'model' && (
              <span className="marker-pin" aria-hidden="true">
                <img src={smallDrawing(id)} alt="" width={200} height={200} />
              </span>
            )}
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
