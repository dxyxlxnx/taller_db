import nodemailer from 'nodemailer';
import 'dotenv/config';

const PLACEHOLDER_USERS = new Set([
  'tu_correo@gmail.com',
  'your_email@gmail.com',
]);

const PLACEHOLDER_PASSWORDS = new Set([
  'xxxx_xxxx_xxxx_xxxx',
  'xxxx xxxx xxxx xxxx',
  'xxxxxxxxxxxxxxxx',
  'your_16_char_gmail_app_password',
]);

const escapeHtml = (value = '') =>
  String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

const createMailerError = (statusCode, message) => {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
};

/**
 * Validates SMTP environment variables and creates a Nodemailer transporter.
 */
export const createMailTransporter = () => {
  const host = process.env.SMTP_HOST?.trim();
  const port = Number(process.env.SMTP_PORT) || 465;
  const secure =
    process.env.SMTP_SECURE !== undefined
      ? process.env.SMTP_SECURE === 'true'
      : port === 465;
  const user = process.env.SMTP_USER?.trim();
  const rawPass = process.env.SMTP_PASS?.trim();

  if (
    !host ||
    !user ||
    !rawPass ||
    PLACEHOLDER_USERS.has(user) ||
    PLACEHOLDER_PASSWORDS.has(rawPass)
  ) {
    throw createMailerError(
      503,
      'Email service is not configured. Please set valid SMTP_USER and SMTP_PASS values in backend/.env.'
    );
  }

  // Google displays 16-char App Passwords grouped with spaces; normalize if using Gmail SMTP
  const pass = host.includes('gmail.com') ? rawPass.replace(/\s+/g, '') : rawPass;

  return nodemailer.createTransport({
    host,
    port,
    secure,
    auth: { user, pass },
  });
};

/**
 * Builds the plain-text and HTML payload for password recovery emails.
 */
export const buildRecoveryMailOptions = ({ to, firstName, newPassword }) => {
  const rawFrom = process.env.SMTP_FROM?.trim();
  const smtpUser = process.env.SMTP_USER?.trim();
  const hasPlaceholderFrom =
    !rawFrom ||
    Array.from(PLACEHOLDER_USERS).some((placeholder) => rawFrom.includes(placeholder));
  const from = !hasPlaceholderFrom
    ? rawFrom
    : smtpUser
      ? `"Taller Mecánico" <${smtpUser}>`
      : undefined;
  const safeName = escapeHtml(firstName || 'Usuario');
  const safePassword = escapeHtml(newPassword);

  const text = [
    `Hola ${firstName || 'Usuario'},`,
    '',
    'Hemos recibido una solicitud de recuperación de contraseña para tu cuenta en el Sistema de Gestión de Taller Mecánico.',
    '',
    `Tu nueva contraseña generada es: ${newPassword}`,
    '',
    'Ya puedes iniciar sesión con esta contraseña en la plataforma.',
    'Por seguridad, no compartas esta clave con terceros.',
  ].join('\n');

  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 520px; margin: 0 auto; padding: 24px; border: 1px solid #e5e7eb; border-radius: 8px; color: #1f2937;">
      <h2 style="margin-top: 0; color: #111827;">Recuperación de Contraseña</h2>
      <p>Hola <strong>${safeName}</strong>,</p>
      <p>Se ha generado una nueva contraseña de acceso para tu cuenta en el <strong>Sistema de Gestión de Taller Mecánico</strong>:</p>
      <div style="margin: 20px 0; padding: 14px 18px; background-color: #f3f4f6; border-left: 4px solid #2563eb; border-radius: 4px; font-family: monospace; font-size: 18px; letter-spacing: 1px; color: #111827;">
        ${safePassword}
      </div>
      <p style="font-size: 14px; color: #4b5563;">Ya puedes utilizar esta contraseña para iniciar sesión. Por tu seguridad, evita compartir este mensaje.</p>
      <hr style="border: none; border-top: 1px solid #e5e7eb; margin: 20px 0;" />
      <p style="font-size: 12px; color: #9ca3af; margin-bottom: 0;">Este es un correo automático enviado por el Taller Mecánico.</p>
    </div>
  `;

  return {
    from,
    to,
    subject: 'Recuperación de contraseña - Taller Mecánico',
    text,
    html,
  };
};

/**
 * Sends the newly generated password to the user's email address via Nodemailer.
 */
export const sendPasswordRecoveryEmail = async (
  { to, firstName, newPassword },
  transporter = createMailTransporter()
) => {
  const mailOptions = buildRecoveryMailOptions({ to, firstName, newPassword });

  try {
    return await transporter.sendMail(mailOptions);
  } catch (error) {
    if (error.code === 'EAUTH') {
      throw createMailerError(
        502,
        'SMTP authentication failed. Verify SMTP_USER and your 16-character Gmail App Password in backend/.env.'
      );
    }
    throw createMailerError(
      502,
      `Failed to send recovery email: ${error.message}`
    );
  }
};
