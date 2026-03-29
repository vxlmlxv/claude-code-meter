import type { ApiRequestEvent, UserPromptEvent } from '../types.js';
import type { ParsedLogRecord } from './decode-json.js';

function getNum(attrs: Map<string, string | number | boolean>, key: string): number {
  const v = attrs.get(key);
  if (v === undefined) return 0;
  return typeof v === 'number' ? v : Number(v) || 0;
}

function getStr(attrs: Map<string, string | number | boolean>, key: string): string {
  const v = attrs.get(key);
  if (v === undefined) return '';
  return String(v);
}

export interface NormalizedEvents {
  apiRequests: ApiRequestEvent[];
  userPrompts: UserPromptEvent[];
}

export function normalizeLogRecords(records: ParsedLogRecord[]): NormalizedEvents {
  const apiRequests: ApiRequestEvent[] = [];
  const userPrompts: UserPromptEvent[] = [];

  for (const record of records) {
    if (record.name === 'claude_code.api_request') {
      apiRequests.push({
        timestamp: record.timestamp,
        sessionId: getStr(record.attributes, 'session.id'),
        promptId: getStr(record.attributes, 'prompt.id'),
        model: getStr(record.attributes, 'model'),
        inputTokens: getNum(record.attributes, 'input_tokens'),
        outputTokens: getNum(record.attributes, 'output_tokens'),
        cacheReadTokens: getNum(record.attributes, 'cache_read_tokens'),
        cacheCreationTokens: getNum(record.attributes, 'cache_creation_tokens'),
        costUsd: getNum(record.attributes, 'cost_usd'),
        durationMs: getNum(record.attributes, 'duration_ms'),
      });
    } else if (record.name === 'claude_code.user_prompt') {
      userPrompts.push({
        timestamp: record.timestamp,
        sessionId: getStr(record.attributes, 'session.id'),
        promptId: getStr(record.attributes, 'prompt.id'),
      });
    }
  }

  return { apiRequests, userPrompts };
}
