const express = require('express');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const db = require('../db');
const {
  generateRegistrationOptions,
  verifyRegistrationResponse,
  generateAuthenticationOptions,
  verifyAuthenticationResponse,
} = require('@simplewebauthn/server');

const router = express.Router();

// In-memory WebAuthn challenge map (for demo, can be replaced with Redis)
const webAuthnChallenges = new Map();

// Login - Simple, no blocks, no restrictions
router.post('/login', async (req, res) => {
  console.log('LOGIN ROUTE CALLED');
  try {
    const { username, password } = req.body;

    console.log('Login attempt for:', username);

    // Validate input
    if (!username || !password) {
      return res.status(400).json({ error: 'Username and password are required' });
    }

    // Query user from database
    const result = await db.query(
      'SELECT id, username, password_hash, role, county_id FROM users WHERE username = ?',
      [username]
    );

    console.log('Query result:', result);
    console.log('Rows:', result.rows);
    console.log('Rows length:', result.rows ? result.rows.length : 'null');

    // Check if user exists
    if (!result.rows || result.rows.length === 0) {
      console.log('User not found');
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    const user = result.rows[0];
    console.log('User found:', { id: user.id, username: user.username, role: user.role });

    // Verify password
    const passwordMatch = await bcrypt.compare(password, user.password_hash);
    console.log('Password match:', passwordMatch);

    if (!passwordMatch) {
      console.log('Password does not match');
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    // Generate JWT token
    const token = jwt.sign(
      {
        id: user.id,
        username: user.username,
        role: user.role,
        county_id: user.county_id
      },
      process.env.JWT_SECRET || 'default-secret-key-change-me',
      { expiresIn: '8h' }
    );

    // Return token and user info
    res.json({
      success: true,
      token,
      user: {
        id: user.id,
        username: user.username,
        role: user.role,
        county_id: user.county_id
      }
    });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ error: 'Server error during login' });
  }
});

// Register officer (admin only)
router.post('/register', async (req, res) => {
  const { username, password, county_id } = req.body;

  const trimmedUsername = username?.trim();
  const trimmedPassword = password?.trim();

  if (!trimmedUsername || !trimmedPassword || !county_id) {
    return res.status(400).json({ error: 'Username, password, and county are required' });
  }

  try {
    const hash = await bcrypt.hash(trimmedPassword, parseInt(process.env.BCRYPT_ROUNDS) || 12);
    await db.run('INSERT INTO users (username, password_hash, role, county_id) VALUES (?, ?, ?, ?)', [trimmedUsername, hash, 'officer', county_id]);
    res.status(201).json({ message: 'Officer registered successfully' });
  } catch (err) {
    if (err.message.includes('UNIQUE constraint failed')) {
      res.status(400).json({ error: 'Username already exists' });
    } else {
      console.error('Registration error:', err);
      res.status(500).json({ error: 'Registration failed' });
    }
  }
});

// WebAuthn user columns check/create
async function ensureWebAuthnColumns() {
  const result = await db.query("PRAGMA table_info('users')");
  const existing = result.rows.map(r => r.name);
  const columns = [
    { name: 'webauthn_credential_id', type: 'TEXT' },
    { name: 'webauthn_public_key', type: 'TEXT' },
    { name: 'webauthn_counter', type: 'INTEGER', default: 0 },
    { name: 'webauthn_transports', type: 'TEXT' },
  ];

  for (const col of columns) {
    if (!existing.includes(col.name)) {
      const defaultExpr = col.default !== undefined ? ` DEFAULT ${col.default}` : '';
      const stmt = `ALTER TABLE users ADD COLUMN ${col.name} ${col.type}${defaultExpr}`;
      await db.run(stmt);
    }
  }
}

// WebAuthn register options
router.post('/webauthn/register/options', async (req, res) => {
  try {
    const { username } = req.body;
    if (!username) return res.status(400).json({ error: 'username required' });

    await ensureWebAuthnColumns();

    const userResult = await db.query('SELECT id, username FROM users WHERE username = ?', [username]);
    if (!userResult.rows.length) return res.status(404).json({ error: 'invalid user' });
    const user = userResult.rows[0];

    const options = generateRegistrationOptions({
      rpName: 'Liberia Police CSD',
      rpID: 'localhost',
      userID: String(user.id),
      userName: user.username,
      attestationType: 'none',
      authenticatorSelection: {
        authenticatorAttachment: 'platform',
        userVerification: 'preferred',
      },
      timeout: 60000,
      excludeCredentials: [],
    });

    webAuthnChallenges.set(user.id, options.challenge);

    res.json(options);
  } catch (error) {
    console.error('WebAuthn register options error:', error);
    res.status(500).json({ error: 'Failed to generate registration options' });
  }
});

// WebAuthn register complete
router.post('/webauthn/register/complete', async (req, res) => {
  try {
    const { username, attestationResponse } = req.body;
    if (!username || !attestationResponse) return res.status(400).json({ error: 'Missing username or attestation' });

    const userResult = await db.query('SELECT id FROM users WHERE username = ?', [username]);
    if (!userResult.rows.length) return res.status(404).json({ error: 'invalid user' });
    const user = userResult.rows[0];

    const expectedChallenge = webAuthnChallenges.get(user.id);
    if (!expectedChallenge) return res.status(400).json({ error: 'No challenge found for user' });

    const verification = await verifyRegistrationResponse({
      response: attestationResponse,
      expectedChallenge,
      expectedOrigin: 'http://localhost:3000',
      expectedRPID: 'localhost',
    });

    if (!verification.verified) {
      return res.status(400).json({ error: 'WebAuthn attestation verification failed' });
    }

    const { credentialPublicKey, credentialID, counter } = verification.registrationInfo;

    await db.run(
      'UPDATE users SET webauthn_credential_id = ?, webauthn_public_key = ?, webauthn_counter = ?, webauthn_transports = ? WHERE id = ?',
      [
        credentialID.toString('base64url'),
        credentialPublicKey.toString('base64url'),
        counter,
        JSON.stringify(attestationResponse.transports || []),
        user.id,
      ]
    );

    webAuthnChallenges.delete(user.id);

    const token = jwt.sign({ id: user.id, username }, process.env.JWT_SECRET || 'default-secret-key-change-me', { expiresIn: '8h' });
    res.json({ success: true, token });
  } catch (error) {
    console.error('WebAuthn register complete error:', error);
    res.status(500).json({ error: 'Failed to complete registration' });
  }
});

// WebAuthn authentication options
router.post('/webauthn/auth/options', async (req, res) => {
  try {
    const { username } = req.body;
    if (!username) return res.status(400).json({ error: 'username required' });

    const userResult = await db.query('SELECT id, webauthn_credential_id, webauthn_transports FROM users WHERE username = ?', [username]);
    if (!userResult.rows.length) return res.status(404).json({ error: 'invalid user' });
    const user = userResult.rows[0];

    if (!user.webauthn_credential_id) {
      return res.status(400).json({ error: 'user has no WebAuthn credential registered' });
    }

    const options = generateAuthenticationOptions({
      timeout: 60000,
      allowCredentials: [
        {
          id: Buffer.from(user.webauthn_credential_id, 'base64url'),
          type: 'public-key',
          transports: JSON.parse(user.webauthn_transports || '[]'),
        },
      ],
      userVerification: 'preferred',
    });

    webAuthnChallenges.set(user.id, options.challenge);
    res.json(options);
  } catch (error) {
    console.error('WebAuthn auth options error:', error);
    res.status(500).json({ error: 'Failed to generate authentication options' });
  }
});

// WebAuthn authentication complete
router.post('/webauthn/auth/complete', async (req, res) => {
  try {
    const { username, assertionResponse } = req.body;
    if (!username || !assertionResponse) return res.status(400).json({ error: 'Missing username or assertion' });

    const userResult = await db.query('SELECT id, webauthn_credential_id, webauthn_public_key, webauthn_counter FROM users WHERE username = ?', [username]);
    if (!userResult.rows.length) return res.status(404).json({ error: 'invalid user' });
    const user = userResult.rows[0];

    const expectedChallenge = webAuthnChallenges.get(user.id);
    if (!expectedChallenge) return res.status(400).json({ error: 'No challenge found for user' });

    const verification = await verifyAuthenticationResponse({
      response: assertionResponse,
      expectedChallenge,
      expectedOrigin: 'http://localhost:3000',
      expectedRPID: 'localhost',
      authenticator: {
        credentialID: Buffer.from(user.webauthn_credential_id, 'base64url'),
        credentialPublicKey: Buffer.from(user.webauthn_public_key, 'base64url'),
        counter: user.webauthn_counter || 0,
      },
    });

    if (!verification.verified) {
      return res.status(400).json({ error: 'WebAuthn assertion verification failed' });
    }

    const newCounter = verification.authenticationInfo.newCounter;
    await db.run('UPDATE users SET webauthn_counter = ? WHERE id = ?', [newCounter, user.id]);
    webAuthnChallenges.delete(user.id);

    const token = jwt.sign({ id: user.id, username }, process.env.JWT_SECRET || 'default-secret-key-change-me', { expiresIn: '8h' });
    res.json({ success: true, token });
  } catch (error) {
    console.error('WebAuthn auth complete error:', error);
    res.status(500).json({ error: 'Failed to complete authentication' });
  }
});

module.exports = router;
