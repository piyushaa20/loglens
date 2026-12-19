import mongoose from 'mongoose';
import { createApp } from './app.js';
import { env } from './config/env.js';

async function startServer() {
  try {
    await mongoose.connect(env.mongoUri);
    console.log(`[LogLens] Connected to MongoDB: ${env.mongoUri}`);

    const app = createApp();
    const server = app.listen(env.port, () => {
      console.log(`[LogLens] API server listening on http://localhost:${env.port}`);
    });

    const shutdown = async (signal) => {
      console.log(`\n[LogLens] Received ${signal}. Shutting down gracefully...`);
      server.close(async () => {
        await mongoose.connection.close();
        process.exit(0);
      });
    };

    process.on('SIGINT', () => shutdown('SIGINT'));
    process.on('SIGTERM', () => shutdown('SIGTERM'));
  } catch (err) {
    console.error('[LogLens] Failed to start server:', err);
    process.exit(1);
  }
}

startServer();
