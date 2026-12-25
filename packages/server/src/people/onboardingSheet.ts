// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 OpenMasjid-Solutions
/**
 * The printable household onboarding sheet — what the office hands a family when their children go on
 * the system.
 *
 * ONE SHEET PER HOUSEHOLD, not per child, and sized to a single double-sided letter page. That is the
 * whole shape of this file. A per-child sheet repeated the parents, the emergency contacts, the portal
 * QR and the entire "how to pay" section once for every child — so a family of three got three sheets
 * that were 60% identical and no single page showing what the household actually owes. Combining them
 * makes the children the subject: they share the guardians, they share the payment routes, and the
 * balance a parent cares about is the household total.
 *
 * It answers the four things a parent asks on day one: is this what you have on file for my children,
 * what will we be charged, how do I see and pay it, and who do I tell if it is wrong.
 *
 * PAGINATION — front side is who and what (children, fees, balances); back side is how (parents, the
 * portal, paying, and the please-check notice). The break between them is explicit rather than left to
 * the browser, so the office gets a predictable two-sided sheet instead of a widow line on side three.
 * A very large household (roughly six or more children, or many fee lines each) can still spill; the
 * back-side content is fixed, so what spills is the front's tables, which is the least bad place for it.
 *
 * FORMAT — print-CSS HTML, not a generated PDF, deliberately and consistently with
 * `billing/statements.ts`. The app dropped `@react-pdf/renderer` in 0.45.0 (installed but unused, and
 * an unused dependency is pure supply-chain surface), and a headless browser is out of the question on
 * a Raspberry Pi. The browser's own Print dialog produces the PDF and gives the office a real preview.
 * Strings are fixed English like the statement: this is a server-rendered artifact, not a screen, and
 * it has no i18next context.
 *
 * THE WORDING IS THE MADRASAH'S (0.48.0) — every sentence on the sheet comes from `people/sheetText.ts`,
 * where the shipped defaults live and an office's own version overrides them from Settings. This file
 * decides WHICH sentences appear and what the figures are; it no longer decides how they are phrased.
 *
 * HONESTY — the sheet must never promise a payment route this install does not have. Four settings
 * decide what it says, and each is read here rather than assumed:
 *   • `stripeReady()`                — is there a Stripe account behind card payments at all?
 *   • `getExternalPaymentsEnabled()` — may the kiosk and the donation site take tuition? (The same flag
 *                                     the Fabric `info` method reports, so the sheet and the kiosk
 *                                     agree; §11.2.)
 *   • `getSelfRegistrationEnabled()` — can a parent make their own portal account? With that door shut
 *                                     a QR to /family/register is a dead end, so the sheet asks them to
 *                                     request an invite instead of printing a useless code.
 *   • receipts on + mail available + parents not paused — only then does the office line say a receipt
 *                                     will arrive by email. It is a promise like any other here.
 * Cash, check, Zelle and ACH are always offered: they need no integration, only the office.
 *
 * SECURITY — every dynamic value goes through `esc()` (§14: stored data is inert and always rendered as
 * text; a guardian name or a fee note is user input). The sheet carries Student IDs, guardian contact
 * details and children's dates of birth, so it is served only to admin/finance through the same authed,
 * CSP'd route as the statement — never a public mount (see billing/statementRoutes.ts).
 */
import { and, asc, eq, inArray, sql } from 'drizzle-orm';
import { db } from '../db';
import {
  classes,
  courses,
  emergencyContacts,
  families,
  feePlans,
  guardianFamilies,
  guardians,
  invoices,
  students,
  studentFees,
  type FeeCadence,
} from '../db/schema';
import { formatMoney } from '../db/money';
import { familyBalance, invoicePaid, invoiceTotal, studentBalance } from '../billing/ledger';
import { esc, SHEET_PHONE_CSS } from '../billing/statements';
import {
  accentWash,
  donationUrl,
  getAccentColor,
  getCurrency,
  getExternalPaymentsEnabled,
  getParentEmails,
  getParentMailPaused,
  getProcessingFee,
  getSchoolContact,
  getSchoolLogo,
  getSchoolName,
  getSelfRegistrationEnabled,
} from '../settings';
import { formatDate } from '../settings/dates';
import { relationLabel } from './relations';
import { sheetHtml, type SheetTags } from './sheetText';
import { mailAvailable } from '../mail/notify';
import { stripeReady } from '../payments/stripe';
import { FEE_EXAMPLE_CENTS, feeQuote } from '../payments/fees';

const asDate = (v: unknown): string => {
  if (v == null) return '';
  const d = v instanceof Date ? v : new Date(v as number);
  return Number.isNaN(d.getTime()) ? '' : d.toISOString().slice(0, 10);
};

/** Whole years between an ISO date and today. Returns null for absent or unparseable input — DOB is
 *  optional by design (§14 data minimization), and a child without one just shows a blank. */
export function ageFromDob(dob: string | null | undefined, today = new Date()): number | null {
  if (!dob || !/^\d{4}-\d{2}-\d{2}$/.test(dob)) return null;
  const d = new Date(`${dob}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return null;
  let age = today.getUTCFullYear() - d.getUTCFullYear();
  const m = today.getUTCMonth() - d.getUTCMonth();
  if (m < 0 || (m === 0 && today.getUTCDate() < d.getUTCDate())) age -= 1;
  return age >= 0 && age < 150 ? age : null;
}

/**
 * The `[fee]` tag's value — a worked example of the processing fee, in words (0.51.0).
 *
 * WHY A FIGURE AND NOT A RATE. "2.9% plus 30¢" is arithmetic a parent has to do standing at the office
 * counter, and it is also the number most likely to be misread — the percentage is of the GROSS, so the
 * obvious multiplication gives the wrong answer (payments/fees.ts). A bill and what it comes to is the
 * same fact with nothing left to work out.
 *
 * Computed by `feeQuote`, against `FEE_EXAMPLE_CENTS[0]` — the same bill the office's own Settings panel
 * shows before they switch this on. So the sheet, the settings screen and the actual charge are three
 * views of one function, which is the only reason a printed artifact is safe to put a fee on at all.
 *
 * The bank clause appears only when the office is passing that rate on too. `feeQuote` returns a zero fee
 * when it is not, so the check is on the result rather than on a second reading of the config — the two
 * could not disagree even if the bank switch moved between them.
 */
export function feeExampleSentence(currency = getCurrency()): string {
  const net = FEE_EXAMPLE_CENTS[0];
  const card = feeQuote(net, 'card');
  const bank = feeQuote(net, 'bank');
  if (card.feeCents <= 0 && bank.feeCents <= 0) return '';
  const money = (c: number) => formatMoney(c, currency);
  const parts: string[] = [];
  if (card.feeCents > 0) parts.push(`${money(card.grossCents)} by card`);
  if (bank.feeCents > 0) parts.push(`${money(bank.grossCents)} from a bank account`);
  return `A bill of ${money(net)} is charged as ${parts.join(', or ')}.`;
}

const CADENCE_LABELS: Record<FeeCadence, string> = {
  monthly: 'Every month',
  per_term: 'Each term',
  one_time: 'One time',
};

/** Recurring commitments first, then per-term, then one-offs — a parent reads "what do I owe every
 *  month" before "what was the book fee", and it puts the monthly lines next to the monthly total. */
const CADENCE_RANK: Record<FeeCadence, number> = { monthly: 0, per_term: 1, one_time: 2 };

/** A fee line: the plan, and what THIS child is actually charged for it. */
type SheetFee = { name: string; cadence: FeeCadence; effectiveCents: number; overridden: boolean; note: string | null };

export type SheetChild = {
  id: string;
  fullName: string;
  studentCode: string | null;
  dob: string | null;
  status: 'active' | 'withdrawn';
  className: string | null;
  fees: SheetFee[];
  owedCents: number;
  creditCents: number;
  openInvoices: { label: string; dueDate: string | null; balanceCents: number }[];
};

export type FamilySheetData = {
  familyId: string;
  familyLabel: string;
  addedOn: string;
  children: SheetChild[];
  guardians: { name: string; relation: string | null; phone: string | null; email: string | null; emergency: boolean }[];
  contacts: { name: string; relation: string | null; phone: string | null }[];
  /** Household totals. Derived, like every balance in this app. */
  owedCents: number;
  creditCents: number;
  monthlyCents: number;
};

/** Fees assigned to one child, at the amount actually charged. */
function feesFor(studentId: string): SheetFee[] {
  return db
    .select({
      name: feePlans.name, cadence: feePlans.cadence, planCents: feePlans.amountCents,
      override: studentFees.overrideAmountCents, note: studentFees.note,
    })
    .from(studentFees)
    .innerJoin(feePlans, eq(feePlans.id, studentFees.feePlanId))
    .where(eq(studentFees.studentId, studentId))
    .orderBy(asc(feePlans.name))
    .all()
    .sort((a, b) => CADENCE_RANK[a.cadence] - CADENCE_RANK[b.cadence] || a.name.localeCompare(b.name))
    .map((f) => ({
      name: f.name,
      cadence: f.cadence,
      // `override ?? plan amount` (§9) — the override is how a bursary or a sibling rate is expressed,
      // so printing the plan's list price would tell a family they owe more than the office agreed.
      effectiveCents: f.override ?? f.planCents,
      overridden: f.override != null && f.override !== f.planCents,
      note: f.note,
    }));
}

/**
 * Gather everything the sheet prints for a household. Split from the rendering so the figures can be
 * tested without parsing HTML — the fee amounts and the balances are what a parent will query at the
 * office desk, so they are what is worth asserting directly.
 */
export function collectFamilySheet(familyId: string): FamilySheetData | null {
  const fam = db
    .select({ id: families.id, name: families.name, createdAt: families.createdAt })
    .from(families)
    .where(eq(families.id, familyId))
    .get();
  if (!fam) return null;

  // Every child on the household, including withdrawn ones: a withdrawn child's unpaid bill is still
  // owed, and a sheet that hid them would understate the total the parent is being asked for.
  const kids = db
    .select({
      id: students.id, fullName: students.fullName, studentCode: students.studentCode,
      dob: students.dob, status: students.status, classId: students.classId,
    })
    .from(students)
    .where(eq(students.familyId, familyId))
    .orderBy(asc(students.fullName))
    .all();

  // Course + class read as one label ("Hifz — Group B"): on a parent-facing sheet the class name alone
  // ("Group B") does not say what the child is actually studying.
  const classIds = kids.map((k) => k.classId).filter((v): v is string => !!v);
  const classLabels = new Map<string, string>();
  if (classIds.length) {
    for (const c of db
      .select({ id: classes.id, cls: classes.name, course: courses.name })
      .from(classes)
      .leftJoin(courses, eq(courses.id, classes.courseId))
      .where(inArray(classes.id, classIds))
      .all()) {
      classLabels.set(c.id, c.course ? `${c.course} — ${c.cls}` : c.cls);
    }
  }

  const children: SheetChild[] = kids.map((k) => {
    const bal = studentBalance(k.id);
    const openInvoices = db
      .select({ id: invoices.id, label: invoices.label, dueDate: invoices.dueDate })
      .from(invoices)
      .where(and(eq(invoices.studentId, k.id), inArray(invoices.status, ['open', 'partially_paid'])))
      // Oldest-due-first, matching the ledger's allocation order. SQLite sorts NULL first, so undated
      // invoices are pushed last rather than to the top (same guard as statements.ts).
      .orderBy(sql`${invoices.dueDate} is null`, asc(invoices.dueDate), asc(invoices.createdAt))
      .all()
      .map((i) => ({ label: i.label, dueDate: i.dueDate, balanceCents: invoiceTotal(db, i.id) - invoicePaid(db, i.id) }))
      .filter((i) => i.balanceCents > 0);

    return {
      id: k.id,
      fullName: k.fullName,
      studentCode: k.studentCode,
      dob: k.dob,
      status: k.status,
      className: k.classId ? classLabels.get(k.classId) ?? null : null,
      fees: feesFor(k.id),
      owedCents: bal.owedCents,
      creditCents: bal.creditCents,
      openInvoices,
    };
  });

  const gs = db
    .select({ name: guardians.name, phone: guardians.phone, email: guardians.email, relation: guardianFamilies.relation, emergency: guardianFamilies.isEmergencyContact })
    .from(guardianFamilies)
    .innerJoin(guardians, eq(guardians.id, guardianFamilies.guardianId))
    .where(eq(guardianFamilies.familyId, familyId))
    .orderBy(asc(guardians.name))
    .all();

  const contacts = db
    .select({ name: emergencyContacts.name, phone: emergencyContacts.phone, relation: emergencyContacts.relation })
    .from(emergencyContacts)
    .where(eq(emergencyContacts.familyId, familyId))
    .orderBy(asc(emergencyContacts.name))
    .all();

  // The household total comes from the ledger's own family view, not from re-adding the children here:
  // one function owns that arithmetic (§16), and a second copy is how two screens start disagreeing.
  const bal = familyBalance(familyId);

  return {
    familyId: fam.id,
    familyLabel: fam.name,
    addedOn: asDate(fam.createdAt),
    children,
    guardians: gs.map((g) => ({ name: g.name, relation: g.relation, phone: g.phone, email: g.email, emergency: !!g.emergency })),
    contacts,
    owedCents: bal.owedCents,
    creditCents: bal.creditCents,
    monthlyCents: children
      .filter((c) => c.status === 'active')
      .reduce((sum, c) => sum + c.fees.filter((f) => f.cadence === 'monthly').reduce((a, f) => a + f.effectiveCents, 0), 0),
  };
}

/** What this install can actually accept, so the sheet only promises routes that exist. */
export type PayRoutes = {
  card: boolean;
  external: boolean;
  selfRegister: boolean;
  /**
   * Will a parent actually be emailed a receipt? (0.48.0) All three parts have to hold: there is a mail
   * transport, receipts are switched on, and parent mail is not paused. Same honesty rule as the routes
   * above — "you will get a receipt by email" is a promise, and it is the office who gets asked about it
   * when it does not arrive.
   */
  receipts: boolean;
  /**
   * Is the payer covering Stripe's cut? (0.51.0) A route, not a setting, because it belongs to the same
   * honesty rule as the rest: the fee line appears only where there is a card or bank route for it to
   * apply to, so an install that absorbs the fee — or takes no online payments at all — never prints a
   * charge it does not make. An office may re-word that line; it cannot conjure it.
   */
  fee: boolean;
};

export function payRoutes(): PayRoutes {
  const card = stripeReady();
  const external = getExternalPaymentsEnabled();
  return {
    card,
    external,
    selfRegister: getSelfRegistrationEnabled(),
    receipts: mailAvailable() && getParentEmails().receipt && !getParentMailPaused(),
    // Switched on AND somewhere for it to be charged. Passing the fee on with no online route open is a
    // policy with nothing to apply to, and printing it would tell a family about a cost they cannot incur.
    fee: getProcessingFee().enabled && (card || external),
  };
}

/**
 * Render the onboarding sheet for one household. `baseUrl` is the origin the QR points at (the tunnel
 * public URL when set, else the LAN address the request arrived on). Returns null if there is no such
 * household. `routes`/`now` are injectable so tests can pin the configuration and the printed date.
 */
export async function buildFamilySheetHtml(
  familyId: string,
  baseUrl: string,
  routes: PayRoutes = payRoutes(),
  now: Date = new Date(),
): Promise<string | null> {
  const d = collectFamilySheet(familyId);
  if (!d) return null;

  const schoolName = getSchoolName();
  const logo = getSchoolLogo();
  const currency = getCurrency();
  const money = (c: number) => formatMoney(c, currency);
  // Dates the way this masjid writes them (0.47.0). `2019-03-04` on a sheet handed to a parent is a
  // developer's date; the office picks the format once in Settings and every surface follows.
  const day = (iso: string | null | undefined) => formatDate(iso);
  const printedOn = day(asDate(now));
  const accent = getAccentColor();
  const wash = accentWash(accent);
  const contact = getSchoolContact();
  const kids = d.children;
  const firstNames = kids.map((k) => k.fullName.trim().split(/\s+/)[0]).filter(Boolean);
  const namesSentence =
    firstNames.length === 0 ? '' :
    firstNames.length === 1 ? firstNames[0] :
    `${firstNames.slice(0, -1).join(', ')} and ${firstNames[firstNames.length - 1]}`;

  /**
   * The values every configurable sentence can refer to (people/sheetText.ts).
   *
   * ONE set, passed to every box, so an office does not have to learn which line knows about which value.
   * A household with no children yet reads "Your family is now on our system", which is the same sentence
   * the renderer used to build by hand for that case.
   */
  const tags: SheetTags = {
    names: namesSentence || 'Your family',
    // "Your family IS", not "are" — with no children on the record yet the subject is the household.
    is: firstNames.length > 1 ? 'are' : 'is',
    child: firstNames.length === 1 ? 'child' : 'children',
    school: schoolName,
    // The madrasah's donations page, for the parenthetical in the website line. '' when unconfigured, and
    // `renderSheetText` then removes the empty brackets along with it.
    website: donationUrl(contact),
    date: printedOn,
    // The worked example behind the fee line, computed by the function that will charge the card
    // (payments/fees.ts) against the same bill the office's own Settings panel shows. Empty when the
    // madrasah absorbs the fee, which is also when the line carrying it is not printed at all.
    fee: routes.fee ? feeExampleSentence() : '',
  };
  const copy = (key: Parameters<typeof sheetHtml>[0]) => sheetHtml(key, tags);

  const origin = baseUrl.replace(/\/+$/, '');
  // With self-registration off, /family/register refuses the parent — so point the QR at the portal
  // itself and tell them to ask for an invite, rather than printing a code that leads to a wall.
  const qrTarget = routes.selfRegister ? `${origin}/family/register` : `${origin}/family`;
  const qrcode = (await import('qrcode')).default;
  const qrDataUri = await qrcode.toDataURL(qrTarget, { margin: 1, width: 240, errorCorrectionLevel: 'M' });

  const balanceOf = (owed: number, credit: number) =>
    owed > 0 ? `<span class="owed">${esc(money(owed))}</span>`
      : credit > 0 ? `<span class="credit">${esc(money(credit))} ahead</span>`
        : '<span class="muted">—</span>';

  // ── Front: the children ────────────────────────────────────────────────────────
  // Identity and balance in ONE table. Two tables would be tidier in the abstract and cost half a side
  // of paper, which is the constraint that actually matters here.
  const childRows = kids.length
    ? kids
        .map((k) => {
          const age = ageFromDob(k.dob, now);
          // No Student ID column: the ID has its own box above, at four times this size, and printing
          // it twice on a page with a two-side budget buys nothing.
          const born = k.dob ? day(k.dob) : '';
          return `<tr>
        <td><b>${esc(k.fullName)}</b>${k.status === 'withdrawn' ? ' <span class="muted">(withdrawn)</span>' : ''}</td>
        <td>${esc(born ? (age != null ? `${born} (${age})` : born) : '—')}</td>
        <td>${esc(k.className ?? '—')}</td>
        <td class="num">${balanceOf(k.owedCents, k.creditCents)}</td>
      </tr>`;
        })
        .join('')
    : '<tr><td colspan="4" class="muted">No children on this record yet.</td></tr>';

  // Fees, grouped by child. The child's name spans their lines so the eye groups them without needing
  // a separate table per child.
  const feeRows = kids
    .filter((k) => k.fees.length)
    .map((k) =>
      k.fees
        .map((f, i) => `<tr>
        ${i === 0 ? `<td rowspan="${k.fees.length}">${esc(k.fullName)}</td>` : ''}
        <td>${esc(f.name)}${f.note ? ` <span class="muted">(${esc(f.note)})</span>` : ''}</td>
        <td>${esc(CADENCE_LABELS[f.cadence] ?? f.cadence)}</td>
        <td class="num">${esc(money(f.effectiveCents))}${f.overridden ? ' <span class="tag">agreed</span>' : ''}</td>
      </tr>`)
        .join(''),
    )
    .join('');
  const feeTable = feeRows
    ? `<table>
      <thead><tr><th>Child</th><th>Fee</th><th>How often</th><th class="num">Amount</th></tr></thead>
      <tbody>${feeRows}${d.monthlyCents > 0 ? `<tr class="foot"><td colspan="3">Every month, for the family</td><td class="num">${esc(money(d.monthlyCents))}</td></tr>` : ''}</tbody>
    </table>`
    : `<p class="muted">${copy('feesNone')}</p>`;

  const invoiceRows = kids
    .flatMap((k) => k.openInvoices.map((i) => `<tr><td>${esc(k.fullName)}</td><td>${esc(i.label)}</td><td>${esc(day(i.dueDate) || '—')}</td><td class="num">${esc(money(i.balanceCents))}</td></tr>`))
    .join('');

  const familyBalanceLine = d.owedCents > 0
    ? `<span class="owed">${esc(money(d.owedCents))}</span> due`
    : d.creditCents > 0
      ? `<span class="credit">${esc(money(d.creditCents))}</span> paid ahead — this comes off the next bill`
      : '<span class="settled">Nothing due</span>';

  // ── Back: the household, the portal, paying ────────────────────────────────────
  // "Father", not "father" — the column is free text, so the capital is applied at the point of
  // printing rather than by rewriting what an office typed (people/relations.ts).
  const guardianRows = d.guardians.length
    ? d.guardians
        .map((g) => `<tr><td>${esc(g.name)}${g.emergency ? ' <span class="tag">emergency</span>' : ''}</td><td>${esc(relationLabel(g.relation) || '—')}</td><td>${esc(g.phone ?? '—')}</td><td>${esc(g.email ?? '—')}</td></tr>`)
        .join('')
    : '<tr><td colspan="4" class="muted">No parent or guardian details on file — please give these to the office.</td></tr>';

  const contactBlock = d.contacts.length
    ? `<section>
    <h2>Emergency contacts</h2>
    <table><thead><tr><th>Name</th><th>Relation</th><th>Phone</th></tr></thead><tbody>${d.contacts
      .map((c) => `<tr><td>${esc(c.name)}</td><td>${esc(relationLabel(c.relation) || '—')}</td><td>${esc(c.phone ?? '—')}</td></tr>`)
      .join('')}</tbody></table>
  </section>`
    : '';

  /**
   * How to reach the masjid (0.47.0).
   *
   * The sheet ends by telling a parent to "tell the office" four separate times and, until now, never
   * said how. A parent reading this at home with a question about a fee had nothing to act on. Omitted
   * entirely when nothing is configured rather than printed as an empty box.
   */
  /**
   * How to reach the masjid — printed in exactly ONE place, the very bottom, on its own line.
   *
   * It was in the header and repeated in the please-check block as well. Three copies of an address on
   * a two-side sheet is noise, and the sheet's whole constraint is space. The bottom is where a reader
   * looks for it and where it survives being folded.
   */
  const contactFooter = [contact.address, contact.phone, contact.email, contact.website].map((v) => v.trim()).filter(Boolean).join(' · ');

  const ways = ['cash'];
  if (routes.card) ways.push('card');
  if (routes.external) ways.push('the kiosk', 'the madrasah’s website');
  const historyPoint = ways.length > 1
    ? `Every payment you have made, however you made it — ${ways.slice(0, -1).join(', ')} or ${ways[ways.length - 1]} — all in one list`
    : 'Every payment the office has recorded for you, all in one list';

  const portalPoints = [
    'What each child owes, and what you owe altogether',
    'Every bill, broken down line by line — so you can see tuition and, say, a book fee separately',
    historyPoint,
  ];
  // "or bank account" because the portal's payment step offers whatever the masjid's Stripe account has
  // switched on, and a US bank account (ACH) is the one families most often prefer for a fee this size.
  // The app cannot see that configuration from here, so this names both rather than promising only cards
  // to a household that would rather use their bank — the parent sees the real choice on the screen.
  if (routes.card) portalPoints.push('Pay by card or bank account, save it for next time, and set up autopay');
  // Gated on receipts, not on card (0.48.0). It was promising an email that an install with receipts
  // switched off — or with parent mail paused, or no mail at all — was never going to send.
  if (routes.receipts) portalPoints.push('A receipt by email each time a payment is recorded');

  // Every line is the madrasah's own wording now (people/sheetText.ts) — but WHICH lines appear is still
  // decided here, by what the install actually has. An office may re-word the kiosk item; it cannot make
  // one appear on an install with external payments switched off.
  const payItems: string[] = [];
  /**
   * The fee caveat, as an italic tail on each route that can actually charge one (people/sheetText.ts
   * `payFee`). The three online routes get it; the office line deliberately does not, which is how the
   * sheet says "not this one" without spending a sentence on it.
   *
   * The `<em>` is ours rather than the office's markup: the italic is presentation — "this is an aside on
   * the line above" — not part of the wording, and the sheet's own syntax has only `*bold*` on purpose
   * (people/sheetText.ts). The copy itself is escaped by `sheetHtml` exactly as everywhere else.
   */
  const feeNote = routes.fee ? ` <em>${copy('payFee')}</em>` : '';
  if (routes.card) payItems.push(`<li>${copy('payCard')}${feeNote}</li>`);
  if (routes.external) {
    payItems.push(`<li>${copy('payWebsite')}${feeNote}</li>`);
    payItems.push(`<li>${copy('payKiosk')}${feeNote}</li>`);
  }
  // The receipt promise is a second sentence rather than part of the first, so it can be left off when
  // nothing will actually be emailed (routes.receipts) without the office having to maintain two versions
  // of the paragraph.
  payItems.push(`<li>${copy('payOffice')}${routes.receipts ? ` ${copy('payOfficeReceipt')}` : ''}</li>`);

  // The big Student ID box, one per child. Carried over from the per-student sheet deliberately: the ID
  // is the one thing a parent has to type to pay anywhere, so it should be the most legible thing on the
  // page, not a cell in a table.
  //
  // The explanatory line sits ONCE beneath the row rather than inside every box. On a sheet with a hard
  // two-side budget, printing the same sentence five times is waste — and repeated identical prose reads
  // like a fault rather than emphasis.
  const withCodes = kids.filter((k) => k.studentCode);
  const oneId = withCodes.length === 1;
  const portalTail = routes.selfRegister ? ', and to set up your parent portal account' : '';
  const idCardCopy = routes.external
    ? `This is how a payment finds ${oneId ? 'your child' : 'the right child'}. You will need ${oneId ? 'it' : 'one of these'} to pay at the kiosk or on the madrasah’s website${portalTail}.`
    : `This is how a payment finds ${oneId ? 'your child' : 'the right child'} — it is what puts the money on the right record when the office enters it${portalTail}.`;
  const idCards = withCodes.length
    ? `<section>
    <h2>Student ID${oneId ? '' : 's'}</h2>
    <div class="idrow">${withCodes
      .map((k) => `<div class="idcard"><div class="lbl">${esc(k.fullName.trim().split(/\s+/)[0])}</div><div class="code">${esc(k.studentCode!)}</div></div>`)
      .join('')}</div>
    <p class="idcopy">${esc(idCardCopy)}</p>
  </section>`
    : '';

  // The URL under the QR stays structural — it is the target the code encodes, not wording, and the two
  // must never be able to disagree about where a parent is being sent.
  const signupCopy = `${copy(routes.selfRegister ? 'portalSignup' : 'portalInvite')}
       <br /><span class="muted">${esc(qrTarget)}</span>`;

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>Family information — ${esc(d.familyLabel)}</title>
<style>
  /* Sized for ONE DOUBLE-SIDED LETTER SHEET: front is who + what, back is how. The margin and the type
     scale are set together — dropping either loosens the fit enough to push a third side. */
  @page { size: letter; margin: 0.5in; }
  /* --teal is the masjid's own color (Settings → Your school), defaulting to the original teal. Every
     rule, heading and box on this sheet reads from it, so one setting re-colors the whole page.
     Validated as a hex literal before it gets here — this is interpolated into a style block. */
  :root { --ink:#1a1a1a; --teal:${accent}; --wash:${wash}; --line:#cbcbcb; --muted:#666; }
  * { box-sizing: border-box; }
  body { font: 13px/1.45 -apple-system, "Segoe UI", Roboto, Helvetica, Arial, sans-serif; color: var(--ink); margin: 0; padding: 24px; background: #fff; }
  .sheet { max-width: 7.5in; margin: 0 auto; }
  .toolbar { display: flex; justify-content: flex-end; margin-bottom: 12px; }
  .btn { font: inherit; padding: 8px 16px; border: 1px solid var(--teal); background: var(--teal); color: #fff; border-radius: 8px; cursor: pointer; }
  header { border-bottom: 2px solid var(--teal); padding-bottom: 9px; margin-bottom: 12px; }
  /* No family name here on purpose — the school name plus "Family information & how to pay" is the
     heading, and the opening sentence already names the children.
     The printed date sits on the SAME ROW as the brand rather than on one of its own beneath it:
     dropping the family name left that row holding nothing but a right-aligned date, which read as a
     gap under the title. One row closes it and buys back a line of the two-side budget. */
  .brand { display: flex; align-items: center; gap: 12px; }
  .logo { max-height: 46px; max-width: 170px; width: auto; height: auto; }
  h1 { font-size: 19px; color: var(--teal); margin: 0; }
  .sub { color: var(--muted); margin-top: 1px; font-size: 12px; }
  .printed { margin-inline-start: auto; font-size: 11.5px; white-space: nowrap; align-self: flex-end; }
  /* The masjid's own address and number, so "tell the office" is actionable from the kitchen table.
     ONE place only — the foot of the sheet, on its own line. */
  .contactline { margin-top: 4px; }
  .intro { margin: 0 0 10px; }
  /* One box per child, the Student ID set large: it is the single thing a parent has to type to pay
     anywhere, so it is the most legible thing on the sheet. Wraps to a second row rather than shrinking,
     so a big family does not end up with unreadable codes. */
  .idrow { display: flex; flex-wrap: wrap; gap: 8px; }
  .idcard {
    flex: 1 1 auto; min-width: 8.4rem; display: flex; flex-direction: column; gap: 1px;
    padding: 7px 12px; border: 1px solid var(--teal); border-radius: 8px; background: var(--wash);
  }
  .idcard .lbl { font-size: 10.5px; text-transform: uppercase; letter-spacing: 0.06em; color: var(--muted); }
  .idcard .code { font-size: 21px; }
  .idcopy { margin: 7px 0 0; font-size: 12px; color: var(--muted); }
  section { margin-top: 14px; page-break-inside: avoid; }
  h2 { font-size: 11.5px; text-transform: uppercase; letter-spacing: 0.06em; color: var(--muted); margin: 0 0 5px; }
  table { width: 100%; border-collapse: collapse; }
  th, td { text-align: left; padding: 4.5px 6px; border-bottom: 1px solid var(--line); font-size: 12px; vertical-align: top; }
  thead th { font-size: 10px; text-transform: uppercase; letter-spacing: 0.04em; color: var(--muted); }
  td[rowspan] { font-weight: 600; border-bottom: 1px solid var(--line); }
  .num { text-align: right; font-variant-numeric: tabular-nums; white-space: nowrap; }
  .foot td { font-weight: 700; border-bottom: none; }
  .code { font-family: ui-monospace, "SF Mono", Menlo, Consolas, monospace; letter-spacing: 0.1em; font-weight: 700; }
  .muted { color: var(--muted); }
  .tag { font-size: 9px; text-transform: uppercase; letter-spacing: 0.04em; color: var(--teal); border: 1px solid var(--teal); border-radius: 4px; padding: 0 4px; white-space: nowrap; }
  .owed { color: #b42318; font-weight: 700; }
  .credit, .settled { color: var(--teal); font-weight: 700; }
  .balance { margin: 10px 0 0; padding: 8px 12px; border: 1px solid var(--teal); border-radius: 8px; background: var(--wash); font-size: 14px; }
  ul.pay, ul.plain { margin: 0; padding-left: 18px; }
  ul.pay li { margin-bottom: 5px; }
  ul.plain li { margin-bottom: 2px; }
  .signup { display: flex; gap: 14px; align-items: center; margin-top: 10px; padding: 10px; border: 1px dashed var(--teal); border-radius: 8px; page-break-inside: avoid; }
  .signup img { width: 118px; height: 118px; }
  .signup .cap { font-size: 12px; }
  .signup .cap b { display: block; font-size: 13.5px; margin-bottom: 3px; color: var(--ink); }
  .check { margin-top: 14px; padding: 9px 12px; border-left: 3px solid var(--teal); background: #f7f7f7; font-size: 12px; page-break-inside: avoid; }
  footer { margin-top: 16px; color: var(--muted); font-size: 11px; text-align: center; }
  /* The back of the sheet. On screen it is just the next block; on paper it starts side two. */
  .side2 { break-before: page; page-break-before: always; }
  @media print {
    body { padding: 0; font-size: 10.5pt; }
    .toolbar { display: none; }
    .signup { border-color: #999; }
    /* Tinted panels print as white — a solid block of color is what drains a masjid's toner. */
    .balance, .check, .idcard { background: #fff; }
  }
${SHEET_PHONE_CSS}
</style>
</head>
<body>
<div class="sheet">
  <div class="toolbar"><button class="btn" onclick="window.print()">Print</button></div>
  <p class="phone-tip">On a phone, Print opens your phone&rsquo;s own print preview &mdash; from there the share button will email it, send it, or save it as a PDF.</p>
  <header>
    <div class="brand">
      ${logo ? `<img class="logo" src="${esc(logo)}" alt="" />` : ''}
      <div>
        <h1>${esc(schoolName)}</h1>
        <div class="sub">Family information &amp; how to pay</div>
      </div>
      <span class="printed muted">Printed ${esc(printedOn)}</span>
    </div>
  </header>

  <p class="intro">${copy('intro')}</p>

  ${idCards}

  <section>
    <h2>Your ${firstNames.length === 1 ? 'child' : 'children'}</h2>
    <table>
      <thead><tr><th>Name</th><th>Date of birth</th><th>Class</th><th class="num">Owes</th></tr></thead>
      <tbody>${childRows}</tbody>
    </table>
  </section>

  <section>
    <h2>Fees</h2>
    ${feeTable}
    <div class="balance">Your balance right now: ${familyBalanceLine}</div>
  </section>

  ${invoiceRows ? `<section>
    <h2>Bills still open</h2>
    <table><thead><tr><th>Child</th><th>Bill</th><th>Due</th><th class="num">Outstanding</th></tr></thead><tbody>${invoiceRows}</tbody></table>
  </section>` : ''}

  <section class="side2">
    <h2>Parents &amp; guardians we contact</h2>
    <table><thead><tr><th>Name</th><th>Relation</th><th>Phone</th><th>Email</th></tr></thead><tbody>${guardianRows}</tbody></table>
  </section>

  ${contactBlock}

  <section>
    <h2>Your parent portal — one account for the whole family</h2>
    <ul class="plain">${portalPoints.map((p) => `<li>${esc(p)}</li>`).join('')}</ul>
    <div class="signup">
      <img src="${qrDataUri}" alt="Parent portal QR code" />
      <div class="cap">${signupCopy}</div>
    </div>
  </section>

  <section>
    <h2>How to pay</h2>
    <ul class="pay">${payItems.join('')}</ul>
  </section>

  <div class="check">${copy('check')}</div>

  <footer>
    <div>${copy('footer')}</div>
    ${contactFooter ? `<div class="contactline">${esc(contactFooter)}</div>` : ''}
  </footer>
</div>
</body>
</html>`;
}
