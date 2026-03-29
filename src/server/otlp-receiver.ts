import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { gunzipSync } from 'node:zlib';
import { decodeJsonLogs, decodeJsonMetrics } from './decode-json.js';
import { decodeProtobufLogs, decodeProtobufMetrics } from './decode-protobuf.js';
import { normalizeLogRecords, type NormalizedEvents } from './normalize.js';

export type EventHandler = (events: NormalizedEvents) => void;
export type LogFn = (msg: string) => void;

function readBody(req: IncomingMessage): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    req.on('data', (chunk: Buffer) => chunks.push(chunk));
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}

function decompress(body: Buffer, encoding: string | undefined): Buffer {
  if (encoding === 'gzip') {
    return gunzipSync(body);
  }
  return body;
}

function respond(res: ServerResponse, status: number, body = '{}'): void {
  res.writeHead(status, { 'Content-Type': 'application/json' });
  res.end(body);
}

export function createOtlpReceiver(port: number, onEvents: EventHandler, log?: LogFn) {
  const emit = log ?? (() => {});

  const server = createServer(async (req, res) => {
    // CORS preflight
    if (req.method === 'OPTIONS') {
      res.writeHead(204, {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'POST, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type, Content-Encoding',
      });
      res.end();
      return;
    }

    if (req.method !== 'POST') {
      respond(res, 405, '{"error":"Method not allowed"}');
      return;
    }

    const url = req.url ?? '';
    const contentType = req.headers['content-type'] ?? '';
    const contentEncoding = req.headers['content-encoding'] as string | undefined;
    const isProtobuf = contentType.includes('protobuf');

    try {
      const rawBody = await readBody(req);
      const body = decompress(rawBody, contentEncoding);

      if (url === '/v1/logs') {
        const records = isProtobuf
          ? await decodeProtobufLogs(body)
          : decodeJsonLogs(body);
        const events = normalizeLogRecords(records);
        const total = events.apiRequests.length + events.userPrompts.length;
        if (total > 0) {
          emit(`Received ${events.apiRequests.length} api_request(s), ${events.userPrompts.length} user_prompt(s)`);
        }
        onEvents(events);
        respond(res, 200, '{"partialSuccess":{}}');
      } else if (url === '/v1/metrics') {
        if (isProtobuf) {
          await decodeProtobufMetrics(body);
        } else {
          decodeJsonMetrics(body);
        }
        respond(res, 200, '{"partialSuccess":{}}');
      } else {
        emit(`Unknown path: ${url}`);
        respond(res, 404, '{"error":"Not found"}');
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unknown error';
      emit(`Error processing ${url}: ${message}`);
      respond(res, 400, JSON.stringify({ error: message }));
    }
  });

  return {
    start(): Promise<void> {
      return new Promise((resolve) => {
        server.listen(port, () => resolve());
      });
    },
    stop(): Promise<void> {
      return new Promise((resolve, reject) => {
        server.close((err) => (err ? reject(err) : resolve()));
      });
    },
  };
}
