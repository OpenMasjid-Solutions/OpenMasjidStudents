// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 OpenMasjid-Solutions
/** The search in the staff top bar, as OpenMasjidOS has it. It finds pages, and never a student: only an admin
 *  opened from OpenMasjidOS (`home`) also gets the other apps and its pages. */
import { useEffect, useId, useRef, useState, type KeyboardEvent as KeyPress, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { ArrowUpRight, FileText, Search as Glass, X } from 'lucide-react';
import type { RouterOutputs } from '../lib/trpc';
import { matching, opensSearch, osPages, osSearchUrl, pagesFor, type Findable } from '../lib/search';
import { AppIcon } from './AppIcon';
import { appUrl } from './OsLink';

interface Props {
  role: 'admin' | 'finance';
  home: string | null;
  apps: RouterOutputs['settings']['shell']['apps'];
  onFind: (go: string) => void;
}
interface Found extends Findable {
  icon: ReactNode;
  go: () => void;
}

export function Search(props: Props) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const typing = e.target instanceof Element && !!e.target.closest('input:not([type=checkbox], [type=radio]), textarea, select, [contenteditable]');
      if (e.defaultPrevented || !opensSearch(e, typing)) return;
      e.preventDefault();
      setOpen((o) => !o);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
  return (
    <>
      <button type="button" className="c-roundbtn c-find__open" aria-label={t('find.label')} aria-haspopup="dialog" aria-keyshortcuts="/ Control+K Meta+K" title={t('find.label')} onClick={() => setOpen(true)}>
        <Glass size={16} strokeWidth={1.5} aria-hidden="true" />
        <span>{t('find.label')}</span>
        <kbd>/</kbd>
      </button>
      {open && <Finder {...props} onClose={() => setOpen(false)} />}
    </>
  );
}

function Finder({ role, home, apps, onFind, onClose }: Props & { onClose: () => void }) {
  const { t } = useTranslation();
  const [query, setQuery] = useState('');
  const [at, setAt] = useState(0);
  const listId = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const list = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = dialog.current!;
    el.showModal();
    return () => el.close(); // gives the focus back to where it was
  }, []);
  useEffect(() => {
    list.current?.querySelector('[aria-selected=true]')?.scrollIntoView({ block: 'nearest' });
  }, [at, query]);

  const page = <FileText size={20} strokeWidth={1.5} aria-hidden="true" />;
  const leave = (href: string) => () => window.location.assign(href);
  const sections: { title: string; items: Found[] }[] = [
    { title: t('find.pages'), items: matching(query, pagesFor(role, t)).map((p) => ({ ...p, icon: page, go: () => onFind(p.go) })) },
  ];
  if (home && query.trim()) {
    const others = apps.filter((a) => !a.self).map((a) => ({ name: a.name, under: a.running ? undefined : t('find.stopped'), icon: <AppIcon id={a.id} />, go: leave(appUrl(home, a.id)) }));
    sections.push(
      { title: t('nav.apps'), items: matching(query, others) },
      { title: 'OpenMasjidOS', items: [
        ...matching(query, osPages(home, t)).map((p) => ({ ...p, icon: page, go: leave(p.href) })),
        { name: t('find.everywhere'), icon: <ArrowUpRight size={20} strokeWidth={1.5} aria-hidden="true" />, go: leave(osSearchUrl(home, query.trim())) },
      ] },
    );
  }
  const shown = sections.filter((s) => s.items.length);
  const options = shown.flatMap((s) => s.items);
  const choose = (found: Found) => {
    onClose();
    found.go();
  };

  function onKeyDown(e: KeyPress) {
    const n = options.length;
    if (!n || e.nativeEvent.isComposing || e.shiftKey || e.ctrlKey || e.altKey || e.metaKey) return;
    const to = { ArrowDown: (at + 1) % n, ArrowUp: (at + n - 1) % n, Enter: at }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    if (e.key === 'Enter') choose(options[to]!);
    else setAt(to);
  }

  let drawn = 0; // the options are drawn in this same order
  return (
    <dialog
      ref={dialog}
      className="c-find"
      aria-label={t('find.label')}
      onClose={onClose}
      onClick={(e) => e.target === e.currentTarget && onClose()}
      onKeyDown={(e) => e.key === 'Escape' && e.stopPropagation()} // WindowManager would close the front window too
    >
      <div className="c-find__bar">
        <Glass size={16} strokeWidth={1.5} aria-hidden="true" />
        <input
          type="text"
          role="combobox"
          aria-label={t('find.label')}
          aria-autocomplete="list"
          aria-expanded={options.length > 0}
          aria-controls={options.length ? listId : undefined}
          aria-activedescendant={options.length ? `${listId}-${at}` : undefined}
          placeholder={t(home ? 'find.placeholderAll' : 'find.placeholder')}
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          enterKeyHint="go"
          autoFocus
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setAt(0);
          }}
          onKeyDown={onKeyDown}
        />
        <button type="button" className="c-roundbtn" aria-label={t('common.close')} onClick={onClose}>
          <X size={16} strokeWidth={1.5} aria-hidden="true" />
        </button>
      </div>
      {options.length > 0 && (
        // A press must not take the focus from the box: a phone's keyboard would fold away under the finger.
        <div ref={list} id={listId} role="listbox" aria-label={t('find.results')} className="c-find__list" onMouseDown={(e) => e.preventDefault()}>
          {shown.map((s) => (
            <div key={s.title} role="group" aria-label={s.title}>
              <div className="c-find__title" aria-hidden="true">{s.title}</div>
              {s.items.map((found) => {
                const i = drawn++;
                return (
                  <div key={i} id={`${listId}-${i}`} role="option" aria-selected={i === at} className="c-find__option" onClick={() => choose(found)}>
                    {found.icon}
                    <span>
                      <bdi>{found.name}</bdi>
                      {found.under && <small>{found.under}</small>}
                    </span>
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      )}
      <p role="status" className={query.trim() && !options.length ? 'c-find__note' : 'visually-hidden'}>
        {query.trim() && (options.length ? t('find.count', { count: options.length }) : t('find.none'))}
      </p>
    </dialog>
  );
}
