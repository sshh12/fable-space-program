/**
 * The mutation check of the universe's rules (ARCHITECTURE 28.2: "a test that fails when the rule is
 * removed"). `rule(ids, title, fn)` registers the test as `it(title, fn)` AND, for every switch id, a twin
 * that runs the SAME body with that one rule switched off (`src/universe/ruleSwitch.ts`) and asserts that the
 * body FAILS. A test that stays green with its rule off is no test of the rule: its twin is red.
 *
 * The twin is named `MUTATION <id> off: RED <- <title>`; the table of the hand-off is made from those names
 * (tests/universe/mutation.test.ts checks that every switch has at least one twin and that nothing under
 * src/ can switch a rule off).
 */
import { expect, it } from 'vitest';
import { switchRulesOff, type RuleSwitch } from '@/universe/ruleSwitch';

export const MUTATION_PREFIX = 'MUTATION ';

/** A failed `expect` (vitest's and chai's assertion error), as against anything else a body can throw. */
const isAssertion = (e: unknown): boolean => e instanceof Error && (e.name === 'AssertionError' || e.constructor.name === 'AssertionError');
const describeFailure = (e: unknown): string => (e instanceof Error ? `${e.name}: ${e.message.split('\n')[0]}` : String(e));

export function rule(ids: RuleSwitch | readonly RuleSwitch[], title: string, fn: () => unknown, timeout?: number): void {
  it(title, fn as () => void | Promise<void>, timeout);
  const list: readonly RuleSwitch[] = typeof ids === 'string' ? [ids] : ids;
  for (const id of list) {
    it(
      `${MUTATION_PREFIX}${id} off: RED <- ${title}`,
      async () => {
        // (`MUTATION_TRACE=1` names each twin before it runs: a rule switched off can make a loop that never ends.)
        if (process.env.MUTATION_TRACE) process.stderr.write(`twin ${id} <- ${title}\n`);
        const restore = switchRulesOff([id]);
        let failure: unknown = null;
        try {
          await fn();
        } catch (e) {
          failure = e ?? new Error('thrown');
        } finally {
          restore();
        }
        expect(failure !== null, `"${title}" stayed GREEN with the rule ${id} switched off: it does not test that rule`).toBe(true);
        // RED ON AN ASSERTION, not on any exception (review 1, finding 20 (b)): a body that throws a TypeError on a
        // row that is gone, or whose fixture refuses, has not SAID what the rule does. It must fail an `expect`.
        expect(isAssertion(failure), `"${title}" went red with the rule ${id} switched off on an EXCEPTION, not on an assertion (${describeFailure(failure)}): no expect of it states that rule`).toBe(true);
      },
      timeout,
    );
  }
}
