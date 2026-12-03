/**
 * The window between the green gate and the activation (tools/bodies/lib/gateWindow.mjs): the decision on
 * made-up commit lists. The activation stands on the kept green run of an ancestor of HEAD only when every
 * commit since touches nothing but the server's and the client's own trees and docs/; one path outside them,
 * a rename across the line or a merge, and it refuses.
 */
import { describe, expect, it } from 'vitest';
import { ALLOWED_SINCE_GATE, decideOnCommitsSince, laterRedRun, parseNameStatusZ, pathAllowedSinceGate, type CommitSince } from './gateWindow.mjs';

const commit = (sha: string, changes: CommitSince['changes'], parents = ['p']): CommitSince => ({ sha, subject: `commit ${sha}`, parents, changes });
const M = (path: string): CommitSince['changes'][number] => ({ status: 'M', path });

describe('the window between the green gate and the activation', () => {
  it('the allowed trees are the lead\'s list, to the letter', () => {
    expect([...ALLOWED_SINCE_GATE]).toEqual(['docs/', 'server/', 'src/net/', 'src/client/', 'deploy/', 'labs/net/', 'tests/net/', 'tests/unit/server/', 'tests/unit/client/', 'tests/unit/net/']);
  });

  it('a path is allowed only inside one of those trees', () => {
    for (const p of ['docs/STATUS.md', 'docs/handoff/bodies-activation.md', 'server/shard/core.ts', 'src/net/session/client.ts', 'src/client/net/netSession.ts', 'deploy/local/headSnapshot.ts', 'labs/net/main.ts', 'tests/net/client/flights.test.ts', 'tests/unit/server/store.test.ts', 'tests/unit/client/a.test.ts', 'tests/unit/net/b.test.ts'])
      expect(pathAllowedSinceGate(p), p).toBe(true);
    for (const p of [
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
      commit('a1', [M('docs/handoff/server-persistence.md'), { status: 'A', path: 'server/shard/idle.ts' }]),
      commit('a2', [M('src/client/net/netSession.ts'), M('tests/net/client/flights.test.ts'), { status: 'D', path: 'labs/net/old.ts' }]),
      commit('a3', [M('src/net/session/client.ts'), M('deploy/local/stack.ts'), M('tests/unit/server/store.test.ts'), M('tests/unit/client/a.test.ts'), M('tests/unit/net/b.test.ts')]),
      // a commit that touches nothing
      commit('a4', []),
      // a rename inside the allowed trees, told as a rename and as a deletion with an addition
      commit('a5', [{ status: 'R', from: 'server/a.ts', path: 'server/b.ts' }]),
      commit('a6', [{ status: 'D', path: 'docs/a.md' }, { status: 'A', path: 'deploy/a.md' }]),
    ]);
    expect(d.ok).toBe(true);
    expect(d.refused).toEqual([]);
    expect(d.commits.map((c) => c.sha)).toEqual(['a1', 'a2', 'a3', 'a4', 'a5', 'a6']);
    expect(d.commits[0]!.paths).toEqual(['docs/handoff/server-persistence.md', 'server/shard/idle.ts']);
    expect(d.commits[4]!.paths).toEqual(['server/a.ts', 'server/b.ts']);
    expect(d.commits.every((c) => c.ok && c.forbidden.length === 0 && !c.merge)).toBe(true);
  });

  it('ONE path outside the allowed trees refuses, and names its commit and the path', () => {
    const d = decideOnCommitsSince([commit('a1', [M('docs/STATUS.md')]), commit('b2', [M('server/shard/core.ts'), M('src/sim/island/wire.ts')]), commit('a3', [M('deploy/a.ts')])]);
    expect(d.ok).toBe(false);
    expect(d.refused).toHaveLength(1);
    expect(d.refused[0]!.sha).toBe('b2');
    expect(d.refused[0]!.why).toContain('src/sim/island/wire.ts');
    expect(d.commits.find((c) => c.sha === 'b2')!.forbidden).toEqual(['src/sim/island/wire.ts']);
    expect(d.commits.filter((c) => c.ok).map((c) => c.sha)).toEqual(['a1', 'a3']);
    // each kind of input of the gate's suites, alone
    for (const p of ['tools/bodies/activate.mjs', 'data/defs/bodies/earth.json', 'package.json', 'labs/sky/world.ts', 'tests/unit/session/snapshotV2.test.ts', 'tests/mission/golden.json', 'src/universe/sessions.ts'])
      expect(decideOnCommitsSince([commit('c', [M(p)])]).ok, p).toBe(false);
  });

  it('a rename across the line refuses, in either direction and however it is told', () => {
    // out of an allowed tree into the simulation
    const out = decideOnCommitsSince([commit('r1', [{ status: 'R', from: 'server/shard/clock.ts', path: 'src/sim/clock.ts' }])]);
    expect(out.ok).toBe(false);
    expect(out.commits[0]!.forbidden).toEqual(['src/sim/clock.ts']);
    // out of the simulation into an allowed tree: the file LEFT a tree the suites read
    const into = decideOnCommitsSince([commit('r2', [{ status: 'R', from: 'src/sim/clock.ts', path: 'server/shard/clock.ts' }])]);
    expect(into.ok).toBe(false);
    expect(into.commits[0]!.forbidden).toEqual(['src/sim/clock.ts']);
    // as git tells it with rename detection off: a deletion and an addition
    const plain = decideOnCommitsSince([commit('r3', [{ status: 'D', path: 'server/shard/clock.ts' }, { status: 'A', path: 'src/sim/clock.ts' }])]);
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
