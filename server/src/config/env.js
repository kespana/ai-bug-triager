import dotenv from 'dotenv';

dotenv.config();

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
