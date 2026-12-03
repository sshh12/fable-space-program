/**
 * What the local stack's server processes are built from (deploy/local/headSnapshot.ts): the export of the latest
 * commit, to the byte, with no link in it; the escape and what the header says of either.
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { EXPORT_DIR, removeExport, serve, serveHeader, serveMode, SERVE_SWITCH } from '../../../deploy/local/headSnapshot';

const repo = path.resolve(__dirname, '..', '..', '..');
const name = `unit-${process.pid}`;

afterAll(() => removeExport(repo, name));

describe('the stack serves a snapshot of the latest commit', () => {
  it('the switch: unset or head is the commit, worktree the escape, anything else is refused', () => {
    expect(serveMode(undefined)).toBe('head');
    expect(serveMode('')).toBe('head');
    expect(serveMode(' HEAD ')).toBe('head');
    expect(serveMode('worktree')).toBe('worktree');
    expect(() => serveMode('tree')).toThrow(SERVE_SWITCH);
  });

  it('the export holds the commit\'s files to the byte, plain files only, and is removed whole', () => {
    const s = serve(repo, name, 'head');
    expect(s.mode).toBe('head');
    expect(s.root).toBe(path.join(repo, ...EXPORT_DIR.split('/'), name, 'tree'));
    expect(s.files).toBeGreaterThan(100);
    for (const file of ['deploy/build/build-server.mjs', 'server/shard/core.ts', 'tsconfig.json']) {
      // (As a checkout writes it: the commit's blob through the same line-end conversion.)
      const exported = fs.readFileSync(path.join(s.root, file), 'utf8').replaceAll('\r\n', '\n');
      const committed = execFileSync('git', ['show', `${s.commit}:${file}`], { cwd: repo, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, windowsHide: true }).replaceAll('\r\n', '\n');
      expect(exported, file).toBe(committed);
    }
    expect(fs.existsSync(path.join(s.root, 'data', 'defs'))).toBe(true);
    expect(fs.existsSync(path.join(s.root, 'node_modules'))).toBe(false);
    expect(fs.existsSync(path.join(s.root, 'tests'))).toBe(false);
    const links: string[] = [];
    const walk = (dir: string): void => {
      for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
        if (e.isSymbolicLink()) links.push(path.join(dir, e.name));
        else if (e.isDirectory()) walk(path.join(dir, e.name));
      }
    };
    walk(s.root);
    expect(links).toEqual([]);
    const header = serveHeader(s, repo);
    expect(header[0]).toContain(`commit ${s.commit.slice(0, 8)}`);
    expect(header[1]).toMatch(/^NOT SERVED \(uncommitted, \d+\)|^nothing under the bundle's paths is uncommitted$/);
    removeExport(repo, name);
    expect(fs.existsSync(path.dirname(s.root))).toBe(false);
  });

  it('the escape exports nothing, and its header says in capitals that the acceptance suites refuse the run', () => {
    const s = serve(repo, name, 'worktree');
    expect(s.root).toBe(repo);
    expect(s.files).toBe(0);
    expect(serveHeader(s, repo)[0]).toContain('THE WORKING TREE');
    expect(serveHeader(s, repo)[0]).toContain('THE ACCEPTANCE SUITES REFUSE THIS RUN');
  });
});
