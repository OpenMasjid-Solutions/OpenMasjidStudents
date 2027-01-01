// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 OpenMasjid-Solutions
/** Inside the OpenMasjidOS dashboard: only the real one is believed or answered, and it hears what it needs to. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { QueryClient, QueryObserver } from '@tanstack/react-query';
import { changed, claimed, holdUnsaved, isVisible, joinFrame, keepClaim, printable, readMessage, report, shareable, startBridge, trustedParent } from './embed';

// React Query never polls where there is no window, and decides that as it loads.
vi.hoisted(() => { (globalThis as { window?: unknown }).window = {}; });

const OS = 'https://10.0.0.5';
const DASHBOARD = 'http://10.0.0.5/';
const FRAME = 'https://10.0.0.5:8449';

/** Just enough of a browser: who frames us, what we post, and the listeners we add. */
function browser(framed = true) {
  const posted: unknown[] = [];
  const on: Record<string, (e: unknown) => void> = {};
  const listen = { addEventListener: (k: string, f: (e: unknown) => void) => { on[k] = f; }, removeEventListener: (k: string) => { delete on[k]; } };
  const parent = { postMessage: (m: { type: string }, to: string) => posted.push([to, m]) };
  const win = { parent, document: listen, open: vi.fn(), location: { origin: FRAME, hostname: '10.0.0.5' }, ...listen } as Record<string, unknown>;
  win.self = win;
  win.top = framed ? parent : win;
  const kept = new Map<string, string>();
  vi.stubGlobal('window', win);
  vi.stubGlobal('sessionStorage', { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => kept.set(k, v) });
  const says = (data: unknown, origin = OS, source: unknown = parent) => on.message!({ origin, source, data });
  return { win: win as unknown as Window, posted, on, says, parent };
}
const msg = (type: string, more?: object) => ({ ns: 'omos-embed', v: 1, type, ...more });
const sent = (b: ReturnType<typeof browser>) => b.posted.map((p) => (p as [string, object])[1]);

let stop: (() => void) | null = null;
const handlers = () => ({ goTo: vi.fn(), look: vi.fn(), mayLeave: vi.fn(() => true) });
function start(b: ReturnType<typeof browser>, h = handlers()) {
  stop = startBridge(b.win, OS, DASHBOARD, h);
  return h;
}
beforeEach(() => { report('/'); });
afterEach(() => {
  stop?.();
  stop = null;
  joinFrame('', null);
  vi.unstubAllGlobals();
});

describe('who may frame us', () => {
  it('only the dashboard our own server names, and only exactly', () => {
    expect(trustedParent(OS, DASHBOARD)).toBe(OS);
    expect(trustedParent('https://os.local:8444', 'https://os.local:8444/')).toBe('https://os.local:8444');
    for (const claim of ['https://evil.test', 'http://10.0.0.5', 'https://10.0.0.5:9000', 'https://10.0.0.5.evil.test', `${OS}/`, '*', 'null', ''])
      expect(trustedParent(claim, DASHBOARD), claim).toBe('');
    expect(trustedParent(OS, null)).toBe('');
  });

  it('needs all of it: a frame, `embed: 1`, and a claim', () => {
    browser();
    keepClaim({ parentOrigin: OS });
    expect(claimed()).toBe('');
    keepClaim({ embed: '1', parentOrigin: OS });
    expect(claimed()).toBe('');
    keepClaim({ embed: 1, parentOrigin: OS });
    expect(claimed()).toBe(OS);
    browser(false);
    keepClaim({ embed: 1, parentOrigin: OS });
    expect(claimed()).toBe('');
  });
});

describe('what the dashboard says', () => {
  it('is read only from it, and only when it is one of the known messages', () => {
    const parent = {};
    const from = (data: unknown, origin = OS, source: unknown = parent) => readMessage({ origin, source, data }, OS, parent);
    expect(from(msg('navigate', { path: '/billing?go=students' }))).toEqual({ type: 'navigate', path: '/billing?go=students' });
    expect(from(msg('navigate', { path: '/billing' }), 'https://evil.test')).toBeNull();
    expect(from(msg('navigate', { path: '/billing' }), OS, {})).toBeNull();
    expect(readMessage({ origin: '', source: parent, data: msg('navigate', { path: '/' }) }, '', parent)).toBeNull();
    for (const path of ['//evil.test', 'https://evil.test', '/\\evil.test', 'javascript:alert(1)', '', 7, `/${'a'.repeat(3000)}`]) expect(from(msg('navigate', { path })), String(path)).toBeNull();
    for (const bad of [null, 'navigate', { ...msg('navigate', { path: '/' }), v: 2 }, { ...msg('navigate', { path: '/' }), ns: 'x' }, msg('eval')]) expect(from(bad)).toBeNull();
    expect(from(msg('appearance', { theme: 'light', accent: { x: 1 }, style: 'plain' }))).toEqual({ type: 'appearance', theme: 'light', accent: undefined, style: 'plain' });
  });

  it('moves the app once, and not to where it already is', () => {
    const b = browser();
    const h = start(b);
    b.says(msg('navigate', { path: '/' }));
    b.says(msg('navigate', { path: '/billing' }), 'https://evil.test');
    expect(h.goTo).not.toHaveBeenCalled();
    b.says(msg('navigate', { path: '/?go=students&open=family:fam_1' }));
    expect(h.goTo.mock.calls).toEqual([['/', '?go=students&open=family:fam_1']]);
    b.says(msg('appearance', { theme: 'light' }));
    expect(h.look).toHaveBeenCalledTimes(1);
  });

  it('does not lose what was typed without asking, and says where we stayed', () => {
    const b = browser();
    const h = start(b);
    report('/settings/school');
    const saved = holdUnsaved();
    h.mayLeave.mockReturnValue(false);
    b.says(msg('navigate', { path: '/billing' }));
    expect(h.goTo).not.toHaveBeenCalled();
    expect(sent(b).at(-1)).toEqual(msg('route', { path: '/settings/school' }));
    h.mayLeave.mockReturnValue(true);
    b.says(msg('navigate', { path: '/billing' }));
    expect(h.goTo).toHaveBeenCalledTimes(1);
    saved();
  });
});

describe('kept open out of sight', () => {
  const tab = (visibilityState: string) => vi.stubGlobal('document', { visibilityState });
  afterEach(() => { vi.useRealTimers(); });

  it('only the dashboard may say so, and a hidden browser tab still counts as hidden', () => {
    const b = browser();
    tab('visible');
    start(b);
    b.says(msg('visibility', { visible: false }), 'https://evil.test');
    b.says(msg('visibility', { visible: false }), OS, {});
    b.says(msg('visibility', { visible: 0 }));
    b.says(msg('visibility'));
    expect(isVisible()).toBe(true);
    b.says(msg('visibility', { visible: false }));
    expect(isVisible()).toBe(false);
    b.says(msg('visibility', { visible: true }), 'https://evil.test');
    expect(isVisible()).toBe(false);
    b.says(msg('visibility', { visible: true }));
    expect(isVisible()).toBe(true);
    tab('hidden');
    expect(isVisible()).toBe(false);
    tab('visible');
    b.says(msg('visibility', { visible: false }));
    stop!();
    stop = null;
    expect(isVisible()).toBe(true);
  });

  it('asks the server nothing until it is shown again, and keeps what was typed', async () => {
    vi.useFakeTimers();
    const b = browser();
    tab('visible');
    start(b);
    const ask = vi.fn(async () => 1);
    const client = new QueryClient();
    client.mount();
    const leave = new QueryObserver(client, { queryKey: ['x'], queryFn: ask, refetchInterval: 1000, refetchOnWindowFocus: false }).subscribe(() => {});
    const saved = holdUnsaved();
    await vi.advanceTimersByTimeAsync(2100);
    const before = ask.mock.calls.length;
    expect(before).toBeGreaterThan(1);
    b.says(msg('visibility', { visible: false }));
    await vi.advanceTimersByTimeAsync(10_000);
    expect(ask).toHaveBeenCalledTimes(before);
    b.says(msg('visibility', { visible: true }));
    await vi.advanceTimersByTimeAsync(2100);
    expect(ask.mock.calls.length).toBeGreaterThan(before);
    expect(sent(b)).toEqual([msg('ready', { path: '/' }), msg('unsaved', { dirty: true })]);
    saved();
    leave();
    client.unmount();
  });
});

describe('what we tell it', () => {
  it('goes to that one address and never to anybody else', () => {
    const b = browser();
    start(b);
    report('/students');
    report('/students');
    expect(b.posted).toEqual([[OS, msg('ready', { path: '/' })], [OS, msg('route', { path: '/students' })]]);
  });

  it('unsaved changes once each way, however many forms there are, and never left behind', () => {
    const b = browser();
    start(b);
    const one = holdUnsaved();
    const two = holdUnsaved();
    one();
    two();
    const three = holdUnsaved();
    stop!();
    three();
    stop = null;
    expect(sent(b).slice(1)).toEqual([true, false, true, false].map((dirty) => msg('unsaved', { dirty })));
  });

  it('links: OpenMasjidOS’s own to it, other sites to a new tab, ours left alone', () => {
    const b = browser();
    start(b);
    const click = (href: string, more: object = {}) => {
      const u = new URL(href);
      const a = { origin: u.origin, protocol: u.protocol, pathname: u.pathname, search: u.search, href, target: '', ...more };
      const e = { target: { closest: () => a }, button: 0, preventDefault: vi.fn(), ...more };
      b.on.click!(e);
      return e.preventDefault.mock.calls.length > 0;
    };
    expect(click('http://10.0.0.5/open/donations?to=%2Fadmin')).toBe(true);
    expect(sent(b).at(-1)).toEqual(msg('open-os', { path: '/open/donations?to=%2Fadmin' }));
    expect(click(`${OS}/settings/payments`)).toBe(true);
    expect(sent(b).at(-1)).toEqual(msg('open-os', { path: '/settings/payments' }));
    const said = b.posted.length;
    expect(click('https://donate.test/tuition')).toBe(true);
    expect(b.win.open).toHaveBeenCalledWith('https://donate.test/tuition', '_blank', 'noopener,noreferrer');
    for (const [href, more] of [[`${FRAME}/statements/family/x`, {}], ['mailto:a@b.test', {}], [OS, { target: '_blank' }], [OS, { ctrlKey: true }]] as const) expect(click(href, more), href).toBe(false);
    expect(b.posted).toHaveLength(said);
  });

  it('the search key, but not while somebody is typing', () => {
    class El { constructor(private box: boolean) {} closest() { return this.box ? this : null; } }
    const b = browser();
    vi.stubGlobal('Element', El);
    start(b);
    const press = (key: string, typing: boolean, more: object = {}) => b.on.keydown!({ key, code: '', target: new El(typing), preventDefault() {}, ...more });
    press('/', true);
    press('x', false);
    expect(b.posted).toHaveLength(1);
    press('/', false);
    press('k', false, { metaKey: true });
    expect(sent(b).slice(1)).toEqual([msg('search'), msg('search')]);
  });
});

describe('a draft', () => {
  const typed = (...steps: unknown[]) => {
    let keep: Parameters<typeof changed>[0];
    return steps.map((s) => {
      const r = changed(keep, s);
      keep = r.keep;
      return r.dirty;
    });
  };
  it('is unsaved from the first change until it is saved, put back or closed', () => {
    expect(typed({ name: '' }, { name: 'Y' }, { name: '' })).toEqual([false, true, false]);
    expect(typed(null, { id: 'a', name: 'Old' }, { id: 'a', name: 'New' }, null, { id: 'a', name: 'New' })).toEqual([false, false, true, false, false]);
    expect(typed({ id: 'a', name: 'A' }, { id: 'b', name: 'B' })).toEqual([false, false]);
    expect(typed(false, true, false)).toEqual([false, true, false]);
    expect(typed('', 'x', '')).toEqual([false, true, false]);
  });
});

describe('an address for somebody else', () => {
  it('is never the frame’s, which lets only this admin in', () => {
    browser();
    keepClaim({ embed: 1, parentOrigin: OS, directOrigin: 'https://10.0.0.5:8446' });
    expect(shareable(`${FRAME}/x?token=1`)).toBe(`${FRAME}/x?token=1`); // not framed: as it was
    expect(printable('/sheets/ids/all')).toBe('/sheets/ids/all');
    joinFrame(OS, DASHBOARD);
    expect(shareable(`${FRAME}/x?token=1`)).toBe('https://10.0.0.5:8446/x?token=1');
    expect(shareable('https://school.test/x')).toBe('https://school.test/x');
    expect(shareable('')).toBe('');
    expect(printable('/sheets/ids/all')).toBe('/sheets/ids/all?at=https%3A%2F%2F10.0.0.5%3A8446');
    for (const directOrigin of ['https://evil.test', 'javascript:alert(1)', 'https://10.0.0.5:8446/x', undefined]) {
      keepClaim({ embed: 1, parentOrigin: OS, directOrigin });
      expect(shareable(`${FRAME}/x`), directOrigin).toBe('http://10.0.0.5:8360/x');
    }
  });

  it('and every printed document goes through the same one', () => {
    for (const f of ['../components/FamilyBilling.tsx', '../routes/admin/FamilyDetail.tsx', '../routes/admin/ImportStudents.tsx', '../routes/admin/Students.tsx'])
      expect(readFileSync(new URL(f, import.meta.url), 'utf8'), f).not.toMatch(/withBase\(`\/(statements|sheets|invoices)/);
  });
});
