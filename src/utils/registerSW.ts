let registered = false;

/**
 * Registers the subpath-aware Service Worker in production builds during idle time.
 */
export function registerServiceWorker(): void {
  if (registered || !import.meta.env.PROD || typeof navigator === 'undefined') {
    return;
  }
  if (!('serviceWorker' in navigator)) {
    return;
  }
  registered = true;

  const doRegister = () => {
    const base = import.meta.env.BASE_URL;
    navigator.serviceWorker
      .register(`${base}sw.js`, { scope: base })
      .catch((err) => {
        console.warn('Service worker registration failed:', err);
      });
  };

  const win = window as Window & {
    requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
  };
  if (typeof win.requestIdleCallback === 'function') {
    win.requestIdleCallback(doRegister, { timeout: 3000 });
  } else {
    window.setTimeout(doRegister, 1500);
  }
}
