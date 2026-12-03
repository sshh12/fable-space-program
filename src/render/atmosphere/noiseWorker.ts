/// <reference lib="webworker" />
/**
 * The cloud noise volumes off the page's main thread (noiseVolume.ts has the why): a request a volume, each
 * answered with its levels transferred; the cloud system ends the worker after the last.
 */
import { finishNoiseVolume, noiseTransfer, type NoiseAnswer, type NoiseVolumeRequest } from './noiseVolume';

const scope = self as unknown as DedicatedWorkerGlobalScope;
scope.onmessage = (ev: MessageEvent<NoiseVolumeRequest>): void => {
  let answer: NoiseAnswer;
  try {
    answer = { ok: true, volume: finishNoiseVolume(ev.data) };
  } catch (e) {
    answer = { ok: false, error: e instanceof Error ? e.message : String(e) };
  }
  scope.postMessage(answer, answer.ok ? noiseTransfer(answer.volume) : []);
};
