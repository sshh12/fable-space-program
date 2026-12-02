/**
 * The storage contract held by the in-process store, in both of its ways: durable when it takes a batch, and
 * durable later (`lag`: what a database does). server-persistence runs the same suite on its store.
 */
import { MemoryStorage } from '@/universe/memory';
import { storageContract } from './storage-contract';

storageContract('MemoryStorage, durable at write', () => ({ storage: new MemoryStorage() }));

storageContract('MemoryStorage, durable later', () => {
  const storage = new MemoryStorage();
  storage.lag();
  return { storage, settle: () => storage.settle() };
});
