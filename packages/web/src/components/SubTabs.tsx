// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 OpenMasjid-Solutions
/** The two or three views inside one page, as a segmented switch. */
export function SubTabs<K extends string>({ label, tabs, active, onChange }: { label: string; tabs: readonly { id: K; label: string }[]; active: K; onChange: (id: K) => void }) {
  return (
    <div className="fam-tabs sub-tabs no-print" role="group" aria-label={label}>
      {tabs.map((tab) => (
        <button key={tab.id} type="button" className={`fam-tab ${active === tab.id ? 'is-active' : ''}`} aria-pressed={active === tab.id} onClick={() => onChange(tab.id)}>
          {tab.label}
        </button>
      ))}
    </div>
  );
}
