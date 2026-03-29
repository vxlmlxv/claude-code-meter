import * as protobuf from 'protobufjs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { existsSync } from 'node:fs';
import type { ParsedLogRecord } from './decode-json.js';

const __dirname = dirname(fileURLToPath(import.meta.url));

let logsType: protobuf.Type | null = null;
let metricsType: protobuf.Type | null = null;
let protoLoaded = false;

async function loadProto(): Promise<void> {
  if (protoLoaded) return;

  const descriptorPath = join(__dirname, '..', '..', 'proto', 'otlp.json');
  if (!existsSync(descriptorPath)) {
    protoLoaded = true;
    return;
  }

  try {
    const root = protobuf.Root.fromJSON(await import(descriptorPath, { with: { type: 'json' } }).then(m => m.default ?? m));
    logsType = root.lookupType('opentelemetry.proto.collector.logs.v1.ExportLogsServiceRequest');
    metricsType = root.lookupType('opentelemetry.proto.collector.metrics.v1.ExportMetricsServiceRequest');
  } catch {
    // Proto descriptor not available — protobuf support disabled
  }
  protoLoaded = true;
}

function extractAttrValue(value: Record<string, unknown>): string | number | boolean {
  if (value.stringValue !== undefined) return value.stringValue as string;
  if (value.intValue !== undefined) return Number(value.intValue);
  if (value.doubleValue !== undefined) return value.doubleValue as number;
  if (value.boolValue !== undefined) return value.boolValue as boolean;
  return '';
}

export async function decodeProtobufLogs(body: Buffer): Promise<ParsedLogRecord[]> {
  await loadProto();

  if (!logsType) {
    throw new Error('Protobuf descriptor not loaded — protobuf support unavailable');
  }

  const message = logsType.decode(body) as unknown as {
    resourceLogs?: Array<{
      scopeLogs?: Array<{
        logRecords?: Array<{
          timeUnixNano?: Long | string | number;
          observedTimeUnixNano?: Long | string | number;
          body?: { stringValue?: string };
          attributes?: Array<{ key: string; value: Record<string, unknown> }>;
        }>;
      }>;
    }>;
  };

  const records: ParsedLogRecord[] = [];

  for (const rl of message.resourceLogs ?? []) {
    for (const sl of rl.scopeLogs ?? []) {
      for (const lr of sl.logRecords ?? []) {
        const timeNano = lr.timeUnixNano ?? lr.observedTimeUnixNano ?? 0;
        const timestamp = Math.floor(Number(BigInt(String(timeNano))) / 1_000_000);
        const name = lr.body?.stringValue ?? '';
        const attributes = new Map<string, string | number | boolean>();

        for (const attr of lr.attributes ?? []) {
          attributes.set(attr.key, extractAttrValue(attr.value));
        }

        records.push({ timestamp, name, attributes });
      }
    }
  }

  return records;
}

export async function decodeProtobufMetrics(body: Buffer): Promise<void> {
  await loadProto();
  if (!metricsType) return;
  // Decode but discard — we only use log events
  metricsType.decode(body);
}

interface Long {
  low: number;
  high: number;
  unsigned: boolean;
}
