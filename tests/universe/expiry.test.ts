/**
 * Expiry and cleanup (ARCHITECTURE 15.5): every row of the table, the pressure rule, and the churn of
 * single-launch accounts. Wall clock; every number a `UniverseRules.expiry` field.
 */
import { describe, expect, it } from 'vitest';
import { loadDefs } from '@/core/defs/loader';
import { fsDefSource } from '@/core/defs/fsSource';
import { anchorCraft, arcCutoffTick, expiryOf, slotsUsed } from '@/universe/expiry';
import { admitLaunch, padsOf } from '@/universe/pads';
import { TPS, at, beside, circular, coast, craft, debris, fly, pick, rig, rulesWith, ship, type Rig } from './fixtures';
import { rule } from './mutation';

const HOUR = 3600_000;
const DAYMS = 24 * HOUR;

/** The wall clock moves (nobody is connected: the universe idles), then the sweep that a request would trigger. */
function later(rg: Rig, ms: number): ReturnType<Rig['u']['sweep']> {
  rg.time.advance(ms);
  rg.u.run();
  return rg.u.sweep();
}

/** A session of `owner` that came and went (its craft count from its last session). */
function seen(rg: Rig, owner: string): void {
  rg.u.connect(owner);
  rg.u.pilots.delete(owner);
}

describe('the expiry table', () => {
  rule(['expiry.owned', 'expiry.unowned', 'expiry.renew'], 'a craft with a command part and an owner is kept 14 days after the owner\'s last session, then becomes unowned, then goes after 48 h; any session renews it', async () => {
    const rg = await rig();
    const e = rg.u.rules.expiry;
    ship(rg, 'a', 'ann', circular(rg.mu, 7_000_000));
    seen(rg, 'ann');
    const rec = rg.u.vessel('a')!;
    expect(expiryOf(rg.u, rec)).toMatchObject({ atWallMs: rg.time.wallMs() + (e.craftRetention + e.unownedCraftRetention) * 1000, rule: 'craftRetention' });
    later(rg, e.craftRetention * 1000 - HOUR);
    expect(rec.crafts[0]!.ownerId).toBe('ann');
    // A session of the owner renews all of the owner's craft.
    seen(rg, 'ann');
    later(rg, 2 * HOUR);
    expect(rec.crafts[0]!.ownerId).toBe('ann');
    const report = later(rg, e.craftRetention * 1000);
    expect(report.lapsed).toContain('a');
    expect(rec.crafts[0]!.ownerId).toBeNull();
    expect(rg.u.vessels.has('a')).toBe(true);
    expect(expiryOf(rg.u, rec).rule).toBe('unownedCraftRetention');
    // Nobody can re-own it.
    rg.u.connect('ann');
    expect(rg.u.attach('ann', 'a').ok).toBe(false);
    rg.u.pilots.delete('ann');
    // The lapse was two hours before that sweep: 48 h count from the lapse itself.
    later(rg, e.unownedCraftRetention * 1000 - 3 * HOUR);
    expect(rg.u.vessels.has('a')).toBe(true);
    const gone = later(rg, 2 * HOUR);
    expect(gone.removed).toContainEqual({ vesselId: 'a', reason: 'expired' });
    expect(rg.u.vessels.has('a')).toBe(false);
  });

  rule(['expiry.slotCap', 'expiry.slots'], 'ship slots: 10 craft per account, counting craft abandoned while docked for as long as their assembly exists', async () => {
    const rg = await rig();
    const slots = rg.u.rules.expiry.shipSlots;
    for (let i = 0; i < slots; i++) ship(rg, `s${i}`, 'ann', circular(rg.mu, 7_000_000 + i * 10_000, 0.3, i));
    expect(slotsUsed(rg.u, 'ann')).toBe(slots);
    rg.u.connect('ann');
    const pad = [...padsOf(rg.u).values()][0]!;
    const facts = { vehicleId: 'light-test', massKg: 40_000, diameter: 2, radius: 12, command: true };
    const refused = rg.u.spawn('ann', 1, { vehicleId: 'x', site: pad.siteId, pad: pad.padId, slot: { kind: 'live' }, name: 'eleventh' }, facts);
    expect(refused.state).toBe('refused');
    expect(refused.state === 'refused' && refused.reason).toMatch(/ship slots/);
    // Abandon one that is not docked: the slot is free.
    expect(rg.u.abandon('ann', 's0')).toBe(true);
    expect(slotsUsed(rg.u, 'ann')).toBe(slots - 1);
    expect(rg.u.spawn('ann', 2, { vehicleId: 'x', site: pad.siteId, pad: pad.padId, slot: { kind: 'live' }, name: 'eleventh' }, facts).state).toBe('seated');
    // A craft abandoned WHILE DOCKED still counts: slots cannot be recycled into unowned hardware.
    const station = rg.u.vessel('s1')!;
    rg.u.unindexOwners(station);
    station.crafts.push(craft('module', 'ann'));
    rg.u.indexOwners(station);
    const before = slotsUsed(rg.u, 'ann');
    expect(rg.u.abandon('ann', 'module')).toBe(true);
    expect(slotsUsed(rg.u, 'ann')).toBe(before);
    expect(station.crafts[1]).toMatchObject({ ownerId: null, abandonedBy: 'ann' });
  });

  rule(['expiry.docked', 'expiry.anchor'], 'a craft docked in an assembly is kept while any craft of it has an unexpired owner; a lapsed craft becomes unowned-attached and is never removed alone; the anchor role passes', async () => {
    const rg = await rig();
    const e = rg.u.rules.expiry;
    const station = ship(rg, 'station', 'old', circular(rg.mu, 7_000_000));
    seen(rg, 'old');
    rg.u.unindexOwners(station);
    station.crafts.push(craft('ferry', 'new', { joinedTick: station.crafts[0]!.joinedTick + 500 }));
    station.kind = 'assembly';
    rg.u.indexOwners(station);
    expect(anchorCraft(rg.u, station)!.craftId).toBe('station');
    // Ten days on, the newer owner has a session; four days later the older owner lapses.
    rg.time.advance(10 * DAYMS);
    seen(rg, 'new');
    const report = later(rg, 4 * DAYMS + HOUR);
    expect(report.lapsed).toEqual(['station']);
    expect(station.crafts.map((c) => c.ownerId)).toEqual([null, 'new']);
    expect(rg.u.vessels.has('station')).toBe(true);
    expect(station.crafts).toHaveLength(2);
    // The anchor role and the helm policy pass to the most senior craft with an unexpired owner.
    expect(anchorCraft(rg.u, station)!.craftId).toBe('ferry');
    expect(expiryOf(rg.u, station)).toMatchObject({ rule: 'craftRetention', protectedBy: 'new' });
    // The advance limit of the assembly is the minimum over its OWNED craft: the unowned one imposes none.
    station.crafts[1]!.advanceLimit = 5 * 86400;
    expect(rg.u.advancePolicyTicks(station.crafts[1]!)).toBe(5 * 86400 * TPS);
    // The last owner lapses: 48 h after that the WHOLE assembly goes.
    const lapse = later(rg, 10 * DAYMS);
    expect(lapse.lapsed).toEqual(['station']);
    expect(rg.u.vessels.has('station')).toBe(true);
    expect(expiryOf(rg.u, station).rule).toBe('unownedAssemblyRetention');
    later(rg, e.unownedAssemblyRetention * 1000 - 2 * HOUR);
    expect(rg.u.vessels.has('station')).toBe(true);
    const gone = later(rg, 2 * HOUR);
    expect(gone.removed).toEqual([{ vesselId: 'station', reason: 'expired' }]);
  });

  rule(['expiry.debris', 'expiry.debrisBudget', 'expiry.soiCap'], 'debris goes 2 h after it left every island; the budgets are 24 pieces per account and a cap of unowned objects per sphere, oldest first', async () => {
    const rg = await rig(rulesWith({ expiry: { unownedPerSoi: 5 } }));
    const e = rg.u.rules.expiry;
    debris(rg, 'old', circular(rg.mu, 7_100_000));
    later(rg, e.debrisRetention * 1000 - 60_000);
    expect(rg.u.vessels.has('old')).toBe(true);
    expect(later(rg, 120_000).removed).toEqual([{ vesselId: 'old', reason: 'expired' }]);
    // 26 pieces of one account: the two oldest go (reason `limit`).
    rg.u.account('ann');
    rg.u.connect('ann');
    for (let i = 0; i < e.debrisPerAccount + 2; i++) {
      debris(rg, `d${String(i).padStart(2, '0')}`, circular(rg.mu, 7_200_000 + i * 5000, 0.2, i), rg.u.liveTick(), 'ann');
      rg.time.advance(1000);
    }
    const report = rg.u.sweep();
    expect(report.removed).toEqual([{ vesselId: 'd00', reason: 'limit' }, { vesselId: 'd01', reason: 'limit' }]);
    // Unowned objects of one sphere of influence above the cap: oldest first.
    const rg2 = await rig(rulesWith({ expiry: { unownedPerSoi: 5 } }));
    for (let i = 0; i < 8; i++) {
      debris(rg2, `u${i}`, circular(rg2.mu, 7_200_000 + i * 5000, 0.2, i));
      rg2.time.advance(1000);
    }
    expect(rg2.u.sweep().removed.map((r) => r.vesselId)).toEqual(['u0', 'u1', 'u2']);
    expect(rg2.u.passiveCount).toBe(5);
  });

  rule('expiry.leftIsland', 'debris is kept two hours after it LEFT every island: a piece that stayed beside its ship for three hours is not removed by the first sweep after it parts', async () => {
    const rg = await rig();
    const e = rg.u.rules.expiry;
    const s = circular(rg.mu, 7_000_000);
    ship(rg, 'a', 'ann', s);
    fly(rg, 'ann', 'a');
    const island = rg.u.islandOf('a')!;
    const piece = rg.u.born(island.id, { id: 'a~tank', kind: 'debris', crafts: [craft('a~tank', null, { command: false })], bodyId: rg.earth, landed: false, r: beside(s, { x: 50, y: 0, z: 0 }).r, v: s.v, radius: 2, massKg: 800 })!;
    expect(piece.islandId).toBe(island.id);
    const bornWall = rg.time.wallMs();
    // Three hours in the island (longer than the retention), then it parts and goes passive.
    rg.time.advance(3 * HOUR);
    expect(3 * HOUR).toBeGreaterThan(e.debrisRetention * 1000);
    const now = rg.u.liveTick();
    expect(rg.u.report(island.id, island.epoch, now, [at('a', rg.earth, coast(rg, s, island.tick, now)), at('a~tank', rg.earth, coast(rg, beside(s, { x: 50, y: 0, z: 0 }), island.tick, now))])).toBe(true);
    expect(rg.u.toPassive('a~tank')).toBe(true);
    const left = rg.time.wallMs();
    expect(left).toBe(bornWall + 3 * HOUR);
    expect(expiryOf(rg.u, piece).atWallMs).toBe(left + e.debrisRetention * 1000);
    expect(rg.u.sweep().removed).toEqual([]);
    later(rg, e.debrisRetention * 1000 - 60_000);
    expect(rg.u.vessels.has('a~tank')).toBe(true);
    expect(later(rg, 120_000).removed).toEqual([{ vesselId: 'a~tank', reason: 'expired' }]);
  });

  rule(['expiry.wreck', 'expiry.fragment', 'expiry.lost'], 'a landed wreck goes after 2 h; a fragment under 50 kg is not kept as a passive object at all; a vessel beyond the lost distance is removed as lost', async () => {
    const rg = await rig(rulesWith({ expiry: { lostDistance: 50_000_000 } }));
    const e = rg.u.rules.expiry;
    rg.u.addPassive({ id: 'wreck', kind: 'wreck', crafts: [craft('wreck', null, { command: false })], tick: rg.u.liveTick(), bodyId: rg.moon, landed: true, r: { x: 0.1, y: 0.2, z: 0 }, v: { x: 0, y: 0, z: 0 }, radius: 3, massKg: 2000 });
    expect(expiryOf(rg.u, rg.u.vessel('wreck')!).rule).toBe('wreckRetention');
    later(rg, e.wreckRetention * 1000 - 60_000);
    expect(rg.u.vessels.has('wreck')).toBe(true);
    expect(later(rg, 120_000).removed).toEqual([{ vesselId: 'wreck', reason: 'expired' }]);
    // A fragment below the mass limit that leaves its island is removed, not parked.
    const s = circular(rg.mu, 30_000_000);
    ship(rg, 'a', 'ann', s);
    fly(rg, 'ann', 'a');
    const island = rg.u.islandOf('a')!;
    rg.u.born(island.id, { id: 'a~chip', kind: 'debris', crafts: [craft('a.chip', 'ann', { command: false, parent: 'a' })], bodyId: rg.earth, landed: false, ...beside(s, { x: 5, y: 0, z: 0 }), radius: 0.3, massKg: rg.u.rules.contact.fragmentMassLimit - 1 });
    rg.u.born(island.id, { id: 'a~stage', kind: 'debris', crafts: [craft('a.stage', 'ann', { command: false, parent: 'a' })], bodyId: rg.earth, landed: false, ...beside(s, { x: 50, y: 0, z: 0 }), radius: 4, massKg: 4000 });
    for (const id of ['a~chip', 'a~stage']) rg.u.report(island.id, island.epoch, island.tick, [at(id, rg.earth, beside(s, { x: 50, y: 0, z: 0 }))]);
    expect(rg.u.toPassive('a~chip')).toBe(true);
    expect(rg.u.vessels.has('a~chip')).toBe(false);
    expect(rg.u.toPassive('a~stage')).toBe(true);
    expect(rg.u.vessel('a~stage')!.status).toBe('passive');
    // Beyond the lost distance (50,000 km here) and not bound to the root: a passive vessel at the sweep, a flown one at its report.
    const escaping = (radius: number): { r: { x: number; y: number; z: number }; v: { x: number; y: number; z: number } } => {
      const c = circular(rg.mu, radius);
      return { r: c.r, v: { x: c.v.x * 1.6, y: c.v.y * 1.6, z: c.v.z * 1.6 } };
    };
    debris(rg, 'bound', circular(rg.mu, 60_000_000));
    debris(rg, 'far', escaping(60_000_000));
    expect(rg.u.sweep().removed).toEqual([{ vesselId: 'far', reason: 'lost' }]);
    expect(rg.u.vessels.has('bound')).toBe(true);
    rg.effects();
    rg.u.report(island.id, island.epoch, island.tick, [at('a', rg.earth, escaping(70_000_000))]);
    expect(rg.u.vessels.has('a')).toBe(false);
    expect(pick(rg.effects(), 'removed')).toContainEqual(expect.objectContaining({ vesselId: 'a', reason: 'lost' }));
    expect(rg.u.pilots.get('ann')!.vesselId).toBeNull();
  });

  rule(['expiry.arcs', 'expiry.account'], 'sampled arcs are kept 24 h; an account with no ships is deleted after 90 days without a session', async () => {
    const rg = await rig();
    const e = rg.u.rules.expiry;
    expect(arcCutoffTick(rg.u)).toBe(rg.u.liveTick() - e.arcRetention * TPS);
    seen(rg, 'gone');
    seen(rg, 'keeper');
    ship(rg, 'k', 'keeper', circular(rg.mu, 7_000_000));
    rg.time.advance(e.accountRetention * 1000 - DAYMS);
    expect(rg.u.sweep().accountsDeleted).toEqual([]);
    // The keeper comes back in time (its ship lapsed long ago: an account is kept by its sessions).
    seen(rg, 'keeper');
    rg.time.advance(2 * DAYMS);
    const report = rg.u.sweep();
    expect(report.accountsDeleted).toEqual(['gone']);
    expect(rg.u.accounts.has('gone')).toBe(false);
  });

  rule(['expiry.passiveOnly', 'U4.order'], 'only passive, unreserved vessels expire: never one that is attended, in an island or reserved', async () => {
    const rg = await rig(rulesWith({ expiry: { craftRetention: 600, unownedCraftRetention: 600, debrisRetention: 60 } }));
    const s = circular(rg.mu, 30_000_000);
    ship(rg, 'flown', 'ann', s);
    debris(rg, 'beside', beside(s, { x: 500, y: 0, z: 0 }));
    fly(rg, 'ann', 'flown');
    const island = rg.u.islandOf('flown')!;
    expect(rg.u.admit(island.id, 'beside').ok).toBe(true);
    expect(rg.u.reserve(island.id, island.epoch, 'beside').ok).toBe(true);
    rg.time.down(10 * DAYMS);
    const report = rg.u.sweep();
    expect(report.removed).toEqual([]);
    expect(report.deferred).toEqual(['beside']);
    expect(rg.u.vessels.has('flown')).toBe(true);
    expect(rg.u.vessels.has('beside')).toBe(true);
    // The removal waits for the release (U4).
    rg.u.leave('ann');
    expect(rg.u.vessels.has('beside')).toBe(false);
  });
});

describe('the pressure rule', () => {
  rule(['pressure.engage', 'pressure.order', 'pressure.floor'], 'above 70 % of the cap, abandoned ships go before any launch is refused: single-session accounts first, then by oldest last session, down to the floors', async () => {
    const rg = await rig(rulesWith({ expiry: { lobbyObjectCap: 20, pressureStart: 0.7 } }));
    const e = rg.u.rules.expiry;
    // 18 parked ships of 18 accounts, a day and a bit apart; the regular (two sessions) is the oldest.
    seen(rg, 'regular');
    seen(rg, 'regular');
    ship(rg, 'r', 'regular', circular(rg.mu, 7_000_000));
    rg.time.advance(DAYMS);
    for (let i = 0; i < 17; i++) {
      seen(rg, `once${String(i).padStart(2, '0')}`);
      ship(rg, `o${String(i).padStart(2, '0')}`, `once${String(i).padStart(2, '0')}`, circular(rg.mu, 7_100_000 + i * 20_000, 0.3, i));
      rg.time.advance(2 * HOUR);
    }
    expect(rg.u.passiveCount).toBe(18);
    // Above the threshold (14). The single-session accounts older than their floor (24 h) go first, oldest first.
    const report = rg.u.sweep();
    const removed = report.removed.map((r) => r.vesselId);
    expect(report.removed.every((r) => r.reason === 'pressure')).toBe(true);
    expect(removed).toEqual(['o00', 'o01', 'o02', 'o03']);
    expect(rg.u.passiveCount).toBe(14);
    // The regular, although the oldest, is kept: its floor is 72 h and single-session accounts go first.
    expect(rg.u.vessels.has('r')).toBe(true);
    expect(e.pressureFloor).toBeGreaterThan(e.pressureFloorSingleSession);
    // The shortened date is what My Ships and the census show.
    expect(report.pressured.length).toBeGreaterThan(0);
    const next = rg.u.vessel('o04')!;
    rg.u.accounts.get('once04')!.pressureRetention = e.pressureFloorSingleSession;
    // (The earliest it can go: a single craft under pressure goes when its owner is past the floor, with no time as an unowned craft.)
    expect(expiryOf(rg.u, next)).toMatchObject({ rule: 'pressureFloor', atWallMs: rg.u.accounts.get('once04')!.lastSessionWallMs + e.pressureFloorSingleSession * 1000 });
    // A session of the owner ends the shortening.
    seen(rg, 'once04');
    expect(rg.u.accounts.get('once04')!.pressureRetention).toBeNull();
    // DOWN TO THE FLOORS and no further: with the threshold at 6 of 20 the rule wants twelve gone, and takes only
    // the six whose owner was last seen a floor ago or more. Nobody seen inside its floor loses a ship to pressure.
    const tight = await rig(rulesWith({ expiry: { lobbyObjectCap: 20, pressureStart: 0.3 } }));
    seen(tight, 'regular');
    seen(tight, 'regular');
    ship(tight, 'r', 'regular', circular(tight.mu, 7_000_000));
    tight.time.advance(DAYMS);
    for (let i = 0; i < 17; i++) {
      seen(tight, `once${String(i).padStart(2, '0')}`);
      ship(tight, `o${String(i).padStart(2, '0')}`, `once${String(i).padStart(2, '0')}`, circular(tight.mu, 7_100_000 + i * 20_000, 0.3, i));
      tight.time.advance(2 * HOUR);
    }
    const second = tight.u.sweep();
    expect(second.removed.map((r) => r.vesselId)).toEqual(['o00', 'o01', 'o02', 'o03', 'o04', 'o05']);
    expect(tight.u.passiveCount).toBe(12);
    expect(tight.u.passiveCount).toBeGreaterThan(Math.floor(0.3 * 20));
    expect(tight.u.vessels.has('r')).toBe(true);
  });

  rule(['pressure.capRefusal', 'pressure.capOnlyFloors'], 'a launch is refused for the cap only when every remaining object belongs to an account seen inside its floor', async () => {
    const rg = await rig(rulesWith({ expiry: { lobbyObjectCap: 6, pressureStart: 0.7 } }));
    for (let i = 0; i < 6; i++) {
      seen(rg, `p${i}`);
      ship(rg, `s${i}`, `p${i}`, circular(rg.mu, 7_100_000 + i * 20_000, 0.3, i));
    }
    // Everybody was seen a moment ago: the pressure rule has nothing to take, and the cap refuses.
    expect(admitLaunch(rg.u)).toMatchObject({ ok: false });
    // A day later the single-session accounts are past their floor: the sweep takes them and the launch goes ahead.
    rg.time.advance(DAYMS + HOUR);
    expect(admitLaunch(rg.u)).toEqual({ ok: true });
    expect(rg.u.passiveCount).toBeLessThan(6);
    // ONLY then: at the cap with an object that is nobody's (a piece of debris inside its retention), the sweep
    // has nothing to take, and yet the launch is not refused: not every remaining object is a recent pilot's.
    const mixed = await rig(rulesWith({ expiry: { lobbyObjectCap: 6, pressureStart: 0.7 } }));
    for (let i = 0; i < 5; i++) {
      seen(mixed, `p${i}`);
      ship(mixed, `s${i}`, `p${i}`, circular(mixed.mu, 7_100_000 + i * 20_000, 0.3, i));
    }
    debris(mixed, 'junk', circular(mixed.mu, 7_400_000));
    expect(mixed.u.passiveCount).toBe(6);
    expect(admitLaunch(mixed.u)).toEqual({ ok: true });
    expect(mixed.u.passiveCount).toBe(6);
  });
});

/**
 * The churn with a cap the pressure rule must work against: accounts launch once each (every `regularEvery`-th
 * has had a session before) and never return. Each launch leaves a parked ship and two spent stages. At every
 * launch the model checks the promises of 15.5 on its own books, not on the directory's.
 */
async function churnUnderPressure(cap: number, launches: number, everyMs: number | null, regularEvery: number): Promise<{ every: number; threshold: number; refused: number; peak: number; counts: number[]; pressure: number; expired: number; pressureRegular: number; pressuredAccounts: number; shownChecked: number; unannounced: number; admittedAtCap: number; longestKeptS: number }> {
  const defs = await loadDefs(fsDefSource());
  const staging = defs.rules!.staging!;
  const rg = await rig({ ...staging, expiry: { ...staging.expiry, lobbyObjectCap: cap } });
  const e = rg.u.rules.expiry;
  const threshold = Math.floor(e.pressureStart * e.lobbyObjectCap);
  const every = everyMs ?? (staging.pads.meanCycle * 1000) / [...padsOf(rg.u).values()].length;
  interface Parked {
    id: string;
    account: string;
    floorMs: number;
    seenWallMs: number;
    /** What My Ships showed at the last look: the date and its rule. */
    shown: { atWallMs: number | null; rule: string };
  }
  const live = new Map<string, Parked>();
  const stages = new Map<string, { floorMs: number; seenWallMs: number }>();
  const stats = { every, threshold, refused: 0, peak: 0, counts: [] as number[], pressure: 0, expired: 0, pressureRegular: 0, pressuredAccounts: 0, shownChecked: 0, unannounced: 0, admittedAtCap: 0, longestKeptS: 0 };
  const pressured = new Set<string>();
  for (let i = 0; i < launches; i++) {
    rg.time.advance(every);
    rg.u.sweepIfDue();
    const admitted = admitLaunch(rg.u).ok;
    const wall = rg.time.wallMs();
    // What went, by the directory's own account of it.
    let regularWent = false;
    for (const r of pick(rg.effects(), 'removed')) {
      stages.delete(r.vesselId);
      const parked = live.get(r.vesselId);
      if (!parked) continue;
      live.delete(r.vesselId);
      if (r.reason !== 'pressure') {
        stats.expired++;
        continue;
      }
      stats.pressure++;
      if (parked.floorMs === e.pressureFloor * 1000) {
        stats.pressureRegular++;
        regularWent = true;
      }
      // NOBODY SEEN INSIDE ITS FLOOR LOSES A SHIP TO PRESSURE.
      expect(wall - parked.seenWallMs, `${r.vesselId} went ${(wall - parked.seenWallMs) / 1000} s after its owner was seen`).toBeGreaterThanOrEqual(parked.floorMs);
      // THE COUNTDOWN SHOWN AND THE REMOVAL. A ship whose entry showed the shortened date never goes before it. A
      // ship the pressure rule reaches and takes in ONE sweep showed the long date until it went (counted: the
      // rule shortens only as many owners as the count needs, oldest first, so that is the usual case).
      if (parked.shown.rule === 'pressureFloor') {
        expect(parked.shown.atWallMs).toBe(parked.seenWallMs + parked.floorMs);
        expect(wall).toBeGreaterThanOrEqual(parked.shown.atWallMs!);
        stats.shownChecked++;
      } else {
        expect(parked.shown.rule).toBe('craftRetention');
        stats.unannounced++;
      }
      stats.longestKeptS = Math.max(stats.longestKeptS, (wall - parked.seenWallMs) / 1000);
    }
    const pastFloor = [...live.values()].filter((p) => wall - p.seenWallMs >= p.floorMs);
    // DOWN TO THE FLOORS UNTIL THE COUNT IS BACK UNDER THE THRESHOLD: after a sweep that left the count above it, nothing past its floor is left.
    if (rg.u.passiveCount > threshold && rg.u.lastSweepWallMs === wall) expect(pastFloor.map((p) => p.id)).toEqual([]);
    // SINGLE-SESSION ACCOUNTS FIRST: a regular's ship went only when no single-session account past its floor kept one.
    if (regularWent) expect(pastFloor.filter((p) => p.floorMs === e.pressureFloorSingleSession * 1000).map((p) => p.id)).toEqual([]);
    if (admitted && rg.u.passiveCount >= e.lobbyObjectCap) stats.admittedAtCap++;
    if (!admitted) {
      stats.refused++;
      // A LAUNCH IS REFUSED FOR THE CAP ONLY WHEN EVERY REMAINING OBJECT BELONGS TO AN ACCOUNT SEEN INSIDE ITS FLOOR.
      // (The model's own books: every passive object is a parked ship or a spent stage attributed to its launcher.)
      expect(rg.u.passiveCount).toBeGreaterThanOrEqual(e.lobbyObjectCap);
      expect(live.size + stages.size).toBe(rg.u.passiveCount);
      expect(pastFloor).toEqual([]);
      expect([...stages.values()].filter((p) => wall - p.seenWallMs >= p.floorMs)).toEqual([]);
      continue;
    }
    const account = `c${i}`;
    const regular = i % regularEvery === regularEvery - 1;
    if (regular) seen(rg, account);
    seen(rg, account);
    ship(rg, `ship${i}`, account, circular(rg.mu, 6_771_000 + (i % 500) * 1000, 0.3 + (i % 7) * 0.1, i), rg.u.liveTick(), {}, 4, null);
    debris(rg, `stage${i}a`, circular(rg.mu, 6_800_000 + (i % 300) * 1000, 0.5, i * 2), rg.u.liveTick(), account, null);
    debris(rg, `stage${i}b`, circular(rg.mu, 6_900_000 + (i % 300) * 1000, 0.7, i * 3), rg.u.liveTick(), account, null);
    const floorMs = (regular ? e.pressureFloor : e.pressureFloorSingleSession) * 1000;
    live.set(`ship${i}`, { id: `ship${i}`, account, floorMs, seenWallMs: wall, shown: { atWallMs: null, rule: '' } });
    for (const id of [`stage${i}a`, `stage${i}b`]) stages.set(id, { floorMs, seenWallMs: wall });
    // My Ships, looked at after every launch.
    for (const p of live.values()) {
      const view = expiryOf(rg.u, rg.u.vessel(p.id)!);
      p.shown = { atWallMs: view.atWallMs, rule: view.rule };
      if (view.rule === 'pressureFloor') pressured.add(p.account);
    }
    if (rg.u.passiveCount > stats.peak) stats.peak = rg.u.passiveCount;
    if (i % Math.floor(launches / 10) === Math.floor(launches / 10) - 1) stats.counts.push(rg.u.passiveCount);
    if (i % 512 === 0) {
      rg.u.flush();
      rg.storage.batches.length = 0;
    }
  }
  stats.pressuredAccounts = pressured.size;
  return stats;
}

describe('churn where the pressure rule must engage (ARCHITECTURE 15.5, 28.2; lead remark (c))', () => {
  it('staging rules with a cap under the natural plateau: abandoned ships go by pressure, single-session accounts first and nobody inside its floor, the count plateaus at the threshold, no launch is refused, and no ship goes before the date My Ships showed', async () => {
    // Without pressure this churn plateaus at about 162 objects (the test below): a cap of 100 puts the threshold (70) under it.
    const s = await churnUnderPressure(100, 10_000, null, 25);
    expect(s.threshold).toBe(70);
    expect(s.pressure).toBeGreaterThan(9_000);
    expect(s.refused).toBe(0);
    expect(s.peak).toBeLessThan(100);
    // The plateau is the threshold and what one launch adds before the next sweep.
    for (const c of s.counts.slice(1)) {
      expect(c).toBeGreaterThanOrEqual(s.threshold);
      expect(c).toBeLessThanOrEqual(s.threshold + 3);
    }
    expect(s.admittedAtCap).toBe(0);
    expect(s.shownChecked + s.unannounced).toBe(s.pressure);
    console.log(`churn under pressure, staging rules with a cap of 100 (threshold ${s.threshold}): 10,000 launches at one per ${(s.every / 1000).toFixed(1)} s; passive count by 1,000 launches ${s.counts.join(', ')}; peak ${s.peak}; ${s.pressure} ships went by pressure (${s.pressureRegular} of regulars), ${s.expired} by their own date; 0 launches refused; a ship was kept at most ${s.longestKeptS.toFixed(0)} s after its owner's session (floors 60 s and 180 s; 960 s without pressure); of the removals by pressure ${s.shownChecked} had shown the shortened date before (none went before it) and ${s.unannounced} showed the long date until the sweep that took them; ${s.pressuredAccounts} accounts showed a shortened date at some launch`);
  }, 300_000);

  it('a cap inside the floors: launches are refused, each one only while every remaining object belongs to an account seen inside its floor, and the count never passes the cap', async () => {
    // Ten launches fall inside the single-session floor (60 s at one per 6 s): a cap of 8 is reached by ships whose owners were all just seen.
    const s = await churnUnderPressure(8, 3_000, null, 25);
    expect(s.refused).toBeGreaterThan(300);
    expect(s.pressure).toBeGreaterThan(1_000);
    // The cap is judged when a launch is admitted: no launch was admitted at or above it. What an admitted launch
    // then leaves (here its ship and two spent stages, the stages for their 5 s) stands above the count it was admitted at.
    expect(s.admittedAtCap).toBe(0);
    expect(s.peak).toBeLessThanOrEqual(8 + 2);
    console.log(`churn at a cap of 8 (threshold ${s.threshold}): 3,000 launch attempts at one per ${(s.every / 1000).toFixed(1)} s; ${s.refused} refused (every remaining object was a recent pilot's each time), none admitted at the cap, peak ${s.peak} (the cap and the two stages of the launch admitted last), ${s.pressure} ships went by pressure, ${s.shownChecked} after showing the shortened date`);
  }, 300_000);

  it('the same cap with spent stages among the objects at every admission (launches three times as fast as the stages expire): the stages are their launchers\' and count like their ships', async () => {
    const s = await churnUnderPressure(8, 3_000, 2_000, 25);
    expect(s.refused).toBeGreaterThan(1_000);
    expect(s.admittedAtCap).toBe(0);
    expect(s.peak).toBeLessThanOrEqual(8 + 2);
    console.log(`churn at a cap of 8 with stages about (one launch attempt per 2 s, stages kept 5 s): ${s.refused} of 3,000 refused, none admitted at the cap, peak ${s.peak}, ${s.pressure} ships went by pressure`);
  }, 300_000);
});

describe('churn (ARCHITECTURE 28.2)', () => {
  it('50,000 distinct accounts launch once each and never return, on staging rules: the passive count plateaus under the cap and no spawn is refused for the cap', async () => {
    const defs = await loadDefs(fsDefSource());
    const staging = defs.rules!.staging!;
    expect(staging.id).toBe('staging');
    const rg = await rig(staging);
    const pads = [...padsOf(rg.u).values()].length;
    // The complex at its sustained rate: one launch every cycle / pads seconds.
    const every = (staging.pads.meanCycle * 1000) / pads;
    let refused = 0;
    let peak = 0;
    const counts: number[] = [];
    for (let i = 0; i < 50_000; i++) {
      rg.time.advance(every);
      rg.u.sweepIfDue();
      if (!admitLaunch(rg.u).ok) refused++;
      const account = `c${i}`;
      seen(rg, account);
      // What one launch leaves behind: the ship parked in orbit, and two spent stages.
      const s = circular(rg.mu, 6_771_000 + (i % 500) * 1000, 0.3 + (i % 7) * 0.1, i);
      ship(rg, `ship${i}`, account, s, rg.u.liveTick(), {}, 4, null);
      debris(rg, `stage${i}a`, circular(rg.mu, 6_800_000 + (i % 300) * 1000, 0.5, i * 2), rg.u.liveTick(), account, null);
      debris(rg, `stage${i}b`, circular(rg.mu, 6_900_000 + (i % 300) * 1000, 0.7, i * 3), rg.u.liveTick(), account, null);
      if (rg.u.passiveCount > peak) peak = rg.u.passiveCount;
      if (i % 5000 === 4999) counts.push(rg.u.passiveCount);
      if (i % 64 === 0) rg.effects();
      if (i % 512 === 0) {
        rg.u.flush();
        rg.storage.batches.length = 0;
      }
    }
    expect(refused).toBe(0);
    expect(peak).toBeLessThan(staging.expiry.lobbyObjectCap);
    // A plateau: the second half of the run holds no more than the first half's end, within a sweep's worth.
    const last = counts.at(-1)!;
    const mid = counts[Math.floor(counts.length / 2)]!;
    expect(Math.abs(last - mid)).toBeLessThan(0.05 * mid + 3 * pads);
    console.log(`churn: 50,000 launches at one per ${(every / 1000).toFixed(1)} s on staging rules; passive count by 5,000 launches ${counts.join(', ')}; peak ${peak} of a cap of ${staging.expiry.lobbyObjectCap}`);
  }, 300_000);
});
