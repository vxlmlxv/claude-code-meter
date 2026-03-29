import type Database from 'better-sqlite3';
import type { ApiRequestEvent, UserPromptEvent, SessionSummary, PromptSummary, ModelBreakdown } from '../types.js';
export declare class Store {
    private db;
    private insertApiRequest;
    private insertUserPrompt;
    private upsertSession;
    constructor(db: Database.Database);
    addApiRequest(event: ApiRequestEvent): void;
    addUserPrompt(event: UserPromptEvent): void;
    getSessionSummaries(limit?: number): SessionSummary[];
    getSessionDetail(sessionId: string): PromptSummary[];
    getPromptSummary(promptId: string): PromptSummary | null;
    getSessionTotals(sessionId: string): SessionSummary | null;
    getModelBreakdown(sessionId: string): ModelBreakdown[];
    getRecentRequests(sessionId: string, limit?: number): ApiRequestEvent[];
    exportData(options: {
        since?: number;
        format: 'json' | 'csv';
    }): string;
}
