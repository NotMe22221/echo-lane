import { KEY_PREFIX, type KeyValueStore } from './scoreStore';

/**
 * Same-origin messaging between the game tab and the leaderboard tab.
 * BroadcastChannel carries live updates; the latest status is also written to
 * localStorage so a board opened later (or a browser without
 * BroadcastChannel) still sees it through the 'storage' event. No network.
 */
export type BoothStatus = 'attract' | 'practice' | 'playing' | 'results';

export type LiveMessage =
  | {
      type: 'status';
      status: BoothStatus;
      player: number | null;
      score: number;
      correct: number;
      attempts: number;
      remainingMs: number | null;
      at: number;
    }
  | { type: 'scores-updated'; day: string; at: number };

export const CHANNEL_NAME = 'echo-lane-booth';
export const LIVE_STATUS_KEY = `${KEY_PREFIX}:live-status`;

export interface MessagePort_ {
  postMessage(msg: unknown): void;
  close(): void;
  onmessage: ((ev: { data: unknown }) => void) | null;
}

export class LiveChannel {
  private readonly port: MessagePort_ | null;
  private readonly listeners = new Set<(m: LiveMessage) => void>();
  /** Messages posted by this instance (used by tests and the debug exercise). */
  posted = 0;

  constructor(
    private readonly kv: KeyValueStore | null,
    portFactory: (() => MessagePort_ | null) | null = defaultPort,
  ) {
    this.port = portFactory ? portFactory() : null;
    if (this.port) {
      this.port.onmessage = (ev) => {
        if (isLiveMessage(ev.data)) this.emit(ev.data);
      };
    }
  }

  post(msg: LiveMessage): void {
    this.posted += 1;
    this.port?.postMessage(msg);
    if (msg.type === 'status' && this.kv) {
      try {
        this.kv.setItem(LIVE_STATUS_KEY, JSON.stringify(msg));
      } catch {
        /* ignore */
      }
    }
  }

  subscribe(fn: (m: LiveMessage) => void): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  get listenerCount(): number {
    return this.listeners.size;
  }

  /** Feed a message that arrived another way (the 'storage' event). */
  emit(msg: LiveMessage): void {
    for (const fn of this.listeners) fn(msg);
  }

  close(): void {
    this.listeners.clear();
    this.port?.close();
  }
}

export function isLiveMessage(v: unknown): v is LiveMessage {
  if (!v || typeof v !== 'object') return false;
  const t = (v as { type?: unknown }).type;
  return t === 'status' || t === 'scores-updated';
}

function defaultPort(): MessagePort_ | null {
  if (typeof BroadcastChannel === 'undefined') return null;
  return new BroadcastChannel(CHANNEL_NAME) as unknown as MessagePort_;
}
