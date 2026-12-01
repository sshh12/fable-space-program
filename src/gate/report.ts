/**
 * The capability gate's pure part (ARCHITECTURE 24, frontend-ux 9.1-9.2): the report, the adapter class, the
 * mobile rule, the browser family, the operating system and the two keys of the stored graphics settings.
 * The gate runs before the main bundle, so it imports NOTHING (tools/dev/boundaries.test.ts): the required
 * features and limits and the class table are copies of src/core/gpu/device.ts, and
 * tests/unit/bench/gate.test.ts holds the two equal, and this report assignable to the contract's
 * `CapabilityReport` (src/core/contracts/net.ts).
 */

/** Why the gate blocks (the contract's `CapabilityReport.reason`). */
export type GateReason = 'mobile' | 'noWebGpu' | 'noAdapter' | 'fallbackAdapter' | 'missingFeature' | 'lowLimits' | 'deviceFailed' | 'missingApi';

/** Structurally the contract's `CapabilityReport` (net.ts). Only vendor, architecture, browser and the reason may leave the client. */
export interface GateReport {
  pass: boolean;
  reason: GateReason | null;
  reasonText: string | null;
  vendor: string;
  architecture: string;
  adapterClass: 'discrete' | 'integrated' | 'unknown';
  features: string[];
  limits: Record<string, number>;
  browser: string;
  untestedBrowser: boolean;
  mobile: boolean;
  /** The DISPLAY in device pixels (the screen, not the window: page zoom and the window's size do not change it). */
  displayPx: [number, number];
  dpr: number;
  refreshHz: number | null;
  /** The key the graphics settings are stored under: the ADAPTER only (`adapterKeyOf`). */
  fingerprint: string;
}

/** Copy of REQUIRED_FEATURES (src/core/gpu/device.ts). */
export const GATE_REQUIRED_FEATURES = ['float32-filterable', 'depth-clip-control', 'texture-compression-bc'] as const;

/** Copy of MIN_LIMITS (src/core/gpu/device.ts). */
export const GATE_MIN_LIMITS: Readonly<Record<string, number>> = {
  maxTextureDimension2D: 8192,
  maxTextureArrayLayers: 2048,
  maxBufferSize: 1 << 30,
  maxStorageBufferBindingSize: 1 << 30,
  maxSampledTexturesPerShaderStage: 32,
  maxStorageBuffersPerShaderStage: 10,
  maxStorageTexturesPerShaderStage: 8,
  maxColorAttachmentBytesPerSample: 64,
  maxBindGroups: 4,
};

/** Plain words for the block page (frontend-ux 9.7: "the list, in plain words"). */
export const FEATURE_WORDS: Readonly<Record<string, string>> = {
  'float32-filterable': 'filtered 32-bit float textures (float32-filterable)',
  'depth-clip-control': 'depth clip control (depth-clip-control)',
  'texture-compression-bc': 'the compressed texture format BC (texture-compression-bc)',
};
export const LIMIT_WORDS: Readonly<Record<string, string>> = {
  maxTextureDimension2D: 'large textures',
  maxTextureArrayLayers: 'texture arrays with many layers',
  maxBufferSize: 'large GPU buffers',
  maxStorageBufferBindingSize: 'large storage buffers',
  maxSampledTexturesPerShaderStage: 'many textures per shader',
  maxStorageBuffersPerShaderStage: 'many storage buffers per shader',
  maxStorageTexturesPerShaderStage: 'many storage textures per shader',
  maxColorAttachmentBytesPerSample: 'wide render targets',
  maxBindGroups: 'enough bind groups',
};

// ------------------------------------------------------------------------------------- the adapter class
//
// Copy of the class table of src/core/gpu/device.ts (`classifyAdapter`). `adapter.info.vendor` and
// `.architecture` are what Chrome reports from Dawn's GPU list: src/dawn/gpu_info.json of the Dawn
// repository, read at revision cf74b1adf2d96d8ce833aad3313f1c5356397c26 (2026-05-05), spelled by its
// generator (generator/dawn_gpu_info_generator.py, `Name.js_enum_case`: lower case, a hyphen between the
// words of a name except after a digit: "Gen 12 HP" is `gen-12hp`, "Xe 2 HPG" is `xe-2hpg`, "RDNA 3" is
// `rdna-3`, "Img Tec" is `img-tec`). The table is matched on the letters and digits alone, so a spelling
// with the hyphens elsewhere still finds its row.

/**
 * Intel architectures of that file, by class. "Gen 12 HP" (device ids 0x4F00, 0x5600) is the Arc A-series
 * and "Xe 2 HPG" (0xE200) the Arc B-series: discrete cards. Every other one is the graphics of a processor.
 * An Intel architecture that is not a key here is 'unknown' (a middle seed), never integrated.
 */
const INTEL_ARCHITECTURES: Readonly<Record<string, 'discrete' | 'integrated'>> = {
  gen7: 'integrated',
  gen8: 'integrated',
  gen9: 'integrated',
  gen11: 'integrated',
  gen12lp: 'integrated',
  gen12hp: 'discrete',
  xelpg: 'integrated',
  xe2lpg: 'integrated',
  xe2hpg: 'discrete',
  xe3lpg: 'integrated',
  xe3lpgxs: 'integrated',
};
/** Vendors whose every adapter is the graphics of a system-on-chip, or a software rasteriser (the file's vendor names). */
const INTEGRATED_VENDORS: Readonly<Record<string, true>> = { apple: true, qualcomm: true, arm: true, 'img-tec': true, broadcom: true, samsung: true, huawei: true, verisilicon: true, google: true, mesa: true, microsoft: true };
/** Only consulted when the browser fills `description` (developer flags, some drivers). */
const INTEGRATED_NAME = /\b(uhd|iris|hd graphics|radeon\(tm\) graphics|radeon graphics|radeon \d{3}m|vega \d+ graphics|swiftshader|llvmpipe|basic render)\b/i;
const DISCRETE_NAME = /\b(arc|geforce|rtx|gtx|quadro|radeon rx|radeon pro)\b/i;

/**
 * The adapter class hint: the same rules as `classifyAdapter` of src/core/gpu/device.ts.
 *  - NVIDIA: every WebGPU-capable NVIDIA adapter of a desktop browser is a discrete GPU.
 *  - Intel: by the architecture table; then a filled description; else 'unknown'.
 *  - AMD: the same architecture names cover desktop cards and processors' graphics (RDNA 3 is the RX 7900 and
 *    the 780M), so AMD is 'unknown' unless a filled description names the part.
 *  - The system-on-chip vendors and the software rasterisers: integrated.
 * The class only seeds the preset the one-second probe starts from (src/bench/calibration.ts): the
 * measurement decides, whatever the class.
 */
export function gateClassify(vendor: string, architecture: string, description: string): GateReport['adapterClass'] {
  const v = vendor.toLowerCase();
  const a = architecture.toLowerCase().replace(/[^a-z0-9]/g, '');
  if (v === 'nvidia') return 'discrete';
  if (v === 'intel') {
    const known = INTEL_ARCHITECTURES[a];
    if (known) return known;
    if (description && DISCRETE_NAME.test(description)) return 'discrete';
    if (description && INTEGRATED_NAME.test(description)) return 'integrated';
    return 'unknown';
  }
  if (INTEGRATED_VENDORS[v] === true) return 'integrated';
  if (description && INTEGRATED_NAME.test(description)) return 'integrated';
  if (description && DISCRETE_NAME.test(description)) return 'discrete';
  return 'unknown';
}

// --------------------------------------------------------------------------------------- the mobile rule

/** What the mobile rule reads (frontend-ux 9.1 check 1, fact 3). */
export interface MobileSignals {
  userAgent: string;
  /** navigator.userAgentData?.mobile (undefined where the browser has no client hints). */
  uaDataMobile: boolean | undefined;
  platform: string;
  maxTouchPoints: number;
  /** matchMedia('(pointer: coarse)') and matchMedia('(any-pointer: fine)'). */
  coarsePointer: boolean;
  anyFinePointer: boolean;
}

const MOBILE_UA = /\b(Android|iPhone|iPod|iPad|Mobile|Windows Phone|webOS|BlackBerry|Opera Mini|IEMobile)\b/;

/** The operating system, for the block page's copy (the steps differ per system). */
export type GateOs = 'windows' | 'mac' | 'linux' | 'chromeos' | 'other';

export function osOf(userAgent: string, platform: string): GateOs {
  if (/\bCrOS\b/.test(userAgent)) return 'chromeos';
  if (/^Win/i.test(platform) || /\bWindows NT\b/.test(userAgent)) return 'windows';
  if (/^Mac/i.test(platform) || /\bMac OS X\b/.test(userAgent)) return 'mac';
  if (/Linux|X11/i.test(platform) || /\b(Linux|X11)\b/.test(userAgent)) return 'linux';
  return 'other';
}

/** A touch screen is the only pointer (no mouse, no trackpad). */
const touchOnly = (s: MobileSignals): boolean => s.coarsePointer && !s.anyFinePointer;

/**
 * A desktop operating system on a desktop processor: Windows, ChromeOS, or Linux that is not on an ARM chip
 * (Android's "desktop site" mode sends a Linux desktop user agent, but its `navigator.platform` stays ARM).
 */
function desktopSystem(s: MobileSignals): boolean {
  const os = osOf(s.userAgent, s.platform);
  if (os === 'windows' || os === 'chromeos') return true;
  return os === 'linux' && !/arm|aarch64/i.test(s.platform);
}

/**
 * Phone or tablet: the client hint, then the user-agent patterns, then iPadOS (a desktop user agent on
 * 'MacIntel' with a touch screen), then a touch screen as the only pointer on anything that is not a desktop
 * operating system. WebGPU being present says nothing: Chrome on Android and iPadOS Safari 26 have it.
 *
 * A Windows 2-in-1 with its keyboard detached, and a Chromebook folded into tablet mode, are desktop
 * computers without their keyboard, not phones: they pass this rule and get the `needsKeyboard` notice.
 */
export function isMobile(s: MobileSignals): boolean {
  if (s.uaDataMobile === true) return true;
  if (MOBILE_UA.test(s.userAgent)) return true;
  if (s.platform === 'MacIntel' && s.maxTouchPoints > 1) return true;
  return touchOnly(s) && !desktopSystem(s);
}

/** A desktop computer whose only pointer is its touch screen (a 2-in-1 without its keyboard): a notice, not a block. */
export function needsKeyboard(s: MobileSignals): boolean {
  return !isMobile(s) && touchOnly(s);
}

/** Browser family and major version from the client hints (or the user agent), and whether it is a tested one (desktop Chrome or Edge). */
export function browserOf(brands: readonly { brand: string; version: string }[] | undefined, userAgent: string): { browser: string; untested: boolean } {
  const list = brands || [];
  const pick = (name: string): string | null => {
    for (const b of list) if (b.brand === name) return b.version;
    return null;
  };
  const edge = pick('Microsoft Edge');
  if (edge) return { browser: `Edge ${edge}`, untested: false };
  const chrome = pick('Google Chrome');
  if (chrome) return { browser: `Chrome ${chrome}`, untested: false };
  for (const b of list) if (!/not.?a.?brand|chromium/i.test(b.brand)) return { browser: `${b.brand} ${b.version}`, untested: true };
  const m = /\b(Edg|Chrome|Firefox|Version)\/(\d+)/.exec(userAgent);
  if (!m) return { browser: 'unknown', untested: true };
  const family = m[1] === 'Edg' ? 'Edge' : m[1] === 'Version' ? 'Safari' : String(m[1]);
  const untested = !(family === 'Edge' || (family === 'Chrome' && !/\bOPR\//.test(userAgent)));
  return { browser: `${family} ${m[2]}`, untested };
}

/**
 * A 64-bit hash of a string as 16 hex digits: two 32-bit FNV-1a lanes with different offsets. Written with
 * Math.imul and no BigInt, and no `?.` and no `??` anywhere in the gate's sources (the build compiles the gate
 * for old browsers, tools/server/gatePlugin.ts; the development page serves these files as they are).
 */
export function hash64(text: string): string {
  let a = 0x811c9dc5;
  let b = 0x050c5d1f;
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i);
    a = Math.imul(a ^ c, 0x01000193);
    b = Math.imul(b ^ c, 0x01000193) ^ (a >>> 15);
  }
  const hex = (x: number): string => ('00000000' + (x >>> 0).toString(16)).slice(-8);
  return hex(a) + hex(b);
}

/**
 * The key the graphics settings are stored under: the ADAPTER and nothing else (vendor, architecture, and the
 * device and description where the browser fills them). A new browser version, another window size, page
 * zoom or another display never changes it, so the player's own settings are never lost to one of them; a
 * laptop that switches between two GPUs has two keys and keeps both sets. (frontend-ux 9.6 listed features,
 * limits, the browser's major version, a display bucket and dpr in the key: review finding 4 showed what
 * that costs, and the lead decided on the adapter alone.)
 */
export function adapterKeyOf(a: { vendor: string; architecture: string; device?: string; description?: string }): string {
  return hash64(['adapter', a.vendor.toLowerCase(), a.architecture.toLowerCase(), (a.device || '').toLowerCase(), (a.description || '').toLowerCase()].join('|'));
}

/**
 * What a calibration was measured under, beside the adapter: the browser family and major version and the
 * display's pixel count in half-stop buckets. A stored calibration whose context differs from today's is
 * STALE: it is offered again (src/bench/store.ts `staleReasons`), never forced, and what is applied does not
 * change. The display is the screen in device pixels (CSS size x dpr): page zoom and the window's size do
 * not move it.
 */
export interface CalibrationContext {
  /** 'Chrome 142'. */
  browser: string;
  /** round(2 x log2(display pixels)): 1080p is 42, 1440p 44, 4K 46. */
  displayBucket: number;
}

export function contextOf(r: Pick<GateReport, 'browser' | 'displayPx'>): CalibrationContext {
  const m = /(\d+)/.exec(r.browser);
  const family = r.browser.split(' ')[0] || 'unknown';
  return { browser: `${family} ${m ? m[1] : '0'}`, displayBucket: Math.round(2 * Math.log2(Math.max(1, r.displayPx[0] * r.displayPx[1]))) };
}
