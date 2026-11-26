import Pusher from 'pusher';

const pusher = new Pusher({
  appId: process.env.PUSHER_APP_ID,
  key: process.env.PUSHER_KEY,
  secret: process.env.PUSHER_SECRET,
  cluster: process.env.PUSHER_CLUSTER,
  useTLS: true,
});

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method Not Allowed' });
    return;
  }
  const { channel, event, data } = req.body;
  try {
    await pusher.trigger(channel, event, data);
    res.json({ ok: true });
  } catch (e) {
    console.error('Pusher error', e);
    res.status(500).json({ error: 'Pusher failed' });
  }
}
