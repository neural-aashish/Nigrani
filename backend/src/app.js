import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import mongoose from 'mongoose';
import morgan from 'morgan';
import { env } from './config/env.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';
import { apiLimiter } from './middleware/rateLimiter.js';
import adminRoutes from './routes/admin.routes.js';
import auditActionRoutes from './routes/auditAction.routes.js';
import authRoutes from './routes/auth.routes.js';
import complaintRoutes from './routes/complaint.routes.js';
import dashboardRoutes from './routes/dashboard.routes.js';
import directoryRoutes from './routes/directory.routes.js';
import droneRoutes from './routes/drone.routes.js';
import evidenceRoutes from './routes/evidence.routes.js';
import healthRoutes from './routes/health.routes.js';
import intelligenceGraphRoutes from './routes/intelligenceGraph.routes.js';
import projectRoutes from './routes/project.routes.js';
import siteDnaRoutes from './routes/sitedna.routes.js';
import { AppError } from './utils/apiResponse.js';

export function createApp() {
  const app = express();

  app.set('trust proxy', 1);

  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    })
  );

  const allowedOrigins = env.CLIENT_ORIGIN.split(',')
    .map((origin) => origin.trim().replace(/\/+$/, ''))
    .filter(Boolean)
    .flatMap((origin) => {
      if (/^https?:\/\//i.test(origin)) return [origin];
      if (!origin.includes('.') && !origin.includes(':') && !origin.startsWith('localhost')) {
        return [`https://${origin}.onrender.com`, `https://${origin}`, `http://${origin}`];
      }
      return [`https://${origin}`, `http://${origin}`];
    });
  app.use(
    cors({
      origin(origin, callback) {
        if (!origin || allowedOrigins.includes(origin)) {
          return callback(null, true);
        }
        return callback(new AppError(403, 'CORS_ORIGIN_DENIED', `Origin ${origin} not allowed by CORS`));
      },
      credentials: true,
    })
  );

  if (env.NODE_ENV !== 'test') {
    app.use(morgan('dev'));
  }

  const jsonStandard = express.json({ limit: '1mb' });
  const jsonUpload = express.json({ limit: '8mb' });
  app.use((req, res, next) => {
    if (
      req.path.startsWith('/api/evidence/') ||
      req.path.startsWith('/api/projects/') ||
      req.path.startsWith('/api/intelligence-graph/') ||
      req.path.startsWith('/api/site-dna/')
    ) {
      return jsonUpload(req, res, next);
    }
    return jsonStandard(req, res, next);
  });
  app.use(express.urlencoded({ extended: true, limit: '1mb' }));
  app.use(cookieParser());

  app.use('/api', apiLimiter);

  app.use('/api/health', healthRoutes);
  app.use('/api', (req, _res, next) => {
    if (req.path === '/auth/capabilities' || req.path === '/auth/config') {
      return next();
    }
    if (mongoose.connection.readyState !== 1) {
      return next(
        new AppError(
          503,
          'DATABASE_UNAVAILABLE',
          'Database is currently disconnected. Verify MONGODB_URI and Atlas network access.'
        )
      );
    }
    return next();
  });
  app.use('/api/auth', authRoutes);
  app.use('/api/dashboard', dashboardRoutes);
  app.use('/api/admin', adminRoutes);
  app.use('/api/projects', projectRoutes);
  app.use('/api/evidence', evidenceRoutes);
  app.use('/api/intelligence-graph', intelligenceGraphRoutes);
  app.use('/api/site-dna', siteDnaRoutes);
  app.use('/api/complaints', complaintRoutes);
  app.use('/api/audit-actions', auditActionRoutes);
  app.use('/api/drones', droneRoutes);
  app.use('/api', directoryRoutes);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
