const express = require('express');
const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const ScrapedData = require('../models/ScrapedData');
const { protect } = require('../middleware/authMiddleware');
const { validateRealEmail } = require('../services/emailValidationService');
const { sendVerificationEmail } = require('../services/emailService');

const router = express.Router();

const OTP_TTL_MS = 15 * 60 * 1000; // 15 minutes
const RESEND_COOLDOWN_MS = 60 * 1000; // 60 seconds

function signToken(userId) {
  return jwt.sign({ id: userId }, process.env.JWT_SECRET, {
    expiresIn: '7d',
  });
}

function generateOtpCode() {
  return String(crypto.randomInt(100000, 1000000));
}

function hashOtp(code) {
  return crypto.createHash('sha256').update(String(code).trim()).digest('hex');
}

function formatUser(user) {
  return {
    id: user._id,
    name: user.name,
    email: user.email,
    isVerified: Boolean(user.isVerified),
    createdAt: user.createdAt,
  };
}

// POST /api/auth/register
router.post('/register', async (req, res, next) => {
  try {
    const { name, email, password, confirmPassword } = req.body || {};

    if (!name || !email || !password) {
      res.status(400);
      throw new Error('Name, email, and password are required');
    }

    if (confirmPassword !== undefined && password !== confirmPassword) {
      res.status(400);
      throw new Error('Passwords do not match');
    }

    const validEmail = await validateRealEmail(email);

    const existing = await User.findOne({ email: validEmail }).select(
      '+lastVerificationSentAt'
    );
    if (existing && existing.isVerified) {
      res.status(409);
      throw new Error('An account with this email already exists');
    }

    const code = generateOtpCode();
    const codeHash = hashOtp(code);
    const expires = new Date(Date.now() + OTP_TTL_MS);

    let user = existing;
    if (user) {
      user.name = name;
      user.password = password;
      user.verificationCodeHash = codeHash;
      user.verificationCodeExpires = expires;
      user.lastVerificationSentAt = new Date();
      await user.save();
    } else {
      user = await User.create({
        name,
        email: validEmail,
        password,
        isVerified: false,
        verificationCodeHash: codeHash,
        verificationCodeExpires: expires,
        lastVerificationSentAt: new Date(),
      });
    }

    await sendVerificationEmail(user.email, user.name, code);

    res.status(201).json({
      requiresVerification: true,
      email: user.email,
      message: 'Verification code sent to your email. Please verify to sign in.',
    });
  } catch (err) {
    if (err.statusCode) res.status(err.statusCode);
    next(err);
  }
});

// POST /api/auth/verify-email
router.post('/verify-email', async (req, res, next) => {
  try {
    const { email, code } = req.body || {};
    if (!email || !code) {
      res.status(400);
      throw new Error('Email and 6-digit verification code are required');
    }

    const normalizedEmail = String(email).toLowerCase().trim();
    const user = await User.findOne({ email: normalizedEmail }).select(
      '+verificationCodeHash +verificationCodeExpires'
    );

    if (!user) {
      res.status(404);
      throw new Error('Account not found');
    }

    if (user.isVerified) {
      const token = signToken(user._id);
      return res.json({ token, user: formatUser(user) });
    }

    if (
      !user.verificationCodeHash ||
      !user.verificationCodeExpires ||
      user.verificationCodeExpires.getTime() < Date.now()
    ) {
      res.status(400);
      throw new Error('Verification code has expired. Please request a new code.');
    }

    if (hashOtp(code) !== user.verificationCodeHash) {
      res.status(400);
      throw new Error('Invalid verification code');
    }

    user.isVerified = true;
    user.verificationCodeHash = undefined;
    user.verificationCodeExpires = undefined;
    await user.save();

    const token = signToken(user._id);
    return res.json({
      token,
      user: formatUser(user),
    });
  } catch (err) {
    next(err);
  }
});

// POST /api/auth/resend-verification
router.post('/resend-verification', async (req, res, next) => {
  try {
    const { email } = req.body || {};
    if (!email) {
      res.status(400);
      throw new Error('Email is required');
    }

    const normalizedEmail = String(email).toLowerCase().trim();
    const user = await User.findOne({ email: normalizedEmail }).select(
      '+lastVerificationSentAt'
    );

    if (!user) {
      res.status(404);
      throw new Error('Account not found');
    }

    if (user.isVerified) {
      res.status(400);
      throw new Error('This email is already verified. Please sign in.');
    }

    if (
      user.lastVerificationSentAt &&
      Date.now() - user.lastVerificationSentAt.getTime() < RESEND_COOLDOWN_MS
    ) {
      res.status(429);
      throw new Error('Please wait 60 seconds before requesting another code.');
    }

    const code = generateOtpCode();
    user.verificationCodeHash = hashOtp(code);
    user.verificationCodeExpires = new Date(Date.now() + OTP_TTL_MS);
    user.lastVerificationSentAt = new Date();
    await user.save();

    await sendVerificationEmail(user.email, user.name, code);

    res.json({
      message: 'A new verification code has been sent to your email.',
    });
  } catch (err) {
    next(err);
  }
});

// POST /api/auth/login
router.post('/login', async (req, res, next) => {
  try {
    const { email, password } = req.body || {};

    if (!email || !password) {
      res.status(400);
      throw new Error('Email and password are required');
    }

    const user = await User.findOne({ email: String(email).toLowerCase().trim() }).select(
      '+password'
    );
    if (!user || !(await user.comparePassword(password))) {
      res.status(401);
      throw new Error('Invalid email or password');
    }

    if (!user.isVerified) {
      return res.status(403).json({
        message: 'Please verify your email before signing in.',
        code: 'EMAIL_NOT_VERIFIED',
        email: user.email,
      });
    }

    const token = signToken(user._id);
    return res.json({
      token,
      user: formatUser(user),
    });
  } catch (err) {
    next(err);
  }
});

// GET /api/auth/me
router.get('/me', protect, async (req, res) => {
  res.json({ user: formatUser(req.user) });
});

// PATCH /api/auth/profile - Update display name
router.patch('/profile', protect, async (req, res, next) => {
  try {
    const { name } = req.body || {};
    if (!name || String(name).trim().length < 2) {
      res.status(400);
      throw new Error('Name must be at least 2 characters');
    }

    const user = await User.findById(req.user._id);
    user.name = String(name).trim();
    await user.save();

    res.json({ user: formatUser(user), message: 'Display name updated' });
  } catch (err) {
    next(err);
  }
});

// PATCH /api/auth/password - Change password
router.patch('/password', protect, async (req, res, next) => {
  try {
    const { currentPassword, newPassword, confirmNewPassword } = req.body || {};
    if (!currentPassword || !newPassword) {
      res.status(400);
      throw new Error('Current password and new password are required');
    }
    if (String(newPassword).length < 6) {
      res.status(400);
      throw new Error('New password must be at least 6 characters');
    }
    if (confirmNewPassword !== undefined && newPassword !== confirmNewPassword) {
      res.status(400);
      throw new Error('New passwords do not match');
    }

    const user = await User.findById(req.user._id).select('+password');
    if (!(await user.comparePassword(currentPassword))) {
      res.status(401);
      throw new Error('Current password is incorrect');
    }

    user.password = newPassword;
    await user.save();

    res.json({ message: 'Password updated successfully' });
  } catch (err) {
    next(err);
  }
});

// POST /api/auth/change-email/request - Send OTP to new email address
router.post('/change-email/request', protect, async (req, res, next) => {
  try {
    const { newEmail, currentPassword } = req.body || {};
    if (!newEmail || !currentPassword) {
      res.status(400);
      throw new Error('New email and current password are required');
    }

    const user = await User.findById(req.user._id).select('+password');
    if (!(await user.comparePassword(currentPassword))) {
      res.status(401);
      throw new Error('Current password is incorrect');
    }

    const validEmail = await validateRealEmail(newEmail);
    if (validEmail === user.email) {
      res.status(400);
      throw new Error('New email must be different from your current email');
    }

    const existing = await User.findOne({ email: validEmail });
    if (existing && existing.isVerified) {
      res.status(409);
      throw new Error('This email is already associated with another account');
    }

    const code = generateOtpCode();
    user.pendingEmail = validEmail;
    user.pendingEmailCodeHash = hashOtp(code);
    user.pendingEmailCodeExpires = new Date(Date.now() + OTP_TTL_MS);
    await user.save();

    await sendVerificationEmail(validEmail, user.name, code);

    res.json({
      pendingEmail: validEmail,
      message: `Verification code sent to ${validEmail}`,
    });
  } catch (err) {
    if (err.statusCode) res.status(err.statusCode);
    next(err);
  }
});

// POST /api/auth/change-email/verify - Verify OTP and commit new email
router.post('/change-email/verify', protect, async (req, res, next) => {
  try {
    const { code } = req.body || {};
    if (!code) {
      res.status(400);
      throw new Error('6-digit verification code is required');
    }

    const user = await User.findById(req.user._id).select(
      '+pendingEmail +pendingEmailCodeHash +pendingEmailCodeExpires'
    );

    if (
      !user.pendingEmail ||
      !user.pendingEmailCodeHash ||
      !user.pendingEmailCodeExpires ||
      user.pendingEmailCodeExpires.getTime() < Date.now()
    ) {
      res.status(400);
      throw new Error('Email change code has expired. Please request a new one.');
    }

    if (hashOtp(code) !== user.pendingEmailCodeHash) {
      res.status(400);
      throw new Error('Invalid verification code');
    }

    user.email = user.pendingEmail;
    user.pendingEmail = undefined;
    user.pendingEmailCodeHash = undefined;
    user.pendingEmailCodeExpires = undefined;
    await user.save();

    res.json({
      user: formatUser(user),
      message: 'Email address updated and verified',
    });
  } catch (err) {
    next(err);
  }
});

// DELETE /api/auth/me - Delete authenticated user and their scraped records
router.delete('/me', protect, async (req, res, next) => {
  try {
    await ScrapedData.deleteMany({ user: req.user._id });
    await User.findByIdAndDelete(req.user._id);
    res.json({ message: 'Account and associated scraped data deleted successfully' });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
