const { neon } = require('@neondatabase/serverless');
const {
  setSecurityHeaders,
  checkRateLimit,
  requireAuth,
  sanitizeStr
} = require('../lib/security');
const {
  createPresignedUploadUrl,
  createPresignedDownloadUrl
} = require('../lib/r2-storage');

const WRITE_ROLES = [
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
  'Admin'
];

function isSafeDocUrl(rawUrl) {
  if (!rawUrl || typeof rawUrl !== 'string') return false;
  const trimmed = rawUrl.trim();
  if (/^https?:\/\//i.test(trimmed)) return true;
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) return true;
  if (/^data:(application\/pdf|image\/(png|jpeg|jpg|webp|gif));base64,/i.test(trimmed)) return true;
  return false;
}

module.exports = async (req, res) => {
  setSecurityHeaders(req, res, 'GET, POST, DELETE, OPTIONS');

  if (req.method === 'OPTIONS') return res.status(200).end();

  const decoded = req.method === 'GET'
    ? requireAuth(req, res)
    : requireAuth(req, res, WRITE_ROLES);
  if (!decoded) return;

  // Sous-route optionnelle Cloudflare R2 (compatible limite 12 fonctions Vercel Hobby)
  const action = sanitizeStr(req.query && req.query.action, 40);
  if (action === 'r2-presign' && req.method === 'POST') {
    if (!checkRateLimit(req, res, 'r2-upload', 20, 60 * 1000, String(decoded.id))) {
      return;
    }
    try {
      const { filename, contentType, ecole, categorie } = req.body || {};
      const result = await createPresignedUploadUrl({
        filename,
        contentType,
        ecole: ecole || decoded.ecole || 'general',
        categorie: categorie || 'cours'
      });
      if (!result.configured) {
        return res.status(503).json({ message: 'Stockage Cloudflare R2 non configuré.' });
      }
      return res.status(200).json(result);
    } catch (err) {
      return res.status(400).json({ message: err.message });
    }
  }

  if (action === 'r2-download' && req.method === 'GET') {
    try {
      const result = await createPresignedDownloadUrl(req.query && req.query.key);
      if (!result.configured) {
        return res.status(503).json({ message: 'Stockage Cloudflare R2 non configuré.' });
      }
      return res.status(200).json(result);
    } catch (err) {
      return res.status(400).json({ message: err.message });
    }
  }

  const dbUrl = process.env.DATABASE_URL || process.env.POSTGRES_URL;

  // Si pas de DB connectée, répondre poliment pour que le frontend bascule en localStorage
  if (!dbUrl) {
    if (req.method === 'GET') return res.status(200).json({ source: 'local', documents: [] });
    return res.status(200).json({ success: true, warning: 'Sauvegarde locale uniquement' });
  }

  const sql = neon(dbUrl);

  try {
    // Auto-migration : créer la table si elle n'existe pas
    await sql`
      CREATE TABLE IF NOT EXISTS bibliotheque_documents (
        id VARCHAR(100) PRIMARY KEY,
        titre VARCHAR(255) NOT NULL,
        auteur VARCHAR(100) DEFAULT 'Admin',
        categorie VARCHAR(100) DEFAULT 'Général',
        matiere VARCHAR(100) DEFAULT 'Divers',
        url TEXT NOT NULL,
        permissions VARCHAR(255) DEFAULT 'Tout le monde',
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `;

    if (req.method === 'GET') {
      const documents = await sql`
        SELECT * FROM bibliotheque_documents ORDER BY created_at DESC
      `;
      return res.status(200).json(documents);
    }

    if (req.method === 'POST') {
      if (!checkRateLimit(req, res, 'biblio-post', 30, 60 * 1000, String(decoded.id))) {
        return;
      }

      const { id, titre, auteur, categorie, matiere, url, permissions } = req.body || {};
      const cleanTitre = sanitizeStr(titre, 255);
      const cleanUrl = typeof url === 'string' ? url.trim() : '';

      if (!cleanTitre || !cleanUrl) {
        return res.status(400).json({ message: 'Titre et fichier obligatoires' });
      }
      if (!isSafeDocUrl(cleanUrl)) {
        return res.status(400).json({ message: 'URL de document invalide ou schéma non autorisé.' });
      }

      const docId = sanitizeStr(id, 100) || ('doc_' + Date.now() + '_' + Math.random().toString(36).slice(2, 7));
      const docAuteur = sanitizeStr(auteur, 100) || `${decoded.prenom || ''} ${decoded.nom || ''}`.trim() || 'Direction';
      const docCat = sanitizeStr(categorie, 100) || 'Manuel Scolaire';
      const docMat = sanitizeStr(matiere, 100) || 'Général';
      const docPerm = sanitizeStr(permissions, 255) || 'Tout le monde';

      await sql`
        INSERT INTO bibliotheque_documents (id, titre, auteur, categorie, matiere, url, permissions)
        VALUES (${docId}, ${cleanTitre}, ${docAuteur}, ${docCat}, ${docMat}, ${cleanUrl}, ${docPerm})
        ON CONFLICT (id) DO UPDATE SET 
          titre = ${cleanTitre}, 
          auteur = ${docAuteur}, 
          categorie = ${docCat}, 
          matiere = ${docMat}, 
          url = ${cleanUrl}, 
          permissions = ${docPerm}
      `;

      return res.status(201).json({
        success: true,
        document: { id: docId, titre: cleanTitre, auteur: docAuteur, categorie: docCat, matiere: docMat, url: cleanUrl, permissions: docPerm }
      });
    }

    if (req.method === 'DELETE') {
      if (!checkRateLimit(req, res, 'biblio-del', 20, 60 * 1000, String(decoded.id))) {
        return;
      }
      const rawId = (req.query && req.query.id) || (req.body && req.body.id);
      const cleanId = sanitizeStr(rawId, 100);
      if (!cleanId) return res.status(400).json({ message: 'ID manquant' });

      await sql`
        DELETE FROM bibliotheque_documents WHERE id = ${cleanId}
      `;
      return res.status(200).json({ success: true, message: 'Document supprimé' });
    }

    return res.status(405).json({ message: 'Méthode non autorisée' });
  } catch (err) {
    console.error('Erreur API Bibliothèque:', err);
    return res.status(500).json({ message: 'Erreur serveur: ' + err.message });
  }
};
