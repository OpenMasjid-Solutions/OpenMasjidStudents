// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 OpenMasjid-Solutions
/** The staff shell's own two sheets. The parent portal and the sign-in pages are in the same bundle, so what has to
 *  hold is that nothing here reaches them; that its colors can be read; and that the year view still prints. */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

const read = (f: string) => readFileSync(new URL(f, import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
const shell = read('console.css');
const pages = read('console-pages.css');

/** Each `selector { … }`, with what is inside a media query lifted out of it. */
const rules = (css: string) => [...css.matchAll(/([^{};]+)\{([^{}]*)\}/g)].map((m) => ({ selector: m[1]!.trim(), body: m[2]! }));
/** Split on the commas between selectors, not the ones inside `:is(…)`. */
const parts = (selector: string) => {
  let depth = 0;
  return [...selector].reduce<string[]>((out, c) => {
    if (c === '(') depth++;
    if (c === ')') depth--;
    if (c === ',' && depth === 0) out.push('');
    else out[out.length - 1] += c;
    return out;
  }, ['']).map((s) => s.trim());
};

describe('nothing here reaches the parent portal or the sign-in pages', () => {
  it('starts every rule at the staff panel or at a class only its shell has', () => {
    const all = rules(shell + pages);
    expect(all.length).toBeGreaterThan(100);
    expect(all.flatMap((r) => parts(r.selector)).filter((s) => !/\.staff-console|\.c-[a-z]/.test(s))).toEqual([]);
  });

  it('and those pages use neither', () => {
    for (const page of ['../routes/family/FamilyApp.tsx', '../routes/Login.tsx', '../routes/InviteAccept.tsx', '../routes/ResetPassword.tsx', '../routes/SelfRegister.tsx', '../components/ProfileMenu.tsx'])
      expect(readFileSync(new URL(page, import.meta.url), 'utf8'), page).not.toMatch(/staff-console|className="c-/);
  });
});

/* ── Colors ── */
type Rgb = number[];
const rgb = (hex: string): Rgb => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const mix = (over: Rgb, under: Rgb, a: number): Rgb => over.map((v, i) => v * a + under[i]! * (1 - a));
const lum = (c: Rgb) => c.map((v) => v / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)).reduce((n, v, i) => n + v * [0.2126, 0.7152, 0.0722][i]!, 0);
const contrast = (a: Rgb, b: Rgb) => (Math.max(lum(a), lum(b)) + 0.05) / (Math.min(lum(a), lum(b)) + 0.05);

const SCOPE = ':is(.staff-console, .staff-console ~ .toast-wrap)';
const tokens = (theme: string, accent: string, style = 'plain') => {
  const on = [SCOPE, `[data-accent='${accent}'] ${SCOPE}`, ...(theme === 'light' ? [`[data-theme='light'] ${SCOPE}`, `[data-theme='light'][data-accent='${accent}'] ${SCOPE}`] : []), ...(style === 'colorful' ? [`[data-style='colorful'] ${SCOPE}`, ...(theme === 'light' ? [`[data-theme='light'][data-style='colorful'] ${SCOPE}`] : [])] : [])];
  const out: Record<string, string> = {};
  // A light rule beats a bright accent: more attributes, or later at the same number.
  for (const selector of on) for (const r of rules(shell)) if (r.selector === selector) for (const m of r.body.matchAll(/(--[\w-]+):\s*([^;]+);/g)) out[m[1]!] = m[2]!;
  return out;
};

describe('what is only for a phone', () => {
  it('leaves a wide screen alone', () => {
    expect(shell).toMatch(/@media \(min-width: 900px\) \{ \.c-phone-only, \.c-phone-apps \{ display: none; \} \}/);
    // The cards are drawn only inside a narrow screen's media query, which ends at the first brace on its own line.
    const phone = pages.match(/@media screen and \(max-width: 700px\) \{[\s\S]*?\n\}/)![0];
    expect(phone).toContain('.cards-phone');
    expect(pages.replace(phone, '')).not.toContain('.cards-phone');
  });

  it('marks the open page in the bottom bar with its color alone, with no line', () => {
    const narrow = [...shell.matchAll(/@media \(max-width: 899\.98px\) \{[\s\S]*?\n\}/g)].map((m) => m[0]).join('\n');
    expect(narrow).toContain("[data-style='colorful'] .c-rail__item[aria-current='page']::after { content: none; }");
  });

  it('floats nothing over the page', () => {
    expect(rules(shell + pages).filter((r) => /position:\s*fixed/.test(r.body)).map((r) => r.selector)).toEqual(['.c-minimized']);
    expect(shell).toMatch(/@media \(max-width: 899\.98px\) \{\s*\.c-minimized \{[^}]*position: static/);
  });
});

describe('every color can be read', () => {
  for (const theme of ['dark', 'light'])
    for (const [style, accent] of [...['cyan', 'teal', 'sky', 'violet', 'gold'].map((a) => ['plain', a]), ['colorful', 'cyan'], ['colorful', 'teal']] as [string, string][])
      it(`${theme}, ${style}, ${accent}`, () => {
        const t = tokens(theme, accent, style);
        const c = (name: string): Rgb => {
          const to = /^var\((--[\w-]+)\)$/.exec(t[name]!);
          return to ? c(to[1]!) : rgb(t[name]!);
        };
        const bg = c('--bg');
        const soft = mix(c('--accent'), c('--card'), parseFloat(t['--accent-soft-mix']!) / 100);
        const low: string[] = [];
        const check = (what: string, ratio: number, least: number) => ratio < least && low.push(`${what} ${ratio.toFixed(2)}`);
        for (const under of ['--bg', '--surface-1', '--row-hover'])
          for (const ink of ['--text-1', '--text-2', '--text-3', '--text-4', '--ok', '--warn', '--bad', '--accent']) check(`${ink} on ${under}`, contrast(c(ink), c(under)), 4.5);
        for (const ink of ['--text-1', '--text-2', '--text-3']) check(`${ink} on the bar`, contrast(c(ink), c('--surface-2')), 4.5);
        check('the open tab', contrast(c('--accent'), soft), 4.5);
        for (const ink of ['--text-1', '--text-3']) check(`${ink} on the page's name band`, contrast(c(ink), soft), 4.5);
        check('a filled button', contrast(c('--on-accent'), c('--accent')), 4.5);
        check('a filled button, pointed at', contrast(c('--on-accent'), mix(c('--accent'), c('--text-1'), 0.88)), 4.5);
        check('a delete button', contrast(c('--on-solid'), c('--bad-solid')), 4.5);
        check('the edge of a box', Math.min(contrast(c('--control-line'), bg), contrast(c('--control-line'), c('--card'))), 3);
        expect(low).toEqual([]);
      });
});

describe('colorful', () => {
  it('is this app’s own amber, whichever accent is picked; plain is the accent', () => {
    expect([tokens('dark', 'violet', 'colorful')['--accent'], tokens('light', 'violet', 'colorful')['--accent']]).toEqual(['#e5ab2e', '#856404']);
    expect([tokens('dark', 'violet')['--accent'], tokens('light', 'violet')['--accent']]).toEqual(['#a78bfa', '#6d28d9']);
  });

  it('comes after the accents in the sheet, which weigh the same', () => {
    expect(shell.indexOf("[data-style='colorful'] :is(")).toBeGreaterThan(shell.lastIndexOf("[data-accent='"));
  });
});

describe('the year view on paper', () => {
  const print = pages.slice(pages.indexOf('@media print'));

  it('lets the page run past one screen, without the bar and the rail', () => {
    expect(print).toMatch(/\.c-shell, \.c-main \{[^}]*display: block !important;[^}]*block-size: auto !important;[^}]*overflow: visible !important;/);
    expect(print).toMatch(/\.c-topbar, \.c-rail, \.c-skip,[^{]*\{ display: none !important; \}/);
  });

  it('prints dark on white from the dark theme: every ink and surface the panel sets is set again', () => {
    for (const name of ['--bg', '--surface-1', '--surface-2', '--row-hover', '--line', '--text-1', '--text-2', '--text-3', '--text-4']) expect(print, name).toMatch(new RegExp(`${name}: #[0-9a-f]{3} !important;`));
    // The older names have to go on pointing at those, or this reaches nothing.
    for (const pair of ['--color-ink: var(--text-1)', '--color-ink-muted: var(--text-3)', '--color-ink-faint: var(--text-4)', '--glass-border: var(--line)']) expect(pages).toContain(pair);
  });
});
