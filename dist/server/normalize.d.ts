import type { ApiRequestEvent, UserPromptEvent } from '../types.js';
import type { ParsedLogRecord } from './decode-json.js';
export interface NormalizedEvents {
    apiRequests: ApiRequestEvent[];
    userPrompts: UserPromptEvent[];
}
export declare function normalizeLogRecords(records: ParsedLogRecord[]): NormalizedEvents;
