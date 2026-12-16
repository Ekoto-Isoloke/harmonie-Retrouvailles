/**
 * offline-sync.js — Mode Hors-Ligne PWA + File de synchronisation IndexedDB
 * Harmonie-Retrouvailles — 100 % modulaire, sans modifier les routes API ni la base Neon.
 */
(function () {
  if (window.__hrOfflineSyncInit) return;
  window.__hrOfflineSyncInit = true;

  const DB_NAME = 'hr-offline-db';
  const DB_VERSION = 1;
  const STORE_NAME = 'sync_queue';

  // Endpoints compatibles avec la mise en file hors-ligne (jamais auth / visio / upload R2)
  const QUEUEABLE_PREFIXES = [
    '/api/rh/pointage',
    '/api/rapports',
    '/api/etudiants',
    '/api/bibliotheque',
    '/api/inscription'
  ];

  let lastOwnerId = getCurrentOwnerId();
  let isFlushing = false;
  let toastTimer = null;

  function getCurrentOwnerId() {
    try {
      const token = localStorage.getItem('hr_token');
      if (!token) return 'anon';
      const rawUser = localStorage.getItem('hr_user');
      if (!rawUser) return 'auth';
      const u = JSON.parse(rawUser);
      return u && u.id ? String(u.id) : 'auth';
    } catch (_) {
      return 'anon';
    }
  }

  function clearSwApiCache() {
    try {
      if ('serviceWorker' in navigator && navigator.serviceWorker.controller) {
        navigator.serviceWorker.controller.postMessage({ type: 'CLEAR_API_CACHE' });
      }
      if ('caches' in window) {
        caches.delete('hr-api-v1').catch(() => {});
      }
    } catch (_) {}
  }

  function checkSessionChange() {
    const current = getCurrentOwnerId();
    if (current !== lastOwnerId) {
      lastOwnerId = current;
      clearSwApiCache();
    }
  }

  // Enregistrement du Service Worker hors-ligne
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker
        .register('/sw-offline.js', { scope: '/' })
        .catch((err) => console.warn('[PWA Offline] SW non enregistré :', err && err.message));
    });
  }

  // --- IndexedDB helpers ---
  function openQueueDb() {
    return new Promise((resolve, reject) => {
      if (!('indexedDB' in window)) {
        reject(new Error('IndexedDB non supporté'));
        return;
      }
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME, { keyPath: 'id', autoIncrement: true });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }

  async function enqueueAction(item) {
    const db = await openQueueDb();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).add(item);
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        reject(tx.error);
      };
    });
  }

  async function getAllQueued() {
    const db = await openQueueDb();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).getAll();
      req.onsuccess = () => {
        db.close();
        resolve(req.result || []);
      };
      req.onerror = () => {
        db.close();
        reject(req.error);
      };
    });
  }

  async function removeQueued(id) {
    const db = await openQueueDb();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(id);
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        reject(tx.error);
      };
    });
  }

  // --- Interface discrète d'état réseau ---
  function getOrCreatePill() {
    if (!document.body) return null;
    let pill = document.getElementById('hr-offline-pill');
    if (pill) return pill;

    pill = document.createElement('div');
    pill.id = 'hr-offline-pill';
    pill.style.cssText = [
      'position:fixed',
      'bottom:14px',
      'right:14px',
      'z-index:9999',
      'display:none',
      'align-items:center',
      'gap:8px',
      'padding:8px 14px',
      'border-radius:9999px',
      'font-family:Inter,system-ui,sans-serif',
      'font-size:12px',
      'font-weight:600',
      'color:#fff',
      'box-shadow:0 8px 24px rgba(0,0,0,0.35)',
      'backdrop-filter:blur(10px)',
      'border:1px solid rgba(255,255,255,0.18)',
      'transition:all 0.2s ease'
    ].join(';');
    document.body.appendChild(pill);
    return pill;
  }

  async function updateStatusPill(customMessage, customColor) {
    const pill = getOrCreatePill();
    if (!pill) return;

    let pendingCount = 0;
    try {
      const items = await getAllQueued();
      const owner = getCurrentOwnerId();
      pendingCount = items.filter((i) => i.ownerId === owner || i.ownerId === 'anon').length;
    } catch (_) {}

    if (customMessage) {
      pill.style.display = 'flex';
      pill.style.background = customColor || 'rgba(16, 185, 129, 0.92)';
      pill.textContent = customMessage;
      return;
    }

    if (!navigator.onLine) {
      pill.style.display = 'flex';
      pill.style.background = 'rgba(217, 119, 6, 0.94)';
      pill.textContent =
        pendingCount > 0
          ? `Hors connexion • ${pendingCount} action(s) en attente`
          : 'Hors connexion • Mode local actif';
      return;
    }

    if (pendingCount > 0) {
      pill.style.display = 'flex';
      pill.style.background = 'rgba(37, 99, 235, 0.94)';
      pill.innerHTML = `<span>${pendingCount} action(s) à synchroniser</span>`;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.textContent = 'Sync';
      btn.style.cssText =
        'background:rgba(255,255,255,0.2);border:none;color:#fff;padding:2px 8px;border-radius:999px;cursor:pointer;font-weight:700;';
      btn.onclick = () => flushQueue();
      pill.appendChild(btn);
      return;
    }

    pill.style.display = 'none';
  }

  function showBriefSyncedToast(count) {
    clearTimeout(toastTimer);
    updateStatusPill(`${count} donnée(s) synchronisée(s)`, 'rgba(5, 150, 105, 0.94)');
    toastTimer = setTimeout(() => updateStatusPill(), 3000);
  }

  // --- Intercepteur fetch résilient hors-ligne ---
  if (typeof window.fetch === 'function' && !window.__hrOfflineFetchPatched) {
    window.__hrOfflineFetchPatched = true;
    const baseFetch = window.fetch.bind(window);

    function isQueueableMutation(urlStr, method) {
      const upper = String(method || 'GET').toUpperCase();
      if (!['POST', 'PUT', 'PATCH', 'DELETE'].includes(upper)) return false;
      try {
        const parsed = new URL(urlStr, window.location.origin);
        if (parsed.origin !== window.location.origin) return false;
        if (!parsed.pathname.startsWith('/api/')) return false;
        if (parsed.searchParams.get('action') === 'r2-presign') return false;
        return QUEUEABLE_PREFIXES.some((p) => parsed.pathname.startsWith(p));
      } catch (_) {
        return false;
      }
    }

    async function queueRequestForLater(urlStr, method, init) {
      const bodyText =
        init && typeof init.body === 'string' ? init.body : undefined;
      await enqueueAction({
        ownerId: getCurrentOwnerId(),
        url: urlStr,
        method: String(method || 'POST').toUpperCase(),
        contentType: 'application/json',
        body: bodyText,
        createdAt: new Date().toISOString()
      });
      updateStatusPill();
      return new Response(
        JSON.stringify({
          success: true,
          offlineQueued: true,
          queued: true,
          message:
            'Enregistré hors connexion. Synchronisation automatique dès le retour d’Internet.'
        }),
        {
          status: 202,
          headers: { 'Content-Type': 'application/json', 'X-HR-Offline-Queued': '1' }
        }
      );
    }

    window.fetch = async function (input, init) {
      checkSessionChange();
      const urlStr = typeof input === 'string' ? input : (input && input.url) || '';
      const method = (init && init.method) || (typeof input !== 'string' && input && input.method) || 'GET';
      const canQueue =
        isQueueableMutation(urlStr, method) &&
        (!init || init.body === undefined || typeof init.body === 'string');

      if (canQueue && !navigator.onLine) {
        try {
          return await queueRequestForLater(urlStr, method, init);
        } catch (_) {
          // Si IndexedDB est indisponible, laisser passer vers fetch standard
        }
      }

      try {
        return await baseFetch(input, init);
      } catch (err) {
        const isNetworkError = err && (err.name === 'TypeError' || !navigator.onLine);
        if (canQueue && isNetworkError) {
          try {
            return await queueRequestForLater(urlStr, method, init);
          } catch (_) {}
        }
        throw err;
      }
    };

    // Synchronisation automatique au retour du réseau
    async function flushQueue() {
      if (isFlushing || !navigator.onLine) return;
      isFlushing = true;
      let syncedCount = 0;
      try {
        const items = await getAllQueued();
        const owner = getCurrentOwnerId();
        const eligible = items.filter((i) => i.ownerId === owner || i.ownerId === 'anon');

        if (eligible.length > 0) {
          updateStatusPill(`Synchronisation (${eligible.length})...`, 'rgba(37, 99, 235, 0.94)');
        }

        for (const item of eligible) {
          try {
            const headers = { 'Content-Type': item.contentType || 'application/json' };
            const token = localStorage.getItem('hr_token');
            if (token && token.split('.').length === 3) {
              headers.Authorization = 'Bearer ' + token;
            }
            const resp = await baseFetch(item.url, {
              method: item.method,
              headers,
              body: item.body
            });

            if (resp.ok) {
              await removeQueued(item.id);
              syncedCount++;
            } else if (resp.status === 401 || resp.status === 403) {
              // Session expirée : interrompre sans perdre les actions en attente
              break;
            } else if (resp.status >= 400 && resp.status < 500) {
              // Requête rejetée par validation métier : retirer pour ne pas bloquer la file
              await removeQueued(item.id);
            } else {
              break;
            }
          } catch (_) {
            // Coupure réseau pendant la synchro : on reprendra au prochain événement
            break;
          }
        }
      } finally {
        isFlushing = false;
        if (syncedCount > 0) {
          showBriefSyncedToast(syncedCount);
        } else {
          updateStatusPill();
        }
      }
    }

    window.hrOfflineSync = { flushQueue, clearSwApiCache };
    window.addEventListener('online', flushQueue);
    window.addEventListener('offline', () => updateStatusPill());
    window.addEventListener('storage', checkSessionChange);
    document.addEventListener('DOMContentLoaded', () => {
      updateStatusPill();
      if (navigator.onLine) flushQueue();
    });
    setInterval(() => {
      checkSessionChange();
      if (navigator.onLine) flushQueue();
    }, 30000);
  }
})();
