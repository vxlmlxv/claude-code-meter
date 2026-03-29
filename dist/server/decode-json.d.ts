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
    body?: {
        stringValue?: string;
    };
    attributes?: OtlpAttribute[];
}
interface OtlpScopeLog {
    scope?: {
        name?: string;
    };
    logRecords?: OtlpLogRecord[];
}
interface OtlpResourceLog {
    resource?: {
        attributes?: OtlpAttribute[];
    };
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
export declare function decodeJsonLogs(body: Buffer): ParsedLogRecord[];
export declare function decodeJsonMetrics(body: Buffer): void;
export {};
