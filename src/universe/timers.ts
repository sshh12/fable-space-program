/**
 * THE TIMERS OF THE DIRECTORY ARE DATA (review 1, finding 3): an armed timer is its key, its up-time, its
 * place among timers of the same up-time, the KIND of what is done when it is due and the arguments of that
 * (ids and numbers, never an object of the directory). That is what a store keeps (`timer/<key>`) and what a
 * restart arms again, to the same up-time and the same order.
 *
 * A kind is named once, by the module whose rule it is, when that module is loaded (`timerKind`); `Universe`
 * imports every rule module, so every kind a stored timer can have is known before a restore reads one.
 */
import type { UniverseCore } from './core';

export type TimerArg = string | number | null;

type Handler = (u: UniverseCore, ...args: never[]) => void;

const kinds = new Map<string, Handler>();

/** Name what a timer of `kind` does when it is due. Returns the kind (the argument of `UniverseCore.arm`). */
export function timerKind<A extends TimerArg[]>(kind: string, due: (u: UniverseCore, ...args: A) => void): string {
  kinds.set(kind, due as unknown as Handler);
  return kind;
}

/** Do what a timer of `kind` does. Throws for a kind no loaded module named (a store written by another build). */
export function timerDue(u: UniverseCore, kind: string, args: readonly TimerArg[]): void {
  const due = kinds.get(kind);
  if (!due) throw new Error(`universe: a timer of the unknown kind "${kind}"`);
  (due as unknown as (u: UniverseCore, ...args: readonly TimerArg[]) => void)(u, ...args);
}
