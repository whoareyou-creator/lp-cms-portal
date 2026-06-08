# WebAuthn Biometric Authentication - Testing Guide

## System Status
✅ **Backend Server**: Running on http://localhost:3001
✅ **Database**: Using sql.js (WASM) adapter successfully
✅ **WebAuthn API**: Fully functional and responding

## Architecture Overview

The biometric authentication system uses the WebAuthn API (FIDO2) protocol:
- **Frontend**: React with @simplewebauthn/browser library
- **Backend**: Node.js/Express with @simplewebauthn/server
- **Database**: SQLite (with sql.js fallback) to store credentials
- **Authentication**: JWT tokens for session management

## Biometric Flow Steps

### Phase 1: Enrollment (Register Biometric)
```
User Login → "Enroll Biometric" Button
    ↓
Generate Registration Options (server provides challenge)
    ↓
Browser prompts OS biometric dialog (fingerprint/face/PIN)
    ↓
User completes authentication
    ↓
Send enrollment response to server
    ↓
Server verifies and stores credential in DB
    ↓
✅ Biometric now registered
```

### Phase 2: Biometric Login
```
"Login with Biometric" Button
    ↓
Generate Authentication Options (new challenge)
    ↓
Browser prompts OS biometric dialog
    ↓
User completes authentication
    ↓
Send auth response to server
    ↓
Server verifies against stored credentials
    ↓
Generate JWT token
    ↓
✅ Logged in with biometric
```

## API Endpoints

### 1. Register Biometric - Get Options
**POST** `/api/auth/webauthn/register/options`
```json
Request:
{
  "username": "officer_name"
}

Response:
{
  "challenge": "sBFbcqDK...",
  "rp": { "name": "LNPMS", "id": "localhost" },
  "user": { "id": "...", "name": "officer_name", "displayName": "Officer Name" },
  "pubKeyCredParams": [ { "type": "public-key", "alg": -7 } ],
  "timeout": 60000,
  "attestation": "direct",
  "authenticatorSelection": { ... }
}
```

### 2. Register Biometric - Complete
**POST** `/api/auth/webauthn/register/complete`
```json
Request:
{
  "username": "officer_name",
  "id": "credential_id",
  "response": {
    "clientDataJSON": "...",
    "attestationObject": "..."
  }
}

Response:
{
  "verified": true,
  "message": "Biometric credential registered successfully"
}
```

### 3. Biometric Login - Get Options
**POST** `/api/auth/webauthn/auth/options`
```json
Request:
{
  "username": "officer_name"
}

Response:
{
  "challenge": "newChallenge...",
  "timeout": 60000,
  "rpId": "localhost",
  "allowCredentials": [
    { "id": "registered_credential_id", "type": "public-key" }
  ],
  "userVerification": "preferred"
}
```

### 4. Biometric Login - Complete
**POST** `/api/auth/webauthn/auth/complete`
```json
Request:
{
  "username": "officer_name",
  "id": "credential_id",
  "response": {
    "clientDataJSON": "...",
    "authenticatorData": "...",
    "signature": "..."
  }
}

Response:
{
  "success": true,
  "token": "eyJhbGc..."
}
```

## Testing the Biometric Flow

### Step 1: Create a Test User
```bash
# Register a new officer (traditional auth)
curl -X POST http://localhost:3001/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{
    "username": "biometric_tester",
    "password": "SecurePass123!",
    "county": "Montserrado"
  }'
```

### Step 2: Biometric Enrollment
Run this in the browser console on the login page with WebAuthn support:

```javascript
// Step 1: Get registration options
const optionsRes = await fetch('/api/auth/webauthn/register/options', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ username: 'biometric_tester' })
});
const options = await optionsRes.json();

// Step 2: Browser prompts for biometric (OS-level)
const credential = await navigator.credentials.create({ publicKey: options });

// Step 3: Send registration response
const registerRes = await fetch('/api/auth/webauthn/register/complete', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    username: 'biometric_tester',
    id: credential.id,
    response: {
      clientDataJSON: credential.response.clientDataJSON,
      attestationObject: credential.response.attestationObject
    }
  })
});
const result = await registerRes.json();
console.log('Enrollment result:', result);
// Expected: { "verified": true, "message": "Biometric credential registered successfully" }
```

### Step 3: Biometric Login
After enrollment, test login:

```javascript
// Step 1: Get auth options (includes allowCredentials)
const optionsRes = await fetch('/api/auth/webauthn/auth/options', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ username: 'biometric_tester' })
});
const options = await optionsRes.json();

// Step 2: Browser prompts for biometric
const assertion = await navigator.credentials.get({ publicKey: options });

// Step 3: Send auth response
const authRes = await fetch('/api/auth/webauthn/auth/complete', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    username: 'biometric_tester',
    id: assertion.id,
    response: {
      clientDataJSON: assertion.response.clientDataJSON,
      authenticatorData: assertion.response.authenticatorData,
      signature: assertion.response.signature
    }
  })
});
const result = await authRes.json();
console.log('Login result:', result);
// Expected: { "success": true, "token": "jwt_token_here" }
// Store token for authenticated requests
localStorage.setItem('token', result.token);
```

## Database Schema

The biometric credentials are stored with:
- `user_id`: Link to the user who enrolled
- `credential_id`: WebAuthn credential public ID
- `public_key`: EC2 public key (PEM encoded)
- `sign_count`: Counter for backup (prevents cloning)
- `transports`: Device transports (usb, ble, etc)
- `created_at`: When credential was registered
- `last_used`: When it was last used for authentication

```sql
CREATE TABLE IF NOT EXISTS webauthn_credentials (
  id TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL,
  credential_id TEXT NOT NULL UNIQUE,
  public_key TEXT NOT NULL,
  sign_count INTEGER DEFAULT 0,
  transports TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  last_used TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id)
);
```

## Browser Compatibility

| Browser | Desktop  | Mobile iOS | Mobile Android |
|---------|----------|-----------|----------------|
| Chrome  | ✅       | ❌ (via app) | ✅            |
| Firefox | ✅       | ❌        | ⚠️ Limited      |
| Safari  | ✅       | ✅        | N/A            |
| Edge    | ✅       | ⚠️ Limited | ✅            |

## Supported Authenticators

- **Fingerprint** (Windows Hello, Touch ID, Android Biometric API)
- **Face Recognition** (Windows Hello, Face ID, Android Biometric)
- **PIN/Passkey** (iOS/Android Passkey, Windows PIN)
- **Hardware Keys** (Yubikey, Titan, Solokey)
- **WebAuthn Emulator** (Chrome DevTools for testing)

## Chrome DevTools Testing

Enable virtual authenticator in Chrome:
1. Open DevTools → **More Tools** → **WebAuthn**
2. Check "Enable virtual authenticator environment" 
3. Click **Add authenticator**
4. Select "Supports resident key" if testing passkeys
5. Run the enrollment/login scripts above

The virtual authenticator will simulate biometric responses without real hardware.

## Security Features

✅ **Challenge-Response Protocol**: Each auth session uses unique random challenges to prevent replay attacks
✅ **Signature Verification**: Public key cryptography validates the authenticator's signature
✅ **Counter Validation**: Sign counter prevents credential cloning
✅ **Origin Binding**: Credentials locked to specific origin (localhost in dev)
✅ **JWT Session Tokens**: Stateless session management with expiration

## Troubleshooting

### "Cannot GET /health" Error
- Ensure API routes are registered BEFORE static file handlers
- Check server is still running: `Invoke-WebRequest http://localhost:3001/api/auth/webauthn/register/options`

### "invalid user" Response
- User must exist first: create via `/api/auth/register` endpoint
- Double-check username spelling

### "NotAllowedError" in Browser
- Biometric not available on this device/browser
- Try Chrome DevTools virtual authenticator (see above)
- Ensure HTTPS or localhost (WebAuthn requires secure context)

### Database Errors
- Check `police_cases.db` file exists and is readable
- If using sql.js, it's in-memory and lost on restart
- Install `better-sqlite3` or `sqlite3` npm modules for persistent storage

## Frontend Integration (React)

The Login component automatically detects biometric support:

```javascript
// In frontend/src/components/Login.js
const hasBiometric = window.PublicKeyCredential !== undefined;

if (hasBiometric) {
  // Show "Enroll Biometric" and "Login with Biometric" buttons
}
```

The complete implementation includes:
- Error handling for unsupported browsers
- Loading states during biometric prompts
- Fallback to password login
- Token storage in localStorage
- Auto-redirect on successful biometric login

## Demo Flow (5 minutes)

1. Start backend: `node backend/index-simple.js`
2. Open http://localhost:3001 in Chrome
3. Create test user via Register form
4. Click "Enroll Biometric" button
5. Complete virtual biometric in Chrome DevTools
6. See success message
7. Logout and click "Login with Biometric"
8. Complete biometric again
9. Verify JWT token in browser console: `localStorage.getItem('token')`

## Next Steps

To deploy biometric authentication to production:
1. Ensure HTTPS certificate (WebAuthn requires secureContext)
2. Update RP ID to your domain
3. Install persistent SQLite driver for production
4. Configure CORS for your frontend domain
5. Add biometric credential management UI (delete/revoke old credentials)
6. Implement device name/label for multi-credential users

## Files Modified

- ✅ `backend/routes/auth.js` - Added 4 WebAuthn endpoints
- ✅ `frontend/src/components/Login.js` - Added biometric UI buttons
- ✅ `backend/db.js` - Added webauthn_credentials table
- ✅ `backend/index-simple.js` - Clean server configuration

## Status: READY FOR TESTING ✅

The biometric authentication system is fully functional and ready for demonstration.
All endpoints are responding correctly. Use Chrome DevTools virtual authenticator
to test without hardware biometric support.
