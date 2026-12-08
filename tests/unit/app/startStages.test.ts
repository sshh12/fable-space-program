/**
 * THE RULE OF THE STAGED START, READ FROM THE SOURCES (src/app/startStages.ts): a render package that starts
 * BEHIND the menu path's first frame registers no shader chunk that the core or a package of the first stage
 * registers or includes. Such a chunk, registered while the title's picture is on the page, makes every
 * pipeline that includes it not current: the picture would lose that pipeline's passes until it is created
 * again, or build it inside a frame.
 *
 * The lead's word of 2026-12-03, after the ocean was found to be in the title's picture by its chunk alone
 * (`brdf_water`, which the core's deferred lighting includes): a reading is not enough - the next feature added
 * late must fail here BY NAME.
 *
 * What is read: every `*.ts` of a package's directory but its tests and its lab pages; a chunk registered is a
 * `shaders.register(<name>, ...)` (or any `.register('<literal>', ...)`: a library held under another name); a
 * chunk included is an `#include "<name>"` in any source text. A name that is not a string literal cannot be
 * read and fails a second-stage package: state it as a literal or move the package to the first stage.
 */
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { TITLE_PICTURE_PACKAGES, TITLE_PICTURE_PIPELINES, startsBeforeFirstFrame, titlePicturePipeline } from '@/app/startStages';

const root = path.resolve(__dirname, '..', '..', '..');

/** Where each render package's sources are (src/app/features.ts builds every feature through its package's factory). */
const SOURCES: Record<string, string> = {
  terrain: 'src/render/terrain',
  giants: 'src/render/giants',
  vehicle: 'src/render/vehicle',
  ocean: 'src/render/ocean',
  sky: 'src/render/sky',
  atmosphere: 'src/render/atmosphere',
  vfx: 'src/render/vfx',
  cockpit: 'src/render/cockpit',
  map: 'src/map',
};
const CORE = 'src/render/core';

function sourcesOf(dir: string): { file: string; text: string }[] {
  const out: { file: string; text: string }[] = [];
  const walk = (d: string): void => {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const p = path.join(d, e.name);
      if (e.isDirectory()) {
        if (e.name !== 'lab') walk(p);
      } else if (e.name.endsWith('.ts') && !e.name.endsWith('.test.ts')) out.push({ file: path.relative(root, p).replaceAll('\\', '/'), text: fs.readFileSync(p, 'utf8') });
    }
  };
  walk(path.join(root, dir));
  return out;
}

interface Chunks {
  /** Chunk name -> the file that registers it. */
  registered: Map<string, string>;
  /** Chunk name -> a file that includes it. */
  included: Map<string, string>;
  /** `shaders.register(` calls whose name is not a string literal: file and the text after the parenthesis. */
  unreadable: { file: string; text: string }[];
}

function chunksOf(dir: string): Chunks {
  const c: Chunks = { registered: new Map(), included: new Map(), unreadable: [] };
  for (const { file, text } of sourcesOf(dir)) {
    for (const m of text.matchAll(/\.register\(\s*(['"`])([^'"`$]+)\1/g)) if (!c.registered.has(m[2]!)) c.registered.set(m[2]!, file);
    for (const m of text.matchAll(/shaders\.register\(\s*([^'"`\s][^,)]*|`[^`]*\$[^`]*`)/g)) c.unreadable.push({ file, text: m[1]!.trim() });
    for (const m of text.matchAll(/#include\s+"([^"]+)"/g)) if (!c.included.has(m[1]!)) c.included.set(m[1]!, file);
  }
  return c;
}

/** The packages the game's features are made of, as src/app/features.ts lists them: `['<package>', <feature>]`. */
function gamePackages(): string[] {
  const text = fs.readFileSync(path.join(root, 'src', 'app', 'features.ts'), 'utf8');
  const entries = /const entries: \[string, RenderFeature\]\[\] = \[([\s\S]*?)\];/.exec(text);
  if (!entries) throw new Error('src/app/features.ts: the list `entries` of [package, feature] was not found');
  return [...new Set([...entries[1]!.matchAll(/\[\s*'([^']+)'\s*,/g)].map((m) => m[1]!))];
}

/** Every breach of the rule for a choice of first-stage packages, each in words that name the package, the chunk and the file. */
function breaches(packages: readonly string[], isFirst: (pkg: string) => boolean): string[] {
  const core = chunksOf(CORE);
  const chunks = new Map(packages.map((p) => [p, chunksOf(SOURCES[p]!)]));
  const firstStage: [string, Chunks][] = [['the render core', core], ...packages.filter(isFirst).map((p): [string, Chunks] => [p, chunks.get(p)!])];
  const out: string[] = [];
  for (const p of packages.filter((x) => !isFirst(x))) {
    const mine = chunks.get(p)!;
    for (const u of mine.unreadable) out.push(`${p} (second stage) registers a chunk whose name cannot be read: shaders.register(${u.text} ... in ${u.file}`);
    for (const [name, file] of mine.registered) {
      for (const [owner, c] of firstStage) {
        if (c.registered.has(name)) out.push(`${p} (second stage) replaces the chunk "${name}" of ${owner} (${file}; registered in ${c.registered.get(name)})`);
        if (c.included.has(name)) out.push(`${p} (second stage) registers the chunk "${name}" (${file}), which ${owner} includes (${c.included.get(name)})`);
      }
    }
  }
  return out;
}

describe('the staged start: what a late package may register', () => {
  const packages = gamePackages();

  it('knows where every package of the game has its sources', () => {
    expect(packages.length).toBeGreaterThanOrEqual(8);
    for (const p of packages) expect(SOURCES[p], `the package "${p}" of src/app/features.ts has no source directory in this test: add it to SOURCES`).toBeDefined();
    for (const p of TITLE_PICTURE_PACKAGES) expect(packages, `"${p}" of TITLE_PICTURE_PACKAGES is a package of src/app/features.ts`).toContain(p);
  });

  it('reads the chunks it is about: the core\'s defaults, the first stage\'s replacements, the late packages\' own', () => {
    const core = chunksOf(CORE);
    for (const name of ['frame', 'brdf_water', 'brdf_terrain', 'brdf_regolith', 'cloud_shadow', 'atmosphere_common']) expect(core.registered.has(name), `the core registers "${name}"`).toBe(true);
    expect(core.included.get('brdf_water'), 'the core\'s lighting includes brdf_water').toContain('lighting');
    expect([...chunksOf(SOURCES['ocean']!).registered.keys()]).toEqual(expect.arrayContaining(['brdf_water', 'ocean_waves']));
    expect([...chunksOf(SOURCES['terrain']!).registered.keys()]).toEqual(expect.arrayContaining(['brdf_terrain', 'brdf_regolith']));
    // The effects register theirs with the name on the line after the parenthesis: read all the same.
    expect([...chunksOf(SOURCES['vfx']!).registered.keys()]).toEqual(expect.arrayContaining(['vfx_common', 'vfx_volume']));
    expect([...chunksOf(SOURCES['cockpit']!).registered.keys()]).toContain('cockpit_cabin');
  });

  it('no package of the second stage registers a chunk that the core or a first-stage package registers or includes', () => {
    expect(breaches(packages, startsBeforeFirstFrame)).toEqual([]);
  });

  it('has teeth: with the ocean in the second stage it fails by name (brdf_water, which the core registers and its lighting includes)', () => {
    const without = breaches(packages, (p) => p !== 'ocean' && startsBeforeFirstFrame(p));
    expect(without.some((b) => b.startsWith('ocean (second stage) replaces the chunk "brdf_water" of the render core'))).toBe(true);
    expect(without.some((b) => b.startsWith('ocean (second stage) registers the chunk "brdf_water"') && b.includes('which the render core includes (src/render/core/lighting/'))).toBe(true);
    // And with the terrain there: the land's and the regolith's BRDF.
    const late = breaches(packages, (p) => p !== 'terrain' && startsBeforeFirstFrame(p));
    expect(late.some((b) => b.includes('"brdf_terrain"'))).toBe(true);
    expect(late.some((b) => b.includes('"brdf_regolith"'))).toBe(true);
  });

  it('has teeth: a chunk name that is not a literal is refused for a second-stage package', () => {
    // (The ocean's sources have none either: the reading below is of text made here.)
    const text = 'ctx.shaders.register(`vfx_${kind}`, WGSL);\n core.shaders.register(nameOf(kind), WGSL);\n c.shaders.register(\n  \'vfx_fixed\',\n  WGSL);';
    const unreadable = [...text.matchAll(/shaders\.register\(\s*([^'"`\s][^,)]*|`[^`]*\$[^`]*`)/g)].map((m) => m[1]!.trim());
    expect(unreadable).toEqual(['`vfx_${kind}`', 'nameOf(kind']);
    for (const p of packages.filter((x) => !startsBeforeFirstFrame(x))) expect(chunksOf(SOURCES[p]!).unreadable, `${p}: every chunk name is a literal`).toEqual([]);
  });
});

/** Every label written as a plain literal `label: '<x>'` in a package's sources. */
function literalLabels(dir: string): string[] {
  const out = new Set<string>();
  for (const { text } of sourcesOf(dir)) for (const m of text.matchAll(/label:\s*'([^']+)'/g)) out.add(m[1]!);
  return [...out];
}

describe("the title's first frame waits for its own picture's pipelines by label (request app-integration-38)", () => {
  it("names the labels run c14 asked for before the first frame that the menu's orbit draws, and not the near sea's", () => {
    // run c14's `slowestPipelinesBeforeTheFirstFrame` (out/app-integration-1/coldstart-packcache-1-candidate-boot-pack-c14.json)
    for (const label of ['atmosphere.cloudMarchFine', 'atmosphere.cloudMarch', 'atmosphere.march', 'atmosphere.cloudNoise', 'atmosphere.skyView', 'atmosphere.aerial', 'atmosphere.cloudShadowMips']) expect(titlePicturePipeline(label), label).toBe(true);
    expect(titlePicturePipeline('ocean.surface')).toBe(false);
    // (The core's own are waited for by the core whatever the host names.)
    expect(titlePicturePipeline('core.lighting')).toBe(false);
  });

  it("names every pipeline the terrain labels in its sources and none of the ocean's", () => {
    const terrain = literalLabels(SOURCES['terrain']!).filter((l) => l.includes('.') && !/\s/.test(l));
    expect(terrain.length).toBeGreaterThan(10);
    for (const l of terrain) expect(titlePicturePipeline(l), `terrain's "${l}"`).toBe(true);
    const ocean = literalLabels(SOURCES['ocean']!).filter((l) => l.startsWith('ocean.'));
    expect(ocean).toContain('ocean.depthRead');
    for (const l of ocean) expect(titlePicturePipeline(l), `ocean's "${l}"`).toBe(false);
  });

  it('names a prefix for every first-stage package but the ocean, and none for a package that starts behind the first frame', () => {
    for (const p of TITLE_PICTURE_PACKAGES) expect(TITLE_PICTURE_PIPELINES.includes(`${p}.`), p).toBe(p !== 'ocean');
    for (const p of gamePackages().filter((x) => !startsBeforeFirstFrame(x))) expect(titlePicturePipeline(`${p}.anything`), p).toBe(false);
  });
});
