/**
 * Origin allowlist for cross-origin browser requests.
 *
 * When the frontend ships from the same deployment as this API, nothing crosses
 * an origin boundary and none of this applies. It matters only if the frontend
 * is deployed separately, at which point the browser will discard responses
 * this server has not explicitly approved.
 */

/**
 * Turns one allowlist entry into a predicate.
 *
 * An entry may contain a single `*`, which matches exactly one DNS label — it
 * cannot span dots. That distinction matters: a naive `*` would let
 * `https://evil.com.ai-bug-triager.vercel.app` through, whereas `[^.]*` keeps
 * the wildcard confined to the segment it was written in. This is what makes it
 * safe to allow Vercel preview URLs, whose subdomain changes per deployment.
 */
function toMatcher(pattern) {
  if (!pattern.includes('*')) {
    return (origin) => origin === pattern;
  }

  // Escape every regex metacharacter except `*`, then expand `*` deliberately.
  const escaped = pattern
    .replace(/[.+?^${}()|[\]\\]/g, '\\$&')
    .replace(/\*/g, '[^.]*');

  const regex = new RegExp(`^${escaped}$`);
  return (origin) => regex.test(origin);
}

/**
 * True when the Origin header names the very host the request arrived at.
 *
 * Browsers omit Origin on same-origin GETs but *do* send it on same-origin
 * POSTs, so a write request to an API on its own domain arrives looking
 * superficially like a cross-origin one. Comparing hosts distinguishes them.
 */
function isSameOrigin(origin, req) {
  try {
    return new URL(origin).host === req.headers.host;
  } catch {
    // A malformed Origin header is not something to trust.
    return false;
  }
}

/**
 * Builds the delegate the cors middleware expects.
 *
 * Uses the request-aware form rather than the plain origin callback, because
 * deciding whether a request is same-origin needs the Host header as well as
 * the Origin header.
 *
 * @param {{corsOrigins: string[], nodeEnv: string}} config
 * @returns {(req: import('express').Request, callback: Function) => void}
 */
export function createCorsDelegate({ corsOrigins, nodeEnv }) {
  const matchers = corsOrigins.map(toMatcher);

  // With nothing configured outside production, stay permissive so a local
  // build can be pointed straight at this server without extra setup. In
  // production an empty list means "same origin only", which is the safe
  // default and is exactly right for the single-deployment layout.
  const allowAllWhenUnconfigured = corsOrigins.length === 0 && nodeEnv !== 'production';

  return function corsDelegate(req, callback) {
    const allow = (origin) => callback(null, { origin });
    const origin = req.headers.origin;

    // No Origin header at all: a same-origin GET, curl, or a platform health
    // probe. CORS does not apply to these.
    if (!origin) return allow(true);

    // The request never left the deployment. Approving it silently is what
    // keeps the single-deployment setup from logging a CORS warning on every
    // write request, which would be a false alarm.
    if (isSameOrigin(origin, req)) return allow(true);

    if (allowAllWhenUnconfigured) return allow(true);

    if (matchers.some((matches) => matches(origin))) return allow(true);

    // Reply with `false` rather than an Error. Both stop the browser, but an
    // Error would travel to the error handler and log a 500 for what is really
    // just a request from an origin we do not serve.
    console.warn(`CORS: blocked request from origin ${origin}`);
    return allow(false);
  };
}
