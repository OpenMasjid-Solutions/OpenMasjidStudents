// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 OpenMasjid-Solutions
/**
 * THE PUBLIC ADMISSIONS FORM'S SETTINGS (0.52.0, CLAUDE.md §4a Phase 2, §14).
 *
 * This screen switches on the only unauthenticated write surface in the app, so it has to SAY that
 * rather than present a toggle like any other. Three things it states out loud, in the copy and not
 * only in this comment, because an office turning something on deserves to know what they are
 * turning on:
 *
 *  - the form is reachable **from the internet** by anybody, with no sign-in;
 *  - an allowlisted origin can **embed** it, so that list is who may put this form on their site;
 *  - **closing intake** does not silently discard — the form keeps answering and says the madrasah
 *    is not taking inquiries at the moment.
 *
 * The switch that matters is instant-apply and audited both ways on the server, like the
 * webhook-naming toggle: "when did this start?" is a question somebody will ask.
 *
 * Two halves (0.54.0): `AdmissionsSettings` is what an office sets up, and `AdmissionsAdvanced` is the
 * website code, the flood limits and the tablet's network rule, which live under Advanced.
 */
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Plus, X } from 'lucide-react';
import { OsText } from './OsLink';
import { trpc, type RouterOutputs } from '../lib/trpc';
import { shareable, useUnsaved } from '../lib/embed';
import { CopyButton, NumberBox, SaveNote, SwitchRow, Warn, useSave } from './SettingsUI';

type TextKey = RouterOutputs['admissions']['settingsGet']['textKeys'][number];

/** The saved policy, and a way for one panel to change part of it and say so if that fails. */
function useAdmissionsPolicy() {
  const utils = trpc.useUtils();
  const cfg = trpc.admissions.settingsGet.useQuery().data;
  const set = trpc.admissions.settingsSet.useMutation();
  const save = useSave();
  type Patch = Parameters<typeof set.mutateAsync>[0];
  const apply = (patch: Patch, after?: () => void) =>
    save.run(async () => {
      await set.mutateAsync(patch);
      await utils.admissions.settingsGet.invalidate();
      after?.();
    });
  return { cfg, save, apply };
}

const flip = (list: string[], key: string, on: boolean) => (on ? [...list, key] : list.filter((k) => k !== key));

export function AdmissionsSettings() {
  const { t } = useTranslation();
  const form = useAdmissionsPolicy();
  const inquiry = useAdmissionsPolicy();
  const admission = useAdmissionsPolicy();
  if (!form.cfg) return <p className="muted">{t('common.loading')}</p>;
  const cfg = form.cfg;

  /** One question, and whether a family may leave it blank. */
  const question = (key: string, label: string, always: boolean, required: string[], onChange: (next: string[]) => void, busy: boolean, medical = false) => {
    const tag = medical && <span className="chip">{t('record.medical')}</span>;
    return always ? (
      <div className="setting-row" key={key}>
        <div className="setting-row__text"><div className="setting-row__title">{label}</div></div>
        <span className="muted">{t('settings.admissionsAlwaysRequired')}</span>
      </div>
    ) : (
      <SwitchRow key={key} title={label} tag={tag} label={`${label} — ${t('settings.admissionsRequired')}`} checked={required.includes(key)} disabled={busy} onChange={(on) => onChange(flip(required, key, on))} />
    );
  };

  return (
    <>
      <section className="panel glass">
        <h2 className="panel-title">{t('settings.admissionsForm')}</h2>
        <p className="panel-lead">{t('settings.admissionsFormHint')}</p>
        <Warn title={t('settings.admissionsPublicWarn')}>{t('settings.admissionsPublicWarnBody')}</Warn>
        <SwitchRow title={t('settings.admissionsPublic')} hint={t('settings.admissionsPublicHint')} checked={cfg.publicForm} disabled={form.save.busy} onChange={(publicForm) => void form.apply({ publicForm })} />
        <SwitchRow title={t('settings.admissionsOpen')} hint={t('settings.admissionsOpenHint')} checked={cfg.open} disabled={form.save.busy} onChange={(open) => void form.apply({ open })} />
        <SwitchRow title={t('settings.admissionsAck')} hint={t('settings.admissionsAckHint')} checked={cfg.ackEmail} disabled={form.save.busy} onChange={(ackEmail) => void form.apply({ ackEmail })} />
        <SaveNote note={form.save.note} />

        {/* A switch being on is not the same as the feature working — the office needs to be told
            which half is missing rather than left looking at a toggle that seems to do nothing. */}
        {cfg.publicForm && !cfg.hasPublicUrl && <p className="notice notice--warn"><OsText to="/settings/remote">{t('settings.admissionsNoUrl')}</OsText></p>}
        {cfg.publicForm && cfg.hasPublicUrl && (
          <div className="field" style={{ marginBlock: '0.8rem 0' }}>
            <label className="label" htmlFor="adm-url">{t('settings.admissionsLink')}</label>
            <input id="adm-url" className="input glass-inset" readOnly value={cfg.formUrl} />
            <div><CopyButton text={cfg.formUrl} /></div>
          </div>
        )}
      </section>

      {/* ── THE PUBLIC INQUIRY FORM: which answers a family must give ─────────────────────────
          Its field list is FIXED in code (decision 9 — a configurable public form is a configurable
          attack surface), so this panel only decides which of the seven are compulsory. */}
      <section className="panel glass">
        <h2 className="panel-title">{t('settings.admissionsInquiryRequiredTitle')}</h2>
        <p className="panel-lead">{t('settings.admissionsInquiryRequiredHint')}</p>
        {cfg.inquiryFields.map((f) => question(f.key, f.label, f.alwaysRequired, cfg.requiredInquiryFields, (requiredInquiryFields) => void inquiry.apply({ requiredInquiryFields }), inquiry.save.busy))}
        <SaveNote note={inquiry.save.note} />
      </section>

      {/* ── THE ADMISSION FORM: which answers a family must give ──────────────────────────────
          The field LIST is not configured here — it is the student-field registry under Student
          details, and this panel only decides which of them a family may leave blank. That split is
          deliberate: one place decides what a field IS (§16), and switching a field off there takes
          it off this list rather than leaving a requirement pointing at nothing. The child's name is
          required whatever anybody says: a submission without one is a blank page. */}
      <section className="panel glass">
        <h2 className="panel-title">{t('settings.admissionsRequiredTitle')}</h2>
        <p className="panel-lead">{t('settings.admissionsRequiredHint')}</p>
        {cfg.admissionFields.map((f) => question(f.key, f.label, f.key === 'childName', cfg.requiredAdmissionFields, (requiredAdmissionFields) => void admission.apply({ requiredAdmissionFields }), admission.save.busy, f.medical))}
        <SaveNote note={admission.save.note} />
      </section>

      <TabletMode />
      <FormWording />
    </>
  );
}

/** ── TABLET MODE ── On the masjid's own network only, unless an office opts in under Advanced. */
function TabletMode() {
  const { t } = useTranslation();
  const utils = trpc.useUtils();
  const { cfg, save, apply } = useAdmissionsPolicy();
  const start = trpc.admissions.kioskStart.useMutation();
  const revoke = trpc.admissions.kioskRevoke.useMutation();
  const devices = trpc.admissions.kioskList.useQuery();
  /** Shown once, like every other token this app mints — it is stored hashed. */
  const [link, setLink] = useState('');
  if (!cfg) return null;

  /** The list is refreshed after every change, so the panel is never stale after an end. */
  const onDevice = (fn: () => Promise<void>) => save.run(async () => { await fn(); await utils.admissions.kioskList.invalidate(); });

  return (
    <section className="panel glass">
      <h2 className="panel-title">{t('settings.admissionsKioskTitle')}</h2>
      <p className="panel-lead">{t('settings.admissionsKioskHint')}</p>
      <SwitchRow title={t('settings.admissionsKiosk')} hint={t('settings.admissionsKioskNote')} checked={cfg.kiosk} disabled={save.busy} onChange={(kiosk) => void apply({ kiosk })} />
      {cfg.kiosk && (
        <>
          <button
            type="button"
            className="btn btn--ghost"
            style={{ marginBlockStart: '0.6rem' }}
            disabled={save.busy}
            onClick={() =>
              void onDevice(async () => {
                const r = await start.mutateAsync();
                // The URL when the platform has told us our own address, the raw token otherwise — an office
                // with Remote access off still has a LAN address to type, and the token is the half that
                // matters. Same fallback as the re-admission link box.
                setLink(shareable(r.url) || r.token);
              })
            }
          >
            {t('settings.admissionsKioskStart')}
          </button>
          {link && (
            <div className="field" style={{ marginBlock: '0.8rem 0' }}>
              <label className="label" htmlFor="adm-kiosk">{t('settings.admissionsKioskLink')}</label>
              <input id="adm-kiosk" className="input glass-inset" readOnly value={link} />
              <span className="hint">{t('settings.admissionsKioskOpenHint')}</span>
              <div><CopyButton text={link} /></div>
            </div>
          )}
          {devices.data?.devices.map((d) => (
            <div className="setting-row" key={d.id}>
              <div className="setting-row__text">{t('settings.admissionsKioskDevice')}</div>
              <button type="button" className="btn btn--ghost btn--sm" disabled={save.busy} onClick={() => void onDevice(async () => void (await revoke.mutateAsync({ id: d.id })))}>
                {t('settings.admissionsKioskEnd')}
              </button>
            </div>
          ))}
        </>
      )}
      <SaveNote note={save.note} />
    </section>
  );
}

function FormWording() {
  const { t } = useTranslation();
  const utils = trpc.useUtils();
  const cfg = trpc.admissions.settingsGet.useQuery().data;
  const saveText = trpc.admissions.textSet.useMutation();
  const save = useSave();
  const [wording, setWording] = useState<Record<string, string>>({});
  const dirty = Object.keys(wording).length > 0;
  useUnsaved(dirty);
  if (!cfg) return null;

  const persist = (input: Parameters<typeof saveText.mutateAsync>[0]) =>
    save.run(async () => {
      await saveText.mutateAsync(input);
      await utils.admissions.settingsGet.invalidate();
      setWording({});
      return t('settings.saved');
    });

  return (
    <section className="panel glass">
      <h2 className="panel-title">{t('settings.admissionsWords')}</h2>
      <p className="panel-lead">{t('settings.admissionsWordsHint')}</p>
      {cfg.textKeys.map((k) => (
        <div className="field" key={k}>
          <label className="label" htmlFor={`adm-txt-${k}`}>{t(`settings.admissionsText_${k}`)}</label>
          <textarea
            id={`adm-txt-${k}`}
            className="textarea glass-inset"
            rows={3}
            maxLength={cfg.textMaxLength}
            value={wording[k] ?? cfg.textOverrides[k] ?? cfg.textDefaults[k] ?? ''}
            onChange={(e) => setWording({ ...wording, [k]: e.target.value })}
          />
        </div>
      ))}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
        <button type="button" className="btn btn--primary" disabled={save.busy || !dirty} onClick={() => void persist({ boxes: Object.entries(wording).map(([key, text]) => ({ key: key as TextKey, text })) })}>
          {t('common.save')}
        </button>
        <button type="button" className="btn btn--ghost" disabled={save.busy} onClick={() => window.confirm(t('settings.resetWordingConfirm')) && void persist({ reset: true })}>
          {t('settings.resetWording')}
        </button>
      </div>
      <SaveNote note={save.note} />
    </section>
  );
}

/** The half that needs somebody comfortable with websites or networks (Settings → Advanced). */
export function AdmissionsAdvanced() {
  const { t } = useTranslation();
  const site = useAdmissionsPolicy();
  const limits = useAdmissionsPolicy();
  const tablet = useAdmissionsPolicy();
  const [origin, setOrigin] = useState('');
  useUnsaved(origin);
  if (!site.cfg) return null;
  const cfg = site.cfg;

  return (
    <>
      <section className="panel glass">
        <h2 className="panel-title">{t('settings.admissionsEmbed')}</h2>
        <p className="panel-lead">{t('settings.admissionsEmbedHint')}</p>

        {cfg.embedOrigins.length === 0 ? (
          <p className="muted" style={{ marginBlockStart: 0 }}>{t('settings.admissionsNoOrigins')}</p>
        ) : (
          cfg.embedOrigins.map((o) => (
            <div className="setting-row" key={o}>
              <div className="setting-row__text">{o}</div>
              <button type="button" className="btn btn--ghost btn--sm" aria-label={t('settings.admissionsRemoveOrigin', { site: o })} disabled={site.save.busy} onClick={() => void site.apply({ embedOrigins: cfg.embedOrigins.filter((x) => x !== o) })}>
                <X size={13} />
              </button>
            </div>
          ))
        )}

        {cfg.embedOrigins.length < cfg.maxOrigins && (
          <div className="inline-form glass-inset">
            <div className="field" style={{ flex: '2 1 14rem' }}>
              <label className="label" htmlFor="adm-origin">{t('settings.admissionsAddOrigin')}</label>
              <input id="adm-origin" className="input glass-inset" placeholder="https://masjid.org" value={origin} onChange={(e) => setOrigin(e.target.value)} />
            </div>
            <button type="button" className="btn btn--ghost" disabled={site.save.busy || !origin.trim()} onClick={() => void site.apply({ embedOrigins: [...cfg.embedOrigins, origin.trim()] }, () => setOrigin(''))}>
              <Plus size={14} /> {t('common.add')}
            </button>
          </div>
        )}
        <SaveNote note={site.save.note} />

        {cfg.publicForm && cfg.hasPublicUrl && cfg.embedOrigins.length > 0 && (
          <div className="field" style={{ marginBlock: '0.8rem 0' }}>
            <label className="label" htmlFor="adm-snippet">{t('settings.admissionsSnippet')}</label>
            {/* A TEXTAREA, because the snippet is two lines: a named div plus the script that fills
                it in. An <input> would collapse the newline and hand an office a broken paste. */}
            <textarea id="adm-snippet" className="textarea glass-inset" readOnly rows={3} value={cfg.embedSnippet} style={{ fontFamily: 'ui-monospace, monospace', fontSize: '0.8rem' }} />
            <span className="hint">{t('settings.admissionsSnippetHint')}</span>
            <div><CopyButton text={cfg.embedSnippet} /></div>
          </div>
        )}
      </section>

      <section className="panel glass">
        <h2 className="panel-title">{t('settings.admissionsLimits')}</h2>
        <p className="panel-lead">{t('settings.admissionsLimitsHint')}</p>
        <div className="inline-form glass-inset">
          <div className="field">
            <label className="label" htmlFor="adm-daily">{t('settings.admissionsDailyMax')}</label>
            <NumberBox id="adm-daily" min={0} max={5000} saved={cfg.dailyMax} onSave={(dailyMax) => void limits.apply({ dailyMax })} />
            <span className="hint">{t('settings.admissionsDailyMaxHint')}</span>
          </div>
          <div className="field">
            <label className="label" htmlFor="adm-min">{t('settings.admissionsMinSeconds')}</label>
            <NumberBox id="adm-min" min={0} max={60} saved={cfg.minSeconds} onSave={(minSeconds) => void limits.apply({ minSeconds })} />
            <span className="hint">{t('settings.admissionsMinSecondsHint')}</span>
          </div>
        </div>
        <SaveNote note={limits.save.note} />
      </section>

      {cfg.kiosk && (
        <section className="panel glass">
          <h2 className="panel-title">{t('settings.admissionsKioskTitle')}</h2>
          {cfg.kioskRemote && <Warn title={t('settings.admissionsKioskRemoteWarn')} />}
          <SwitchRow title={t('settings.admissionsKioskRemote')} hint={t('settings.admissionsKioskRemoteNote')} checked={cfg.kioskRemote} disabled={tablet.save.busy} onChange={(kioskRemote) => void tablet.apply({ kioskRemote })} />
          <SaveNote note={tablet.save.note} />
        </section>
      )}
    </>
  );
}
