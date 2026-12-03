/// <reference lib="webworker" />
/**
 * A cabin's geometry off the page's main thread (cabinBuild.ts has the why): one request, one answer with every
 * array transferred; the feature ends the worker when it has the answer.
 */
import { buildCabin, cabinTransfer, type CabinAnswer, type CabinRequest } from './cabinBuild';

const scope = self as unknown as DedicatedWorkerGlobalScope;
scope.onmessage = (ev: MessageEvent<CabinRequest>): void => {
  let answer: CabinAnswer;
  try {
    answer = { ok: true, build: buildCabin(ev.data) };
  } catch (e) {
    answer = { ok: false, error: e instanceof Error ? e.message : String(e) };
  }
  scope.postMessage(answer, answer.ok ? cabinTransfer(answer.build) : []);
};
