interface OtlpAttribute {
  key: string;
  value: {
    stringValue?: string;
    intValue?: string | number;
    doubleValue?: number;
    boolValue?: boolean;
  };
}

interface OtlpLogRecord {
  timeUnixNano?: string;
  observedTimeUnixNano?: string;
  body?: { stringValue?: string };
  attributes?: OtlpAttribute[];
}

interface OtlpScopeLog {
  scope?: { name?: string };
  logRecords?: OtlpLogRecord[];
}

interface OtlpResourceLog {
  resource?: { attributes?: OtlpAttribute[] };
  scopeLogs?: OtlpScopeLog[];
}

export interface OtlpLogsPayload {
  resourceLogs?: OtlpResourceLog[];
}

export interface ParsedLogRecord {
  timestamp: number;
  name: string;
  attributes: Map<string, string | number | boolean>;
}

function attrValue(attr: OtlpAttribute): string | number | boolean {
  const v = attr.value;
  if (v.stringValue !== undefined) return v.stringValue;
  if (v.intValue !== undefined) return typeof v.intValue === 'string' ? parseInt(v.intValue, 10) : v.intValue;
  if (v.doubleValue !== undefined) return v.doubleValue;
  if (v.boolValue !== undefined) return v.boolValue;
  return '';
}

export function decodeJsonLogs(body: Buffer): ParsedLogRecord[] {
  const payload: OtlpLogsPayload = JSON.parse(body.toString('utf-8'));
  const records: ParsedLogRecord[] = [];

  for (const rl of payload.resourceLogs ?? []) {
    for (const sl of rl.scopeLogs ?? []) {
      for (const lr of sl.logRecords ?? []) {
        const timeNano = lr.timeUnixNano ?? lr.observedTimeUnixNano ?? '0';
        const timestamp = Math.floor(Number(BigInt(timeNano) / 1_000_000n));
        const name = lr.body?.stringValue ?? '';
        const attributes = new Map<string, string | number | boolean>();

        for (const attr of lr.attributes ?? []) {
          attributes.set(attr.key, attrValue(attr));
        }

        records.push({ timestamp, name, attributes });
      }
    }
  }

  return records;
}

interface OtlpNumberDataPoint {
  timeUnixNano?: string;
  asInt?: string | number;
  asDouble?: number;
  attributes?: OtlpAttribute[];
}

interface OtlpMetric {
  name?: string;
  sum?: { dataPoints?: OtlpNumberDataPoint[] };
  gauge?: { dataPoints?: OtlpNumberDataPoint[] };
}

interface OtlpScopeMetric {
  metrics?: OtlpMetric[];
}

interface OtlpResourceMetric {
  resource?: { attributes?: OtlpAttribute[] };
  scopeMetrics?: OtlpScopeMetric[];
}

interface OtlpMetricsPayload {
  resourceMetrics?: OtlpResourceMetric[];
}

export function decodeJsonMetrics(body: Buffer): void {
  // We don't process metrics — we rely on log events for token data.
  // This function exists to accept and discard metric payloads gracefully.
  const _payload: OtlpMetricsPayload = JSON.parse(body.toString('utf-8'));
}
