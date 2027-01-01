// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 OpenMasjid-Solutions
/** Admin settings — how this madrasah appears, who gets told what, and how it is paid. */
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { motion } from 'motion/react';
import { useTranslation } from 'react-i18next';
import { Trash2, Send, School, GraduationCap, MessageCircle, CreditCard, UserCog, SlidersHorizontal, type LucideIcon } from 'lucide-react';
import { fadeRise } from '../../lib/motion';
import { cn } from '../../lib/cn';
import { formatUsPhone, telHref } from '../../lib/phone';
import { formatMoney } from '../../lib/money';
import { trpc, type RouterOutputs } from '../../lib/trpc';
import { useUnsaved } from '../../lib/embed';
import { useSaveStripeAccount } from '../../lib/stripeAccount';
import { OsText, openAppUrl, useDashboardUrl } from '../../components/OsLink';
import { ago, deviceTimeZone } from '../../lib/dates';
import { FromMasjid, MasjidSuggests } from '../../components/FromMasjid';
import { AlertChoices, NumberBox, SaveNote, SwitchRow, Warn, useSave } from '../../components/SettingsUI';
import { WhatsAppLimits, WhatsAppSettings } from '../../components/WhatsAppSettings';
import { StudentFieldsSettings } from '../../components/StudentFieldsSettings';
import { SubTabs } from '../../components/SubTabs';
import { useReport } from '../../components/Jump';
import { Staff } from './Staff';
import { AdmissionsAdvanced, AdmissionsSettings } from '../../components/AdmissionsSettings';

/**
 * ONE LIST BESIDE THE PANELS (0.54.0), the same `.settings-layout` as OpenMasjidOS: a sticky list on a
 * computer, a strip you can swipe on a tablet or phone. The CSS is the platform's; the code is not,
 * because this app has no router (`AdminApp` is a `useState<Section>`), so an item is a button.
 *
 * Order follows how an office sets the app up, and Advanced is last because nobody needs it to run a
 * madrasah: website code, limits, and the one switch that can send a child's name outside the masjid.
 */
const SECTIONS: { id: string; icon: LucideIcon; panes: { id: string; pane: () => ReactNode }[] }[] = [
  { id: 'school', icon: School, panes: [{ id: 'details', pane: () => <SchoolPane /> }, { id: 'wording', pane: () => <WordingPane /> }] },
  { id: 'students', icon: GraduationCap, panes: [{ id: 'fields', pane: () => <StudentFieldsSettings /> }, { id: 'admissions', pane: () => <AdmissionsSettings /> }] },
  {
    id: 'messages',
    icon: MessageCircle,
    panes: [{ id: 'emails', pane: () => <EmailsPane /> }, { id: 'whatsapp', pane: () => <WhatsAppSettings /> }, { id: 'alerts', pane: () => <AlertsPane /> }],
  },
  { id: 'payments', icon: CreditCard, panes: [{ id: 'payments', pane: () => <PaymentsPane /> }] },
  { id: 'team', icon: UserCog, panes: [{ id: 'team', pane: () => <Staff /> }] },
  { id: 'advanced', icon: SlidersHorizontal, panes: [{ id: 'advanced', pane: () => <AdvancedPane /> }] },
];

/** `start` is the tab to open on, by its own id (lib/adminPath.ts). */
export function Settings({ start = 'details' }: { start?: string }) {
  const { t } = useTranslation();
  const [current, setCurrent] = useState(() => SECTIONS.find((s) => s.panes.some((p) => p.id === start)) ?? SECTIONS[0]!);
  /** Which tab each section was left on, so coming back to one returns to the same place. */
  const [tab, setTab] = useState<Record<string, string>>({ [current.id]: start });
  const paneOf = (s: typeof current) => tab[s.id] ?? s.panes[0]!.id;
  const shown = paneOf(current);
  useReport('settings', shown);
  /** A tab stays mounted once opened, so half-written wording survives a look at another one. */
  const [opened, setOpened] = useState<string[]>([shown]);
  const pane = useRef<HTMLDivElement>(null);

  function show(section: typeof current, paneId = paneOf(section)) {
    setCurrent(section);
    setTab((all) => ({ ...all, [section.id]: paneId }));
    setOpened((o) => (o.includes(paneId) ? o : [...o, paneId]));
    // From far down a long section, the next one would otherwise open somewhere in its middle.
    const main = pane.current?.closest('.c-main');
    if (main && pane.current!.getBoundingClientRect().top < main.getBoundingClientRect().top) main.scrollTo({ top: 0 });
  }

  // A link can open a section whose button is past the edge of a phone's strip.
  const strip = useRef<HTMLElement>(null);
  useEffect(() => {
    const show = () => strip.current?.querySelector('[aria-current]')?.scrollIntoView({ block: 'nearest', inline: 'center' });
    show();
    void document.fonts.ready.then(show); // the names are wider once their font is here
  }, []);

  return (
    <motion.div className="page" variants={fadeRise} initial="initial" animate="animate">
      <header className="page-head">
        <h1 className="page-title">{t('settings.title')}</h1>
        <p className="page-sub">{t('settings.subtitle')}</p>
      </header>

      <div className="settings-layout">
        <nav ref={strip} className="settings-nav" aria-label={t('settings.title')}>
          {SECTIONS.map((s) => (
            <button
              key={s.id}
              type="button"
              className={cn('settings-nav__item', current.id === s.id && 'is-active')}
              aria-current={current.id === s.id ? 'page' : undefined}
              onClick={(e) => {
                show(s);
                // On a phone the list is a strip: bring the one just picked fully into view.
                e.currentTarget.scrollIntoView({ block: 'nearest', inline: 'center' });
              }}
            >
              <s.icon size={16} aria-hidden="true" />
              <span>{t(`settings.section.${s.id}`)}</span>
            </button>
          ))}
        </nav>

        <div className="settings-pane" ref={pane}>
          {current.panes.length > 1 && (
            <SubTabs
              label={t(`settings.section.${current.id}`)}
              active={shown}
              onChange={(id) => show(current, id)}
              tabs={current.panes.map((p) => ({ id: p.id, label: t(`settings.tab.${p.id}`) }))}
            />
          )}
          {SECTIONS.flatMap((s) => s.panes).filter((p) => opened.includes(p.id)).map((p) => (
            <div key={p.id} hidden={p.id !== shown}>{p.pane()}</div>
          ))}
        </div>
      </div>
    </motion.div>
  );
}

/** Part of the app's own settings, and a way for one panel to change it and say so if that fails. */
function useAppSettings() {
  const utils = trpc.useUtils();
  const data = trpc.settings.get.useQuery().data;
  const set = trpc.settings.set.useMutation();
  const save = useSave();
  const apply = (patch: Parameters<typeof set.mutateAsync>[0], done?: string) =>
    save.run(async () => {
      await set.mutateAsync(patch);
      // `linkStatus` says whether parents can sign up; finance screens read the date format from
      // `display`, or the year view keeps yesterday's until something else refetches it.
      await Promise.all([utils.settings.get.invalidate(), utils.settings.display.invalidate(), utils.settings.linkStatus.invalidate()]);
      return done;
    });
  return { data, save, apply };
}

// ── Your school ─────────────────────────────────────────────────────────────────────────────────

function SchoolPane() {
  return (
    <>
      <SchoolName />
      <Logo />
      <Contact />
      <DatesAndColor />
    </>
  );
}

function SchoolName() {
  const { t } = useTranslation();
  const { data, save, apply } = useAppSettings();
  const [draft, setDraft] = useState<{ schoolName?: string; currency?: string } | null>(null); // only what was changed
  useUnsaved(!!draft);
  if (!data) return <p className="muted">{t('common.loading')}</p>;
  const eff = { schoolName: data.schoolName, currency: data.currency, ...draft };
  const suggested = data.masjid?.currency;

  return (
    <section className="panel glass">
      <h2 className="panel-title">{t('settings.schoolName')}</h2>
      <div className="inline-form glass-inset" style={{ marginBlockStart: 0 }}>
        <div className="field" style={{ flex: '2 1 14rem' }}>
          <label className="label" htmlFor="school-name">{t('settings.schoolName')}</label>
          <input id="school-name" className="input glass-inset" value={eff.schoolName} onChange={(e) => setDraft({ ...draft, schoolName: e.target.value })} />
          <FromMasjid field="name" editing={draft?.schoolName !== undefined} />
          <span className="hint">{t('settings.schoolHint')}</span>
        </div>
        <div className="field" style={{ flex: '1 1 9rem' }}>
          <label className="label" htmlFor="school-currency">{t('settings.currency')}</label>
          <select id="school-currency" className="input glass-inset" value={eff.currency} onChange={(e) => setDraft({ ...draft, currency: e.target.value })}>
            {['usd', 'cad', 'gbp', 'eur'].map((c) => <option key={c} value={c}>{c.toUpperCase()}</option>)}
          </select>
          <span className="hint">{t('settings.currencyHint')}</span>
        </div>
        <button
          type="button"
          className="btn btn--primary"
          disabled={save.busy || !draft || !eff.schoolName.trim()}
          onClick={() => {
            if (eff.currency !== data.currency && !window.confirm(t('settings.currencyConfirm', { from: data.currency.toUpperCase(), to: eff.currency.toUpperCase() }))) return;
            void apply({ schoolName: draft?.schoolName?.trim(), currency: draft?.currency as 'usd' | 'cad' | 'gbp' | 'eur' | undefined }, t('settings.saved')).then((ok) => ok && setDraft(null));
          }}
        >
          {t('common.save')}
        </button>
      </div>
      {suggested && suggested !== data.currency && !draft && (
        <MasjidSuggests
          text={t('settings.masjidCurrencyDiffers', { masjid: suggested.toUpperCase(), here: data.currency.toUpperCase() })}
          button={t('settings.masjidChangeTo', { value: suggested.toUpperCase() })}
          busy={save.busy}
          onAccept={() => { if (window.confirm(t('settings.currencyConfirm', { from: data.currency.toUpperCase(), to: suggested.toUpperCase() }))) void apply({ currency: suggested }, t('settings.saved')); }}
        />
      )}
      <SaveNote note={save.note} />
    </section>
  );
}

/** Goes on printed statements and outgoing email. */
function Logo() {
  const { t } = useTranslation();
  const utils = trpc.useUtils();
  const logo = trpc.settings.get.useQuery().data?.logo;
  const publicUrl = trpc.settings.linkStatus.useQuery().data?.publicUrl;
  const logoSet = trpc.settings.logoSet.useMutation();
  const save = useSave();
  const LOGO_MAX_BYTES = 512 * 1024;

  const put = (dataUri: () => Promise<string | null>) =>
    save.run(async () => {
      await logoSet.mutateAsync({ dataUri: await dataUri() });
      await utils.settings.get.invalidate();
    });

  // Read in the browser as a data URI and sent as one — the server re-checks the magic bytes, so
  // nothing here is trusted; this is just the least fiddly way to move a small image through tRPC
  // without adding a multipart route for one field.
  const pick = (file: File | undefined) =>
    file &&
    put(async () => {
      // Checked here too so an oversized file fails instantly and locally, rather than after the
      // browser has base64'd a 10 MB photo and pushed it at the server.
      if (file.size > LOGO_MAX_BYTES) throw new Error(t('settings.logoTooBig'));
      return new Promise<string>((resolve, reject) => {
        const r = new FileReader();
        r.onload = () => resolve(String(r.result));
        r.onerror = () => reject(new Error(t('settings.logoUnreadable')));
        r.readAsDataURL(file);
      });
    });

  return (
    <section className="panel glass">
      <h2 className="panel-title">{t('settings.logo')}</h2>
      <div className="inline-form glass-inset" style={{ marginBlockStart: 0, alignItems: 'center' }}>
        {logo ? (
          <img src={logo} alt="" style={{ maxHeight: '3rem', maxWidth: '10rem', width: 'auto', height: 'auto', objectFit: 'contain' }} />
        ) : (
          <span className="muted" style={{ fontSize: '0.88rem' }}>{t('settings.logoNone')}</span>
        )}
        <div className="field" style={{ flex: '1 1 14rem' }}>
          <label className="label" htmlFor="logo-file">{t('settings.logoUpload')}</label>
          <input id="logo-file" className="input glass-inset" type="file" accept="image/png,image/jpeg,image/webp" onChange={(e) => void pick(e.target.files?.[0])} disabled={save.busy} />
          <span className="hint">{t('settings.logoHint')}</span>
        </div>
        {logo && <button type="button" className="btn btn--ghost" onClick={() => void put(async () => null)} disabled={save.busy}>{t('common.remove')}</button>}
      </div>
      <FromMasjid field="logo" />
      <SaveNote note={save.note} />
      {/* The one case where an uploaded logo genuinely won't appear: an email has to LOAD the image from
          a web address, and there isn't one until Remote access is on. Said here rather than left to be
          discovered as "the logo is broken in email". */}
      {logo && publicUrl === null && <p className="hint"><OsText to="/settings/remote">{t('settings.logoEmailNeedsUrl')}</OsText></p>}
    </section>
  );
}

/** The family sheet, the statement and every parent email end by asking a parent to "tell the office".
 *  This is how they know how. */
function Contact() {
  const { t } = useTranslation();
  const { data, save, apply } = useAppSettings();
  type Details = NonNullable<typeof data>['contact'];
  const [draft, setDraft] = useState<Partial<Details> | null>(null); // only the boxes that were changed
  useUnsaved(!!draft);
  if (!data) return null;
  const eff = { ...data.contact, ...draft };
  const box = (key: keyof Details, label: string, max: number, extra?: { type?: string; placeholder?: string; hint?: string; flex?: string }) => (
    <div className="field" style={{ flex: extra?.flex ?? '1 1 14rem' }}>
      <label className="label" htmlFor={`contact-${key}`}>{label}</label>
      <input
        id={`contact-${key}`}
        className="input glass-inset"
        type={extra?.type}
        // The same as-you-type mask as every guardian number (lib/phone.ts), so the masjid's own number
        // is written the way the rest of the app writes them. It leaves a non-US number alone.
        value={key === 'phone' ? formatUsPhone(eff[key]) : eff[key]}
        onChange={(e) => setDraft({ ...draft, [key]: key === 'phone' ? formatUsPhone(e.target.value) : e.target.value })}
        maxLength={max}
        placeholder={extra?.placeholder}
      />
      {extra?.hint && <span className="hint">{extra.hint}</span>}
      {key !== 'donatePath' && <FromMasjid field={key} editing={draft?.[key] !== undefined} />}
    </div>
  );

  return (
    <section className="panel glass">
      <h2 className="panel-title">{t('settings.contact')}</h2>
      <p className="panel-lead">{t('settings.contactHint')}</p>
      <div className="inline-form glass-inset" style={{ marginBlockStart: 0 }}>
        {box('address', t('settings.contactAddress'), 240, { flex: '1 1 100%' })}
        {box('phone', t('settings.contactPhone'), 60, { type: 'tel' })}
        {box('email', t('settings.contactEmail'), 200)}
        {box('website', t('settings.contactWebsite'), 200)}
        {/* Where tuition is paid online. The sheet and the statement both tell a parent to pay "on the
            madrasah's website" — only the masjid knows which page that is. */}
        {box('donatePath', t('settings.donatePath'), 200, { placeholder: '/donate', hint: t('settings.donatePathHint') })}
        {/* What the two resolve to, so nobody has to assemble it in their head. Read from the saved
            settings, so it updates on Save rather than mid-typing. */}
        <p className="hint" style={{ flexBasis: '100%', margin: 0, wordBreak: 'break-word' }}>
          {t('settings.donateUrlPreview')}: {data.donateUrl || t('settings.donateUrlNone')}
        </p>
      </div>
      <SaveButtons draft={!!draft} busy={save.busy} onSave={() => void apply({ contact: draft ?? {} }, t('settings.saved')).then((ok) => ok && setDraft(null))} onCancel={() => setDraft(null)} />
      <SaveNote note={save.note} />
    </section>
  );
}

function SaveButtons({ draft, busy, onSave, onCancel, onReset }: { draft: boolean; busy: boolean; onSave: () => void; onCancel: () => void; onReset?: () => void }) {
  const { t } = useTranslation();
  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', marginBlockStart: '0.8rem' }}>
      <button type="button" className="btn btn--primary" onClick={onSave} disabled={busy || !draft}>{t('common.save')}</button>
      {draft && <button type="button" className="btn btn--ghost" onClick={onCancel}>{t('common.cancel')}</button>}
      {/* Puts every box back to the shipped sentence — the way out of a half-rewritten sheet. */}
      {onReset && <button type="button" className="btn btn--ghost" style={{ marginInlineStart: 'auto' }} onClick={onReset} disabled={busy}>{t('settings.resetWording')}</button>}
    </div>
  );
}

function DatesAndColor() {
  const { t } = useTranslation();
  const { data, save, apply } = useAppSettings();
  /** Saved with a button, not as you go: a color picker fires on every pixel of a drag. */
  const [color, setColor] = useState<string | null>(null);
  useUnsaved(color !== null);
  if (!data) return null;
  const accent = color ?? data.accentColor;
  const masjidZone = data.masjid?.timeZone;
  const suggested = masjidZone ?? deviceTimeZone();
  const plain = (zone: string) => zone.replace(/_/g, ' ');

  return (
    <section className="panel glass">
      <h2 className="panel-title">{t('settings.look')}</h2>
      <div className="inline-form glass-inset" style={{ marginBlockStart: 0 }}>
        <div className="field" style={{ flex: '1 1 12rem' }}>
          <label className="label" htmlFor="date-format">{t('settings.dateFormat')}</label>
          {/* The options SHOW their own output rather than naming a pattern — "DD/MM/YYYY" is jargon, and
              the whole point of the setting is what the office will actually read. */}
          <select id="date-format" className="input glass-inset" value={data.dateFormat} disabled={save.busy} onChange={(e) => void apply({ dateFormat: e.target.value as 'iso' | 'us' | 'uk' | 'long' })}>
            {data.dateFormats.map((f) => <option key={f.value} value={f.value}>{f.sample}</option>)}
          </select>
          <span className="hint">{t('settings.dateFormatHint')}</span>
        </div>
        <div className="field" style={{ flex: '1 1 14rem' }}>
          <label className="label" htmlFor="time-zone">{t('settings.timeZone')}</label>
          <select id="time-zone" className="input glass-inset" value={data.timeZone} disabled={save.busy} onChange={(e) => void apply({ timeZone: e.target.value })}>
            {data.timeZones.map((z) => <option key={z} value={z}>{z.replace(/_/g, ' ')}</option>)}
          </select>
          <span className="hint">{t('settings.timeZoneHint')}</span>
        </div>
        <div className="field" style={{ flex: '1 1 12rem' }}>
          <label className="label" htmlFor="accent">{t('settings.accent')}</label>
          <div style={{ display: 'flex', gap: '0.4rem', alignItems: 'center' }}>
            <input id="accent" type="color" value={accent} onChange={(e) => setColor(e.target.value)} style={{ inlineSize: '2.6rem', blockSize: '2.1rem', padding: 0, border: 0, background: 'none', cursor: 'pointer' }} />
            <input className="input glass-inset" value={accent} onChange={(e) => setColor(e.target.value)} maxLength={7} style={{ inlineSize: '6rem' }} aria-label={t('settings.accent')} />
          </div>
          <span className="hint">{t('settings.accentHint')}</span>
        </div>
      </div>
      {!data.timeZoneChosen && (
        <div className="notice notice--warn" style={{ marginBlock: '0.6rem 0' }}>
          {t('settings.timeZoneUnset', { zone: data.timeZone.replace(/_/g, ' ') })}{' '}
          <button type="button" className="btn btn--ghost btn--sm" disabled={save.busy} onClick={() => void apply({ timeZone: suggested }, t('settings.saved'))}>
            {t('settings.timeZoneUse', { zone: plain(suggested) })}
          </button>
        </div>
      )}
      {data.timeZoneChosen && masjidZone && masjidZone !== data.timeZone && (
        <MasjidSuggests
          text={t('settings.masjidZoneDiffers', { masjid: plain(masjidZone), here: plain(data.timeZone) })}
          button={t('settings.masjidChangeTo', { value: plain(masjidZone) })}
          busy={save.busy}
          onAccept={() => { if (window.confirm(t('settings.masjidZoneConfirm', { from: plain(data.timeZone), to: plain(masjidZone) }))) void apply({ timeZone: masjidZone }, t('settings.saved')); }}
        />
      )}
      <SaveButtons draft={color !== null} busy={save.busy} onSave={() => void apply({ accentColor: accent }, t('settings.saved')).then((ok) => ok && setColor(null))} onCancel={() => setColor(null)} />
      <SaveNote note={save.note} />
    </section>
  );
}

// ── Wording ─────────────────────────────────────────────────────────────────────────────────────

function WordingPane() {
  return (
    <>
      <SheetWording />
      <OnboardingWording />
    </>
  );
}

/**
 * The boxes for one document. Which boxes exist, the shipped sentence for each and the tags all come
 * from the server, so nothing here names one.
 *
 * Each box is pre-filled with the wording IN FORCE rather than left empty behind a placeholder — an
 * office edits real prose, and clearing a box is how they put our sentence back (the server treats an
 * empty string as "use the default"). Folded away: eleven boxes of prose is a lot of page for a setting
 * most offices visit once.
 */
function WordingEditor<K extends string>({ name, title, lead, tagsHint, data, onSave, children }: {
  name: 'sheetText' | 'onboarding';
  title: string;
  lead: string;
  tagsHint: string;
  data?: { keys: readonly K[]; overrides: Partial<Record<K, string>>; defaults: Record<K, string>; maxLength: number };
  onSave: (input: { boxes: { key: K; text: string }[] } | { reset: true }) => Promise<unknown>;
  children?: (unsaved: boolean) => ReactNode;
}) {
  const { t } = useTranslation();
  const save = useSave();
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<Partial<Record<K, string>>>({});
  const dirty = Object.keys(draft).length > 0;
  useUnsaved(dirty);

  const persist = (input: Parameters<typeof onSave>[0]) =>
    save.run(async () => {
      await onSave(input);
      setDraft({});
      return t('settings.saved');
    });

  return (
    <section className="panel glass">
      <h2 className="panel-title">
        {title}
        <button type="button" className="btn btn--ghost btn--sm" style={{ marginInlineStart: 'auto' }} aria-expanded={open} onClick={() => setOpen((v) => !v)}>
          {open ? t('common.close') : t('settings.editWording')}
        </button>
      </h2>
      <p className="panel-lead">{lead}</p>

      {open && data && (
        <>
          <p className="hint">{tagsHint} {t('settings.clearHint')}</p>
          {data.keys.map((key) => (
            <div className="field" key={key}>
              <label className="label" htmlFor={`${name}-${key}`}>
                {t(`settings.${name}_${key}`)}
                {data.overrides[key] !== undefined && <span className="chip" style={{ marginInlineStart: '0.4rem' }}>{t('settings.sheetTextCustom')}</span>}
              </label>
              <textarea
                id={`${name}-${key}`}
                className="textarea glass-inset"
                rows={key === 'body' ? 9 : 3}
                value={draft[key] ?? data.overrides[key] ?? data.defaults[key]}
                maxLength={data.maxLength}
                onChange={(e) => setDraft({ ...draft, [key]: e.target.value })}
              />
            </div>
          ))}
          <SaveButtons
            draft={dirty}
            busy={save.busy}
            onSave={() => void persist({ boxes: (Object.entries(draft) as [K, string][]).map(([key, text]) => ({ key, text })) })}
            onCancel={() => setDraft({})}
            onReset={() => window.confirm(t('settings.resetWordingConfirm')) && void persist({ reset: true })}
          />
          <SaveNote note={save.note} />
          {children?.(dirty)}
        </>
      )}
    </section>
  );
}

/** How a school asks a family to pay is the school's own voice, and the details differ per install in
 *  ways no default can guess. */
function SheetWording() {
  const { t } = useTranslation();
  const utils = trpc.useUtils();
  const data = trpc.settings.sheetTextGet.useQuery().data;
  const set = trpc.settings.sheetTextSet.useMutation();
  return (
    <WordingEditor
      name="sheetText"
      title={t('settings.sheetText')}
      lead={t('settings.sheetTextHint')}
      tagsHint={t('settings.sheetTextTags', { tags: data?.tags.map((g) => `[${g}]`).join(' ') })}
      data={data}
      onSave={async (input) => {
        await set.mutateAsync(input);
        await utils.settings.sheetTextGet.invalidate();
      }}
    />
  );
}

/** The one message that explains what any of this IS, sent from the Students tab. */
function OnboardingWording() {
  const { t } = useTranslation();
  const utils = trpc.useUtils();
  const data = trpc.settings.onboardingTextGet.useQuery().data;
  const set = trpc.settings.onboardingTextSet.useMutation();
  return (
    <WordingEditor
      name="onboarding"
      title={t('settings.onboarding')}
      lead={t('settings.onboardingHint')}
      tagsHint={t('settings.onboardingTags', { tags: data?.tags.map((g) => `[${g}]`).join(' ') })}
      data={data}
      onSave={async (input) => {
        await set.mutateAsync(input);
        await utils.settings.onboardingTextGet.invalidate();
      }}
    >
      {/* THE PREVIEW, per channel. Saved wording only — an unsaved edit previewing as though it were live
          is how an office sends the version they were still drafting. */}
      {(unsaved) =>
        data && (
          <>
            <h3 className="label" style={{ marginBlock: '1.1rem 0.2rem' }}>{t('settings.onboardingPreview')}</h3>
            <p className="hint" style={{ marginBlockStart: 0 }}>
              {t(`settings.onboardingSample_${data.sample}`)}
              {unsaved && ` ${t('settings.onboardingUnsaved')}`}
            </p>
            <div className="recipient glass-inset">
              <p className="label" style={{ margin: 0 }}>{t('settings.onboardingAsEmail')}</p>
              <p className="hint" style={{ marginBlock: '0.2rem' }}>{data.preview.subject}</p>
              <p style={{ whiteSpace: 'pre-wrap', fontSize: '0.9rem', margin: 0, overflowWrap: 'anywhere' }}>{data.preview.email}</p>
            </div>
            <div className="recipient glass-inset">
              <p className="label" style={{ margin: 0 }}>{t('settings.onboardingAsWhatsApp')}</p>
              <p style={{ whiteSpace: 'pre-wrap', fontSize: '0.9rem', margin: 0, overflowWrap: 'anywhere' }}>{data.preview.whatsapp}</p>
            </div>
          </>
        )
      }
    </WordingEditor>
  );
}

// ── Emails to parents ───────────────────────────────────────────────────────────────────────────

function EmailsPane() {
  return (
    <>
      <Reach />
      <ParentEmails />
      <PastDue />
      <NoEmail />
    </>
  );
}

/** Connected is not the same as working: until something has been sent, we say we do not know. */
const MAIL_HINT = {
  ready: 'settings.reachMailReady',
  unknown: 'settings.reachMailPlatform',
  'not-configured': 'settings.reachMailNone',
  'no-platform': 'settings.reachMailFix',
} as const;

/** Can this install actually reach a parent? First, because every "the invite never arrived" report
 *  resolves to one of these and all of them used to fail silently. */
function Reach() {
  const { t } = useTranslation();
  const link = trpc.settings.linkStatus.useQuery().data;
  const { data, save, apply } = useAppSettings();
  // No mail settings: OpenMasjidOS owns the provider and the From address, so a masjid configures
  // email once, in the OS. What remains is a way to prove it actually reaches somebody — "connected"
  // only means the Fabric is wired up, and the OS can still have no provider.
  const mailTest = trpc.settings.mailTest.useMutation();
  const utils = trpc.useUtils();
  const test = useSave();
  const [to, setTo] = useState('');
  if (!link || !data) return <p className="muted">{t('common.loading')}</p>;

  const status = (title: string, ok: boolean, hint: ReactNode, missing = t('settings.reachMissing')) => (
    <div className="setting-row">
      <div className="setting-row__text">
        <div className="setting-row__title">{title}</div>
        <div className="setting-row__hint">{hint}</div>
      </div>
      <span className={`pill ${ok ? 'pill--ok' : 'pill--warn'}`} style={{ flexShrink: 0 }}>{ok ? t('settings.reachOk') : missing}</span>
    </div>
  );

  return (
    <section className="panel glass">
      <h2 className="panel-title">{t('settings.reach')}</h2>
      <p className="panel-lead">{t('settings.reachHint')}</p>
      {status(t('settings.reachUrl'), !!link.publicUrl, link.publicUrl ?? <OsText to="/settings/remote">{t('settings.reachUrlFix')}</OsText>)}
      {status(t('settings.reachMail'), link.mail === 'ready', <OsText to="/settings/email">{t(MAIL_HINT[link.mail])}</OsText>, link.mail === 'unknown' ? t('settings.reachUnknown') : undefined)}
      {link.platformMail && (
        <div className="inline-form glass-inset">
          <div className="field" style={{ flex: '1 1 14rem' }}>
            <label className="label" htmlFor="mail-test">{t('settings.mailTestTo')}</label>
            <input id="mail-test" className="input glass-inset" type="email" value={to} onChange={(e) => setTo(e.target.value)} placeholder="you@example.org" />
          </div>
          <button
            type="button"
            className="btn btn--ghost"
            disabled={test.busy || !to.trim()}
            onClick={() => void test.run(async () => { try { await mailTest.mutateAsync({ to: to.trim() }); } finally { await utils.settings.linkStatus.invalidate(); } return t('settings.mailTestOk'); })}
          >
            {test.busy ? t('settings.mailTesting') : t('settings.mailSendTest')}
          </button>
        </div>
      )}
      <SaveNote note={test.note} to="/settings/email" />
      <SwitchRow title={t('settings.selfRegistration')} hint={t('settings.selfRegistrationHint')} checked={data.selfRegistration} disabled={save.busy} onChange={(selfRegistration) => void apply({ selfRegistration })} />
      {link.selfRegistrationOn && !link.selfRegistrationAvailable && <p className="notice notice--warn">{t('settings.reachSelfRegBlocked')}</p>}
      <SaveNote note={save.note} />
    </section>
  );
}

/** What parents get. Invites and password resets are deliberately not switchable — they are the only way
 *  a parent reaches their account, so there is nothing to decide. */
function ParentEmails() {
  const { t } = useTranslation();
  const utils = trpc.useUtils();
  const data = trpc.settings.alertsGet.useQuery().data;
  const setEmails = trpc.settings.parentEmailsSet.useMutation();
  const setPause = trpc.settings.parentMailPauseSet.useMutation();
  const save = useSave();
  if (!data) return null;
  const apply = (fn: () => Promise<unknown>) => void save.run(async () => { await fn(); await utils.settings.alertsGet.invalidate(); });

  return (
    <section className="panel glass">
      <h2 className="panel-title">{t('settings.parentEmails')}</h2>
      {!data.mailAvailable && <Warn title={t('settings.alertsNoMail')} />}
      {/* The master stop, FIRST — it overrides everything below it, including the invites and resets that
          are otherwise always sent. A standing warning while it is on, because a paused install that
          nobody remembers pausing looks like broken email. */}
      {data.parentMailPaused && <Warn title={t('settings.parentMailPausedTitle')}>{t('settings.parentMailPausedNotice')}</Warn>}
      <SwitchRow title={t('settings.parentMailPause')} hint={t('settings.parentMailPauseHint')} checked={data.parentMailPaused} disabled={save.busy} onChange={(paused) => apply(() => setPause.mutateAsync({ paused }))} />
      {(['receipt', 'autopayFailure', 'invoiceReady', 'autopayUpcoming', 'cardExpiring', 'refund'] as const).map((k) => (
        <SwitchRow key={k} title={t(`settings.parentEmail_${k}`)} hint={t(`settings.parentEmailHint_${k}`)} checked={data.parentEmails[k]} disabled={save.busy} onChange={(on) => apply(() => setEmails.mutateAsync({ [k]: on }))} />
      ))}
      <SaveNote note={save.note} />
      <p className="hint">{t('settings.parentAlwaysHint')}</p>
    </section>
  );
}

/** Chasing an overdue balance (0.48.0). How many families and how much is shown BEFORE the switch: an
 *  admin about to start emailing real families about money should see that first. */
function PastDue() {
  const { t } = useTranslation();
  const utils = trpc.useUtils();
  const data = trpc.settings.pastDueGet.useQuery().data;
  const set = trpc.settings.pastDueSet.useMutation();
  const runNow = trpc.settings.pastDueRunNow.useMutation();
  const save = useSave();
  if (!data) return null;
  const apply = (patch: Parameters<typeof set.mutateAsync>[0]) => void save.run(async () => { await set.mutateAsync(patch); await utils.settings.pastDueGet.invalidate(); });

  return (
    <section className="panel glass">
      <h2 className="panel-title">{t('settings.pastDue')}</h2>
      <p className="panel-lead">{t('settings.pastDueHint')}</p>
      <p style={{ margin: 0 }}>
        {data.overdueFamilies === 0 ? t('settings.pastDueNone') : t('settings.pastDueNow', { count: data.overdueFamilies, amount: formatMoney(data.overdueCents, data.currency) })}
      </p>
      <SwitchRow title={t('settings.pastDueParents')} hint={t('settings.pastDueParentsHint')} checked={data.parentEmails} disabled={save.busy} onChange={(parentEmails) => apply({ parentEmails })} />
      <div className="inline-form glass-inset">
        <div className="field">
          <label className="label" htmlFor="pd-grace">{t('settings.pastDueGrace')}</label>
          <NumberBox id="pd-grace" min={0} max={90} saved={data.graceDays} onSave={(graceDays) => apply({ graceDays })} />
          <span className="hint">{t('settings.pastDueGraceHint')}</span>
        </div>
        <div className="field">
          <label className="label" htmlFor="pd-every">{t('settings.pastDueEvery')}</label>
          <NumberBox id="pd-every" min={1} max={90} saved={data.everyDays} onSave={(everyDays) => apply({ everyDays })} />
          <span className="hint">{t('settings.pastDueEveryHint')}</span>
        </div>
        {/* Runs the same job the scheduler runs, ignoring only the cadence — a person pressed it. */}
        <button
          type="button"
          className="btn btn--ghost"
          disabled={save.busy}
          onClick={() =>
            window.confirm(t('settings.pastDueConfirm')) && void save.run(async () => {
              const r = await runNow.mutateAsync();
              await utils.settings.pastDueGet.invalidate();
              return t('settings.pastDueRan', { emailed: r.emailed, messaged: r.messaged, overdue: r.overdue, unreachable: r.unreachable });
            })
          }
        >
          {runNow.isPending ? t('settings.pastDueRunning') : t('settings.pastDueRunNow')}
        </button>
      </div>
      <SaveNote note={save.note} />
    </section>
  );
}

/** Families with no email address (0.48.0). Everything above is an email, so a household with none on
 *  file receives none of it — silently, until a parent says they never heard anything. */
function NoEmail() {
  const { t } = useTranslation();
  const data = trpc.settings.noEmailStudents.useQuery().data;
  if (!data) return null;
  return (
    <section className="panel glass">
      <h2 className="panel-title">{t('settings.noEmail')}</h2>
      {data.total === 0 ? (
        <p className="muted" style={{ margin: 0 }}>{t('settings.noEmailNone')}</p>
      ) : (
        <>
          <p className="panel-lead">{t('settings.noEmailHint', { students: data.total, households: data.households })}</p>
          <div style={{ overflowX: 'auto' }}>
            <table className="data-table stack-phone">
              <thead>
                {/* No household column (0.48.0): the child's own surname is almost always the household's
                    label, so it repeated the name beside it — and what this table is FOR is ringing
                    somebody, which is the last column. */}
                <tr>
                  <th>{t('students.name')}</th>
                  <th>{t('settings.noEmailWhoToCall')}</th>
                </tr>
              </thead>
              <tbody>
                {data.students.map((s) => (
                  <tr key={s.id}>
                    <td data-label={t('students.name')}>{s.fullName}</td>
                    {/* A name and a number, because the only way to fix this is to ring them and ask. */}
                    <td data-label={t('settings.noEmailWhoToCall')}>
                      {s.guardians.length === 0 ? (
                        <span className="muted">{t('settings.noEmailNoGuardian')}</span>
                      ) : (
                        s.guardians.map((g, i) => (
                          <span key={`${s.id}-${i}`} style={{ display: 'block' }}>
                            {g.name}
                            {g.phone ? <> — <a href={telHref(g.phone)}>{formatUsPhone(g.phone)}</a></> : <span className="muted"> — {t('settings.noEmailNoPhone')}</span>}
                          </span>
                        ))
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </section>
  );
}

// ── Staff alerts ────────────────────────────────────────────────────────────────────────────────

/** Who at the masjid hears when something needs a person: an address plus what it hears about. The list
 *  of alerts comes from the server (alerts/index.ts owns it), so a new one appears here by itself. */
function AlertsPane() {
  const { t } = useTranslation();
  const utils = trpc.useUtils();
  const data = trpc.settings.alertsGet.useQuery().data;
  const saveRecipient = trpc.settings.alertRecipientSave.useMutation();
  const removeRecipient = trpc.settings.alertRecipientRemove.useMutation();
  const testAlert = trpc.settings.alertTest.useMutation();
  const save = useSave();
  const add = useSave();
  const [fresh, setFresh] = useState({ email: '', label: '' });
  useUnsaved(fresh);
  if (!data) return <p className="muted">{t('common.loading')}</p>;
  type Recipient = RouterOutputs['settings']['alertsGet']['recipients'][number];
  const reload = () => utils.settings.alertsGet.invalidate();

  return (
    <section className="panel glass">
      <h2 className="panel-title">{t('settings.staffAlerts')}</h2>
      <p className="panel-lead">{t('settings.staffAlertsHint')}</p>
      <Warn title={t('settings.staffAlertsWarn')}>{t('settings.staffAlertsWarnBody')}</Warn>
      {!data.mailAvailable && <Warn title={t('settings.alertsNoMail')} />}
      {data.recipients.length === 0 && <p className="muted" style={{ margin: 0 }}>{t('settings.noRecipients')}</p>}
      {data.recipients.map((r: Recipient) => (
        <div className="recipient glass-inset" key={r.id}>
          <div className="recipient__head">
            <div className="recipient__who">
              <strong>{r.label || r.email}</strong>
              {r.label && <span className="hint">{r.email}</span>}
            </div>
            <button type="button" className="btn btn--ghost btn--sm" disabled={save.busy} onClick={() => void save.run(async () => { await testAlert.mutateAsync({ id: r.id }); return t('settings.alertTestOk', { email: r.email }); })}>
              <Send size={14} aria-hidden="true" /> {t('settings.mailSendTest')}
            </button>
            <button
              type="button"
              className="btn btn--ghost btn--sm"
              disabled={save.busy}
              aria-label={`${t('common.remove')} ${r.email}`}
              onClick={() => {
                if (!window.confirm(t('settings.alertRemoveConfirm', { email: r.email }))) return;
                void save.run(async () => { await removeRecipient.mutateAsync({ id: r.id }); await reload(); });
              }}
            >
              <Trash2 size={14} aria-hidden="true" />
            </button>
          </div>
          {/* The whole list is sent back, so the server stays the only place that decides what a valid
              event id is. */}
          <AlertChoices
            who={r.email}
            events={data.events}
            chosen={r.events}
            disabled={save.busy}
            onChange={(events) => void save.run(async () => { await saveRecipient.mutateAsync({ id: r.id, email: r.email, label: r.label ?? undefined, events }); await reload(); })}
          />
        </div>
      ))}
      <SaveNote note={save.note} />

      <div className="inline-form glass-inset">
        <div className="field" style={{ flex: '2 1 14rem' }}>
          <label className="label" htmlFor="alert-email">{t('settings.alertEmail')}</label>
          <input id="alert-email" className="input glass-inset" type="email" value={fresh.email} onChange={(e) => setFresh({ ...fresh, email: e.target.value })} placeholder="office@example.org" />
        </div>
        <div className="field" style={{ flex: '1 1 9rem' }}>
          <label className="label" htmlFor="alert-label">{t('settings.alertLabel')}</label>
          <input id="alert-label" className="input glass-inset" value={fresh.label} onChange={(e) => setFresh({ ...fresh, label: e.target.value })} placeholder={t('settings.alertLabelHint')} maxLength={80} />
        </div>
        <button
          type="button"
          className="btn btn--primary"
          disabled={add.busy || !fresh.email.includes('@')}
          onClick={() =>
            void add.run(async () => {
              await saveRecipient.mutateAsync({ email: fresh.email.trim(), label: fresh.label.trim() || undefined });
              setFresh({ email: '', label: '' });
              await reload();
            })
          }
        >
          {t('settings.alertAdd')}
        </button>
        <p className="hint" style={{ flexBasis: '100%', margin: 0 }}>{t('settings.alertAddHint')}</p>
      </div>
      <SaveNote note={add.note} />
    </section>
  );
}

// ── Payments ────────────────────────────────────────────────────────────────────────────────────

function PaymentsPane() {
  const { t } = useTranslation();
  const { data, save, apply } = useAppSettings();
  return (
    <>
      <StripeAccount />
      {/* Drives info.enabled over the Fabric. The account chosen above is advertised to those apps too; a
          version that does not read it yet charges its own, and the daily check looks at every account. */}
      {data && (
        <section className="panel glass">
          <h2 className="panel-title">{t('settings.elsewhere')}</h2>
          <SwitchRow title={t('settings.externalPayments')} hint={t('settings.externalPaymentsHint')} checked={data.externalPayments} disabled={save.busy} onChange={(externalPayments) => void apply({ externalPayments })} />
          {data.externalPayments && <ConnectedApps />}
          <SaveNote note={save.note} />
        </section>
      )}
      <ProcessingFee />
    </>
  );
}

/** Are the donation site and the kiosk really talking to us, and is tuition showing there? */
function ConnectedApps() {
  const { t } = useTranslation();
  const dashboard = useDashboardUrl();
  const q = trpc.settings.connectedApps.useQuery(undefined, { refetchInterval: 30_000 }).data;
  if (!q) return null;
  return (
    <>
      {!q.readyForTuition && <p className="notice notice--warn" style={{ marginBlock: '0.6rem 0' }}>{t('settings.appsNoStudents')}</p>}
      {q.apps.map(({ app, status: s }) => {
        const quiet = !!s && Date.now() - s.lastSeenAt > 24 * 60 * 60_000;
        const [label, tone] = !s ? [t('settings.appNotSeen'), ''] : quiet ? [t('settings.appQuiet'), 'pill--warn'] : [t(`settings.appState_${s.state ?? 'connected'}`), s.state === 'hidden' || s.state === 'none' ? 'pill--warn' : 'pill--ok'];
        return (
          <div className="setting-row" key={app}>
            <div className="setting-row__text">
              <div className="setting-row__title">{t(`settings.app_${app}`)}</div>
              <div className="setting-row__hint">
                {s ? t('settings.appLastSeen', { when: ago(s.lastSeenAt) }) : t('settings.appNotSeenHint')}
                {s?.payUrl && <> {t('settings.appPayUrl')} <a className="link" href={s.payUrl}>{s.payUrl.replace(/^https:\/\//, '')}</a></>}
                {/* For the office only. `payUrl` above is the page parents pay on, and it is printed on bills. */}
                {s && app === 'donations' && dashboard && <> <a className="link" href={openAppUrl(dashboard, 'donations', '/admin?go=appeals')}>{t('settings.appOpenAppeal')}</a></>}
              </div>
            </div>
            <span className={`pill ${tone}`} style={{ flexShrink: 0 }}>{label}</span>
          </div>
        );
      })}
    </>
  );
}

/** Which OpenMasjidOS Stripe account tuition is charged through (§10). */
function StripeAccount() {
  const { t } = useTranslation();
  const utils = trpc.useUtils();
  const q = trpc.settings.stripeAccountsGet.useQuery();
  const saveAccount = useSaveStripeAccount();
  const save = useSave();
  const [picked, setPicked] = useState<string | null>(null);
  useUnsaved(picked !== null && picked !== (q.data?.chosenId ?? ''));
  if (!q.data) return <p className="muted">{t('common.loading')}</p>;
  const { accounts, ready } = q.data;
  const chosen = picked ?? q.data.chosenId ?? '';

  return (
    <section className="panel glass">
      <h2 className="panel-title">
        {t('settings.payments')}
        {accounts.length > 0 && <span className={`pill ${ready ? 'pill--ok' : 'pill--warn'}`}>{ready ? t('settings.reachOk') : t('settings.reachMissing')}</span>}
      </h2>
      <p className="panel-lead">{t('settings.paymentsHint')}</p>
      {accounts.length === 0 ? (
        <p className="notice notice--warn" style={{ margin: 0 }}><OsText to="/settings/payments">{t('settings.paymentsNoAccounts')}</OsText></p>
      ) : (
        <>
          <div className="inline-form glass-inset" style={{ marginBlockStart: 0 }}>
            <div className="field" style={{ flex: '1 1 14rem' }}>
              <label className="label" htmlFor="stripe-account">{t('settings.paymentsAccount')}</label>
              <select id="stripe-account" className="input glass-inset" value={chosen} onChange={(e) => setPicked(e.target.value)}>
                <option value="">{t('settings.paymentsChoose')}</option>
                {accounts.map((a) => <option key={a.id} value={a.id}>{a.label}</option>)}
              </select>
            </div>
            <button
              type="button"
              className="btn btn--primary"
              disabled={save.busy || !chosen}
              onClick={() =>
                void save.run(async () => {
                  // Asks first when families have cards or autopay on the old account, and says what they lose.
                  const r = await saveAccount.save(chosen);
                  if (!r) return;
                  setPicked(null);
                  await utils.settings.stripeAccountsGet.invalidate();
                  return t('settings.saved');
                })
              }
            >
              {t('common.save')}
            </button>
          </div>
          <SaveNote note={save.note} to="/settings/payments" />
          <p className="hint">{ready ? t('settings.paymentsReady') : <OsText to="/settings/payments">{t('settings.paymentsNotReady')}</OsText>}</p>
        </>
      )}
    </section>
  );
}

/** Who pays Stripe's cut (0.51.0). */
function ProcessingFee() {
  const { t } = useTranslation();
  const utils = trpc.useUtils();
  const data = trpc.settings.processingFeeGet.useQuery().data;
  const set = trpc.settings.processingFeeSet.useMutation();
  const save = useSave();
  if (!data) return null;
  const money = (c: number) => formatMoney(c, data.currency);
  const apply = (patch: Parameters<typeof set.mutateAsync>[0]) => void save.run(async () => { await set.mutateAsync(patch); await utils.settings.processingFeeGet.invalidate(); });

  return (
    <section className="panel glass">
      <h2 className="panel-title">{t('settings.fee')}</h2>
      <p className="panel-lead">{t('settings.feeHint')}</p>
      {/* The rules are the masjid's jurisdiction and card agreements, not ours — but shipping a mandatory
          card fee without saying so would be a disservice. Always shown, not only when the switch is on:
          it is what the decision needs to be made against. */}
      <Warn title={t('settings.feeLegalTitle')}>{t('settings.feeLegal')}</Warn>
      <SwitchRow title={t('settings.feeOn')} hint={t('settings.feeOnHint')} checked={data.enabled} disabled={save.busy} onChange={(enabled) => apply({ enabled })} />
      {data.enabled && (
        <>
          <SwitchRow title={t('settings.feeBank')} hint={t('settings.feeBankHint')} checked={data.bankEnabled} disabled={save.busy} onChange={(bankEnabled) => apply({ bankEnabled })} />
          <div className="inline-form glass-inset">
            <div className="field">
              <label className="label" htmlFor="fee-card-pct">{t('settings.feeCardPct')}</label>
              <NumberBox id="fee-card-pct" min={0} max={10} scale={100} saved={data.cardPercentBps} onSave={(cardPercentBps) => apply({ cardPercentBps })} />
              <span className="hint">{t('settings.feePctHint')}</span>
            </div>
            <div className="field">
              <label className="label" htmlFor="fee-card-fixed">{t('settings.feeCardFixed')}</label>
              <NumberBox id="fee-card-fixed" min={0} max={10} scale={100} saved={data.cardFixedCents} shown={(data.cardFixedCents / 100).toFixed(2)} onSave={(cardFixedCents) => apply({ cardFixedCents })} />
              <span className="hint">{t('settings.feeFixedHint')}</span>
            </div>
          </div>
          {/* Worked examples, computed by the SAME function that will charge the card — so this cannot
              drift from the arithmetic the way a hand-written "about 3%" would. */}
          <div style={{ overflowX: 'auto' }}>
            <table className="data-table" style={{ marginBlockStart: '0.7rem' }}>
              <thead>
                <tr>
                  <th>{t('settings.feeExBill')}</th>
                  <th>{t('settings.feeExCard')}</th>
                  {data.bankEnabled && <th>{t('settings.feeExBank')}</th>}
                </tr>
              </thead>
              <tbody>
                {data.examples.map((ex) => (
                  <tr key={ex.netCents}>
                    <td className="tnum">{money(ex.netCents)}</td>
                    <td className="tnum">{t('settings.feeExRow', { total: money(ex.card.grossCents), fee: money(ex.card.feeCents) })}</td>
                    {data.bankEnabled && <td className="tnum">{t('settings.feeExRow', { total: money(ex.bank.grossCents), fee: money(ex.bank.feeCents) })}</td>}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
      <SaveNote note={save.note} />
    </section>
  );
}

// ── Advanced ────────────────────────────────────────────────────────────────────────────────────

function AdvancedPane() {
  const { t } = useTranslation();
  return (
    <>
      <p className="page-sub" style={{ marginBlock: '0 0.9rem' }}>{t('settings.advancedHint')}</p>
      <WebhookNames />
      <AdmissionsAdvanced />
      <WhatsAppLimits />
    </>
  );
}

/**
 * The masjid's webhook (0.51.0-dev.17). Its destination was configured once in OpenMasjidOS and this app
 * cannot see where it goes, which is the whole reason the careful text is the default. Audited on the
 * server both ways, so the trail answers "when did this start?".
 *
 * The sentence changes when it is on, because "what will now be sent" is a different fact from "what
 * would be sent if you did this".
 */
function WebhookNames() {
  const { t } = useTranslation();
  const utils = trpc.useUtils();
  const data = trpc.settings.alertsGet.useQuery().data;
  const set = trpc.settings.webhookNamesSet.useMutation();
  const save = useSave();
  if (!data) return null;
  const on = data.webhookNamesStudent;
  return (
    <section className="panel glass">
      <h2 className="panel-title">{t('settings.webhookNames')}</h2>
      <Warn title={t('settings.webhookNamesWarn')}>{t(on ? 'settings.webhookNamesOn' : 'settings.webhookNamesOff')}</Warn>
      <SwitchRow
        title={t('settings.webhookNamesLabel')}
        hint={t('settings.webhookNamesHint')}
        checked={on}
        disabled={save.busy}
        onChange={(v) => void save.run(async () => { await set.mutateAsync({ on: v }); await utils.settings.alertsGet.invalidate(); })}
      />
      <SaveNote note={save.note} />
      {/* Two standing caveats that are not about the switch's state: one message per payment (this event
          has no digest and no storm gate), and the app cannot tell whether the channel is receiving. */}
      <p className="hint"><OsText to="/alerts">{t('settings.webhookNamesCaveat')}</OsText></p>
    </section>
  );
}
