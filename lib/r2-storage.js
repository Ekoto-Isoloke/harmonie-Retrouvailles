/**
 * lib/r2-storage.js — Stockage documentaire Cloudflare R2 (compatible S3)
 * Isolé hors de api/ pour respecter la limite gratuite de 12 fonctions Serverless Vercel Hobby.
 * Génère des URL pré-signées (PUT / GET) afin d'envoyer des PDF lourds directement vers R2
 * sans dépasser la limite de 4,5 Mo par requête sur Vercel.
 */

const { sanitizeStr } = require('./security');

const ALLOWED_MIME_TYPES = [
  'application/pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'image/png',
  'image/jpeg'
];

function getR2Client() {
  const { R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_BUCKET_NAME } = process.env;
  if (!R2_ACCOUNT_ID || !R2_ACCESS_KEY_ID || !R2_SECRET_ACCESS_KEY || !R2_BUCKET_NAME) {
    return null;
  }

  // Import paresseux afin de ne pas casser le démarrage si les variables R2 ne sont pas encore définies
  const { S3Client } = require('@aws-sdk/client-s3');
  return new S3Client({
    region: 'auto',
    endpoint: `https://${R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
    credentials: {
      accessKeyId: R2_ACCESS_KEY_ID,
      secretAccessKey: R2_SECRET_ACCESS_KEY
    }
  });
}

/**
 * Génère une URL pré-signée PUT pour téléverser un support PDF/examen lourd vers Cloudflare R2.
 */
async function createPresignedUploadUrl({ filename, contentType, ecole = 'general', categorie = 'cours' }) {
  const client = getR2Client();
  if (!client) {
    return { configured: false };
  }

  const cleanName = sanitizeStr(filename, 140).replace(/[^a-zA-Z0-9._-]/g, '_');
  const cleanMime = sanitizeStr(contentType, 120);
  const cleanEcole = sanitizeStr(ecole, 40).replace(/[^a-zA-Z0-9_-]/g, '_') || 'general';
  const cleanCat = sanitizeStr(categorie, 40).replace(/[^a-zA-Z0-9_-]/g, '_') || 'cours';

  if (!cleanName || !ALLOWED_MIME_TYPES.includes(cleanMime)) {
    throw new Error('Nom de fichier ou type MIME non autorisé (PDF, DOCX, XLSX, PNG, JPG uniquement).');
  }

  const { PutObjectCommand } = require('@aws-sdk/client-s3');
  const { getSignedUrl } = require('@aws-sdk/s3-request-presigner');

  const objectKey = `${cleanEcole}/${cleanCat}/${Date.now()}_${cleanName}`;
  const cmd = new PutObjectCommand({
    Bucket: process.env.R2_BUCKET_NAME,
    Key: objectKey,
    ContentType: cleanMime
  });

  const uploadUrl = await getSignedUrl(client, cmd, { expiresIn: 300 });
  const publicUrl = process.env.R2_PUBLIC_URL
    ? `${process.env.R2_PUBLIC_URL.replace(/\/$/, '')}/${objectKey}`
    : null;

  return {
    configured: true,
    uploadUrl,
    objectKey,
    publicUrl,
    expiresIn: 300
  };
}

/**
 * Génère une URL pré-signée temporaire GET pour télécharger un document archivé sur Cloudflare R2.
 */
async function createPresignedDownloadUrl(key) {
  const client = getR2Client();
  if (!client) {
    return { configured: false };
  }

  const cleanKey = sanitizeStr(key, 300);
  if (!cleanKey || cleanKey.includes('..') || cleanKey.startsWith('/')) {
    throw new Error('Clé de document R2 invalide.');
  }

  const { GetObjectCommand } = require('@aws-sdk/client-s3');
  const { getSignedUrl } = require('@aws-sdk/s3-request-presigner');

  const cmd = new GetObjectCommand({
    Bucket: process.env.R2_BUCKET_NAME,
    Key: cleanKey
  });

  const downloadUrl = await getSignedUrl(client, cmd, { expiresIn: 300 });
  return {
    configured: true,
    downloadUrl,
    expiresIn: 300
  };
}

module.exports = {
  createPresignedUploadUrl,
  createPresignedDownloadUrl
};
