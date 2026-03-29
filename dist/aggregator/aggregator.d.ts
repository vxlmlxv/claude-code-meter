import { EventEmitter } from 'node:events';
import type { Store } from '../db/store.js';
import type { LiveState } from '../types.js';
import type { NormalizedEvents } from '../server/normalize.js';
export declare class Aggregator extends EventEmitter {
    private store;
    private currentSessionId;
    private currentPromptId;
    private recentRequests;
    private maxRecent;
    constructor(store: Store);
    handleEvents(events: NormalizedEvents): void;
    private handleUserPrompt;
    private handleApiRequest;
    getLiveState(): LiveState;
}
