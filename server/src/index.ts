import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import { pathToFileURL } from 'node:url';
import { InitDataAuthError, validateMaxInitData } from './hmac.js';
import { QuizStore, StoreError } from './store.js';

export interface ServerConfig {
  botToken: string;
  botName?: string;
  devBypassHmac?: boolean;
  nodeEnv?: string;
  corsOrigin?: string;
  store?: QuizStore;
}

function sendJson(res: ServerResponse, statusCode: number, data: unknown, corsOrigin: string): void {
  const body = JSON.stringify(data);
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': corsOrigin,
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, X-Max-Init-Data',
  });
  res.end(body);
}

async function readJsonBody(req: IncomingMessage): Promise<unknown> {
  const chunks: Buffer[] = [];
  let total = 0;
  for await (const chunk of req) {
    const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    total += buf.length;
    if (total > 64 * 1024) {
      throw new StoreError('PAYLOAD_TOO_LARGE', 'Request body exceeds 64 KB', 413);
    }
    chunks.push(buf);
  }
  const text = Buffer.concat(chunks).toString('utf8').trim();
  if (!text) return {};
  try {
    return JSON.parse(text);
  } catch {
    throw new StoreError('INVALID_JSON', 'Malformed JSON body', 400);
  }
}

export function createAppServer(config: ServerConfig): Server {
  const store = config.store ?? new QuizStore(config.botName ?? 'proverka18bot');
  const corsOrigin = config.corsOrigin ?? '*';

  return createServer(async (req, res) => {
    try {
      const method = req.method ?? 'GET';
      const url = new URL(req.url ?? '/', 'http://localhost');
      const path = url.pathname;

      if (method === 'OPTIONS') {
        res.writeHead(204, {
          'Access-Control-Allow-Origin': corsOrigin,
          'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
          'Access-Control-Allow-Headers': 'Content-Type, X-Max-Init-Data',
        });
        res.end();
        return;
      }

      if (method === 'GET' && path === '/health') {
        sendJson(res, 200, { ok: true }, corsOrigin);
        return;
      }

      if (method === 'GET' && path.startsWith('/api/challenge/')) {
        const code = decodeURIComponent(path.slice('/api/challenge/'.length));
        const info = store.getChallenge(code);
        sendJson(res, 200, info, corsOrigin);
        return;
      }

      const rawInitData =
        typeof req.headers['x-max-init-data'] === 'string'
          ? req.headers['x-max-init-data']
          : undefined;

      const auth = validateMaxInitData(rawInitData, {
        botToken: config.botToken,
        devBypassHmac: config.devBypassHmac,
        nodeEnv: config.nodeEnv,
      });

      if (method === 'POST' && path === '/api/quiz/submit') {
        const body = (await readJsonBody(req)) as {
          answers?: Array<{ questionId: number; value: string | string[] | number }>;
          durationMs?: number;
          challengeCode?: string;
        };
        const result = store.submitQuiz(auth.userId, {
          answers: body.answers ?? [],
          durationMs: body.durationMs ?? 0,
          challengeCode: body.challengeCode,
        });
        sendJson(res, 200, result, corsOrigin);
        return;
      }

      if (method === 'POST' && path === '/api/challenge/create') {
        const body = (await readJsonBody(req)) as { sessionId?: string };
        const result = store.createChallenge(auth.userId, {
          sessionId: body.sessionId ?? '',
        });
        sendJson(res, 200, result, corsOrigin);
        return;
      }

      if (method === 'GET' && path === '/api/stats') {
        const stats = store.getStats(auth.userId);
        sendJson(res, 200, stats, corsOrigin);
        return;
      }

      sendJson(res, 404, { error: 'NOT_FOUND' }, corsOrigin);
    } catch (err) {
      if (err instanceof InitDataAuthError) {
        sendJson(res, err.statusCode, { error: err.code, message: err.message }, corsOrigin);
        return;
      }
      if (err instanceof StoreError) {
        sendJson(res, err.statusCode, { error: err.code, message: err.message }, corsOrigin);
        return;
      }
      sendJson(res, 500, { error: 'INTERNAL_ERROR' }, corsOrigin);
    }
  });
}

const isEntrypoint =
  process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;

if (isEntrypoint) {
  const port = Number(process.env.PORT ?? 8787);
  const server = createAppServer({
    botToken: process.env.MAX_BOT_TOKEN ?? '',
    botName: process.env.MAX_BOT_NAME ?? 'proverka18bot',
    devBypassHmac: process.env.DEV_BYPASS_HMAC === '1',
    nodeEnv: process.env.NODE_ENV ?? 'development',
    corsOrigin: process.env.CORS_ORIGIN ?? '*',
  });

  server.listen(port, () => {
    console.log(`proverka18 Zero-PII backend listening on :${port}`);
  });
}
