#!/usr/bin/env node
/**
 * THE BOOT SET OF THE ACTIVATED LIBRARY, FROM THE PACK TOOL'S OWN LISTING (package bodies-activation; hand-off
 * section 6: the line "nothing of the 29 new bodies is in the boot set" was stated from `git ls-tree` sizes
 * until this tool).
 *
 *   node tools/dev/heavy.mjs --class=cpu -- node tools/bodies/boot-set.mjs [--keep]
 *   node tools/bodies/boot-set.mjs --remove <dir>
 *
 * In ONE scratch copy of the commit HEAD names (out/scratch/bodies-activation/boot/<sha>-<pid>/tree, exported
 * as the gate exports it; node_modules, data/tiles and data/sky linked), two arms, each the copy's own tools:
 *
 *   arm "head":       the client build of the copy as it is (tools/dev/build-client.mjs --target=stack: the
 *                     build of `npm run stack:client`, written under THE COPY's data/stack/client/), then
 *                     `tools/pack/cli.ts boot --build=<that build>` (the boot pack and its manifest under THE
 *                     COPY's data/packs/boot/);
 *   arm "activated":  the activation applied to the copy (tools/bodies/activate.mjs --apply-only), then the same.
 *
 * Nothing is written outside the copy: not deploy/boot-manifest.json (the pack tool writes it only at an
 * upload), not deploy/pack-sets.json, not data/packs, not data/stack, and nothing is uploaded. What is held:
 * every item of the activated boot pack is of the sets the boot list names (deploy/boot-pack.json: earth,
 * moon, sky); the two arms include and defer the SAME items with the same bytes; no file of the activated
 * build outside defs/ is named after a body the activation adds; under defs/ the build ships `.json` only.
 * The result is out/scratch/bodies-activation/boot/last.json.
 */
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { exportCommit, linksUnder, removeLayout } from './lib/layout.mjs';

const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const BOOT_DIR = path.join(repo, 'out', 'scratch', 'bodies-activation', 'boot');
const LINKED = ['node_modules', 'data/tiles', 'data/sky'];
const args = process.argv.slice(2);
const slashes = (p) => p.split(path.sep).join('/');
const relRepo = (p) => slashes(path.relative(repo, p));

if (args.includes('--remove')) {
  const dir = path.resolve(args[args.indexOf('--remove') + 1] ?? '');
  if (!slashes(dir).startsWith(`${slashes(BOOT_DIR)}/`)) throw new Error(`--remove takes a copy under ${relRepo(BOOT_DIR)}`);
  removeLayout(dir, linksUnder(dir));
  console.log(`removed ${relRepo(dir)}`);
  process.exit(0);
}
if (!process.env.HEAVY_GATE) throw new Error('run it through the gate: node tools/dev/heavy.mjs --class=cpu -- node tools/bodies/boot-set.mjs');

const sha = spawnSync('git', ['rev-parse', 'HEAD'], { cwd: repo, encoding: 'utf8' }).stdout.trim();
const runDir = path.join(BOOT_DIR, `${sha.slice(0, 8)}-${process.pid}`);
const tree = path.join(runDir, 'tree');
const say = (line) => console.log(`[boot] ${line}`);
const mb = (n) => `${(n / 1e6).toFixed(3)} MB`;
const result = { sha, at: new Date().toISOString(), arms: {}, held: [], ok: false };
const failures = [];
const hold = (ok, what) => {
  result.held.push({ ok, what });
  say(`${ok ? 'ok  ' : 'FAIL'} ${what}`);
  if (!ok) failures.push(what);
};
function walk(dir, base = dir) {
  const out = [];
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) out.push(...walk(p, base));
    else out.push({ file: slashes(path.relative(base, p)), bytes: fs.statSync(p).size });
  }
  return out;
}

fs.mkdirSync(runDir, { recursive: true });
try {
  exportCommit(repo, sha, runDir, LINKED);
  say(`the copy: ${relRepo(tree)} (commit ${sha.slice(0, 8)}; linked, not copied: ${LINKED.join(', ')})`);
  const node = (label, argv) => {
    const t0 = Date.now();
    const r = spawnSync(process.execPath, argv, { cwd: tree, encoding: 'utf8', maxBuffer: 256 * 1024 * 1024 });
    const out = `${r.stdout ?? ''}${r.stderr ?? ''}`;
    fs.writeFileSync(path.join(runDir, `${label}.log`), out);
    if (r.status !== 0) throw new Error(`${label} failed in the copy (exit ${r.status}):\n${out.trim().split('\n').slice(-25).join('\n')}`);
    return { out: r.stdout ?? '', seconds: (Date.now() - t0) / 1000 };
  };
  const bodiesIn = () => fs.readdirSync(path.join(tree, 'data', 'defs', 'bodies')).filter((f) => f.endsWith('.json') && f !== 'radii.json').map((f) => f.slice(0, -5)).sort();
  const before = bodiesIn();

  const arm = (name) => {
    const b = node(`${name}-build`, [path.join(tree, 'tools', 'dev', 'build-client.mjs'), '--target=stack']);
    const build = JSON.parse(b.out.trim().split('\n').pop());
    const buildDir = path.join(tree, build.dir);
    const p = node(`${name}-boot`, [path.join(repo, 'node_modules', 'tsx', 'dist', 'cli.mjs'), path.join(tree, 'tools', 'pack', 'cli.ts'), 'boot', `--build=${build.dir}`]);
    const manifest = JSON.parse(p.out.slice(p.out.indexOf('{')));
    const files = walk(buildDir);
    const defs = files.filter((f) => f.file.startsWith('defs/'));
    const a = {
      bodies: bodiesIn().length,
      build: { hash: build.hash, files: build.files, bytes: build.bytes, seconds: build.seconds },
      firstPaintBytes: manifest.clientBuild.firstPaintBytes,
      firstPaintFiles: manifest.clientBuild.files,
      defsBytes: manifest.defsBytes,
      defsFiles: defs.filter((f) => f.file.endsWith('.json')).length,
      defsNotJson: defs.filter((f) => !f.file.endsWith('.json')).map((f) => f.file),
      // what the tool's first paint does NOT count when index.html names no script (the capability gate is
      // compiled into the page and imports the program's entry chunk itself): stated, not judged here
      entryChunks: files.filter((f) => /^assets\/main-[^/]*\.js$/.test(f.file)),
      scriptBytes: files.filter((f) => f.file.endsWith('.js')).reduce((n, f) => n + f.bytes, 0),
      pack: { hash: manifest.hash, bytes: manifest.bytes, budgetBytes: manifest.budgetBytes },
      bootSetBytes: manifest.clientBuild.firstPaintBytes + manifest.defsBytes + manifest.bytes,
      included: manifest.included,
      deferred: manifest.deferred.map((d) => ({ item: d.item, bytes: d.bytes })),
      builtFrom: manifest.builtFrom,
      files: files.map((f) => f.file),
    };
    say(`arm ${name}: NOT IN THE TOOL'S FIRST PAINT unless index.html names it: the program's entry chunk ${a.entryChunks.map((f) => `${f.file} ${mb(f.bytes)}`).join(', ') || '(none found)'}; every .js of the build ${mb(a.scriptBytes)}`);
    say(`arm ${name} (${a.bodies} bodies): the build ${a.build.hash}, ${a.build.files} files, ${mb(a.build.bytes)} (${b.seconds.toFixed(0)} s); THE BOOT SET ${mb(a.bootSetBytes)} of the ${mb(a.pack.budgetBytes)} budget = first paint ${mb(a.firstPaintBytes)} (${a.firstPaintFiles.join(', ')}) + definitions ${mb(a.defsBytes)} in ${a.defsFiles} files + the pack ${mb(a.pack.bytes)} (${a.pack.hash}); ${a.included.length} items included, ${a.deferred.length} deferred`);
    return a;
  };

  const head = arm('head');
  node('apply', [path.join(tree, 'tools', 'bodies', 'activate.mjs'), '--apply-only']);
  const added = bodiesIn().filter((id) => !before.includes(id));
  const activated = arm('activated');
  result.addedBodies = added;
  // the file lists are long and only compared: they stay out of the result
  const { files: headFiles, ...headArm } = head;
  const { files: activatedFiles, ...activatedArm } = activated;
  result.arms = { head: headArm, activated: activatedArm };

  for (const it of activated.included) say(`     included: ${it.item} (${it.bytes} B, ${it.entries} entries)`);
  for (const it of activated.deferred) say(`     deferred: ${it.item} (${it.bytes === null ? 'not baked' : `${it.bytes} B`})`);
  const config = JSON.parse(fs.readFileSync(path.join(tree, 'deploy', 'boot-pack.json'), 'utf8'));
  const sets = Object.keys(config.roots);
  const setOf = (item) => item.split('/')[0];
  hold(added.length > 0 && activated.bodies === before.length + added.length, `the activation in the copy adds ${added.length} bodies (${before.length} before, ${activated.bodies} after)`);
  hold(activated.included.every((it) => sets.includes(setOf(it.item))) && !activated.included.some((it) => added.includes(setOf(it.item))), `every one of the ${activated.included.length} items of the activated boot pack is of the boot list's sets (${sets.join(', ')}): none is a new body's`);
  hold(JSON.stringify(head.included) === JSON.stringify(activated.included) && JSON.stringify(head.deferred) === JSON.stringify(activated.deferred), `both arms include and defer the same items with the same bytes (${head.included.length} and ${activated.included.length} included, ${head.deferred.length} and ${activated.deferred.length} deferred)`);
  hold(head.pack.hash === activated.pack.hash && head.pack.bytes === activated.pack.bytes, `the boot pack is the same object in both arms (${head.pack.hash} and ${activated.pack.hash}; ${head.pack.bytes} and ${activated.pack.bytes} B)`);
  hold(head.firstPaintBytes === activated.firstPaintBytes, `the first paint is the same size in both arms (${head.firstPaintBytes} and ${activated.firstPaintBytes} B)`);
  const named = activatedFiles.filter((f) => !f.startsWith('defs/') && added.some((id) => new RegExp(`(^|[/._-])${id}([/._-]|$)`).test(f)));
  hold(named.length === 0, `no file of the activated build outside defs/ is named after a new body${named.length ? `: ${named.slice(0, 8).join(', ')}` : ''}`);
  hold(activated.defsNotJson.length === 0, `under defs/ the activated build ships .json only${activated.defsNotJson.length ? `: NOT ${activated.defsNotJson.slice(0, 8).join(', ')}` : ''}`);
  const onlyDefs = activatedFiles.filter((f) => !headFiles.includes(f) && !f.startsWith('defs/') && !/^assets\/|^index\.html$|^\.build-complete\.json$/.test(f));
  hold(onlyDefs.length === 0, `the activated build has no file the other lacks outside defs/ and the hashed chunks${onlyDefs.length ? `: ${onlyDefs.slice(0, 8).join(', ')}` : ''}`);
  say(`THE DIFFERENCE OF THE TWO ARMS: definitions ${head.defsBytes} B in ${head.defsFiles} files -> ${activated.defsBytes} B in ${activated.defsFiles} files (${activated.defsBytes - head.defsBytes >= 0 ? '+' : ''}${activated.defsBytes - head.defsBytes} B); the boot set ${head.bootSetBytes} -> ${activated.bootSetBytes} B (${activated.bootSetBytes - head.bootSetBytes >= 0 ? '+' : ''}${activated.bootSetBytes - head.bootSetBytes} B); ${mb(activated.pack.budgetBytes - activated.bootSetBytes)} of the budget left`);
  result.ok = failures.length === 0;
} finally {
  fs.mkdirSync(BOOT_DIR, { recursive: true });
  fs.writeFileSync(path.join(BOOT_DIR, 'last.json'), `${JSON.stringify(result, null, 1)}\n`);
  if (args.includes('--keep')) say(`the copy is kept: ${relRepo(runDir)} (it holds links: remove it with node tools/bodies/boot-set.mjs --remove ${relRepo(runDir)})`);
  else removeLayout(runDir, linksUnder(runDir));
}
say(failures.length ? `FAILED: ${failures.length} line(s) did not hold` : 'THE BOOT SET OF THE ACTIVATED LIBRARY HOLDS NOTHING OF THE NEW BODIES; what grows is the definitions');
say(`the result: ${relRepo(path.join(BOOT_DIR, 'last.json'))}`);
process.exit(failures.length ? 1 : 0);
