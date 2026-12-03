/**
 * The global setup of a browser run on THE ACTIVATED LAYOUT BEFORE ITS COMMIT (package bodies-activation): the
 * pages are the snapshot of the commit object BA_SERVE_COMMIT names, which tools/bodies/activated-commit.mjs
 * made as HEAD + the activation, on no branch. It goes through the harness's own entry for control runs
 * (`serveRun({ serve: 'head', commit })` of tests/browser/globalSetup.ts: the snapshot of a named commit, a
 * header that says in capitals that the commit is not HEAD); no file of the harness is changed.
 *
 * Before anything is served the object is held to its word: its parent is the commit HEAD names NOW (an object
 * made on an older HEAD is refused: make it again), and it differs from HEAD under data/defs only.
 */
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { serveRun } from '../../../tests/browser/globalSetup';

const repoRoot = path.resolve(import.meta.dirname, '..', '..', '..');
const git = (...argv: string[]): string => execFileSync('git', argv, { cwd: repoRoot, encoding: 'utf8', windowsHide: true, env: { ...process.env, GIT_OPTIONAL_LOCKS: '0' } }).trim();

export default async function activatedSetup(): Promise<() => Promise<void>> {
  const named = process.env['BA_SERVE_COMMIT'];
  if (!named) throw new Error('BA_SERVE_COMMIT names the commit object of the activated layout (node tools/bodies/activated-commit.mjs prints it)');
  const object = git('rev-parse', '--verify', `${named}^{commit}`);
  const head = git('rev-parse', 'HEAD');
  const parent = git('rev-parse', `${object}^`);
  if (parent !== head) throw new Error(`REFUSED: ${object.slice(0, 8)} was made on ${parent.slice(0, 8)} and HEAD is ${head.slice(0, 8)}: make the object again (node tools/bodies/activated-commit.mjs)`);
  const changed = git('diff', '--name-only', head, object).split('\n').filter((l) => l !== '');
  const outside = changed.filter((f) => !f.startsWith('data/defs/'));
  if (changed.length === 0 || outside.length > 0) throw new Error(`REFUSED: ${object.slice(0, 8)} is not HEAD + the activation: ${changed.length} paths differ, ${outside.length} of them outside data/defs (${outside.slice(0, 5).join(', ')})`);
  console.log(`[harness] PAGES SERVED: commit ${object} = ${head} + activation (the Sun-rooted library of 32 bodies in data/defs: ${changed.length} paths under data/defs differ from HEAD; a commit object on no branch, tools/bodies/activated-commit.mjs)`);
  return serveRun({ serve: 'head', commit: object });
}
