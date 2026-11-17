import nodemailer from 'nodemailer';

/** Development links require explicit opt-in and can never be enabled in production. */
export function activationDelivery() {
  if (
    process.env.NODE_ENV !== 'production' &&
    process.env.DEV_ACTIVATION_LINKS === 'true'
  )
    return { mode: 'development', send: async () => {} };
  if (!process.env.SMTP_HOST || !process.env.MAIL_FROM) return null;
  const transport = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT || 587),
    secure: process.env.SMTP_SECURE === 'true',
    requireTLS: process.env.SMTP_SECURE !== 'true',
    auth: process.env.SMTP_USER
      ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASSWORD }
      : undefined,
    connectionTimeout: 10000,
    socketTimeout: 15000,
    logger: false,
    debug: false,
  });
  return {
    mode: 'smtp',
    send: ({ email, link }) =>
      transport.sendMail({
        from: process.env.MAIL_FROM,
        to: email,
        subject: 'Activate your Zartash service workspace',
        text: `You have been invited to a Zartash client workspace. Set your password using this single-use link, valid for 24 hours:\n\n${link}\n\nIf you did not expect this invitation, do not activate the account.`,
      }),
  };
}
