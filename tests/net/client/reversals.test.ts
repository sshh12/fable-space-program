/**
 * THE ZERO-REVERSAL LINE (brief `netcode-client`, acceptance): 1,000 seeded runs of staging, overheating at the
 * limit and a hard landing at crash tolerance, every kind at every latency profile (a seed's kind is
 * `seed mod 3`, its profile `floor(seed / 3) mod 6`: 55 or 56 runs of each of the 18 combinations). What a
 * seed flies and what is asserted: ./harness/reversalRuns.ts.
 *
 * RESUMABLE BY SEED RANGE. It runs in process (no stack):
 *
 *   NET=1 REVERSAL_FROM=0 REVERSAL_COUNT=1000 REVERSAL_REPORT=out/scratch/netcode-client/reversals.jsonl \
 *     node tools/dev/heavy.mjs --class=cpu -- npx vitest run tests/net/client/reversals.test.ts
 *
 * Every finished run is appended to `REVERSAL_REPORT` as one JSON line; seeds already in that file are not
 * flown again, so a run that was cut off goes on where it stopped. The test fails on any run with a fault and
 * prints the table of the whole report (runs, faults, corrections and their sizes per kind and profile).
 */
import { appendFileSync, existsSync, mkdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { crashTableOf, faultsOf, reversalRun, type RunResult } from './harness/reversalRuns';
import { library, PROFILE_NAMES } from './harness/world';

const FROM = Number(process.env['REVERSAL_FROM'] ?? 0);
const COUNT = Number(process.env['REVERSAL_COUNT'] ?? 1000);
const REPORT = process.env['REVERSAL_REPORT'] ?? 'out/scratch/netcode-client/reversals.jsonl';

function done(): Map<number, RunResult> {
  const out = new Map<number, RunResult>();
  if (!existsSync(REPORT)) return out;
  for (const line of readFileSync(REPORT, 'utf8').split('\n')) {
    if (!line.trim()) continue;
    const r = JSON.parse(line) as RunResult;
    out.set(r.seed, r);
  }
  return out;
}

export function tableOf(results: readonly RunResult[]): string {
  const rows: string[] = ['kind      profile         runs  faults  reversals  commands  re-timed  corrections  largest m  median mm  RESYNCED  resyncs  server outcomes'];
  for (const kind of ['staging', 'overheat', 'landing'] as const) {
    for (const profile of PROFILE_NAMES) {
      const rs = results.filter((r) => r.kind === kind && r.profile === profile);
      if (rs.length === 0) continue;
      const sum = (f: (r: RunResult) => number): number => rs.reduce((a, r) => a + f(r), 0);
      const sizes = rs.map((r) => r.maxCorrection).sort((a, b) => a - b);
      const outcomes = sum((r) => Object.values(r.serverOutcomes).reduce((a, n) => a + n, 0));
      rows.push(
        `${kind.padEnd(9)} ${profile.padEnd(14)} ${String(rs.length).padStart(5)} ${String(rs.filter((r) => faultsOf(r).length > 0).length).padStart(7)} ${String(sum((r) => r.reversals)).padStart(10)} ${String(sum((r) => r.commands)).padStart(9)} ${String(sum((r) => r.retimed)).padStart(9)} ${String(sum((r) => r.corrections)).padStart(12)} ${sizes[sizes.length - 1]!.toFixed(3).padStart(10)} ${(sizes[Math.floor(sizes.length / 2)]! * 1000).toFixed(2).padStart(10)} ${String(sum((r) => r.resynced)).padStart(9)} ${String(sum((r) => r.resyncsAsked)).padStart(8)}  ${outcomes}`,
      );
    }
  }
  return rows.join('\n');
}

describe(`the zero-reversal line: seeds ${FROM} to ${FROM + COUNT - 1}`, () => {
  it('every seeded run is free of reversals, of rejoined pieces, of a staging event shown twice and of a threshold outcome shown before the server made it', async () => {
    mkdirSync(path.dirname(REPORT), { recursive: true });
    const defs = await library();
    const have = done();
    for (let seed = FROM; seed < FROM + COUNT; seed++) {
      if (have.has(seed)) continue;
      const r = await reversalRun(defs, seed);
      have.set(seed, r);
      appendFileSync(REPORT, `${JSON.stringify(r)}\n`);
    }
    const results = [...have.values()].filter((r) => r.seed >= FROM && r.seed < FROM + COUNT).sort((a, b) => a.seed - b.seed);
    const faulty = results.filter((r) => faultsOf(r).length > 0);
    console.log(`${results.length} runs (seeds ${FROM} to ${FROM + COUNT - 1}), ${faulty.length} with a fault\n${tableOf(results)}`);
    console.log(`WHAT A PLAYER SAW OF THE CRASHES (runs flown since the picture is recorded: ${results.filter((r) => r.crash !== undefined).length})\n${crashTableOf(results)}`);
    for (const r of faulty.slice(0, 20)) console.log(`seed ${r.seed} (${r.kind}, ${r.profile}): ${faultsOf(r).join(' | ')}`);
    expect(faulty.map((r) => r.seed)).toEqual([]);
    expect(results.length).toBe(COUNT);
  }, 6 * 3600_000);
});
