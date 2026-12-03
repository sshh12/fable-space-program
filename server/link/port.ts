/**
 * What carries the batches of the role schema (`./messages.ts`) inside one process: a `MessagePort` between
 * the main thread and a shard's isolate. A batch is ONE container (`../pack.ts`), handed over by transfer; the
 * stream between services (stage 2) carries the same bytes behind a length prefix.
 */
import type { MessagePort, Worker } from 'node:worker_threads';
import { pack, unpack } from '../pack';

export interface LinkEnd<In, Out> {
  /** One batch. Nothing is sent for an empty one. */
  send(messages: readonly Out[]): void;
  onBatch(handler: (messages: In[]) => void): void;
  /** Batches and bytes sent and received (the per-tick batching is a metric). */
  readonly stats: { sent: number; sentBytes: number; received: number; receivedBytes: number };
}

export function portLink<In, Out>(port: MessagePort | Worker): LinkEnd<In, Out> {
  const stats = { sent: 0, sentBytes: 0, received: 0, receivedBytes: 0 };
  let handler: ((messages: In[]) => void) | null = null;
  port.on('message', (bytes: Uint8Array) => {
    stats.received++;
    stats.receivedBytes += bytes.byteLength;
    handler?.(unpack(bytes) as In[]);
  });
  return {
    stats,
    send(messages) {
      if (messages.length === 0) return;
      const bytes = pack(messages, 'a link batch');
      stats.sent++;
      stats.sentBytes += bytes.byteLength;
      port.postMessage(bytes, [bytes.buffer as ArrayBuffer]);
    },
    onBatch(fn) {
      handler = fn;
    },
  };
}
