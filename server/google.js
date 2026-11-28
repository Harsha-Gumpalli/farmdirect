// "Sign in with Google": the browser gets a signed ID token from Google; we check Google's signature,
// that it was issued for our client ID, and that it hasn't expired. Turn it on with GOOGLE_CLIENT_ID.
const crypto = require('node:crypto');

const CLIENT_ID = process.env.GOOGLE_CLIENT_ID || '';
const CERTS_URL = process.env.GOOGLE_CERTS_URL || 'https://www.googleapis.com/oauth2/v3/certs';
const ISSUERS = ['accounts.google.com', 'https://accounts.google.com'];
let cache = { keys: [], until: 0 };

async function googleKeys(force = false) {
  if (!force && cache.keys.length && Date.now() < cache.until) return cache.keys;
  const r = await fetch(CERTS_URL, { signal: AbortSignal.timeout(8000) });
  if (!r.ok) throw new Error(`Could not reach Google (${r.status}).`);
  const { keys } = await r.json();
  const age = /max-age=(\d+)/.exec(r.headers.get('cache-control') || '');
  cache = { keys: keys || [], until: Date.now() + (age ? Number(age[1]) * 1000 : 3600e3) };
  return cache.keys;
}

const part = (s) => JSON.parse(Buffer.from(s, 'base64url').toString('utf8'));

async function verifyGoogleIdToken(token, clientId = CLIENT_ID) {
  const bad = (m) => Object.assign(new Error(m), { status: 401 });
  if (!clientId) throw Object.assign(new Error("Google sign-in isn't set up on this site yet."), { status: 400 });
  const bits = String(token || '').split('.');
  if (bits.length !== 3) throw bad('Google sign-in failed. Please try again.');
  let header, payload;
  try { header = part(bits[0]); payload = part(bits[1]); } catch { throw bad('Google sign-in failed. Please try again.'); }
  if (header.alg !== 'RS256' || !header.kid) throw bad('Google sign-in failed. Please try again.');
  let jwk = (await googleKeys()).find((k) => k.kid === header.kid);
  if (!jwk) jwk = (await googleKeys(true)).find((k) => k.kid === header.kid); // Google rotated its keys
  if (!jwk) throw bad('Google sign-in failed. Please try again.');
  const ok = crypto.verify('RSA-SHA256', Buffer.from(`${bits[0]}.${bits[1]}`), crypto.createPublicKey({ key: jwk, format: 'jwk' }), Buffer.from(bits[2], 'base64url'));
  if (!ok) throw bad('Google sign-in failed. Please try again.');
  const aud = Array.isArray(payload.aud) ? payload.aud : [payload.aud];
  if (!ISSUERS.includes(payload.iss) || !aud.includes(clientId)) throw bad('That Google sign-in was meant for a different site.');
  const now = Date.now() / 1000;
  if (!(payload.exp > now - 60) || (payload.iat && payload.iat > now + 300)) throw bad('That Google sign-in has expired. Please try again.');
  if (!payload.sub || !payload.email || !(payload.email_verified === true || payload.email_verified === 'true')) throw bad('Your Google account needs a verified email address.');
  return { sub: String(payload.sub), email: String(payload.email).toLowerCase(), name: String(payload.name || payload.given_name || '').trim() };
}

module.exports = { verifyGoogleIdToken, googleClientId: CLIENT_ID };
