'use client';

import { useEffect, useState } from 'react';
import { ArrowDownToLine, Check, LoaderCircle } from 'lucide-react';

import { useT } from '@/components/i18n/LocaleProvider';
import {
  offlineState,
  removeOffline,
  saveOffline,
  type OfflineState,
} from '@/lib/offline';

/** "The atlas in your pocket": saved only on the visitor's own click. */
export function OfflineCopy() {
  const t = useT();
  const [state, setState] = useState<OfflineState>('unsupported');
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let current = true;
    offlineState().then(
      (found) => current && setState(found),
      () => {},
    );
    return () => {
      current = false;
    };
  }, []);

  if (state === 'unsupported') return null;

  async function save() {
    setFailed(false);
    setState('saving');
    try {
      await saveOffline();
      setState('saved');
    } catch {
      setFailed(true);
      setState('none');
    }
  }
  async function remove() {
    await removeOffline().catch(() => {});
    setState('none');
  }

  return (
    <section className="offline-copy" aria-labelledby="offline-title">
      <div>
        <h3 id="offline-title">{t.offline.title}</h3>
        <p>{t.offline.text}</p>
      </div>
      <button
        type="button"
        onClick={() => void (state === 'saved' ? remove() : save())}
        disabled={state === 'saving'}
      >
        {state === 'saving' ? (
          <LoaderCircle className="offline-spinner" />
        ) : state === 'none' ? (
          <ArrowDownToLine />
        ) : null}
        {state === 'saved'
          ? t.offline.remove
          : state === 'saving'
            ? t.offline.saving
            : t.offline.save}
      </button>
      <output aria-live="polite">
        {state === 'saved' && (
          <>
            <Check aria-hidden="true" /> {t.offline.saved}
          </>
        )}
        {failed && t.offline.failed}
      </output>
    </section>
  );
}
