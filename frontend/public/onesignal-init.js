/**
 * onesignal-init.js — Initialisation isolée des notifications Push Web (OneSignal v16)
 * N'interfère ni avec l'authentification JWT, ni avec la logique métier des dashboards.
 */
(function () {
  if (window.__hrOneSignalInit) return;
  window.__hrOneSignalInit = true;

  const metaAppId = document.querySelector('meta[name="onesignal-app-id"]')?.getAttribute('content');
  const ONESIGNAL_APP_ID = (window.HR_ONESIGNAL_APP_ID || metaAppId || '').trim();

  // Sécurité : ne pas initialiser si la clé App ID n'est pas configurée
  if (!ONESIGNAL_APP_ID || ONESIGNAL_APP_ID === 'VOTRE_ONESIGNAL_APP_ID') {
    return;
  }

  // Chargement asynchrone du SDK v16 sans bloquer le rendu de la page
  const sdkScript = document.createElement('script');
  sdkScript.src = 'https://cdn.onesignal.com/sdks/web/v16/OneSignalSDK.page.js';
  sdkScript.defer = true;
  document.head.appendChild(sdkScript);

  window.OneSignalDeferred = window.OneSignalDeferred || [];
  window.OneSignalDeferred.push(async function (OneSignal) {
    try {
      await OneSignal.init({
        appId: ONESIGNAL_APP_ID,
        allowLocalhostAsSecureOrigin: window.location.hostname === 'localhost',
        serviceWorkerParam: { scope: '/onesignal-push/' },
        serviceWorkerPath: 'OneSignalSDKWorker.js',
        notifyButton: {
          enable: true // Cloche discrète d'abonnement aux alertes scolaires
        }
      });

      // Lecture passive du profil déjà connecté pour segmenter les alertes (école / rôle)
      const userRaw = localStorage.getItem('hr_user');
      if (userRaw) {
        const user = JSON.parse(userRaw);
        if (user && user.id) {
          await OneSignal.login(String(user.id));
          await OneSignal.User.addTags({
            role: String(user.role || 'Utilisateur'),
            ecole: String(user.ecole || 'Harmonie-Retrouvailles')
          });
        }
      }
    } catch (err) {
      console.warn('[OneSignal] Initialisation ignorée :', err && err.message);
    }
  });
})();
