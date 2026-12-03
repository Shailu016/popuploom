/* shared/session-cookie.js — browser session cookie (security finding F-01).

   The browser keeps its session in an HttpOnly cookie, so page scripts can no
   longer read the signing token. Bearer tokens in the Authorization header
   still work for API clients and for the one-time migration of sessions that
   were stored in localStorage before this change.

   Cookie-authenticated requests that change state must come from this site's
   own pages: SameSite=Strict keeps the cookie off cross-site requests, and the
   origin check below rejects any unsafe request whose Origin (or Sec-Fetch-Site)
   does not prove it came from the same origin. */
"use strict";

const COOKIE_NAME = "pl_session";
const MAX_AGE_SECONDS = 30 * 24 * 60 * 60;
// Routes whose JSON success body carries a fresh session token.
const SESSION_ISSUERS = new Set([
  "/api/auth/login",
  "/api/auth/register",
  "/api/auth/google",
  "/api/auth/verify-email",
  "/api/auth/session"
]);
const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

function isLocalHost(hostname) {
  return hostname === "localhost" || hostname === "127.0.0.1" || hostname === "[::1]" || /\.localhost$/.test(hostname);
}

// Secure everywhere except plain-http local development.
function secureFor(url) {
  try {
    const u = new URL(url);
    return !(u.protocol === "http:" && isLocalHost(u.hostname));
  } catch (e) {
    return true;
  }
}

function serialize(token, url) {
  return COOKIE_NAME + "=" + token + "; Path=/api; Max-Age=" + MAX_AGE_SECONDS +
    "; HttpOnly; SameSite=Strict" + (secureFor(url) ? "; Secure" : "");
}

function clear(url) {
  return COOKIE_NAME + "=; Path=/api; Max-Age=0; HttpOnly; SameSite=Strict" + (secureFor(url) ? "; Secure" : "");
}

function read(cookieHeader) {
  const text = String(cookieHeader || "");
  for (const part of text.split(";")) {
    const i = part.indexOf("=");
    if (i < 0) continue;
    if (part.slice(0, i).trim() !== COOKIE_NAME) continue;
    const value = part.slice(i + 1).trim();
    // A JWT is three base64url segments; anything else is ignored.
    return /^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(value) ? value : null;
  }
  return null;
}

// Pick the credential for a request. Header first, so API clients and the
// migration call keep working; the cookie otherwise.
function credential(headers) {
  const header = String(headers.authorization || "");
  if (header.startsWith("Bearer ")) return { token: header.slice(7), source: "bearer" };
  const token = read(headers.cookie);
  return token ? { token, source: "cookie" } : null;
}

// CSRF guard for cookie sessions. Bearer requests cannot be forged by another
// site, so they are not checked here.
function sameOriginUnsafe(method, url, headers) {
  if (SAFE_METHODS.has(String(method || "").toUpperCase())) return true;
  const own = new URL(url).origin;
  const origin = headers.origin;
  if (origin) return origin === own;
  return String(headers["sec-fetch-site"] || "") === "same-origin";
}

module.exports = { COOKIE_NAME, MAX_AGE_SECONDS, SESSION_ISSUERS, serialize, clear, read, credential, sameOriginUnsafe, secureFor };
