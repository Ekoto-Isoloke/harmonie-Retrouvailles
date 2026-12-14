const { neon } = require('@neondatabase/serverless');
const { setSecurityHeaders, checkRateLimit, hashPassword, sanitizeStr } = require('../lib/security');

module.exports = async (req, res) => {
  setSecurityHeaders(req, res, 'POST, OPTIONS');

  if (req.method === 'OPTIONS') return res.status(200).end();

  if (req.method !== 'POST') {
    return res.status(405).json({ message: 'Method Not Allowed' });
  }

  if (!checkRateLimit(req, res, 'inscription_post', 10, 5 * 60 * 1000)) return;

  const dbUrl = process.env.DATABASE_URL || process.env.POSTGRES_URL;
  if (!dbUrl) return res.status(500).json({ message: 'Configuration base de données manquante.' });
  const sql = neon(dbUrl);

  try {
    const data = req.body || {};
    const cleanNom = sanitizeStr(data.nom, 100);
    const cleanPrenom = sanitizeStr(data.prenom, 100);
    const cleanEcole = sanitizeStr(data.ecole, 50);

    if (!cleanNom || !cleanPrenom || !cleanEcole) {
      return res.status(400).json({ success: false, message: 'Nom, prénom et école obligatoires.' });
    }

    const emailParent = data.email_parent ? sanitizeStr(data.email_parent, 150).toLowerCase() : null;
    const telParent = sanitizeStr(data.tel_pere || data.tel_mere, 50) || null;
    const nomParent = sanitizeStr(data.nom_pere || data.nom_mere, 100) || 'Parent Inconnu';

    let parentId = null;

    if (emailParent || telParent) {
      const parents = await sql`
        SELECT id FROM utilisateurs
        WHERE (email = ${emailParent} AND email IS NOT NULL AND email != '')
           OR (telephone = ${telParent} AND telephone IS NOT NULL AND telephone != '')
        LIMIT 1
      `;

      if (parents.length > 0) {
        parentId = parents[0].id;
      } else {
        const rawPassword = telParent || 'parent123';
        const hashedPassword = await hashPassword(rawPassword);

        try {
          await sql`ALTER TABLE utilisateurs ADD COLUMN IF NOT EXISTS password VARCHAR(255)`;
          await sql`ALTER TABLE utilisateurs ADD COLUMN IF NOT EXISTS mot_de_passe VARCHAR(255)`;
        } catch (e) {}

        const newParents = await sql`
          INSERT INTO utilisateurs (nom, email, password, mot_de_passe, role, ecole, telephone, statut)
          VALUES (${nomParent}, ${emailParent}, ${hashedPassword}, ${hashedPassword}, 'Parent', ${cleanEcole}, ${telParent}, 'Actif')
          RETURNING id
        `;
        parentId = newParents[0].id;
      }
    }

    const annee = new Date().getFullYear().toString().substring(2);
    const ecolePrefix = cleanEcole.toLowerCase() === 'harmonie' ? 'HAR' : 'RET';
    const num = Math.floor(1000 + Math.random() * 9000);
    const matricule = data.type_inscription === 'reinscription'
      ? sanitizeStr(data.matricule, 50)
      : `${ecolePrefix}${annee}${num}`;

    if (data.photo_url && (typeof data.photo_url !== 'string' || data.photo_url.length > 600000)) {
      return res.status(400).json({ success: false, message: 'Photo trop volumineuse.' });
    }

    const result = await sql`
      INSERT INTO etudiants (
        matricule, nom, postnom, prenom, sexe, date_naissance, lieu_naissance,
        nationalite, province_origine, adresse, ecole_provenance,
        classe, section, option_etude, ecole, type_inscription, parent_id, photo_url
      ) VALUES (
        ${matricule}, ${cleanNom}, ${sanitizeStr(data.postnom, 100)}, ${cleanPrenom}, ${sanitizeStr(data.sexe, 10)},
        ${data.date_naissance || null}, ${sanitizeStr(data.lieu_naissance, 100)}, ${sanitizeStr(data.nationalite, 50)},
        ${sanitizeStr(data.province_origine, 100)}, ${sanitizeStr(data.adresse, 255)}, ${sanitizeStr(data.ecole_provenance, 150)},
        ${sanitizeStr(data.classe, 100)}, ${data.section ? sanitizeStr(data.section, 100) : null}, ${data.option_etude ? sanitizeStr(data.option_etude, 100) : null},
        ${cleanEcole}, ${sanitizeStr(data.type_inscription, 50)}, ${parentId}, ${data.photo_url || null}
      )
      RETURNING id, matricule
    `;

    return res.status(200).json({
      success: true,
      message: 'Inscription validée avec succès.',
      matricule: result[0].matricule,
      parent_id: parentId
    });

  } catch (err) {
    console.error('Erreur inscription:', err);
    return res.status(500).json({ success: false, message: 'Erreur interne du serveur.' });
  }
};
