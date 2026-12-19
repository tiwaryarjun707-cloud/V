import 'dotenv/config';
import express, { Request, Response, NextFunction } from 'express';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createFirebaseTokenVerifier, createPremiumRouter } from './server/premium.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const isProd = process.env.NODE_ENV === 'production';
const PORT = Number(process.env.PORT || 3000);

// Load Firebase projectId safely from provisioned config file
const firebaseConfigPath = path.resolve(
  __dirname,
  isProd ? '../firebase-applet-config.json' : './firebase-applet-config.json'
);
let FIREBASE_PROJECT_ID = '';
try {
  const cfg = JSON.parse(fs.readFileSync(firebaseConfigPath, 'utf-8'));
  FIREBASE_PROJECT_ID = String(cfg.projectId || '');
} catch {
  try {
    const cfg = JSON.parse(
      fs.readFileSync(path.resolve(process.cwd(), 'firebase-applet-config.json'), 'utf-8')
    );
    FIREBASE_PROJECT_ID = String(cfg.projectId || '');
  } catch {
    FIREBASE_PROJECT_ID = process.env.FIREBASE_PROJECT_ID || '';
  }
}

const SIGNING_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');
const DATA_DIR = path.resolve(process.cwd(), 'data');
const DB_PATH = path.resolve(DATA_DIR, 'v-platform-store.json');

const verifyFirebaseIdToken = createFirebaseTokenVerifier({ projectId: FIREBASE_PROJECT_ID });

async function bootstrap() {
  const app = express();
  app.set('trust proxy', true);
  app.use(express.json({ limit: '64kb' }));

  // Handle malformed JSON request bodies cleanly
  app.use((err: SyntaxError & { status?: number }, _req: Request, res: Response, next: NextFunction) => {
    if (err && err.status === 400 && 'body' in err) {
      res.status(400).json({ error: 'Malformed JSON request body.' });
      return;
    }
    next(err);
  });

  app.use(
    '/api',
    createPremiumRouter({
      dbPath: DB_PATH,
      signingSecret: SIGNING_SECRET,
      verifyToken: verifyFirebaseIdToken,
      projectConfigured: Boolean(FIREBASE_PROJECT_ID),
    })
  );

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`V Royal Platform listening on http://localhost:${PORT}`);
  });
}

bootstrap().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
