interface OtlpAttribute {
  key: string;
  value: {
    stringValue?: string;
    intValue?: string | number;
    doubleValue?: number;
    boolValue?: boolean;
  };
}

interface OtlpAnyValue {
  stringValue?: string;
  kvlistValue?: { values?: Array<{ key: string; value: OtlpAnyValue }> };
}

interface OtlpLogRecord {
  timeUnixNano?: string;
  observedTimeUnixNano?: string;
  body?: OtlpAnyValue;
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

function extractEventName(lr: OtlpLogRecord): string {
  // 1. body.stringValue (most common)
  if (lr.body?.stringValue) return lr.body.stringValue;

  // 2. body.kvlistValue with an "event.name" key
  if (lr.body?.kvlistValue?.values) {
    for (const kv of lr.body.kvlistValue.values) {
      if (kv.key === 'event.name' && kv.value?.stringValue) {
        return kv.value.stringValue;
      }
    }
  }

  // 3. "event.name" attribute (some SDK versions)
  for (const attr of lr.attributes ?? []) {
    if (attr.key === 'event.name') {
      const v = attrValue(attr);
      if (typeof v === 'string') return v;
    }
  }

  return '';
}

export function decodeJsonLogs(body: Buffer): ParsedLogRecord[] {
  const payload: OtlpLogsPayload = JSON.parse(body.toString('utf-8'));
  const records: ParsedLogRecord[] = [];

  for (const rl of payload.resourceLogs ?? []) {
    for (const sl of rl.scopeLogs ?? []) {
      for (const lr of sl.logRecords ?? []) {
        const timeNano = lr.timeUnixNano ?? lr.observedTimeUnixNano ?? '0';
        let timestamp: number;
        try {
          timestamp = Math.floor(Number(BigInt(timeNano) / 1_000_000n));
        } catch {
          timestamp = Math.floor(Number(timeNano) / 1_000_000);
        }
        const name = extractEventName(lr);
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
