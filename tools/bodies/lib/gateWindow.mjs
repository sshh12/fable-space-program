/**
 * THE WINDOW BETWEEN THE GREEN GATE AND THE ACTIVATION (package bodies-activation; the lead's word of 2026-12-03).
 *
 * The gate of the activation (tools/bodies/gate.mjs --record-guard) takes about twelve minutes and five builders
 * commit in one tree: HEAD moved on during both green runs of 2026-12-03. The activation therefore accepts the
 * KEPT GREEN RUN OF AN ANCESTOR of HEAD when EVERY commit since that ancestor touches ONLY paths of the server's
 * and the client's own trees and of docs/ (`ALLOWED_SINCE_GATE`), which no suite of the gate imports (src/session,
 * src/universe, src/sim and the presentation do not import src/net or src/client: the boundary test holds
 * that). ONE commit since that touches anything else, or a merge, and the activation refuses as before: the
 * gate is then run again on HEAD.
 *
 * The decision is pure (`decideOnCommitsSince`, `laterRedRun`: tools/bodies/lib/gateWindow.test.ts holds it on
 * made-up commit lists); `commitsSince` reads the commits from git, a rename as its two paths.
 */
import { spawnSync } from 'node:child_process';

/**
 * The trees a commit between the green gate's commit and HEAD may touch (each a directory prefix, compared to
 * the letter). THE LEAD'S LIST; it is not widened here: labs/ other than labs/net, src/sim, src/universe,
 * src/session, src/core, src/terrain, src/render, src/map, src/ui, src/app, tests/unit other than the three
 * named, tests/mission, tools/, data/ and the root configuration are inputs of the gate's suites.
 */
export const ALLOWED_SINCE_GATE = Object.freeze(['docs/', 'server/', 'src/net/', 'src/client/', 'deploy/', 'labs/net/', 'tests/net/', 'tests/unit/server/', 'tests/unit/client/', 'tests/unit/net/']);

/** Whether a repository path (as git names it: relative, forward slashes) lies in one of the allowed trees. */
export function pathAllowedSinceGate(p) {
  if (typeof p !== 'string' || p === '' || p.includes('\\') || p.startsWith('/') || p.split('/').some((s) => s === '..' || s === '.' || s === '')) return false;
  return ALLOWED_SINCE_GATE.some((prefix) => p.startsWith(prefix) && p.length > prefix.length);
}

/**
 * The entries of `git diff-tree -r --name-status -z`: `{ status, path }`, and `from` for a rename or a copy
 * (status R or C: two paths follow the status). Throws on text that is not of that form.
 */
export function parseNameStatusZ(text) {
  const fields = text.split('\0');
  if (fields[fields.length - 1] === '') fields.pop();
  const out = [];
  for (let i = 0; i < fields.length; ) {
    const status = fields[i++];
    if (!/^[ACDMRTUXB]\d*$/.test(status)) throw new Error(`not a name-status entry: ${JSON.stringify(status)}`);
    const two = status[0] === 'R' || status[0] === 'C';
    const first = fields[i++];
    const second = two ? fields[i++] : undefined;
    if (first === undefined || (two && second === undefined)) throw new Error(`a name-status entry without its path: ${status}`);
    out.push(two ? { status: status[0], from: first, path: second } : { status: status[0], path: first });
  }
  return out;
}

/**
 * THE DECISION. `commits`: every commit after the gate's commit up to HEAD, each `{ sha, subject, parents,
 * changes }` with `changes` the entries of `parseNameStatusZ` (a rename counts with BOTH its paths, whichever
 * way it is told). Allowed: every commit has exactly one parent and touches only allowed paths. A merge (or a
 * commit without a parent) is refused outright, whatever it touches. Returns the verdict, one line a commit
 * for the print, and what is refused with its reason.
 */
export function decideOnCommitsSince(commits) {
  const rows = commits.map((c) => {
    const paths = [...new Set(c.changes.flatMap((ch) => (ch.from !== undefined ? [ch.from, ch.path] : [ch.path])))];
    const merge = c.parents.length !== 1;
    const forbidden = paths.filter((p) => !pathAllowedSinceGate(p));
    return { sha: c.sha, subject: c.subject, paths, merge, forbidden, ok: !merge && forbidden.length === 0 };
  });
  const refused = rows.filter((r) => !r.ok).map((r) => ({ sha: r.sha, why: r.merge ? 'a merge (or a commit without a single parent): refused outright' : `touches ${r.forbidden.length} path(s) outside the allowed trees: ${r.forbidden.slice(0, 6).join(', ')}${r.forbidden.length > 6 ? ', ...' : ''}` }));
  return { ok: refused.length === 0, commits: rows, refused };
}

/**
 * A run of the gate WITH the guard recorded that was RED, later than the kept green run, on the kept run's
 * commit or on one of the commits since: it takes the green run away. `reds`: stamps `{ sha, at, green,
 * guardRecorded }` (the last stamp and the red runs the gate keeps); returns the one that does, or null.
 */
export function laterRedRun(kept, reds, shasSince) {
  const of = new Set([kept.sha, ...shasSince]);
  return reds.find((r) => r && r.guardRecorded === true && r.green !== true && of.has(r.sha) && String(r.at) > String(kept.at)) ?? null;
}

const git = (repo, argv) => spawnSync('git', argv, { cwd: repo, encoding: 'utf8', maxBuffer: 256 * 1024 * 1024, windowsHide: true, env: { ...process.env, GIT_OPTIONAL_LOCKS: '0' } });

/** Whether commit `a` is `b` or an ancestor of it. */
export function isAncestor(repo, a, b) {
  return git(repo, ['merge-base', '--is-ancestor', a, b]).status === 0;
}

/**
 * Every commit reachable from `head` and not from `ancestor`, oldest first, as `decideOnCommitsSince` takes
 * them. A commit with one parent is read against that parent with rename detection off (a rename is a
 * deletion and an addition: both paths are listed); a merge is listed with no changes (it is refused outright).
 */
export function commitsSince(repo, ancestor, head = 'HEAD') {
  const list = git(repo, ['rev-list', '--parents', `${ancestor}..${head}`]);
  if (list.status !== 0) throw new Error(`git rev-list ${ancestor}..${head}: ${(list.stderr || '').trim()}`);
  const commits = [];
  for (const line of list.stdout.split('\n').filter((l) => l.trim() !== '')) {
    const [sha, ...parents] = line.trim().split(' ');
    const subject = git(repo, ['log', '-1', '--format=%s', sha]).stdout.trim();
    let changes = [];
    if (parents.length === 1) {
      const d = git(repo, ['diff-tree', '-r', '--no-commit-id', '--no-renames', '--name-status', '-z', sha]);
      if (d.status !== 0) throw new Error(`git diff-tree ${sha}: ${(d.stderr || '').trim()}`);
      changes = parseNameStatusZ(d.stdout);
    }
    commits.push({ sha, subject, parents, changes });
  }
  return commits.reverse();
}
