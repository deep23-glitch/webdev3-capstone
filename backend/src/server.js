import { createApp } from './app.js';
import { env } from './config/env.js';
import { prisma } from './lib/prisma.js';

const app = createApp();

const server = app.listen(env.port, '0.0.0.0', async () => {
  // Verifying the connection at boot turns a confusing runtime 500 into a clear log line.
  try {
    await prisma.$connect();
    console.log(`[db] connected to PostgreSQL`);
  } catch (error) {
    console.error('[db] connection failed:', error.message);
  }
  console.log(`[api] MediSlot API listening on http://localhost:${env.port} (${env.nodeEnv})`);
});

const shutdown = async (signal) => {
  console.log(`\n[api] ${signal} received, shutting down gracefully...`);
  server.close(async () => {
    await prisma.$disconnect();
    process.exit(0);
  });
  // Force exit if connections refuse to drain
  setTimeout(() => process.exit(1), 10_000).unref();
};

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('unhandledRejection', (reason) => {
  console.error('[api] unhandled rejection:', reason);
});
