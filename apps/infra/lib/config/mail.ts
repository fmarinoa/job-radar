// Valida ALERT_EMAIL al importarse: falla en el synth, no en runtime.
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const rawAlertEmail = process.env.ALERT_EMAIL;
if (!rawAlertEmail || !EMAIL.test(rawAlertEmail)) {
  throw new Error(`ALERT_EMAIL must be a valid email, got '${rawAlertEmail}'`);
}

export const alertEmail = rawAlertEmail;
export const mailDomain = process.env.MAIL_DOMAIN ?? 'mail.francomarino.dev';
