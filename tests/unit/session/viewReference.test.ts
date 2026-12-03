/**
 * The session's snapshots against the wave-3 World's at 200 recorded states (viewReference.ts): every
 * block of every state, numbers by their bits. The blocks of the snapshot are built by src/sim/view since
 * island-core; this is the proof that the move changed nothing a consumer reads.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { beforeAll, describe, expect, it } from 'vitest';
import type { DefLibrary, ScenarioDef } from '@/core/contracts/defs';
import { loadLibrary } from '../sim-world/helpers';
import { driveAll, firstDifference, VIEW_BLOCKS, type ViewBlock, type ViewReference, type ViewSample } from './viewReference';

const file = path.join(path.dirname(fileURLToPath(import.meta.url)), 'viewReference.json');
const reference = JSON.parse(fs.readFileSync(file, 'utf8')) as ViewReference;

/**
 * Blocks that are not compared, with the reason. Empty while the session is the wave-3 World with its
 * algorithms moved; island-core states here what changes by design when the 25 km bubble becomes island
 * formation (debris in another tier: `otherVessels`).
 */
const NOT_COMPARED: readonly ViewBlock[] = [];

/**
 * Blocks of single states that differ from the wave-3 World BY DESIGN, each with the value it has now and the
 * reason. The recording itself is never changed; the comparison is made against the recording with these
 * entries put in, so that every other block of every state is still the wave-3 World's to the bit.
 */
const THREE_PERIODS = 'the three-period encounter search (ARCHITECTURE 8.4; request solar-system-sim-1, item 1): the coast of qa-translunar shows an encounter on a later revolution. Only the patches block; the flight is the same.';
const NINE_RAILS_LEVELS = 'the warp table of nine rails levels (decision 40; MIGRATION_V2 step 4.1c, request solar-system-sim-2): a vessel held on a surface with no node ahead may take the top of the table, which is index 12 at 10,000,000x and was index 10 at 100,000x. Only warp.maxIndex and time.maxRate of the clock block; the clock, the level in use and the flight are the same.';
const APPROACH_IN_ORBIT = "the target read-out inside the target's own sphere (review 1 of solar-system-sim, finding 8, its fix round on the lead's word): in a closed orbit about the targeted Moon readouts.target.closestApproaches names the next periapsis of that orbit, where it was empty. Only that list of the readouts block; the flight is the same.";
const BY_DESIGN: readonly { sample: number; scenario: string; block: ViewBlock; was: string; is: string; why: string }[] = [
  ...(
    [
      [46, 'a20153175071318a', 'c9e92980aa83f4c8'],
      [47, 'f62a753b051ee618', '68d23a78ccc573ed'],
      [48, 'f62a753b051ee618', '68d23a78ccc573ed'],
      [49, 'f62a753b051ee618', '68d23a78ccc573ed'],
      [50, 'f62a753b051ee618', '68d23a78ccc573ed'],
      [51, '15556c1bc42351f1', '41d6f928f2a073f1'],
      [52, 'e24f13767ca9308d', 'da48866581ca388f'],
      [53, 'e24f13767ca9308d', 'da48866581ca388f'],
      [54, 'e24f13767ca9308d', 'da48866581ca388f'],
      [55, 'e24f13767ca9308d', 'da48866581ca388f'],
      [66, '76f27be0f2c97996', 'cf899bd248f122e8'],
      [67, '76f27be0f2c97996', 'cf899bd248f122e8'],
    ] as const
  ).map(([sample, was, is]) => ({ sample, scenario: 'qa-translunar', block: 'patches' as const, was, is, why: THREE_PERIODS })),
  ...(
    [
      [0, 'lunar-direct', 'e01e30e0120f00cc', '0fd028b63c7d69f8'],
      [1, 'lunar-direct', '19867d783a5dcd32', '35c764f0a150d6f7'],
      [2, 'lunar-direct', '607e19d67a2e0ddb', '6f58dcac59d65885'],
      [3, 'lunar-direct', 'bed37541e0b0bce1', '60d4210ad2dd35e5'],
      [4, 'lunar-direct', '589288700fb0cfbd', '943cc60c2ea44081'],
      [112, 'qa-lunar-surface', 'e621f4e5569c56d2', '1bbaf3a7eda03aea'],
    ] as const
  ).map(([sample, scenario, was, is]) => ({ sample, scenario, block: 'clock' as const, was, is, why: NINE_RAILS_LEVELS })),
  ...(
    [
      [68, 'qa-lunar-orbit', '743292e54f9f99f9', '3f346be1100f7933'],
      [69, 'qa-lunar-orbit', '7b9c1513e363f6a8', '248bac0f06d2036f'],
      [70, 'qa-lunar-orbit', '87b848b293cbc917', '65dd1400a9963979'],
      [71, 'qa-lunar-orbit', '464a109d8f0c01e8', '3a835e584ac09951'],
      [72, 'qa-lunar-orbit', '0cb6725762f0a815', 'b0e8d7e9c05e19dd'],
      [73, 'qa-lunar-orbit', 'ce07dbe1ed25bcfe', 'd315ed76424aef7d'],
      [74, 'qa-lunar-orbit', 'f9b6577f32cb8f6d', '53bfe912f52d6ef4'],
      [75, 'qa-lunar-orbit', 'd3ae92b89633606d', 'ba9989aafee4e200'],
      [76, 'qa-lunar-orbit', 'b4eed584d39e7bd5', 'c1a891b420525308'],
      [77, 'qa-lunar-orbit', '7890d39c172de78b', 'ee4ee29fdf6298c8'],
      [90, 'qa-powered-descent', '9c65ccef3bf21963', '5bf38c4ec189b0e8'],
      [91, 'qa-powered-descent', 'b98e0fb179625f9c', '3a0bdb150201bb78'],
      [92, 'qa-powered-descent', 'f6328bc704314095', '9c1fe4f16760da54'],
      [93, 'qa-powered-descent', 'c34cafd58601b732', 'ecadc5b95bd57da3'],
      [94, 'qa-powered-descent', '3f782ee9eb6e48cf', '4c58b98f09b1da96'],
      [95, 'qa-powered-descent', '4e1f76df030063b0', 'e6d3abe807c63d89'],
      [96, 'qa-powered-descent', '23a311fc53b09c97', '84c01a7ea676e35e'],
      [97, 'qa-powered-descent', 'df20ae14b3ef6250', '0d7ee7ef5a389832'],
      [98, 'qa-powered-descent', 'fd018a6bb0b99e20', '624b9e8d8c06ead9'],
      [99, 'qa-powered-descent', '16eb887d8e424f20', '064e6f9744b46264'],
    ] as const
  ).map(([sample, scenario, was, is]) => ({ sample, scenario, block: 'readouts' as const, was, is, why: APPROACH_IN_ORBIT })),
];

/** The recording with the designed differences put in. */
function expected(): ViewSample[] {
  const out = reference.samples.map((s) => ({ ...s, blocks: { ...s.blocks } }));
  for (const d of BY_DESIGN) {
    expect(out[d.sample]!.blocks[d.block], `sample ${d.sample}, ${d.block}: the recording`).toBe(d.was);
    out[d.sample]!.blocks[d.block] = d.is;
  }
  return out;
}

/**
 * The four QA starts that follow the lunar descent, AS THEY WERE WHEN THE RECORDING WAS MADE (frozen copies
 * in viewReference.starts/). The library's files are captures of the mission's flight and were captured
 * again on 2026-11-30, when the attended flight moved from the lunar descent on (the stable-surface
 * read-out, request island-core-5): 88 of the 200 recorded states (samples 112 to 199) start from them.
 * This test compares what the CODE makes of a given start with what the wave-3 World made of it, so it
 * goes on driving the starts of the recording; "the QA scenarios on disk are the captures of this flight"
 * (tests/mission) is the test that holds the library's files to the flight. The recording is untouched.
 */
const RECORDED_STARTS = ['qa-lunar-surface', 'qa-trans-earth', 'qa-entry', 'qa-drogues'] as const;

function withRecordedStarts(defs: DefLibrary): DefLibrary {
  const scenarios: Record<string, ScenarioDef> = { ...defs.scenarios };
  for (const id of RECORDED_STARTS) {
    const frozen = JSON.parse(fs.readFileSync(path.join(path.dirname(file), 'viewReference.starts', `${id}.json`), 'utf8')) as ScenarioDef;
    if (frozen.id !== id) throw new Error(`viewReference.starts/${id}.json is not the scenario "${id}"`);
    scenarios[id] = frozen;
  }
  return { ...defs, scenarios };
}

describe('snapshot reference of the wave-3 World', () => {
  let defs: DefLibrary;
  let got: ViewSample[];
  beforeAll(async () => {
    defs = withRecordedStarts(await loadLibrary());
    got = await driveAll(defs);
  }, 240_000);

  it('the recording holds 200 states, presentation snapshots and several vessels among them', () => {
    expect(reference.samples.length).toBe(200);
    expect(reference.samples.filter((s) => s.kind === 'snapshot').length).toBeGreaterThan(50);
    expect(reference.samples.filter((s) => s.vessels > 1).length).toBeGreaterThan(50);
    for (const s of reference.samples) expect(Object.keys(s.blocks).sort()).toEqual([...VIEW_BLOCKS].sort());
  });

  it('every block of every state equals the recording', () => {
    expect(firstDifference(expected(), got, NOT_COMPARED)).toBeNull();
    // What differs by design does differ from the recording: the patches block of twelve states of one scenario, the
    // clock block of the six states in which a held vessel may take the top of the warp table, the readouts block of
    // the twenty states in a closed orbit about the targeted Moon (its approach list), and nothing else.
    for (const d of BY_DESIGN) expect(reference.samples[d.sample]!.scenario, d.why).toBe(d.scenario);
    expect(BY_DESIGN.map((d) => got[d.sample]!.blocks[d.block] !== reference.samples[d.sample]!.blocks[d.block])).toEqual(BY_DESIGN.map(() => true));
  });

  it('a single changed block is found and named', () => {
    const bent = got.map((s) => ({ ...s, blocks: { ...s.blocks } }));
    bent[137]!.blocks.readouts = '0000000000000000';
    expect(firstDifference(expected(), bent)).toMatch(/sample 137 .*block "readouts" differs/);
  });
});
