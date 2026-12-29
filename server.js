import 'dotenv/config';
import express from 'express';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT ? parseInt(process.env.PORT, 10) : 3000;
const isProduction = process.env.NODE_ENV === 'production' || process.env.RENDER === 'true';

// Support base64 before/after photos payload
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));

// Storage directory & database file for Render.com persistence
const DATA_DIR = path.join(__dirname, 'data');
const DB_FILE = path.join(DATA_DIR, 'db.json');

if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

function loadDatabase() {
  try {
    if (fs.existsSync(DB_FILE)) {
      const data = fs.readFileSync(DB_FILE, 'utf-8');
      return JSON.parse(data);
    }
  } catch (err) {
    console.error('Error loading db.json, creating initial store', err);
  }
  return { users: [], sessions: {}, logs: {} };
}

function saveDatabase(db) {
  try {
    fs.writeFileSync(DB_FILE, JSON.stringify(db, null, 2), 'utf-8');
  } catch (err) {
    console.error('Error saving db.json', err);
  }
}

let database = loadDatabase();

// Pre-seed default user and work week for TBRRABBITBIZ@gmail.com
const TBR_EMAIL = 'tbrrabbitbiz@gmail.com';
let tbrUser = database.users.find((u) => u.email.toLowerCase() === TBR_EMAIL);
if (!tbrUser) {
  tbrUser = {
    id: 'user-tbrrabbitbiz',
    email: TBR_EMAIL,
    passwordHash: 'password',
    workerName: 'Coleby Braddy',
    bossName: 'Jermaine',
    bossEmail: TBR_EMAIL,
    createdAt: new Date().toISOString(),
  };
  database.users.push(tbrUser);
}

if (!database.logs[tbrUser.id] || database.logs[tbrUser.id].length === 0) {
  database.logs[tbrUser.id] = [
    {
      id: 'log-2026-10-26',
      date: '2026-10-26',
      time: { startTime: '09:00', endTime: '17:00', lunchDeductionMinutes: 30, totalHours: 7.5, overtimeHours: 0 },
      status: 'Submitted',
      units: [
        {
          id: 'unit-1324',
          unitNumber: '1324 2 Bedroom / Olympus',
          paintColor: 'Mini Nail Hole Fixes',
          notes: '1324 2 Bedroom / Olympus. Found small holes/drywall damage, patched with mud, sanded smooth, rolled paint, cleaned floors.',
          isCompleted: true,
          startTime: '09:00',
          endTime: '16:30',
          photos: []
        }
      ]
    },
    {
      id: 'log-2026-10-27',
      date: '2026-10-27',
      time: { startTime: '10:30', endTime: '19:00', lunchDeductionMinutes: 30, totalHours: 8.0, overtimeHours: 0 },
      status: 'Submitted',
      units: [
        {
          id: 'unit-20261027-legends-north',
          unitNumber: '3 Bedroom / Legends North',
          paintColor: 'Standard Turnover',
          notes: '3 Bedroom / Legends North (10:30 am - 7:00 pm). Repaired drywall, rolled walls, trim touched up, floors cleaned.',
          isCompleted: true,
          startTime: '10:30',
          endTime: '19:00',
          photos: []
        }
      ]
    },
    {
      id: 'log-2026-10-28',
      date: '2026-10-28',
      time: { startTime: '09:00', endTime: '17:00', lunchDeductionMinutes: 60, totalHours: 7.0, overtimeHours: 0 },
      status: 'Submitted',
      units: [
        {
          id: 'unit-20261028-marsh-point',
          unitNumber: '315 1 Bedroom / Marsh Point',
          paintColor: 'Standard Paint',
          notes: 'Start: 9:00 am - Finish: 3:00 pm. 1 Bedroom unit repairs and paint at Marsh Point.',
          isCompleted: true,
          startTime: '09:00',
          endTime: '15:00',
          photos: []
        },
        {
          id: 'unit-20261028-old-folks-home',
          unitNumber: 'Old Folks Home',
          paintColor: 'Touch-up & Trim',
          notes: 'Start: 4:00 pm - Finish: 5:00 pm. Wall patch and paint touch-up at Old Folks Home.',
          isCompleted: true,
          startTime: '16:00',
          endTime: '17:00',
          photos: []
        }
      ]
    },
    {
      id: 'log-2026-10-29',
      date: '2026-10-29',
      time: { startTime: '09:30', endTime: '15:30', lunchDeductionMinutes: 0, totalHours: 6.0, overtimeHours: 0 },
      status: 'Submitted',
      units: [
        {
          id: 'unit-20261029-olympus',
          unitNumber: '315 1 Bedroom / Olympus',
          paintColor: 'Standard Paint',
          notes: 'Start: 9:30 am - Finish: 3:30 pm. 1 Bedroom unit repairs and paint at Olympus.',
          isCompleted: true,
          startTime: '09:30',
          endTime: '15:30',
          photos: []
        }
      ]
    },
    {
      id: 'log-2026-10-30',
      date: '2026-10-30',
      time: { startTime: '09:30', endTime: '16:30', lunchDeductionMinutes: 0, totalHours: 7.0, overtimeHours: 0 },
      status: 'Submitted',
      units: [
        {
          id: 'unit-20261030-marsh-point-315',
          unitNumber: 'Marsh Point 315',
          paintColor: 'Primer & Repairs',
          notes: 'Start: 9:30 am - Finish: 4:30 pm. Tons Of Repairs. Day 1 Primed all walls and doors and ceilings.',
          isCompleted: true,
          startTime: '09:30',
          endTime: '16:30',
          photos: []
        }
      ]
    }
  ];
  saveDatabase(database);
}

// Auth Middleware
function authMiddleware(req, res, next) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Unauthorized. Please sign in.' });
  }
  const token = authHeader.split(' ')[1];
  const userId = database.sessions[token];
  if (!userId) {
    return res.status(401).json({ error: 'Session expired. Please sign in again.' });
  }
  const user = database.users.find((u) => u.id === userId);
  if (!user) {
    return res.status(401).json({ error: 'User not found.' });
  }
  req.user = user;
  req.userId = userId;
  next();
}

// --- API Endpoints ---

// Register
app.post('/api/auth/register', (req, res) => {
  const { email, password, workerName, bossName, bossEmail } = req.body;
  if (!email || !password || !workerName) {
    return res.status(400).json({ error: 'Email, password, and your name are required.' });
  }

  const normalizedEmail = email.trim().toLowerCase();
  const existing = database.users.find((u) => u.email.toLowerCase() === normalizedEmail);
  if (existing) {
    return res.status(400).json({ error: 'An account with this email already exists.' });
  }

  const newUser = {
    id: `user-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    email: normalizedEmail,
    passwordHash: password,
    workerName: workerName.trim(),
    bossName: (bossName || 'My Boss').trim(),
    bossEmail: (bossEmail || '').trim(),
    createdAt: new Date().toISOString(),
  };

  const token = `token-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
  database.users.push(newUser);
  database.sessions[token] = newUser.id;
  database.logs[newUser.id] = [];
  saveDatabase(database);

  const { passwordHash: _, ...safeUser } = newUser;
  res.json({ token, user: safeUser });
});

// Login
app.post('/api/auth/login', (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) {
    return res.status(400).json({ error: 'Email and password are required.' });
  }

  const normalizedEmail = email.trim().toLowerCase();
  const user = database.users.find(
    (u) => u.email.toLowerCase() === normalizedEmail && u.passwordHash === password
  );

  if (!user) {
    return res.status(401).json({ error: 'Invalid email or password.' });
  }

  const token = `token-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
  database.sessions[token] = user.id;
  saveDatabase(database);

  const { passwordHash: _, ...safeUser } = user;
  res.json({ token, user: safeUser });
});

// Current User Profile
app.get('/api/auth/me', authMiddleware, (req, res) => {
  const { passwordHash: _, ...safeUser } = req.user;
  res.json({ user: safeUser });
});

// Update Profile
app.put('/api/auth/profile', authMiddleware, (req, res) => {
  const userId = req.userId;
  const { workerName, bossName, bossEmail } = req.body;

  const userIndex = database.users.findIndex((u) => u.id === userId);
  if (userIndex === -1) {
    return res.status(404).json({ error: 'User not found.' });
  }

  if (workerName) database.users[userIndex].workerName = workerName.trim();
  if (bossName) database.users[userIndex].bossName = bossName.trim();
  if (bossEmail !== undefined) database.users[userIndex].bossEmail = bossEmail.trim();

  saveDatabase(database);
  const { passwordHash: _, ...safeUser } = database.users[userIndex];
  res.json({ user: safeUser });
});

// Logout
app.post('/api/auth/logout', (req, res) => {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const token = authHeader.split(' ')[1];
    delete database.sessions[token];
    saveDatabase(database);
  }
  res.json({ success: true });
});

// Delete Account & Associated Data
app.delete('/api/auth/account', authMiddleware, (req, res) => {
  const userId = req.userId;
  // Remove user
  database.users = database.users.filter((u) => u.id !== userId);
  // Invalidate any active sessions
  for (const token in database.sessions) {
    if (database.sessions[token] === userId) {
      delete database.sessions[token];
    }
  }
  // Delete user work logs
  delete database.logs[userId];
  saveDatabase(database);
  res.json({ success: true, message: 'Account and data deleted' });
});

// Get Work Logs for user
app.get('/api/worklogs', authMiddleware, (req, res) => {
  const userId = req.userId;
  const userLogs = database.logs[userId] || [];
  res.json({ logs: userLogs });
});

// Save Work Logs for user
app.post('/api/worklogs', authMiddleware, (req, res) => {
  const userId = req.userId;
  const { logs } = req.body;
  if (!Array.isArray(logs)) {
    return res.status(400).json({ error: 'logs must be an array.' });
  }

  database.logs[userId] = logs;
  saveDatabase(database);
  res.json({ success: true, count: logs.length });
});

// Analyze uploaded unit photos with Gemini to identify drywall/wall damage, estimated sizes, and repair description
const DATA_URL_IMAGE_RE = /^data:(image\/(?:jpeg|jpg|png|webp|gif|heic|heif));base64,([A-Za-z0-9+/=\s]+)$/i;
const MAX_PHOTOS_PER_ANALYSIS = 6;
const MAX_SINGLE_PHOTO_BASE64_CHARS = 8 * 1024 * 1024; // ~6MB decoded

function getGeminiClient() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || !apiKey.trim()) {
    return null;
  }
  return new GoogleGenAI({
    apiKey: apiKey.trim(),
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

app.post('/api/photos/describe', async (req, res) => {
  try {
    const { photos, unitNumber, paintColor } = req.body || {};

    if (!Array.isArray(photos) || photos.length === 0) {
      return res.status(400).json({ error: 'At least one uploaded photo is required to generate a description.' });
    }

    const ai = getGeminiClient();
    if (!ai) {
      return res.status(503).json({
        error: 'Photo analysis is not configured yet. Please check GEMINI_API_KEY in Settings > Secrets.',
      });
    }

    const boundedPhotos = photos.slice(0, MAX_PHOTOS_PER_ANALYSIS);
    const contentBlocks = [];
    let beforeCount = 0;
    let afterCount = 0;

    for (let i = 0; i < boundedPhotos.length; i++) {
      const item = boundedPhotos[i];
      if (!item || typeof item.dataUrl !== 'string') {
        return res.status(400).json({ error: 'Invalid photo payload.' });
      }
      const match = item.dataUrl.trim().match(DATA_URL_IMAGE_RE);
      if (!match) {
        return res.status(400).json({ error: 'Photos must be valid base64-encoded images.' });
      }
      const rawMime = match[1].toLowerCase();
      const mimeType = rawMime === 'image/jpg' ? 'image/jpeg' : rawMime;
      const base64Data = match[2].replace(/\s+/g, '');
      if (base64Data.length > MAX_SINGLE_PHOTO_BASE64_CHARS) {
        return res.status(413).json({ error: 'One of the uploaded photos is too large to analyze.' });
      }

      const photoType = item.type === 'after' ? 'after' : 'before';
      if (photoType === 'before') beforeCount++;
      else afterCount++;

      contentBlocks.push({
        type: 'text',
        text: `Photo #${i + 1} (${photoType === 'before' ? 'BEFORE damage / prep' : 'AFTER completed repair'}):`,
      });
      contentBlocks.push({
        type: 'image',
        mime_type: mimeType,
        data: base64Data,
      });
    }

    const safeUnit = typeof unitNumber === 'string' ? unitNumber.trim().slice(0, 80) : '';
    const safeColor = typeof paintColor === 'string' ? paintColor.trim().slice(0, 80) : '';

    const promptText = [
      'Inspect the attached apartment turnover / paint & patch jobsite photo(s).',
      safeUnit ? `Unit reference: ${safeUnit}.` : '',
      safeColor ? `Paint color noted: ${safeColor}.` : '',
      `Photo mix: ${beforeCount} before photo(s), ${afterCount} after photo(s).`,
      'Identify all visible wall, ceiling, drywall, trim, or door issues (such as holes, drywall damage, cracks, nail pops, scuffs, stains, peeling paint, or completed patch/paint finishes).',
      'For every visible defect (holes, cracks, patches, scuffs, etc.), estimate its approximate size in inches or feet (e.g. "~2 in drywall hole", "~8 in hairline crack", "~12 x 10 in patch area") based on visual context like outlets, trim, door frames, or texture.',
      'Return a practical, concise field-log preset description (1-2 sentences) ready to save directly into the technician notes, plus an itemized list of detected issues with estimated sizes and repair actions.',
    ]
      .filter(Boolean)
      .join(' ');

    contentBlocks.push({ type: 'text', text: promptText });

    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      system_instruction:
        'You are a practical apartment maintenance and drywall/paint turnover estimator. Write clear, grounded, no-fluff field log descriptions based strictly on what is visible in the photos. Always include approximate dimensions (inches/feet) for holes, cracks, and damaged areas when visible. Never invent damage that is not shown.',
      input: contentBlocks,
      store: false,
      generation_config: {
        thinking_level: 'low',
      },
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            description: {
              type: 'string',
              description:
                'Ready-to-use 1-2 sentence field work description summarizing visible cracks, holes, approximate sizes, and repair/paint work needed or completed.',
            },
            damages: {
              type: 'array',
              description: 'List of individual issues or completed repairs spotted in the photos.',
              items: {
                type: 'object',
                properties: {
                  item: {
                    type: 'string',
                    description: 'Short label of the issue or area, e.g. "Drywall hole", "Wall crack", "Corner scuff".',
                  },
                  estimatedSize: {
                    type: 'string',
                    description: 'Estimated size in inches/feet, e.g. "~3 in x 2 in", "~10 in long", "Small (~0.5 in)".',
                  },
                  repairStep: {
                    type: 'string',
                    description: 'Concise action, e.g. "Patch with hot mud, sand smooth & roll paint".',
                  },
                },
                required: ['item', 'estimatedSize', 'repairStep'],
              },
            },
          },
          required: ['description', 'damages'],
        },
      },
    });

    const rawText = interaction.output_text?.trim();
    if (!rawText) {
      return res.status(502).json({ error: 'Photo analysis returned an empty response. Please try again.' });
    }

    let parsed;
    try {
      parsed = JSON.parse(rawText);
    } catch {
      return res.status(502).json({ error: 'Could not parse photo analysis result. Please try again.' });
    }

    const description =
      typeof parsed.description === 'string' ? parsed.description.trim() : '';
    const damages = Array.isArray(parsed.damages)
      ? parsed.damages
          .filter((d) => d && typeof d === 'object')
          .slice(0, 12)
          .map((d) => ({
            item: String(d.item || 'Surface area').trim(),
            estimatedSize: String(d.estimatedSize || 'See photo').trim(),
            repairStep: String(d.repairStep || 'Prep, patch & paint').trim(),
          }))
      : [];

    if (!description) {
      return res.status(502).json({ error: 'No description could be generated from these photos.' });
    }

    return res.json({
      description,
      damages,
      photoCount: boundedPhotos.length,
      analyzedAt: new Date().toISOString(),
    });
  } catch (err) {
    console.error('Error analyzing photos with Gemini:', err);
    const status = Number(err?.status || err?.statusCode) || 500;
    if (status === 403 || status === 401) {
      return res.status(status).json({
        error: 'Gemini API key permission issue. Please verify GEMINI_API_KEY in Settings > Secrets.',
      });
    }
    if (status === 429) {
      return res.status(429).json({
        error: 'Photo analysis rate limit reached. Please wait a moment and try again.',
      });
    }
    return res.status(500).json({
      error: 'Could not analyze uploaded photos right now. Please try again.',
    });
  }
});

// Health check for Render.com
app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', service: 'Paint & Patch Field Log', timestamp: new Date().toISOString() });
});

// Start Server: In development uses Vite middleware; in production serves static dist
async function startServer() {
  const distPath = path.join(__dirname, 'dist');
  const indexPath = path.join(distPath, 'index.html');

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        ws: false,
      },
      appType: 'spa',
    });

    // Vite 8 @vite/client still attempts transport.connect() to port 24678 even when hmr/ws are false.
    // Keep updateStyle/removeStyle/createHotContext working while skipping the disabled WebSocket connect.
    app.get('/@vite/client', async (_req, res, next) => {
      try {
        const transformed = await vite.transformRequest('/@vite/client');
        if (transformed && typeof transformed.code === 'string') {
          const patched = transformed.code.replace(
            /transport\.connect\(createHMRHandler\(handleMessage\)\);?/,
            '/* HMR WebSocket disabled in middleware mode */'
          );
          res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
          res.setHeader('Cache-Control', 'no-cache');
          return res.send(patched);
        }
      } catch (err) {
        console.warn('Could not patch /@vite/client, falling back to default middleware:', err);
      }
      next();
    });

    app.use(vite.middlewares);
  } else {
    // If dist/index.html is missing (e.g. Render ran without explicit npm run build), auto-build it now
    if (!fs.existsSync(indexPath)) {
      console.log('dist/index.html not found on Render! Running Vite build automatically...');
      try {
        const { build } = await import('vite');
        await build();
        console.log('Automatic Vite build finished successfully!');
      } catch (err) {
        console.error('Automatic Vite build encountered error:', err);
      }
    }

    if (fs.existsSync(distPath)) {
      app.use(
        express.static(distPath, {
          index: false,
          setHeaders: (res, filePath) => {
            if (filePath.endsWith('.html')) {
              res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
              res.setHeader('Pragma', 'no-cache');
              res.setHeader('Expires', '0');
            } else if (filePath.includes(`${path.sep}assets${path.sep}`)) {
              res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
            }
          },
        })
      );
    }

    app.get('*', (req, res) => {
      // Never serve index.html for missing JS/CSS/image assets (prevents MIME-type white screen on iOS Safari)
      if (
        req.path.startsWith('/assets/') ||
        /\.(js|mjs|css|map|png|jpg|jpeg|gif|svg|ico|webp|woff|woff2|ttf|json)$/i.test(req.path)
      ) {
        return res.status(404).type('text/plain').send('Asset not found');
      }

      if (fs.existsSync(indexPath)) {
        res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
        res.setHeader('Pragma', 'no-cache');
        res.setHeader('Expires', '0');
        res.sendFile(indexPath);
      } else {
        res.status(503).send(`
          <!DOCTYPE html>
          <html>
            <head>
              <title>Preparing Paint & Patch Log...</title>
              <meta http-equiv="refresh" content="3">
              <meta name="viewport" content="width=device-width, initial-scale=1.0">
            </head>
            <body style="font-family:system-ui,-apple-system,sans-serif;background:#09090b;color:#f4f4f5;display:flex;align-items:center;justify-content:center;height:100vh;margin:0;padding:20px;text-align:center;">
              <div>
                <h2 style="font-size:20px;margin-bottom:8px;">Preparing Application...</h2>
                <p style="color:#a1a1aa;font-size:14px;">Building files on Render. Refreshing automatically in 3 seconds...</p>
              </div>
            </body>
          </html>
        `);
      }
    });
  }

  // Global error safety
  app.use((err, _req, res, _next) => {
    console.error('Server error handler:', err);
    res.status(500).json({ error: 'Internal server error' });
  });

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on port ${PORT} (production: ${isProduction})`);
  });
}

startServer();
