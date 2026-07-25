import dotenv from 'dotenv';

// override: true ensures this project's .env wins over any ANTHROPIC_* vars
// already exported in the shell (e.g. ANTHROPIC_BASE_URL=https://api.anthropic.com),
// which dotenv otherwise leaves untouched — silently routing requests to the wrong host.
dotenv.config({ override: true });

const config = {
  nodeEnv: process.env.NODE_ENV || 'development',
  port: parseInt(process.env.PORT || '3000', 10),
  anthropicApiKey: process.env.ANTHROPIC_API_KEY,
  anthropicBaseUrl: process.env.ANTHROPIC_BASE_URL,
  // Comma-separated list of browser origins allowed to call this API.
  // Entries may contain a single `*` matching one DNS label, which covers
  // Vercel preview URLs. See config/cors.js.
  corsOrigins: (process.env.CORS_ORIGIN || '')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean),
};

if (config.nodeEnv === 'production' && !config.anthropicApiKey) {
  throw new Error('ANTHROPIC_API_KEY environment variable is required in production');
}

// Not fatal — the API still serves same-origin and server-to-server callers —
// but a deployed frontend on another origin will be blocked by the browser, and
// that failure is otherwise invisible from the server side.
if (config.nodeEnv === 'production' && config.corsOrigins.length === 0) {
  console.warn(
    'CORS_ORIGIN is not set. Browser requests from a separately deployed ' +
      'frontend will be blocked.'
  );
}

export default config;
