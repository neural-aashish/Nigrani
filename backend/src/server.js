import { createApp } from './app.js';
import { connectDB, disconnectDB } from './config/db.js';
import { env } from './config/env.js';
import { DroneProvider } from './models/DroneProvider.js';
import { GeoEvidence } from './models/GeoEvidence.js';
import { Project } from './models/Project.js';
import { SiteDnaInspection } from './models/SiteDnaInspection.js';
import { User } from './models/User.js';
import { seedPhase2 } from './scripts/seedPhase2.js';
import { seedSiteDna } from './scripts/seedSiteDna.js';
import { seedUsers } from './scripts/seedUsers.js';

async function ensureDemoSeeded() {
  if (!env.AUTO_SEED_DEMO || env.NODE_ENV === 'test') return;

  const [demoUsersCount, demoProjectsCount, droneCount, crossProjectEvidenceExists, siteDnaSeedExists] =
    await Promise.all([
      User.countDocuments({ isDemoAccount: true }),
      Project.countDocuments({ isDemoData: true }),
      DroneProvider.countDocuments({ isDemoData: true }),
      GeoEvidence.exists({ projectId: 'NGR-RJ-2026-0014', isDemoData: true }),
      SiteDnaInspection.exists({ projectId: 'NGR-RJ-2026-0003', isDemoData: true }),
    ]);

  if (demoUsersCount === 0) {
    console.log('AUTO_SEED_DEMO: Seeding initial Author & Judge accounts...');
    await seedUsers({ manageConnection: false });
  }
  if (demoProjectsCount === 0 || droneCount === 0 || !crossProjectEvidenceExists) {
    console.log('AUTO_SEED_DEMO: Seeding initial projects, cross-project graph evidence, and drone providers...');
    await seedPhase2({ manageConnection: false });
  }
  if (!siteDnaSeedExists) {
    console.log('AUTO_SEED_DEMO: Seeding initial SiteDNA baselines and longitudinal inspections...');
    await seedSiteDna({ manageConnection: false });
  }
}

async function startServer() {
  await connectDB();
  console.log('Connected to MongoDB');

  try {
    await ensureDemoSeeded();
  } catch (seedErr) {
    console.warn('AUTO_SEED_DEMO skipped with warning:', seedErr.message);
  }

  const app = createApp();
  const server = app.listen(env.PORT, '0.0.0.0', () => {
    console.log(`Nigrani backend listening on http://0.0.0.0:${env.PORT}`);
    if (env.NODE_ENV === 'production' && env.AI_SERVICE_URL) {
      fetch(`${env.AI_SERVICE_URL.replace(/\/+$/, '')}/health`).catch(() => {});
    }
  });

  const shutdown = async (signal) => {
    console.log(`Received ${signal}. Closing server cleanly...`);
    server.close(async () => {
      await disconnectDB();
      process.exit(0);
    });
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

startServer().catch((err) => {
  console.error('Failed to start Nigrani backend:', err);
  process.exit(1);
});
