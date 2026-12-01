/**
 * The menu's screens, second half: My Ships (what is kept, for how long and why; resume, rename, abandon with
 * its confirmation), the rules ("How this universe works": four large read-outs, the detail behind them),
 * Credits, the controls reference and Settings. See screens.ts for how a screen is built and patched.
 */
import type { PadClass, ShipRecord } from '@/core/contracts/net';
import { presentableVehicleIds } from '@/core/access/presentable';
import { padsOf } from '@/core/defs/sites';
import { clipText, el, focusable, keyCap, playerText, scrollBox, setText, withUnit } from './dom/kit';
import { PAD_CLASSES, padHosts } from './pads';
import { formatSpan, isNever, retentionSentence, rulesView, type PadsByClass } from './rulesView';
import { button, NAME_MAX, primary, readout, row, titles, type ScreenCtx, type ScreenView } from './screens';

const cap = (s: string): string => (s.length > 0 ? s.charAt(0).toUpperCase() + s.slice(1) : s);
const isolate = (s: string, max = NAME_MAX): string => `⁨${clipText(s, max)}⁩`;

// ---------------------------------------------------------------------------------------------- my ships

function where(s: ShipRecord, ctx: ScreenCtx): string {
  const body = ctx.deps.defs.bodies[s.bodyId]?.name ?? s.bodyId;
  if (s.orbit && s.situation === 'orbiting') return `Orbiting ${body} · ${withUnit(ctx.deps.format.apsis(s.orbit.apoapsisAltitude))} × ${withUnit(ctx.deps.format.apsis(s.orbit.periapsisAltitude))}`;
  return `${cap(s.situation)} · ${body}`;
}

/** How long a ship is still kept, coarse: "13 days", "22 h", "40 min"; and whether that is soon (the last day). */
function keptFor(s: ShipRecord, now: number, span: (seconds: number) => string): { value: string; caption: string; soon: boolean } {
  if (s.expiry.atWallMs === null) return { value: 'Kept', caption: s.sessionState === 'idle' ? 'no end date' : 'while it is flown', soon: false };
  const left = Math.max(0, (s.expiry.atWallMs - now) / 1000);
  const soon = left < 86400;
  return { value: span(left), caption: soon ? 'left · expires soon' : 'kept for', soon };
}

/** Why a ship cannot be resumed from here, or null when it can. */
function resumeBlock(s: ShipRecord, shown: boolean, linkUp: boolean): string | null {
  if (!linkUp) return 'The universe cannot be reached now.';
  if (s.sessionState === 'flownHere') return 'You are flying it in this session.';
  if (s.sessionState === 'flownElsewhere') return 'It is flown from another tab or device of yours.';
  if (s.sessionState === 'flownByOther') return `It is docked and ${s.flownBy !== null ? isolate(s.flownBy) : 'another pilot'} has the helm.`;
  if (!shown) return 'Its craft cannot be drawn yet: its models are still being built.';
  return null;
}

export function shipsScreen(ctx: ScreenCtx): ScreenView {
  const { deps } = ctx;
  const universe = deps.lobby.universe;
  const rules = deps.lobby.stores.rules.get();
  const span = (s: number): string => formatSpan(s, (x, d = 0) => deps.format.number(x, d));
  const offered = new Set(presentableVehicleIds(deps.defs));
  const shipsNow = (): readonly ShipRecord[] => deps.lobby.stores.ships.get();
  const ships = shipsNow();
  if (!ctx.sel.shipId || !ships.some((s) => s.vesselId === ctx.sel.shipId)) ctx.sel.shipId = ships[0]?.vesselId ?? null;
  const selected = (): ShipRecord | undefined => shipsNow().find((s) => s.vesselId === ctx.sel.shipId);
  const resume = (s: ShipRecord): void => {
    if (resumeBlock(s, offered.has(s.vehicleId), ctx.linkUp()) !== null) return;
    ctx.sel.shipId = s.vesselId;
    deps.intent({ kind: 'resume', vesselId: s.vesselId });
    ctx.send({ type: 'resume' });
  };
  const rename = (): boolean => {
    const s = selected();
    if (!s || !ctx.linkUp()) return false;
    ctx.modal({
      name: 'rename',
      title: 'Rename this ship',
      body: ['Everyone sees the name above the craft.'],
      field: { label: 'Name', value: s.name, maxLength: NAME_MAX },
      primary: {
        text: 'Rename',
        run: async (value) => {
          const next = value.trim();
          if (next.length === 0) return 'A ship needs a name.';
          if (next === s.name) return null;
          const r = await universe.rename(s.craftId, next).catch((e: unknown) => ({ ok: false as const, reason: e instanceof Error ? e.message : String(e) }));
          if (!r.ok) return r.reason ?? 'The name was not accepted.';
          ctx.note(`Renamed to ${isolate(next)}.`);
          return null;
        },
      },
      secondary: { text: 'Keep the name' },
    });
    return true;
  };
  const abandon = (): boolean => {
    const s = selected();
    if (!s || !ctx.linkUp()) return false;
    // The rule's effect, in the player's words (ARCHITECTURE 15.5; frontend-ux 5.12): what happens, when, and that it cannot be undone.
    const effect = s.isAssembly
      ? `It stays docked to its station, unowned, and keeps counting against your ${deps.format.number(rules.expiry.shipSlots)} ships until the station is gone.`
      : isNever(rules.expiry.unownedCraftRetention)
        ? 'It becomes unowned at once and stays where it is.'
        : `It becomes unowned at once and is removed ${span(rules.expiry.unownedCraftRetention)} later.`;
    ctx.modal({
      name: 'abandon',
      tone: 'warn',
      title: 'Abandon this ship?',
      body: [el('p', 'sh-body', playerText(s.name, NAME_MAX), ` · ${where(s, ctx)}`), effect, 'Nobody can take it back, you included.'],
      primary: {
        text: 'Abandon it',
        run: async () => {
          const r = await universe.abandon(s.craftId).catch((e: unknown) => ({ ok: false as const, reason: e instanceof Error ? e.message : String(e) }));
          if (!r.ok) return r.reason ?? 'The ship could not be abandoned.';
          ctx.note(`${isolate(s.name)} is abandoned.`);
          return null;
        },
      },
      secondary: { text: 'Keep it' },
    });
    return true;
  };

  const slots = el('span', '', '');
  const list = el('div', 'sh-list');
  const parts = ships.map((s) => {
    const r = row(`ship-${s.vesselId}`, 'sh-none', playerText(s.name, NAME_MAX), '', '', '', () => resume(s), false);
    list.append(r.row);
    return { id: s.vesselId, parts: r };
  });
  const detail = el('div', 'sh-group');
  detail.dataset['testid'] = 'ship-detail';
  const why = el('p', 'sh-body', '');
  const block = el('p', 'sh-body sh-dim', '');
  const facts = el('p', 'sh-body sh-dim', '');
  const actions = el('div', 'sh-btns', button('ship-rename', 'Rename', () => void rename(), deps.keys.label('KeyR')), button('ship-abandon', 'Abandon', () => void abandon(), deps.keys.label('Delete')), button('ship-track', 'Show on the map', () => void track(), deps.keys.label('KeyF')));
  const track = (): boolean => {
    const s = selected();
    if (!s) return false;
    deps.intent({ kind: 'trackShip', vesselId: s.vesselId });
    return true;
  };
  detail.append(el('div', 'sh-label', 'Why it is kept'), why, facts, block, actions);
  const go = primary('ship-resume', 'Resume', '', () => {
    const s = selected();
    if (s) resume(s);
  }, deps.keys.label('Enter'));
  const body = scrollBox('ships', ships.length > 0 ? list : el('p', 'sh-note', 'No ship yet. A ship you fly is kept here.'), ships.length > 0 ? detail : null);
  const main = el('div', 'sh-rail-body', titles('My ships', slots), body);
  const live = (): void => {
    const now = deps.wallNow();
    const all = shipsNow();
    setText(slots, `${deps.format.number(all.length)} of ${deps.format.number(rules.expiry.shipSlots)} ships`);
    for (const p of parts) {
      const s = all.find((x) => x.vesselId === p.id);
      if (!s) continue;
      const k = keptFor(s, now, span);
      const vehicle = deps.defs.vehicles[s.vehicleId]?.name ?? s.vehicleId;
      setText(p.parts.sub, `${vehicle} · ${where(s, ctx)}`);
      setText(p.parts.value, k.value);
      setText(p.parts.caption, k.caption);
      p.parts.value.className = k.soon ? 'sh-warn' : '';
      p.parts.mark.className = `sh-mark ${s.sessionState === 'idle' ? 'sh-free' : 'sh-busy'}`;
      p.parts.row.classList.toggle('is-selected', s.vesselId === ctx.sel.shipId);
    }
    const s = selected();
    if (!s) return;
    const b = resumeBlock(s, offered.has(s.vehicleId), ctx.linkUp());
    // What renews what, as ARCHITECTURE 15.5 has it: the server's own reason first, then the rule.
    why.replaceChildren(playerText(s.expiry.reasonText, 160), s.expiry.protectedBy !== null ? ` Kept by ${isolate(s.expiry.protectedBy)}'s visits too.` : '', ` ${retentionSentence(rules, deps.format)}`);
    setText(facts, `${s.crew > 0 ? `${deps.format.number(s.crew)} crew · ` : ''}Δv left ${withUnit(deps.format.deltaV(s.deltaVRemaining))}${s.nodesSaved > 0 ? ` · ${deps.format.number(s.nodesSaved)} planned burns saved` : ''}`);
    setText(block, b ?? '');
    block.hidden = b === null;
    go.root.setAttribute('aria-disabled', String(b !== null));
    setText(go.sub, b !== null ? 'Cannot be resumed now' : clipText(s.name, NAME_MAX));
  };
  live();
  return {
    main,
    foot: ships.length > 0 ? go.root : null,
    chrome: 'frame',
    bar: 'tabs',
    prompts: () => {
      const s = selected();
      if (!s) return [{ action: 'menu:back', text: 'Back' }];
      const can = resumeBlock(s, offered.has(s.vehicleId), ctx.linkUp()) === null;
      return [...(can ? [{ action: 'menu:activate', text: 'Resume' }] : []), ...(ctx.linkUp() ? [{ action: 'menu:edit', text: 'Rename' }, { action: 'menu:remove', text: 'Abandon' }] : []), { action: 'menu:secondary', text: 'Map' }, { action: 'menu:back', text: 'Back' }];
    },
    actions: { 'menu:secondary': track, 'menu:edit': rename, 'menu:remove': abandon },
    focus: ctx.sel.shipId ? `ship-${ctx.sel.shipId}` : undefined,
    hero: () => ({ subject: 'earth' }),
    key: () => shipsNow().map((s) => `${s.vesselId}:${s.name}`).join('|'),
    live,
    onFocus: (id) => {
      if (!id.startsWith('ship-')) return;
      const sid = id.slice('ship-'.length);
      if (shipsNow().some((s) => s.vesselId === sid) && sid !== ctx.sel.shipId) {
        ctx.sel.shipId = sid;
        live();
      }
    },
  };
}

// ---------------------------------------------------------------------------------------------- the rules

/** Pads a vehicle of each class may use across the launch complex, counted from the site files. */
function padsByClass(ctx: ScreenCtx): PadsByClass {
  const count = (vehicle: PadClass): number => Object.values(ctx.deps.defs.sites).reduce((n, site) => n + padsOf(site).filter((p) => padHosts(p.class, vehicle)).length, 0);
  return Object.fromEntries(PAD_CLASSES.map((c) => [c, count(c)])) as PadsByClass;
}

export function universeScreen(ctx: ScreenCtx): ScreenView {
  const { deps } = ctx;
  const rules = ctx.session.stores.rules.get();
  const view = rulesView(rules, deps.format, (ms) => new Date(ms).toISOString().slice(0, 10), padsByClass(ctx));
  const heads = el('div', 'sh-readouts sh-two');
  heads.dataset['testid'] = 'rule-headlines';
  for (const h of view.headlines) {
    const r = readout(h.label, h.value, h.caption, true).root;
    r.dataset['field'] = h.field;
    heads.append(r);
  }
  if (!ctx.sel.topic || !view.sections.some((s) => s.id === ctx.sel.topic)) ctx.sel.topic = view.sections[0]!.id;
  const list = el('div', 'sh-list');
  const rows = new Map<string, HTMLElement>();
  for (const s of view.sections) {
    const r = row(`rule-${s.id}`, 'sh-none', s.title, s.summary, null, null, () => show(s.id));
    rows.set(s.id, r.row);
    list.append(r.row);
  }
  const reading = el('div', 'sh-reading');
  reading.dataset['scrim'] = '';
  reading.dataset['testid'] = 'rules';
  const show = (id: string): void => {
    ctx.sel.topic = id;
    for (const [sid, r] of rows) r.classList.toggle('is-selected', sid === id);
    const s = view.sections.find((x) => x.id === id);
    if (!s) return;
    const lines = s.lines.map((l) => {
      const p = el('p', '', l.text);
      if (l.field) p.dataset['field'] = l.field;
      return p;
    });
    const report = s.id === 'shared' ? deps.capacityReport() : null;
    reading.dataset['section'] = s.id;
    reading.replaceChildren(el('h2', '', s.title), scrollBox(`rules-${s.id}`, ...lines, report ? el('h3', '', 'Capacity, as measured') : null, report ? el('p', '', report) : null));
  };
  show(ctx.sel.topic);
  const main = el('div', 'sh-rail-body', titles('How this universe works', `${view.heading} · ${view.effective}`), scrollBox('rule-topics', heads, list));
  return {
    main,
    stage: el('div', '', reading),
    chrome: 'frame',
    bar: ctx.state.main === 'hub' ? 'tabs' : 'none',
    prompts: () => [{ action: 'menu:activate', text: 'Read' }, { action: 'menu:back', text: 'Back' }],
    focus: `rule-${ctx.sel.topic}`,
    hero: () => ({ subject: ctx.state.main === 'hub' ? 'earth' : 'flight' }),
    key: () => `${rules.id}|${rules.version}`,
    onFocus: (id) => {
      if (id.startsWith('rule-') && id.slice(5) !== ctx.sel.topic) show(id.slice(5));
    },
  };
}

// ---------------------------------------------------------------------------------------------- credits, controls

interface CreditEntry {
  id: string;
  category?: string;
  title: string;
  author: string;
  licence: string;
  attribution: string;
}

/** The entries of the credits section (`visuals/credits`), in file order. */
export function creditEntries(sections: Record<string, unknown>): CreditEntry[] {
  const section = sections['visuals/credits'] as { entries?: CreditEntry[] } | undefined;
  return section?.entries ?? [];
}

export function creditsScreen(ctx: ScreenCtx): ScreenView {
  const entries = creditEntries(ctx.deps.defs.sections);
  const groups = new Map<string, CreditEntry[]>();
  for (const c of entries) {
    const g = c.category ?? 'Other';
    groups.set(g, [...(groups.get(g) ?? []), c]);
  }
  const reading = el('div', 'sh-reading');
  reading.dataset['scrim'] = '';
  reading.dataset['testid'] = 'credits';
  const heads = new Map<string, HTMLElement>();
  const nodes: HTMLElement[] = [];
  for (const [g, list] of groups) {
    const h = el('h3', '', cap(g));
    heads.set(g, h);
    nodes.push(h);
    for (const c of list) {
      // Every source's title, its attribution and its licence line, as the file states them.
      const e = el('div', 'sh-credit', el('b', '', c.title), el('span', '', c.attribution), el('i', '', c.licence));
      e.dataset['credit'] = c.id;
      nodes.push(e);
    }
  }
  reading.append(el('h2', '', 'Made with'), scrollBox('credits', ...nodes));
  const list = el('div', 'sh-list');
  for (const [g, items] of groups) {
    list.append(row(`credit-${g}`, 'sh-none', cap(g), `${ctx.deps.format.number(items.length)} ${items.length === 1 ? 'source' : 'sources'}`, null, null, () => heads.get(g)?.scrollIntoView({ block: 'start' })).row);
  }
  const main = el('div', 'sh-rail-body', titles('Credits', 'The data, sound and type this game is made with'), scrollBox('credit-groups', list));
  return {
    main,
    stage: el('div', '', reading),
    chrome: 'frame',
    bar: 'tabs',
    prompts: () => [{ action: 'menu:activate', text: 'Go to' }, { action: 'menu:back', text: 'Back' }],
    focus: groups.size > 0 ? `credit-${[...groups.keys()][0]}` : undefined,
    hero: () => ({ subject: 'earth' }),
    onFocus: (id) => {
      if (id.startsWith('credit-')) heads.get(id.slice(7))?.scrollIntoView({ block: 'start' });
    },
  };
}

/** What each menu action does, in words (the prompt bar names the meaning a screen gives the screen-specific ones). */
const MENU_ACTION_WORDS: Record<string, string> = {
  'menu:up': 'Move up',
  'menu:down': 'Move down',
  'menu:left': 'Move left',
  'menu:right': 'Move right',
  'menu:activate': 'Select',
  'menu:back': 'Back',
  'menu:prevTab': 'Previous tab',
  'menu:nextTab': 'Next tab',
  'menu:secondary': 'The second action of a screen (the bottom bar names it)',
  'menu:edit': 'Rename a ship · leave the launch queue',
  'menu:remove': 'Abandon a ship',
  'menu:stages': 'Hangar: take the stages apart',
  'menu:rotateLeft': 'Hangar: turn the craft left',
  'menu:rotateRight': 'Hangar: turn the craft right',
  'menu:zoomIn': 'Hangar: closer',
  'menu:zoomOut': 'Hangar: further away',
};

export function controlsScreen(ctx: ScreenCtx): ScreenView {
  const { keys } = ctx.deps;
  const reading = el('div', 'sh-reading');
  reading.dataset['scrim'] = '';
  reading.dataset['testid'] = 'controls';
  const nodes: HTMLElement[] = [];
  const table = (rows: { keys: readonly string[]; text: string }[]): HTMLElement => {
    const t = el('div', 'sh-keys');
    for (const r of rows) t.append(el('span', '', ...r.keys.map((k) => keyCap(k))), el('span', '', r.text));
    return t;
  };
  const byGroup = new Map<string, { keys: readonly string[]; text: string }[]>();
  for (const e of keys.flightHelp) byGroup.set(e.group, [...(byGroup.get(e.group) ?? []), { keys: e.keys, text: e.text }]);
  for (const [g, rows] of byGroup) nodes.push(el('h3', '', g), table(rows));
  const menuRows: { keys: readonly string[]; text: string }[] = [];
  const seen = new Set<string>();
  for (const k of keys.menu) {
    if (seen.has(k.action)) continue;
    seen.add(k.action);
    menuRows.push({ keys: keys.menu.filter((x) => x.action === k.action).map((x) => keys.label(x.code)), text: MENU_ACTION_WORDS[k.action] ?? k.action });
  }
  nodes.push(el('h3', '', 'Menu'), table(menuRows));
  reading.append(el('h2', '', 'Keys'), scrollBox('controls', ...nodes));
  const back = button('controls-back', 'Back', () => ctx.send({ type: 'back' }), keys.label('Escape'));
  const main = el('div', 'sh-rail-body', titles('Controls', 'Every key works without fullscreen. None needs Ctrl, Alt or the Windows key.'), scrollBox('controls-side', el('div', 'sh-btns', back)));
  return { main, stage: el('div', '', reading), chrome: 'frame', bar: ctx.state.main === 'hub' ? 'tabs' : 'none', prompts: () => [{ action: 'menu:down', text: 'Scroll' }, { action: 'menu:back', text: 'Back' }], hero: () => ({ subject: ctx.state.main === 'hub' ? 'earth' : 'flight' }) };
}

// ---------------------------------------------------------------------------------------------- settings

export function settingsScreen(ctx: ScreenCtx, openControls: () => void): ScreenView {
  const { deps } = ctx;
  const list = el('div', 'sh-list');
  const capture = row('set-capture', 'sh-none', 'Fullscreen and keyboard', 'Your choice: the game never takes the keyboard by itself', '', null, () => deps.intent({ kind: 'capture', on: !deps.captured() }));
  const scale = row('set-scale', 'sh-none', 'Size of the menu', 'Enter makes it larger, then starts over', '', null, () => ctx.setScale(ctx.scale >= 1.3 - 1e-9 ? 0.85 : Math.round((ctx.scale + 0.15) * 100) / 100));
  const motion = row('set-motion', 'sh-none', 'Less motion', 'Fades instead of slides; the camera stops drifting', '', null, () => ctx.setReduced(!ctx.reduced));
  const controls = row('set-controls', 'sh-none', 'Controls', 'Every key of the flight and of the menu', 'Open', null, openControls);
  list.append(capture.row, scale.row, motion.row, controls.row);
  const groups: HTMLElement[] = [el('div', 'sh-group', el('div', 'sh-label', 'Display and keys'), list)];
  const host = deps.settings;
  const volumes: { parts: ReturnType<typeof row>; get: () => number }[] = [];
  if (host) {
    const g = el('div', 'sh-list');
    const m = host.model();
    g.append(row('set-preset', 'sh-none', 'Graphics', m.graphics.calibratedWallMs !== null ? 'Chosen by the benchmark' : 'From your graphics card', cap(m.graphics.preset), host.runCalibration ? 'Enter: run the benchmark' : null, () => host.runCalibration?.()).row);
    for (const r of host.graphicsRows()) g.append(row(`set-g-${r.label}`, 'sh-none', r.label, r.detail, r.value, null, () => undefined).row);
    const a = el('div', 'sh-list');
    const vol = (id: string, label: string, get: () => number, set: (v: number) => void): void => {
      const parts = row(`set-a-${id}`, 'sh-none', label, null, '', null, () => set(get() >= 1 - 1e-9 ? 0 : Math.min(1, Math.round((get() + 0.1) * 10) / 10)));
      volumes.push({ parts, get });
      a.append(parts.row);
    };
    vol('master', 'Volume', () => host.model().audio.master, (v) => host.change({ audio: { master: v } }));
    for (const bus of ['music', 'ui'] as const) vol(bus, bus === 'music' ? 'Music' : 'Menu sounds', () => host.model().audio.buses[bus] ?? 1, (v) => host.change({ audio: { buses: { ...host.model().audio.buses, [bus]: v } } }));
    groups.push(el('div', 'sh-group', el('div', 'sh-label', 'Graphics'), g), el('div', 'sh-group', el('div', 'sh-label', 'Sound'), a));
  }
  const main = el('div', 'sh-rail-body', titles('Settings'), scrollBox('settings', ...groups));
  const live = (): void => {
    setText(capture.value, deps.captured() ? 'On' : 'Off');
    setText(scale.value, `${Math.round(ctx.scale * 100)} %`);
    setText(motion.value, ctx.reduced ? 'On' : 'Off');
    for (const v of volumes) setText(v.parts.value, `${Math.round(v.get() * 100)} %`);
  };
  live();
  return { main, chrome: 'frame', bar: ctx.state.main === 'hub' ? 'tabs' : 'none', prompts: () => [{ action: 'menu:activate', text: 'Change' }, { action: 'menu:back', text: 'Back' }], focus: 'set-capture', hero: () => ({ subject: ctx.state.main === 'hub' ? 'earth' : 'flight' }), live, key: () => `${ctx.scale}|${ctx.reduced}` };
}

export { focusable };
