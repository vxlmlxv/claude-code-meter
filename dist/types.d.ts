export interface ApiRequestEvent {
    timestamp: number;
    sessionId: string;
    promptId: string;
    model: string;
    inputTokens: number;
    outputTokens: number;
    cacheReadTokens: number;
    cacheCreationTokens: number;
    costUsd: number;
    durationMs: number;
}
export interface UserPromptEvent {
    timestamp: number;
    sessionId: string;
    promptId: string;
}
export interface SessionSummary {
    sessionId: string;
    firstSeen: number;
    lastSeen: number;
    totalInputTokens: number;
    totalOutputTokens: number;
    totalCacheReadTokens: number;
    totalCacheCreationTokens: number;
    totalCostUsd: number;
    requestCount: number;
}
export interface PromptSummary {
    promptId: string;
    totalInputTokens: number;
    totalOutputTokens: number;
    totalCacheReadTokens: number;
    totalCacheCreationTokens: number;
    totalCostUsd: number;
    requestCount: number;
}
export interface ModelBreakdown {
    model: string;
    requestCount: number;
    totalInputTokens: number;
    totalOutputTokens: number;
    totalCostUsd: number;
}
export interface LiveState {
    currentSessionId: string | null;
    currentPromptId: string | null;
    promptTotals: PromptSummary | null;
    sessionTotals: SessionSummary | null;
    modelBreakdown: ModelBreakdown[];
    recentRequests: ApiRequestEvent[];
}
