import { EventEmitter } from 'node:events';
import type { Store } from '../db/store.js';
import type { ApiRequestEvent, UserPromptEvent, LiveState } from '../types.js';
import type { NormalizedEvents } from '../server/normalize.js';

export class Aggregator extends EventEmitter {
  private currentSessionId: string | null = null;
  private currentPromptId: string | null = null;
  private recentRequests: ApiRequestEvent[] = [];
  private maxRecent = 20;

  constructor(private store: Store) {
    super();
  }

  handleEvents(events: NormalizedEvents): void {
    for (const prompt of events.userPrompts) {
      this.handleUserPrompt(prompt);
    }
    for (const req of events.apiRequests) {
      this.handleApiRequest(req);
    }
  }

  private handleUserPrompt(event: UserPromptEvent): void {
    this.store.addUserPrompt(event);
    this.currentSessionId = event.sessionId;
    this.currentPromptId = event.promptId;
    this.emit('update', this.getLiveState());
  }

  private handleApiRequest(event: ApiRequestEvent): void {
    this.store.addApiRequest(event);
    this.currentSessionId = event.sessionId;
    this.currentPromptId = event.promptId;

    this.recentRequests.unshift(event);
    if (this.recentRequests.length > this.maxRecent) {
      this.recentRequests.pop();
    }

    this.emit('update', this.getLiveState());
  }

  getLiveState(): LiveState {
    const sessionId = this.currentSessionId;
    const promptId = this.currentPromptId;

    return {
      currentSessionId: sessionId,
      currentPromptId: promptId,
      promptTotals: promptId ? this.store.getPromptSummary(promptId) : null,
      sessionTotals: sessionId ? this.store.getSessionTotals(sessionId) : null,
      modelBreakdown: sessionId ? this.store.getModelBreakdown(sessionId) : [],
      recentRequests: this.recentRequests,
    };
  }
}
