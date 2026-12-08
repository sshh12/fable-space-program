/**
 * The recorded files that later packages are judged against, pinned by content (MIGRATION_V2 principle 4:
 * a recording is made once). A package that changes the simulation proves itself against these files; a
 * file that changed with the package proves nothing. ONLY THE LEAD RE-RECORDS: a deliberate change of the
 * flight (a lead decision) re-records the file and replaces its hash here, in one commit that says why.
 *
 *   tests/mission/trajectory-guard.json            the mission's attended craft, its first debris and the clamps
 *   tests/unit/sim-vessel/trajectory-fixtures/*    the six flights of the per-vessel step
 *   tests/mission/reference-v1-aligned.json        the ascent of the v1 clock from the tick-aligned start
 *   tests/mission/controls-v1.json                 four flights of the unmodified v1 code with shifted starts
 *   tests/mission/baseline-v1.json                 the mission record of the v1 code: the reference of the ENVELOPE
 *   tests/unit/sim-vessel/corpus/*.bin             vessel blobs as earlier builds wrote them (only ever added)
 *   src/sim/vessel/migrations/legacyV3.ts          the fingerprints and vehicle hashes of codec versions 1 to 3
 *                                                  against today's kind, recorded at the version 4 step
 *
 * Not pinned, on purpose: tests/mission/golden.json (re-baselined behind a guard at the steps MIGRATION_V2
 * principle 5 names) and the terrain guard's two files (the lead re-records them when pads are added; they
 * are in the lead's path and their own test compares them with the tiles).
 *
 * Text files are hashed with LF line endings (what the repository stores), blobs as their bytes. A blob in
 * the corpus that has no pin fails as well: adding one is adding a pin.
 *
 * Last recorded: the trajectory guard with the tick-pure rule (lead decision D1 of the sim-core-v2 review);
 * the corpus gained its version 3 blobs in the same change. The six fixtures, the reference and the
 * controls are as first recorded. The mission baseline was pinned by the lead at the review of this file
 * (2026-11-12), as recorded in 431930f. The tighten step after sub-wave 3.2 (2026-11-24, codec version 4)
 * ADDED the six version 4 blobs of the corpus and the table of the version 3 hashes; no pin was replaced.
 * The trajectory guard was re-recorded WHOLE on 2026-11-30 by the lead's records agent (request
 * island-core-6: the attended craft at 400 sample ticks chosen again, the clamps, 9 fates, 3 survivors),
 * because island-core's tiers move the unattended pieces (the Reduced tier flies debris from the top of the
 * air and a Reduced piece re-joins only on the state of the tick: the Heron ascent stage burns up whole and
 * the Lyra-A engine's row is gone) and because the scripted pilot flies its lunar descent on the
 * stable-surface read-out (the lead's decisions on island-core-5: another flight from the lunar descent on);
 * golden d534fd6218d2189d, 596,915 steps.
 */
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');

/** SHA-256 of every pinned file, by its path from the repository root. */
export const GUARD_PINS: Readonly<Record<string, string>> = {
  'tests/mission/trajectory-guard.json': '86b9d81bece46de0f760c90ae9455eb3c3a055b4716dae0bad299980b60b0569',
  'tests/mission/reference-v1-aligned.json': 'b6a5e00d809f679d7018eec875bfcb5f60dff7be2057847acdb7dad770a5e640',
  'tests/mission/controls-v1.json': '7582dcb1408e410a1e11b297a10aeef5effda965f27eb5ad9cc69885107ce49f',
  'tests/mission/baseline-v1.json': '4e77752a47a08e743e39e6592c13d2ee671a3968ae4f69156461ce383b342932',
  'tests/unit/sim-vessel/corpus/capsule-peak-heating.v4.bin': 'c007e7b9b7e041fb9ec2b66e6255d0cf759daa7fe1820939982b51f93a74d59e',
  'tests/unit/sim-vessel/corpus/coasting.v4.bin': '30a7dcb7ee78d786f659c8e842a4c1ce4e71ccd01bbce78617d161f66c182347',
  'tests/unit/sim-vessel/corpus/lander-touchdown-150.v4.bin': 'ea2f4df008be1765d53ac55023aeb1ff4ec3d15e4415872a2f859795e367d725',
  'tests/unit/sim-vessel/corpus/lander-touchdown-60.v4.bin': '35f7f523ffe3ed55a6885d3676790e8ac7107bd5c760acbe096a2edb0b4db611',
  'tests/unit/sim-vessel/corpus/stack-ascent.v4.bin': '68f0c5d3214d1da0ac1eec67a37c2a401f2fbcd3d9eb9ea57a0154c2dc7e901e',
  'tests/unit/sim-vessel/corpus/stack-mid-staging.v4.bin': '29d4af766c4cb8dd8a8c91936e5645ffc2fbecabc1fb4a6eb3984a34abab5443',
  'src/sim/vessel/migrations/legacyV3.ts': '365453d0cac7f3745574299e1b5b4ac76e58681b846e7636e121f83fb11d4e6e',
  'tests/unit/sim-vessel/trajectory-fixtures/ascent.json': 'e2139f9227cf88f0abc949867155d604277511f77844eb9c86fa481abf292f25',
  'tests/unit/sim-vessel/trajectory-fixtures/entry.json': 'cd8934642aa3f2d4d2115e9b129f84e820f6615f27625c5b40a8ecbcb5152634',
  'tests/unit/sim-vessel/trajectory-fixtures/lunar-ascent.json': '35763b3cbb4b7afa6d95916020a750a9f9b677f442cec9114fc8b58e2ff7f4d9',
  'tests/unit/sim-vessel/trajectory-fixtures/splashdown.json': '53dc737898fa53cab6cc2345c94daa815502c4d8ee181ddd6cb3576192230698',
  'tests/unit/sim-vessel/trajectory-fixtures/staging.json': '017bf6db06ea208bc8e3c7a130e5c0559da6d711f369a6bec9ea8133ccee313b',
  'tests/unit/sim-vessel/trajectory-fixtures/touchdown.json': '81540f73c79fc235a4b7e5d7301ed5ced2b20622d959a6831779d8de5ca0957f',
  'tests/unit/sim-vessel/corpus/capsule-peak-heating.v1.bin': '83022f8d7a4f1749464f78624f9cd54f15e850856178c3ce24501f9784755f48',
  'tests/unit/sim-vessel/corpus/capsule-peak-heating.v2.bin': 'd2932388115ecd37866e69415b1339081076502ac8aacaba85a3c2749767f304',
  'tests/unit/sim-vessel/corpus/capsule-peak-heating.v3.bin': '8b44766015837961dee92c263d47b8fb4047fef728644c09d0efcc737d47cf37',
  'tests/unit/sim-vessel/corpus/coasting.v1.bin': 'f5cd908fbd11b6bb66b87fa4a126d07608bed64eb1d39421039d7c2991fdaed1',
  'tests/unit/sim-vessel/corpus/coasting.v2.bin': 'b72bf0ea277816757fe5a1b812e49bc2557166274a49851f72fe7d0bc4c99cd2',
  'tests/unit/sim-vessel/corpus/coasting.v3.bin': 'f6a39631f8524112a6257084bfdcb3e4072bed79b743543be21b68baf49d255c',
  'tests/unit/sim-vessel/corpus/lander-touchdown-150.v1.bin': 'bb480375761aa6318bcef526d46afb7aecb2dcd7e802cfbb2acff06ad8f3684f',
  'tests/unit/sim-vessel/corpus/lander-touchdown-150.v2.bin': 'beb214252098c33fe88e13c6ff785f1068899e3ba8f755e50e503a0544718868',
  'tests/unit/sim-vessel/corpus/lander-touchdown-150.v3.bin': 'b9beb0d13210714e6fa01820c38e743671c86cf6e874462f346747c0a5fb6d6f',
  'tests/unit/sim-vessel/corpus/lander-touchdown-60.v1.bin': 'b28b90586dd0bc941b5d6e80834e1e3a65954e0609e2b0c6de18c899624b1d44',
  'tests/unit/sim-vessel/corpus/lander-touchdown-60.v2.bin': 'dc3d961c109ab851dcfb0fe9048e030c7dd333c68ecb241cd549d15f6da295a9',
  'tests/unit/sim-vessel/corpus/lander-touchdown-60.v3.bin': 'd7a3ac91ccce4f9d709a454c70b8756c9af7275ed83c499479dc072593f5baee',
  'tests/unit/sim-vessel/corpus/stack-ascent.v1.bin': 'd81a6ccea070dccba3c55f378d99d79ea7a843dc4629c923c75668cf8698c4db',
  'tests/unit/sim-vessel/corpus/stack-ascent.v2.bin': 'fa94aa922cc168e05ff3a830c81ae332782ffa79cd2487aa814c90f1c007fa89',
  'tests/unit/sim-vessel/corpus/stack-ascent.v3.bin': '3570f2da0668d184f7253ba8439822a3269fa00932d3c669313194feb953b604',
  'tests/unit/sim-vessel/corpus/stack-mid-staging.v1.bin': 'edf5e8457535044ea3238d503f8c0840544983b2d819259ab90ec630e5733376',
  'tests/unit/sim-vessel/corpus/stack-mid-staging.v2.bin': 'b9b866428997defc648362959e50bc78dccd48b74fa7034327f06aaf53e0aa56',
  'tests/unit/sim-vessel/corpus/stack-mid-staging.v3.bin': 'e8a774a961d4bf587650bbe298d5252bf941982efb9708ceab8cec08ddf6a4e7',
  // fleet-data: one blob of every vehicle of the fleet (tests/unit/sim-vessel/corpus/fleetScenes.ts), added.
  // (Re-recorded with solstice-kestrel's pad blob below: the lead's word of 2026-12-08.)
  'tests/unit/sim-vessel/corpus/fleet-orbit-kestrel-lf.v4.bin': 'b0fac3eca13482d5d524614c2558e0a5470c1cbf6bfd173ea694a414d3fb5e99',
  'tests/unit/sim-vessel/corpus/fleet-orbit-pelican.v4.bin': '3cce8226dfef90f650d5e3c3d631aca42f59feb8d0471f4f34604c31ca5ef053',
  'tests/unit/sim-vessel/corpus/fleet-pad-azimuth-pathfinder.v4.bin': '14ea395db3007b4d8d406ea304db64a7af2e199ee5f0df646b9d7ed84111ce36',
  'tests/unit/sim-vessel/corpus/fleet-pad-meridian-albatross.v4.bin': 'c90b8e8678a723d634a9b075bc4c2e5cfd8d10e6a5619a6378e05bfeadf77dd9',
  'tests/unit/sim-vessel/corpus/fleet-pad-meridian-egret.v4.bin': '9f392f3bc7b9593a49eb4ea1dc23ed6010190777406dac4df37b65dd89fed079',
  'tests/unit/sim-vessel/corpus/fleet-pad-meridian-pelican-heavy.v4.bin': 'dd039ad5ad95c2c2d6e3955d5599850b4178d490391cc1ba1b76efaf70ccaa23',
  'tests/unit/sim-vessel/corpus/fleet-pad-solstice-atoll.v4.bin': '9ba56a9bf8f66df92094e7e8dbd4a47210ebb4055a1551d9c7e229c333556970',
  // fleet-pads builder 3, the lead's word of 2026-12-08 (request fleet-data-9 (a)): solstice-kestrel was neither
  // presentable nor flyable before 2026-12-07 and no saved state of it exists, so its pad blob is re-recorded under
  // its tower `kestrel-les-lf` (corpus/record.ts on an export of HEAD with the part laid over it).
  'tests/unit/sim-vessel/corpus/fleet-pad-solstice-kestrel.v4.bin': 'f62a44365f3c2e8e845a76a42c41b4f7a427af7c0ed1bacf08a8a65cba3d3636',
  'tests/unit/sim-vessel/corpus/fleet-pad-solstice-pelican.v4.bin': 'edf274763eaaaf287d857fdbde217adbf51e52e31ae3be0a5b87006ba73108a8',
  // Vessel codec version 5 (contact-docking builder 16, 2026-12-08, the lead's order: the ended ids, way 2): the blobs of
  // version 5 of every scene, and the new scene 'coasting-ended' (a vessel that keeps ended ids), ADDED from the export of
  // d4ae7194 (the commit that raised the version); no pin was replaced.
  'tests/unit/sim-vessel/corpus/capsule-peak-heating.v5.bin': '9f7ba88044c80bc2303aad9b539d1d08edf26e309527ae320e1a4cbed82af018',
  'tests/unit/sim-vessel/corpus/coasting-ended.v5.bin': 'eddbad455427b1dfc4559d5aeffbd9e9ecf3b68280ad857001fcc1d10cca7c2f',
  'tests/unit/sim-vessel/corpus/coasting.v5.bin': 'a3618b9a2d9b797e42de96753f2378010ba90b56d9fef206734f591b0d0afa31',
  'tests/unit/sim-vessel/corpus/fleet-orbit-kestrel-lf.v5.bin': '562294471516d8affae57db97d93dc308eda3f18ec2f55f1b0a14ec44dc1a1dc',
  'tests/unit/sim-vessel/corpus/fleet-orbit-pelican.v5.bin': '67ef78e4dac4372b63f099d1073cf6ef711b4c4ec530b58212209cf2f7249f81',
  'tests/unit/sim-vessel/corpus/fleet-pad-azimuth-pathfinder.v5.bin': '8c1f273896fcba3bd6eb60dea0dff09074c82bfac2611511a5181d0eb061f6e4',
  'tests/unit/sim-vessel/corpus/fleet-pad-meridian-albatross.v5.bin': 'a39be041231a0107e6ad5ac037d796e313354d4412e0522a4325e14307afcb7c',
  'tests/unit/sim-vessel/corpus/fleet-pad-meridian-egret.v5.bin': '80b0deb6626c56acfe38dcd383b79cc1e628904513127fd98e058a6e579877c8',
  'tests/unit/sim-vessel/corpus/fleet-pad-meridian-pelican-heavy.v5.bin': '2d331a7439f73a7f81578b6c67c7dcf83031f0802d32de921abe83a32ee178d6',
  'tests/unit/sim-vessel/corpus/fleet-pad-solstice-atoll.v5.bin': 'b8f1eee9950c626bc7b2be88551b5746e34b1d53aa7c27a03dace6b5d50e3f75',
  'tests/unit/sim-vessel/corpus/fleet-pad-solstice-kestrel.v5.bin': 'b4d0dc5c28268a385585723088a19aff5d089141c1ab2e8e9745cf96701cf98f',
  'tests/unit/sim-vessel/corpus/fleet-pad-solstice-pelican.v5.bin': '1657fd4388fbe83bfd170cac5076a571233d7c5bb15e776c192d66da22dd57f2',
  'tests/unit/sim-vessel/corpus/lander-touchdown-150.v5.bin': '3e6597762a3fa8318dee8b5077f429852bfc9617384e755d6caf2a32f94e6cb6',
  'tests/unit/sim-vessel/corpus/lander-touchdown-60.v5.bin': '3a4ae377e5570955bb3f74e826b18dacaf5c76b7bacb7eff0e4c707393d446a7',
  'tests/unit/sim-vessel/corpus/stack-ascent.v5.bin': '81831db91959e2673b7c4f9c44ae701db28a4bd4ed622cf511de5554bcf13148',
  'tests/unit/sim-vessel/corpus/stack-mid-staging.v5.bin': '50b225e64acb2371a271d62ae55d57b00147718507c8c3c19b8f46bee18d4d85',
  // Vessel codec version 6 (contact-docking builder 22, request contact-docking-14: the identity block), written from the
  // export of 02b03479; 'coasting-welded' states an origin, a count and a solo id. None of the pins above replaced.
  'tests/unit/sim-vessel/corpus/capsule-peak-heating.v6.bin': '5dff03ea5fd2b8e4861a8bca636ee5ebe1e0af3aad98b823482ec5083835464c',
  'tests/unit/sim-vessel/corpus/coasting-ended.v6.bin': '6333a64256c913afaf5e27753e8bdc90b2e5849ff62d4367c8c599122b937bbe',
  'tests/unit/sim-vessel/corpus/coasting-welded.v6.bin': '707dca8683bd8eac53d651da4b54938cdc4ac30101cb924c0a32320637fa1e18',
  'tests/unit/sim-vessel/corpus/coasting.v6.bin': '5757d5b01edd068d388bd38d66d762aff2cba9cc374b1b5b5a668626fdb76c07',
  'tests/unit/sim-vessel/corpus/fleet-orbit-kestrel-lf.v6.bin': '9cc6cc3ba824f32cc985edd333eaff4cf31e4f883d4109e20071470511c78cd7',
  'tests/unit/sim-vessel/corpus/fleet-orbit-pelican.v6.bin': '63d8bc2e81f09b375bd5cc0db4ad4ca846ea179ef45a10a24e0dd2b724998efe',
  'tests/unit/sim-vessel/corpus/fleet-pad-azimuth-pathfinder.v6.bin': 'b5beb116c744747fa0d87d9abfcabf68d9a08c25941d305d0638360f279b533d',
  'tests/unit/sim-vessel/corpus/fleet-pad-meridian-albatross.v6.bin': '860f9c8626aa14958234454d01b3ebaa9d24938c63be867fa04cdf9b1938c03e',
  'tests/unit/sim-vessel/corpus/fleet-pad-meridian-egret.v6.bin': '0d6a24e947d5802e7e36df25e0bc472c80b7462f5e75eeb3c84770ef5319a269',
  'tests/unit/sim-vessel/corpus/fleet-pad-meridian-pelican-heavy.v6.bin': '1039e6f7fb559db3c646186e4540c15579e1b0fd8d0fb814cde9b87d8f87c6c1',
  'tests/unit/sim-vessel/corpus/fleet-pad-solstice-atoll.v6.bin': 'a3d920b508dcdfacbf7d579d3414ca4c51443902c5382dab5aef64ffdf7d7c5f',
  'tests/unit/sim-vessel/corpus/fleet-pad-solstice-kestrel.v6.bin': '27cf6ca9abc8e73c5ef6f581738016762decd81c8e07ea64efa9f59d76e6e804',
  'tests/unit/sim-vessel/corpus/fleet-pad-solstice-pelican.v6.bin': '7fbf9499036d36a9a9597e73be6fd984dc946df5102c8035c1bd30c4ea836a02',
  'tests/unit/sim-vessel/corpus/lander-touchdown-150.v6.bin': 'e58b9805dc3e348742978b88d5e14e0fa49b1ff4251cb791a6f121901ee22e52',
  'tests/unit/sim-vessel/corpus/lander-touchdown-60.v6.bin': 'a102f6eaeef67a6a0a9b3fb9072e9158bad93121998ed6789ff2b5bb2b5ce14a',
  'tests/unit/sim-vessel/corpus/stack-ascent.v6.bin': 'c3e9858669dda4c035f5a6d5de2df38dc4fc7f04b98a03776ba3f2fdb015556b',
  'tests/unit/sim-vessel/corpus/stack-mid-staging.v6.bin': 'a944d600a0440fe1d21d32f579c8d25b8d2368418a06ffdc2b391ddb9885a004',
};

const WHO =
  'only the lead re-records a pinned file (tools/dev/guard-pins.test.ts): if the flight was meant to change, ask for the decision; if it was not, the change is the defect';

/** The pin of a file as it is on disk: SHA-256 of its bytes, a text file with LF line endings. */
export function pinOf(file: string): string {
  const bytes = fs.readFileSync(path.join(repoRoot, file));
  const content = file.endsWith('.bin') ? bytes : Buffer.from(bytes.toString('utf8').replace(/\r\n/g, '\n'), 'utf8');
  return createHash('sha256').update(content).digest('hex');
}

describe('recorded files are what was recorded', () => {
  it('every pinned file is there and has its recorded content', () => {
    const problems: string[] = [];
    for (const [file, pin] of Object.entries(GUARD_PINS)) {
      if (!fs.existsSync(path.join(repoRoot, file))) problems.push(`${file}: missing`);
      else if (pinOf(file) !== pin) problems.push(`${file}: its content is not the recorded one`);
    }
    expect(problems, WHO).toEqual([]);
  });

  it('the guard, the six fixtures, the reference, the controls and every blob of the corpus are pinned', () => {
    const pinned = Object.keys(GUARD_PINS);
    for (const file of ['tests/mission/trajectory-guard.json', 'tests/mission/reference-v1-aligned.json', 'tests/mission/controls-v1.json', 'tests/mission/baseline-v1.json']) expect(pinned).toContain(file);
    const fixtures = fs.readdirSync(path.join(repoRoot, 'tests/unit/sim-vessel/trajectory-fixtures')).filter((f) => f.endsWith('.json'));
    expect(fixtures).toHaveLength(6);
    for (const f of fixtures) expect(pinned, WHO).toContain(`tests/unit/sim-vessel/trajectory-fixtures/${f}`);
    const blobs = fs.readdirSync(path.join(repoRoot, 'tests/unit/sim-vessel/corpus')).filter((f) => f.endsWith('.bin'));
    expect(blobs.length).toBeGreaterThanOrEqual(24);
    expect(pinned, WHO).toContain('src/sim/vessel/migrations/legacyV3.ts');
    for (const f of blobs) expect(pinned, `a blob without a pin: ${WHO}`).toContain(`tests/unit/sim-vessel/corpus/${f}`);
  });

  it('a pin is of the content with LF line endings: the same on every checkout', () => {
    const file = 'tests/mission/controls-v1.json';
    const text = fs.readFileSync(path.join(repoRoot, file), 'utf8');
    expect(pinOf(file)).toBe(createHash('sha256').update(Buffer.from(text.replace(/\r\n/g, '\n'), 'utf8')).digest('hex'));
    expect(pinOf(file)).toBe(GUARD_PINS[file]);
    // A change of one character is another pin.
    expect(createHash('sha256').update(Buffer.from(`${text} `, 'utf8')).digest('hex')).not.toBe(GUARD_PINS[file]);
  });
});
