import { createApp } from './app.js';
import { connectDatabase, disconnectDatabase } from './config/database.js';
import { env } from './config/env.js';
import { logger } from './lib/logger.js';

async function bootstrap() {
  await connectDatabase();

  const server = createApp().listen(env.PORT, env.HOST, () => {
    logger.info(`Warmains API listening on http://${env.HOST}:${env.PORT} [${env.NODE_ENV}]`);
  });

  const shutdown = (signal: string) => async () => {
    logger.info(`${signal} received, shutting down`);
    server.close(async () => {
      await disconnectDatabase();
      process.exit(0);
    });
    setTimeout(() => process.exit(1), 10_000).unref();
  };

  process.on('SIGTERM', shutdown('SIGTERM'));
  process.on('SIGINT', shutdown('SIGINT'));
}

bootstrap().catch((err) => {
  logger.fatal({ err }, 'Failed to start API');
  process.exit(1);
});
