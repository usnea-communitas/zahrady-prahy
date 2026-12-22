'use client';

import { LoaderCircle, Music2, Pause } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';

import { useT } from '@/components/i18n/LocaleProvider';

type SoundState = 'idle' | 'loading' | 'playing' | 'paused' | 'error';
const VOLUME = 0.38;

/** The soundscape: it plays only after this button is pressed. */
export function Sound() {
  const t = useT();
  const audioRef = useRef<HTMLAudioElement>(null);
  const fadeRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const [state, setState] = useState<SoundState>('idle');

  const endFade = useCallback(() => {
    if (fadeRef.current !== null) clearInterval(fadeRef.current);
    fadeRef.current = null;
  }, []);
  const fade = useCallback(
    (
      audio: HTMLAudioElement,
      volume: number,
      time: number,
      then?: () => void,
    ) => {
      endFade();
      const from = audio.volume;
      const start = performance.now();
      fadeRef.current = setInterval(() => {
        const t = Math.min((performance.now() - start) / time, 1);
        audio.volume = from + (volume - from) * (1 - (1 - t) ** 3);
        if (t < 1) return;
        endFade();
        then?.();
      }, 16);
    },
    [endFade],
  );
  const pause = useCallback(
    (audio: HTMLAudioElement) => {
      setState('paused');
      fade(audio, 0, 240, () => {
        audio.pause();
        audio.volume = VOLUME;
      });
    },
    [fade],
  );
  useEffect(() => {
    const onVisibility = () => {
      const audio = audioRef.current;
      if (document.hidden && audio && !audio.paused) pause(audio);
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      endFade();
    };
  }, [pause, endFade]);

  async function toggle() {
    const audio = audioRef.current;
    if (!audio) return;
    if (state === 'loading' || !audio.paused) {
      pause(audio);
      return;
    }
    endFade();
    audio.volume = 0;
    setState('loading');
    try {
      await audio.play();
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return;
      setState('error');
    }
  }
  const onWait = () => {
    if (!audioRef.current?.paused) setState('loading');
  };

  const playing = state === 'playing';
  return (
    <>
      <button
        className={`round-button header-sound is-${state}`}
        type="button"
        onClick={toggle}
        aria-label={playing ? t.sound.pause : t.sound.play}
        aria-pressed={playing}
        aria-busy={state === 'loading'}
        title={playing ? t.sound.pauseShort : t.sound.playShort}
      >
        {state === 'loading' ? (
          <LoaderCircle className="spinner" />
        ) : playing ? (
          <Pause />
        ) : (
          <Music2 />
        )}
      </button>
      {/* The instrumental soundscape contains no spoken word, so there is nothing to caption. */}
      {/* oxlint-disable-next-line jsx-a11y/media-has-caption */}
      <audio
        ref={audioRef}
        loop
        preload="none"
        onPlaying={() => {
          setState('playing');
          const audio = audioRef.current;
          if (audio) fade(audio, VOLUME, 720);
        }}
        onWaiting={onWait}
        onStalled={onWait}
        onPause={() =>
          setState((current) => (current === 'error' ? current : 'paused'))
        }
        onError={() => setState('error')}
      >
        <source src="/audio/zahrady-nad-vltavou.m4a" type="audio/mp4" />
        <source src="/audio/zahrady-nad-vltavou.mp3" type="audio/mpeg" />
      </audio>
      <output className="sr-only" aria-live="polite">
        {state === 'loading'
          ? t.sound.loading
          : state === 'error'
            ? t.sound.error
            : playing
              ? t.sound.playing
              : ''}
      </output>
    </>
  );
}
