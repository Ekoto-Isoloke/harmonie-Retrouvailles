const { neon } = require('@neondatabase/serverless');
const {
  setSecurityHeaders,
  checkRateLimit,
  requireAuth,
  verifyAuth,
  sanitizeStr
} = require('../../lib/security');

const SAFE_IMAGE_DATA_URL = /^data:image\/(png|jpeg|jpg|webp);base64,/i;

module.exports = async (req, res) => {
  setSecurityHeaders(req, res, 'POST, GET, PUT, OPTIONS');

  if (req.method === 'OPTIONS') return res.status(200).end();

  const dbUrl = process.env.DATABASE_URL || process.env.POSTGRES_URL;
  if (!dbUrl) return res.status(500).json({ message: 'DATABASE_URL manquant' });
  const sql = neon(dbUrl);

  // ─── GET : Récupérer l'empreinte faciale pour vérification (borne/authentifié) ───
  if (req.method === 'GET') {
    if (!checkRateLimit(req, res, 'bio-face-get', 25, 60 * 1000)) {
      return;
    }

    const { email, user_id } = req.query || {};
    const cleanEmail = sanitizeStr(email, 120).toLowerCase();
    const cleanUserId = user_id ? parseInt(user_id, 10) : null;

    if (!cleanEmail && !cleanUserId) {
      return res.status(400).json({ message: 'Email ou user_id requis' });
    }

    // Lookup par user_id numérique réservé aux requêtes authentifiées
    if (cleanUserId && !cleanEmail) {
      const decoded = verifyAuth(req);
      if (!decoded) {
        return res.status(401).json({ message: 'Authentification requise pour rechercher par user_id.' });
      }
    }

    try {
      let rows;
      if (cleanUserId) {
        rows = await sql`
          SELECT id, nom, prenom, role, ecole, face_data, face_enrolled_at, photo_profil
          FROM utilisateurs WHERE id = ${cleanUserId}
          LIMIT 1
        `;
      } else {
        if (cleanEmail.length < 3) {
          return res.status(400).json({ message: 'Identifiant trop court.' });
        }
        rows = await sql`
          SELECT id, nom, prenom, role, ecole, face_data, face_enrolled_at, photo_profil
          FROM utilisateurs
          WHERE LOWER(email) = ${cleanEmail}
             OR LOWER(telephone) = ${cleanEmail}
             OR LOWER(TRIM(COALESCE(prenom, '') || ' ' || COALESCE(nom, ''))) = ${cleanEmail}
          LIMIT 1
        `;
      }
      if (rows.length === 0) return res.status(404).json({ message: 'Utilisateur introuvable' });

      const finalFace = rows[0].face_data || rows[0].photo_profil || null;

      return res.status(200).json({
        enrolled: !!finalFace,
        face_data: finalFace,
        photo_profil: rows[0].photo_profil || finalFace,
        face_enrolled_at: rows[0].face_enrolled_at || null,
        user: {
          id: rows[0].id,
          nom: rows[0].nom,
          prenom: rows[0].prenom,
          role: rows[0].role,
          ecole: rows[0].ecole
        }
      });
    } catch (err) {
      return res.status(500).json({ message: 'Erreur serveur: ' + err.message });
    }
  }

  // ─── POST : Enrôlement initial UNIQUEMENT (1ère capture faciale) ───
  // Une fois enrôlé, seul PUT avec JWT Super-Admin peut modifier
  if (req.method === 'POST') {
    if (!checkRateLimit(req, res, 'bio-face-post', 10, 5 * 60 * 1000)) {
      return;
    }

    const { email, face_data } = req.body || {};
    const cleanEmail = sanitizeStr(email, 120).toLowerCase();
    if (!cleanEmail || !face_data) {
      return res.status(400).json({ message: 'Email et face_data requis' });
    }

    if (typeof face_data !== 'string' || !SAFE_IMAGE_DATA_URL.test(face_data)) {
      return res.status(400).json({ message: 'Format face_data invalide (PNG/JPEG/WEBP uniquement)' });
    }

    if (face_data.length > 500000) {
      return res.status(400).json({ message: 'Image faciale trop volumineuse (max 500KB)' });
    }

    try {
      const check = await sql`SELECT id, face_data FROM utilisateurs WHERE LOWER(email) = ${cleanEmail}`;
      if (check.length === 0) {
        return res.status(404).json({ message: 'Utilisateur introuvable' });
      }

      if (check[0].face_data) {
        return res.status(403).json({
          message: '⛔ Ce compte a déjà une empreinte faciale enregistrée. Seul le Super-Admin peut la réinitialiser.',
          enrolled: true
        });
      }

      const result = await sql`
        UPDATE utilisateurs 
        SET face_data = ${face_data}, face_enrolled_at = NOW()
        WHERE LOWER(email) = ${cleanEmail} AND face_data IS NULL
        RETURNING id, nom, prenom, email, role, face_enrolled_at
      `;

      if (result.length === 0) {
        return res.status(403).json({ message: 'Enrôlement refusé. Empreinte déjà existante.' });
      }

      return res.status(200).json({
        message: 'Empreinte faciale enregistrée avec succès (enrôlement initial)',
        user: result[0],
        enrolled: true
      });
    } catch (err) {
      return res.status(500).json({ message: 'Erreur serveur: ' + err.message });
    }
  }

  // ─── PUT : Réinitialisation par Super-Admin / Direction Générale UNIQUEMENT (JWT vérifié) ───
  if (req.method === 'PUT') {
    const decoded = requireAuth(req, res, ['Super-Admin', 'Direction Générale']);
    if (!decoded) return;

    const { target_email, face_data } = req.body || {};
    const cleanTarget = sanitizeStr(target_email, 120).toLowerCase();
    if (!cleanTarget) {
      return res.status(400).json({ message: 'target_email requis' });
    }

    if (face_data) {
      if (typeof face_data !== 'string' || !SAFE_IMAGE_DATA_URL.test(face_data) || face_data.length > 500000) {
        return res.status(400).json({ message: 'Format ou taille face_data invalide' });
      }
    }

    try {
      const adminCheck = await sql`SELECT id, role FROM utilisateurs WHERE id = ${decoded.id}`;
      if (adminCheck.length === 0 || !['Super-Admin', 'Direction Générale'].includes(adminCheck[0].role)) {
        return res.status(403).json({ message: '⛔ Seul le Super-Admin peut réinitialiser une empreinte faciale.' });
      }

      if (face_data) {
        await sql`
          UPDATE utilisateurs 
          SET face_data = ${face_data}, face_enrolled_at = NOW()
          WHERE LOWER(email) = ${cleanTarget}
        `;
        return res.status(200).json({ message: 'Empreinte faciale réinitialisée par le Super-Admin.', enrolled: true });
      } else {
        await sql`
          UPDATE utilisateurs 
          SET face_data = NULL, face_enrolled_at = NULL
          WHERE LOWER(email) = ${cleanTarget}
        `;
        return res.status(200).json({ message: 'Empreinte faciale supprimée. L\'utilisateur devra se réenrôler.', enrolled: false });
      }
    } catch (err) {
      return res.status(500).json({ message: 'Erreur serveur: ' + err.message });
    }
  }

  return res.status(405).json({ message: 'Méthode non autorisée' });
};
