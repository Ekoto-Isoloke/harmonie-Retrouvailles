const {
  setSecurityHeaders,
  checkRateLimit,
  requireAuth,
  sanitizeStr
} = require('../lib/security');

module.exports = async (req, res) => {
  setSecurityHeaders(req, res, 'POST, OPTIONS');

  if (req.method === 'OPTIONS') return res.status(200).end();

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method Not Allowed' });
  }

  const decoded = requireAuth(req, res);
  if (!decoded) return;

  if (!checkRateLimit(req, res, 'pusher-event', 30, 60 * 1000, String(decoded.id))) {
    return;
  }

  const { channel, event, data } = req.body || {};
  const cleanChannel = sanitizeStr(channel, 100);
  const cleanEvent = sanitizeStr(event, 100);

  if (!cleanChannel || !cleanEvent || !/^[a-zA-Z0-9_.-]+$/.test(cleanChannel) || !/^[a-zA-Z0-9_.-]+$/.test(cleanEvent)) {
    return res.status(400).json({ error: 'Canal ou événement invalide.' });
  }

  const { PUSHER_APP_ID, PUSHER_KEY, PUSHER_SECRET, PUSHER_CLUSTER } = process.env;
  if (!PUSHER_APP_ID || !PUSHER_KEY || !PUSHER_SECRET || !PUSHER_CLUSTER) {
    return res.status(503).json({ error: 'Service temps réel Pusher non configuré.' });
  }

  try {
    const Pusher = require('pusher');
    const pusher = new Pusher({
      appId: PUSHER_APP_ID,
      key: PUSHER_KEY,
      secret: PUSHER_SECRET,
      cluster: PUSHER_CLUSTER,
      useTLS: true,
    });
    await pusher.trigger(cleanChannel, cleanEvent, data || {});
    return res.status(200).json({ ok: true });
  } catch (e) {
    console.error('Pusher error:', e.message);
    return res.status(503).json({ error: 'Pusher indisponible' });
  }
};
