import type { Aggregator } from '../aggregator/aggregator.js';
export declare class LiveDashboard {
    private aggregator;
    private state;
    constructor(aggregator: Aggregator);
    render(): void;
    showWaiting(port: number): void;
}
