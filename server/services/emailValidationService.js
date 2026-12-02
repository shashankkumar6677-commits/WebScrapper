const dns = require('dns').promises;

const DISPOSABLE_OR_DUMMY_DOMAINS = new Set([
  'example.com',
  'example.org',
  'example.net',
  'test.com',
  'test.org',
  'localhost',
  'invalid',
  'mailinator.com',
  'guerrillamail.com',
  'guerrillamail.org',
  'sharklasers.com',
  '10minutemail.com',
  '10minutemail.net',
  'tempmail.com',
  'temp-mail.org',
  'yopmail.com',
  'yopmail.fr',
  'trashmail.com',
  'throwawaymail.com',
  'dispostable.com',
  'getnada.com',
  'fakeinbox.com',
  'maildrop.cc',
  'mintemail.com',
]);

/**
 * Validate email syntax, block dummy/disposable domains, and verify DNS MX records.
 */
async function validateRealEmail(rawEmail) {
  const email = String(rawEmail || '').toLowerCase().trim();
  const basicRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!basicRegex.test(email)) {
    const err = new Error('Please provide a valid email address');
    err.statusCode = 400;
    throw err;
  }

  const domain = email.split('@')[1];
  if (
    !domain ||
    DISPOSABLE_OR_DUMMY_DOMAINS.has(domain) ||
    domain.endsWith('.local') ||
    domain.endsWith('.invalid') ||
    domain.endsWith('.test')
  ) {
    const err = new Error(
      'Dummy or disposable email addresses are not allowed. Please use a real email.'
    );
    err.statusCode = 400;
    throw err;
  }

  // Allow bypassing live DNS lookup in isolated unit tests when explicitly mocked
  if (process.env.SKIP_MX_CHECK === 'true') {
    return email;
  }

  try {
    const mxRecords = await dns.resolveMx(domain);
    if (!mxRecords || mxRecords.length === 0) {
      const err = new Error('Email domain cannot receive mail (no MX records found)');
      err.statusCode = 400;
      throw err;
    }
  } catch (dnsErr) {
    if (dnsErr.statusCode) throw dnsErr;
    const err = new Error(
      'Email domain does not appear to be valid or reachable. Please use a real email.'
    );
    err.statusCode = 400;
    throw err;
  }

  return email;
}

module.exports = {
  validateRealEmail,
  DISPOSABLE_OR_DUMMY_DOMAINS,
};

