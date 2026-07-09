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
};

if (config.nodeEnv === 'production' && !config.anthropicApiKey) {
  throw new Error('ANTHROPIC_API_KEY environment variable is required in production');
}

export default config;
