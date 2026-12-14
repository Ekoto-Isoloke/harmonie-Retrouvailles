const { neon } = require('@neondatabase/serverless');
const jwt = require('jsonwebtoken');
const {
  getJwtSecret,
  setSecurityHeaders,
  checkRateLimit,
  verifyPassword,
  hashPassword,
  isHashedPassword,
  sanitizeStr
} = require('../../lib/security');

module.exports = async (req, res) => {
  setSecurityHeaders(req, res, 'POST, OPTIONS');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ message: 'Méthode non autorisée' });
  }

  try {
    const { email, password, portal } = req.body || {};
    const cleanId = sanitizeStr(email, 150).toLowerCase();
    const cleanPortal = sanitizeStr(portal, 40).toLowerCase();

    if (!cleanId || !password) {
      return res.status(400).json({ message: 'Veuillez fournir un email et un mot de passe.' });
    }

    // Anti brute-force : max 10 tentatives / 5 min par IP + identifiant
    if (!checkRateLimit(req, res, 'login', 10, 5 * 60 * 1000, cleanId)) {
      return;
    }

    const dbUrl = process.env.DATABASE_URL || process.env.POSTGRES_URL;
    if (!dbUrl) {
      return res.status(500).json({ message: 'Configuration base de données manquante.' });
    }

    const sql = neon(dbUrl);
    const rows = await sql`
      SELECT * FROM utilisateurs
      WHERE LOWER(email) = ${cleanId} OR LOWER(COALESCE(telephone, '')) = ${cleanId}
      LIMIT 1
    `;

    if (rows.length === 0) {
      return res.status(401).json({ message: 'Identifiants incorrects.' });
    }

    const user = rows[0];
    const storedPwd = user.password || user.mot_de_passe;
    const isMatch = await verifyPassword(String(password), storedPwd);

    if (!isMatch) {
      return res.status(401).json({ message: 'Identifiants incorrects.' });
    }

    // Migration transparente des anciens mots de passe en clair vers bcrypt
    if (!isHashedPassword(storedPwd)) {
      try {
        const hashed = await hashPassword(String(password));
        await sql`
          UPDATE utilisateurs
          SET password = ${hashed}, mot_de_passe = ${hashed}
          WHERE id = ${user.id}
        `;
      } catch (migErr) {
        console.warn('Migration bcrypt différée:', migErr.message);
      }
    }

    if (user.statut && user.statut !== 'Actif') {
      if (user.statut === 'en_attente') {
        return res.status(403).json({ message: '⏳ Votre compte est en attente de validation par l\'administrateur. Veuillez patienter.' });
      } else if (user.statut === 'rejete' || user.statut === 'Rejeté') {
        return res.status(403).json({ message: '⛔ Votre compte a été rejeté par l\'administration. Contactez la Direction.' });
      }
      return res.status(403).json({ message: 'Ce compte est inactif ou en attente de validation.' });
    }

    // Contrôle strict de séparation des portails (hiérarchie & sécurité)
    if (cleanPortal === 'super-admin' && user.role !== 'Super-Admin') {
      return res.status(403).json({
        message: '⛔ Accès refusé : ce portail est strictement réservé au compte Super-Admin uniquement.'
      });
    }
    if (cleanPortal === 'direction-generale' && !['Direction Générale', 'Super-Admin'].includes(user.role)) {
      return res.status(403).json({
        message: '⛔ Accès refusé : ce portail est réservé à la Direction Générale.'
      });
    }
    if (cleanPortal === 'direction') {
      if (user.role === 'Parent') {
        return res.status(403).json({
          message: '⛔ Accès refusé : les parents doivent utiliser l\'Espace Parents.'
        });
      }
      if (user.role === 'Super-Admin') {
        return res.status(403).json({
          message: 'ℹ️ Pour votre sécurité, veuillez utiliser exclusivement le portail Super-Administration.'
        });
      }
    }

    const payload = {
      id: user.id,
      role: user.role,
      ecole: user.ecole,
      nom: user.nom,
      prenom: user.prenom,
      email: user.email
    };

    const token = jwt.sign(payload, getJwtSecret(), { expiresIn: '12h' });

    return res.status(200).json({
      message: 'Connexion réussie',
      token,
      user: payload
    });

  } catch (error) {
    console.error('Erreur API login:', error);
    return res.status(500).json({ message: 'Erreur interne lors de la connexion.' });
  }
};
