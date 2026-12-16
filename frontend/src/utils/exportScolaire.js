/**
 * exportScolaire.js — Import/Export Excel & PDF 100% côté client
 * Allège les fonctions Serverless Vercel en traitant les fichiers directement dans le navigateur.
 */
import * as XLSX from 'xlsx';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';

/**
 * Importer une liste d'élèves ou d'enseignants depuis un fichier Excel (.xlsx / .xls / .csv).
 * @param {File} file - Fichier sélectionné via <input type="file">
 * @returns {Promise<Array<Object>>} Lignes normalisées en objets JSON
 */
export async function importerListeExcel(file) {
  if (!file) throw new Error('Aucun fichier sélectionné.');
  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: 'array' });
  const premiereFeuille = workbook.SheetNames[0];
  if (!premiereFeuille) throw new Error('Le classeur Excel est vide.');

  const feuille = workbook.Sheets[premiereFeuille];
  const lignes = XLSX.utils.sheet_to_json(feuille, { defval: '' });

  // Nettoyage des clés (espaces superflus) sans altérer les valeurs métier
  return lignes.map((row) => {
    const propre = {};
    for (const [cle, valeur] of Object.entries(row)) {
      propre[String(cle).trim()] = typeof valeur === 'string' ? valeur.trim() : valeur;
    }
    return propre;
  });
}

/**
 * Exporter un tableau de données (liste d'élèves, présences, horaires) au format Excel (.xlsx).
 * @param {Array<Object>} donnees - Lignes à exporter
 * @param {string} nomFichier - Nom sans extension (ex: "presences_harmonie")
 * @param {string} nomOnglet - Nom de la feuille Excel (31 caractères max)
 */
export function exporterExcel(donnees, nomFichier = 'export_scolaire', nomOnglet = 'Données') {
  if (!Array.isArray(donnees) || donnees.length === 0) {
    throw new Error('Aucune donnée à exporter.');
  }
  const feuille = XLSX.utils.json_to_sheet(donnees);
  const classeur = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(classeur, feuille, String(nomOnglet).slice(0, 31));
  XLSX.writeFile(classeur, `${nomFichier}.xlsx`);
}

/**
 * Exporter un document officiel (bulletin, horaire, fiche de présence) en PDF structuré.
 * @param {Object} options
 * @param {string} [options.titre] - Titre du document (ex: "Bulletin Scolaire - 1ère Période")
 * @param {string} [options.ecole] - Établissement ("C.S. Harmonie" ou "G.S. Retrouvailles")
 * @param {Array<string>} options.colonnes - En-têtes du tableau
 * @param {Array<Array<string|number>>} options.lignes - Données ligne par ligne
 * @param {string} [options.nomFichier] - Nom du fichier PDF sans extension
 */
export function exporterPdfScolaire({
  titre = 'Document Scolaire Officiel',
  ecole = 'C.S. Harmonie & G.S. Retrouvailles',
  colonnes = [],
  lignes = [],
  nomFichier = 'document_scolaire'
}) {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });

  // En-tête officiel EPST / Établissement
  doc.setFontSize(14);
  doc.setTextColor(10, 25, 47);
  doc.text(ecole, 14, 16);

  doc.setFontSize(11);
  doc.setTextColor(180, 120, 10);
  doc.text(titre, 14, 23);

  doc.setFontSize(8);
  doc.setTextColor(100, 116, 139);
  doc.text(`Généré le ${new Date().toLocaleString('fr-FR')}`, 14, 29);

  // Tableau structuré
  autoTable(doc, {
    startY: 34,
    head: [colonnes],
    body: lignes,
    theme: 'grid',
    headStyles: { fillColor: [10, 25, 47], textColor: 255, fontStyle: 'bold' },
    styles: { fontSize: 9, cellPadding: 3 }
  });

  doc.save(`${nomFichier}.pdf`);
}
