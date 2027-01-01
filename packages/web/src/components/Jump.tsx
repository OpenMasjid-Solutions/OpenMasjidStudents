// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 OpenMasjid-Solutions
/**
 * ARRIVING FROM A LINK (`/?go=…&open=…`, lib/adminPath.ts). This opens a page or a window and stops there:
 * every save, charge and message is still a button somebody presses.
 */
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { TRPCClientError } from '@trpc/client';
import { IdCard, Inbox, Users } from 'lucide-react';
import { trpc } from '../lib/trpc';
import { entryPath, withBase } from '../lib/base';
import { arrivalFor, pathOf, type FormKind, type Place } from '../lib/adminPath';
import { report } from '../lib/embed';
import type { Section } from './Rail';
import { useWindows } from './Windows';
import { StudentRecord } from './StudentRecord';
import { InquiryDetail } from './InquiryDetail';
import { FamilyDetail } from '../routes/admin/FamilyDetail';

/** Where this visit starts. Read once, after signing in, then taken off the address so a refresh does not
 *  open the same window again or jump back from another tab. */
export function useArrival(role: 'admin' | 'finance', lan: boolean) {
  const [place, setPlace] = useState<Place>(() => arrivalFor(role, entryPath(window.location.pathname, lan), window.location.search));
  useEffect(() => {
    const { pathname, search } = window.location;
    const atRoot = pathname === '/' || pathname === withBase('/');
    if (!atRoot || search) window.history.replaceState(null, '', atRoot ? pathname : withBase('/'));
  }, []);
  /** Goes to a page as a link to it would. `visit` is for its key: a page reads its place once, when it opens. */
  const [visit, setVisit] = useState(0);
  const goTo = (path: string, search: string) => {
    setPlace(arrivalFor(role, path, search));
    setVisit((v) => v + 1);
  };
  const find = (go: string) => goTo('', `?go=${go}`);
  return { place, setPlace, find, goTo, visit };
}

/** Tells the dashboard we are framed in which page this is. `again` is for a page it asked for by another name. */
export function useReport(section: Section | null, view?: string, again?: number) {
  useEffect(() => {
    if (section) report(pathOf({ section, view }));
  }, [section, view, again]);
}

/** Runs `show` once when the link asked for this form. `ready` holds it until what the form needs is loaded. */
export function useOpenForm(place: Place | undefined, kind: FormKind, show: () => void, ready = true) {
  const done = useRef<Place>();
  const wanted = place?.open?.kind === kind && ready;
  useEffect(() => {
    if (!wanted || done.current === place) return;
    done.current = place;
    show();
  }); // every render on purpose: `show` closes over the page's own state, and `done` makes it once
}

/** Opens the record a link named, or says plainly that it is gone. */
export function OpenRecord({ place, readOnly = false }: { place: Place; readOnly?: boolean }) {
  const { t } = useTranslation();
  const { open } = useWindows();
  const utils = trpc.useUtils();
  const [note, setNote] = useState('');

  useEffect(() => {
    let left = false;
    setNote(place.gone ? t('jump.gone') : '');
    const o = place.open;
    const show = async () => {
      if (o?.kind === 'family') {
        const { family } = await utils.people.familyGet.fetch({ id: o.id });
        if (!left) open({ title: family.name, wide: true, dedupeKey: `family:${o.id}`, icon: <Users size={15} />, node: <FamilyDetail familyId={o.id} readOnly={readOnly} /> });
      } else if (o?.kind === 'student') {
        const { student } = await utils.people.studentGet.fetch({ id: o.id });
        if (!left) open({ title: String(student.fullName), dedupeKey: `record:${o.id}`, icon: <IdCard size={15} />, node: <StudentRecord studentId={o.id} readOnly={readOnly} /> });
      } else if (o?.kind === 'inquiry') {
        const { inquiry } = await utils.admissions.get.fetch({ id: o.id });
        if (!left) open({ title: inquiry.childName, wide: true, dedupeKey: `inquiry:${o.id}`, icon: <Inbox size={15} />, node: <InquiryDetail id={o.id} /> });
      }
    };
    void show().catch((e: unknown) => {
      if (left) return;
      const code = e instanceof TRPCClientError ? e.data?.code : undefined;
      setNote(code === 'NOT_FOUND' || code === 'BAD_REQUEST' ? t('jump.gone') : (e as Error).message);
    });
    return () => { left = true; };
    // Once per arrival: moving to another tab is a new `place`, which clears the note.
  }, [place]);

  if (!note) return null;
  return (
    <div className="notice notice--warn no-print" role="status" style={{ marginBlockEnd: '0.8rem', display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
      <span style={{ flex: 1 }}>{note}</span>
      <button type="button" className="btn btn--ghost btn--sm" onClick={() => setNote('')}>{t('common.close')}</button>
    </div>
  );
}
