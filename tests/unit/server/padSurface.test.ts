/**
 * A SPAWN'S PASS DOES NOT BUILD THE COLLISION SURFACE UNDER ITS PAD (builder 17 of server-persistence, the lead's item 4:
 * "a spawn's pass holds the shard's thread 40 to 60 ms ... a hitch for every pilot of the shard whenever anyone
 * launches"). WHAT THE PASS WAS MADE OF, measured in the unit rig on the baked tiles (out/scratch/server-persistence/
 * b17/spawnPass.test.ts, five pilots under thrust and a sixth spawning): the spawn's pass 69.4 ms, of which the craft's
 * `warmStartSurface` (src/sim/island/start.ts: the collision surface under the craft, cold on a pad nobody stood on)
 * 65.2 ms; the vehicle built from its parts 0.3 to 0.5 ms, the pad's height 0.2 ms, the directory's spawn 0.2 ms, the
 * island's two encodes 0.3 ms, its checkpoint 0.04 ms, the batch out 0.5 ms. THE CURE (server/shard/core.ts
 * `awaitPadSurface`): a request that builds a craft on a pad whose surface is cold waits, and every pass evaluates at
 * most `PAD_WARM_SLICE` vertices of that surface until none is missing; the craft is then built on a surface that is
 * whole. HELD HERE BY COUNTS (the terrain's own count of vertices evaluated, no clock): one pilot spawns the stack
 * suites' vehicle on a Ka Lae pad on the server's terrain authority over the baked tiles - the surface is cold at the
 * request (its precondition), no pass evaluates more than a slice of it, the pass that builds the craft evaluates
 * none, and the request waited as many passes as the slices take. Without the cure the pass that seats the craft
 * evaluates the whole surface at once (on the parent of the commit that brings it: some 15,000 vertices in one pass).
 *
 *   node tools/dev/heavy.mjs --class=cpu -- npx vitest run tests/unit/server/padSurface.test.ts
 */
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import type { TerrainProvider } from '@/core/contracts/terrain';
import type { Vec3 } from '@/core/math/vec3';
import { createTerrainProvider } from '@/terrain';
import { createFsTileSource } from '@/terrain/fsTileSource';
import { PAD_WARM_SLICE } from '../../../server/shard/core';
import { shardTerrainOptions } from '../../../server/shard/ground';
import { loadLibrary, repoRoot } from '../../../tools/sim/realWorld';
import { makeRig } from './rig';

/** The vehicle the stack's suites fly (tests/net/server/script.ts: fleet-azimuth-pathfinder) and a pad of its site nobody stood on. */
const VEHICLE = 'azimuth-pathfinder';
const SITE = 'ka-lae';
const PAD = 'lc-4';

describe('the collision surface under a pad is built in slices before a craft is built on it', () => {
  it('one pilot spawns on a cold pad on the baked tiles: the surface is cold at the request; NO PASS EVALUATES MORE THAN A SLICE OF IT; THE PASS THAT BUILDS THE CRAFT EVALUATES NONE; the request waits as many passes as the slices take, and is seated', async () => {
    const defs = await loadLibrary();
    const real = await createTerrainProvider(defs, createFsTileSource(path.join(repoRoot, 'data', 'tiles')), shardTerrainOptions(256 * 1024 * 1024));
    // THE TERRAIN'S OWN COUNT, per pass: every `prewarmCollision` call with what it was let evaluate and what it did.
    let passNo = 0;
    const calls: { pass: number; max: number; evaluated: number; left: number }[] = [];
    const terrain: TerrainProvider = Object.create(real) as TerrainProvider;
    terrain.prewarmCollision = (bodyId: string, dir: Vec3, radius: number, maxVertices: number): number => {
      const before = real.prewarmCollision(bodyId, dir, radius, 0);
      const left = real.prewarmCollision(bodyId, dir, radius, maxVertices);
      calls.push({ pass: passNo, max: maxVertices, evaluated: before - left, left, dir: `${dir.x} ${dir.y} ${dir.z}`, radius } as (typeof calls)[number]);
      return left;
    };
    const a = await makeRig(null, { rules: 'default', shape: 'one', terrain });
    const pass = async (): Promise<void> => {
      passNo++;
      await a.run(1 / 30 - 0.001);
      // (The site's ground comes in on the authority's own time, between two passes.)
      await new Promise<void>((resolve) => setTimeout(resolve, 2));
    };
    a.tell({ t: 'open', session: 1, accountId: 'acc-1', callsign: 'PILOT1', token: 'tok-1', resume: false });
    for (let n = 0; n < 6; n++) await pass();
    a.client(1, { type: 'subscribe', change: { padSites: [SITE] } }, { type: 'spawn', reqId: 1, request: { vehicleId: VEHICLE, site: SITE, pad: PAD, slot: { kind: 'live' }, name: 'Pad surface' } });
    const requestedAt = passNo + 1;
    const seatOf = (): { ok: boolean; vesselId?: string } | null => (a.said.find((m) => m.t === 'seat' && m.session === 1) as { result: { ok: boolean; vesselId?: string } } | undefined)?.result ?? null;
    for (let n = 0; n < 3000 && seatOf() === null; n++) await pass();
    const seat = seatOf();
    expect(seat).toEqual(expect.objectContaining({ ok: true }));

    // THE CRAFT'S OWN WARM-UP (`warmStartSurface`, a budget of 4096 a call) is the pass that built it.
    const built = calls.filter((c) => c.max === 4096);
    expect(built.length).toBeGreaterThan(0);
    const builtIn = built[0]!.pass;
    // THE PRECONDITION: the surface under the pad was cold when the request came (the first slice found most of it missing).
    const slices = calls.filter((c) => c.max === PAD_WARM_SLICE);
    expect(slices.length).toBeGreaterThan(0);
    const missingAtFirst = slices[0]!.evaluated + slices[0]!.left;
    expect(missingAtFirst).toBeGreaterThan(4 * PAD_WARM_SLICE);
    // NO PASS EVALUATES MORE THAN A SLICE OF IT, the pass that builds the craft included (its own warm-up finds a few
    // vertices a metre's margin leaves, `PAD_WARM_MARGIN`: fewer than a slice, in a pass of its own).
    const perPass = new Map<number, number>();
    for (const c of calls) perPass.set(c.pass, (perPass.get(c.pass) ?? 0) + c.evaluated);
    const most = [...perPass].reduce((m, e) => (e[1] > m[1] ? e : m), [0, 0]);
    expect(most[1], `pass ${most[0]} (the craft built in ${builtIn}): ${JSON.stringify(calls.filter((c) => c.pass === most[0]))}`).toBeLessThanOrEqual(PAD_WARM_SLICE);
    const ownWarmUp = built.reduce((n, c) => n + c.evaluated, 0);
    expect(ownWarmUp).toBeLessThan(PAD_WARM_SLICE);
    // THE REQUEST WAITED AS MANY PASSES AS THE SLICES TAKE: one a pass from the first (the pass that carried the
    // request out, once its site's ground was in); the craft built in the pass after the last, which evaluated none of the pad's disc.
    const sliced = slices.filter((c) => c.evaluated > 0);
    expect(sliced.map((c) => c.pass)).toEqual(sliced.map((_, i) => sliced[0]!.pass + i));
    expect(sliced[0]!.pass).toBeGreaterThanOrEqual(requestedAt);
    expect(sliced.length).toBe(Math.ceil(missingAtFirst / PAD_WARM_SLICE));
    expect(builtIn).toBe(sliced.at(-1)!.pass + 1);
    expect(calls.filter((c) => c.pass === builtIn && c.max === PAD_WARM_SLICE)).toEqual([]);
    console.log(`the surface under ${SITE}/${PAD} for ${VEHICLE}: ${missingAtFirst} vertices missing at the request (pass ${requestedAt}), warmed in ${sliced.length} slices of at most ${PAD_WARM_SLICE}, one a pass; the craft built in pass ${builtIn}, its own warm-up evaluating ${ownWarmUp}; the most any pass evaluated ${most[1]}`);
  }, 240_000);
});
