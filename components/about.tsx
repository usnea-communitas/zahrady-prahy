'use client';

import { X } from 'lucide-react';
import type { Ref } from 'react';

import { useT } from '@/components/i18n/LocaleProvider';
import { OfflineCopy } from '@/components/offline-copy';

/** What the atlas is, what its maps are made of, and a copy for the road. */
export function AboutDialog({ ref }: { ref: Ref<HTMLDialogElement> }) {
  const t = useT();
  return (
    <dialog
      ref={ref}
      className="about-dialog"
      aria-labelledby="about-title"
      // a click beside it closes it as well
      closedby="any"
    >
      <form method="dialog" className="about-content">
        <button
          type="submit"
          className="round-button about-close"
          aria-label={t.dialog.close}
        >
          <X />
        </button>
        <h2 id="about-title">{t.about.title}</h2>
        <p className="about-lead">{t.about.lead}</p>
        <h3>{t.about.why}</h3>
        <p>{t.about.whyText}</p>
        <h3>{t.about.maps}</h3>
        <p>{t.about.drawingText}</p>
        <p>{t.model.about}</p>
        <p className="about-credits">{t.model.credits}</p>
        <OfflineCopy />
        <button type="submit" className="big-button">
          {t.about.close}
        </button>
      </form>
    </dialog>
  );
}
