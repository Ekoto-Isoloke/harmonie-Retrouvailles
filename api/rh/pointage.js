const { getPool } = require('../../lib/db');
const nodemailer = require('nodemailer');
const {
  setSecurityHeaders,
  checkRateLimit,
  verifyAuth,
  requireAuth,
  sanitizeStr
} = require('../../lib/security');

const POINTAGE_SUPERVISOR_ROLES = [
  'Super-Admin',
  'Direction Générale',
  'Direction',
  'Directeur (D.P)',
  'D.P',
  'Directeur',
  'Préfet',
  'D.E',
  'D.D',
  'Réceptionniste',
  'Comptable',
  'Secrétaire',
  'Surveillant',
  'Sur École',
  'Admin'
];

async function trySendPointageMail(subject, text) {
  if (!process.env.SMTP_HOST || !process.env.SMTP_USER || !process.env.SMTP_PASS) {
    return;
  }
  try {
    const transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: Number(process.env.SMTP_PORT || 587),
      secure: false,
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS,
      },
    });
    const notifyList = (process.env.POINTAGE_NOTIFY_EMAILS || '').split(',').map(s => s.trim()).filter(Boolean);
    if (notifyList.length === 0) return;
    await transporter.sendMail({
      from: `"Pointage Harmonie-Retrouvailles" <${process.env.SMTP_USER}>`,
      to: notifyList,
      subject,
      text
    });
  } catch (mailErr) {
    console.warn('Avertissement SMTP pointage:', mailErr.message);
  }
}

module.exports = async (req, res) => {
  setSecurityHeaders(req, res, 'GET, POST, OPTIONS');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  const pool = getPool();

  // GET: Récupérer les pointages récents (authentification requise)
  if (req.method === 'GET') {
    const decoded = requireAuth(req, res);
    if (!decoded) return;
    if (decoded.role === 'Parent') {
      return res.status(403).json({ message: 'Accès refusé pour ce rôle.' });
    }

    try {
      await pool.query(`
        CREATE TABLE IF NOT EXISTS pointages (
          id SERIAL PRIMARY KEY,
          utilisateur_id INT,
          nom VARCHAR(150),
          role VARCHAR(100),
          ecole VARCHAR(50),
          date_pointage DATE DEFAULT CURRENT_DATE,
          heure_arrivee VARCHAR(20),
          heure_depart VARCHAR(20),
          statut VARCHAR(50) DEFAULT 'Présent',
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
      `);

      if (POINTAGE_SUPERVISOR_ROLES.includes(decoded.role)) {
        const { rows } = await pool.query(
          `SELECT * FROM pointages ORDER BY date_pointage DESC, heure_arrivee DESC LIMIT 200`
        );
        return res.status(200).json(rows);
      }

      const { rows } = await pool.query(
        `SELECT * FROM pointages WHERE utilisateur_id = $1 ORDER BY date_pointage DESC, heure_arrivee DESC LIMIT 100`,
        [decoded.id]
      );
      return res.status(200).json(rows);
    } catch (error) {
      return res.status(500).json({ message: 'Erreur serveur: ' + error.message });
    }
  }

  // POST: Enregistrer une arrivée ou un départ (authentifié ou borne vérifiée)
  if (req.method === 'POST') {
    if (!checkRateLimit(req, res, 'pointage-post', 30, 60 * 1000)) {
      return;
    }

    try {
      const action = sanitizeStr(
        req.query.action || (req.url && req.url.includes('depart') ? 'depart' : 'arrivee'),
        20
      );
      const { utilisateur_id, nom, role, ecole } = req.body || {};
      const decoded = verifyAuth(req);

      let verifiedUserId = utilisateur_id ? parseInt(utilisateur_id, 10) : (decoded ? decoded.id : null);
      let verifiedNom = sanitizeStr(nom, 150);
      let verifiedRole = sanitizeStr(role, 100) || 'Personnel';
      let verifiedEcole = sanitizeStr(ecole, 50) || 'Harmonie-Retrouvailles';

      if (verifiedUserId && Number.isFinite(verifiedUserId)) {
        const userRes = await pool.query(
          `SELECT id, nom, prenom, role, ecole, statut FROM utilisateurs WHERE id = $1 LIMIT 1`,
          [verifiedUserId]
        );
        if (userRes.rows.length > 0) {
          const u = userRes.rows[0];
          if (u.statut === 'en_attente' || u.role === 'Parent') {
            return res.status(403).json({ message: 'Compte non autorisé au pointage du personnel.' });
          }
          verifiedNom = `${u.prenom || ''} ${u.nom || ''}`.trim() || verifiedNom;
          verifiedRole = u.role || verifiedRole;
          verifiedEcole = u.ecole || verifiedEcole;
        } else if (!decoded) {
          return res.status(404).json({ message: 'Agent introuvable pour le pointage.' });
        }
      } else if (!decoded) {
        return res.status(401).json({ message: 'Authentification ou identifiant agent requis.' });
      }

      const today = new Date().toISOString().split('T')[0];
      const now = new Date().toTimeString().split(' ')[0];

      await pool.query(`
        CREATE TABLE IF NOT EXISTS pointages (
          id SERIAL PRIMARY KEY,
          utilisateur_id INT,
          nom VARCHAR(150),
          role VARCHAR(100),
          ecole VARCHAR(50),
          date_pointage DATE DEFAULT CURRENT_DATE,
          heure_arrivee VARCHAR(20),
          heure_depart VARCHAR(20),
          statut VARCHAR(50) DEFAULT 'Présent',
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
      `);

      if (action === 'depart') {
        await pool.query(
          `UPDATE pointages SET heure_depart = $1, statut = 'Parti'
           WHERE id = (
             SELECT id FROM pointages
             WHERE utilisateur_id = $2 AND date_pointage = $3
             ORDER BY created_at DESC LIMIT 1
           )`,
          [now, verifiedUserId, today]
        );
        await trySendPointageMail(
          `Départ - ${verifiedNom}`,
          `Départ enregistré pour ${verifiedNom} (${verifiedRole}) à ${now} le ${today}.`
        );
        return res.status(200).json({ message: 'Départ enregistré.' });
      }

      await pool.query(
        `INSERT INTO pointages (utilisateur_id, nom, role, ecole, date_pointage, heure_arrivee, statut)
         VALUES ($1, $2, $3, $4, $5, $6, 'Présent')`,
        [verifiedUserId, verifiedNom, verifiedRole, verifiedEcole, today, now]
      );
      await trySendPointageMail(
        `Arrivée - ${verifiedNom}`,
        `Arrivée enregistrée pour ${verifiedNom} (${verifiedRole}) à ${now} le ${today}.`
      );
      return res.status(200).json({ message: 'Arrivée enregistrée.' });
    } catch (error) {
      return res.status(500).json({ message: 'Erreur serveur: ' + error.message });
    }
  }

  return res.status(405).json({ message: 'Méthode non autorisée' });
};
