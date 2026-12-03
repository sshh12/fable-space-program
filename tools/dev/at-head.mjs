#!/usr/bin/env node
/**
 * Run a command on an EXPORT OF THE LATEST COMMIT instead of the working tree.
 *
 *   node tools/dev/heavy.mjs --class=cpu -- node tools/dev/at-head.mjs -- npx vitest run tests/unit/client
 *   node tools/dev/at-head.mjs --commit=<sha> -- npx vitest run tests/unit/server
 *
 * Why: one working tree is shared by several builders, and a test runner reads the working tree as it
 * stands - another builder's uncommitted edit of a file your suite loads makes your run mean nothing
 * (the browser harness and the local stack already serve a snapshot of HEAD for this reason). A run
 * through this tool reads ONLY committed files: `git archive <commit>` into
 * out/scratch/at-head/<sha>/tree, with directory junctions for the git-ignored data a suite may need
 * (data/tiles, data/sky, data/packs, ... as far as they exist beside the working tree). node_modules is
 * found through the parent directories. What the command writes (out/, test-results/) lands in the
 * export, not in the working tree.
 *
 * It prints one header line naming the commit and, when the working tree differs from it, how many
 * tracked files are modified there and so NOT what the command sees. Exit code: the command's.
 */
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const argv = process.argv.slice(2);
const split = argv.indexOf('--');
if (split < 0 || split === argv.length - 1) {
  console.error('usage: node tools/dev/at-head.mjs [--commit=<sha>] -- <command> [args...]');
  process.exit(2);
}
const own = argv.slice(0, split);
const command = argv.slice(split + 1);
const wanted = own.find((a) => a.startsWith('--commit='))?.slice('--commit='.length) ?? 'HEAD';

const git = (args, opts = {}) => spawnSync('git', args, { cwd: ROOT, encoding: 'utf8', maxBuffer: 1 << 30, ...opts });
const rev = git(['rev-parse', '--verify', `${wanted}^{commit}`]);
if (rev.status !== 0) {
  console.error(`at-head: ${wanted} names no commit`);
  process.exit(2);
}
const sha = rev.stdout.trim();
const base = path.join(ROOT, 'out', 'scratch', 'at-head');
const tree = path.join(base, sha.slice(0, 12), 'tree');

/** The git-ignored data directories a suite may read, taken from .gitignore (`data/<name>/`). */
function ignoredDataDirs() {
  const lines = fs.readFileSync(path.join(ROOT, '.gitignore'), 'utf8').split(/\r?\n/);
  return lines.map((l) => /^data\/([A-Za-z0-9_-]+)\/$/.exec(l.trim())?.[1]).filter((n) => n && fs.existsSync(path.join(ROOT, 'data', n)));
}

if (!fs.existsSync(path.join(tree, 'package.json'))) {
  // Exports older than twelve hours go first (best effort: a file another process holds stays, and is
  // harmless). A younger export may be the tree a job of another builder is running in: never touched
  // (request home-by-role-8: the first form kept the two newest and deleted the rest under running jobs).
  if (fs.existsSync(base)) {
    const cutoff = Date.now() - 12 * 3600 * 1000;
    const old = fs.readdirSync(base).map((n) => ({ n, t: fs.statSync(path.join(base, n)).mtimeMs })).filter((e) => e.t < cutoff);
    for (const { n } of old) {
      try {
        for (const d of ignoredDataDirs()) fs.rmSync(path.join(base, n, 'tree', 'data', d), { force: true, recursive: false });
      } catch { /* a junction that is already gone */ }
      try {
        fs.rmSync(path.join(base, n), { recursive: true, force: true });
      } catch { /* held by another run */ }
    }
  }
  fs.mkdirSync(tree, { recursive: true });
  const tarFile = path.join(base, `${sha.slice(0, 12)}.tar`);
  const archive = git(['archive', '--format=tar', `--output=${tarFile}`, sha]);
  if (archive.status !== 0) {
    console.error(`at-head: git archive failed: ${archive.stderr}`);
    process.exit(2);
  }
  // Relative names from `base`: a GNU tar reads "C:\..." as a remote host.
  const untar = spawnSync('tar', ['-xf', path.basename(tarFile), '-C', `${sha.slice(0, 12)}/tree`], { cwd: base, encoding: 'utf8' });
  fs.rmSync(tarFile, { force: true });
  if (untar.status !== 0) {
    console.error(`at-head: tar failed: ${untar.stderr}`);
    process.exit(2);
  }
  for (const d of ignoredDataDirs()) {
    const link = path.join(tree, 'data', d);
    if (!fs.existsSync(link)) fs.symlinkSync(path.join(ROOT, 'data', d), link, 'junction');
  }
}

const dirty = git(['status', '--porcelain', '--untracked-files=no']).stdout.split('\n').filter((l) => l.trim().length > 0);
const head = git(['rev-parse', 'HEAD']).stdout.trim();
console.log(
  `[at-head] RUNS ON COMMIT ${sha.slice(0, 12)}${sha === head ? ' (HEAD)' : ` (HEAD is ${head.slice(0, 12)})`} in ${path.relative(ROOT, tree)}` +
    (dirty.length > 0 ? `; NOT SEEN: ${dirty.length} tracked file(s) modified in the working tree` : '; the working tree has no modified tracked file'),
);

const run = spawnSync(command[0], command.slice(1), { cwd: tree, stdio: 'inherit', shell: process.platform === 'win32', env: { ...process.env, AT_HEAD_COMMIT: sha } });
process.exit(run.status ?? 1);
