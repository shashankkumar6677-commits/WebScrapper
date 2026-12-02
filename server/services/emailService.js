const nodemailer = require('nodemailer');

function createTransporter() {
  const { SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS } = process.env;
  if (!SMTP_HOST || !SMTP_USER || !SMTP_PASS) {
    return null;
  }

  return nodemailer.createTransport({
    host: SMTP_HOST,
    port: Number(SMTP_PORT || 587),
    secure: Number(SMTP_PORT) === 465,
    auth: {
      user: SMTP_USER,
      pass: SMTP_PASS,
    },
  });
}

/**
 * Send a 6-digit verification OTP to the user's email address.
 * In development/test without SMTP configured, logs the OTP to console instead of failing.
 */
async function sendVerificationEmail(toEmail, name, code) {
  const transporter = createTransporter();
  const from = process.env.SMTP_FROM || process.env.SMTP_USER || 'no-reply@webscrapper.local';

  if (!transporter) {
    if (process.env.NODE_ENV === 'production') {
      throw new Error('SMTP is not configured on the server');
    }
    console.log(`[DEV EMAIL] Verification code for ${toEmail}: ${code}`);
    return { devFallback: true };
  }

  await transporter.sendMail({
    from,
    to: toEmail,
    subject: 'Verify your WebScrapper MERN account',
    text: `Hi ${name},\n\nYour WebScrapper verification code is: ${code}\n\nThis code expires in 15 minutes.\n`,
    html: `
      <div style="font-family: sans-serif; max-width: 480px; margin: 0 auto; padding: 20px; border: 2px solid #38240D; border-radius: 12px; background: #FDFBD4; color: #38240D;">
        <h2 style="margin-top: 0; color: #713600;">Verify your email address</h2>
        <p>Hi ${name},</p>
        <p>Use the 6-digit verification code below to activate your WebScrapper MERN account:</p>
        <div style="font-size: 28px; font-weight: 700; letter-spacing: 6px; padding: 14px 18px; background: #C05800; color: #FDFBD4; border-radius: 8px; text-align: center; margin: 18px 0;">
          ${code}
        </div>
        <p style="font-size: 13px; color: #713600;">This code expires in 15 minutes. If you did not create an account, you can safely ignore this email.</p>
      </div>
    `,
  });

  return { sent: true };
}

module.exports = { sendVerificationEmail };

