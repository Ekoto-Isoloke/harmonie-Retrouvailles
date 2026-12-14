const { neon } = require('@neondatabase/serverless');
const {
  setSecurityHeaders,
  checkRateLimit,
  requireAuth,
  sanitizeStr
} = require('../lib/security');

const VISIO_HOST_ROLES = [
  'Super-Admin',
  'Direction Générale',
  'Direction',
  'Directeur (D.P)',
  'D.P',
  'Directeur',
  'Préfet',
  'D.E',
  'D.D',
  'Enseignant',
  'Instituteur',
  'Secrétaire',
  'Réceptionniste',
  'Admin'
];

module.exports = async (req, res) => {
  setSecurityHeaders(req, res, 'GET, POST, OPTIONS');

  if (req.method === 'OPTIONS') return res.status(200).end();

  const decoded = req.method === 'GET'
    ? requireAuth(req, res)
    : requireAuth(req, res, VISIO_HOST_ROLES);
  if (!decoded) return;

  const dbUrl = process.env.DATABASE_URL || process.env.POSTGRES_URL;
  if (!dbUrl) return res.status(500).json({ message: 'DATABASE_URL manquant' });
  const sql = neon(dbUrl);

  try {
    // Auto-migration : créer la table si elle n'existe pas
    const tableCheck = await sql`
      SELECT table_name FROM information_schema.tables WHERE table_name = 'visioconferences'
    `;
    if (tableCheck.length === 0) {
      await sql`
        CREATE TABLE visioconferences (
          id SERIAL PRIMARY KEY,
          room_name VARCHAR(255) UNIQUE NOT NULL,
          titre VARCHAR(255) NOT NULL,
          initiateur VARCHAR(100),
          cibles VARCHAR(255),
          is_active BOOLEAN DEFAULT true,
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
      `;
    }

    if (req.method === 'GET') {
      const activeSessions = await sql`
        SELECT * FROM visioconferences WHERE is_active = true ORDER BY created_at DESC
      `;
      return res.status(200).json(activeSessions);
    }

    if (req.method === 'POST') {
      if (!checkRateLimit(req, res, 'visio-post', 20, 60 * 1000, String(decoded.id))) {
        return;
      }

      const { room_name, titre, initiateur, cibles } = req.body || {};
      const cleanRoom = sanitizeStr(room_name, 255);
      const cleanTitre = sanitizeStr(titre, 255);
      if (!cleanRoom || !cleanTitre) {
        return res.status(400).json({ message: 'Paramètres manquants' });
      }
      if (!/^[a-zA-Z0-9_.-]+$/.test(cleanRoom)) {
        return res.status(400).json({ message: 'Nom de salle invalide.' });
      }

      const cleanInitiateur = sanitizeStr(initiateur, 100) || `${decoded.prenom || ''} ${decoded.nom || ''}`.trim() || 'Direction';
      const cleanCibles = sanitizeStr(cibles, 255) || 'All';

      await sql`
        INSERT INTO visioconferences (room_name, titre, initiateur, cibles)
        VALUES (${cleanRoom}, ${cleanTitre}, ${cleanInitiateur}, ${cleanCibles})
        ON CONFLICT (room_name) DO UPDATE SET is_active = true, created_at = CURRENT_TIMESTAMP
      `;
      return res.status(201).json({ success: true, room_name: cleanRoom });
    }

    return res.status(405).json({ message: 'Méthode non autorisée' });
  } catch (err) {
    console.error('Erreur API Visio:', err);
    return res.status(500).json({ message: 'Erreur serveur: ' + err.message });
  }
};
