'use client';

import { Pause, Play } from 'lucide-react';

import { useT } from '@/components/i18n/LocaleProvider';

/** Stops and starts everything that moves on the map by itself. */
export function MotionToggle({
  paused,
  onChange,
  reduced,
}: {
  paused: boolean;
  onChange: (paused: boolean) => void;
  reduced: boolean;
}) {
  const t = useT();
  const words = reduced
    ? t.footer.motionSystem
    : paused
      ? t.footer.motionResume
      : t.footer.motionPause;
  return (
    <button
      className="motion-toggle"
      type="button"
      onClick={() => onChange(!paused)}
      disabled={reduced}
      aria-pressed={reduced ? undefined : paused}
      aria-label={reduced ? words : t.footer.motionPause}
      title={words}
    >
      {paused || reduced ? <Play /> : <Pause />}
    </button>
  );
}
