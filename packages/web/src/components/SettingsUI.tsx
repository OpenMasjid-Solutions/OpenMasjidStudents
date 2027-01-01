// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 OpenMasjid-Solutions
/** The handful of pieces every Settings section is built from, so they all look and save the same way. */
import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { AlertTriangle, Check, Copy } from 'lucide-react';
import { numberBoxChange } from '../lib/numberBox';
import { OsText, type OsPage } from './OsLink';
import { useUnsaved } from '../lib/embed';
import { Toggle } from './Toggle';

export type Note = { ok: boolean; text: string } | null;

/** Runs a save and keeps what came of it. A switch that failed to save used to say nothing at all.
 *  `busy` covers the reload after the save too, so a second press never works from the old answer. */
export function useSave() {
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<Note>(null);
  /** `fn` may return a sentence to show on success. Answers whether it worked, so a draft is only
   *  thrown away once it is saved. */
  async function run(fn: () => Promise<string | void>): Promise<boolean> {
    setBusy(true);
    setNote(null);
    try {
      const text = await fn();
      if (text) setNote({ ok: true, text });
      return true;
    } catch (e) {
      setNote({ ok: false, text: (e as Error).message });
      return false;
    } finally {
      setBusy(false);
    }
  }
  return { busy, note, run };
}

export function SaveNote({ note, to }: { note: Note; to?: OsPage }) {
  if (!note) return null;
  return (
    <p className={`notice ${note.ok ? 'notice--ok' : 'notice--warn'}`} role={note.ok ? 'status' : 'alert'} style={{ marginBlock: '0.6rem 0' }}>
      <OsText to={to}>{note.text}</OsText>
    </p>
  );
}

/** One setting: its name, one line on what it does, and the switch. */
export function SwitchRow({ title, hint, label = title, checked, onChange, disabled, tag }: { title: string; hint?: ReactNode; label?: string; checked: boolean; onChange: (on: boolean) => void; disabled?: boolean; tag?: ReactNode }) {
  return (
    <div className="setting-row">
      <div className="setting-row__text">
        <div className="setting-row__title">{title} {tag}</div>
        {hint && <div className="setting-row__hint">{hint}</div>}
      </div>
      <Toggle checked={checked} onChange={onChange} label={label} disabled={disabled} />
    </div>
  );
}

/** Something about money, privacy or losing data that has to be read before the switch below it. */
export function Warn({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="warn-banner glass-inset" style={{ marginBlock: '0 0.9rem' }}>
      <AlertTriangle size={20} aria-hidden="true" />
      <div style={{ minWidth: 0, overflowWrap: 'anywhere' }}>
        <div className="warn-banner__title"><OsText to="/settings/email">{title}</OsText></div>
        {children && <div className="warn-banner__body">{children}</div>}
      </div>
    </div>
  );
}

/** Which alerts one person or one WhatsApp group gets. Folded away: eleven switches each, per person. */
export function AlertChoices<E extends string>({ who, events, chosen, onChange, disabled }: { who: string; events: readonly E[]; chosen: readonly E[]; onChange: (next: E[]) => void; disabled?: boolean }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className="btn btn--ghost btn--sm" aria-expanded={open} onClick={() => setOpen((v) => !v)} style={{ marginBlockStart: '0.6rem' }}>
        {open ? t('common.close') : t('settings.alertChoose', { on: chosen.length, total: events.length })}
      </button>
      {open &&
        events.map((e) => (
          <SwitchRow
            key={e}
            title={t(`settings.ev_${e}`)}
            hint={t(`settings.evHint_${e}`)}
            label={`${who} — ${t(`settings.ev_${e}`)}`}
            checked={chosen.includes(e)}
            disabled={disabled}
            onChange={(on) => onChange(on ? [...chosen, e] : chosen.filter((x) => x !== e))}
          />
        ))}
    </>
  );
}

/** A number setting, saved on leaving the box. Cleared, it goes back to what is saved. */
export function NumberBox({ id, min, max, saved, scale = 1, shown = String(saved / scale), onSave }: { id: string; min: number; max: number; saved: number; scale?: number; shown?: string; onSave: (n: number) => void }) {
  const { t } = useTranslation();
  const [bad, setBad] = useState(false);
  useUnsaved(bad);
  return (
    <>
      <input
        key={saved}
        id={id}
        className="input glass-inset"
        type="number"
        step={1 / scale}
        min={min}
        max={max}
        defaultValue={shown}
        aria-invalid={bad}
        aria-describedby={bad ? `${id}-range` : undefined}
        onBlur={(e) => {
          const next = numberBoxChange(e.target.value, saved, scale);
          const outside = next !== null && (next < min * scale || next > max * scale);
          setBad(outside);
          if (next === null) e.target.value = shown;
          else if (!outside) onSave(next);
        }}
      />
      {bad && <p id={`${id}-range`} className="notice notice--warn" role="alert" style={{ marginBlock: '0.3rem 0' }}>{t('settings.numberRange', { min, max })}</p>}
    </>
  );
}

/** A link or snippet to copy. The clipboard needs a secure page, so the text can always be selected too. */
export function CopyButton({ text }: { text: string }) {
  const { t } = useTranslation();
  const [done, setDone] = useState(false);
  return (
    <button type="button" className="btn btn--ghost btn--sm" onClick={() => void navigator.clipboard?.writeText(text).then(() => setDone(true), () => undefined)}>
      {done ? <Check size={13} /> : <Copy size={13} />} {done ? t('settings.copied') : t('common.copy')}
    </button>
  );
}
