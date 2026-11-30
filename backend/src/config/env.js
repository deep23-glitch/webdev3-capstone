import dotenv from 'dotenv';

dotenv.config();

/**
 * Centralised, validated access to environment variables.
 * Fail fast at boot instead of crashing mid-request.
 */
const required = (key, fallback = undefined) => {
  const value = process.env[key] ?? fallback;
  if (value === undefined || value === '') {
    throw new Error(`Missing required environment variable: ${key}. Copy .env.example to .env and fill it in.`);
  }
  return value;
};

export const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  port: Number(process.env.PORT || 4000),
  clientOrigins: (process.env.CLIENT_ORIGIN || 'http://localhost:5173')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean),
  databaseUrl: required('DATABASE_URL'),
  jwtSecret: required('JWT_SECRET'),
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  saltRounds: Number(process.env.BCRYPT_SALT_ROUNDS || 10),
  // Login/registration attempts allowed per IP per 15 minutes. Configurable so
  // a demo or a shared campus network does not lock out legitimate users.
  authRateLimitMax: Number(process.env.AUTH_RATE_LIMIT_MAX || 50),
  isProd: (process.env.NODE_ENV || 'development') === 'production',
};
