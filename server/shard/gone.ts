/**
 * A HOST THAT IS GONE WHILE ITS DIRECTORY LIVES (docs/ARCHITECTURE.md 15.4; request universe-directory-25, item 3):
 * THE TWO CALLS OF THE UNIVERSE'S RULE, BY THE NAMES THE RULE GIVES THEM, AS FAR AS THE SERVER CAN SAY THEM TODAY.
 *
 * THE RULE (decided by the lead on 2026-12-03, the universe's to build; docs/handoff/server-persistence.md has
 * it whole): the SERVER names the dead isolate's islands (`hostGone(islandIds)`: the directory keeps no record of
 * who holds what); the directory FENCES each (a new epoch: what the dead host still says is refused) and HOLDS
 * it (no plan steps it, no timer ends it, the seats stand: no socket was lost, no grace runs);
 * `restoreHost(options, stored, { islands })` restores ONLY the islands it is told, at their last durable batch,
 * and the directory FOLLOWS THE ISLAND BACK (the first report of the new epoch is taken although its tick is
 * earlier; a row born after the batch is removed as rolled back); then the island is released, behind its clock
 * by the outage.
 *
 * WHAT STANDS HERE UNTIL THE UNIVERSE'S COMMIT IS NAMED, AND WHAT IT IS NOT:
 *   `hostGone`      names the islands and changes nothing of the directory: NO FENCE (the isolate was ended by
 *                   its process and says nothing more: nothing of it can arrive), NO HOLD (with one worker
 *                   nothing steps and no timer runs between the end of one host and the start of the next: the
 *                   directory's thread makes no pass meanwhile).
 *   `restoreHost`   with `{ islands }` restores EVERY island the store holds, and refuses a store that holds one
 *                   that was not named: with ONE worker the dead isolate's islands are all of them. THE
 *                   DIRECTORY DOES NOT FOLLOW AN ISLAND BACK: where the dead host had reported a tick whose
 *                   journal it had not handed over, the directory's record of the island is ahead of what is
 *                   restored, and what the universe makes of that today is not a rule (the unit case
 *                   tests/unit/server/split.test.ts says what it does).
 * The server's side is written to the rule: when the universe has the two calls, these two functions are the
 * two lines that call them.
 */
import type { StoredUniverse } from '@/core/contracts/universe';
import { restoreHost as restoreWholeHost, type HostOptions, type UniverseHost } from '@/universe/host';
import type { Universe } from '@/universe/universe';

/** The islands of a host that is gone, named to the directory. Returns them (in order): what the host that takes them over is told. */
export function hostGone(u: Universe, islandIds: readonly string[]): string[] {
  return islandIds.filter((id) => u.islands.has(id)).sort();
}

/** A host with the islands named, and no other, restored from what the store holds. */
export async function restoreHost(options: HostOptions, stored: StoredUniverse, only: { islands: readonly string[] }): Promise<UniverseHost> {
  const named = new Set(only.islands);
  const others = [...stored.islands.keys()].filter((id) => !named.has(id)).sort();
  if (others.length > 0) throw new Error(`shard: a host was told to restore ${only.islands.length} island(s) and the store holds ${others.length} more that it was not told (${others.slice(0, 8).join(', ')}): restoring a named set is the universe's and is not built; one worker holds every island`);
  return restoreWholeHost(options, stored);
}
