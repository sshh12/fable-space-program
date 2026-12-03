/**
 * cold-start, item 1: WHAT A TILE WORKER'S RANGED REQUEST COSTS IN CHROME (the cause of the terrain's 278 s on
 * packs, measured apart from the game). Eight workers read byte ranges of the same few pack objects (up to 256 MiB
 * each, declared `immutable`) from the local bucket stand-in over data/packs, the way eight tile workers do: a job
 * at a time, six ranges a job. Timed:
 *   - through the browser's HTTP cache (a plain `fetch` with a Range header: what the pack source sent until now),
 *   - past it (`cache: 'no-store'`),
 *   - and the origin-private file system in a worker: asking for a file that is not there (a read-only cache's
 *     miss), and writing one (an owner's put).
 * No GPU and no game page: the page is a blank document of a server this spec starts.
 *
 *   node tools/dev/heavy.mjs --class=gpu -- npx playwright test tests/browser/cold-start/ranges.spec.ts --project=functional
 */
import fs from 'node:fs';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { startBucketStandIn } from '../../../deploy/local/bucketStandIn';
import { expect, test } from '../harness';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const packsDir = path.join(repoRoot, 'data', 'packs');
test.skip(!fs.existsSync(path.join(packsDir, 'earth')), 'needs the local packs (data/packs/earth)');
test.setTimeout(15 * 60_000);

const WORKERS = 8;
const JOBS = Number(process.env.RANGES_JOBS ?? 25);
const RANGES_PER_JOB = 6;

interface ModeResult {
  mode: string;
  seconds: number;
  requests: number;
  bytes: number;
  msMedian: number;
  msP90: number;
  msMax: number;
  stopped: boolean;
}

test('ranged requests of eight workers into the same pack objects: through the HTTP cache and past it; the origin-private file system in a worker', async ({ page }) => {
  const standIn = await startBucketStandIn({ packsDir, bucket: 'b', accessKeyId: 'k', secretAccessKey: 's' });
  const blank = http.createServer((_req, res) => res.writeHead(200, { 'Content-Type': 'text/html' }).end('<!doctype html><title>cold-start ranges</title>'));
  await new Promise<void>((r) => blank.listen(0, '127.0.0.1', r));
  try {
    // The four largest pack objects of the Earth's set.
    const objects = fs
      .readdirSync(path.join(packsDir, 'earth'))
      .filter((f) => f.endsWith('.pack'))
      .map((f) => ({ hash: f.slice(0, 32), bytes: fs.statSync(path.join(packsDir, 'earth', f)).size }))
      .sort((a, b) => b.bytes - a.bytes)
      .slice(0, 4);
    await page.goto(`http://127.0.0.1:${(blank.address() as AddressInfo).port}/`);
    const run = (mode: string, noStore: boolean, seed: number): Promise<ModeResult> =>
      page.evaluate(
        async ({ base, objects, workers, jobs, perJob, noStore, mode, seed }) => {
          const code = `
            let s = 0;
            const rnd = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
            onmessage = async (ev) => {
              const { base, objects, jobs, perJob, noStore, seed, deadline } = ev.data;
              s = seed;
              const ms = [];
              let bytes = 0, requests = 0, stopped = false;
              for (let j = 0; j < jobs; j++) {
                if (performance.timeOrigin + performance.now() > deadline) { stopped = true; break; }
                await Promise.all(Array.from({ length: perJob }, async () => {
                  const o = objects[Math.floor(rnd() * objects.length)];
                  const length = 30000 + Math.floor(rnd() * 150000);
                  const start = Math.floor(rnd() * (o.bytes - length));
                  const t = performance.now();
                  const init = { headers: { Range: 'bytes=' + start + '-' + (start + length - 1) } };
                  if (noStore) init.cache = 'no-store';
                  const r = await fetch(base + o.hash, init);
                  const b = await r.arrayBuffer();
                  if (r.status !== 206 || b.byteLength !== length) throw new Error('range answered ' + r.status + ' with ' + b.byteLength);
                  ms.push(performance.now() - t);
                  bytes += b.byteLength;
                  requests++;
                }));
              }
              postMessage({ ms, bytes, requests, stopped });
            };`;
          const url = URL.createObjectURL(new Blob([code], { type: 'text/javascript' }));
          const t0 = performance.now();
          const deadline = performance.timeOrigin + t0 + 240_000;
          const results = await Promise.all(
            Array.from(
              { length: workers },
              (_, w) =>
                new Promise<{ ms: number[]; bytes: number; requests: number; stopped: boolean }>((resolve, reject) => {
                  const worker = new Worker(url);
                  worker.onmessage = (ev) => {
                    resolve(ev.data);
                    worker.terminate();
                  };
                  worker.onerror = (ev) => reject(new Error(ev.message));
                  worker.postMessage({ base, objects, jobs, perJob, noStore, seed: seed + w * 7919, deadline });
                }),
            ),
          );
          const seconds = (performance.now() - t0) / 1000;
          const ms = results.flatMap((r) => r.ms).sort((a, b) => a - b);
          const q = (p: number): number => ms[Math.min(ms.length - 1, Math.floor(ms.length * p))] ?? 0;
          return { mode, seconds, requests: results.reduce((a, r) => a + r.requests, 0), bytes: results.reduce((a, r) => a + r.bytes, 0), msMedian: q(0.5), msP90: q(0.9), msMax: q(1), stopped: results.some((r) => r.stopped) };
        },
        { base: `${standIn.url}/m/p/`, objects, workers: WORKERS, jobs: JOBS, perJob: RANGES_PER_JOB, noStore, mode, seed },
      );

    const results: ModeResult[] = [];
    // Past the cache first (it leaves nothing behind for the other mode), then through it, then past it again.
    results.push(await run('past the HTTP cache (cache: no-store), first', true, 11));
    results.push(await run('THROUGH THE HTTP CACHE (a plain ranged fetch)', false, 23));
    results.push(await run('past the HTTP cache (cache: no-store), again', true, 37));
    // DOES THE PAGE'S EMULATED LINK REACH ITS WORKERS? The cold-start spec throttles the PAGE's session (50 Mbit/s,
    // 20 ms) and switches the page's cache off; the same two commands here, then the same reads once more. At
    // 50 Mbit/s the 126 MB take 20 s if a worker's requests are inside the emulated link, half a second if not.
    const cdp = await page.context().newCDPSession(page);
    await cdp.send('Network.enable');
    await cdp.send('Network.setCacheDisabled', { cacheDisabled: true });
    await cdp.send('Network.emulateNetworkConditions', { offline: false, downloadThroughput: (50e6 / 8) | 0, uploadThroughput: (50e6 / 8) | 0, latency: 20 });
    results.push(await run("UNDER THE PAGE'S EMULATED LINK of 50 Mbit/s and 20 ms (a plain ranged fetch)", false, 53));
    const viaPage = await page.evaluate(
      async ({ base, o }) => {
        const t = performance.now();
        const r = await fetch(base + o.hash, { headers: { Range: 'bytes=0-12499999' }, cache: 'no-store' });
        const n = (await r.arrayBuffer()).byteLength;
        return { bytes: n, seconds: (performance.now() - t) / 1000 };
      },
      { base: `${standIn.url}/m/p/`, o: objects[0]! },
    );
    console.log(`ranges, the page's own fetch of ${(viaPage.bytes / 1e6).toFixed(1)} MB under the emulated link: ${viaPage.seconds.toFixed(2)} s (2 s at 50 Mbit/s)`);
    await cdp.send('Network.emulateNetworkConditions', { offline: false, downloadThroughput: -1, uploadThroughput: -1, latency: 0 });

    // The origin-private file system in a worker: a miss (the file is not there) and a put (create, write, close).
    const opfs = await page.evaluate(async () => {
      const code = `
        onmessage = async () => {
          const root = await navigator.storage.getDirectory();
          const dir = await root.getDirectoryHandle('cold-start-probe', { create: true });
          let t = performance.now();
          const N = 300;
          for (let i = 0; i < N; i++) { try { await dir.getFileHandle('missing-' + i); } catch {} }
          const missMs = (performance.now() - t) / N;
          const bytes = new Uint8Array(100000);
          t = performance.now();
          const M = 100;
          for (let i = 0; i < M; i++) { const w = await (await dir.getFileHandle('e' + i, { create: true })).createWritable(); await w.write(bytes); await w.close(); }
          const putMs = (performance.now() - t) / M;
          t = performance.now();
          for (let i = 0; i < M; i++) { const f = await (await dir.getFileHandle('e' + i)).getFile(); await f.arrayBuffer(); }
          const hitMs = (performance.now() - t) / M;
          t = performance.now();
          await Promise.all(Array.from({ length: M }, async (_, i) => { const w = await (await dir.getFileHandle('p' + i, { create: true })).createWritable(); await w.write(bytes); await w.close(); }));
          const putParallelMs = (performance.now() - t) / M;
          await root.removeEntry('cold-start-probe', { recursive: true });
          postMessage({ missMs, putMs, hitMs, putParallelMs });
        };`;
      const worker = new Worker(URL.createObjectURL(new Blob([code], { type: 'text/javascript' })));
      return new Promise<{ missMs: number; putMs: number; hitMs: number; putParallelMs: number }>((resolve, reject) => {
        worker.onmessage = (ev) => resolve(ev.data);
        worker.onerror = (ev) => reject(new Error(ev.message));
        worker.postMessage(0);
      });
    });

    for (const r of results) console.log(`ranges, ${r.mode}: ${r.requests} requests, ${(r.bytes / 1e6).toFixed(1)} MB in ${r.seconds.toFixed(2)} s${r.stopped ? ' (STOPPED at the time limit)' : ''}; a request: median ${r.msMedian.toFixed(1)} ms, p90 ${r.msP90.toFixed(1)} ms, longest ${r.msMax.toFixed(0)} ms`);
    console.log(`the origin-private file system in a worker: a miss ${opfs.missMs.toFixed(2)} ms, a put of 100 kB ${opfs.putMs.toFixed(2)} ms one after the other and ${opfs.putParallelMs.toFixed(2)} ms each of 100 at once, a hit ${opfs.hitMs.toFixed(2)} ms`);
    const out = path.join(repoRoot, 'out', 'cold-start');
    fs.mkdirSync(out, { recursive: true });
    fs.writeFileSync(path.join(out, 'ranges.json'), JSON.stringify({ chrome: await page.evaluate(() => navigator.userAgent), workers: WORKERS, jobs: JOBS, rangesPerJob: RANGES_PER_JOB, objects, results, opfs }, null, 2));
    expect(results[0]!.requests).toBe(WORKERS * JOBS * RANGES_PER_JOB);
  } finally {
    await standIn.close();
    await new Promise((r) => blank.close(r));
  }
});
