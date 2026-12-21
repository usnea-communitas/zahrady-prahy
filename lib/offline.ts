/**
 * The atlas in the pocket: a copy of every page and picture kept in the
 * browser, made only when the visitor asks for it in "About the map". Until
 * then no service worker is registered and nothing extra is downloaded.
 * The worker itself is `src/sw.js`; the build lists the files it keeps.
 */
export type OfflineState = 'unsupported' | 'none' | 'saving' | 'saved';

const isSupported = () =>
  'serviceWorker' in navigator && 'caches' in window && window.isSecureContext;

export async function offlineState(): Promise<OfflineState> {
  if (!isSupported()) return 'unsupported';
  const registration = await navigator.serviceWorker.getRegistration('/');
  if (registration?.active) return 'saved';
  return registration?.installing ? 'saving' : 'none';
}

/** Resolves once the whole copy is stored, rejects when it could not be. */
export async function saveOffline() {
  const registration = await navigator.serviceWorker.register('/sw.js');
  const worker = registration.installing ?? registration.waiting;
  if (!worker) return;
  await new Promise<void>((resolve, reject) => {
    const check = () => {
      if (worker.state === 'activated') resolve();
      else if (worker.state === 'redundant')
        reject(new Error('The copy could not be stored.'));
    };
    worker.addEventListener('statechange', check);
    check();
  });
}

export async function removeOffline() {
  const registration = await navigator.serviceWorker.getRegistration('/');
  await registration?.unregister();
  const names = await caches.keys();
  await Promise.all(
    names
      .filter((name) => name.startsWith('zahrady-prahy-'))
      .map((name) => caches.delete(name)),
  );
}
