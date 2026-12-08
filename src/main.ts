// S13: mode bebas 360 = satu-satunya mode. ?mode=lane (link lama) diabaikan.
import './freeMain';


// ---- Sprint 7 T4: main offline (service worker cuma di build produksi) ----
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  const hadController = !!navigator.serviceWorker.controller;
  const showUpdate = (w: ServiceWorker) => {
    if (document.getElementById('sw-toast')) return;
    const t = document.createElement('button');
    t.id = 'sw-toast';
    t.type = 'button';
    t.textContent = '✨ Versi baru siap, ketuk buat muat ulang';
    t.addEventListener('click', () => w.postMessage('skipWaiting'));
    document.body.append(t);
  };
  navigator.serviceWorker
    .register('./sw.js', { scope: './' })
    .then((reg) => {
      if (reg.waiting && hadController) showUpdate(reg.waiting);
      reg.addEventListener('updatefound', () => {
        const w = reg.installing;
        w?.addEventListener('statechange', () => {
          if (w.state === 'installed' && navigator.serviceWorker.controller) showUpdate(w);
        });
      });
    })
    .catch(() => {
      /* SW gagal (mis. mode privat): game tetap jalan online */
    });
  let reloading = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!hadController || reloading) return;
    reloading = true;
    location.reload();
  });
}
