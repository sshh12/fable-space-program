/**
 * The two forms of the deferred lighting's fragment shader (lighting/deferred.ts `LightingForm`; request
 * core-11): read as text. They differ only in where the direct BRDF is called - at each kind of light, or once
 * in a loop over the lights - and state every light by the same expressions.
 */
import { describe, expect, it } from 'vitest';
import { LIGHTING_FORM_DEFAULT, lightingSource } from '@/render/core/lighting/deferred';

/** Without comments, every run of white space one blank. */
const norm = (s: string): string =>
  s
    .replace(/\/\/[^\n]*/g, '')
    .replace(/\s+/g, ' ')
    .trim();
const count = (s: string, what: string): number => s.split(what).length - 1;

const sites = norm(lightingSource('BINDINGS;', 'sites'));
const loop = norm(lightingSource('BINDINGS;', 'loop'));
const SUN = '// ---- sun';

describe('the forms of the lighting shader', () => {
  it('has a default that is one of them', () => {
    expect(['sites', 'loop']).toContain(LIGHTING_FORM_DEFAULT);
  });

  it('are the same module before the lights and behind them', () => {
    const a = lightingSource('BINDINGS;', 'sites');
    const b = lightingSource('BINDINGS;', 'loop');
    expect(a.slice(0, a.indexOf(SUN))).toBe(b.slice(0, b.indexOf(SUN)));
    const tail = '// ---- map-view fill light';
    expect(a.slice(a.indexOf(tail))).toBe(b.slice(b.indexOf(tail)));
    expect(a.indexOf(SUN)).toBeGreaterThan(0);
    expect(a.indexOf(tail)).toBeGreaterThan(a.indexOf(SUN));
  });

  it("call the direct BRDF at three sites ('sites') or at one ('loop'), and the ambient BRDF once", () => {
    // (One more `brdfDirect(s` is the function's own declaration: `fn brdfDirect(s: Surface, ...`.)
    expect(count(sites, 'brdfDirect(s,')).toBe(3);
    expect(count(loop, 'brdfDirect(s,')).toBe(1);
    expect(count(sites, 'lit += brdfAmbient(s, amb);')).toBe(1);
    expect(count(loop, 'lit += brdfAmbient(s, amb);')).toBe(1);
  });

  it('state every light by the same expressions: its direction, its illuminance, its factor, and the product brdf * e * k', () => {
    // The sun.
    expect(sites).toContain('lit += brdfDirect(s, sunDir) * sunE * shadow;');
    expect(sites).toContain('let shadow = sampleSunShadowSoft(pos, nShadow, pix, soft) * aoc.y;');
    expect(loop).toContain('sunShadow = sampleSunShadowSoft(pos, nShadow, pix, soft) * aoc.y;');
    expect(loop).toContain('lightDir = sunDir; lightE = sunE; lightK = sunShadow; s.lightAlpha = 0.6 * frame.sunDir.w;');
    // The planetshine.
    expect(sites).toContain('lit += brdfDirect(s, sh.dir.xyz) * sh.illuminance.rgb * (g.ao * shVis);');
    expect(loop).toContain('lightDir = sh.dir.xyz; lightE = sh.illuminance.rgb; lightK = g.ao * shVis;');
    expect(sites).toContain('let sh = frame.shine[receiver * 2u + k];');
    expect(loop).toContain('let sh = frame.shine[receiver * 2u + (slot - 1u)];');
    // The local lights.
    expect(sites).toContain('lit += brdfDirect(s, ll.xyz) * frame.lights[i].intensity.rgb * (ll.w * vis);');
    expect(loop).toContain('lightDir = ll.xyz; lightE = frame.lights[i].intensity.rgb; lightK = ll.w * spotVis;');
    // The one product, and the ambient term behind the sun's slot with the sun's source size taken back.
    // (Round picture-stability 3: slot 0's product is read off the sum for the meter's sunlit share, SUN_LIT_FORMAT.)
    expect(loop).toContain('if (lightOn) { lit += brdfDirect(s, lightDir) * lightE * lightK; } if (slot == 0u) { sunLight = lit; s.lightAlpha = 0.0; lit += brdfAmbient(s, amb); }');
    expect(sites).toContain('lit += brdfDirect(s, sunDir) * sunE * shadow; } } let sunLight = lit; s.lightAlpha = 0.0;');
    expect(loop).toContain('let slots = 3u + min(frame.counts.y, MAX_LIGHTS);');
  });

  it("'sun-loop': the sites' sun and ambient term token for token, then the planetshine and the local lights at one site", () => {
    const a = lightingSource('BINDINGS;', 'sites');
    const b = lightingSource('BINDINGS;', 'sun-loop');
    const cut = '  // ---- planetshine';
    expect(b.slice(0, b.indexOf(cut))).toBe(a.slice(0, a.indexOf(cut)));
    const tail = '// ---- map-view fill light';
    expect(b.slice(b.indexOf(tail))).toBe(a.slice(a.indexOf(tail)));
    const two = norm(b);
    expect(count(two, 'brdfDirect(s,')).toBe(2);
    expect(two).toContain('lit += brdfDirect(s, sunDir) * sunE * shadow;');
    expect(count(two, 'lit += brdfAmbient(s, amb);')).toBe(1);
    expect(two).toContain('let slots = 2u + min(frame.counts.y, MAX_LIGHTS);');
    expect(two).toContain('let sh = frame.shine[receiver * 2u + slot];');
    expect(two).toContain('lightDir = sh.dir.xyz; lightE = sh.illuminance.rgb; lightK = g.ao * shVis;');
    expect(two).toContain('let i = slot - 2u;');
    expect(two).toContain('lightDir = ll.xyz; lightE = frame.lights[i].intensity.rgb; lightK = ll.w * spotVis;');
    expect(two).toContain('if (lightOn) { lit += brdfDirect(s, lightDir) * lightE * lightK; } }');
  });

  it('hand the ambient BRDF the same input, statement for statement', () => {
    const input = (s: string): string => s.slice(s.indexOf('var amb: AmbientInput;'), s.indexOf('amb.skyReflection = mix(skyHorizontal / PI, sv, near); }') + 1);
    expect(input(sites).length).toBeGreaterThan(1000);
    expect(input(loop)).toBe(input(sites));
  });
});
