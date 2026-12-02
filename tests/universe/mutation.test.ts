/**
 * The mutation check's own guard (lead remark (a); ARCHITECTURE 28.2). The twins themselves live beside the
 * rule tests (`rule(...)` of ./mutation.ts makes one per switch). This file asserts what makes them a proof:
 *
 *   1. every switch of `RULE_SWITCHES` is read at a decisive line of src/universe (`ruleOff('<id>')`);
 *   2. every switch has at least one test whose twin runs with it off (so "its test goes red" is asserted
 *      for EVERY rule, not for those somebody remembered);
 *   3. nothing under src/ can switch a rule off: no source file but the seam itself names `switchRulesOff`,
 *      and the seam's set is not reachable from any exported object.
 */
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import * as seam from '@/universe/ruleSwitch';
import { RULE_SWITCHES, ruleOff, switchRulesOff, type RuleSwitch } from '@/universe/ruleSwitch';

const ROOT = join(__dirname, '..', '..');

function files(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) files(path, out);
    else if (/\.(ts|tsx|mts|js|mjs)$/.test(name)) out.push(path);
  }
  return out;
}

const ids = Object.keys(RULE_SWITCHES) as RuleSwitch[];

describe('the mutation seam', () => {
  it('every switch is read at a line of src/universe', () => {
    const source = files(join(ROOT, 'src', 'universe'))
      .filter((f) => !f.endsWith('ruleSwitch.ts'))
      .map((f) => readFileSync(f, 'utf8'))
      .join('\n');
    const unread = ids.filter((id) => !source.includes(`ruleOff('${id}')`));
    expect(unread).toEqual([]);
    // And no line reads a switch that is not in the table (the type forbids it; the source is checked all the same).
    const read = new Set([...source.matchAll(/ruleOff\('([^']+)'\)/g)].map((m) => m[1]!));
    expect([...read].filter((id) => !(id in RULE_SWITCHES))).toEqual([]);
  });

  it('every switch has a test that runs with it off', () => {
    const tests = files(join(ROOT, 'tests', 'universe'))
      .filter((f) => f.endsWith('.test.ts') && !f.endsWith('mutation.test.ts'))
      .map((f) => readFileSync(f, 'utf8'))
      .join('\n');
    const tagged = new Set<string>();
    for (const m of tests.matchAll(/\brule\(\s*(\[[^\]]*\]|'[^']+')/g)) for (const id of m[1]!.matchAll(/'([^']+)'/g)) tagged.add(id[1]!);
    expect(ids.filter((id) => !tagged.has(id))).toEqual([]);
    expect([...tagged].filter((id) => !(id in RULE_SWITCHES))).toEqual([]);
  });

  it('nothing under src/ can switch a rule off', () => {
    // Every line of src/ that names the seam is the import of its READER, to the letter: no file imports the
    // writer, the module as a namespace, or the module by a computed name.
    const offenders: string[] = [];
    for (const f of files(join(ROOT, 'src'))) {
      const path = f.replace(/\\/g, '/');
      if (path.endsWith('src/universe/ruleSwitch.ts')) continue;
      for (const line of readFileSync(f, 'utf8').split('\n')) {
        if (!/ruleSwitch|switchRulesOff|RULE_SWITCHES/.test(line)) continue;
        if (line.trim() !== "import { ruleOff } from './ruleSwitch';") offenders.push(`${path}: ${line.trim()}`);
      }
    }
    expect(offenders).toEqual([]);
    // The module hands out the table, the reader and the one writer: no set, no object that holds one.
    // (`anyRuleOff` is a second reader: "is any rule off": the suites' audits stand aside in a mutation run.)
    expect(Object.keys(seam).sort()).toEqual(['RULE_SWITCHES', 'anyRuleOff', 'ruleOff', 'switchRulesOff']);
    // The reader lives in src/universe alone: a session, a host option or a message cannot carry a switch.
    const outside = files(join(ROOT, 'src')).filter((f) => !f.replace(/\\/g, '/').includes('/src/universe/') && /ruleOff\(/.test(readFileSync(f, 'utf8')));
    expect(outside).toEqual([]);
  });

  it('a switch is off only between the call and its restore', () => {
    expect(ids.some((id) => ruleOff(id))).toBe(false);
    const restore = switchRulesOff(['U1.head']);
    expect(ruleOff('U1.head')).toBe(true);
    expect(ruleOff('U3')).toBe(false);
    restore();
    expect(ids.some((id) => ruleOff(id))).toBe(false);
  });
});
