import type Database from 'better-sqlite3';
import type { ApiRequestEvent, UserPromptEvent, SessionSummary, PromptSummary, ModelBreakdown } from '../types.js';

export class Store {
  private insertApiRequest: Database.Statement;
  private insertUserPrompt: Database.Statement;
  private upsertSession: Database.Statement;

  constructor(private db: Database.Database) {
    this.insertApiRequest = db.prepare(`
      INSERT INTO api_requests (timestamp, session_id, prompt_id, model, input_tokens, output_tokens, cache_read_tokens, cache_creation_tokens, cost_usd, duration_ms)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    this.insertUserPrompt = db.prepare(`
      INSERT INTO user_prompts (timestamp, session_id, prompt_id)
      VALUES (?, ?, ?)
    `);

    this.upsertSession = db.prepare(`
      INSERT INTO sessions (session_id, first_seen, last_seen)
      VALUES (?, ?, ?)
      ON CONFLICT(session_id) DO UPDATE SET
        last_seen = MAX(sessions.last_seen, excluded.last_seen)
    `);
  }

  addApiRequest(event: ApiRequestEvent): void {
    this.insertApiRequest.run(
      event.timestamp, event.sessionId, event.promptId, event.model,
      event.inputTokens, event.outputTokens, event.cacheReadTokens,
      event.cacheCreationTokens, event.costUsd, event.durationMs
    );
    this.upsertSession.run(event.sessionId, event.timestamp, event.timestamp);
  }

  addUserPrompt(event: UserPromptEvent): void {
    this.insertUserPrompt.run(event.timestamp, event.sessionId, event.promptId);
    this.upsertSession.run(event.sessionId, event.timestamp, event.timestamp);
  }

  getSessionSummaries(limit = 20): SessionSummary[] {
    return this.db.prepare(`
      SELECT
        s.session_id as sessionId,
        s.first_seen as firstSeen,
        s.last_seen as lastSeen,
        COALESCE(SUM(a.input_tokens), 0) as totalInputTokens,
        COALESCE(SUM(a.output_tokens), 0) as totalOutputTokens,
        COALESCE(SUM(a.cache_read_tokens), 0) as totalCacheReadTokens,
        COALESCE(SUM(a.cache_creation_tokens), 0) as totalCacheCreationTokens,
        COALESCE(SUM(a.cost_usd), 0) as totalCostUsd,
        COUNT(a.id) as requestCount,
        COUNT(DISTINCT a.prompt_id) as promptCount
      FROM sessions s
      LEFT JOIN api_requests a ON s.session_id = a.session_id
      GROUP BY s.session_id
      ORDER BY s.last_seen DESC
      LIMIT ?
    `).all(limit) as SessionSummary[];
  }

  findSession(query: string): SessionSummary | null {
    const sessions = this.getSessionSummaries(200);

    // 1. Exact match
    const exact = sessions.find(s => s.sessionId === query);
    if (exact) return exact;

    // 2. Prefix match
    const prefix = sessions.find(s => s.sessionId.startsWith(query));
    if (prefix) return prefix;

    // 3. Substring match (handles renamed sessions like "sdk-telemetry-dashboard-integration")
    const lower = query.toLowerCase();
    const substring = sessions.find(s => s.sessionId.toLowerCase().includes(lower));
    if (substring) return substring;

    return null;
  }

  getSessionDetail(sessionId: string): PromptSummary[] {
    return this.db.prepare(`
      SELECT
        prompt_id as promptId,
        SUM(input_tokens) as totalInputTokens,
        SUM(output_tokens) as totalOutputTokens,
        SUM(cache_read_tokens) as totalCacheReadTokens,
        SUM(cache_creation_tokens) as totalCacheCreationTokens,
        SUM(cost_usd) as totalCostUsd,
        COUNT(*) as requestCount
      FROM api_requests
      WHERE session_id = ?
      GROUP BY prompt_id
      ORDER BY MIN(timestamp) ASC
    `).all(sessionId) as PromptSummary[];
  }

  getPromptSummary(promptId: string): PromptSummary | null {
    return this.db.prepare(`
      SELECT
        prompt_id as promptId,
        SUM(input_tokens) as totalInputTokens,
        SUM(output_tokens) as totalOutputTokens,
        SUM(cache_read_tokens) as totalCacheReadTokens,
        SUM(cache_creation_tokens) as totalCacheCreationTokens,
        SUM(cost_usd) as totalCostUsd,
        COUNT(*) as requestCount
      FROM api_requests
      WHERE prompt_id = ?
      GROUP BY prompt_id
    `).get(promptId) as PromptSummary | null;
  }

  getSessionTotals(sessionId: string): SessionSummary | null {
    return this.db.prepare(`
      SELECT
        s.session_id as sessionId,
        s.first_seen as firstSeen,
        s.last_seen as lastSeen,
        COALESCE(SUM(a.input_tokens), 0) as totalInputTokens,
        COALESCE(SUM(a.output_tokens), 0) as totalOutputTokens,
        COALESCE(SUM(a.cache_read_tokens), 0) as totalCacheReadTokens,
        COALESCE(SUM(a.cache_creation_tokens), 0) as totalCacheCreationTokens,
        COALESCE(SUM(a.cost_usd), 0) as totalCostUsd,
        COUNT(a.id) as requestCount,
        COUNT(DISTINCT a.prompt_id) as promptCount
      FROM sessions s
      LEFT JOIN api_requests a ON s.session_id = a.session_id
      WHERE s.session_id = ?
      GROUP BY s.session_id
    `).get(sessionId) as SessionSummary | null;
  }

  getModelBreakdown(sessionId: string): ModelBreakdown[] {
    return this.db.prepare(`
      SELECT
        model,
        COUNT(*) as requestCount,
        SUM(input_tokens) as totalInputTokens,
        SUM(output_tokens) as totalOutputTokens,
        SUM(cost_usd) as totalCostUsd
      FROM api_requests
      WHERE session_id = ?
      GROUP BY model
      ORDER BY SUM(cost_usd) DESC
    `).all(sessionId) as ModelBreakdown[];
  }

  getRecentRequests(sessionId: string, limit = 10): ApiRequestEvent[] {
    return this.db.prepare(`
      SELECT
        timestamp, session_id as sessionId, prompt_id as promptId, model,
        input_tokens as inputTokens, output_tokens as outputTokens,
        cache_read_tokens as cacheReadTokens, cache_creation_tokens as cacheCreationTokens,
        cost_usd as costUsd, duration_ms as durationMs
      FROM api_requests
      WHERE session_id = ?
      ORDER BY timestamp DESC
      LIMIT ?
    `).all(sessionId, limit) as ApiRequestEvent[];
  }

  exportData(options: { since?: number; format: 'json' | 'csv' }): string {
    const rows = this.db.prepare(`
      SELECT
        timestamp, session_id, prompt_id, model,
        input_tokens, output_tokens, cache_read_tokens, cache_creation_tokens,
        cost_usd, duration_ms
      FROM api_requests
      ${options.since ? 'WHERE timestamp >= ?' : ''}
      ORDER BY timestamp ASC
    `).all(...(options.since ? [options.since] : [])) as Record<string, unknown>[];

    if (options.format === 'json') {
      return JSON.stringify(rows, null, 2);
    }

    if (rows.length === 0) return '';
    const headers = Object.keys(rows[0]);
    const lines = [headers.join(',')];
    for (const row of rows) {
      lines.push(headers.map(h => String(row[h])).join(','));
    }
    return lines.join('\n');
  }
}
