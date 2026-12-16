/**
 * lib/mailer-api.js — Service d'envoi d'emails transactionnels (Resend ou Brevo)
 * Laisse api/rh/pointage.js et Nodemailer totalement intacts.
 * Utilise fetch() natif de Node 18+/20+ sur Vercel.
 */

const nodemailer = require('nodemailer');

/**
 * Envoie un email transactionnel via Resend, puis Brevo, ou Nodemailer SMTP en secours.
 * @param {Object} params
 * @param {string|string[]} params.to - Destinataire(s)
 * @param {string} params.subject - Sujet de l'email
 * @param {string} params.html - Contenu HTML
 * @param {string} [params.text] - Contenu texte brut alternatif
 * @returns {Promise<{ok: boolean, provider: string, id?: string}>}
 */
async function sendTransactionalEmail({ to, subject, html, text }) {
  const recipients = Array.isArray(to) ? to : [to];
  const fromEmail = process.env.MAIL_FROM || 'no-reply@harmonie-retrouvailles.cd';
  const fromName = process.env.MAIL_FROM_NAME || 'Harmonie-Retrouvailles';

  // 1. Priorité : Resend (gratuit : 3 000 emails/mois)
  if (process.env.RESEND_API_KEY) {
    const resp = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        from: `${fromName} <${fromEmail}>`,
        to: recipients,
        subject,
        html,
        text: text || undefined
      })
    });

    if (resp.ok) {
      const data = await resp.json();
      return { ok: true, provider: 'resend', id: data.id };
    }
    const errText = await resp.text().catch(() => '');
    console.warn('[Mailer] Échec Resend, bascule vers secours :', resp.status, errText);
  }

  // 2. Alternative : Brevo (gratuit : 300 emails/jour)
  if (process.env.BREVO_API_KEY) {
    const resp = await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: {
        'api-key': process.env.BREVO_API_KEY,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        sender: { name: fromName, email: fromEmail },
        to: recipients.map((email) => ({ email })),
        subject,
        htmlContent: html,
        textContent: text || undefined
      })
    });

    if (resp.ok) {
      const data = await resp.json();
      return { ok: true, provider: 'brevo', id: data.messageId };
    }
    const errText = await resp.text().catch(() => '');
    console.warn('[Mailer] Échec Brevo, bascule vers Nodemailer :', resp.status, errText);
  }

  // 3. Secours intact : Nodemailer SMTP déjà présent dans le projet
  if (process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS) {
    const transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: Number(process.env.SMTP_PORT || 587),
      secure: false,
      auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS }
    });
    const info = await transporter.sendMail({
      from: `"${fromName}" <${process.env.SMTP_USER}>`,
      to: recipients,
      subject,
      html,
      text
    });
    return { ok: true, provider: 'nodemailer-smtp', id: info.messageId };
  }

  throw new Error('Aucun fournisseur email configuré (RESEND_API_KEY, BREVO_API_KEY ou SMTP_*).');
}

module.exports = { sendTransactionalEmail };
