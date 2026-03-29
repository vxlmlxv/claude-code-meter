import type { ParsedLogRecord } from './decode-json.js';
export declare function decodeProtobufLogs(body: Buffer): Promise<ParsedLogRecord[]>;
export declare function decodeProtobufMetrics(body: Buffer): Promise<void>;
