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
  databaseUrl: process.env.DATABASE_URL,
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

if (config.nodeEnv === 'production' && !config.databaseUrl) {
  throw new Error('DATABASE_URL environment variable is required in production');
}

// Informational, and expected in the single-deployment layout where the
// frontend ships from this same origin. It only indicates a problem if a
// frontend is deployed somewhere else, in which case the browser would reject
// its responses and nothing on this side would say why.
if (config.nodeEnv === 'production' && config.corsOrigins.length === 0) {
  console.info(
    'CORS_ORIGIN is not set; accepting same-origin requests only. ' +
    'Expected when the frontend is served from this deployment.'
  );
}

export default config;