const { neon } = require('@neondatabase/serverless');
const {
  setSecurityHeaders,
  checkRateLimit,
  verifyAuth,
  requireAuth,
  hashPassword,
  sanitizeStr
} = require('../lib/security');

const ADMIN_ROLES = ['Super-Admin', 'Direction Générale', 'Direction', 'Admin'];
const PRIVILEGED_SELF_REG_BLOCKLIST = ['Super-Admin', 'Direction Générale', 'Admin'];
const DIRECTOR_READ_ROLES = [
  'Super-Admin', 'Direction Générale', 'Direction', 'Admin',
  'Directeur (D.P)', 'D.P', 'Directeur', 'Préfet', 'D.E', 'D.D', 'RH'
];

module.exports = async (req, res) => {
  setSecurityHeaders(req, res, 'GET, POST, DELETE, OPTIONS');

  if (req.method === 'OPTIONS') return res.status(200).end();

  const dbUrl = process.env.DATABASE_URL || process.env.POSTGRES_URL;
  if (!dbUrl) {
    return res.status(500).json({ message: 'Configuration base de données manquante.' });
  }

  const sql = neon(dbUrl);

  try {
    // 1. Auto-migration sécurisée
    await sql`
      CREATE TABLE IF NOT EXISTS utilisateurs (
        id SERIAL PRIMARY KEY,
        nom VARCHAR(100) NOT NULL,
        prenom VARCHAR(100),
        email VARCHAR(150) UNIQUE NOT NULL,
        password VARCHAR(255),
        mot_de_passe VARCHAR(255),
        role VARCHAR(100) NOT NULL,
        ecole VARCHAR(100) DEFAULT 'Harmonie-Retrouvailles',
        telephone VARCHAR(50),
        statut VARCHAR(50) DEFAULT 'Actif',
        autre_poste VARCHAR(255),
        courses VARCHAR(255),
        photo_profil TEXT,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `;

    await sql`
      CREATE TABLE IF NOT EXISTS activites_log (
        id SERIAL PRIMARY KEY,
        type VARCHAR(50) NOT NULL,
        titre VARCHAR(255) NOT NULL,
        description TEXT,
        auteur VARCHAR(100),
        role VARCHAR(100),
        ecole VARCHAR(100),
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `;

    // GET : Requiert authentification JWT
    if (req.method === 'GET') {
      if (req.query.feed || req.query.activites) {
        const user = requireAuth(req, res);
        if (!user) return;
        const activites = await sql`
          SELECT id, type, titre, description, auteur, role, ecole, created_at
          FROM activites_log
          ORDER BY created_at DESC
          LIMIT 20
        `;
        return res.status(200).json(activites);
      }

      const decoded = requireAuth(req, res, DIRECTOR_READ_ROLES);
      if (!decoded) return;

      const rows = await sql`
        SELECT id, nom, prenom, email, role, ecole, telephone, statut, autre_poste, courses, photo_profil, face_enrolled_at, niveau_etude, adresse, sexe, created_at
        FROM utilisateurs
        ORDER BY created_at DESC
      `;
      return res.status(200).json(rows);
    }

    // POST : Création de compte (auto-inscription sécurisée ou gestion admin)
    if (req.method === 'POST') {
      if (!checkRateLimit(req, res, 'register_user', 12, 5 * 60 * 1000)) return;

      const caller = verifyAuth(req);
      const isAdminCaller = !!(caller && ADMIN_ROLES.includes(caller.role));

      const body = req.body || {};
      const cleanEmail = sanitizeStr(body.email, 150).toLowerCase();
      const cleanNom = sanitizeStr(body.nom, 100);
      const cleanPrenom = sanitizeStr(body.prenom, 100);
      const cleanRole = sanitizeStr(body.role || 'Enseignant', 100);
      const cleanEcole = sanitizeStr(body.ecole || 'Retrouvailles', 100);
      const cleanPhone = sanitizeStr(body.phone || body.telephone, 50);
      const rawPwd = body.password ? String(body.password) : '';
      const cleanAutrePoste = sanitizeStr(body.autre_poste || body.autrePoste, 255);
      const cleanCourses = sanitizeStr(body.courses, 255);
      const cleanPhotoProfil = body.photo_profil || body.face_data || null;
      const cleanFaceData = body.face_data || body.photo_profil || null;
      const cleanNiveauEtude = sanitizeStr(body.niveau_etude || body.niveauEtude, 100);
      const cleanAdresse = sanitizeStr(body.adresse, 255);
      const cleanSexe = sanitizeStr(body.sexe || 'M', 20);

      if (!cleanEmail || !cleanNom) {
        return res.status(400).json({ message: 'Email et Nom obligatoires.' });
      }

      if (!isAdminCaller && rawPwd.length < 6) {
        return res.status(400).json({ message: 'Le mot de passe doit contenir au moins 6 caractères.' });
      }

      // Empêcher l'auto-attribution de privilèges élevés sans session Admin
      if (!isAdminCaller && PRIVILEGED_SELF_REG_BLOCKLIST.includes(cleanRole)) {
        return res.status(403).json({
          message: '⛔ Action non autorisée : ce rôle nécessite une création par le Super-Administrateur.'
        });
      }

      if (cleanFaceData && (typeof cleanFaceData !== 'string' || !cleanFaceData.startsWith('data:image/') || cleanFaceData.length > 500000)) {
        return res.status(400).json({ message: 'Format ou taille de photo biométrique invalide.' });
      }

      // Vérifier si le compte existe déjà (un utilisateur anonyme ne peut jamais écraser un compte existant)
      const numericId = Number(body.id);
      let existing = await sql`SELECT id, role FROM utilisateurs WHERE LOWER(email) = ${cleanEmail} LIMIT 1`;
      if (existing.length === 0 && isAdminCaller && Number.isInteger(numericId) && numericId > 0 && numericId < 2147483647) {
        existing = await sql`SELECT id, role FROM utilisateurs WHERE id = ${numericId} LIMIT 1`;
      }
      if (existing.length > 0 && !isAdminCaller) {
        return res.status(409).json({
          message: 'Un compte existe déjà avec cette adresse email. Veuillez vous connecter.'
        });
      }

      const hasExplicitPassword = rawPwd.trim().length > 0;
      const passwordToStore = hasExplicitPassword ? await hashPassword(rawPwd.trim()) : await hashPassword('Harmonie@2026!');

      let saved;
      if (existing.length > 0 && isAdminCaller) {
        const newStatut = sanitizeStr(body.statut || 'Actif', 50);
        const updatedPwd = hasExplicitPassword ? passwordToStore : null;
        saved = await sql`
          UPDATE utilisateurs SET
            nom = ${cleanNom},
            prenom = ${cleanPrenom},
            email = ${cleanEmail},
            password = COALESCE(${updatedPwd}, utilisateurs.password),
            mot_de_passe = COALESCE(${updatedPwd}, utilisateurs.mot_de_passe),
            role = ${cleanRole},
            ecole = ${cleanEcole},
            telephone = ${cleanPhone},
            statut = ${newStatut},
            autre_poste = ${cleanAutrePoste},
            courses = ${cleanCourses},
            photo_profil = COALESCE(${cleanPhotoProfil}, utilisateurs.photo_profil),
            face_data = COALESCE(${cleanFaceData}, utilisateurs.face_data),
            niveau_etude = COALESCE(${cleanNiveauEtude}, utilisateurs.niveau_etude),
            adresse = COALESCE(${cleanAdresse}, utilisateurs.adresse),
            sexe = COALESCE(${cleanSexe}, utilisateurs.sexe)
          WHERE id = ${existing[0].id}
          RETURNING id, nom, prenom, email, role, ecole, telephone, statut, autre_poste, courses, photo_profil, niveau_etude, adresse, sexe, created_at
        `;
      } else {
        const initialStatut = isAdminCaller ? sanitizeStr(body.statut || 'Actif', 50) : 'en_attente';
        saved = await sql`
          INSERT INTO utilisateurs (nom, prenom, email, password, mot_de_passe, role, ecole, telephone, statut, autre_poste, courses, photo_profil, face_data, face_enrolled_at, niveau_etude, adresse, sexe)
          VALUES (${cleanNom}, ${cleanPrenom}, ${cleanEmail}, ${passwordToStore}, ${passwordToStore}, ${cleanRole}, ${cleanEcole}, ${cleanPhone}, ${initialStatut}, ${cleanAutrePoste}, ${cleanCourses}, ${cleanPhotoProfil}, ${cleanFaceData}, ${cleanFaceData ? sql`NOW()` : null}, ${cleanNiveauEtude}, ${cleanAdresse}, ${cleanSexe})
          RETURNING id, nom, prenom, email, role, ecole, telephone, statut, autre_poste, courses, photo_profil, niveau_etude, adresse, sexe, created_at
        `;
      }

      const cumulInfo = cleanAutrePoste && cleanAutrePoste !== 'Non (Poste unique)' ? ` [Cumul de poste : ${cleanAutrePoste}]` : '';
      const desc = `Le compte ${cleanRole} de ${cleanPrenom} ${cleanNom} (${cleanEcole})${cumulInfo} a été ${existing.length > 0 ? 'mis à jour' : 'créé (' + saved[0].statut + ')'}.`;
      await sql`
        INSERT INTO activites_log (type, titre, description, auteur, role, ecole)
        VALUES ('NOUVEAU_COMPTE', ${'Compte ' + cleanRole}, ${desc}, ${cleanPrenom + ' ' + cleanNom}, ${cleanRole}, ${cleanEcole})
      `;

      return res.status(201).json({
        message: saved[0].statut === 'en_attente'
          ? 'Votre compte a été créé et est en attente de validation par l\'administrateur.'
          : 'Compte enregistré avec succès.',
        user: saved[0]
      });
    }

    // DELETE : Strictement réservé aux Administrateurs authentifiés
    if (req.method === 'DELETE') {
      const decoded = requireAuth(req, res, ADMIN_ROLES);
      if (!decoded) return;

      const email = sanitizeStr(req.query.email || req.body?.email, 150).toLowerCase();
      const id = req.query.id || req.body?.id;

      if (!email && !id) {
        return res.status(400).json({ message: 'Email ou ID requis.' });
      }

      const targetRows = email
        ? await sql`SELECT id, role FROM utilisateurs WHERE LOWER(email) = ${email} LIMIT 1`
        : await sql`SELECT id, role FROM utilisateurs WHERE id = ${Number(id)} LIMIT 1`;

      if (targetRows.length === 0) {
        return res.status(404).json({ message: 'Utilisateur introuvable.' });
      }

      if (targetRows[0].role === 'Super-Admin') {
        return res.status(403).json({ message: '⛔ Action interdite : impossible de supprimer un Super-Admin.' });
      }

      await sql`DELETE FROM utilisateurs WHERE id = ${targetRows[0].id}`;
      return res.status(200).json({ success: true, message: 'Utilisateur supprimé.' });
    }

    return res.status(405).json({ message: 'Méthode non autorisée' });
  } catch (error) {
    console.error('Erreur API Utilisateurs:', error);
    return res.status(500).json({ message: 'Erreur interne du serveur.' });
  }
};
