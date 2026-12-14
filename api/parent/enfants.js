const { neon } = require('@neondatabase/serverless');
const { setSecurityHeaders, requireAuth, checkRateLimit } = require('../../lib/security');

const STAFF_OVERRIDE_ROLES = ['Super-Admin', 'Direction Générale', 'Direction', 'Admin', 'Directeur (D.P)', 'D.P', 'Directeur', 'Préfet', 'Comptable'];

module.exports = async (req, res) => {
  setSecurityHeaders(req, res, 'GET, OPTIONS');

  if (req.method === 'OPTIONS') return res.status(200).end();

  if (req.method !== 'GET') {
    return res.status(405).json({ message: 'Method Not Allowed' });
  }

  if (!checkRateLimit(req, res, 'parent_enfants', 60, 60 * 1000)) return;

  const decoded = requireAuth(req, res);
  if (!decoded) return;

  const dbUrl = process.env.DATABASE_URL || process.env.POSTGRES_URL;
  if (!dbUrl) return res.status(500).json({ message: 'Configuration base de données manquante.' });
  const sql = neon(dbUrl);

  try {
    // Anti-IDOR : un Parent ne peut consulter que ses propres enfants (decoded.id)
    const targetParentId = STAFF_OVERRIDE_ROLES.includes(decoded.role) && req.query.parent_id
      ? Number(req.query.parent_id)
      : Number(decoded.id);

    if (!Number.isInteger(targetParentId) || targetParentId <= 0) {
      return res.status(400).json({ message: 'parent_id invalide' });
    }

    const enfants = await sql`
      SELECT id, matricule, nom, postnom, prenom, classe, ecole, ecole_provenance, photo_url
      FROM etudiants
      WHERE parent_id = ${targetParentId}
      ORDER BY id ASC
    `;

    return res.status(200).json({
      success: true,
      enfants: enfants
    });

  } catch (err) {
    console.error('Erreur enfants:', err);
    return res.status(500).json({ success: false, message: 'Erreur interne du serveur.' });
  }
};
