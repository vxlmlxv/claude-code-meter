import { EventEmitter } from 'node:events';
export class Aggregator extends EventEmitter {
    store;
    currentSessionId = null;
    currentPromptId = null;
    recentRequests = [];
    maxRecent = 20;
    constructor(store) {
        super();
        this.store = store;
    }
    handleEvents(events) {
        for (const prompt of events.userPrompts) {
            this.handleUserPrompt(prompt);
        }
        for (const req of events.apiRequests) {
            this.handleApiRequest(req);
        }
    }
    handleUserPrompt(event) {
        this.store.addUserPrompt(event);
        this.currentSessionId = event.sessionId;
        this.currentPromptId = event.promptId;
        this.emit('update', this.getLiveState());
    }
    handleApiRequest(event) {
        this.store.addApiRequest(event);
        this.currentSessionId = event.sessionId;
        this.currentPromptId = event.promptId;
        this.recentRequests.unshift(event);
        if (this.recentRequests.length > this.maxRecent) {
            this.recentRequests.pop();
        }
        this.emit('update', this.getLiveState());
    }
    getLiveState() {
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
//# sourceMappingURL=aggregator.js.map