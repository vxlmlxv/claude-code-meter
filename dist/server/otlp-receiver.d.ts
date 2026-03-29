import { type NormalizedEvents } from './normalize.js';
export type EventHandler = (events: NormalizedEvents) => void;
export declare function createOtlpReceiver(port: number, onEvents: EventHandler): {
    start(): Promise<void>;
    stop(): Promise<void>;
};
