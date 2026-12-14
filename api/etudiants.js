const { getPool } = require('../lib/db');
const { setSecurityHeaders, requireAuth, checkRateLimit } = require('../lib/security');

module.exports = async (req, res) => {
  setSecurityHeaders(req, res, 'GET, OPTIONS');

  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'GET') return res.status(405).json({ message: 'Méthode non autorisée' });

  if (!checkRateLimit(req, res, 'etudiants_get', 60, 60 * 1000)) return;

  const decoded = requireAuth(req, res);
  if (!decoded) return;

  try {
    const pool = getPool();

    await pool.query(`
      CREATE TABLE IF NOT EXISTS etudiants (
        id SERIAL PRIMARY KEY,
        matricule VARCHAR(50) UNIQUE,
        nom VARCHAR(100) NOT NULL,
        postnom VARCHAR(100),
        prenom VARCHAR(100) NOT NULL,
        sexe VARCHAR(10),
        date_naissance DATE,
        lieu_naissance VARCHAR(100),
        nationalite VARCHAR(50),
        province_origine VARCHAR(100),
        adresse TEXT,
        ecole_provenance VARCHAR(150),
        classe VARCHAR(100),
        section VARCHAR(100),
        option_etude VARCHAR(100),
        ecole VARCHAR(50),
        type_inscription VARCHAR(50),
        parent_id INT,
        photo_url TEXT,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);

    const { ecole, classe, section, option_etude } = req.query || {};
    let query = `SELECT * FROM etudiants WHERE 1=1`;
    const params = [];

    // Cloisonnement strict : un Parent ne voit que ses propres enfants
    if (decoded.role === 'Parent') {
      params.push(decoded.id);
      query += ` AND parent_id = $${params.length}`;
    }

    if (ecole) {
      params.push(String(ecole).toLowerCase());
      query += ` AND LOWER(ecole) = $${params.length}`;
    }
    if (classe) {
      params.push(String(classe));
      query += ` AND classe = $${params.length}`;
    }
    if (section) {
      params.push(String(section));
      query += ` AND section = $${params.length}`;
    }
    if (option_etude) {
      params.push(String(option_etude));
      query += ` AND option_etude = $${params.length}`;
    }

    query += ` ORDER BY created_at DESC, nom ASC`;
    const { rows } = await pool.query(query, params);
    return res.status(200).json(rows);
  } catch (error) {
    console.error('Erreur API etudiants:', error);
    return res.status(500).json({ message: 'Erreur interne du serveur.' });
  }
};
