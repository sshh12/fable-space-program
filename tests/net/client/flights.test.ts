/**
 * THE SOLO FLIGHTS, WHOLE, AT EVERY LATENCY PROFILE (brief `netcode-client`, the first acceptance row): the
 * scripted mission pilot over the wire flies the ascent to orbit, the entry to the water and the powered descent
 * to the lunar ground. What a flight is and what is recorded of it: ./harness/flights.ts.
 *
 * RESUMABLE BY FLIGHT AND PROFILE. In process (no stack):
 *
 *   NET=1 FLIGHTS=ascent,entry,touchdown FLIGHT_PROFILES=rtt0,rtt50,rtt150,rtt300,rtt150-stalls,rtt300-stalls \
 *     FLIGHT_REPORT=out/scratch/netcode-client/flights.jsonl \
 *     node tools/dev/heavy.mjs --class=cpu -- npx vitest run tests/net/client/flights.test.ts
 *
 * Every finished flight is appended to `FLIGHT_REPORT` as one JSON line; a flight already in that file is not
 * flown again. The test prints every line and holds the row: every flight completes; without stalls no
 * correction beyond tolerance at all; with stalls none more than a second after a stall; no reversal, no piece
 * that rejoined, no resync asked; and (builder 8) NO SETTLED CONTROL TICK WHOSE HASH IS NOT THE SERVER'S but those
 * that differ by rule, which are counted apart (`faultsOfFlight`).
 */
import { appendFileSync, existsSync, mkdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { FLIGHTS, fly, lineOf, type FlightKind, type FlightResult } from './harness/flights';
import { library, PROFILE_NAMES, type ProfileName } from './harness/world';

const WANTED = (process.env['FLIGHTS'] ?? FLIGHTS.join(',')).split(',').filter((x): x is FlightKind => (FLIGHTS as readonly string[]).includes(x));
const PROFILES = (process.env['FLIGHT_PROFILES'] ?? PROFILE_NAMES.join(',')).split(',').filter((x): x is ProfileName => (PROFILE_NAMES as readonly string[]).includes(x));
const REPORT = process.env['FLIGHT_REPORT'] ?? 'out/scratch/netcode-client/flights.jsonl';

function done(): Map<string, FlightResult> {
  const out = new Map<string, FlightResult>();
  if (!existsSync(REPORT)) return out;
  for (const line of readFileSync(REPORT, 'utf8').split('\n')) {
    if (!line.trim()) continue;
    const r = JSON.parse(line) as FlightResult;
    out.set(`${r.flight}/${r.profile}`, r);
  }
  return out;
}

/** What the row asks of a flight; empty = it holds. */
export function faultsOfFlight(r: FlightResult): string[] {
  const out: string[] = [];
  if (!r.completed) out.push(`not completed: ${r.failure}`);
  if (r.outsideStalls > 0) out.push(`${r.outsideStalls} correction(s) beyond tolerance outside the first second after a stall (largest ${(r.largestOutsideStalls * 1000).toFixed(2)} mm)`);
  if (r.reversals > 0) out.push(`${r.reversals} reversal(s): ${r.reversalKeys.join('; ')}`);
  if (r.rejoined > 0 || r.reappeared > 0) out.push(`pieces rejoined in ${r.rejoined} frame(s), ${r.reappeared} vessel(s) drawn again`);
  if (r.resyncsAsked > 0) out.push(`${r.resyncsAsked} resync(s): ${r.resyncReasons.join('; ')}`);
  // THE REPLICA IS THE SERVER'S ISLAND BIT FOR BIT at every settled control tick (review 1, finding 11: the count was
  // recorded and held by nothing). Two kinds of tick differ by rule and are counted apart, not held (./harness/world.ts,
  // `Bot.hashes`): an operation of the server stamped with the tick itself, and the server's rest count of a craft
  // standing on the ground. A solo flight is contact-free: every other difference is a fault, AND SO IS A TICK AT WHICH
  // THE SERVER'S ISLAND FOLLOWED A MEMBER THROUGH A CONTACT (the third kind, builder 9: no member of a solo flight has
  // another to touch, and the kind must hide nothing here).
  if (r.hashesDifferent > 0) out.push(`${r.hashesDifferent} of ${r.hashesCompared} settled control ticks whose hash is not the server's, unexplained`);
  if ((r.hashesInContact ?? 0) > 0) out.push(`${r.hashesInContact} settled control tick(s) at which the server followed a member through a contact, in a flight with nothing to touch`);
  if (r.hashesCompared < 1000) out.push(`only ${r.hashesCompared} settled control ticks were compared`);
  return out;
}

describe(`the solo flights over the wire: ${WANTED.join(', ')} at ${PROFILES.join(', ')}`, () => {
  it('every flight completes with the scripted pilot at the levers; no correction beyond tolerance outside the first second after a stall; nothing reversed', async () => {
    mkdirSync(path.dirname(REPORT), { recursive: true });
    const defs = await library();
    const have = done();
    for (const flight of WANTED) {
      for (const profile of PROFILES) {
        const key = `${flight}/${profile}`;
        if (have.has(key)) continue;
        const r = await fly(defs, flight, profile);
        have.set(key, r);
        appendFileSync(REPORT, `${JSON.stringify(r)}\n`);
        console.log(lineOf(r));
      }
    }
    const results = WANTED.flatMap((flight) => PROFILES.map((profile) => have.get(`${flight}/${profile}`)!));
    console.log(results.map(lineOf).join('\n'));
    const faulty = results.filter((r) => faultsOfFlight(r).length > 0);
    for (const r of faulty) console.log(`${r.flight} at ${r.profile}: ${faultsOfFlight(r).join(' | ')}`);
    expect(faulty.map((r) => `${r.flight}/${r.profile}`)).toEqual([]);
  }, 6 * 3600_000);
});
