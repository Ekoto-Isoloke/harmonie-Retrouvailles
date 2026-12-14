const { neon } = require('@neondatabase/serverless');
const { setSecurityHeaders, requireAuth, checkRateLimit, sanitizeStr } = require('../../lib/security');

module.exports = async (req, res) => {
  setSecurityHeaders(req, res, 'GET, PATCH, OPTIONS');

  if (req.method === 'OPTIONS') return res.status(200).end();

  const dbUrl = process.env.DATABASE_URL || process.env.POSTGRES_URL;
  if (!dbUrl) return res.status(500).json({ message: 'Configuration base de données manquante.' });

  if (!checkRateLimit(req, res, 'admin_comptes', 60, 60 * 1000)) return;

  const adminRoles = ['Super-Admin', 'Direction Générale', 'Direction', 'Admin'];
  const decoded = requireAuth(req, res, adminRoles);
  if (!decoded) return;

  const sql = neon(dbUrl);

  try {
    // GET — Lister les comptes
    if (req.method === 'GET') {
      const statut = sanitizeStr(req.query.statut || 'en_attente', 50);
      let rows;
      if (statut === 'tous') {
        rows = await sql`
          SELECT id, nom, prenom, email, role, ecole, telephone, statut, autre_poste, photo_profil, created_at
          FROM utilisateurs
          ORDER BY created_at DESC
        `;
      } else {
        rows = await sql`
          SELECT id, nom, prenom, email, role, ecole, telephone, statut, autre_poste, photo_profil, created_at
          FROM utilisateurs
          WHERE statut = ${statut}
          ORDER BY created_at DESC
        `;
      }
      return res.status(200).json({ comptes: rows });
    }

    // PATCH — Approuver ou rejeter un compte
    if (req.method === 'PATCH') {
      const { id, action } = req.body || {};
      const numericId = Number(id);

      if (!Number.isInteger(numericId) || numericId <= 0 || !action) {
        return res.status(400).json({ message: 'ID valide et action requis.' });
      }

      if (action !== 'approuver' && action !== 'rejeter') {
        return res.status(400).json({ message: 'Action invalide. Utilisez "approuver" ou "rejeter".' });
      }

      const newStatut = action === 'approuver' ? 'Actif' : 'Rejeté';

      const rows = await sql`
        UPDATE utilisateurs
        SET statut = ${newStatut}
        WHERE id = ${numericId}
        RETURNING id, nom, prenom, email, role, ecole, statut
      `;

      if (rows.length === 0) {
        return res.status(404).json({ message: 'Utilisateur non trouvé.' });
      }

      const user = rows[0];
      const actionLabel = action === 'approuver' ? 'approuvé' : 'rejeté';

      await sql`
        INSERT INTO activites_log (type, titre, description, auteur, role, ecole)
        VALUES (
          ${action === 'approuver' ? 'COMPTE_APPROUVE' : 'COMPTE_REJETE'},
          ${'Compte ' + actionLabel + ' : ' + user.prenom + ' ' + user.nom},
          ${'Le compte ' + user.role + ' de ' + user.prenom + ' ' + user.nom + ' a été ' + actionLabel + ' par ' + decoded.prenom + ' ' + decoded.nom + '.'},
          ${decoded.prenom + ' ' + decoded.nom},
          ${decoded.role},
          ${user.ecole || 'Harmonie-Retrouvailles'}
        )
      `;

      return res.status(200).json({
        message: `Compte de ${user.prenom} ${user.nom} ${actionLabel} avec succès.`,
        utilisateur: user
      });
    }

    return res.status(405).json({ message: 'Méthode non autorisée' });
  } catch (error) {
    console.error('Erreur API Admin Comptes:', error);
    return res.status(500).json({ message: 'Erreur interne du serveur.' });
  }
};
