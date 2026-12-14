const { neon } = require('@neondatabase/serverless');
const {
  setSecurityHeaders,
  checkRateLimit,
  requireAuth,
  sanitizeStr
} = require('../lib/security');

const REPORT_ROLES = [
  'Super-Admin',
  'Direction Générale',
  'Direction',
  'Directeur (D.P)',
  'D.P',
  'Directeur',
  'Préfet',
  'D.E',
  'D.D',
  'Secrétaire',
  'Surveillant',
  'Sur École',
  'Admin'
];

const PROMOTEUR_ROLES = ['Super-Admin', 'Direction Générale'];

module.exports = async (req, res) => {
  setSecurityHeaders(req, res, 'GET, POST, OPTIONS');

  if (req.method === 'OPTIONS') return res.status(200).end();

  const decoded = requireAuth(req, res, REPORT_ROLES);
  if (!decoded) return;

  const dbUrl = process.env.DATABASE_URL || process.env.POSTGRES_URL;
  if (!dbUrl) {
    return res.status(200).json([]);
  }

  const sql = neon(dbUrl);

  try {
    // Auto-migration : créer la table rapports_journaliers si inexistante dans Neon BD
    const tableCheck = await sql`
      SELECT table_name FROM information_schema.tables WHERE table_name = 'rapports_journaliers'
    `;
    if (tableCheck.length === 0) {
      await sql`
        CREATE TABLE rapports_journaliers (
          id VARCHAR(100) PRIMARY KEY,
          ecole VARCHAR(50) NOT NULL,
          date VARCHAR(20) NOT NULL,
          status VARCHAR(50) DEFAULT 'submitted',
          auteur JSONB,
          effectif_eleves JSONB,
          personnel_enseignants JSONB,
          activite_journaliere TEXT,
          ai_executive_summary TEXT,
          visiteurs JSONB,
          discipline_climat JSONB,
          directives_directeur TEXT,
          directives_promoteur TEXT,
          approved_by JSONB,
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
          updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
      `;
    }

    // 1. GET : Récupérer les rapports officiels
    if (req.method === 'GET') {
      const ecole = sanitizeStr(req.query && req.query.ecole, 50);
      let rows;
      if (ecole) {
        rows = await sql`
          SELECT * FROM rapports_journaliers 
          WHERE ecole = ${ecole} 
          ORDER BY date DESC, created_at DESC 
          LIMIT 100
        `;
      } else {
        rows = await sql`
          SELECT * FROM rapports_journaliers 
          ORDER BY date DESC, created_at DESC 
          LIMIT 100
        `;
      }

      const mapped = rows.map(r => ({
        id: r.id,
        ecole: r.ecole,
        date: r.date,
        status: r.status,
        auteur: r.auteur,
        effectifEleves: r.effectif_eleves,
        personnelEnseignants: r.personnel_enseignants,
        activiteJournaliere: r.activite_journaliere,
        aiExecutiveSummary: r.ai_executive_summary,
        visiteurs: r.visiteurs,
        disciplineClimat: r.discipline_climat,
        directivesDirecteur: r.directives_directeur,
        directivesPromoteur: r.directives_promoteur,
        approvedBy: r.approved_by,
        createdAt: r.created_at,
        updatedAt: r.updated_at
      }));

      return res.status(200).json(mapped);
    }

    // 2. POST : Enregistrer, viser ou approuver un rapport (selon la hiérarchie)
    if (req.method === 'POST') {
      if (!checkRateLimit(req, res, 'rapports-post', 40, 60 * 1000, String(decoded.id))) {
        return;
      }

      const report = req.body || {};
      const reportId = sanitizeStr(report.id, 100);
      const reportEcole = sanitizeStr(report.ecole, 50);
      const reportDate = sanitizeStr(report.date, 20);
      if (!reportId || !reportEcole || !reportDate) {
        return res.status(400).json({ message: 'Données de rapport incomplètes (id, ecole, date requis).' });
      }

      const isPromoteur = PROMOTEUR_ROLES.includes(decoded.role);
      const requestedStatus = sanitizeStr(report.status || 'submitted', 50);
      const safeStatus = (!isPromoteur && (requestedStatus === 'approved' || requestedStatus === 'validé'))
        ? 'submitted'
        : requestedStatus;

      const safeDirectivesPromoteur = isPromoteur ? (report.directivesPromoteur || '') : '';
      const safeApprovedBy = isPromoteur ? (report.approvedBy || null) : null;

      if (isPromoteur) {
        await sql`
          INSERT INTO rapports_journaliers (
            id, ecole, date, status, auteur, effectif_eleves, personnel_enseignants,
            activite_journaliere, ai_executive_summary, visiteurs, discipline_climat,
            directives_directeur, directives_promoteur, approved_by, updated_at
          ) VALUES (
            ${reportId},
            ${reportEcole},
            ${reportDate},
            ${safeStatus},
            ${JSON.stringify(report.auteur || {})},
            ${JSON.stringify(report.effectifEleves || {})},
            ${JSON.stringify(report.personnelEnseignants || {})},
            ${report.activiteJournaliere || ''},
            ${report.aiExecutiveSummary || ''},
            ${JSON.stringify(report.visiteurs || [])},
            ${JSON.stringify(report.disciplineClimat || {})},
            ${report.directivesDirecteur || ''},
            ${safeDirectivesPromoteur},
            ${JSON.stringify(safeApprovedBy)},
            CURRENT_TIMESTAMP
          )
          ON CONFLICT (id) DO UPDATE SET
            status = EXCLUDED.status,
            auteur = EXCLUDED.auteur,
            effectif_eleves = EXCLUDED.effectif_eleves,
            personnel_enseignants = EXCLUDED.personnel_enseignants,
            activite_journaliere = EXCLUDED.activite_journaliere,
            ai_executive_summary = EXCLUDED.ai_executive_summary,
            visiteurs = EXCLUDED.visiteurs,
            discipline_climat = EXCLUDED.discipline_climat,
            directives_directeur = EXCLUDED.directives_directeur,
            directives_promoteur = EXCLUDED.directives_promoteur,
            approved_by = EXCLUDED.approved_by,
            updated_at = CURRENT_TIMESTAMP
        `;
      } else {
        // Les cadres subalternes ne peuvent pas modifier les directives/approbation du Promoteur
        await sql`
          INSERT INTO rapports_journaliers (
            id, ecole, date, status, auteur, effectif_eleves, personnel_enseignants,
            activite_journaliere, ai_executive_summary, visiteurs, discipline_climat,
            directives_directeur, directives_promoteur, approved_by, updated_at
          ) VALUES (
            ${reportId},
            ${reportEcole},
            ${reportDate},
            ${safeStatus},
            ${JSON.stringify(report.auteur || {})},
            ${JSON.stringify(report.effectifEleves || {})},
            ${JSON.stringify(report.personnelEnseignants || {})},
            ${report.activiteJournaliere || ''},
            ${report.aiExecutiveSummary || ''},
            ${JSON.stringify(report.visiteurs || [])},
            ${JSON.stringify(report.disciplineClimat || {})},
            ${report.directivesDirecteur || ''},
            '',
            NULL,
            CURRENT_TIMESTAMP
          )
          ON CONFLICT (id) DO UPDATE SET
            status = CASE
              WHEN rapports_journaliers.status IN ('approved', 'validé') THEN rapports_journaliers.status
              ELSE EXCLUDED.status
            END,
            auteur = EXCLUDED.auteur,
            effectif_eleves = EXCLUDED.effectif_eleves,
            personnel_enseignants = EXCLUDED.personnel_enseignants,
            activite_journaliere = EXCLUDED.activite_journaliere,
            ai_executive_summary = EXCLUDED.ai_executive_summary,
            visiteurs = EXCLUDED.visiteurs,
            discipline_climat = EXCLUDED.discipline_climat,
            directives_directeur = EXCLUDED.directives_directeur,
            updated_at = CURRENT_TIMESTAMP
        `;
      }

      return res.status(200).json({ success: true, message: 'Rapport sécurisé dans Neon BD.' });
    }

    return res.status(405).json({ message: 'Méthode non autorisée' });
  } catch (err) {
    console.error('Erreur API Rapports:', err);
    return res.status(500).json({ message: 'Erreur serveur: ' + err.message });
  }
};
