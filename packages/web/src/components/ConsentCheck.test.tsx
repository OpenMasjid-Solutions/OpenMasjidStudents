// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 OpenMasjid-Solutions
import { describe, it, expect, vi } from 'vitest';
import type { ReactElement, ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import i18n from '../lib/i18n';
import { ConsentNotice } from './ConsentCheck';

vi.mock('react-i18next', async (real) => ({ ...(await real<object>()), useTranslation: () => ({ t: i18n.t }) }));

type El = ReactElement<{ children?: ReactNode; onClick?: () => void }>;
/** Every button in what the component returned, so a press can be tried without a DOM. */
function buttons(node: ReactNode): El[] {
  if (Array.isArray(node)) return node.flatMap(buttons);
  if (!node || typeof node !== 'object' || !('props' in node)) return [];
  const el = node as El;
  return el.type === 'button' ? [el] : buttons(el.props.children);
}

const noop = () => {};

describe('the medical consent notice', () => {
  it('shows nothing when no student is affected', () => {
    expect(renderToStaticMarkup(<ConsentNotice kids={[]} onOpen={noop} onDone={noop} />)).toBe('');
  });

  it('says what happened and gives each student a way into their own record', () => {
    const kids = [{ id: 'stu_1', fullName: 'Yusuf Ismail' }, { id: 'stu_2', fullName: 'Maryam Khan' }];
    const html = renderToStaticMarkup(<ConsentNotice kids={kids} onOpen={noop} onDone={noop} />);
    expect(html).toContain(i18n.t('admissions.consentBody'));

    const onOpen = vi.fn();
    const onDone = vi.fn();
    const all = buttons(ConsentNotice({ kids, onOpen, onDone }));
    expect(all).toHaveLength(3); // one per student, then "I have checked all of these"
    all[1]!.props.onClick!();
    expect(onOpen.mock.calls).toEqual([[kids[1]]]);
    expect(onDone).not.toHaveBeenCalled();
    all[2]!.props.onClick!();
    expect(onDone).toHaveBeenCalledOnce();
  });
});
