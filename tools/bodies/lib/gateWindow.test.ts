/**
 * The window between the green gate and the activation (tools/bodies/lib/gateWindow.mjs): the decision on
 * made-up commit lists, and THE LIST AGAINST THE FILES. The activation stands on the kept green run of an
 * ancestor of HEAD only when every commit since touches nothing that a suite of the gate imports or reads;
 * one such path, a rename across the line or a merge, and it refuses.
 *
 * The first list said "which no suite of the gate imports" of trees that 31 files of the gate's import closure
 * lie in (review 1 of bodies-activation, finding 5). The sentence is held here: the closure is derived from the
 * gate's test files as they stand, and no file of it may lie in an allowed tree.
 */
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { ALLOWED_SINCE_GATE, GATE_SUITES, GATE_WALKS, decideOnCommitsSince, gateImportClosure, gateTestFiles, laterRedRun, parseNameStatusZ, pathAllowedSinceGate, type CommitSince } from './gateWindow.mjs';

const REPO = path.resolve(__dirname, '..', '..', '..');
const commit = (sha: string, changes: CommitSince['changes'], parents = ['p']): CommitSince => ({ sha, subject: `commit ${sha}`, parents, changes });
const M = (path: string): CommitSince['changes'][number] => ({ status: 'M', path });

describe('the window between the green gate and the activation', () => {
  it('the allowed trees, to the letter: docs/ and the four trees no suite of the gate imports, names or walks', () => {
    expect([...ALLOWED_SINCE_GATE]).toEqual(['docs/', 'labs/net/', 'tests/net/', 'tests/unit/server/', 'tests/unit/client/']);
  });

  it('NO FILE THAT A TEST FILE OF THE GATE IMPORTS LIES IN AN ALLOWED TREE (the closure, derived from the files as they stand)', () => {
    const tests = gateTestFiles(REPO);
    expect(tests.length).toBeGreaterThan(200);
    expect(tests).toContain('tools/dev/boundaries.test.ts');
    for (const s of GATE_SUITES) expect(fs.existsSync(path.join(REPO, s)), `the gate's suite ${s}`).toBe(true);
    const closure = gateImportClosure(REPO, tests);
    expect(closure.size).toBeGreaterThan(tests.length + 300);
    expect([...closure].filter((p) => pathAllowedSinceGate(p))).toEqual([]);
    // Why src/net/, deploy/ and tests/unit/net/ are not on the list: the gate's test files import them.
    for (const tree of ['src/net/', 'deploy/', 'tests/unit/net/']) expect([...closure].some((p) => p.startsWith(tree)), `${tree} in the closure`).toBe(true);
    // The made-up commit that the first list accepted (the review's case B) is refused twice over.
    expect(closure.has('deploy/local/bucketStandIn.ts')).toBe(true);
    expect(decideOnCommitsSince([commit('b', [M('deploy/local/bucketStandIn.ts')])], closure).ok).toBe(false);
  });

  it('no allowed tree lies in a tree that a suite of the gate walks (the boundary test reads every file of src/, server/ and bots/)', () => {
    const scan = /const SCAN_ROOTS = \[([^\]]*)\];/.exec(fs.readFileSync(path.join(REPO, 'tools', 'dev', 'boundaries.test.ts'), 'utf8'));
    expect(scan, 'the SCAN_ROOTS line of tools/dev/boundaries.test.ts').not.toBeNull();
    expect(scan![1]!.split(',').map((s) => `${s.trim().replace(/['"]/g, '')}/`)).toEqual([...GATE_WALKS]);
    for (const a of ALLOWED_SINCE_GATE) for (const w of GATE_WALKS) expect(a.startsWith(w), `${a} under ${w}`).toBe(false);
    for (const p of ['server/shard/core.ts', 'src/client/net/netSession.ts', 'src/net/session/client.ts']) expect(pathAllowedSinceGate(p), p).toBe(false);
  });

  it('a path that a suite of the gate imports is refused whatever tree it lies in', () => {
    const reads = new Set(['tests/unit/client/helper.ts']);
    expect(decideOnCommitsSince([commit('c', [M('tests/unit/client/helper.ts')])]).ok).toBe(true);
    const d = decideOnCommitsSince([commit('c', [M('tests/unit/client/helper.ts'), M('docs/a.md')])], reads);
    expect(d.ok).toBe(false);
    expect(d.commits[0]!.forbidden).toEqual(['tests/unit/client/helper.ts']);
    expect(d.refused[0]!.why).toContain('imported by a suite of the gate');
  });

  it('a path is allowed only inside one of those trees', () => {
    for (const p of ['docs/STATUS.md', 'docs/handoff/bodies-activation.md', 'labs/net/main.ts', 'tests/net/client/flights.test.ts', 'tests/unit/server/store.test.ts', 'tests/unit/client/a.test.ts'])
      expect(pathAllowedSinceGate(p), p).toBe(true);
    for (const p of [
      // the trees that left the list on 2026-12-03 (a suite of the gate imports or walks them)
      'server/shard/core.ts', 'src/net/session/client.ts', 'src/client/net/netSession.ts', 'deploy/local/headSnapshot.ts', 'tests/unit/net/b.test.ts',
      // the inputs of the gate's suites
      'src/sim/island.ts', 'src/universe/universe.ts', 'src/session/session.ts', 'src/core/defs/home.ts', 'src/terrain/provider.ts', 'src/render/core/renderer.ts', 'src/map/scene.ts', 'src/ui/hud/hud.ts', 'src/app/game.ts',
      'labs/sky/world.ts', 'labs/integration/main.ts', 'tests/unit/session/viewReference.test.ts', 'tests/unit/fakes/homeByRole.test.ts', 'tests/mission/golden.json', 'tests/universe/pad-launch.test.ts', 'tests/browser/harness.ts',
      'tools/bodies/gate.mjs', 'tools/dev/boundaries.test.ts', 'data/defs/bodies/earth.json', 'data/staged/bodies/io.json', 'package.json', 'package-lock.json', 'vitest.config.ts', 'tsconfig.json', '.gitignore',
      // names that only begin like an allowed tree, or are not paths of the repository
      'docsx/a.md', 'docs', 'labs/network/main.ts', 'labs/net', 'src/netcode/a.ts', 'src/clients/a.ts', 'tests/unit/netcode/a.test.ts', 'tests/unit/serverless/a.test.ts', 'Docs/a.md', 'SERVER/a.ts',
      'docs/../src/sim/a.ts', './docs/a.md', '/docs/a.md', 'docs\\a.md', 'docs//a.md', 'docs/', '',
    ])
      expect(pathAllowedSinceGate(p), p).toBe(false);
  });

  it('no commit since the gate: allowed', () => {
    expect(decideOnCommitsSince([])).toEqual({ ok: true, commits: [], refused: [] });
  });

  it('commits in the allowed trees only: allowed, each listed with its paths', () => {
    const d = decideOnCommitsSince([
      commit('a1', [M('docs/handoff/server-persistence.md'), { status: 'A', path: 'tests/unit/server/idle.test.ts' }]),
      commit('a2', [M('tests/net/client/flights.test.ts'), { status: 'D', path: 'labs/net/old.ts' }]),
      commit('a3', [M('tests/unit/server/store.test.ts'), M('tests/unit/client/a.test.ts')]),
      // a commit that touches nothing
      commit('a4', []),
      // a rename inside the allowed trees, told as a rename and as a deletion with an addition
      commit('a5', [{ status: 'R', from: 'tests/net/a.ts', path: 'tests/net/b.ts' }]),
      commit('a6', [{ status: 'D', path: 'docs/a.md' }, { status: 'A', path: 'labs/net/a.md' }]),
    ]);
    expect(d.ok).toBe(true);
    expect(d.refused).toEqual([]);
    expect(d.commits.map((c) => c.sha)).toEqual(['a1', 'a2', 'a3', 'a4', 'a5', 'a6']);
    expect(d.commits[0]!.paths).toEqual(['docs/handoff/server-persistence.md', 'tests/unit/server/idle.test.ts']);
    expect(d.commits[4]!.paths).toEqual(['tests/net/a.ts', 'tests/net/b.ts']);
    expect(d.commits.every((c) => c.ok && c.forbidden.length === 0 && !c.merge)).toBe(true);
  });

  it('ONE path outside the allowed trees refuses, and names its commit and the path', () => {
    const d = decideOnCommitsSince([commit('a1', [M('docs/STATUS.md')]), commit('b2', [M('tests/net/client/a.test.ts'), M('src/sim/island/wire.ts')]), commit('a3', [M('labs/net/a.ts')])]);
    expect(d.ok).toBe(false);
    expect(d.refused).toHaveLength(1);
    expect(d.refused[0]!.sha).toBe('b2');
    expect(d.refused[0]!.why).toContain('src/sim/island/wire.ts');
    expect(d.commits.find((c) => c.sha === 'b2')!.forbidden).toEqual(['src/sim/island/wire.ts']);
    expect(d.commits.filter((c) => c.ok).map((c) => c.sha)).toEqual(['a1', 'a3']);
    // each kind of input of the gate's suites, alone
    for (const p of ['tools/bodies/activate.mjs', 'data/defs/bodies/earth.json', 'package.json', 'labs/sky/world.ts', 'tests/unit/session/snapshotV2.test.ts', 'tests/mission/golden.json', 'src/universe/sessions.ts', 'server/shard/core.ts', 'src/net/codec/census.ts', 'deploy/packs/sigv4.ts', 'tests/unit/net/helpers/gateway.ts'])
      expect(decideOnCommitsSince([commit('c', [M(p)])]).ok, p).toBe(false);
  });

  it('a rename across the line refuses, in either direction and however it is told', () => {
    // out of an allowed tree into the simulation
    const out = decideOnCommitsSince([commit('r1', [{ status: 'R', from: 'tests/net/clock.ts', path: 'src/sim/clock.ts' }])]);
    expect(out.ok).toBe(false);
    expect(out.commits[0]!.forbidden).toEqual(['src/sim/clock.ts']);
    // out of the simulation into an allowed tree: the file LEFT a tree the suites read
    const into = decideOnCommitsSince([commit('r2', [{ status: 'R', from: 'src/sim/clock.ts', path: 'tests/net/clock.ts' }])]);
    expect(into.ok).toBe(false);
    expect(into.commits[0]!.forbidden).toEqual(['src/sim/clock.ts']);
    // as git tells it with rename detection off: a deletion and an addition
    const plain = decideOnCommitsSince([commit('r3', [{ status: 'D', path: 'tests/net/clock.ts' }, { status: 'A', path: 'src/sim/clock.ts' }])]);
    expect(plain.ok).toBe(false);
    expect(plain.refused[0]!.why).toContain('src/sim/clock.ts');
    // a copy across the line
    expect(decideOnCommitsSince([commit('r4', [{ status: 'C', from: 'docs/a.md', path: 'tools/a.md' }])]).ok).toBe(false);
  });

  it('a merge is refused outright, whatever it touches', () => {
    const d = decideOnCommitsSince([commit('a1', [M('docs/a.md')]), commit('m', [], ['p1', 'p2']), commit('a2', [M('docs/b.md')])]);
    expect(d.ok).toBe(false);
    expect(d.refused).toEqual([{ sha: 'm', why: 'a merge (or a commit without a single parent): refused outright' }]);
    expect(decideOnCommitsSince([commit('m', [M('docs/a.md')], ['p1', 'p2'])]).ok).toBe(false);
    // a commit without a parent is no step from the gate's commit either
    expect(decideOnCommitsSince([commit('root', [M('docs/a.md')], [])]).ok).toBe(false);
  });

  it('reads the entries of git diff-tree --name-status -z, a rename with both its paths', () => {
    expect(parseNameStatusZ('')).toEqual([]);
    expect(parseNameStatusZ('M\0docs/a.md\0A\0server/b c.ts\0D\0src/net/d.ts\0')).toEqual([
      { status: 'M', path: 'docs/a.md' },
      { status: 'A', path: 'server/b c.ts' },
      { status: 'D', path: 'src/net/d.ts' },
    ]);
    expect(parseNameStatusZ('R100\0server/a.ts\0src/sim/a.ts\0M\0docs/a.md\0')).toEqual([
      { status: 'R', from: 'server/a.ts', path: 'src/sim/a.ts' },
      { status: 'M', path: 'docs/a.md' },
    ]);
    expect(() => parseNameStatusZ('docs/a.md\0')).toThrow(/not a name-status entry/);
    expect(() => parseNameStatusZ('R100\0server/a.ts\0')).toThrow(/without its path/);
  });

  it('a later red run with the guard recorded, on the kept commit or on a commit since, takes the green run away', () => {
    const kept = { sha: 'g', at: '2026-12-03T05:58:32.992Z', green: true, guardRecorded: true };
    const later = '2026-12-03T06:30:00.000Z';
    const earlier = '2026-12-03T05:00:00.000Z';
    const red = (sha: string, at: string, guardRecorded = true) => ({ sha, at, green: false, guardRecorded });
    expect(laterRedRun(kept, [], ['c1', 'c2'])).toBeNull();
    expect(laterRedRun(kept, [null], ['c1'])).toBeNull();
    expect(laterRedRun(kept, [red('g', later)], [])!.sha).toBe('g');
    expect(laterRedRun(kept, [red('c2', later)], ['c1', 'c2'])!.sha).toBe('c2');
    // not later, not recorded, of a commit outside the window, or green: nothing is taken away
    expect(laterRedRun(kept, [red('g', earlier)], [])).toBeNull();
    expect(laterRedRun(kept, [red('g', later, false)], [])).toBeNull();
    expect(laterRedRun(kept, [red('x', later)], ['c1'])).toBeNull();
    expect(laterRedRun(kept, [{ sha: 'c1', at: later, green: true, guardRecorded: true }], ['c1'])).toBeNull();
  });
});
