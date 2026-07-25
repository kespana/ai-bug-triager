/**
 * Origin allowlist for cross-origin browser requests.
 *
 * In local development the frontend is served by Vite on :5173 and reaches this
 * server through Vite's proxy, so the browser only ever sees one origin and CORS
 * never comes into play. It matters once the frontend is deployed separately:
 * the browser then makes a genuine cross-origin request and will refuse the
 * response unless this server names that origin explicitly.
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
 * Builds the `origin` callback the cors middleware expects.
 *
 * @param {{corsOrigins: string[], nodeEnv: string}} config
 * @returns {(origin: string | undefined, callback: Function) => void}
 */
export function createOriginCheck({ corsOrigins, nodeEnv }) {
  const matchers = corsOrigins.map(toMatcher);

  // With nothing configured outside production, stay permissive so a local
  // build can be pointed straight at this server without extra setup. In
  // production an empty list means "allow nothing", which is the safe default.
  const allowAllWhenUnconfigured = corsOrigins.length === 0 && nodeEnv !== 'production';

  return function checkOrigin(origin, callback) {
    // No Origin header at all: a same-origin request, curl, or a platform
    // health probe. CORS does not apply to these.
    if (!origin) return callback(null, true);

    if (allowAllWhenUnconfigured) return callback(null, true);

    if (matchers.some((matches) => matches(origin))) return callback(null, true);

    // Reply with `false` rather than an Error. Both stop the browser, but an
    // Error would travel to the error handler and log a 500 for what is really
    // just a request from an origin we do not serve.
    console.warn(`CORS: blocked request from origin ${origin}`);
    return callback(null, false);
  };
}
