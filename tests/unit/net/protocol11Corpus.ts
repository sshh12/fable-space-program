/**
 * THE MESSAGES OF THE PROTOCOL-11 CORPUS (tests/unit/net/corpus/protocol11.json; the test: protocol11.test.ts). Protocol 11
 * changed four messages and nothing else: the `islandOp` of an `input` (its route, `ahead`), the `rules` message (the rules
 * document's new fields), and the two that hold a clock (`clock`, `welcome`: `ClockState.pending`). The corpus holds one
 * frame of each as this build wrote it:
 *  - the sixteen inputs of protocol 10's corpus (protocol10Inputs.ts), each with a route - in the call (0), queued a few
 *    ticks ahead, queued ahead by a session's lead and by the rate change's lead (13, 18, 30, 31), and by a lead of each
 *    width of the varint (200: 2 bytes; 20,000: 3 bytes);
 *  - a `rules` message of the default document as it stood at the step (the frame is the record of it: a later default -
 *    `islandWorkPerTick` restated, request universe-directory-49 - does not change the corpus);
 *  - a `clock` message with no pending change and one with a change a quarter of a second ahead (rate 1 to 4); a `welcome`.
 * Every later build of 11 reads them to the same messages and writes them again to the same bytes.
 */
import { DEFAULT_UNIVERSE_RULES, type ClockState, type ServerMessage } from '@/core/contracts/net';
import { CORPUS_INPUTS, CORPUS_TICK, corpusMessage } from './protocol10Inputs';

/** The route each corpus input is carried with (`ahead`), by its index in `CORPUS_INPUTS`. */
export const CORPUS_AHEAD: readonly number[] = [0, 13, 0, 18, 0, 31, 0, 0, 0, 200, 18, 30, 0, 20_000, 0, 0];

/** The live clock of the corpus: the epoch of 2030 as the universe's tick, rate 1, at 5 s of up-time. */
const CLOCK: ClockState = { id: 'live', kind: 'live', tick0: CORPUS_TICK, anchorUpMs: 5_000, rate: 1, untilTick: null, limitedBy: null, members: [], proposals: [], pending: null };

/** A pilot's own clock with a change from 1x to 4x decided at its anchor and pending a quarter of a second (30 ticks) ahead. */
const PENDING: ClockState = {
  id: 'c-ann',
  kind: 'private',
  tick0: CORPUS_TICK,
  anchorUpMs: 5_000,
  rate: 1,
  untilTick: null,
  limitedBy: null,
  members: [{ accountId: 'ann', callsign: 'ANN', vesselId: 'alpha', bound: true, requestedRate: 4, accepted: true, idle: false }],
  proposals: [],
  pending: { tick: CORPUS_TICK + 30, upMs: 5_250, rate: 4 },
};

/** The corpus, by name, in the file's order. */
export function corpus11(): { name: string; message: ServerMessage }[] {
  const out: { name: string; message: ServerMessage }[] = CORPUS_INPUTS.map((c, i) => ({ name: `input ${c.name} ahead ${CORPUS_AHEAD[i]}`, message: corpusMessage(i, CORPUS_AHEAD[i]).message }));
  out.push({ name: 'rules default', message: { type: 'rules', rules: DEFAULT_UNIVERSE_RULES } });
  out.push({ name: 'clock live no pending', message: { type: 'clock', role: 'live', clock: CLOCK, maxRate: 4, offers: [] } });
  out.push({ name: 'clock own pending 1x to 4x', message: { type: 'clock', role: 'own', clock: PENDING, maxRate: 4, offers: [] } });
  out.push({ name: 'welcome', message: { type: 'welcome', session: 's-1', accountId: 'ann', callsign: 'ANN', rulesId: 'default', rulesVersion: 1, liveClock: CLOCK, serverMs: 1_900_000_000_000, upMs: 5_000, resumed: null } });
  return out;
}
