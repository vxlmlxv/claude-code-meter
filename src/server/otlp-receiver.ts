import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { decodeJsonLogs, decodeJsonMetrics } from './decode-json.js';
import { decodeProtobufLogs, decodeProtobufMetrics } from './decode-protobuf.js';
import { normalizeLogRecords, type NormalizedEvents } from './normalize.js';

export type EventHandler = (events: NormalizedEvents) => void;

function readBody(req: IncomingMessage): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    req.on('data', (chunk: Buffer) => chunks.push(chunk));
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}

function respond(res: ServerResponse, status: number, body = '{}'): void {
  res.writeHead(status, { 'Content-Type': 'application/json' });
  res.end(body);
}

export function createOtlpReceiver(port: number, onEvents: EventHandler) {
  const server = createServer(async (req, res) => {
    // CORS preflight
    if (req.method === 'OPTIONS') {
      res.writeHead(204, {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'POST, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type',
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
    const isProtobuf = contentType.includes('protobuf');

    try {
      const body = await readBody(req);

      if (url === '/v1/logs') {
        const records = isProtobuf
          ? await decodeProtobufLogs(body)
          : decodeJsonLogs(body);
        const events = normalizeLogRecords(records);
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
        respond(res, 404, '{"error":"Not found"}');
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unknown error';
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
