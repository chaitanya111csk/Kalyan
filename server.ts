import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import express, { type NextFunction, type Request, type Response } from 'express';
import { GoogleGenAI } from '@google/genai';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const isProduction = process.env.NODE_ENV === 'production';

// Load Firebase projectId for ID token verification
let firebaseProjectId = '';
try {
  const cfgRaw = fs.readFileSync(path.resolve(__dirname, 'firebase-applet-config.json'), 'utf8');
  const cfg = JSON.parse(cfgRaw) as { projectId?: string };
  firebaseProjectId = cfg.projectId || '';
} catch {
  firebaseProjectId = '';
}

let cachedCerts: Record<string, string> = {};
let certsExpiry = 0;

async function getFirebasePublicCerts(): Promise<Record<string, string>> {
  const now = Date.now();
  if (now < certsExpiry && Object.keys(cachedCerts).length > 0) {
    return cachedCerts;
  }
  const resp = await fetch(
    'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com'
  );
  if (!resp.ok) {
    throw new Error(`Failed to fetch Firebase public keys (${resp.status})`);
  }
  const cacheControl = resp.headers.get('cache-control') || '';
  const maxAgeMatch = cacheControl.match(/max-age=(\d+)/);
  const maxAgeSec = maxAgeMatch ? Number(maxAgeMatch[1]) : 3600;
  cachedCerts = (await resp.json()) as Record<string, string>;
  certsExpiry = now + maxAgeSec * 1000;
  return cachedCerts;
}

interface VerifiedUser {
  uid: string;
  email: string;
  emailVerified: boolean;
}

async function verifyFirebaseIdToken(token: string): Promise<VerifiedUser> {
  const parts = token.split('.');
  if (parts.length !== 3) {
    throw new Error('Malformed bearer token');
  }
  const [headerB64, payloadB64, sigB64] = parts;
  const header = JSON.parse(Buffer.from(headerB64, 'base64url').toString('utf8')) as {
    alg?: string;
    kid?: string;
  };
  const payload = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8')) as {
    aud?: string;
    iss?: string;
    sub?: string;
    exp?: number;
    iat?: number;
    email?: string;
    email_verified?: boolean;
  };

  if (header.alg !== 'RS256' || !header.kid) {
    throw new Error('Invalid token algorithm or key ID');
  }
  const certs = await getFirebasePublicCerts();
  const cert = certs[header.kid];
  if (!cert) {
    throw new Error('Unknown token signing key');
  }

  const verifier = crypto.createVerify('RSA-SHA256');
  verifier.update(`${headerB64}.${payloadB64}`);
  verifier.end();
  const signature = Buffer.from(sigB64, 'base64url');
  if (!verifier.verify(cert, signature)) {
    throw new Error('Invalid token signature');
  }

  const nowSec = Math.floor(Date.now() / 1000);
  if (!payload.exp || payload.exp <= nowSec) {
    throw new Error('Token expired');
  }
  if (!payload.sub) {
    throw new Error('Missing subject');
  }
  if (firebaseProjectId) {
    if (payload.aud !== firebaseProjectId) {
      throw new Error('Token audience mismatch');
    }
    if (payload.iss !== `https://securetoken.google.com/${firebaseProjectId}`) {
      throw new Error('Token issuer mismatch');
    }
  }

  return {
    uid: payload.sub,
    email: payload.email || '',
    emailVerified: Boolean(payload.email_verified),
  };
}

interface AuthenticatedRequest extends Request {
  user?: VerifiedUser;
}

async function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const authHeader = req.headers.authorization || '';
    if (!authHeader.startsWith('Bearer ')) {
      res.status(401).json({ error: 'Authentication required' });
      return;
    }
    const token = authHeader.slice(7).trim();
    const user = await verifyFirebaseIdToken(token);
    if (!user.emailVerified) {
      res.status(403).json({ error: 'Verified email required' });
      return;
    }
    req.user = user;
    next();
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Invalid token';
    res.status(401).json({ error: message });
  }
}

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured in server environment');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

function digitSumMod10(panna: string): number | null {
  if (!/^\d{3}$/.test(panna)) return null;
  return (Number(panna[0]) + Number(panna[1]) + Number(panna[2])) % 10;
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '15mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok' });
  });

  // OCR / Chart Image Extraction Endpoint (Gemini 4 Hydrogen multimodal)
  app.post('/api/ocr/extract', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const { imageBase64, mimeType, useReferenceChart } = req.body as {
        imageBase64?: string;
        mimeType?: string;
        useReferenceChart?: boolean;
      };

      let finalBase64 = '';
      let finalMime = 'image/jpeg';

      if (useReferenceChart) {
        const assetsBase = path.resolve(__dirname, 'public', 'assets', 'aistudio');
        const targetFile = path.resolve(
          assetsBase,
          'WhatsApp_Image_2026-12-17_at_3.10.08_PM_3aa26297.jpeg'
        );
        if (!targetFile.startsWith(assetsBase + path.sep) || !fs.existsSync(targetFile)) {
          res.status(404).json({ error: 'Reference chart image not found on server' });
          return;
        }
        finalBase64 = fs.readFileSync(targetFile).toString('base64');
        finalMime = 'image/jpeg';
      } else {
        if (!imageBase64 || typeof imageBase64 !== 'string') {
          res.status(400).json({ error: 'Missing imageBase64 payload' });
          return;
        }
        const allowedMimes = ['image/jpeg', 'image/png', 'image/webp'];
        if (!mimeType || !allowedMimes.includes(mimeType)) {
          res.status(400).json({ error: 'Unsupported image MIME type. Use JPEG, PNG, or WebP.' });
          return;
        }
        finalBase64 = imageBase64.replace(/^data:image\/\w+;base64,/, '');
        finalMime = mimeType;
      }

      const ai = getGeminiClient();
      const promptText = [
        'Extract all valid daily result cells from this Kalyan Panel Chart image.',
        'Each weekly row has a Date range (DD/MM/YY to DD/MM/YY) and up to 7 day columns: Mon, Tue, Wed, Thu, Fri, Sat, Sun.',
        'For each day cell that contains numbers (skip cells containing only * or **):',
        '- Compute the exact calendar date in YYYY-MM-DD based on the row start date and weekday column.',
        '- Read the left vertical 3 digits top-to-bottom as open_panna (preserve leading zeros, e.g. "012").',
        '- Read the right vertical 3 digits top-to-bottom as close_panna (preserve leading zeros).',
        '- Read the center bold 2-digit number as jodi (e.g. "69"), and derive open_number = jodi[0], close_number = jodi[1].',
        '- If any digit is blurry, partially cropped, or ambiguous, set confidence = "uncertain" and explain why in notes.',
        'Return JSON matching the schema. Do not invent missing rows.',
      ].join('\n');

      const interaction = await ai.interactions.create({
        model: 'gemini-4-hydrogen',
        input: [
          {
            type: 'image',
            mime_type: finalMime,
            data: finalBase64,
          },
          {
            type: 'text',
            text: promptText,
          },
        ],
        system_instruction:
          'You are a high-precision OCR parser for tabular Kalyan Panel Charts. Never guess unreadable digits; mark blurry or mismatched cells as uncertain.',
        generation_config: { thinking_level: 'medium' },
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              rows: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    date: { type: 'string', description: 'YYYY-MM-DD' },
                    open_panna: { type: 'string', description: '3-digit string' },
                    open_number: { type: 'string', description: 'single digit 0-9' },
                    close_panna: { type: 'string', description: '3-digit string' },
                    close_number: { type: 'string', description: 'single digit 0-9' },
                    jodi: { type: 'string', description: '2-digit string' },
                    confidence: { type: 'string', description: 'high or uncertain' },
                    notes: { type: 'string' },
                  },
                  required: ['date', 'open_panna', 'close_panna', 'jodi', 'confidence'],
                },
              },
            },
            required: ['rows'],
          },
        },
      });

      const rawJson = interaction.output_text?.trim() || '{"rows":[]}';
      const parsed = JSON.parse(rawJson) as {
        rows?: Array<{
          date?: string;
          open_panna?: string;
          open_number?: string;
          close_panna?: string;
          close_number?: string;
          jodi?: string;
          confidence?: string;
          notes?: string;
        }>;
      };

      const rows = (parsed.rows || []).map((r, index) => {
        const openPanna = String(r.open_panna || '').trim();
        const closePanna = String(r.close_panna || '').trim();
        const jodi = String(r.jodi || '').trim();
        const calcOpen = digitSumMod10(openPanna);
        const calcClose = digitSumMod10(closePanna);

        const reasons: string[] = [];
        if (!/^\d{4}-\d{2}-\d{2}$/.test(String(r.date || ''))) {
          reasons.push('Invalid or ambiguous date');
        }
        if (calcOpen === null) {
          reasons.push('Open Panna is not 3 digits');
        }
        if (calcClose === null) {
          reasons.push('Close Panna is not 3 digits');
        }
        if (!/^\d{2}$/.test(jodi)) {
          reasons.push('Jodi is not 2 digits');
        } else if (calcOpen !== null && calcClose !== null) {
          const expectedJodi = `${calcOpen}${calcClose}`;
          if (jodi !== expectedJodi) {
            reasons.push(`OCR Jodi (${jodi}) differs from Panna sum (${expectedJodi})`);
          }
        }
        if (r.confidence === 'uncertain') {
          reasons.push(r.notes || 'Model flagged reading as uncertain');
        }

        return {
          rowId: `ocr-${index}-${Date.now()}`,
          date: String(r.date || ''),
          open_panna: openPanna,
          open_number_ocr: String(r.open_number ?? (jodi[0] || '')),
          close_panna: closePanna,
          close_number_ocr: String(r.close_number ?? (jodi[1] || '')),
          jodi_ocr: jodi,
          uncertain: reasons.length > 0,
          uncertaintyReason: reasons.join('; '),
          skip: false,
        };
      });

      res.json({ rows });
    } catch (err) {
      console.error('OCR extract error:', err);
      const message = err instanceof Error ? err.message : 'OCR extraction failed';
      res.status(500).json({ error: message });
    }
  });

  // Grounded AI Interpretation of Method 2 Statistics
  app.post('/api/ai/interpret', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const { gameName, sampleSize, method2Summary, signals, topOpens, topCloses } = req.body as {
        gameName?: string;
        sampleSize?: number;
        method2Summary?: string;
        signals?: Array<{ title: string; reason: string; metric: string }>;
        topOpens?: Array<{ digit: number; compositeScore: number; reasons: string[] }>;
        topCloses?: Array<{ digit: number; compositeScore: number; reasons: string[] }>;
      };

      if (!sampleSize || sampleSize < 15) {
        res.status(400).json({
          error: 'Insufficient historical records (minimum 15 required) for statistical interpretation.',
        });
        return;
      }

      const ai = getGeminiClient();
      const interaction = await ai.interactions.create({
        model: 'gemini-4-hydrogen',
        input: JSON.stringify({
          gameName,
          sampleSize,
          method2Summary,
          signals,
          topOpens,
          topCloses,
        }),
        system_instruction:
          'You are a quantitative statistical analyst. Summarize ONLY the provided computed metrics in 3 concise bullet points. Never invent numbers, never claim predictive certainty or guaranteed outcomes, and explicitly distinguish analytical scores from true probabilities.',
        generation_config: { thinking_level: 'low' },
        store: false,
      });

      res.json({ interpretation: interaction.output_text?.trim() || '' });
    } catch (err) {
      console.error('AI interpret error:', err);
      const message = err instanceof Error ? err.message : 'Interpretation failed';
      res.status(500).json({ error: message });
    }
  });

  const httpServer = http.createServer(app);
  const hmrDisabled = process.env.DISABLE_HMR === 'true';

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    if (hmrDisabled) {
      app.get('/@vite/client', (_req, res) => {
        res.type('application/javascript').send(
          [
            'export function createHotContext() {',
            '  return { data: {}, accept() {}, dispose() {}, prune() {}, decline() {}, invalidate() {}, on() {}, off() {}, send() {} };',
            '}',
            'export function updateStyle(id, content) {',
            '  let el = document.querySelector(`style[data-vite-dev-id="${id}"]`);',
            '  if (!el) {',
            '    el = document.createElement("style");',
            '    el.setAttribute("data-vite-dev-id", id);',
            '    document.head.appendChild(el);',
            '  }',
            '  el.textContent = content;',
            '}',
            'export function removeStyle(id) {',
            '  document.querySelector(`style[data-vite-dev-id="${id}"]`)?.remove();',
            '}',
            'export function injectQuery(url) {',
            '  return url;',
            '}',
          ].join('\n')
        );
      });
    }
    const vite = await createViteServer({
      server: hmrDisabled
        ? { middlewareMode: true, hmr: false, ws: false }
        : { middlewareMode: true, ws: { server: httpServer } },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(distPath, 'index.html'));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Fatal server startup error:', err);
  process.exit(1);
});
