Status: ITEMS 1 AND 2 MENDED (fix builder F8, 2026-12-03): item 1 in commit ce8fdc17 (FOR SERVER-PERSISTENCE'S BUILDER: the `it.fails` marker "REQUEST universe-directory-12: a vehicle that lifts off from its pad ..." of tests/unit/server/shardCore.test.ts is red from that commit on and must go; the rehearsal rule set tests/net/server/fixtures/rules-slice.json is no longer needed for the slice), item 2 in commit c85ddf1d (an acknowledgement leaves when the batch of its own journal row is durable; your `ToldGate` may stay). Item 3: BUILT in commit dc591b42, one piece with request universe-directory-14 (the island is held for its pilots, and the latch and dead-man timers of U16 of a held island's pilot are not started by the restart: a pilot who resumes inside the grace finds its levers where it left them). - DECIDED BY THE LEAD (2026-12-02 evening), given to universe-directory's fix builder F8. Item 1: a fault, mended as asked (`padCleared` only above `clearAltitude` AND beyond `clearDistance`, or on destruction); and range safety never counts THE PAD THE VEHICLE WAS LAUNCHED FROM until ANOTHER vehicle's interval has begun on it (9.4 says "another pad": the pad is another's from the moment somebody else is seated or reserved there, not from the end of the launcher's own safing). Item 2: a fault, mended as asked (an acknowledgement is released when the batch that holds ITS journal row is durable); the server's own gate may stay. Item 3: ARCHITECTURE 15.4 HOLDS - after a restart the timers of U16 (the latch, the dead-man) of a held island start at its pilot's resume or at the end of the reconnect grace, whichever comes first; `Universe.restarted`'s comment and code follow it; the acceptance row "its throttle is where the client left it" stands.
From: server-persistence (builder 1, 2026-12-03)
Owner path: src/universe/host.ts, src/universe/pads.ts, src/universe/messages.ts, src/universe/universe.ts (the lead, until contact-docking starts)
Blocking: YES for item 1 (on the default rules no launch from a pad survives on a server); NO for items 2 and 3.

Three findings of the first server over `UniverseHost`. None is worked round by an edit of src/universe; what
the server does meanwhile is stated with each.

## 1. BLOCKING: `UniverseHost.range` says `padCleared` without the rule's condition, and then the vehicle's own pad counts for range safety

**The rule** (ARCHITECTURE 9.4; `UniverseRules.pads`): a pad is cleared when the vehicle is above `clearAltitude`
(1,500 m) AND more than `clearDistance` (1,000 m) away, or destroyed; `safingTime` (20 s) later the pad is free.
Range safety destroys a vehicle below `rangeSafetyAltitude` (5,000 m) whose instantaneous impact point enters
ANOTHER pad's keep-out.

**What the code does** (`src/universe/host.ts`, `range`, about line 3013):

```ts
const altitude = v3.len(s.r) - body.radius;
if (row.pad !== null) u.padCleared(id, island.tick);          // no altitude, no distance
if (row.landed || altitude >= u.rules.pads.rangeSafetyAltitude) continue;
const impact = this.impactPoint(island.bodyId, s.r, s.v, island.ut);
if (impact) u.rangeSafety(id, altitude, impact);
```

`padCleared` is said at the first control tick of the vehicle's island (the first input wakes the island: a
craft on its pad rests). `rec.pad` is null from there, the interval is `safing`, and 20 s later it is `done`. In
`pads.rangeSafety` the vehicle's own pad is passed over by `pad.key === rec.pad` (null now) or by an interval of
its own that is not `done` (it is `done` now): from T+20 s the own pad's keep-out (300 to 600 m) counts, and a
rocket twenty seconds after ignition is a few hundred metres up with its impact point on the pad.
`safe()` at the end of that safing also recovers whatever still rests inside the keep-out, which is the vehicle
itself when it has not lifted off within 20 s of its first input.

**Why nothing caught it**: `LocalSession` runs with `padDuties: false` and never calls `Universe.spawn`; the pad
suites call `u.padCleared` themselves on rows without islands. A real vehicle through `Universe.spawn` under
`padDuties: true` (a server) was first flown by server-persistence.

**The case** (red today; in this package's suite as `it.fails`, so it turns that suite red the day it is mended
and the marker must go): `tests/unit/server/shardCore.test.ts`, "REQUEST universe-directory-12: a vehicle that
lifts off from its pad under the pad duties is still there 30 s after its first input": `meridian-lunar` spawned
on `ka-lae/lc-1` through the shard core (flat ground), full throttle and `stage` as its first input, 30 s flown:
every part is destroyed, with the notice `RANGE SAFETY: destroyed, its impact point entered the keep-out of
lc-1`. The same on a host rig:

```ts
// tests/universe (sketch): a spawn under the pad duties, a real vessel behind `HostOptions.materialise`
const a = rg.u.spawn('ann', 1, { vehicleId, site, pad, slot: { kind: 'live' }, name: 'A' }, facts);   // seated
rg.host.input('ann', { kind: 'controls', vesselId: a.vesselId, controls: { ...NEUTRAL_CONTROLS, throttle: 1 }, sasHold: null });
rg.host.input('ann', { kind: 'command', vesselId: a.vesselId, command: { kind: 'stage' } });
await rg.fly(30);
expect(rg.u.vessel(a.vesselId)?.pad).not.toBeNull();          // FAILS: cleared at the first control tick
expect(rg.fates).toEqual([]);                                  // FAILS: destroyed by the range at T+20 s
```

**Asked for**: `range` says `padCleared` only above `clearAltitude` and beyond `clearDistance` of the pad (or
when the vehicle is destroyed), as the rule and `padCleared`'s own comment say. Whether range safety should
count a vehicle's own pad after its interval is done is the lead's to decide (9.4 says "another pad").

**What the server does meanwhile**: nothing in server/ (no game rule lives there). The slice's flight
(`tests/net/server/slice.test.ts`) is flown on a rehearsal rule set, `tests/net/server/fixtures/rules-slice.json`
(the defaults with `pads.rangeSafetyAltitude` far below the ground), is reported as such, and is NOT a flight on
the default rules.

## 2. `HostMessages.take` never releases an `inputAck` while a batch is made at every `take` and the store is one batch behind

`take` (src/universe/messages.ts, about line 1499) flushes, then releases the acknowledgements only when
`storage.durableSeq >= flushed`, where `flushed` is the batch `take` itself has just handed over. With a store
that is durable at `write` that always holds. With a store that commits 250 ms later (any database) it holds
only in a `take` that made no batch; while an island is under thrust every `take` makes one (the reports touch
`look` and `mirror` at every control tick), so no acknowledgement ever leaves: the first unit run of the shard
core flew six seconds with one input and was told no `inputAck`.

**Asked for**: each acknowledgement kept with the number of the batch that holds its journal row and released
when THAT batch is durable (as the session's queue already is: `writtenAt`).

**What the server does meanwhile** (and may keep): the shard core holds its own acknowledgements in a `ToldGate`
at `host.input` (the batch still to be made counts) and tells them in the CLIENT's sequence numbers; it drops
`take`'s `inputAck` messages. That is needed in any case: the host numbers an account's inputs itself, commands
included (`host/seq/<account>`), and a client is acknowledged in the numbers of its own samples.

## 3. For the lead to decide: after a restart the latch of U16 runs while the island is held

ARCHITECTURE 15.4 (the table, "Flights in progress"): "U16's timers start at the pilot's resume or at the end of
the grace". `Universe.restarted` (its comment, point 3): "The reconnect grace, the latches of U16 and a pad's
disconnect grace begin at this up-time." So an island held for its pilot after a restart has its throttle
closed by `latchEnd` 10 s (solo) after the restart, at the tick it is held at; a pilot who resumes 12 s after a
rollout finds the engines off, where the acceptance row says "its throttle is where the client left it". In the
slice the client resumes inside the latch and states its levers again. Which of the two sentences holds is not
server-persistence's to choose.

## Item 1, amended by the lead (2026-12-03; built by universe-directory F9 in the commit "universe-directory: (F9) rider (d)")

THE RULE NOW: A PAD IS NOT CLEARED WHILE ITS LAUNCHER STILL THREATENS IT. `padCleared` is said (`UniverseHost.range`)
only when the vehicle is above `pads.clearAltitude` over the pad AND beyond `pads.clearDistance` (`pads.clearOfPad`,
ce8fdc17) AND (above `pads.rangeSafetyAltitude` OR its instantaneous impact point is outside that pad's keep-out:
`pads.threatensPad`). No new number. The safing runs from there, and the next in the queue is seated at its end.

WHY (F8's consequence 1, the hole in the rule of ce8fdc17): with the launch pad counting for range safety once
another vehicle's interval has begun on it, a vertical launcher still below 5 km with its impact point on the pad
was destroyed by the seat of the pilot behind it. A launcher can now meet "another vehicle on its pad" only by
coming back towards it after it was clear.

FOR SERVER-PERSISTENCE: nothing to change on your side (the host says `padCleared`; no member, no message). What
you will see: a vertical launch is on its pad's record some 21 s longer than under ce8fdc17. MEASURED
(`PAD_LAUNCH_REPORT=1 npx vitest run tests/universe/pad-launch.test.ts --disable-console-intercept`, `ka-lae/lc-1`,
full throttle, straight up): `meridian-albatross`, the fleet's slowest launcher (thrust-to-weight 1.289 at
liftoff), has the height and the distance 31.1 s after ignition and IS CLEARED 52.7 s after ignition at 5,011 m;
the next pilot is seated 72.7 s after ignition with the launcher at 10,894 m, untouched. `meridian-lunar`: cleared
52.4 s after its seat, the pad free 73.5 s after the seat with the launcher at 11,405 m (ce8fdc17: 31.1 s and
52.5 s, the launcher at 5,035 m: 35 m above the range's reach). A launcher whose engines fail at its clearance
(apex 7,780 m) falls back with its impact point on the pad, which is another's by then, and is destroyed by the
range at its first look below 5,000 m, each piece once; the vehicle on the pad is not touched.

THE QUEUE'S QUOTE is computed as before (`pads.padPlan`): while the vehicle on the pad is inside its planning
cycle, the end of that cycle (`pads.meanCycle` from its seat) and no sooner than a safing from now; past it, the
end of its booked stay, as `padOccupied` seconds over the plain plan (`stayExtended` once extended); from the
clearance on, the safing's end to the tick, told at once. What the rule changes is WHEN the clearance comes, never
past the booked stay (a vehicle that has not cleared by its stay's end is rolled back, as before). In the flight
above the waiting pilot was told 150 s at the seat and 72.7 s at the clearance, and was seated at 72.7 s. The one
optimistic case is the old one, longer by the same 21 s: a launcher that ignites in the last seconds of its
planning cycle is quoted "a safing from now" while it still has its climb to the range's altitude before it.
