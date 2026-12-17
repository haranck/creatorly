import { connectDatabase, disconnectDatabase } from './config/database.js';
import { env } from './config/env.js';
import { shutdownRateLimiters } from './middlewares/rateLimit.middleware.js';
import { app } from './app.js';

let server;
let isShuttingDown = false;

async function shutdown(signal, exitCode = 0) {
  if (isShuttingDown) {
    return;
  }
  isShuttingDown = true;

  console.info(`[Server] Received ${signal}. Shutting down gracefully...`);

  try {
    shutdownRateLimiters();
    if (server) {
      await new Promise((resolve, reject) => {
        server.close((err) => (err ? reject(err) : resolve()));
      });
    }
    await disconnectDatabase();
    console.info('[Server] Shutdown complete.');
    process.exit(exitCode);
  } catch (error) {
    console.error('[Server] Error during shutdown:', error.message);
    process.exit(1);
  }
}

async function startServer() {
  try {
    await connectDatabase();
    console.info('[MongoDB] Connected successfully');

    server = app.listen(env.PORT, () => {
      console.info(`[Server] PurpleMerit auth API listening on port ${env.PORT} (${env.NODE_ENV})`);
    });
  } catch (error) {
    console.error('[Server] Failed to start:', error.message);
    process.exit(1);
  }
}

process.on('SIGINT', () => shutdown('SIGINT', 0));
process.on('SIGTERM', () => shutdown('SIGTERM', 0));

process.on('unhandledRejection', (reason) => {
  console.error('[Process] Unhandled Rejection:', reason?.message || reason);
  shutdown('unhandledRejection', 1);
});

process.on('uncaughtException', (error) => {
  console.error('[Process] Uncaught Exception:', error.message);
  shutdown('uncaughtException', 1);
});

startServer();
