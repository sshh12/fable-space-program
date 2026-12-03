#!/usr/bin/env node
/**
 * A browser batch on THE ACTIVATED LAYOUT BEFORE ITS COMMIT (package bodies-activation), for one hold of the GPU
 * slot:
 *
 *   node tools/dev/heavy.mjs --class=gpu -- node tools/bodies/browser/batch.mjs <name> <spec> [<spec> ...] [--project=<functional|perf>] [--grep=<text>] [--head-too]
 *
 * Step 0, INSIDE THE SLOT: the commit object of HEAD + the activation (tools/bodies/activated-commit.mjs), so
 * the object is of the HEAD the batch starts on whatever anybody commits while it waited for its slot. Then the
 * specs on the object's pages (tools/bodies/browser/pw.activated.config.ts, BA_SERVE_COMMIT); with --head-too
 * the same specs on HEAD's own pages afterwards, as the control. Environment switches of a gate (BASELINE_...,
 * BUDGET_COMPARE) are passed through from the command's own environment.
 *
 * The logs go to out/scratch/bodies-activation/<name>/ (object.log, activated.log, head.log); one line a step
 * is printed. Keep a batch under 45 minutes from its START (it may wait long for the slot before that), and
 * name single cases with --grep: a whole spec can take a quarter of an hour.
 */
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const repo = path.resolve(import.meta.dirname, '..', '..', '..');
const [name, ...rest] = process.argv.slice(2);
const specs = rest.filter((a) => !a.startsWith('--'));
if (!name || name.startsWith('--') || specs.length === 0) throw new Error('usage: batch.mjs <name> <spec> [<spec> ...] [--project=<p>] [--grep=<text>] [--head-too]');
const project = rest.find((a) => a.startsWith('--project='))?.slice('--project='.length) ?? 'functional';
const grep = rest.find((a) => a.startsWith('--grep='))?.slice('--grep='.length);
const out = path.join(repo, 'out', 'scratch', 'bodies-activation', name);
fs.mkdirSync(out, { recursive: true });

/** Run one step; its whole output goes to <name>/<label>.log. (npx needs the shell on Windows; node does not, and its path may hold a space.) */
const run = (label, cmd, args, env = {}) => {
  const t0 = Date.now();
  const r = spawnSync(cmd, args, { cwd: repo, encoding: 'utf8', maxBuffer: 512 * 1024 * 1024, shell: cmd === 'npx' && process.platform === 'win32', env: { ...process.env, ...env } });
  const text = `${r.stdout ?? ''}${r.stderr ?? ''}`;
  fs.writeFileSync(path.join(out, `${label}.log`), text);
  console.log(`[batch] ${label}: exit ${r.status} in ${((Date.now() - t0) / 1000).toFixed(0)} s`);
  return { code: r.status ?? 1, text };
};

const made = run('object', process.execPath, [path.join(repo, 'tools', 'bodies', 'activated-commit.mjs')]);
const line = made.text.split('\n').find((l) => l.startsWith('ACTIVATED-COMMIT '));
if (!line) {
  console.log(made.text.trim().split('\n').slice(-20).join('\n'));
  process.exit(1);
}
console.log(`[batch] ${line}`);
const object = line.split(' ')[1];
const tail = [...specs, `--project=${project}`, ...(grep ? ['-g', `"${grep}"`] : [])];
const activated = run('activated', 'npx', ['playwright', 'test', '-c', 'tools/bodies/browser/pw.activated.config.ts', ...tail], { BA_SERVE_COMMIT: object });
const head = rest.includes('--head-too') ? run('head', 'npx', ['playwright', 'test', ...tail]) : null;
process.exit(activated.code !== 0 || (head !== null && head.code !== 0) ? 1 : 0);
