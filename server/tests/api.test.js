const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawn } = require('node:child_process');
const mongoose = require('mongoose');

process.env.JWT_SECRET = 'test_jwt_secret';
process.env.SKIP_MX_CHECK = 'true';

const app = require('../app');
const User = require('../models/User');
const ScrapedData = require('../models/ScrapedData');
const { parseHtml } = require('../services/scraperService');

let mongodProc = null;
let tempDbPath = null;
let server;
let baseUrl;

function startLocalMongod(port) {
  return new Promise((resolve, reject) => {
    tempDbPath = fs.mkdtempSync(path.join(os.tmpdir(), 'webscraper-test-db-'));
    const mongodExe =
      process.env.MONGOD_PATH ||
      'C:\\Program Files\\MongoDB\\Server\\8.2\\bin\\mongod.exe';

    mongodProc = spawn(
      mongodExe,
      ['--dbpath', tempDbPath, '--port', String(port), '--bind_ip', '127.0.0.1'],
      { stdio: ['ignore', 'pipe', 'pipe'] }
    );

    const timer = setTimeout(() => {
      reject(new Error('Timed out waiting for mongod to start'));
    }, 15000);

    mongodProc.stdout.on('data', (chunk) => {
      if (chunk.toString().includes('Waiting for connections')) {
        clearTimeout(timer);
        resolve();
      }
    });

    mongodProc.on('error', (err) => {
      clearTimeout(timer);
      reject(err);
    });

    mongodProc.on('exit', (code) => {
      if (code !== null && code !== 0) {
        clearTimeout(timer);
        reject(new Error(`mongod exited with code ${code}`));
      }
    });
  });
}

describe('Web Scraper MERN API & Database CRUD', () => {
  before(async () => {
    const testPort = 27018;
    await startLocalMongod(testPort);
    await mongoose.connect(`mongodb://127.0.0.1:${testPort}/webscraper`);

    await new Promise((resolve) => {
      server = http.createServer(app);
      server.listen(0, '127.0.0.1', () => {
        const { port } = server.address();
        baseUrl = `http://127.0.0.1:${port}`;
        resolve();
      });
    });
  });

  after(async () => {
    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
    await mongoose.disconnect();
    if (mongodProc) {
      await new Promise((resolve) => {
        mongodProc.once('exit', resolve);
        mongodProc.kill();
        setTimeout(resolve, 2000);
      });
    }
    if (tempDbPath) {
      try {
        fs.rmSync(tempDbPath, {
          recursive: true,
          force: true,
          maxRetries: 5,
          retryDelay: 200,
        });
      } catch {
        // Ignore temp cleanup lock on Windows
      }
    }
  });

  it('uses database webscraper and collection scraped_data', () => {
    assert.equal(mongoose.connection.name, 'webscraper');
    assert.equal(ScrapedData.collection.collectionName, 'scraped_data');
  });

  it('parses HTML into structured title, description, headings, links, and images', () => {
    const html = `
      <!doctype html>
      <html>
        <head>
          <title>Example Domain</title>
          <meta name="description" content="Sample description" />
        </head>
        <body>
          <h1>Main Heading</h1>
          <h2>Sub Heading</h2>
          <p>Hello world content.</p>
          <a href="/about">About</a>
          <img src="/logo.png" alt="Logo" />
        </body>
      </html>
    `;
    const result = parseHtml(html, 'https://example.com', 200);
    assert.equal(result.title, 'Example Domain');
    assert.equal(result.description, 'Sample description');
    assert.deepEqual(result.headings.h1, ['Main Heading']);
    assert.deepEqual(result.headings.h2, ['Sub Heading']);
    assert.equal(result.links[0].href, 'https://example.com/about');
    assert.equal(result.images[0].src, 'https://example.com/logo.png');
    assert.match(result.textPreview, /Hello world content/);
  });

  it('rejects mismatched confirmPassword at registration', async () => {
    const res = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Test Student',
        email: 'mismatch@gmail.com',
        password: 'password123',
        confirmPassword: 'differentpassword',
      }),
    });
    assert.equal(res.status, 400);
    const data = await res.json();
    assert.match(data.message, /do not match/i);
  });

  it('rejects dummy and disposable email addresses at registration', async () => {
    for (const badEmail of ['fake@example.com', 'temp@mailinator.com', 'a@b.test']) {
      const res = await fetch(`${baseUrl}/api/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: 'Dummy User',
          email: badEmail,
          password: 'password123',
        }),
      });
      assert.equal(res.status, 400);
    }
  });

  it('requires email OTP verification before login, then supports scraped_data CRUD', async () => {
    let capturedOtp = '';
    const originalLog = console.log;
    console.log = (...args) => {
      const line = args.join(' ');
      const match = line.match(/Verification code for student@gmail\.com: (\d{6})/);
      if (match) capturedOtp = match[1];
      originalLog(...args);
    };

    try {
      // 1. Register (does not issue token until verified)
      const regRes = await fetch(`${baseUrl}/api/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: 'Test Student',
          email: 'student@gmail.com',
          password: 'password123',
        }),
      });
      assert.equal(regRes.status, 201);
      const regData = await regRes.json();
      assert.equal(regData.requiresVerification, true);
      assert.equal(regData.token, undefined);
      assert.match(capturedOtp, /^\d{6}$/);
    } finally {
      console.log = originalLog;
    }

    // 2. Unverified login must be blocked (403)
    const blockedLogin = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'student@gmail.com',
        password: 'password123',
      }),
    });
    assert.equal(blockedLogin.status, 403);
    const blockedData = await blockedLogin.json();
    assert.equal(blockedData.code, 'EMAIL_NOT_VERIFIED');

    // 3. Invalid OTP must be rejected (400)
    const badVerify = await fetch(`${baseUrl}/api/auth/verify-email`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'student@gmail.com',
        code: '000000',
      }),
    });
    assert.equal(badVerify.status, 400);

    // 4. Valid OTP verifies account and returns JWT
    const verifyRes = await fetch(`${baseUrl}/api/auth/verify-email`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'student@gmail.com',
        code: capturedOtp,
      }),
    });
    assert.equal(verifyRes.status, 200);
    const verifyData = await verifyRes.json();
    assert.ok(verifyData.token);
    assert.equal(verifyData.user.isVerified, true);

    // 5. Verified login succeeds
    const loginRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'student@gmail.com',
        password: 'password123',
      }),
    });
    assert.equal(loginRes.status, 200);
    const loginData = await loginRes.json();
    const token = loginData.token;
    assert.ok(token);

    // 6. Direct DB insertion in scraped_data collection
    const userDoc = await User.findOne({ email: 'student@gmail.com' });
    const inserted = await ScrapedData.create({
      user: userDoc._id,
      url: 'https://example.com',
      title: 'Example Domain',
      description: 'Test record',
      headings: { h1: ['Example Domain'], h2: [], h3: [] },
      links: [{ text: 'More info', href: 'https://www.iana.org/domains/example' }],
      images: [],
      textPreview: 'This domain is for use in illustrative examples.',
      statusCode: 200,
    });
    assert.ok(inserted._id);

    // 7. Retrieve list via API
    const listRes = await fetch(`${baseUrl}/api/scrape`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    assert.equal(listRes.status, 200);
    const listData = await listRes.json();
    assert.equal(listData.records.length, 1);
    assert.equal(listData.records[0].title, 'Example Domain');

    // 8. Retrieve single record via API
    const oneRes = await fetch(`${baseUrl}/api/scrape/${inserted._id}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    assert.equal(oneRes.status, 200);
    const oneData = await oneRes.json();
    assert.equal(oneData.record.url, 'https://example.com');

    // 9. Delete record via API
    const delRes = await fetch(`${baseUrl}/api/scrape/${inserted._id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    });
    assert.equal(delRes.status, 200);

    // 10. Verify deletion
    const afterListRes = await fetch(`${baseUrl}/api/scrape`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    const afterListData = await afterListRes.json();
    assert.equal(afterListData.records.length, 0);
  });

  it('rejects private/localhost URLs to prevent SSRF', async () => {
    const loginRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'student@gmail.com',
        password: 'password123',
      }),
    });
    const { token } = await loginRes.json();

    const res = await fetch(`${baseUrl}/api/scrape`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ url: 'http://localhost:5000/api/health' }),
    });
    assert.equal(res.status, 400);
  });

  it('allows authenticated user to update name, change email with OTP, and change password', async () => {
    const loginRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'student@gmail.com',
        password: 'password123',
      }),
    });
    const { token } = await loginRes.json();

    // 1. Update display name
    const nameRes = await fetch(`${baseUrl}/api/auth/profile`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ name: 'Updated Student' }),
    });
    assert.equal(nameRes.status, 200);
    const nameData = await nameRes.json();
    assert.equal(nameData.user.name, 'Updated Student');

    // 2. Request email change with OTP
    let emailOtp = '';
    const originalLog = console.log;
    console.log = (...args) => {
      const line = args.join(' ');
      const match = line.match(/Verification code for updated@gmail\.com: (\d{6})/);
      if (match) emailOtp = match[1];
      originalLog(...args);
    };

    try {
      const reqEmailRes = await fetch(`${baseUrl}/api/auth/change-email/request`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          newEmail: 'updated@gmail.com',
          currentPassword: 'password123',
        }),
      });
      assert.equal(reqEmailRes.status, 200);
      assert.match(emailOtp, /^\d{6}$/);
    } finally {
      console.log = originalLog;
    }

    // 3. Verify email change
    const verifyEmailRes = await fetch(`${baseUrl}/api/auth/change-email/verify`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ code: emailOtp }),
    });
    assert.equal(verifyEmailRes.status, 200);
    const verifyEmailData = await verifyEmailRes.json();
    assert.equal(verifyEmailData.user.email, 'updated@gmail.com');

    // 4. Change password
    const passRes = await fetch(`${baseUrl}/api/auth/password`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        currentPassword: 'password123',
        newPassword: 'newpassword123',
        confirmNewPassword: 'newpassword123',
      }),
    });
    assert.equal(passRes.status, 200);
  });

  it('allows authenticated user to delete their account and scraped records', async () => {
    const loginRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'updated@gmail.com',
        password: 'newpassword123',
      }),
    });
    const { token } = await loginRes.json();

    const delRes = await fetch(`${baseUrl}/api/auth/me`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    });
    assert.equal(delRes.status, 200);

    const meRes = await fetch(`${baseUrl}/api/auth/me`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    assert.equal(meRes.status, 401);
  });
});
