/**
 * Request ocean-23: a vessel at the water on the other side of the planet from the camera (a craft on the first
 * site's pad, the camera at the second) has no place on the near field's chart. Its missing chart coordinates
 * threw in OceanVessels.update every frame; the page switched the throwing ocean off, and the near field it had
 * last published stayed: the terrain left out its sea sheet within 15 km and the dry seabed stood for the sea.
 */
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import type { FrameContext, RenderContext } from '@/core/contracts/render';
import type { VesselSnapshot } from '@/core/contracts/sim';
import { fsDefSource } from '@/core/defs/fsSource';
import { loadDefs } from '@/core/defs/loader';
import { latLonToDir } from '@/core/geo/cubeSphere';
import { DEG, quat, v3 } from '@/core/math';
import { anchorChart, chartReference } from '@/render/ocean/nearField';
import { oceanTunables } from '@/render/ocean/params';
import type { OceanPipelines } from '@/render/ocean/pipelines';
import { OceanVessels } from '@/render/ocean/vessels';

const defs = await loadDefs(fsDefSource());
const earth = Object.values(defs.bodies).find((b) => b.ocean !== null)!;
const t = oceanTunables(earth)!;

beforeAll(() => {
  vi.stubGlobal('GPUTextureUsage', { COPY_SRC: 1, COPY_DST: 2, TEXTURE_BINDING: 4, STORAGE_BINDING: 8, RENDER_ATTACHMENT: 16 });
  vi.stubGlobal('GPUBufferUsage', { UNIFORM: 1, COPY_DST: 2, STORAGE: 4 });
  vi.stubGlobal('GPUShaderStage', { COMPUTE: 4 });
});
afterAll(() => vi.unstubAllGlobals());

function vessels(): OceanVessels {
  const device = {
    createTexture: () => ({ createView: () => ({}) }),
    createBuffer: () => ({}),
    createBindGroupLayout: () => ({}),
    createBindGroup: () => ({}),
    createPipelineLayout: () => ({}),
    queue: { writeBuffer: () => {} },
  };
  const ctx = { device, defs } as unknown as RenderContext;
  const pipes = { add: () => ({}) } as unknown as OceanPipelines;
  return new OceanVessels(ctx, pipes);
}

/** A frame with one craft standing a few metres over the sea at (lat, lon) of the Earth, body axes = root axes. */
function frameWithCraftAt(latDeg: number, lonDeg: number): FrameContext {
  const dir = latLonToDir(latDeg * DEG, lonDeg * DEG);
  const r = v3.scale(dir, t.radius + 5);
  const craft = { id: 'craft', bodyId: earth.id, r, rRoot: r, q: quat.identity(), boundingRadius: 20, parts: [], contact: { waterSubmersion: 0 }, situation: 'landed' } as unknown as VesselSnapshot;
  const body = { id: earth.id, qFixedToRoot: quat.identity(), rRoot: v3.zero() };
  const snapshot = { ut: 1000, vessels: [craft], bodies: [body], events: [], followedVesselId: 'craft' };
  return {
    snapshot,
    prevSnapshot: { ...snapshot, ut: 999.98 },
    bodyPose: () => ({ qFixedToRoot: quat.identity() }),
    vesselPose: () => ({ originRelCam: v3.zero() }),
  } as unknown as FrameContext;
}

describe('the near field with a craft at the water on the other side of the planet', () => {
  const kaLae = { lat: 18.95, lon: -155.6 };
  const madrakah = latLonToDir(19.25 * DEG, 57.9 * DEG);

  it('draws no zone and no wake of it, and does not throw', () => {
    const chart = anchorChart(madrakah, t.seaRadius);
    const ref = chartReference(chart, madrakah);
    const out = vessels().update(frameWithCraftAt(kaLae.lat, kaLae.lon), t, t.seaRadius - t.radius, earth.id, chart, ref);
    expect(out.zones).toEqual([]);
    expect(out.wake.valid).toBe(false);
    expect(out.wakeSources).toEqual([]);
  });

  it('with the camera near the craft, its zone and its wake are there as before', () => {
    const dir = latLonToDir(kaLae.lat * DEG, kaLae.lon * DEG);
    const chart = anchorChart(dir, t.seaRadius);
    const ref = chartReference(chart, dir);
    const out = vessels().update(frameWithCraftAt(kaLae.lat, kaLae.lon), t, t.seaRadius - t.radius, earth.id, chart, ref);
    expect(out.zones.length).toBe(1);
    expect(out.wake.valid).toBe(true);
  });
});
