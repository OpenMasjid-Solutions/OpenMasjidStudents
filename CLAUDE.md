# CLAUDE.md — OpenMasjidStudents

> This file is the single source of truth for the OpenMasjidStudents project. Read it fully before writing any
> code. When in doubt, follow this document over your own assumptions. If something here is ambiguous, ask
> before guessing.
>
> **Product target, in one line:** self-hosted **tuition & fee management for a madrasa** — students with a
> generated Student ID, per-student fee plans, per-student invoices, a derived ledger, and payments by
> cash/Stripe (parent portal + autopay) **plus the OpenMasjid Donations site and Kiosk** over the Fabric —
> **and, from 0.52.0, the madrasah's own student record: admissions, attendance, marks and report cards.**
>
> **THE v0.35.0 ACADEMICS PIVOT IS REVERSED (0.52.0, Hasan's decision).** For fifteen releases this
> document said there was no attendance, no gradebook and no admissions, and that there "will not be".
> That is no longer the plan: the academic layer is being built back as a first-class domain, in phases,
> starting from 0.52.0. **§4a is the whole of the new scope**, `docs/ADMISSIONS.md`, `docs/ATTENDANCE.md`
> and `docs/ACADEMICS.md` are its specifications, and every section it touches (§5, §9, §12.4, §14, §16,
> §18, §20) has been amended rather than annotated — because a banner is not documentation, which is what
> the 0.48.0 rewrite below was for. **What is specified is not what exists**: §4a marks each phase's
> status, and a phase says "built" only once it has shipped. `docs/*` say the same, at the top of each file.
>
> **This document was rewritten against the code at 0.48.0** (audit of 2026-08-13). It had carried a
> "SCOPE PIVOT" banner since v0.35.0 saying that several sections still described removed academic features
> and no longer applied — a banner is not documentation, so those sections now describe what actually
> exists. §11's wire contract, §12.4's origin policy, §13's payment flows, §14's security invariants and
> §19's release runbook are unchanged in substance; §4, §5, §6, §7, §8, §9, §10, §13.4, §17, §18 and §20 were
> corrected. **The section NUMBERS are load-bearing** — hundreds of code comments cite `§9`, `§12.4`, `§14`
> and the rest — so numbering never changes, only content.
>
> This app depends on two sibling work orders in other repos: **`OpenMasjidOS/docs/FABRIC_APP_LINK_AND_TUNNEL.md`**
> (the Fabric app-to-app broker + Cloudflare uplink) and the `STUDENTS_INTEGRATION.md` briefs in
> **OpenMasjidDonations** and **OpenMasjidKiosk**. §11 is the shared contract all four repos must agree on.
> If the contract changes here, it changes everywhere.

---

## Branching policy

> **Check this before you change anything.** `git branch --show-current` must print **`dev`**. If it
> prints anything else, switch before you edit a single file — do not "just fix this one thing" on
> another branch and sort the branch out afterwards.

The org runs **two update channels**, chosen by an Update Channel toggle in OpenMasjidOS. This repo has
one branch per channel:

| Branch | Channel | `manifest.yaml` `version:` | Image tags CI publishes | Compose `image:` |
| --- | --- | --- | --- | --- |
| **`dev`** | development | `X.Y.Z-dev.N` (prerelease) | `:X.Y.Z-dev.N` + `:dev` + `:dev-<sha>` | `…:X.Y.Z-dev.N` (the exact version) |
| **`main`** | stable | `X.Y.Z` | `:X.Y.Z` + `:latest` | release tag **+ `@sha256:` digest** |

**The rules, and they do not bend:**

1. **All development happens on `dev`** — every feature, fix, experiment, and docs change, in this
   session and every future one. **Never commit to `main`.** Work is committed and pushed to `dev` as
   normal; that needs no permission and should not be asked about.
2. **`main` changes only when Hasan says the words "merge to main"** (or "push to main"). Never merge,
   rebase onto, or cherry-pick into `main` on your own initiative — not for a hotfix, not for a typo,
   not for docs, and not because a fix looks urgent. Urgency is not authorization.
3. **Ask every time, at the end of every turn that pushed to `dev`.** Once an update is on `dev`,
   close the reply by asking whether he wants it pushed to `main` — and then keep working on `dev`
   until he actually says so. A turn that pushed to `dev` and did not ask has not finished. The answer
   is not remembered between updates: one "push to main" releases *that* update and nothing more, and
   the next push to `dev` gets the same question again. Silence, a new task, or an unrelated reply all
   mean **stay on `dev`**; only the explicit words move `main`.
4. **That merge IS the release.** It carries the whole §19 runbook with it: bump the version in all six
   places, merge `dev` into `main` (not a fast-forward — §19 step 3), let CI build, **re-pin the `@sha256`
   digest in `docker-compose.yml`**, tag THAT commit, **publish the GitHub release** (step 6 — a tag is not
   a release, and this is the only account of the version a masjid can actually read), then open a PR
   against **`OpenMasjidAPPS`'s `dev` branch** — never its `main`, which only a catalog maintainer moves.
   Nothing is released until that lands, and until the catalog's `main` carries it you are WAITING, not done
   (step 8).
5. **AND THEN OPEN THE NEXT LINE ON `dev`.** The release is not finished while `dev` still says
   `X.Y.Z-dev.N` of the version that just shipped: `0.51.0-dev.18` sorts BELOW `0.51.0`, because a
   prerelease orders before the release it leads to. The catalog's freshness floor sees that publishing the
   dev entry would offer testers a **downgrade**, so it serves the stable release on the dev channel instead
   and warns on every hourly build — nothing breaks, testers simply stop getting anything new. So merge
   `main` back down and bump to the NEXT minor's first prerelease (after 0.51.0 ships: `0.52.0-dev.1`).
   Display and Companion do this and their dev entries publish normally; Students and Donations did not, and
   both spent a release serving stable to their own testers.
6. **Re-pinning the digest at step 4 is not optional bookkeeping.** `dev`'s compose names a *prerelease*
   tag. Merging that to `main` unchanged would ship a stable release pointing at a dev build's tag.
   `build-image.yml` refuses to publish a `v*` tag whose compose is not digest-pinned, or whose manifest
   version is still a prerelease — so the mistake fails loudly instead of shipping. Do not treat that
   guard as the plan.
7. **Every dev build gets its own version — `X.Y.Z-dev.N`.** `X.Y.Z` is the release being worked toward;
   `N` increments on every dev build you publish. It must **never** equal a stable version. Bumping it is
   part of pushing to `dev`, in the same six places §19 lists, **and in `docker-compose.yml`'s tag**.

**Why the prerelease version is load-bearing, not bookkeeping.** OpenMasjidOS detects an app update by
comparing the catalog's `version` against the installed one (`checkCatalogUpdate` → `isNewerVersion`);
`updateCatalogApp` returns "already up to date" when it is not newer, so `docker compose pull` never
runs. The dev channel was therefore **completely dead** for its first three builds: the dev catalog entry
declared the same version as stable and pointed at `:dev`, a tag that silently moved — so nothing
observable changed between builds, the platform could not notify anyone, and there was nothing to update
to. Distinct versions and immutable per-build tags are the fix. Two consequences worth knowing:

- **`isNewerVersion` is not semver.** It splits on `.` and `parseInt`s each part, so `0-dev` → `0` and
  `-dev.N` becomes a fourth numeric component: `0.46.0-dev.1` → `[0,46,0,1]`. Forward detection is
  correct (`0.45.2 < 0.46.0-dev.1 < 0.46.0-dev.2`), but a prerelease sorts **above** its own final
  release, so `0.46.0-dev.3 → 0.46.0` is *not* detected. A host coming off the dev channel stays put
  until the next patch. Platform-side; do not try to work around it here by inflating versions.
- **Never publish a dev catalog entry before its image exists.** The catalog pins the exact tag, so an
  entry that lands first gives a masjid a pull failure. Push to `dev`, let the build finish, then let the
  catalog pick it up.

**Channel wiring (what makes the dev channel actually a channel):**

- `.github/workflows/build-image.yml` resolves tags from the ref. Both channels publish
  `:<manifest version>`; on `dev` that is the tag the catalog pins, and it is safe **only** because the
  guard enforces that dev's version is always a `-dev.N` prerelease and so can never collide with a
  released stable tag. `:latest` stays main-only.
- The guard also refuses when the **compose tag and the manifest version disagree**, on any service — a
  stale tag would install the previous build while the catalog advertised the new version, which is a lie
  that looks exactly like success.
- Both channels build **multi-arch (amd64 + arm64)**. Masajid run this on Raspberry Pis, and the dev
  channel is where a Pi-only regression should surface.
- `ci.yml` (lint + test + build) runs on `dev` as well as `main`. `dev` is the branch that most needs it.
- The catalog needs **`dev_ref: dev`** alongside the stable `ref:` in this app's `OpenMasjidAPPS/registry.yaml`
  entry. That edit belongs to the catalog repo, not here — and once it is there the dev channel is
  self-serving: `dev_ref` follows this branch and the catalog rebuilds hourly, so **a dev build never needs a
  catalog change**. Only a STABLE release does, and that goes through a PR to the catalog's `dev` (§19 step 7).
- The CHANGELOG is filed under the **release** (`## [0.48.0]`), not per dev build; `version.test.ts`
  checks the base version, so `0.48.0-dev.3` is satisfied by the `0.48.0` heading.
- **The two channels read the SAME entry at different depths** — headlines on stable, everything on dev.
  That is a writing rule, not a build one; see §19's "One changelog, two audiences".

---

## 1. What we are building (one paragraph)

**OpenMasjidStudents** is a self-hosted **tuition & fee management** app **built for madāris** that runs as an
**OpenMasjidOS app**: one Docker container, installed from the App Store, all data on the masjid's own
hardware. It is a **three-role app**: **admins** manage students, households, fee plans and settings
(on the masjid LAN — or from anywhere, opened from the OpenMasjidOS dashboard behind its two-step sign-in,
§12.4); a **finance manager** runs billing (invoices, charges, the ledger, manual payments,
refunds); and **parents** get their own phone-first portal with the family balance and one unified payment
history — **payable by card right in the app (Stripe)**, with **autopay** and saved cards, ordered by the
household. Every student gets an auto-generated **Student ID** (`YUS1234` — first three letters of the first
name + 4 digits); fees are assigned **per student** as **fee plans** (monthly / per-term / one-time) and
billed as **one invoice per student** each period (the parent still sees one combined balance and pays once).
Finance records cash/Zelle/check by hand, and prints **statements**, **household information sheets** and
**per-child invoices** carrying each child's Student ID and a portal-signup QR. Finance and parents work over
the **Cloudflare uplink the OS provides**; the admin surface reaches it only through the OpenMasjidOS
dashboard's single sign-on, never by password. Tuition paid with a
**child's Student ID** through **OpenMasjidDonations** and **OpenMasjidKiosk** flows automatically into the
same ledger over the **OpenMasjidOS Fabric** — this app is the **provider** of the `students/billing`
capability those apps consume. A masjid running more than one program on different calendars (a weekend
maktab beside a full-time hifz school) can define **schools** (0.47.0), which scope the calendar and the
class tree and never the household or the money.

**From 0.52.0 it is also the madrasah's student record.** A child stops being a billing row with a name on
it: the office keeps what a madrasa actually keeps — when they were admitted and why they left, where they
studied before, what languages they speak, the medical facts somebody needs at four in the afternoon — and
a family arrives through a real **admissions** funnel (a public inquiry form, a waitlist, an offer, a
one-time form link) rather than being typed in from a phone call. A **daily register** against a calendar
that knows which days this madrasah actually teaches, a **gradebook** of subjects and assessments, a
running **hifz** record, and a **report card per term** that freezes what it showed. All of it is
admin-only (so LAN, or the platform's two-step SSO from outside — §12.4), all of it is derived rather than stored, and **none of it touches the
ledger, invoicing or the Fabric contract** — the one place money and academics meet is the enrollment fee,
which is raised as an ordinary charge through the charge machinery that already exists. §4a is the scope;
`docs/ADMISSIONS.md`, `docs/ATTENDANCE.md` and `docs/ACADEMICS.md` are the specs.

Think: **"the madrasa's tuition & fee desk — and its student record — in one container the masjid owns, and
payable anywhere: the portal, the kiosk, or the donation site."**

---

## 2. Where this fits (repos and boundaries)

| Repo | Role in this feature |
| --- | --- |
| **`OpenMasjidStudents`** (this repo) | The app: server, all three role UIs, database, direct Stripe payments (portal + autopay + refunds), the **provider** side of the `students/billing` Fabric capability. |
| **`OpenMasjidOS`** | The platform. Fabric core APIs, per-app secret, app-to-app broker, Cloudflare tunnel uplink, HTTPS serving for Stripe apps, transactional email, admin alerts, and (0.50.0) the **WhatsApp gateway + the one paced queue every app shares**. Work orders: `docs/FABRIC_APP_LINK_AND_TUNNEL.md`, `docs/WHATSAPP.md`. |
| **`OpenMasjidAPPS`** | The catalog. This app ships as its own repo + manifest; new manifest keys (`fabric:`, `tunnel:`, `alerts:`, `email:`, `domain:`) must be validated there too. |
| **`OpenMasjidDonations`** | **Consumer** of `students/billing`: its campaign system gains a **`tuition` campaign type** that is *fully managed by this container* — label from `info`, flow is **Student ID** → confirm the name → balance → pay. Brief: `docs/STUDENTS_INTEGRATION.md` there. |
| **`OpenMasjidKiosk`** | **Consumer** of `students/billing`: same **`tuition` campaign type** as a kiosk tile (Stripe Reader M2), same Student ID flow. Brief: `docs/STUDENTS_INTEGRATION.md` there. |

**App identity:** app id **`students`** (compose project `omos-students`, data at `/opt/openmasjid/apps/students/`),
display name **OpenMasjid Students**, repo **`OpenMasjid-Solutions/OpenMasjidStudents`**, image
**`ghcr.io/openmasjid-solutions/openmasjidstudents:<semver>`** (public, multi-arch amd64+arm64; the CI derives
the image name from the repo basename lowercased — no hyphen), category **`admin`**.

**Scope rule:** this app never talks to Donations or Kiosk directly, and they never talk to it directly —
**everything crosses through the OS core's Fabric broker** (§11). The one external system this app *does*
talk to directly is **Stripe** (portal payments, autopay, refunds, reconciliation), using keys fetched over
the Fabric.

**Madrasa-first is a design rule, not decoration:** shipped defaults, wording and printed artifacts are
madrasa-native, every label goes through i18n (Arabic/Urdu-ready), the office can rewrite the sentences on a
parent's sheet in Settings, and — per the org rule — sacred text never appears as decorative chrome.

---

## 3. Licensing — same hard rules as the rest of the org

- License: **AGPL-3.0-only**, with the org **CLA** (dual-licensing) — see `CLA.md`, `CONTRIBUTING.md`, and the
  CLA-assistant workflow, all mirroring `OpenMasjidOS`.
- **Every new file starts with the SPDX header** in its comment syntax — `// SPDX-License-Identifier: AGPL-3.0-only`
  (ts/tsx/js/css), `# …` (yml/sh/Dockerfile), `<!-- … -->` (md/html) — followed by
  `Copyright (C) 2026 OpenMasjid-Solutions`. Never strip an existing header.
- Never copy code from AGPL-incompatible sources — and **never copy QuickSchools' UI text, templates, assets,
  or code**; they are the feature benchmark, nothing more. Re-implement from behavior. Permissive deps
  (MIT/ISC/BSD) are fine. When in doubt, write it yourself.
- **No AI co-author trailers in commits.** Conventional-commit messages (`feat:`, `fix:`, `docs:` …), small
  focused commits.
- Fonts and assets must be license-clean (OFL etc., as done in OpenMasjidDisplay).

---

## 4. Scope

### ✅ In scope (and built)

**People (the billing subjects)**
- Students (**one `fullName` field** — not a first/last pair, since many madrasa names do not split into two
  western halves; DOB optional, status active/withdrawn, notes). **Adding people starts with a STUDENT**
  (`people.studentAdd`) — there is no "add a family" step and nobody is ever asked to NAME a family (0.39.0).
  A household is formed by linking a new child to an existing sibling (`linkToStudentId` when adding,
  `people.familyAddSibling` afterwards — pick the household on screen plus the child to bring into it, which
  MERGES the two households; `studentUnlinkSiblings` undoes it). Its label is DERIVED from the children's
  surnames (`familyLabel`, in `people/household.ts`): one surname → "Ismail family", several → "Farooqi /
  Ismail", sorted so it never depends on who was added first. **Guardians** (name, phone, email, relation)
  attach to the HOUSEHOLD, which is exactly why linking a sibling is what makes the parent details apply to
  them — nothing is copied per student. **Emergency contacts** (flag guardians and/or add extra contacts per
  household). `people/siblingSuggest.ts` proposes households the office never linked.
- **Student IDs**: every student gets an **auto-generated Student ID at registration** — the first three
  letters of their name + 4 digits (`YUS1234`), UNIQUE per install. It is how a parent pays at the Donations
  site / Kiosk and one half of the portal self-registration door. **There is no PIN** (removed v0.39.0): the
  only thing a stranger with someone else's ID can do is pay their tuition, so the compensating controls are
  an on-screen name confirmation plus a hard per-ID lockout, not a shared secret (§11.2, §14).
- **Spreadsheet import** (`people/import.ts`): the office's own .xlsx or CSV, columns mapped on screen,
  guardians and siblings merged from continuation rows, dates read in the configured format, and a preview
  that names every row it would refuse. The web side reads .xlsx with no spreadsheet library (`lib/xlsx.ts`).

**Structure (grouping and the calendar, 0.46.0–0.47.0)**
- **Schools** — the calendar + grouping scope, NOT a tenant (§9). **School years** with terms, a real
  **rollover** (`structure/rollover.ts`) that promotes classes and carries children forward, and
  **courses → classes** as the roster tree. Classes are labels for grouping and bulk fee work; **there is
  still no timetable and none is planned** (§4a), and attendance and the gradebook are being built back
  on top of these same labels rather than beside them. **Rollover overwrites `students.class_id` in place
  and has no undo** — which is exactly why §4a's Phase 3 opens with enrollment history: a register taken
  last term must not be reattributed by next term's rollover.
- `user_schools` optionally restricts a staff account to some schools. **No rows means all schools.**

**Finance (billing — the whole app)**
- **Fee plans**: amount (integer cents), cadence `monthly | per-term | one-time`, **assigned per STUDENT**
  (`student_fees`), with a per-student amount **override** — which is also how a sibling/hardship discount is
  expressed. (The family-level discount was removed in 0.39.0: with one bill per child it had nowhere honest
  to sit.) Writing plans is admin-only; finance reads them (0.42.0).
- **Charge items + charges**: a configurable catalog of one-off things (a book fee, a trip) applied to one
  child or mass-applied to a class or course, each **snapshotting** its label and amount so re-pricing the
  item never rewrites history. A **negative** charge is how a credit, bursary or correction is expressed.
  **A charge is BILLED ON ITS OWN by default** (0.51.0-dev.10, `billChargeNow`) — its own one-line invoice,
  due today, payable immediately — because waiting for the month's run meant the office had to generate
  every child's tuition early or tell the parent to wait. The invoice is keyed `charge-<id>` and NOT the
  month: `invoices` is UNIQUE on (student, period) and generation returns early when one exists, so a
  month-keyed immediate invoice would silently make that student's real tuition run skip them. `canBillAlone`
  is the one place that knows a **credit cannot** be billed alone (it has to reduce something, and alone it
  is an unpayable negative invoice), because both the router and the biller need that answer.
- **Invoices** per STUDENT (generated for a month/term by hand or by the nightly job), line items (one per
  plan, plus each charge), statuses `open | partially_paid | paid | void`, due dates, and a label resolved
  from a remembered template so the month on the bill always matches the period it is filed under.
- **Ledger & balances**: every balance is derived, never stored. A payment belongs to ONE STUDENT and
  auto-allocates to *their* invoices oldest-due-first, **per line**; overpayment stays as **that child's
  credit**, absorbed by their next invoice. A family balance is the sum of its children's, because one adult
  pays for all of them — and one card charge covering several children is recorded as one row per child
  (`billing/ledger.ts` `recordSplit`/`splitAcrossFamily`).
- **Starting mid-year** (`billing/carryIn.ts`, 0.43.0): a madrasah going live in February records what each
  child brings with them ONCE, as real dated ledger rows, and a billing floor stops the months before go-live
  ever being generated on top of it.
- **What a year comes to** (0.51.0-dev.11, `billing/yearTotal.ts`): the question every enrollment opens
  with, answered rather than worked out on a calculator — the monthly plan × the months this madrasah
  actually teaches (never twelve, never the calendar), plus per-term × the terms configured (ZERO when
  none are, because the generator would never bill one), plus a one-time fee only if not already billed,
  all at the per-student override rather than the plan's list price. **It is a QUOTE and writes nothing**:
  a projected year is not a balance, and a family who leaves in March owes March. **The headline runs from
  where THAT student's billing starts to the end of the year**, derived from their earliest month-invoice
  (`billingStartFor`) — the whole-year figure overstates a February joiner by half, and it is the office
  who would correct it in front of a parent. A non-month period (`carry-in`, a stand-alone charge) is not a
  start, a bill from a previous year clamps to this year's first month, and the whole year is still
  reported alongside for the cases where both are asked for.
- **A student joining mid-year can have their FIRST month set** (0.51.0-dev.11, `adjustFirstMonth`).
  `billStudentFrom` already backfilled from a chosen month (0.48.0); the agreed figure for that first
  month is an ADJUSTMENT LINE rather than a rewritten tuition line — honest on paper (tuition at the full
  amount, then a named part-month credit under it), and it keeps ONE place writing money instead of
  teaching the generator a second answer to what a line is worth.
- **The year view** (`billing/yearCells.ts`, 0.42.0): every child × every month of the school year, at a
  glance, printable — which is how an office actually finds who is behind.
- **External payments** arrive over Fabric from Donations and Kiosk (§11); **portal and autopay payments**
  (§13) land in the same ledger. Finance *sees* the channel, Stripe reference, and status without doing
  anything.
- **Manual payments**: channel `cash | check | ach | zelle | other`, amount, date, memo, and optionally the
  exact lines the money was handed over for.
- **Standing payments** (0.51.0-dev.15, `billing/standingPayments.ts`): autopay for money that never
  touches Stripe — a family who hands over cash or sends a transfer every month, set per STUDENT on their
  billing record with a channel and a day. **It records the payment without anybody confirming the money
  arrived**, which was Hasan's explicit choice over a confirm-first queue, so the panel says so plainly and
  the two guards are what keep it from becoming a fiction: **the amount is whatever is OWED that day**
  (never stored — a fixed figure against a smaller bill would mint credit, which the next invoice absorbs
  in silence, compounding unseen), and **`payments.idempotency_key` is `standing:<student>:<period>` and
  UNIQUE**, so a re-run, a restart or a catch-up on the 3rd cannot record a month twice. Runs at 05:00,
  BEFORE autopay (06:00) and the past-due chase (08:00), or a family with a cash arrangement would be
  chased and card-charged for a bill the cash had covered. Skips a withdrawn child, caps at that
  student's own balance so a sibling's arrears are never settled by the wrong record, is stamped
  `recorded_by_name = 'Standing arrangement'` rather than a person, and every row it writes reverses
  through the ordinary `billing.reversePayment` — which is what makes the whole design tolerable.
- **Processing fees** (0.51.0, `payments/fees.ts`): off by default, an office can decide the PAYER covers
  Stripe’s cut rather than the school — $100 owed is charged as $103.30 and the madrasah receives $100.
  Card and bank carry SEPARATE rates and separate switches, because 2.9%+30¢ against 0.8%-capped-at-$5 is
  fifty-five dollars apart on a term bill. **A fee is not tuition and never enters the ledger**: it rides
  on the PaymentIntent (`students_fee_cents`, §11.3) and `netOfIntent` is the ONE place a Stripe amount
  becomes a tuition amount — the three read-back paths (portal confirm, autopay confirm, reconciliation)
  all see the gross, and crediting it would leave a credit that quietly eats next month. Every screen says
  the extra is the card networks’, not the masjid’s; the consumer half is advertised in `info.fee`.
  Surcharging is regulated (debit cards, some states, network caps) so the panel says to check first.
  **DISCLOSED IN THREE PLACES, because each is a different moment** (the third and the shape of the second
  are 0.51.0-dev.7): pay-now itemizes it in front of the payer; the **autopay tab** shows the same three
  lines worked on the household’s balance, since an off-session charge is never watched and that toggle is
  the only chance — and it shows them *before* a method is saved, having previously appeared only once a
  card was on file, which hid it for the whole of setup; and the **printed family sheet** carries a worked
  example plus “cash or a check at the office avoids it”, because the sheet is where a family chooses HOW
  to pay and the portal only speaks once they are already paying. Which rate a saved method attracts is
  `payments/methods.ts` `feeKindOf` — one function for the charge and for the screen describing it, so
  they cannot name different rates; `FEE_EXAMPLE_CENTS` likewise keeps the office’s preview and the
  parent’s sheet on the same bill. See `docs/PAYMENTS.md` §6.
- **The onboarding message** (0.51.0, `people/onboarding.ts`): the one message that explains what any of
  this IS — every other parent message is about an event (a bill exists, money landed) and none of them
  says what a parent portal is or why an unfamiliar number is texting about fees. Sent by an office from
  the Students tab to everyone / a course / a class / picked students, or from one household's record, on
  **both channels**. It **carries no detail on purpose and points at the family sheet**: a Student ID may
  never travel by WhatsApp (§14), fees change while a message does not, and the sheet is handed over in
  person, which is exactly what makes it the right place. Its tag list has no Student ID, balance or card
  in it, which is the enforcement rather than a rule in a document. On WhatsApp it appends **which number
  the madrasah writes from** — a message from an unknown number about a child's fees is indistinguishable
  from a scam — and that line is its own editable box, absent from the email where it would mean nothing.
  Wording is the madrasah's in Settings, previewed per channel against a real household. **Bounded at 50
  households per press with the remainder reported** (the outreach's trade — a burst is how a number gets
  restricted, and silent truncation is the failure this release removed), no per-event switch because it
  is a button not an event, and it still honors both pauses and every opt-out.
- **Refunds** (0.48.0, `payments/refunds.ts`): any transaction, grouped by Stripe PaymentIntent. A card
  payment is refunded at Stripe *and* reversed on the ledger, in that order; cash is reversed on the ledger
  with the screen saying plainly that a person still has to hand the money over. Full refunds only — a
  partial goes back as a credit on the next bill. A carried-forward balance is refused outright. From
  0.54.0 a refund also turns the household's autopay off unless the office unticks it (the bill has just
  re-opened), and refunds or lost disputes made AT STRIPE are found by the daily reconciliation and reversed
  here (`recordStripeReturns`; part of a payment only alerts). See `docs/PAYMENTS.md`.
- **Past due** (0.48.0, `billing/pastDue.ts`): who is behind, on a grace period and a cadence the office
  sets; a reminder to the parent, a digest to the office.
- **Printable documents** (print-CSS HTML, served by `billing/statementRoutes.ts`): the household
  **statement**, the household **information sheet** (`people/onboardingSheet.ts`, with the office's own
  wording), the per-child **invoice** (`billing/invoiceDoc.ts`), and the **Student ID sheet by class**
  (`people/idSheet.ts`). All carry a portal-signup QR where it helps, and all print legibly in black and
  white on a masjid photocopier.
- **Stripe reconciliation** (safety net): daily job + on-demand button for PaymentIntents tagged
  `purpose=students-billing` (§11.4). Also what resolves an autopay run stuck at `pending`.
- Parent-account tools: create/invite guardians, resend invites, send a reset, disable accounts, see autopay
  status per household.

**Parent portal (tunnel-first — the headline)**
- Login lands on **My family**: the kids (with their Student IDs), the family balance, open invoices with the
  lines they are made of, and one unified payment history saying what each payment was FOR (kiosk / donation
  site / portal / autopay / cash).
- **The year at a glance**, the same squares the office sees (0.48.0).
- **Pay now**: pay the full balance, a chosen amount, or specific lines, by card or bank, via **Stripe
  Elements**.
- **Saved methods**: add/remove, and **order them** — first choice, second, third — which is the order
  autopay's retry ladder walks down (0.48.0).
- **Autopay**: per-family toggle — charge the first saved method automatically when invoices come due;
  decline handling with retries + emails; parent can turn it off any time (§13).
- Receipts by email; change your own password.

**Platform integration**
- Fabric **appearance inherit**, **SSO** (`sso: true`, admin — on the LAN, and from outside only from the
  remote dashboard's two-step sign-in, §12), **notifications**, **email**
  (`email: true` — the platform owns the provider and the From address), **alerts** (`alerts:` — declared ids
  the admin can route), **domain** (`domain: true` — we learn our own public URL), and the **provider** side
  of `students/billing` (§11).
- **Cloudflare uplink** (`tunnel: true`): stable public HTTPS URL; used for parent/finance access, QR links
  and emailed invite/reset links. The app is **base-path aware** (`http/basePath.ts`) because the OS forwards
  the full prefix.
- **`https: true`** in the manifest — the parent portal embeds Stripe Elements, which requires a secure context.
- **Email alerts (0.44.0)**: admin Settings decides both halves — which emails PARENTS get (receipts,
  card-declined notices, past-due reminders; invites and resets always send), and **which addresses at the
  masjid** get told when something needs a person. A recipient is an address, not an account. See §9's alert
  rule for why this does not go through the platform's alert channel alone.
- **WhatsApp (0.50.0, `whatsapp: true`)** — **seven** parent messages and the same staff alerts, on the
  channel families actually read, through the masjid's own self-hosted OpenWA gateway. Every one of the
  seven exists on EMAIL too, with its own switch on each channel: `invoice-ready`, `receipt`, `past-due`,
  `autopay-upcoming`, `autopay-failed`, `card-expiring`, `payment-refunded`. **The platform owns
  the connection AND the single paced queue every app shares**, which is the entire defense for a number
  WhatsApp does not officially permit; this app never goes near a gateway and never designs for volume.
  Off by default, **paused by default**, every event off, with a **test student** whose household gets
  through the pause so a real message can be tried on one family. Parents opt out from their own portal;
  staff opt IN with a number and the alerts they want. One outreach button asks the households with no
  email address for one. Nothing auth-critical ever goes this way. Full doctrine: `docs/WHATSAPP.md`.
- **A master parent-mail pause**, for an install being set up or a mistake about to become 200 emails —
  and a second, independent one for WhatsApp, which starts ON (§9).
- **Installable on a phone** (0.48.0): a served web manifest carrying the masjid's own name and logo, an
  `apple-touch-icon` route for iOS, a deliberately near-empty service worker, and an install pop-up on every
  signed-in surface.
- **Audit log** on every sensitive write: fee assignment, invoices, payments, reversals, refunds, autopay
  changes, role/user changes — who, when, what.
- **Access-origin policy**: `admin` works on the masjid LAN, and from outside **only through OpenMasjidOS
  single sign-on** — opened from the platform's remote dashboard, behind its two-step sign-in — never by
  the admin's password; `finance` and `parent` work on LAN **and** over the Cloudflare uplink (§12.4 —
  hard constraint).
- **A snapshot of the database every 30 minutes** (`db/snapshot.ts`), because the platform tars a live volume.
- i18n (i18next) + RTL-safe layouts; light/dark via Fabric appearance; `prefers-reduced-motion`.

### 🚧 4a. In scope, specified, being built — THE ACADEMIC LAYER (0.52.0 →)

**This reverses the v0.35.0 pivot, on Hasan's decision, and it is a reversal rather than an addition** —
the sentences it contradicts were assertions about the future ("there will not be"), repeated as code
comments citing §4 in `db/schema.ts`, `trpc/structure.ts` and `routes/admin/Structure.tsx`. Those comments
are corrected as each phase lands, not left to read as a ban on the thing beside them.

**What is NOT reversed, and is still out:** the **timetable**. Attendance is therefore a *daily register*
against named sessions, not a period-by-period grid, and that distinction is what keeps Phase 3 small.
Also still out: merit, the comment bank, transcripts, the Report Creator, **custom (user-defined) student
fields**, **file uploads of any kind**, and a **teacher or student LOGIN**. See the ❌ list below, which
now states each of those as its own line so nobody has to infer it from a paragraph.

**Every phase ships on its own and leaves the app fully working.** Do not start a phase until the one
before it is merged and green. **Status is per phase and this table is the honest record of it** — a
phase reads "built" only when it has shipped, and until then this section describes a plan:

| Phase | What | Status |
| --- | --- | :-- |
| **0** | Foundations: these amendments; the migration-journal guard; `charges.source_key`; the CSV round-trip fix | **BUILT** *(0.52.0-dev.2)* |
| **1** | The student record — real fields, a screen to edit them on, the field registry, Settings tabs, import | **BUILT** *(0.52.0-dev.4)* |
| **2** | Admissions — inquiry → waitlist → offer → admission → re-admission (`docs/ADMISSIONS.md`) | **BUILT** *(0.52.0-dev.9)* |
| **3** | Attendance — enrollment history, the calendar, the daily register (`docs/ATTENDANCE.md`) | **specified** |
| **4** | Academics — subjects, teachers, assessments, marks, hifz (`docs/ACADEMICS.md`) | **specified** |
| **5** | Report cards — grading scheme, draft → finalized, the frozen snapshot (`docs/ACADEMICS.md`) | **specified** |

**Phase 0 — foundations.** Invisible to a masjid and it gates everything else. These amendments; a
**migration-journal guard test** (`_journal.json` strictly increasing, every file present, every file
listed) because Drizzle compares only `created_at` against the newest applied row and the `when` values
have been hand-typed since 0032 — a migration whose `when` is not strictly greater applies perfectly on a
fresh database and is **skipped forever on a live one**, with the app booting, reporting success, and
failing at runtime on a missing table; the **`charges.source_key` natural key** (§9); and the CSV
`escapeCell` round-trip fix (a `+44…` phone and a negative amount come back mangled once the export is
re-imported, because the formula-injection prefix is applied on the way out and not stripped on the way
back in).

**Phase 1 — a real student record.** Today a student is a name, a Student ID, an optional DOB and a
status: a billing record, not a student record. Adding to it:

On the CHILD:
- **date of admission**, **date of withdrawal**, and a **withdrawal reason**;
- **prior schooling / madrasa attended**, and **prior hifz progress on arrival**;
- **medical notes, allergies, emergency medical consent** — the §14 amendment, and the conditions on it
  are in §14, not here.

On the **HOUSEHOLD** — **address**, **languages spoken**, **nationality**. They were on the child for
one release and moved on Hasan's correction (0.52.0-dev.4, migration 0043): a family shares all three,
so per-child meant three copies that drift and an office correcting an address had to remember how many
children were on the record. It is the rule guardians, phones and emails have always followed (§9), and
it is what makes linking a sibling share them. `people/fields.ts` carries a `scope` per field, and a
household field submitted to the student procedure is REFUSED rather than written into the wrong table.
**They are shown and edited on the HOUSEHOLD record and nowhere else** (0.52.0-dev.5). They were briefly
rendered on a child's record too, which put one value on three screens for a family of three — the same
duplication the move existed to end. `people.studentGet` therefore returns the household's id and name
and nothing more, so the screen could not render one even if somebody added the markup.

Plus **office notes with an author and a timestamp** (the existing free-text `students.notes` was
written by two paths and rendered by none — this replaces it with something that has a reader). They
**cannot be edited**, so a correction is another note and nobody's record of a conversation is quietly
rewritten; they **can be deleted**, admin-only and audited, which the first cut did not allow and Hasan
asked for — a note typed onto the wrong child could otherwise only ever be added to. The audit row
keeps the author, the time and the length, **never the body**, or deleting it would be pointless.

**No photo.** It was in the original brief and Hasan removed it (0.52.0). It would have created the
first upload path in the app's history — against a §14 attachment rule that does not exist, past a
1 MiB JSON body cap and no multipart plugin, and either as minors' faces inside the DB that the 30-minute
snapshot copies or as files on `/data` that the snapshot does **not** copy. Neither was free, and the
feature was not worth either.

**Every one of these fields can be disabled in Settings**, through a **server-owned field registry**
filtered against an allow-list on read — the `YEAR_VIEW_COLUMNS` pattern, whose own comment gives the
reason ("so a stale/hand-edited row can never widen what is exposed"). That is a fixed catalog with
switches, **not** user-defined custom fields, which stay out. Settings has the
same section list OpenMasjidOS has (`.settings-layout`, 0.54.0) — this app has no react-router at all, so
it is the same shape and not the same code. **Six sections, and six pages in the rail, are the most either
may have** (on a phone, five along the bottom and Settings in the ⋯ menu): a section with several parts gets a switch at the top of it (`SubTabs`), and so does Classes,
which holds the year view and Structure; `lib/adminPath.ts` keeps the old tab names working as addresses.
Staff lives in Settings → Team & access. A visited section stays mounted, so leaving it does not lose a
half-typed change. **Rarely used and technical options go under Advanced, and a warning about money,
autopay or privacy always sits in plain view beside its switch, wherever that switch is.**

**The screen is the work.** `studentUpdate` had exactly **one** call site in the entire web app (the
withdraw toggle) and `students.notes` was written by two paths and rendered by none. Phase 1 is
therefore "build the student record screen that does not exist", and twelve more write-only columns is
the failure mode it has to avoid. **Import** extends the existing pattern: download a template
**pre-filled with the install's current data** plus the new columns, edit, re-upload. That needs an
**.xlsx writer** — and no library: `lib/xlsx.ts` already reads, and a minimal STORE-only ZIP emitter is
~120–160 lines with no compression, no `sharedStrings.xml` and no `styles.xml` (§7 — "Ask before adding
heavy dependencies", and a working ZIP writer already exists in this repo's own `xlsx.test.ts`).

> **THE UPDATE PATH, AND THE FIVE RULES THAT MAKE IT SAFE** (0.52.0-dev.4). An office can export the
> roster **with its data in it** (`people.importExport`), fill in the blanks in Excel, and upload it
> back. That workflow is only safe because of these, and the obvious implementation gets each one
> wrong at the cost of a whole roster:
>
> 1. **The Student ID column is the identity.** A row with one is a change to that child; a row
>    without one is a new child. **Never matched by name** — a madrasah really does enrol two children
>    called Muhammad Ali.
> 2. **An ID matching nothing is an ERROR, never a silent create.** A typo would otherwise mint a
>    second record for a child already on the roster, which is the outcome an office cannot see.
> 3. **An empty cell LEAVES THE FIELD ALONE.** The sheet is mostly blanks being filled in; empty
>    meaning "set to nothing" would wipe a field per untouched column. `(clear)` empties one on purpose.
> 4. **Only what CHANGED is written**, so `updated_at` still means something and the trail is not one
>    row per child per import. A row that matches the record exactly produces no write at all.
> 5. **Money and people are not touched.** Repeating the exported fee plan, amount or guardian is
>    silent; trying to CHANGE one is refused with a sentence saying where to change it instead. Bulk
>    editing what a family pays, past a preview nobody reads line by line, is how a hundred households
>    get the wrong bill.
>
> The preview counts new against changed and lists **every field it would change, from → to**, because
> nobody proof-reads three hundred rows of unchanged values. The switch is off by default and explicit:
> "I am uploading the sheet I exported" and "I am adding this year's intake" look identical in a file.

**Phase 2 — admissions.** Full spec in `docs/ADMISSIONS.md`. The headline rules: an **inquiry is not a
student and not a household**, it never mints a Student ID, and the ID is minted at **conversion** and
nowhere else; the pipeline's **state is stored truth**, never derived from the presence of other records;
the **public inquiry form is the only new unauthenticated write surface in the whole project and stays
that way** (§14); admission and re-admission links **reuse the existing hashed one-time token
machinery**; conversion and enrollment-fee raising are **idempotent**; and the **enrollment fee is an
ordinary charge** through the existing charge procedures — admissions opens no new path into the ledger.

> **BUILT, across three dev builds (0.52.0-dev.7 to -dev.9).** It shipped in halves because each one
> stands on its own: a masjid could put the form on their website and work the pipeline from the desk
> before conversion existed, and admit children before re-admission did.
>
> **Built:** all four tables and the two `school_years` fee columns (migration 0044, verified against
> a live database holding students, invoices, payments and charges); the **public form** —
> `/public/inquiry`, its embed page and its one-line snippet, in `admissions/publicRoutes.ts`, with
> every §14 control written into the handler because there are no Fastify hooks in this repo; the
> **pipeline** (`admissions/transition.ts`, the ONE writer of a state, of `inquiry_events` and of the
> audit row); the **desk** (`trpc/admissions.ts`, admin-only — the LAN, or the platform's two-step SSO
> from outside, §12.4 — plus the Admissions screen and the Settings tab); the `admissions-inquiry` alert; the limiter hardening the
> phase depended on, which shipped a build earlier as the security fix it also was (dev.6); and — from
> **0.52.0-dev.8** — **conversion** (`admissions/convert.ts`, `admissions/fees.ts`), which is what
> makes the funnel produce a child.
>
> Conversion moved `createStudentRow` out of `trpc/people.ts` into **`people/create.ts`**, unchanged.
> It was module-private inside a router, and §4 step 2 requires an inquiry to become a student
> "through the existing people write path, which is what mints the Student ID" — so the choice was to
> lift it or to write a second thing that mints an ID its own way, and only one of those is allowed
> (§16). Every path that creates a child now comes through that file.
>
> **dev.9** added §5, **re-admission** (`admissions/readmission.ts`): opening a year for a cohort
> through the SAME `structure/audience.ts` mass fee apply and the onboarding send use — which is also
> what enforces "withdrawn students are excluded", since that resolver returns active students only;
> a one-time link per family through the extracted `auth/tokens.ts`; a submission stored INERT as a
> proposal; and an approval that writes **only the fields that changed and the office accepted**.
>
> That extraction is worth naming: `auth/tokens.ts` is now the one place a link token is minted and
> hashed, and invites and password resets were repointed at it in the same commit. There were three
> copies of "randomBytes, then sha256, then an expiry" and the fourth was about to be written — which
> is three places to get single-use wrong on surfaces reachable from the internet (§16).
>
> **THE PIPELINE WAS CUT FROM SEVEN STATES TO FOUR IN 0.52.0-dev.11, ON HASAN'S INSTRUCTION** — "there
> are so many tags, unnecessary tags… all we need is put them on waitlist or decline or move to
> admission." `reviewing` and `offered` described a conversation the app never witnesses (a phone
> call, an interview), so they were either forgotten — and the board lied — or maintained as
> bookkeeping for their own sake; a pipeline that asks to be groomed stops being used and the office
> goes back to a notebook. `withdrawn` and `declined` were two words for one outcome. What is left is
> `new` (which draws NO tag, because labelling the ordinary case is what made the board noisy),
> `waitlisted`, `admission`, `declined` and `admitted`. Migration 0045 maps the old rows and
> deliberately does not rewrite `inquiry_events` — the trail records what happened, not a later
> vocabulary.
>
> `admitted` is reachable from every live state, not only through `admission`, because a family
> admitted the morning they walked in would otherwise need actions that record steps nobody took. The
> invariant is untouched — `admitted` still means a student EXISTS, and only `markAdmitted`, inside
> conversion's transaction, can apply it.
>
> **THE ADMISSION FORM LANDED IN 0.52.0-dev.12** (`admissions/admissionForm.ts`, §3a of the spec) —
> the thing "start an admission" was always meant to produce. A one-time token link, opened by the
> family on their phone, PRE-FILLED from what they already said on the inquiry (Hasan asked for that
> directly), asking whatever the Phase 1 field registry has switched on rather than a second list of
> its own. What comes back is stored inert on the inquiry and is a **proposal** until an admin
> approves it, at which point conversion writes it — child fields to the child, household fields to
> the household, and the guardian to the household as guardians always go. The office can strike any
> single answer off before approving, and the **admission date is stamped as today** rather than
> asked for.
>
> **`admittedOn` is the school's own today** (0.54.0), like every other date this app stamps. It was the
> UTC day until then, for the whole app at once, and was fixed the same way: `settings/dates.ts`
> `localDay` is the one answer to "what day is it?" (§9).
>
> **ADMISSIONS FOLLOW THE SCHOOL FROM 0.52.0-dev.16**, which is Hasan's answer to "how are we going
> to handle admissions to multiple schools… someone at the global level would select who manages
> this… it would notify the person in charge of that specific school". `user_schools` already said
> it — **no rows means all schools** (§9) — so an unrestricted admin IS the global level and a
> restricted one is the school's own person; what was missing is that admissions ignored the
> restriction entirely. Now: a restricted account sees only its schools' inquiries **and never an
> unassigned one** (routing is the global level's job, and showing an unrouted family to one school
> invites two schools to work it), the counts are scoped with the list, every per-inquiry procedure
> re-checks, and the refusal is **NOT_FOUND rather than FORBIDDEN** because telling a school that an
> inquiry exists elsewhere is itself a fact about another school's roster. Assigning one raises the
> `admissions-inquiry` alert so the handover is an event rather than a silent change to a row.
>
> **AND IT BROKE A WORKING INSTALL, WHICH IS RECORDED HERE RATHER THAN QUIETLY FIXED** (0.52.0-dev.17).
> Two faults from dev.16 met and stopped admissions entirely — Hasan: "I can't submit an inquiry
> anymore neither can I add one manually."
>
> 1. **The PUBLIC form's required-field list was applied to the OFFICE's own manual entry.** Those
>    settings describe what a stranger must give a madrasah before it will look at them; the office
>    typing up a phone call is not a stranger, may genuinely not have a date of birth, and its form
>    does not even render the boxes the public one does. A madrasah that ticked one could no longer
>    add an inquiry at all, and was told the reason was a missing name it had supplied.
>    `storeInquiry` now passes the required list only when `source === 'public'`.
> 2. **An inquiry was born INVISIBLE to the person who typed it.** A restricted admin sees only their
>    schools' inquiries and never an unassigned one — and `officeAdd` stored one with no school, so
>    it vanished the instant they saved it. That is the worst shape a bug can take: a success
>    message and no row. Two fixes, because there are two doors: a restricted adder's own school
>    fills in when they named none (with one school they can mean nothing else), and a
>    **single-school install assigns its only school automatically**, so the wall cannot bite the
>    masajid who have nothing to route between. With two schools it still declines to guess — routing
>    a family to the wrong program is worse than leaving it for the global level.
>
> The lesson worth carrying: a WALL added to a read path has to be walked with the WRITE paths that
> feed it. Both faults were "the new rule is right and the thing that creates rows never heard about
> it."
>
> **A bug this found, in the code that shipped in dev.12 and dev.13:** the router read `ctx.user?.id`,
> which does not exist — the context carries `ctx.session.userId`. It typechecked and was silently
> null, so every admission and kiosk link recorded no creator. The scoping tests are what caught it.
>
> **The tablet's link is the LAN address, not the tunnel one** (dev.16, Hasan). Tablet mode refuses
> the tunnel by default, so `portalBase()` would have handed an office a link guaranteed not to open
> on the device it was for. It is built from the host the minting admin reached us by — the LAN address
> when they are at the masjid. **An admin who starts tablet mode from outside** (the platform's SSO,
> §12.4, from 0.52.0-dev.20) **gets the public address instead**, which a tablet opens only where the
> office has opted into tablet mode over the tunnel.
>
> **STARTING A YEAR IS ONE FLOW FROM 0.52.0-dev.15**, on Hasan's instruction ("I want the readmission
> stuff to move to when starting a new year… there should be a prompt asking for how much the
> admission fee is this time around"). Opening a year, setting what it costs to join, and asking
> three hundred families whether they are returning were three procedures on three screens in two
> sections, none of which mentioned the others — and the failure was SILENT: the year opens, nobody
> is asked, and the first anybody notices is September with no roster. `StartYear.tsx` walks the
> three in order and calls the same procedures it always did, because a wizard with its own write
> path would be a second answer to what a school year is (§16). The fees are **pre-filled from the
> most recent year that named one**, so the question is "still the same?" rather than "what is it?",
> and **blank means no fee**, which is what most madāris charge. Asking the families is its own
> press and is skippable — an office opening next year's calendar in March to plan terms must not
> discover they have just started re-enrollment.
>
> **THE EMBEDDABLE WIDGET RENDERS INTO THE HOST PAGE FROM 0.52.0-dev.14**, on Hasan's brief ("make
> it like the quickschools form where it blends in with the website perfectly"). It injected an
> IFRAME before, which is why it never blended — a separate document with its own stylesheet is a
> rectangle of our design on somebody else's page. It now builds real DOM with `createElement` and
> sets almost no styles, so it inherits the site's own fonts and form styling. **`innerHTML` is
> forbidden there and a test asserts it**: this is the one piece of this app that runs inside
> somebody else's document, and an escaping mistake would be an XSS on the MASJID's website rather
> than on ours. The cross-origin POST that follows is permitted by **the embed-origin allowlist an
> office already keeps** — the same list, the same validator, echoed per-origin and never `*`, with
> no credentials — and the header is written BEFORE the gates so a dropped submission and a stored
> one still cannot be told apart (§14).
>
> **TABLET MODE LANDED IN 0.52.0-dev.13.** An admin starts it from Settings, which mints a
> **device token** — hashed, expiring after a working day, listed and revocable — and the tablet
> carries that rather than an admin session. It is **LAN-only unless an office opts in** (Hasan), and
> the picker hands the page a child's NAME and id and nothing else, because whoever is holding the
> tablet is not necessarily the family whose turn it is. A walk-in with no inquiry is typed in by the
> office first: letting a tablet mint records would make it a surface that creates rather than one
> that proposes.
>
> **A DECLINED INQUIRY CAN NOW BE REOPENED, AND ANY INQUIRY CAN BE DELETED FOR GOOD**
> (`admissions.remove`, 0.52.0-dev.11). The old rule retained every refusal forever, on the argument
> that "did we ever hear from them?" needs an answer. That holds for a real family and for nothing
> else, and a public form collects the rest — the test submission made while setting the widget up,
> the abuse, the duplicate from a parent who pressed the button twice. An office that cannot clear
> those stops opening the board. It is **admin-only**, **refused on `admitted`** (that row is the
> provenance of a child on the roster, and erasing an inquiry is not a way to unpick an admission),
> and **the audit row is written FIRST** carrying the child's and the parent's names, the state and
> the date — but never the message body, which is the part that could be abuse and the part §14 keeps
> out of anything outliving the record. The trail and any outstanding form link cascade with it.

**Phase 3 — attendance.** Full spec in `docs/ATTENDANCE.md`. It opens with **enrollment history**, which
is a schema reversal (`enrollments`, recorded in `docs/DATA_MODEL.md` as deliberately not re-created) and
is what makes "the roster on that date" answerable: a child admitted in November was not absent in
October. **That history cannot be backfilled** — every class-change audit row records the new value or a
count, never the old one — so **history begins the day the table ships**, and a term that predates it
reports "no roster history" rather than a number. Then the **calendar** (teaching weekdays + closure days
that move with the lunar calendar and are editable at short notice), then named **sessions**, then the
register itself: `present | absent | late | excused`, with **excused a distinct state and not a flag**,
and a **`registers` row asserting the register was taken** — because otherwise a class nobody marked and
a class where everyone was present are the same thing in the database.

**Phase 4 — academics.** Full spec in `docs/ACADEMICS.md`. Subjects (graded / pass-fail / narrative),
**teachers as a RECORD and not a login**, teaching assignments scoped to a year, assessments with integer
**basis-point weights**, marks as **integer points with a maximum** where `absent` and `excused` are
neither zero nor each other, and **hifz as a running record** rather than a score out of ten.

**Phase 5 — report cards.** One **grading scheme per install**, versioned so reprinting last year's card
applies last year's bands; **draft → finalized**, where finalizing writes a **structured snapshot that
current templates re-render** (freezing rendered HTML would pin the design system into a database row and
break §15's re-sync, RTL and theme fixes); printable HTML with a print stylesheet, **no PDF toolchain**;
and a **parent route and predicate of its own** — widening `canServeStatement` would widen it for the
class Student ID sheet too, which is the whole install rather than one household.

**Invariants that bind the whole layer** (each is enforced where its rule lives, not here):
derived-never-stored for rates, averages and grades exactly as for balances (§9); append-only audit with
**before → after** on every sensitive write (§14); **the admin PASSWORD stays network-only** at login and
at session use, so from outside all of this is reached only through the platform's two-step SSO, and the
origin policy does not bend further for convenience (§12.4); role checks
server-side on every procedure, with **finance reaching no academic, admissions or medical record** and a
parent reaching only their own children (§5); **no PII in logs**, and nothing submitted through the public
form in a log line either (§14); every string through i18next, RTL-aware, light and dark, §15 parity; and
**nothing in this layer may touch the ledger, invoicing or the Fabric contract** (§11).

### ❌ Out of scope — do not build these

- **Timetables.** Attendance is a daily register against named sessions (§4a Phase 3). Sessions have a
  name and an order — **not times, subjects or teachers**. That is the line, and it is what keeps
  attendance from becoming a scheduling product.
- **A teacher or student LOGIN, and any teacher/student ROLE.** The three roles stay `admin`, `finance`,
  `parent` (§5). A teacher **record** you assign is in scope (§4a Phase 4); a teacher who signs in is
  not. `docs/ATTENDANCE.md` §3.4 records what the minimum shape of that login would be later, so the
  model built now does not make it awkward — that note is a design constraint, not a plan to build it.
- **Merit, the comment bank, transcripts, and the Report Creator.** A per-subject and a head-of-madrasah
  comment are in (§4a Phase 5); a reusable bank of canned comments is not. An annual cumulative view is
  in; transcripts are not.
- **Custom (user-defined) student fields.** The field set is fixed in code and **toggleable** in
  Settings through a server-owned registry (§4a Phase 1). A masjid adding its own columns is a different
  product with a different validation, import, export and privacy story.
- **File uploads of any kind** — student photos, documents-on-file at admission (birth certificates,
  immunisation records, prior transcripts), and payment-proof attachments. There is no upload path, no
  multipart plugin, a 1 MiB JSON body cap, and the 30-minute snapshot copies **only the database**, so
  anything on `/data` that is not the DB falls outside the one restorable copy §14 promises. **If files
  ever come back, the first commit writes §14's attachment rules** — which now exist to be cited (they
  did not when this bullet first pointed at them).
- **Stripe Billing subscriptions/invoices.** Autopay is saved-method + off-session PaymentIntents driven by
  **our** scheduler and **our** invoices (§13.3). Our ledger is the source of truth; never mirror it into
  Stripe objects.
- **Card-present hardware** in this app (that's Kiosk's job); wallets beyond what Elements gives for free.
- **Our own SMTP.** Mail goes through the platform (`email: true`). A standalone install sends nothing and
  degrades to copy/print links — that is a supported mode, not a bug.
- Parent-initiated data edits (changes go through the office); push notifications. **Except**: an
  admission or re-admission form submitted by a family through a one-time token link (§4a Phase 2), which
  is not an edit — it lands as a **proposal the office reviews as a diff** before anything is written.
- Multi-tenant anything (one install = one masjid — and see §9 on why `schools` is not that); payroll, staff
  HR, zakat handling; a public REST API beyond §11.

### 🔭 Later (deferred by decision — design for, don't implement)

Partial refunds through the ledger (credits are the answer today); ACH autopay; TOTP 2FA for staff;
completing micro-deposit verification for saved bank accounts.

From the academic layer (§4a), three more — each deferred with a reason, not merely unbuilt: **a reader
for `audit_log`**, which §5 records as a real gap and which would remove most of the reason §9 lets a
domain history duplicate a facet of it; **a teacher-facing register**, which is small *provided* Phase 4's
teaching assignments exist and whose minimum shape is written down in `docs/ATTENDANCE.md` §3.4 precisely
so the model built now does not preclude it; and **transcripts**, for which Phase 5's annual cumulative
view is the foundation. Design around all three; build none of them.

---

## 5. Roles, permissions, and origin policy (hard constraints — enforce server-side)

Three roles: **`admin`**, **`finance`**, **`parent`**. Every tRPC procedure declares a required role **and**
allowed origin; checks live in middleware (`trpc/trpc.ts`), never only in the UI. Parents are scoped to
**their own linked households** — enforced in queries (`trpc/familyAccess.ts`), not UI filters. A staff
account may additionally be restricted to certain **schools**, which narrows a view and never widens a role.

**Origin policy (Hasan's rule):**

| Role | LAN | Cloudflare tunnel |
| --- | :-: | :-: |
| `admin` | ✅ | ✅ **only through OpenMasjidOS SSO** (opened from the remote dashboard) — ❌ password login, password reset and any password- or LAN-made session |
| `finance` | ✅ | ✅ |
| `parent` | ✅ | ✅ |
| *(login / invite / reset / register pages)* | ✅ | ✅ *(§14 rate limits)* |
| *(admission / re-admission token links)* | ✅ | ✅ *(one-time hashed token, §4a Phase 2)* |
| *(the admission form in TABLET mode)* | ✅ | ❌ **refused unless an office opts in** — see below |
| *(`/public/inquiry*` — the embeddable form)* | ✅ | ✅ **unauthenticated, by design — §14** |
| *(`/fabric/*`)* | ✅ | ❌ **404 outright** |

**THE ADMISSION FORM HAS TWO DOORS AND THEY GET DIFFERENT POLICIES, WHICH IS A DECISION AND NOT AN
OVERSIGHT** (0.52.0-dev.12, Hasan: "I'm thinking it'll be a local only URL so you don't access it
publicly and only on the network… then you can enable remote access").

- **The link sent to a family** works wherever that family is, because a parent filling it in on their
  phone is the whole point of it. One-time, hashed, expiring, `auth/tokens.ts` like every other.
- **Tablet mode** — the form standing open on a device in the waiting room, the way a doctor's office
  hands you a clipboard — is **LAN-only by default**, refused over the tunnel, with an explicit opt-in
  for an office that needs otherwise. A form standing open on a shared device is a different risk from
  a link addressed to one family, and the network is the control that replaces the addressing.

**AND TABLET MODE IS STILL TOKEN-GATED, SO §14'S "THE PUBLIC INQUIRY FORM IS THE ONLY UNAUTHENTICATED
WRITE SURFACE" IS UNTOUCHED.** An admin starts it from inside the app, which mints a **device token** —
hashed, expiring, listed and revocable in Settings — and the tablet carries that, not an admin
session. What the token buys is deliberately tiny: the names of families with a live inquiry, and the
right to submit one admission form against one of them. No roster, no money, no settings, and no way
back into the app. Handing a parent a tablet that holds an admin session would be the obvious
implementation and the wrong one — they can navigate, and the whole directory is behind the back
button.

**THE ADMIN FROM OUTSIDE IS THE PLATFORM'S TWO-STEP SIGN-IN OR NOBODY** (0.52.0-dev.20, Hasan: "remote
access should allow actual full remote access"). OpenMasjidOS now manages a masjid from outside — its remote
dashboard sits behind the admin's password AND a second factor, and its Open button gives this app a per-app
access token that the platform's ingress forwards to us only while that remote session is valid. A request
carrying it is the platform vouching for the admin on that very request, so it admits an admin over the
tunnel (`auth/sessions.ts` `sessionFromRequest`, `security/origin.ts` `roleAllowedFromOrigin`); nothing
else does. The admin PASSWORD is still never checked from outside (a decoy verify, no oracle), first-run
setup is still LAN-only, an admin's password is never reset by emailed link (it could only open through the
internet), and an admin cookie made on the LAN is still inert over the tunnel. Full detail in §12.4;
`test/remoteAdmin.test.ts` and `test/adminReset.test.ts` pin it.

**The whole academic layer is admin-only**, at login and at session use — the LAN, or the platform's
two-step SSO from outside, as above — and that is not being weakened further to make admissions or mark
entry more convenient (§4a). That includes the medical fields: an admin opened from the remote dashboard
reads them as on the LAN. One consequence is worth
building for rather than explaining repeatedly: `cf-ray` short-circuits **before** the client IP is
examined, so a phone on the masjid Wi-Fi is still `tunnel` if it reached the app by the bookmarked public
URL — same device, same network, different door — and an admin password typed there is refused. **The
login page over the tunnel says what to do instead** (`auth.adminTunnelNote`, 0.52.0-dev.20): open the
app from the OpenMasjidOS dashboard, which signs the admin in from anywhere — so a teacher discovering it
at 8am with a class in front of them has a sentence to follow rather than a dead end.

**Permission matrix:**

| Capability | `admin` | `finance` | `parent` |
| --- | :-: | :-: | :-: |
| Settings: school name, currency, logo, color, date format, contact, sheet wording | ✅ | ❌ | ❌ |
| Settings: Stripe account, **who pays the processing fee**, email alerts, parent emails, past-due policy, self-registration | ✅ | ❌ | ❌ |
| Settings: WhatsApp (on/off, pause, events, country codes, test student, outreach, queue log) | ✅ | ❌ | ❌ |
| **Let the masjid webhook name the child on a payment notice** | ✅ *(0.51.0-dev.17 — off by default, §9)* | ❌ | ❌ |
| Staff accounts (create, role, disable, reset password, school limits) | ✅ | ❌ | ❌ |
| Staff WhatsApp number + which alerts they get on it | ✅ | ❌ | ❌ |
| **Opt out of WhatsApp** (and back in) | ✅ *(0.51.0 — the office is told in person)* | ❌ | ✅ anyone on their own household |
| Schools, school years, terms, courses, classes, rollover — write | ✅ | ❌ | ❌ |
| Schools / years / courses / classes — read | ✅ | ✅ | ❌ |
| Students / households / guardians / emergency contacts — write | ✅ | ❌ | ❌ |
| **Erase a BILLED student for good** (invoices + payments with them) | ✅ *(0.51.0-dev.14, §9's one exception)* | ❌ | ❌ |
| Students directory — read | ✅ | ✅ | own household only |
| Guardian contact — read | ✅ | ✅ | own household |
| **Student record: admission/withdrawal dates, address, prior schooling, languages, nationality** | ✅ | ✅ read only | ❌ |
| **Student record: MEDICAL notes, allergies, emergency medical consent** | ✅ | ❌ **the medical wall — see below** | ❌ |
| **Office notes on a student** (append-only, authored) | ✅ | ❌ | ❌ |
| **Which student fields exist at all** (the Settings field registry) | ✅ | ❌ | ❌ |
| Spreadsheet import | ✅ | ❌ | ❌ |
| **Admissions: inquiries, waitlist, offers, declines, conversion** *(§4a Phase 2)* | ✅ | ❌ | ❌ |
| **Re-admission: open a year, send, remind, approve** | ✅ | ❌ | ❌ |
| **Submit the public inquiry form** | *(unauthenticated — anyone, §14)* | | |
| **Complete an admission / re-admission form** | ✅ *(on the family's behalf)* | ❌ | *(by one-time token link, no session)* |
| **Enrollment fee amounts per school year** | ✅ | ❌ | ❌ |
| **Attendance: the calendar, closure days, sessions** *(§4a Phase 3)* | ✅ | ❌ | ❌ |
| **Attendance: take, correct, and read a register** | ✅ | ❌ | ❌ |
| **Academics: subjects, teachers, teaching assignments** *(§4a Phase 4)* | ✅ | ❌ | ❌ |
| **Academics: assessments, marks, hifz records** | ✅ | ❌ | ❌ |
| **Report cards: draft, comment, finalize** *(§4a Phase 5)* | ✅ | ❌ | ❌ |
| **Report cards — read** | ✅ | ❌ | ✅ **finalized only, own children** |
| **The grading scheme and its bands** | ✅ | ❌ | ❌ |
| **Fee plans — define / archive / delete** (0.42.0) | ✅ | ❌ **read only** | ❌ |
| Fee assignment per student + amount override | ✅ | ✅ | ❌ |
| Charge items + charges (incl. mass apply, void) | ✅ | ✅ | ❌ |
| Invoices: generate, void; the year view; CSV export | ✅ | ✅ | ❌ (own bills only) |
| Ledger / all payments — read | ✅ | ✅ | own household only |
| Record manual payment | ✅ | ✅ | ❌ |
| **Standing payment** (record cash/ACH on a schedule) | ✅ | ✅ | ❌ |
| Reverse a CASH payment / **refund any transaction** | ✅ | ✅ | ❌ |
| Mid-year go-live: preview / commit | ✅ / ✅ | ✅ / ❌ | ❌ |
| Reconcile with Stripe | ✅ | ✅ | ❌ |
| Printable statements / sheets / invoices / ID sheets | ✅ | ✅ | ❌ (own kids' IDs shown in the portal) |
| **Pay by card (Elements)** | ❌ (no reason) | ❌ | ✅ own household |
| **Saved methods / order / autopay manage** | see status only | see status only | ✅ own household |
| Parent invites / resets / account admin | ✅ | ✅ | ❌ |
| Audit log — read | ❌ *(nothing reads it yet — see below)* | ❌ | ❌ |

Clean walls, on purpose: **finance never sees settings or staff accounts; finance never sees a medical
field, an admissions record or an academic record; parents never see another household, and never see the
audit log or another child's record.** If a feature seems to need to cross a wall, stop and ask.

**THE MEDICAL WALL NEEDS A MECHANISM, BECAUSE THE DEFAULT IS THE OTHER WAY** (0.52.0). Adding a medical
column to `students` hands it to finance with **no code change at all**, by two independent routes that
are both already live: `people.familyGet` is an `adminOrFinanceProcedure` doing a bare `SELECT` of the
students table, so every column added ships over the wire automatically; and the finance shell renders
the **same** `FamilyDetail` component the admin shell does, where `readOnly` is cosmetic — every one of
its occurrences wraps a button. A wall that depends on nobody adding a column is not a wall.

So the mechanism is an **explicit, server-side column allow-list keyed on role, in one place**
(`people/fields.ts` — the same file that owns the field registry, §16). Roles get columns they are listed
for; a new column is invisible until it is listed, which is the safe direction and the opposite of
today's. The registry's *disabled* switch is a different question from the *role* question and both are
answered in that one file — a field an office switched off is shown to nobody, and a field that is on is
still only shown to the roles that may see it. `YEAR_VIEW_COLUMNS` is the pattern and its comment is the
reason: "filter against the allow-list so a stale/hand-edited row can never widen what is exposed."

Finance sees the **ordinary** student record — admission dates, address, prior schooling — because
finance talks to families about money and needs to know who a child is. Finance does **not** see medical
notes, allergies or consent, does not see an inquiry, and does not see a mark.

**Two gaps in that table are real and are recorded rather than rounded up** (found in the 0.50.0
pre-release audit, where both rows claimed a capability that has never existed):

- **Nothing reads the audit log.** Every sensitive write appends to `audit_log` and always has, but
  there is no procedure and no screen that reads it back — so today it is a forensic record you reach
  with `sqlite3`, not a feature. Worth building; not worth claiming until it is.
- **Nobody but a parent can switch autopay off** (§13.3). Staff see which card will be charged and
  cannot stop it, so an office asked to halt a charge has to talk to the household.

**A LEDGER REVERSAL AND A REFUND ARE NOT THE SAME ACTION**, which is why that row now says CASH.
Reversing writes mirror rows: the bill re-opens and the family owes it again. That is the whole story
for cash, because a person hands the notes back — and only half of one for a card, where Stripe still
holds the money. So anything carrying a Stripe PaymentIntent is refused by `billing.reversePayment`
and has to go through Refunds, which does both halves in the right order. `payments/refunds.ts`
`isStripePayment` is the one predicate deciding that, shared with the refund router so a second list
of "card-ish channels" cannot disagree with it.

---

## 6. Architecture

```
        LAN (masjid Wi-Fi)                        Internet (Cloudflare tunnel via the OS)
  ┌──────────────────────────────┐        ┌───────────────────────────────────────────┐
  │ ADMIN (password: only here)  │        │ Parents (portal, pay, autopay)             │
  │ + finance/parents on         │        │ Finance (billing, statements)              │
  │   masjid Wi-Fi               │        │ Admin ONLY via OpenMasjidOS SSO (2-step)   │
  │                              │        │ (Stripe is called OUTBOUND — no webhook)   │
  └──────────────┬───────────────┘        └───────────────────┬───────────────────────┘
                 │ HTTPS (platform-served,                    │ HTTPS (public URL, full path prefix)
                 │ https:true port)                           │
                 ▼                                            ▼
   ┌──────────────────────────────────────────────────────────────────────────┐
   │                OpenMasjidStudents — ONE container                         │
   │  Fastify + tRPC (+ static built React UI: admin / finance / family)       │
   │  Students · households · schools/years/courses/classes · fee plans        │
   │  Invoices · charges · derived ledger · refunds · past due · year view     │
   │  Printable statements / sheets / invoices / ID sheets (print-CSS HTML)    │
   │  §4a (0.52.0→, admin — LAN or SSO): student record · admissions ·         │
   │        register · marks · hifz · report cards — none touching the ledger  │
   │  SQLite (WAL) via Drizzle  •  /data volume (db + 30-min snapshot)         │
   │  Auth (argon2id) + roles + ORIGIN POLICY (admin = LAN, or platform SSO)    │
   │  Stripe: Elements PIs, SetupIntents, off-session autopay, refunds          │
   │  Scheduler: standing · autopay · reconcile · auto-invoice · past due · snap │
   │  /fabric/billing/*  ← secret-gated provider endpoints (LAN-only)           │
   │  /statements /sheets /invoices (authed)  ·  /api/logo /manifest.webmanifest│
   │  /apple-touch-icon.png /sw.js /api/public/appearance (open, no data)       │
   └───────────────▲──────────────────────────────────┬───────────────────────┘
                   │ core → app (brokered calls from   │ app → core: SSO check, notify,
                   │ Donations / Kiosk, authenticated  │ alert, email, site info,
                   │ by THIS app's own APP_SECRET)     │ stripe keys, appearance, WhatsApp
   ┌───────────────┴──────────────────────────────────▼───────────────────────┐
   │                          OpenMasjidOS core                                 │
   │  /api/auth/session  /api/fabric/notify  /api/fabric/alert                   │
   │  /api/fabric/email  /api/fabric/site    /api/fabric/stripe                  │
   │  /api/fabric/whatsapp  ← the masjid's own OpenWA gateway + ONE paced queue   │
   │  /api/fabric/app/students/billing/*  ← the broker (OS work order)           │
   │  Cloudflare tunnel: exposes app paths ONLY; /api/fabric/* and the app's     │
   │  /fabric/* prefix are NEVER reachable through the tunnel                    │
   └─────────────────────────────────────────────────────────────────────────────┘
```

- **One image, one container**; multi-stage Dockerfile; the Node daemon serves the tRPC API, the Fabric
  provider routes, the printable documents, the PWA files and the built static UI. One published web port
  (default host `8360` → container `8080`); the platform's `https: true` handling gives it a TLS host port on
  the LAN.
- **SQLite in WAL mode** on `/data`. All money in **integer cents**. Migrations run on boot.
- One React app, three route trees (`/admin`, `/billing`, `/family`) behind one login — the shell routes by
  role. The parent portal is designed **phone-first**, and since 0.48.0 the staff shell is too.
- Type safety end-to-end: the UI imports the server's tRPC `AppRouter` **type only**.
- **Standalone rule**: with no platform, no tunnel, no Donations/Kiosk and no mail, the app still fully works
  on the LAN — students, structure, fee plans, invoices, the ledger, manual payments, refunds of cash, every
  printable document. Every integration degrades gracefully and says why.

---

## 7. Tech stack (mirrors the org's house stack — confirm before deviating)

| Layer | Choice | Notes |
| --- | --- | --- |
| Language | **TypeScript everywhere**, `strict` | No `any` without a justifying comment. |
| Repo layout | **npm workspaces monorepo** (`packages/server`, `packages/web`) | Same as OpenMasjidOS. |
| Backend | **Node.js 20+ (CI: 22)**, **Fastify 5**, **tRPC 11** | Plain Fastify routes for `/fabric/*`, the printable documents and the PWA files. |
| DB | **SQLite (WAL)** via **better-sqlite3** + **Drizzle ORM** | Migrations committed; run on boot; forward-only. |
| Validation | **zod** at every tRPC / `/fabric` boundary | Including dates (§9). |
| Auth | **argon2id** (`@node-rs/argon2`) + signed, HTTP-only, `Secure` cookies | Origin policy middleware (§12.4). |
| Payments | **`stripe`** (Node SDK) + **`@stripe/stripe-js`/Elements** | Keys via Fabric (§13.1). Card data never touches our server. |
| Scheduler | **croner** in-process | Autopay, reconcile, auto-invoice, past due, snapshot. |
| Email | **the platform's provider** (`POST /api/fabric/email`) | No `nodemailer` — removed in the 2026-08-04 audit; nothing here holds mail credentials. |
| Frontend | **React 18 + Vite 6** | Relative asset base, so one build works at the root and under a path prefix. |
| Styling | **Tailwind CSS v4** + CSS custom properties | Tokens only; ported files stay structurally identical to upstream (§15). |
| Components | **The org's ported "liquid glass" CSS system** + hand-rolled inline-SVG primitives | **NOT shadcn/ui, and not Radix** — this line said so until 0.50.0 and was never true. OpenMasjidOS/Display/Kiosk share `styles/{tokens,glass,app}.css` and none of them pull in shadcn/Radix/tailwind-merge, so matching them (§15 parity, the harder constraint) means not adding it here either. Nothing in `packages/web` imports Radix. The staff pages draw those same classes flat (§15, `console-pages.css`). Decision recorded in `docs/DATA_MODEL.md`. |
| Animation | **Motion** | Reduced-motion, always. |
| Data/state | **TanStack Query** via tRPC React integration | |
| Icons | **lucide-react** + org masjid glyphs | |
| i18n | **i18next / react-i18next**, RTL-aware | English first; Arabic/Urdu-ready. |
| QR | **`qrcode`** (MIT) | Statements, sheets, portal signup links. |
| Printed documents | **print-CSS HTML**, assembled server-side and escaped | **No PDF renderer and no headless Chromium** — Pi-friendly, and a browser's own print dialog is what an office already knows. `@react-pdf/renderer` outlived the academics as an unused dependency and was dropped in 0.45.0. |
| Spreadsheets | hand-rolled reader (`web/src/lib/xlsx.ts`), and from 0.52.0 a hand-rolled **writer** beside it | A .xlsx is a ZIP of XML and the browser has both halves; **still no spreadsheet dependency**. The writer is STORE-only (no compression — the reader and Excel both accept it), `t="inlineStr"` cells so there is no `sharedStrings.xml`, and ISO date text so there is no `styles.xml`; round-tripped through `parseXlsx` in its tests. A working minimal ZIP writer already existed in this repo's own `xlsx.test.ts`. |
| Build/deploy | Docker multi-stage → one runtime image | Public, multi-arch, digest-pinned per release. |

Keep it Pi-friendly. Ask before adding heavy dependencies.

---

## 8. Repository structure

```
OpenMasjidStudents/
├── CLAUDE.md / README.md / LICENSE / CLA.md / CONTRIBUTING.md / VERSION / CHANGELOG.md
├── manifest.yaml / docker-compose.yml / Dockerfile / package.json
├── .github/workflows/  ci.yml (lint+test+build) · build-image.yml (multi-arch → GHCR) · cla.yml
│
├── packages/
│   ├── server/
│   │   ├── drizzle/                     # committed migrations + _journal.json (forward-only)
│   │   └── src/
│   │       ├── index.ts                 # boot: Fastify + tRPC + static UI + /fabric + documents + PWA routes
│   │       ├── config.ts / logger.ts    # env (never persisted) · structured log, no PII
│   │       ├── db/                       # schema · migrations runner · ids · money · snapshot
│   │       ├── trpc/
│   │       │   ├── router.ts             # root AppRouter (type exported to the UI)
│   │       │   ├── trpc.ts               # context + role/origin middleware + audit/recording actors
│   │       │   ├── auth.ts               # login, sessions, invites, resets, self-registration, SSO
│   │       │   ├── staff.ts              # staff accounts, roles, school limits
│   │       │   ├── people.ts             # students, households, guardians, contacts, import, the record
│   │       │   ├── admissions.ts         # the office's desk: inquiries, the pipeline, conversion,
│   │       │   │                         #   re-admission, admission links, tablet mode (all admin-only)
│   │       │   ├── structure.ts          # schools, years, terms, courses, classes, rollover
│   │       │   ├── billing.ts            # fee plans, charges, invoices, ledger, payments, refunds, mid-year
│   │       │   ├── portal.ts             # parent-scoped reads + pay-now + saved methods + autopay
│   │       │   ├── settings.ts           # settings, alerts, past-due policy, Stripe account, diagnostics
│   │       │   ├── whatsapp.ts           # WhatsApp settings, texts, groups, queue log, suspect windows
│   │       │   └── familyAccess.ts       # parent household scoping (§5) — a helper, not a router
│   │       ├── billing/                  # ledger · invoices · lines · paidFor · period · schoolYear ·
│   │       │                             # yearCells · carryIn · joinMidYear · autoInvoice · pastDue · stats ·
│   │       │                             # yearTotal · standingPayments · statements · invoiceDoc ·
│   │       │                             # statementRoutes · studentCodes · csv
│   │       ├── payments/                 # stripe (the ONLY SDK importer) · autopay · refunds ·
│   │       │                             # reconcile · inFlight · methods · fees · scheduler
│   │       ├── fabric/                   # provider.ts (/fabric/billing/*) · commands.ts (/fabric/commands/run) ·
│   │       │                             # platform.ts (calls to the OS)
│   │       ├── people/                   # names · household · relations · import · siblingSuggest ·
│   │       │                             # onboardingSheet · idSheet · sheetText · onboarding ·
│   │       │                             # fields.ts (the field registry + role allow-list, §5/§9) ·
│   │       │                             # create.ts (the ONLY place a Student ID is minted) · notes
│   │       ├── admissions/               # §4a Phase 2 — transition.ts (the one writer of a state) ·
│   │       │                             # inquiry · publicRoutes (the one unauthenticated write) ·
│   │       │                             # admissionForm · convert · fees · readmission · text
│   │       ├── schools/ structure/       # school scope · year rollover · audience (who a bulk action
│   │       │                             # names) · blockers (what refuses a school/year delete)
│   │       ├── settings/                 # settings store · dates (the one date edge, and "today") · testStudent ·
│   │       │                             #   connectedApps (what Donations and Kiosk last told us) ·
│   │       │                             #   masjidProfile (the masjid's name, logo and contact, §10)
│   │       ├── alerts/ mail/ audit/      # who hears about it · templates + senders · append-only trail
│   │       ├── whatsapp/                 # index.ts (every gate) · numbers · templates · suspect
│   │       ├── security/                 # origin.ts (§12.4) · rateLimit.ts
│   │       ├── auth/                     # passwords · sessions · invites · usernames · firstRun ·
│   │       │                             # tokens.ts (the one one-time-link token minter, §16)
│   │       └── http/                     # basePath · manifest (the PWA manifest builder) · appearance (the
│   │       │                             #   dashboard's look, and the page shell) · server (limits,
│   │       │                             #   JSON parsing, what a plain route's error says)
│   │   └── test/                         # vitest: 92 files, 1,380+ tests, incl. the security matrix
│   └── web/
│       ├── src/
│       │   ├── routes/  Login/Invite/Reset/Register/Setup (flat) · admin/ · finance/ · family/
│       │   ├── components/  (FirstRunSetup, FamilyBilling, Refunds, MidYearSetup, InstallPrompt,
│       │   │                    SettingsUI — the pieces every Settings section is built from,
│       │   │                    Jump — arriving from a link, FromMasjid — yours or the masjid's, …)
│       │   ├── lib/  (trpc, i18n, motion, money, dates, phone, csv, xlsx, base, cn, prefs, appearance,
│       │   │        changelog, cursorFx, paymentMethod, months, age, password, registerSW, adminPath,
│       │   │        embed — the admin pages inside the OpenMasjidOS dashboard, §15)
│       │   └── styles/  (tokens.css + app.css + glass.css ported from OpenMasjidOS; shell.css, admin.css,
│       │                  family.css ours; console.css + console-pages.css the staff look, §15;
│       │                  paintCost.test.ts guards §15's paint-cost block)
│       └── public/  (icons, sw.js, apple-touch-icon.png)   ← beside src/, not inside it
└── docs/
    ├── FABRIC_BILLING_CONTRACT.md       # §11 extracted verbatim (the cross-repo contract)
    ├── PAYMENTS.md                      # §13 flows, the no-webhook doctrine, the autopay ladder
    ├── WHATSAPP.md                      # 0.50.0 — every gate, what never travels this way, numbers
    ├── ADMISSIONS.md                    # §4a Phase 2 — the funnel, the public endpoint, conversion
    ├── ATTENDANCE.md                    # §4a Phase 3 — enrollment history, the calendar, the register
    ├── ACADEMICS.md                     # §4a Phases 4–5 — subjects, marks, hifz, report cards
    ├── JUMP_LINKS.md                    # the ?go= and &open= links other apps may use
    ├── DATA_MODEL.md                    # schema decisions, incl. the §12.4 reconciliation
    └── audit/                           # security audits: findings, remediation, what is still open
```

> The three academic specs were **written before the code**, the way `PAYMENTS.md` and `WHATSAPP.md`
> were, and each says at the top which of it exists. `admissions/` and `people/fields.ts` **landed with
> Phases 1–2 (0.52.0)** and are in the tree above; `attendance/`, `academics/`, `structure/enrollment.ts`
> and `structure/calendar.ts` do not exist yet and appear here as each remaining phase lands.

---

## 9. Data model (Drizzle/SQLite — key rules)

The tables, as they actually exist: `settings`, `users`, `sessions`, `invites`, `password_resets`,
`schools`, `user_schools`, `school_years`, `terms`, `courses`, `classes`, `families`, `students`,
`guardians`, `guardian_families`, `guardian_users`, `emergency_contacts`, `fee_plans`, `student_fees`,
`invoices`, `invoice_items`, `charge_items`, `charges`, `payments`, `payment_allocations`, `carry_ins`,
`past_due_reminders`, `payment_methods`, `autopay_enrollments`, `autopay_runs`, `standing_payments`,
`alert_recipients`, `whatsapp_log`, `audit_log`, `student_notes` (§4a Phase 1's authored, append-only
office notes), and — from 0.52.0-dev.7, §4a Phase 2 — `inquiries`,
`inquiry_events`, `admission_links`, `readmissions`. **That is 39 tables**, and
`docs/DATA_MODEL.md` carries the same list with each one's shape — a count in both places so a table
added to one and not the other is visible rather than inferred. Student IDs live on `students`
(`student_code`, UNIQUE) — retrievable by design (they are
printed on statements). That list is the whole schema: `stripe_events` was dropped in 0.48.0 (migration
0037) because it deduped webhook deliveries and there is no webhook (§13.4) — a money schema with a table
nobody writes is an invitation to wire the next thing to it. The DB file holds minors' PII and every
payment record, so the file itself is a secret regardless.

**The academic layer's REMAINING tables, and this list is updated AS EACH PHASE SHIPS, not in advance**
(§4a — what is specified is not what exists): `enrollments`; `closure_days`, `sessions`,
`attendance_marks`, `registers`; `subjects`, `teachers`, `teaching_assignments`, `assessments`,
`marks`, `hifz_records`; `grading_schemes`, `grading_bands`, `report_cards`, `report_card_comments` —
plus new columns on `school_years` (teaching weekdays). Phase 1's columns on `students`, Phase 0's
`charges.source_key` and Phase 2's four tables plus `school_years.admission_fee_cents` /
`readmission_fee_cents` have shipped and have moved up into the list above. `docs/DATA_MODEL.md`
carries the same list with each table's shape; the three `docs/` specs carry the reasoning.

Non-negotiable rules:

- **A SCHOOL scopes the calendar and the grouping. It never scopes the household or the money** (0.47.0).
  `schools` exists because a masjid may run a weekend maktab beside a full-time hifz program on a
  different calendar, so `school_years.school_id` and `courses.school_id` (and through courses, classes)
  belong to one school, and `students.school_id` says which one a child attends. That is the whole of it.
  `families`, `invoices`, `payments`, `payment_allocations`, `autopay_*` and every fee plan are
  deliberately UNSCOPED: one adult pays the masjid once, so a household with a child in each school is
  one household with one balance, one portal login and one printed sheet. **This is not the multi-tenancy
  §4 rules out** — one install is still one masjid, and schools share every setting, every staff account
  and the Stripe account. `schools/index.ts` is the one place that resolves scope; `user_schools` is an
  opt-in RESTRICTION where **no rows means all schools**, so adding a second school can never silently
  lock an existing staff account out of the first, and a restriction narrows a view without ever widening
  a role (role is checked first, school second). Course names are unique per school, not per install.
- **Dates are stored ISO and only DISPLAYED otherwise** (0.47.0). `settings/dates.ts` owns all three edges:
  `formatDate` for output, `parseDateInput` for a spreadsheet column, and `isIsoDay` for a date arriving at a
  WRITE boundary — driven by one `date_format` setting. The storage format never moves, because every date
  column is compared as TEXT: a non-ISO value would break ordering silently, and `03/04` would mean two
  different days depending on who read it. ISO input is accepted whatever the setting, so this app's own
  export always re-imports. **A date on the money path is validated, not trusted** (0.48.0): the billing
  router refuses anything `isIsoDay` rejects, because a due date of `lol` stores happily and is then never
  chased and never autopaid, and an unparseable payment date reaches SQLite as NULL and 500s in the office's
  face. A regex is not enough — `2026-13-45` has the right shape and is not a day.
- **"TODAY" IS THE SCHOOL'S, AND `localDay` IS THE ONLY WAY TO ASK** (0.54.0). Every job ran at a UTC hour and
  sixteen files each took the UTC day, so autopay in California charged the evening BEFORE a bill was due and
  an evening payment was dated tomorrow. The zone is chosen in Settings → Your school (`time_zone`); unset, it
  is the server's, which honors `TZ`. **Never `toISOString().slice(0, 10)` on an instant.** A day somebody
  TYPED is stored at noon UTC and must not be converted: `storedDay` tells the two apart. The nightly jobs
  are `payments/scheduler.ts` `DAILY_JOBS`, started by a one-minute look at the school's clock. Croner's own
  `timezone` option is not used, because in the hour that repeats when clocks go back it can answer with a
  time already past, or skip a 2 AM job. Each job runs at most once per school day and never for a day before
  one it has done, so changing the zone cannot repeat a run; the ledger's own keys are the second guard.
- **A student has ONE name column** (`students.full_name`). The Student ID prefix and the household label
  both DERIVE their piece of it at the point of use (`people/names.ts`) rather than storing a split, so one
  field stays authoritative. The Fabric contract still exposes `firstName` + `lastInitial` and still never
  returns a full surname (§11.2) — those are derived too.
- **Usernames are compared case-INSENSITIVELY, in one place** (`auth/usernames.ts`, 0.48.0). Login always
  matched loosely — a parent's username is their email address and a phone keyboard capitalizes it — while
  every "is this name taken?" check compared exactly, and `users.username` is UNIQUE under a binary
  collation. So `Office` and `office` were both accepted and only one of them could ever be signed into. One
  helper now answers both questions; `findUserByUsername` tries an exact match first so an install that
  already has such a pair still works.
- **Staff carry a phone number again — because there is now a reason to (0.50.0).** `users.phone` was dropped
  once, and the rule was right for the reason it gave: the app never contacted staff by phone, so a number
  would have been personal data collected for no purpose. WhatsApp is that purpose — a declined card at nine
  on a Sunday evening reaches a treasurer's phone and does not reach their inbox. So the column is back
  **with** `phone_country` and `wa_events`, entirely opt-in per account, and clearing the number is the off
  switch. Minimization is satisfied by the purpose, not by the absence; a number with no purpose is what the
  old rule forbade and still is.
- **WhatsApp gates in ONE place, and three of its defaults are the feature** (0.50.0, `whatsapp/index.ts`).
  `enabled` off, `paused` **ON** and every event off, on every install. The pause starting on is the one
  asymmetry with email, and it is deliberate: parent email is a channel every install has been using for
  releases, so pausing it by default would break working installs, whereas WhatsApp has never sent anything
  and the safe starting state is *configured but silent*. The pause **narrows** rather than stops — the
  **test student's household** still hears everything, which is the only way to try a real message without
  letting it reach a real roster; it is resolved from the STUDENT on every send (a moved child takes it with
  them, a withdrawn one fails closed) and it overrides a pause and nothing else. **It covers BOTH channels**
  (`settings/testStudent.ts`, which is why it lives in settings and not in `whatsapp/`): it lifted only the
  WhatsApp pause at first, so an office that set a test student and took a payment got nothing at all —
  the parent-EMAIL pause is a separate switch and held the receipt back silently. The email side honors it
  twice, at the sender AND in `guardianEmailsForFamily`, because that second line would otherwise cancel the
  exception the first one granted. `guardians.wa_opt_out` is the parent's own answer, stored on the PERSON
  rather than the household because it is a decision about a phone — and **nothing overrides it**, not the
  pause exception and not an office broadcast — but **any adult on a household may set it for anyone on that
  household**, because the portal IS the household (§5) and two parents sharing one balance and one set of
  cards should not need the office to switch a spouse's number on. **The OFFICE may set it too, from 0.51.0**
  (`people.guardianWhatsApp`, its own procedure so the trail records `by: 'office'` rather than burying it in a
  general edit): a parent says "stop messaging me" at pickup or down the phone, never by signing into a
  portal and finding a toggle, and an office that could not act on being told had only two options — keep
  messaging them, or delete the number and lose the ability to ring them at all. It sets the same one flag,
  so nothing overrides it whichever side set it. Every parent message is an office-editable
  TEMPLATE with a fixed tag list per message (`whatsapp/templates.ts`); there is no tag for a Student ID or a
  card, which is the enforcement rather than a rule in a document. **A WhatsApp GROUP is a STAFF channel**
  (0.50.0) — a finance group subscribing to the same `ALERT_EVENTS` a staff account can, and the fifth
  fan-out of `alertStaff`. No parent event can reach one and nothing free-typed can either, because the
  platform's rule is that a group never carries a family's own business; per-family sends and group alerts
  use two functions with no shared parameter, so it is not expressible rather than merely forbidden. Which
  of an alert's two texts a group gets is the admin's `detail` switch, defaulting to the one that names
  NOBODY — this app cannot see who is in a group, and the wrong group is one mis-click away. **The three
  GLOBAL gates write no log
  row** — a switch that is off would fill the trail every invoice run — so `whatsapp.get` returns a
  `blockers` list instead and the screen prints it: without that an office turned the feature on, took a
  real payment and got no message AND no log entry, with nothing anywhere saying which gate did it. A new
  notification type is added to BOTH channels and defaults OFF on both; the two that ship ON by email
  (`receipt`, `autopayFailure`) do so only because an upgraded install was already sending them.
  **A `sent` IS NOT PROOF, AND `unknown` IS NOT `failed`** (0.51.0-dev.9, platform 0.51.2). A masjid's
  WhatsApp session expired on its own, the platform did not notice, and for over a day every message was
  accepted, recorded `sent`, and delivered nowhere. `GET /api/fabric/whatsapp/suspect` now hands back the
  windows it was wrong about — on the READ budget, so polling costs no sends — and `whatsapp/suspect.ts`
  is the one place that decides what that means here: **re-label, never resend.** A covered row becomes
  `unknown` so the office's log stops asserting a delivery nobody can vouch for, and the screen names the
  households with **no email address**, who are the only ones genuinely left uninformed — for everybody
  else the email arrived, which is §2a's own argument ("a notice that arrived on one channel instead of
  two") applied to a different fault. Resending is refused on three grounds and the second is the real
  one: the paced queue is at its most fragile just after a re-link; every parent event exists on email
  too; and **no message body is stored**, so a "resend" would be a freshly rendered *different* message
  under the same event name. The 404 from `status/<id>` was being written as `failed` while the poller's
  own comment said `unknown` — so the log printed **Failed** beside messages that had most likely
  arrived, and an office trusting its own screen would chase a family who had already been told.
  `whatsapp_log` records event / recipient id / time / outcome and **never a message body**: a
  tuition message names a child and their fees, and a log is the copy that outlives the conversation.
  Nothing auth-critical (invite, reset, verification) is ever sent this way — a number can be banned
  overnight, and that day must not be the day nobody can sign in. `whatsapp/numbers.ts` is the one place a
  stored number becomes E.164; it refuses rather than guesses, because a number nobody can read is a fixable
  problem and a number mangled into somebody else's is not. See `docs/WHATSAPP.md`.
- **Allocation is DERIVED, not incremental.** An invoice's status comes from `payment_allocations`, so money
  paid before a bill existed has to be attached once that bill appears — `ledger.reallocateStudent` recomputes
  a student's whole mapping oldest-due-first whenever an invoice or charge changes. Payments themselves are
  never touched.
- **Allocation is PER LINE, and a payer's instruction survives the recompute** (0.43.0).
  `payment_allocations.invoice_item_id` names the line a payment covered (null = the invoice as a whole, which
  is every row written before 0.43.0; `billing/lines.ts` reads those by spreading them over the lines in
  order). When a parent chose lines — "this $50 is the book fee", at the kiosk, on the donation site or in the
  portal — that choice is stored on the payment (`payments.directed`, immutable like the rest of it) and
  re-honored by every later `reallocateStudent` BEFORE the oldest-due-first sweep. Storing it is the whole
  point: an instruction applied only at the moment of payment is undone by the next invoice, and the line the
  parent deliberately settled would read as outstanding again. `billing/lines.ts` is the ONE place that turns
  an invoice into lines, and `orderedItems` there is the ONE canonical order (tuition → charges → credits) —
  the allocator uses it too, because a display order that differed from the allocation order would show
  balances against the wrong lines.
- **A mid-year start is a ledger artifact, never a setting** (0.43.0). A madrasa that goes live in February
  records what each child brings with them ONCE: a past-dated `carry-in` invoice ("Balance carried forward")
  if they owe, a dated `carry_in` payment if they are ahead — both real rows feeding the same
  `invoiced − paid` subtraction. The months before go-live are never generated, and
  `settings.billing_start_period` refuses them afterwards, because recording the autumn as one figure AND
  generating September would bill the same arrears twice. `billing/carryIn.ts` holds the whole derivation so
  the preview the office approves is computed by the code that then writes it. A `carry_in` payment is also
  the one payment that can never be refunded (§4).
- **Student IDs are UNIQUE per install** (the lookup index for every payment path, §11.2) and always
  GENERATED, never chosen or imported — two children sharing one would land a payment on the wrong record.
  They appear **nowhere** in logs or Stripe metadata (statements and staff screens are the intended places).
- **Money = integer cents**; currency per install (default `usd`); no floats; one formatting helper.
- **Idempotency**: `payments.idempotency_key` UNIQUE (Stripe PI id, whatever the channel — portal, autopay,
  donations-web, kiosk). Replays return the original result.
- **Payment channels**: `donations-web | kiosk | portal | autopay | cash | check | ach | zelle | other | carry_in`.
  One `billing/ledger.ts` records them all — the Fabric provider, the portal, autopay, reconciliation and the
  manual-payment UI are thin callers of the same function.
- **Invoices and payments are per STUDENT** (`invoices.student_id`, `payments.student_id`, both NOT NULL since
  0.39.0). One card charge for several children fans out to one row per child, keyed
  `${idempotencyKey}:${studentId}` so the UNIQUE index still makes a replay a no-op per child. Anything that
  DERIVES a split must check `recordedSplit(key)` first — re-deriving after a successful call reads the
  invoices it already paid down and would record the money twice. A prefix match on that key uses `substr`,
  never `LIKE`: `_` is a LIKE wildcard and Stripe ids are full of them.
- **Balances derived, never stored**; **payments immutable** (corrections = reversal rows, refunds = a Stripe
  refund plus those same reversal rows); soft-delete for anything money references; FKs `ON DELETE RESTRICT`
  on money paths.
- **ONE deliberate exception to that, and it is a door rather than a rule** (0.51.0-dev.14,
  `people.studentDelete` with `force`). A student who has been billed can be erased for good, along with
  their invoices, lines, charges, payments and allocations. The refusal it bypasses is unchanged and is
  still what an ordinary Delete hits; `force` exists because the alternative was worse in practice — an
  install being set up bills a test roster by accident (the nightly job needs no help), and the madrasah
  was then stuck with children who could only ever be *withdrawn*, cluttering every screen with real
  invoices behind them. What keeps it honest: **admin only** (finance runs the billing and cannot erase
  it); **never the default**, so a mis-click cannot reach it and the UI asks for the child's name to be
  typed beside the counts and the money; **the audit row is written FIRST and carries the name, the
  Student ID, the counts and the amount**, because it is the only trace that survives and an id that no
  longer resolves documents nothing; and **it does not touch Stripe**, which the screen says out loud so a
  vanished refund is not discovered at reconciliation. Deletion ORDER is the implementation — allocations,
  payments, charges (they point at invoice items), then invoices, whose items cascade — and a wrong order
  fails inside the transaction rather than half-erasing, which `test/studentDelete.test.ts` proves by
  mutation.
- **An alert must be able to reach a human without the platform's help** (0.44.0). `alerts/index.ts` is the
  ONE place that decides who hears about an event, and it fans out three ways: the addresses the office listed
  (`alert_recipients` → our own email), the OpenMasjidOS alert channel when the event maps to a declared id,
  and the masjid webhook for routine ones. Both of the older channels can be silently dead — a webhook nobody
  configured, and `raiseAlert`, which is answered `400 Unknown alert` for any id missing from **the catalog
  entry the masjid installed from** (that is how `payment-short` was dropped for all of 0.43.0, fail-soft and
  invisible). So declaring an id in `manifest.yaml` is necessary but never sufficient, and
  `test/alerts.test.ts` fails the build when the code can raise an id the manifest does not declare — **or
  when an event has no label in the web app's `en.json`**, which is how `settings.ev_payment-refunded` reached
  a masjid's screen as a raw key. Every alert carries TWO texts and both are required: `text` (our email, to
  addresses an admin typed) MAY name a person and the amount, because without that it is unactionable;
  `publicText` (the webhook + the platform alert channel — third-party sinks) carries no name and no
  name-beside-an-amount, which is where §14's line has always been. Neither may carry a Student ID or card
  details. Parent-facing emails are gated inside `mail/notify.ts` (never per call site: receipts are sent from
  five places).
- **The WEBHOOK may be opened by the office, for payment notices only, and the shape of that permission is
  the whole care in it** (0.51.0-dev.17). A madrasah that wants "Yusuf Ismail paid $250" in its own staff
  channel is making the same deliberate choice as typing an address into the alert list, so
  `webhookNamesStudent` exists — **off on every install**, admin-only (finance runs the billing and does not
  decide who is told about families), audited in both directions, and coerced `=== '1'` so a hand-edited row
  cannot turn it on. What makes it narrow rather than a hole in §14 is that the setting is only ONE of three
  conditions: `SPEC[event].webhook && SPEC[event].webhookMayName && the setting`. **Eligibility is declared
  per event and only `payment-received` has it.** A global flag would have been the bug: approving a payment
  notice would silently have handed the same permission to whatever event got `webhook: true` next, and the
  two likeliest are the two worst texts in the table — `past-due`'s is a roster of every child behind with
  amounts and dates, `payment-refunded`'s names children, the staff member who refunded AND the invoice lines
  the money had paid for. `webhookTextFor` is the one place that decides and is a named function rather than
  an inline ternary for a specific reason: the eligibility half has no reachable counter-example today, so a
  test firing an ineligible event would pass because nothing was posted at all. **The OpenMasjidOS alert
  channel is NOT covered and never will be** — `raiseAlert` keeps `publicText` unconditionally, and
  `test/alerts.test.ts` pins the reason a hoisting mistake is currently invisible (no event is both
  webhook-naming and platform-alerting) rather than pretending to catch the mistake itself. Two things ride
  along and the panel says both: a payment recorded by hand also names **who recorded it**, and there is one
  notice per payment with no digest and no storm gate, so a busy Sunday is a busy channel. A Student ID still
  never goes, on any channel, switch or no switch — though note `codePrefix` derives the ID's first three
  letters from the child's name, so publishing "Yusuf Ismail" publishes `YUS` and leaves 10,000 candidates
  against a 6-failure/hour lockout. That is bounded, not broken, and it is the case for the default staying
  off rather than a reason to refuse the feature.
- **An alert names the STUDENT, never the household** (0.50.0-dev.14). It said "the Ismail family paid $250"
  for six releases, and that is one indirection away from what this app bills: **invoices and payments are
  per student**, so a household label makes an office do a lookup the alert could have done, and it hides the
  only number that matters — a family total of $430 does not say that it is Yusuf's two missed months and
  Maryam is square. It is also a label that identifies nothing on its own, being DERIVED from the children's
  surnames (`people/household.ts`): four Ismail households produce four identical alerts, and a mixed
  household reads "Farooqi / Ismail", naming a child who may not be the one who is behind. So
  `alerts/index.ts` exports `studentName`, `studentAmounts` (per-child, since one card charge is recorded as
  one row per child) and `childrenOf` — the last for the two facts that genuinely belong to the household, a
  CARD and an AUTOPAY enrollment, which name the children they pay FOR rather than pretending a child owns the
  card. The past-due digest counts and lists STUDENTS while still chasing one household once, and says both
  numbers, because otherwise an office wonders why 9 students produced 5 emails. **The privacy line does not
  move**: all of this is the `text` variant, where a name beside an amount was always allowed; `publicText`
  still names nobody, and `test/pastDue.test.ts` now asserts the child's name is absent from it too. Watch
  for vacuous assertions here — that test's helper used to name the child "<household label> child", so
  "the household name is gone" passed on a substring of the student's name. **The PARENT's own past-due
  reminder names the children too** (0.50.0-dev.15, first names, both channels): it said only "$430 of your
  tuition balance", which is true about who PAYS and useless to act on, and it disagreed with the office's
  copy of the same fact. `billing/pastDue.ts` `studentsBehind()` is the ONE derivation both use — pass it
  `[fam]` for a parent and the whole chase list for the digest, and note that confusing the two mails every
  family the names of everybody else's children, which `test/pastDue.test.ts` now proves it does not.
- **A WhatsApp COMMAND reply is the one place that goes the other way, and says only counts and totals**
  (0.50.0-dev.15, `fabric/commands.ts` + `billing/stats.ts`). An alert reaches addresses and numbers an
  admin configured, one event at a time; a command reply lands in a chat that keeps a copy forever, on
  whichever phone is authorized today — the platform's own reason for refusing to expose app logs. So
  `stats` reports how many and how much and points at a screen behind a login for who, and a test asserts
  no child's name can appear in it. Two arithmetic rules there are load-bearing: owed and credit are summed
  PER STUDENT and never netted install-wide (one child $100 behind and another $100 ahead is $100
  outstanding, not zero), and a WITHDRAWN child's unpaid bill still counts (the roster line drops, the money
  line does not — the same rule `familyStudentIds` states). `commands` is a RESERVED capability and must
  never appear in `fabric.provides`; the route additionally requires `X-OpenMasjid-Caller-App:
  omos:platform`, which no app id can hold because the colon is outside the app-id charset.
- **`payments.recorded_by_name` is the person; `audit_log.actor_name` is the account** (0.44.0).
  `recordingActor(ctx)` stamps a money row with the staff member's display name, because the office reads it
  back asking "who took this cash?"; `auditActor(ctx)` keeps the username, because a forensic trail wants the
  identity an admin can disable. An SSO session has no local account and records plain `Admin` — never the
  platform's own untrusted display text (§12).
- `autopay_runs` UNIQUE on (family, run_date): the scheduler's own idempotency, and the Stripe idempotency key
  for PI creation is derived from it (§13.3).
- **`enrollments` COMES BACK, and `students.class_id` stops being written directly** (§4a Phase 3).
  `docs/DATA_MODEL.md` records `enrollments` as deliberately *not* re-created in the v0.35.0 pivot, and
  that reasoning is still right about **money** — fees attach to the student, never to a class enrollment,
  so each child's bill is their own — and is now wrong about **time**. A register is a fact about a class
  on a day, and `students.class_id` is a single current pointer that **nine paths overwrite**, one of
  which is a rollover that rewrites every child's class in place with no undo. **The history cannot be
  recovered from `audit_log`**: every class-change entry records the NEW value or a count, never the old
  one. So `enrollments` (student, class, year, `from_date`, `to_date`, reason) is the roster over time,
  **history begins the day it ships**, a term predating it reports "no roster history" rather than a
  number, and the current pointer stays — denormalized, cheap, read by nine paths — with exactly one
  writer: **`structure/enrollment.ts` is the ONE place a child moves between classes** (§16), closing a
  row, opening a row and updating the pointer in one transaction. Placement, bulk placement, rollover,
  admission conversion and re-admission approval all go through it. A second writer is the bug.
- **MEDICAL FIELDS EXIST FROM 0.52.0, AND THE ALLOW-LIST IS THE FEATURE** (§14's amendment, §5's medical
  wall). `people/fields.ts` is the ONE place that answers three separate questions about a student
  column — does it exist, has the office switched it off, and may this role see it — because answering
  them in three places is how a column an admin disabled reaches a CSV export anyway. Adding a column
  makes it visible to **nobody** until it is listed; that is the opposite of today's `SELECT`-everything
  default and is the whole reason the file exists. The registry is server-owned and filtered against the
  allow-list **on read**, per `YEAR_VIEW_COLUMNS`, so a hand-edited settings row can never widen what is
  exposed. **Medical fields are never on a parent-facing page, never in an alert of either text, never in
  a log, never in an export a non-admin can run, and never on a printed document that is not explicitly
  the medical sheet.** They are not a Fabric field and never become one (§11).
- **`charges.source_key` IS THE NATURAL KEY, and it belongs to `charges` rather than to admissions**
  (§4a Phase 0). `charges` has two indexes, neither unique, and `chargeAdd` inserts with a fresh id and
  no existence check — while bulk fee-plan assignment a few hundred lines away *does* check first. So
  re-approving a re-admission charges a family twice, silently, in the exact fortnight a whole school
  re-enrolls. A nullable UNIQUE `source_key` (null for anything a human raises by hand — SQLite allows
  many NULLs in a UNIQUE column, as `student_code` already relies on) with deterministic keys
  (`admission:<inquiryId>`, `readmission:<studentId>:<schoolYearId>`) makes a repeat a **no-op returning
  the existing charge**, not an error: the caller is a bulk approve button and "already done" is success.
- **AN ADMISSIONS STATE IS STORED TRUTH, NEVER DERIVED** (§4a Phase 2, BUILT 0.52.0-dev.7 in
  `admissions/transition.ts`). An inquiry's state is what a
  transition set it to, recorded with who, when and why — not an inference from whether a student row
  exists. Deriving it is how a half-failed conversion reads as successful. And **an inquiry is not a
  student and not a household**: it never mints a Student ID, never appears in the directory, and is
  never billable. The ID is minted at conversion, in `admissions/convert.ts`, and nowhere else.
  **The state set is `new | waitlisted | admission | declined | admitted`** since 0.52.0-dev.11;
  `LegacyInquiryState` carries the three that were removed, **read-only, and only from
  `inquiry_events`** — migration 0045 moved every live row off them and left the trail alone, because
  a history rewritten to match a later vocabulary is a history that has stopped being evidence.
- **ATTENDANCE, MARKS AND GRADES FOLLOW THE LEDGER'S RULE: DERIVED, NEVER STORED** (§4a Phases 3–5).
  Store the raw mark and nothing else; every rate, count, streak, percentage, weighted average and band
  is computed on read — `attendance/derive.ts` and `academics/derive.ts` are the two places (§16). A
  stored percentage drifts the moment a mark is corrected or a closure day is added, and it drifts
  silently. Adding a closure day in April **must** change March's rate; that is the feature. Three
  corollaries the tests pin: `excused` is a **distinct state and not a flag on absent**, because the two
  are reported separately even where they average alike; `absent` and `excused` marks leave the
  **denominator** rather than counting as zero; and **the absence of marks is not "everybody present"**,
  which is why a `registers` row asserts that a register was taken at all. Numbers are **integers** —
  points with a stored maximum, weights and rates in basis points, rounded in exactly one place, for the
  same reason money is integer cents.
- **A FINALIZED REPORT CARD READS ITS SNAPSHOT, AND THE SNAPSHOT IS STRUCTURED** (§4a Phase 5). A mark
  corrected in March must not rewrite the card issued in January — the same instinct as immutable
  payments. What is frozen is the **facts** (marks, derived percentages, band labels, comments, the hifz
  record, the attendance summary, the scheme id **and version**), re-rendered by current templates; not
  rendered HTML, which would pin the design system into a database row and break §15's re-sync, RTL and
  theme fixes the first time either moved. The house precedent is `snapshotCharge`: copy the fact, keep
  the id as provenance.
- **A DOMAIN HISTORY TABLE MAY DUPLICATE A FACET OF `audit_log`, AND THE REASON IS RECORDED RATHER THAN
  GLOSSED.** §5 states plainly that nothing reads the audit log — it is forensic, reached with `sqlite3`.
  Where a history is a **product surface** (the admissions trail the office reads, a corrected-mark
  marker, a corrected-register marker) the write happens **twice**: the audit row because §14 requires
  it, and the domain row or column because the screen has to show it. One function writes both, so they
  cannot disagree. This is not a second place deciding a rule; it is a reader for a trail that has none.
  Building a real reader for `audit_log` would make most of this unnecessary and remains worth doing.
- **A MIGRATION'S `when` MUST BE STRICTLY INCREASING, AND A TEST ENFORCES IT** (§4a Phase 0). Drizzle
  compares only `created_at` against the newest applied row; the stored hash is written and never
  compared, and the `when` values in `_journal.json` have been typed by hand since 0032. A migration whose
  `when` is not strictly greater than the last applied one **applies perfectly on a fresh database and is
  skipped forever on a live one** — the app boots, reports success, and fails at runtime on a missing
  table. For a project adding eighteen tables across six independently shipping phases that is the
  highest-consequence footgun in the repo, and the guard (journal strictly increasing, every file
  present, every file listed) is about twenty lines.
- Every table: id, created_at, and updated_at where a row is ever updated.

---

## 10. Catalog manifest (`manifest.yaml`)

Follows `OpenMasjidOS/docs/APP_MANIFEST_SPEC.md` + `OpenMasjidAPPS/docs/BUILDING_AN_APP.md`. The real shape
(see the file itself for the alert descriptions and the reasoning comments):

```yaml
id: students
name: OpenMasjid Students
version: 0.53.0-dev.N        # X.Y.Z on main — §19
tagline: Tuition & fees for your madrasa — pay online, at the kiosk, or on the donation site
category: admin
icon: icon.svg
sso: true                # platform admin opens it signed-in (LAN, or the remote dashboard — §12)
notifications: true      # routine payment notices to the masjid webhook
stripe: true             # keys via GET /api/fabric/stripe — real charges (§13)
https: true              # REQUIRED: the parent portal embeds Stripe Elements (secure context)
tunnel: true             # public HTTPS uplink for parents + finance
domain: true             # learn our own public address at runtime (GET /api/fabric/site)
email: true              # transactional mail through the masjid's provider (POST /api/fabric/email)
whatsapp: true           # 0.50.0 — send through the masjid's own OpenWA gateway (§9, docs/WHATSAPP.md)
alerts:                  # declaring an id IS the authorization; the admin routes each one
  - id: autopay-disabled …
  - id: lookup-lockout …
  - id: reconcile-recovered …
  - id: payment-short …
  - id: past-due …
  - id: payment-refunded …
  - id: test …
fabric:
  provides:
    - capability: billing
commands:                # 0.50.0-dev.15 — what an admin runs by messaging the masjid's number
  - id: stats …          # ONE command, and it only READS (§5b of docs/WHATSAPP.md)
ports:
  - container: 8080
    label: Web interface
```

**The academic layer adds alert ids, and each one lands in the SAME commit as the code that raises it**
(§4a): `admissions-inquiry` (Phase 2) and `chronic-absence` (Phase 3) at least. Declaring an id here is
necessary and not sufficient — `raiseAlert` is answered `400 Unknown alert` for any id missing from **the
catalog entry the masjid installed from**, fail-soft and invisible, which is how `payment-short` was dead
for all of 0.43.0. `test/alerts.test.ts` fails the build when the code can raise an id the manifest does
not declare, **or when an event has no label in the web app's `en.json`**; both apply to every new id.
And both new events carry a `publicText` that **names nobody** — the per-event webhook-naming exception
(§9) is granted to `payment-received` alone and is not extended to either of these.

**A capability declared here is necessary and never sufficient — check the BUILT entry, not this file.**
OpenMasjidOS reads capabilities from the catalog entry the masjid installed from, so a key that does not
survive the catalog build does not exist as far as the platform is concerned. `whatsapp: true` hit exactly
that in 0.50.0: the manifest was right, the build was green, and every call was answered `403` because
`OpenMasjidAPPS/scripts/build-catalog.mjs` copied capabilities through a hand-maintained allow-list with no
`whatsapp` line — `email` survived, `whatsapp` vanished, and the failure surfaced in a different repo from
the mistake.

The catalog repo has since killed the class rather than the instance (`364f91b`): `scripts/capabilities.mjs`
is now the ONE list the builder both type-checks and copies from, so "validated here but forgotten in the
entry" is no longer expressible, and a test scrapes the documented manifest template in
`docs/BUILDING_AN_APP.md` and asserts every capability it offers survives into a built entry — in both
directions, so one cannot be wired without being documented. **So a new capability should now carry through
on its own.** Verify it anyway, because the cost of not verifying is a 403 nobody can diagnose from here:
`git show origin/dev:catalog.json` in the catalog repo is the only thing that answers "did it actually ship?".

**No install-time `settings:` on purpose** — installation is one-click, and everything a masjid needs (school
name, currency, logo, which OpenMasjidOS Stripe account to charge, email alert recipients) is collected
INSIDE the app by the first-run setup and Settings, persisted to `/data`. Same pattern as OpenMasjid
Donations: each app still owns its own config, and works with no platform at all.

**THE MASJID PROFILE IS READ, NEVER INJECTED** (0.54.0, `settings/masjidProfile.ts`). This section used to say the
platform has no masjid profile. It does now: `GET /api/fabric/masjid`, asked by the server with our own secret. Name,
logo, address, phone, email and website may each FOLLOW it. A followed value is read through when it is needed and
never copied over what an office typed, so theirs is still there if they switch back. A new install follows all six.
**An install that was already in use follows none** (migration 0047), because a name it typed, or a box it left blank,
was a decision; Settings shows "Yours" beside the masjid's and the office chooses. An older platform (404), an error
or a timeout changes nothing. **CURRENCY AND TIME ZONE ARE NEVER ON THAT LIST**: one relabels every past bill, the
other moves the day a card is charged. They are suggested, and a person confirms.

The compose **must reference** the Fabric env vars in `environment:` (`${VAR}` substitution — forget one and
the Fabric silently no-ops): `OPENMASJID_APP_ID`, `OPENMASJID_BASE_URL`, `OPENMASJID_APP_SECRET`, and
`OPENMASJID_PUBLIC_URL` (tunnel URL; empty when not exposed — var name owned by the OS work order, keep in
sync). The compose `image:` line is **digest-pinned per release** —
`ghcr.io/openmasjid-solutions/openmasjidstudents:<semver>@sha256:<digest>` (§19), never a floating tag.

---

## 11. THE SHARED CONTRACT — Fabric capability `students/billing` (v2)

> Source of truth for four repos. Copied verbatim into `docs/FABRIC_BILLING_CONTRACT.md`; the
> OS/Donations/Kiosk briefs point there. Version the contract (`"v": 2` in every response — v2 dropped the
> PIN from `lookup`; see `docs/FABRIC_BILLING_CONTRACT.md` §11.0 for the v1→v2 note and what a consumer must
> change). Consumers surface this capability as a **`tuition` campaign type** in their own campaign systems:
> the campaign shell (tile/card) lives in Donations/Kiosk, but everything inside it — label, lookup, balances,
> recording — is **fully managed by this container** via the methods below. **The parent portal (§13) does NOT
> change this contract** — portal/autopay payments are recorded internally and only touch §11.3 (a third
> `omos_app` value).

### 11.1 Transport (all four repos must agree)

- Consumers (Donations, Kiosk) call the **OS broker**, never this app directly:
  `POST ${OPENMASJID_BASE_URL}/api/fabric/app/students/billing/<method>` with header
  `X-OpenMasjid-App-Secret: <the CALLER's own secret>` and a JSON body.
- The core verifies the caller's secret + that the caller's manifest declares `fabric.consumes: [students/billing]`,
  then proxies to this app's published port at `POST /fabric/billing/<method>`, setting:
  - `X-OpenMasjid-App-Secret: <THIS app's own secret>` — proof the request came from the platform (only the
    platform knows our secret);
  - `X-OpenMasjid-Caller-App: donations | kiosk` — trusted caller identity, set by the core.
- **This app must:** 401 any `/fabric/*` request whose secret header doesn't match `OPENMASJID_APP_SECRET`
  (constant-time compare); ignore/strip client-supplied `X-OpenMasjid-Caller-App` on non-Fabric routes; never
  serve `/fabric/*` to tunnel-origin requests (defense in depth — the OS blocks the prefix too; we answer
  404). Limits: JSON only, ≤256 KB, respond < 10 s.
- Errors from this app: HTTP status + `{ "error": { "code", "message" } }`. Broker-generated errors arrive as
  `{ "fabric_error": { "code", "message" } }` (`target_not_installed`, `target_unreachable`, `timeout`,
  `not_granted`, `rate_limited`) — consumers must fail soft on those.

### 11.2 Methods this app provides

**`POST /fabric/billing/info`** — what consumers need to render the tuition campaign shell.
```jsonc
{ "v": 1 }
→ { "v": 2, "enabled": true, "schoolName": "An-Noor Weekend School", "currency": "usd",
    "tagline": "Pay tuition with your child's Student ID",
    "allowAdvance": true, "minAmountCents": 100,   // 0.41.0, additive
    // fee (0.51.0, additive): does the PAYER cover Stripe's cut? `enabled: false` is the shape every
    // consumer written before this already behaves correctly for; a null side means do not add one.
    "fee": { "enabled": true,
             "card": { "percentBps": 290, "fixedCents": 30 },
             "bank": { "percentBps": 80, "fixedCents": 0, "capCents": 500 } } }
// 0.54.0, additive. The request may carry, and the response may carry:
//   request  "campaign": { "state": "live" | "hidden" | "none", "payUrl"?: "https://…" }
//   response "stripeAccountId": "acct_…"   — an OpenMasjidOS VAULT id, never a key; absent = none chosen
// "enabled": true ONLY when the admin's switch is on AND there is at least one active student → otherwise
// consumers hide the campaign
// allowAdvance: a parent may pay when NOTHING is due (a term up front, a Ramadan lump sum) — consumers
// must offer the amount field at a zero balance, floored at minAmountCents. See the contract doc §11.0a.
```

**`POST /fabric/billing/identify`** — echo back WHO a typed Student ID belongs to, so a consumer can ask "is
this the right child?" **before** any balance appears. Call it first; that confirmation is what replaced the
PIN. Returns a first name + last initial and nothing else — no balance, no invoices, no siblings, not even
the family id.
```jsonc
{ "v": 2, "studentCode": "YUS1234" }
→ { "v": 2, "found": true, "student": { "studentCode": "YUS1234", "firstName": "Yusuf", "lastInitial": "I" } }
→ { "v": 2, "found": false }   // unknown / withdrawn / locked / external payments off
```

**`POST /fabric/billing/lookup`** — resolve a **Student ID** to a family + balance + sibling list.
```jsonc
// request — the ID alone (case/spaces/hyphens normalized here). No name, no PIN: v2 removed both.
{ "v": 2, "studentCode": "YUS1234" }
// Any mismatch — unknown ID, withdrawn child, locked ID, tuition payments switched off — gives an
// identical "found": false. `identify` and `lookup` share ONE per-ID lockout bucket (6 failures/hour),
// so probing through whichever endpoint answers faster gains nothing.
// 200 (found)
{ "v": 2, "found": true,
  "matchedStudent": { "id": "stu_1", "balanceCents": 20000, "creditCents": 0 },
  "family": {
    "id": "fam_x1", "label": "Ismail family",
    // NEVER full last names, DOB, or contact info. Per-child balance + credit, because bills are per child.
    "students": [{ "studentId": "stu_1", "studentCode": "YUS1234", "firstName": "Yusuf", "lastInitial": "I", "balanceCents": 20000, "creditCents": 0 }],
    "balanceCents": 20000, "creditCents": 0, "currency": "usd",
    // items (0.43.0, additive): what the bill is MADE OF, so a consumer lists tuition and a book fee
    // separately and a parent can pay one of them. sum(items[].balanceCents) === the invoice balance;
    // kind is tuition|charge|credit; a credit line reports 0. Pass the ids back as record-payment's
    // `lines` and that line is the one that gets settled (and STAYS settled — see §9's directed note).
    "openInvoices": [{ "id": "inv_9", "studentId": "stu_1", "label": "Tuition — Jul 2026", "dueDate": "2026-07-01", "balanceCents": 25000,
      "items": [{ "id": "iti_1", "label": "Monthly tuition", "kind": "tuition", "amountCents": 20000, "balanceCents": 20000 },
                { "id": "iti_2", "label": "Book fee", "kind": "charge", "amountCents": 5000, "balanceCents": 5000 }] }]
  } }
// creditCents (0.41.0, additive): money paid ahead. Non-negative, and at most one of the pair is
// non-zero — a DERIVED balance of 0 means "square" OR "paid ahead", and once an advance settles its
// invoice the credit is the only signal left (openInvoices is empty by then).
// 200 (not found) — same shape, same latency, whatever actually mismatched (no enumeration oracle)
{ "v": 2, "found": false }
```

**`POST /fabric/billing/record-payment`** — record an external payment. **Idempotent.**
```jsonc
// request
{ "v": 1,
  "idempotencyKey": "pi_3PabcDEF",           // REQUIRED, ≤128 chars. Convention: the Stripe PaymentIntent id.
  "familyId": "fam_x1",                       // REQUIRED — from a prior lookup in this session
  "studentId": "stu_1",                       // optional — the matchedStudent from lookup
  "amountCents": 15000, "currency": "usd",    // the TUITION — what the family owed. NOT the card total
                                              // when you grossed up for a fee (0.51.0, §11.2 info.fee).
  "feeCents": 330,                            // optional, 0.51.0: Stripe's cut, if you passed it on.
                                              // Informational — the ledger holds tuition only.
  "channel": "donations-web",                 // "donations-web" | "kiosk"
  "occurredAt": "2026-07-15T18:03:22Z",
  "externalRef": { "stripePaymentIntentId": "pi_3PabcDEF", "stripeChargeId": "ch_...", "stripeAccountId": "acct_..." },
  "students": [{ "studentId": "stu_1", "amountCents": 15000 }],       // optional per-child split
  "lines": [{ "itemId": "iti_2", "amountCents": 5000 }],              // optional; supersedes `students`
  "allocations": [{ "invoiceId": "inv_9", "amountCents": 15000 }],    // optional; omitted → oldest-due-first
  "payerNote": "paid by grandmother" }        // optional, ≤200 chars, displayed to finance
// 200 (first time)      { "v": 2, "recorded": true, "paymentId": "pay_71", "duplicate": false, "payments": [...] }
// 200 (replay)          { "v": 2, "recorded": true, "paymentId": "pay_71", "duplicate": true,  "payments": [...] }
// 404 unknown family    { "error": { "code": "family_not_found", "message": "…" } }
// 422 bad allocation    { "error": { "code": "invalid_allocation", "message": "…" } }
```
Surplus beyond open invoices becomes that child's credit. A recorded external payment fires a Fabric
notification, an audit entry, and a receipt to the household's guardians.

**`POST /fabric/billing/check`** — retry helper for consumer outboxes.
```jsonc
{ "v": 1, "idempotencyKey": "pi_3PabcDEF" }  →  { "v": 2, "recorded": true, "paymentId": "pay_71", "paymentIds": [...] } | { "v": 2, "recorded": false }
```

### 11.3 Stripe metadata contract (on EVERY tuition PaymentIntent, whoever mints it)

```
purpose            = students-billing        ← the discriminator; REQUIRED
omos_app           = donations | kiosk | students-portal    ← students-portal is set ONLY by this app (§13)
students_family_id = fam_x1                  ← REQUIRED (from lookup / known internally)
students_student_id = stu_1                  ← optional, the matched student
students_channel   = portal | autopay        ← set by this app, so reconciliation can tell them apart
students_fee_cents = 330                     ← 0.51.0: REQUIRED whenever the payer covered Stripe’s cut
```
**Never put a Student ID or a child's name in Stripe metadata, descriptions, or URLs** — metadata is visible
in Stripe dashboards and exports. Description: `School balance — <family label>`. **Receipts must say
"payment", never "donation"** — tuition is generally not tax-deductible; consumers exclude
`purpose=students-billing` from donation totals and year-end letters, and this app's own receipts follow the
same wording rule.

### 11.4 Reconciliation (this app's safety net — covers every channel)

Daily job + on-demand "Reconcile now" button (finance): fetch keys via
`GET ${OPENMASJID_BASE_URL}/api/fabric/stripe?account=<STRIPE_ACCOUNT>` (with our secret), list succeeded
PaymentIntents where `metadata.purpose == "students-billing"` since the last cursor, and record any whose PI
id isn't already an idempotency key — flagged `via: reconciliation`. It covers missed broker calls from
Donations/Kiosk **and our own portal/autopay intents**, and it is the only thing that resolves an autopay run
stuck at `pending`. The cursor is held back below anything that errored or is still settling, so nothing is
skipped. The push paths are optimizations; **money is never lost**, only delayed.

---

## 12. Auth, roles, SSO, tunnel — and the origin policy

- **App-local accounts are primary.** Username/email + argon2id, server-side sessions, HTTP-only `Secure`
  SameSite cookies, login rate-limited **per client IP and per account name** (§14) with generic errors.
  Usernames are one name whatever their case (§9). Admin/finance create staff users; forced password set on
  first login. Changing a password signs out that account's other sessions.
- **Parent accounts** (two doors, both land on a `guardian_users` link):
  1. **Invite** (default): finance/admin picks a guardian → the app emails (or prints, if mail is unavailable)
     a one-time invite link (CSPRNG token, 7-day expiry, single use) → parent sets a password.
  2. **Self-registration** (admin toggle, default ON): parent visits `/family/register`, enters **a child's
     Student ID plus a guardian email already on file for that child's family**, then verifies via emailed
     link. The on-file email is the load-bearing half: an ID alone can only *pay* (§11.2), so minting an
     ACCOUNT from one would be an escalation — requiring an address the office already recorded means the
     invite can only land in an inbox the school chose. Throttled per IP and per ID (the same lockout bucket
     the Fabric lookup uses).
  Password reset mirrors the doors: an emailed link when mail works; an office-sent link when it does not.
- **First run**: create the app `admin` (LAN only, naturally), then a guided setup covering the school, the
  look, the year and terms, classes, fee plans, payments, email, staff and the student import. No anonymous
  access to anything but the login/first-run/invite/register/reset pages, the open-by-design branding routes
  (`/api/logo`, `/manifest.webmanifest`, `/apple-touch-icon.png`, `/sw.js`, `/api/public/appearance`), and the
  secret-gated `/fabric/*`.
- **SSO fast-path**: per the platform spec — the backend forwards the incoming `omos_session`
  cookie to `GET ${OPENMASJID_BASE_URL}/api/auth/session` with `X-OpenMasjid-App-Secret`; on
  `{authenticated:true}` mint an app session as `admin`, capped at 1 h. Treat `username` as untrusted display
  text. Identity signal only. **On the LAN** that is the dashboard cookie, and the session is our own
  `students_session` cookie. **Over the tunnel** (0.52.0-dev.20) it is ONLY the per-app access token the
  remote dashboard's Open gives the browser (`a1.<handle>.<mac>` — `platformAccessToken`); nothing else the
  browser sent is forwarded, because the platform's check also accepts a password-only LAN dashboard
  session and only the access token proves the second factor. No cookie of ours is minted: the session row
  is keyed on the token itself and is honoured only on a request that still carries it — and the ingress
  forwards it only while the remote session is valid, so signing out of the dashboard, switching managing
  from outside off or changing the second factor ends the app session on the very next request.
- **12.4 Origin policy enforcement (DO NOT REGRESS):**
  - Every request is classified once in `security/origin.ts`. §12.4 originally said "`cf-ray` or
    `x-forwarded-proto: https` means tunnel", and that is unusable for an `https: true` app — the OS's own LAN
    TLS proxy sets `x-forwarded-proto` too, and *absence* of `cf-ray` is not proof of a trusted LAN (a request
    straight off the internet to an unfirewalled port has no `cf-ray` either). So `lan` is granted only on a
    POSITIVE signal: **the effective client IP is private/loopback/link-local — or a Tailscale address (`100.64.0.0/10`,
    0.54.0-dev.2)** — and `cf-ray` still forces
    `tunnel`. Forwarded headers are trusted only when the TCP peer is itself local. The full reconciliation is
    in `docs/DATA_MODEL.md`. Note the safe failure direction: spoofing toward `tunnel` only ever **removes**
    privileges.
  - `admin` **password login attempts from tunnel are refused** (the same generic error as a wrong password,
    verified against a decoy hash — so the admin password is never tested from the internet) and
    **existing `admin` sessions presented from tunnel get 403** — both, so a LAN-minted admin cookie is
    useless remotely. **The one admin a tunnel request may be is the one OpenMasjidOS vouches for on that
    request** (SSO above; `roleAllowedFromOrigin(role, origin, platformVouched)`), every procedure and every
    printable document alike. An admin's password is never reset by emailed link (`resetRequest` sends
    none; `resetConfirm` refuses an admin's token over the tunnel). The login page over the tunnel keeps
    its password box, because finance and parents sign in there with their own passwords by design; the
    note above it tells an admin to open the app from the OpenMasjidOS dashboard instead. Saying "that is
    an admin account" on a failed sign-in would be the role oracle §14 forbids.
  - `finance | parent` allowed from both origins. `/fabric/*` refuses tunnel-origin outright (§11.1).
  - **The public inquiry routes (`/public/inquiry*`) are reachable from BOTH origins with no session at
    all, and that is the point of them** (§4a Phase 2). They are plain Fastify routes registered before
    the SPA fallback and **excluded from the tRPC role/origin middleware**, which is exactly why every
    control on them is stated explicitly in §14 rather than inherited. They are **not** a Fabric
    capability and must never live under `/fabric/*`, whose whole shape — secret-gated, LAN-only, 404 over
    the tunnel — is the opposite of what a public embeddable form needs. Reading an inquiry *inside* the
    app is `adminProcedure` like everything else in §4a, and therefore the LAN, or the platform's
    two-step SSO from outside (above).
  - **`cf-ray` short-circuits before the IP is examined**, so `lan` depends on the ADDRESS a client
    reached the app by, never on the network it is sitting on: a phone on masjid Wi-Fi that opens the
    bookmarked public URL is `tunnel`. That is correct and stays. **Say so at the door**: the login page
    over the tunnel tells an admin to open the app from the OpenMasjidOS dashboard instead
    (`auth.adminTunnelNote`) — without saying whether any account is an admin's.
  - The policy lives in one middleware consulted by every tRPC procedure; per-procedure overrides are
    forbidden without a CLAUDE.md change.
- **Tunnel niceties**: absolute links/QRs/invite emails use the public URL the platform reports (`domain:
  true`), falling back to the `OPENMASJID_PUBLIC_URL` mirror; the session cookie's `Path` is scoped to the
  mount prefix so it is never sent to a sibling app on the same tunnel domain (sign-out clears it at "/" as
  well); with no access token on the request there is no SSO — fall back to app login silently.
- **The mount prefix is read PER REQUEST** (`http/basePath.ts` `mountOf`, 0.52.0-dev.20). Through the
  tunnel it is the request's first path segment (shape-checked, as the platform's ingress routes only an
  app's own `/<path>`); on the LAN it is the env mirror's, exactly as before. The env mirror alone was wrong
  for an app not shared online (it is empty, yet the remote dashboard still opens the app at `/<path>/`),
  after a rename, and while the Fabric site lookup is cold — the shell then went out with `<base href="/">`
  and loaded its script from the platform's dashboard: a white screen. The shell's `<base href>`, the cookie
  Path, the service worker's scope and every URL a page or a tRPC call builds back to us use the request's
  own mount (`mountFor`, `ctx.base`).

---

## 13. Payments in this app — parent portal pay-now, autopay, refunds

> The Donations/Kiosk flows still exist for walk-ins and families without portal accounts; the portal is the
> first-class path. **One rule above all: card data never touches our server** — Stripe Elements in the
> browser, PI/SetupIntent confirmation via Stripe, our backend only ever sees Stripe ids.

### 13.1 Stripe client & keys
- On boot (and on settings change) fetch the configured account's keys over the Fabric:
  `GET ${OPENMASJID_BASE_URL}/api/fabric/stripe?account=<account>`. Publishable key → the browser; secret key
  → server memory only (never DB, never logs). If the platform is unreachable, payment features report
  "temporarily unavailable" and everything else keeps working — and a failed reload clears the previous
  client rather than leaving it live, so an account switch cannot keep charging the old account.
- Each household that saves a method or enables autopay gets a **Stripe Customer** (id on `families`).

### 13.2 Pay now (parent, Elements)
1. Parent picks an amount (full balance pre-filled; ≥ `MIN_PAYMENT_CENTS`; optional per-line ticks).
2. Server creates a PaymentIntent: amount, currency, customer, **metadata per §11.3**
   (`omos_app=students-portal`, `students_channel=portal`, `students_family_id`), description
   `School balance — <family label>`, `automatic_payment_methods` enabled so the household is offered whatever
   the masjid's account has switched on.
3. Browser confirms with Elements.
4. **The ledger truth lands on the RETURN**, not a webhook: `portal.confirmPayment` retrieves the PI, checks
   it is ours and this household's, and records it (channel `portal`, idempotency key = the PI id). The ticked
   lines become the payment's stored instruction.
5. Email receipt (wording: "payment", never "donation"). Alert to whoever the office listed.

### 13.3 Autopay (saved method + our scheduler — NOT Stripe subscriptions)
- **Enroll**: the parent adds a method (SetupIntent, `usage: off_session`) and toggles autopay for the
  household; the consent timestamp is stored.
- **Reconcile, then charge** (0.54.0, `reconcileThenAutopay`): the 06:00 job reads Stripe first and charges
  nobody if it could not, and neither autopay nor the portal starts a charge while the family has one on its
  way (`payments/inFlight.ts` — a bank payment takes days to settle).
- **Run**: daily scheduler (croner) per household with autopay ON: sum open invoice balances with
  `due_date <= today`, capped at what the household's derived balance actually says it owes; if > 0, create an
  `autopay_runs` row (UNIQUE family+date — our idempotency), then an **off-session PaymentIntent** with a
  Stripe idempotency key derived from the run id. An off-session confirm returns its outcome synchronously, so
  a success is recorded there and then (channel `autopay`).
- **Decline / SCA ladder**: retry on day +2 and day +5, and **each attempt tries the NEXT saved method in the
  household's own order** (0.48.0) rather than presenting the same declining card three times. Email the
  parent on each failure with a pay-now link. After the third failure: **auto-disable autopay**, email the
  parent, alert the office. An indeterminate outcome (network error) is left `pending` and never counted as a
  strike — reconciliation resolves it, and the pending-run guard blocks a re-charge meanwhile.
- Finance sees autopay status on a household's billing record, including which method will be charged; admin
  can SEE which method will be charged. **Nobody but the parent can switch it off** — `portal.setAutopay`
  is `parentProcedure` and there is no staff equivalent, so an office asked to stop a charge has to talk
  to the household. (§5 and this line both claimed an admin force-disable until 0.50.0; it was never
  built. Left as a gap rather than papered over: the consent is the household's and so is the card.)

### 13.4 There is NO Stripe webhook
This is a deliberate architecture choice and the docs used to say the opposite. Every payment reaches the
ledger by one of four **pull** paths: the Fabric `record-payment` call (Donations/Kiosk), the portal's
confirm-on-return (13.2.4), autopay's synchronous confirm (13.3), and the daily reconciliation (§11.4). There
is no `/api/stripe/webhook` route, no signature verification and no webhook endpoint registration, because
there is nothing for a webhook to tell us that reconciliation will not — and a webhook is an internet-facing
route that must be exposed, verified and kept in step with Stripe's event catalog. `stripe_events` is the
vestigial table from that design (§9). **A refund is the one Stripe call that changes our ledger
immediately** (`payments/refunds.ts`): Stripe first, then the mirror rows.

### 13.5 Failure doctrine
- No tunnel / a browser that never returned → reconciliation records the PI within a day.
- Stripe down / keys unavailable → pay-now, autopay and **card refunds** pause visibly and say so; cash
  reversals, the ledger and everything else are unaffected. Autopay runs skipped while paused are picked up by
  the next run (the due-date query is stateless).

---

## 14. Sensitive data & security invariants — DO NOT REGRESS

This is the org's most sensitive app — **records about children, internet-facing, moving money**. Every
invariant here is load-bearing:

- **Data minimization**: **no SSNs, no photos, no uploaded files.** DOB optional. `lookup` (§11.2) never
  returns full last names, DOB, addresses or guardian contact. Saved payment methods store **type, brand,
  last4, expiry, wallet, bank name, account type — never a PAN, never a routing number, never a holder
  name**. The parent portal shows a household only to users linked via `guardian_users` — tested per
  procedure.
- **MEDICAL FIELDS ARE THE ONE AMENDMENT TO THAT RULE, AND THEY ARE AMENDED RATHER THAN EXCEPTED**
  (0.52.0, Hasan's explicit sign-off). This line read "no SSNs, no medical fields, no photos" for the
  whole life of the project and a code comment in `db/schema.ts` cites it. Medical notes, allergies and
  emergency medical consent are now **in scope** (§4a Phase 1) because an office that cannot write down a
  child's allergy keeps it on paper in a drawer, which is worse in every direction. **SSNs and photos are
  not amended and stay forbidden** — the photo was in the original brief and Hasan removed it.
  This is the most sensitive field this app will ever hold, on an internet-facing app about children, so
  the conditions are the amendment and not decoration:
  - **Off unless an office turns them on.** They are fields in the Phase 1 registry like any other, and
    the registry ships with the medical ones **disabled**.
  - **Admin only, through the role-keyed column allow-list in `people/fields.ts`** (§5's medical wall,
    §9). **Finance never sees them** — and the default without that mechanism is the opposite, because
    `familyGet` is `adminOrFinanceProcedure` doing a bare `SELECT` and finance renders the same component.
  - **Never READ BACK to a family, in any text of any alert, in a log, in a CSV a non-admin can run, in
    a Fabric response, or in Stripe metadata.** Not "not by default" — never. The parent portal has no
    medical field on any screen and gains none.
  - **THE ONE PLACE A FAMILY MEETS THEM IS THE ADMISSION FORM, WHERE THEY ARE ANSWERING ABOUT THEIR OWN
    CHILD** (0.52.0-dev.12, Hasan's explicit sign-off: "if medical questions are enabled in settings,
    show in admission form"). This is a narrowing of the line above rather than a hole in it, and the
    distinction is the whole of it: **providing is not disclosure.** A parent typing their child's
    allergy into an intake form is telling the madrasah something; a screen showing them what the
    office has since written about their child is the thing the rule exists to prevent. So:
    - the fields appear **only if the office enabled them** in the registry — the same switch, not a
      second one, so a madrasah that keeps no medical information is never asked for any;
    - they are **WRITE-ONLY on that form. Nothing stored is ever pre-filled into a medical box**, which
      is exactly why they are on the ADMISSION form (a child who does not exist yet, so there is
      nothing to show) and **not on the re-admission form**, which is pre-filled by design and would
      hand a family back the office's own notes about their child;
    - what comes back is **inert like the rest of the submission** and is written only when an admin
      approves it, so nothing a stranger with a link types lands on a record unreviewed;
    - and it changes **nothing** about who may read one afterwards: admin only, through the same
      role-keyed allow-list — on the LAN, or from outside only through the platform's two-step SSO
      (§12.4).
  - **The DB file is already a secret** (§9) and these fields do not change that; what they change is the
    cost of getting the allow-list wrong, which is why it has its own tests and its own mutation check.
- **ATTACHMENT RULES — written so that §4's citation resolves to something.** §4 said for several releases
  that attachments would come back "with §14's attachment rules intact", and §14 had no such rules: the
  identical dangling-citation defect §14 recorded about *itself* in 0.51.0-dev.17. **There is still no
  upload path and none is planned** (§4 ❌ — photos and admission documents are both out). If files ever
  come back, **the first commit of that work writes the rules into this bullet and nothing uploads before
  it**, and it must answer all six of these, because each is a hole that exists today:
  1. **Where files live, and whether they are inside the backup guarantee.** `db/snapshot.ts` `VACUUM
     INTO`s **only the SQLite database**, so anything else on `/data` falls outside the one restorable
     copy this section promises. Either the snapshot grows to cover them or the docs say plainly that it
     does not.
  2. **Size and type**, enforced server-side by **magic bytes and not by filename or content-type** — the
     precedent is the school logo, which is a `data:` URI in a settings row, magic-byte checked, capped.
  3. **The body limit.** `index.ts` sets a 1 MiB JSON cap and there is no multipart plugin anywhere;
     uploads get their own route and their own limit, never a raised global one.
  4. **Who may read one back**, through an authed route that re-checks the role × origin matrix per
     request with `no-store`, `nosniff`, `no-referrer` and `default-src 'none'` — like every printable
     document, and never through a widened existing predicate (see the report-card rule below).
  5. **Never from an unauthenticated surface.** The public inquiry form takes no files, ever.
  6. **What deletion means** when money or a record references the file.
- **THE PUBLIC INQUIRY ENDPOINT IS THE ONLY NEW UNAUTHENTICATED WRITE SURFACE IN THE ACADEMIC LAYER, AND
  IT STAYS THAT WAY** (§4a Phase 2; full spec in `docs/ADMISSIONS.md` §2). Nothing else in admissions or
  academics is reachable without a session — **and the admission form added in 0.52.0-dev.12 did not
  change that**, which is worth stating because it looks at a glance like a second one. Every door into
  it carries a token: the family's one-time link, or tablet mode's revocable device token (§5). A
  token is not a session, but it is not nothing, and "somebody has to have been given something" is
  the line this invariant is actually drawing. Its controls, each load-bearing: **identical response every
  time** — stored, deduplicated, honeypotted or rate-limited all return the same acknowledgement, so
  submitting can never reveal whether a child, an email, a household or a Student ID is already known
  (the same no-enumeration rule `lookup` follows, on a surface with no lockout to fall back on); **a
  honeypot field and a minimum time-to-submit**; **rate limits per IP and globally, with IPv6 folded to
  /64 before keying** — **DONE AHEAD OF THE FORM (0.52.0-dev.6), because it was a live defect and not
  only a prerequisite.** `clientIpFrom` returned the full address, so one /64 was 2^64 distinct keys
  against a limiter that evicted oldest-first past 50,000, and `rateLimit.test.ts` asserted that
  consequence out loud (flood 50,200 junk keys, and a key at its cap is allowed again). That forgave a
  **block**, and a block is the control: `codeLookupLimiter` is keyed on the Student ID the caller
  SUPPLIES, so somebody sweeping the ID space generated the flood for free and unlocked the codes they
  had just locked. Eviction is now ordered — dead entries, then unblocked ones, never a live block —
  and a saturated map stops admitting new keys rather than growing: `SubmitLimiter` fails CLOSED
  (public surfaces), `LoginLimiter` stops tracking (locking every parent out of the portal is worse,
  and the per-account limiter is the second layer). `security/origin.ts` `rateLimitKey` is the ONE
  place a request becomes a key (§16) and there is deliberately no raw client-IP helper left beside
  it; **field-length caps
  and a route body cap**; **a global daily ceiling**, above which the form answers identically and stores
  nothing; **`frame-ancestors` from a Settings origin allowlist, never `*`**; an office switch to disable
  embedding entirely and to close inquiries for a year; **everything stored inert and escaped at every
  render**; **no captcha by default**, because a masjid with no outbound internet must still be able to
  take an inquiry; and **nothing submitted ever reaches a log line** — not the name, the email, the
  message, or a truncated preview. That last one is §14's no-PII rule plus one addition worth saying:
  the body is attacker-controlled, so logging it would also make the log a place to inject.
- **ACADEMIC RECORDS ARE MINORS' RECORDS AND A REPORT CARD GETS ITS OWN ROUTE** (§4a Phase 5).
  `canServeStatement` is the single predicate behind all four existing printable routes — the household
  statement, the per-child invoice, the family sheet **and the class Student ID sheet**. Widening it so a
  parent can fetch a report card widens it for all four, and `statementRoute.test.ts` says what that
  costs: the ID sheet is "every child's ID … a leak there is the whole install, not one household." So a
  parent report card is a **new route with a new predicate**, parent-scoped through `familyAccess.ts`,
  serving **finalized cards only**, carrying the same headers every printable document carries. The test
  that proves it asserts, in the same file, that the ID-sheet route is still unreachable for a parent —
  so the two cannot drift apart.
- **Origin policy (§12.4)** is a security invariant, not a preference: admin PASSWORD auth is impossible via
  tunnel, both at login and at session-use time; from outside an admin is only ever the platform's two-step
  SSO, re-proved by the access token on every request (§12).
- **A Student ID is the whole credential on the payment path, and it is GUESSABLE — the limiter is the
  control, not a secret**: `ABC1234` is ~10k guesses per name prefix, so lookups are throttled per-IP by the
  consumers, per-caller by the broker, **and per-ID here** — 6 failed probes/hour locks that ID for an hour
  and raises an admin alert. `identify`, `lookup` and parent self-registration **share one bucket** so
  failures cannot be laundered across endpoints. Uniform `found:false` for every mismatch flavour. This is
  safe only because of how narrow the ID's authority is (see a balance, pay it) — if a future feature would
  let an ID *do* anything more, it needs a second factor first. IDs never in logs or Stripe metadata.
- **Internet-facing rate limits, per-IP AND per-account**: login (both, 0.48.0), invite accept, reset request,
  reset confirm, self-registration. The per-account login bucket is deliberately looser than the per-IP one
  because its key is attacker-chosen — see `security/rateLimit.ts` for the trade-off, which is stated there
  rather than left implicit.
- **Invite/reset/verify tokens**: CSPRNG, single-use, expiring, stored **hashed** — like session tokens, so a
  stolen DB row cannot be replayed as a cookie or a link.
- **Card data never touches the server** (Elements only); the Stripe secret key lives in memory only; nothing
  else imports the SDK.
- **WhatsApp is the weakest channel here and is treated as one** (0.50.0). Nothing auth-critical is sent on
  it — no invite, no reset, no verification link, no one-time code — because the number can be banned
  overnight and that day must not be the day nobody can sign in. No Student ID, no card details, and **no
  message body is ever logged or stored**, on any path including failures. Both are tested, not assumed.
- **No PII in logs** — ids, codes and counts only; never names+amounts together; Fabric bodies never logged.
- **A THIRD-PARTY SINK GETS THE DE-IDENTIFIED TEXT, AND THIS SECTION IS WHERE THE CODE THINKS THAT RULE
  LIVES.** Eight comments across `alerts/`, `fabric/platform.ts`, `payments/refunds.ts`, `billing/pastDue.ts`
  and `whatsapp/templates.ts` cite "(§14)" for it, and until 0.51.0-dev.17 there was no sentence here to
  cite — the rule was written only in §9, so every one of those citations pointed at nothing. It is: an alert
  reaching a sink this app cannot see carries **no name, and no name beside an amount**. The
  OpenMasjidOS alert channel (`raiseAlert`) is unconditionally such a sink. The masjid webhook is one **by
  default**, and is the single exception an office may lift for itself — narrowly, per event, admin-only and
  audited; see §9 for why eligibility is declared per event rather than as one switch. A **Student ID** and
  card details are exempt from any exception and never travel on either.
- Role checks server-side on every procedure; **parent household-scoping enforced in queries**.
- **Printed documents are minors' records**: served only through the authed route that re-checks the role ×
  origin matrix on every request, with `no-store`, `nosniff`, `no-referrer` and a CSP whose `default-src
  'none'` means an injected reference cannot phone home. Every interpolated value is escaped; the accent
  color and the logo are re-validated on the way out (a hex pattern, and magic bytes) because they land
  inside a `<style>` block and an `<img>` on a page a browser renders.
- **The SPA shell** is `no-store` (a cached shell is how an update becomes a no-op) plus `nosniff` and
  `no-referrer` — the invite/reset pages carry a token in the query string, and a referrer is not the place
  for it (0.48.0).
- **Dates on the money path are validated** (§9): a date column is compared as text, so a non-ISO value is a
  silent, permanent fault rather than an error.
- Audit log append-only; payments immutable (reversals only); Drizzle-bound SQL only, never string-built;
  CSV formula-injection escaping (`=`,`+`,`-`,`@`,tab,CR prefixes) on every exported cell, because guardian
  names and payment memos are attacker-influenced strings.
- Fabric provider: constant-time secret compare, zod before logic, 401 first, tunnel 404 first of all;
  idempotency at the DB.
- Backups: `/data` contains minors' PII and every payment record — document that admins must treat backup
  files carefully. The 30-minute `VACUUM INTO` snapshot exists so a live-volume tar always contains one
  restorable copy.

---

## 15. Design & voice

Inherit the org design system (OpenMasjidOS `CLAUDE.md §14`, and the org's **app UI/UX spec**): calm,
dignified, masjid-themed; **cyan primary by default and FIVE admin-chosen accents** (cyan, teal, sky,
violet, gold); dark default; Motion springs; WCAG AA; geometric motifs only — **never sacred text as
decoration**.

> **THE STAFF PANEL AND THE PARENT PORTAL NOW LOOK DIFFERENT, ON PURPOSE** (0.54.0). Admin and finance follow
> OpenMasjidOS's newer flat console: a 50px top bar, a 50px rail (a bottom bar below 900px) and crisp outlines.
> `App.tsx` wraps both in `.staff-console`, and `styles/console.css` (the shell and its colors, copied from
> OpenMasjidOS) and `console-pages.css` (the older classes, drawn flat) start every rule there. The parent portal
> and the sign-in pages keep the glass, and `console.test.ts` fails if a staff rule could reach them. A color for
> the staff panel therefore goes in `console.css`, not `tokens.css`. The year view prints from inside this shell,
> so whatever `.staff-console` colors must be turned to ink again in the print block of `console-pages.css`.
>
> **It has two styles, and OpenMasjidOS picks: Colorful (the default) or Plain** (`data-style` on `<html>`, from the
> `#omos=` hand-off, the appearance relay and `settings.shell`). Colorful gives staff pages this app's own amber,
> whichever accent is chosen, on raised cards; Plain is the accent on flat ones. Draw a panel on `--card` and what
> is sunk into it on `--well`, never on `--bg`, or it is right in only one of the two. **The name in the staff top
> bar is the MASJID's**, from `settings.shell`, and blank if OpenMasjidOS has none; the school's own name is used
> there only without OpenMasjidOS.

> This line said "emerald primary, gold accents" until 0.52.0-dev.18 and had never been true of this
> repo: `tokens.css` is the platform's port and has always been cyan `#22D3EE`. Corrected rather than
> annotated, because a design rule nobody can check against the code is how the next person picks the
> wrong colour on purpose.

> **The admin pages also run inside the OpenMasjidOS dashboard's page** (0.54.0, `lib/embed.ts`): a frame on the
> LAN, with OpenMasjidOS's top bar in place of ours. It counts only when the address says so AND our own server
> names that same dashboard. Three rules follow. **A form holding something typed and not saved calls `useUnsaved`**,
> or the dashboard leaves it without asking. A link for another device or a printed page goes through `shareable`,
> `printable` or `directOrigin`, because the frame's own port lets only that admin in. And nothing may open another
> site in the frame itself. **OpenMasjidOS keeps the frame open while another page is showing**, so anything that
> repeats by itself asks `isVisible` first (`refetchInterval` already stops). Finance, parents and the direct address never see any of this.

> **Light mode is the one exception** (0.54.0): its primary is `#0369A1` with white ink, one step darker than
> the platform's port, because the platform's blue is too pale for link and label text on a light panel.
> `styles/inkContrast.test.ts` holds it. The accents an admin picks still use the platform's values.

**AN ACCENT CARRIES ITS OWN INK, AND THE PAIR IS SET TOGETHER OR NEITHER IS** (0.52.0-dev.18). The
admin picks one of five at the platform level and this app follows it live (`lib/appearance.ts` reads
the `#omos=` launch fragment before first paint and polls the same-origin relay after). `applyAccent`
set `--color-primary` and `--color-btn` and NOT `--color-on-primary` — so in the LIGHT theme, where
the stylesheet's ink is white because light's own primary is a deep blue, switching to any other
accent put white on a bright fill: **gold 1.67:1, teal 1.86, sky 2.14, violet 2.72**, on every filled
button in the app. Dark was unharmed because its ink is already near-black, which is exactly why the
bug was invisible to anybody developing in the default theme.

**AND INK ON A FILLED ELEMENT IS WHERE CONTRAST ACTUALLY FAILS.** `--color-on-danger` was missing from
our port entirely and `.btn--danger` hardcoded `#fff` — **2.77:1** in dark, on erase-a-student,
delete-an-inquiry and refund-a-payment. The token now exists in both themes; the override lives in
`shell.css` because `app.css` is a verbatim port and a fix written there is lost to the next re-sync,
silently. `styles/inkContrast.test.ts` COMPUTES the ratios rather than asserting the hex values
somebody typed — a palette can be internally consistent and unreadable — and it guards `applyAccent`'s
source shape too, because the table was never the problem: the values were right and the function set
five custom properties instead of six. Apply the Fabric appearance payload; the same-origin `/api/public/appearance` relay keeps the
look in step at runtime.

**Platform-family UI parity is a requirement, not a vibe.** A masjid admin opening this app from the
OpenMasjidOS dashboard should not be able to tell they left it — and that includes the **`/admin` route
tree**, not just the parent portal. Concretely: the same Tailwind v4 token architecture (`tokens.css`,
`data-theme="dark|light"` flip — no hardcoded hex anywhere), the same ported glass component set, the same
Motion spring presets, the same typography stack, the same cyan palette with its five admin-chosen accents, arch-topped-card motifs,
skeleton shimmer loaders, staggered grid entrances. The ported files (`tokens.css`, `app.css`, `glass.css`,
`Glyphs.tsx`) are kept **structurally identical to upstream** so theme fixes re-sync cleanly — every
deviation goes in `shell.css` / `admin.css` instead, and anything that must differ carries a one-line comment
saying why. Same-org AGPL, so copying these between OpenMasjid-Solutions repos is allowed and encouraged.

**THE MATERIAL HAS A FRAME BUDGET, AND `backdrop-filter` IS ALL OF IT** (0.51.0-dev.16). Every element
carrying one is its own render surface — the browser blurs everything painted behind it and recomputes
the whole job whenever that changes — so the count is what matters, not the blur radius. glass.css states
this itself ("PERFORMANCE CAP — a glass pane inside a glass pane must not re-blur") and caps only `.glass`
and `.glass-raised`; **`.glass-inset` was never capped**, and it is on every input, select and inset panel
in the staff shell: 286 across the app, 27 inside ONE family's billing record, all of them in one
scrolling container. That is the whole of "scrolling a billing record is terrible". The four corrections
live in **`shell.css`'s paint-cost block**, because the ported files must stay re-syncable, and
`styles/paintCost.test.ts` fails the build if any of them is lost. Three rules worth carrying forward:

- **An inset inside glass has nothing left to blur.** Its parent already flattened the page behind it, so the
  visible delta is nil and the cost is a render surface per input. The same is true of any opaque surface —
  `ul.picker-list` and `div.menu` reached the same conclusion by their own routes.
- **`filter` is not free, and `both` makes it permanent.** `winIn` animated `filter: blur(6px) → blur(0)`
  and was declared `both`, so the final value stayed applied for the life of the window — and
  `filter: blur(0)` is not no filter: it holds a render surface and makes the element a BACKDROP ROOT, so
  every frosted descendant re-blurred the window's own scrolling content on every frame, forever, for a
  blur of zero pixels. Animate opacity and transform; nothing else.
- **A forever-looping decoration behind glass is a forever-looping repaint**, because it dirties every frosted
  surface above it on every frame. There is none left: **the page is one flat color, `--scene-base`** (0.54.0), with
  no wallpaper, gradient or pattern, and a `wallpaper` the platform sends is ignored. Do not re-port
  `SceneBackground` from upstream; `inkContrast.test.ts` holds text on the flat page to AA. And when overriding a ported rule, override **every branch of it** — a media query adds
  no specificity, so a two-class override wins inside app.css's `prefers-reduced-motion` block too.

**Madrasa-first, localizable, never hardcoded**: madrasa-native wording ships as **defaults and i18n
strings**, and the office can rewrite the sentences on a family's printed sheet in Settings. **The parent
portal is the face of the madrasah** — highest polish bar, phone-first (big tap targets, bottom nav,
one-thumb payment flow), and since 0.48.0 the staff shell allows for a phone's notch and home bar too.
**The printed documents are the artifacts families keep** — a dignified header (school name, period, the
madrasah's own logo and color), clean tables, the org's geometric restraint, and they must look right printed
in black-and-white on a masjid photocopier. Voice: plain and warm for parents (✅ "Your balance is $350" /
"Autopay is on — we'll charge your Visa ···4242 when tuition is due" ❌ "off_session PaymentIntent
requires_action"), and for staff (the finance manager is a volunteer, not an accountant). Errors: one friendly
sentence + what to do next; details to the log. **A confirmation dialog says what will actually happen**, and
only appears where something is hard to undo — a dialog on a harmless action is how people learn to click
through the ones that matter.

---

## 16. Coding conventions

Everything in OpenMasjidOS `CLAUDE.md §15` applies (clarity over cleverness; comment the *why*; strict TS;
shared types via a type-only `AppRouter` import; zod at boundaries; typed friendly tRPC errors; never log
secrets). Additions:

- **One place decides, and the comment says so.** All money math in `billing/ledger.ts`; one
  `ledger.record`/`recordSplit` used by the Fabric provider, the portal, autopay, reconciliation and the
  manual-payment UI. One `billing/lines.ts` for what a bill is made of and in what order. One
  `alerts/index.ts` for who hears about an event. One `schools/index.ts` for school scope. One
  `settings/dates.ts` for every date edge. One `auth/usernames.ts` for how a username matches. One
  `payments/methods.ts` for what a saved method is and what order they are tried in. One
  `payments/fees.ts` for whether a payer covers Stripe’s cut, and for what a PaymentIntent’s amount means
  once it has. One `payments/stripe.ts`
  that imports the SDK. One `whatsapp/index.ts` for whether a WhatsApp message goes out and to whom, and one
  `whatsapp/numbers.ts` for what a number is on the wire. Adding a second place is the bug.

  **The academic layer adds seven more, one per phase it lands in** (§4a): one **`people/fields.ts`** for
  what a student field is — whether it exists, whether the office disabled it, and which roles may see it
  (§5's medical wall, §9); one **`structure/enrollment.ts`** for moving a child between classes, writing
  the enrollment row and the current pointer together; one **`structure/calendar.ts`** for whether the
  madrasah teaches on a given day, so a denominator cannot differ between two screens; one
  **`attendance/derive.ts`** for every rate, count and streak; one **`academics/derive.ts`** for every
  percentage, weighted average and band, rounding **once**; one **`admissions/transition.ts`** for moving an inquiry
  along the pipeline — the one writer of a state, of the `inquiry_events` trail and of the audit row
  beside it (BUILT, 0.52.0-dev.7); one **`admissions/convert.ts`** for turning an
  inquiry into a student; one **`admissions/fees.ts`** for raising an enrollment fee, which it does
  through the existing charge procedures rather than beside them; and one
  **`admissions/readmission.ts`** for what a returning family's answer changes — its `diffSubmission`
  is used by BOTH the office's preview and the approval that applies it, which is what makes "preview
  and commit agree" a property rather than a hope.

  And one that is a list rather than a decision, but decays the same way: **`structure/blockers.ts`**,
  what still points at a school or a school year and therefore refuses its delete. It was two
  hand-written count lists inside two procedures, and Phase 2 added three `RESTRICT` references
  without either being revisited — so a masjid that assigned one inquiry to a second school could
  never delete that school, and got "Something went wrong at our end" forever (§18 forbids exactly
  that). Phase 3 adds `enrollments`, `sessions` and `closure_days` pointing at a year; **adding a
  RESTRICT reference to `schools` or `school_years` means adding a count there.**

  Two more landed with Phase 2 that are not academic at all, and both replaced copies rather than
  adding a place: **`auth/tokens.ts`** (the one place a one-time link token is minted, hashed and
  checked — invites, resets and both admission links now share it, where there had been three copies
  of the same twenty lines) and **`people/create.ts`** (the one implementation of "create a student",
  lifted out of `trpc/people.ts` so admissions could reach it without a second thing that mints a
  Student ID its own way).
- Unit tests for the ledger: exact pay, partial, overpay→credit, multi-invoice, replayed idempotency key,
  reversal, refund, and one per channel.
- `/fabric/*`, the printable documents and the PWA files are plain Fastify routes registered before the SPA
  fallback, excluded from any session middleware but gated by their own checks (secret / cookie + role +
  origin / nothing to gate).
- Every string through i18next — **including the ones a settings screen generates**, which is checked by a
  test (§9's alert rule). Logical-property RTL-safe layouts; migrations forward-only, with
  `--> statement-breakpoint` between statements and a `_journal.json` entry.

---

## 17. Build & run commands (keep these working)

```
npm install         # all workspaces
npm run dev         # server + web, hot reload (server :8080; Vite :5173 proxying /trpc, /api,
                    #   /fabric, /statements, /sheets, /invoices)
npm run build       # build web (vite — NO typecheck) then server (tsc). Types: npm run lint.
npm run lint        # tsc --noEmit across both workspaces (there is no eslint in this repo)
npm run test        # vitest — both workspaces
npm run image       # build & tag ghcr.io/openmasjid-solutions/openmasjidstudents:local
```

> The local build tag is `:local`, **not** `:dev`. `:dev` is now a published moving tag (the development
> update channel), and Docker prefers a local image over pulling — so a local build tagged `:dev` would
> silently shadow the real dev image for anyone running `docker compose up` on the `dev` branch, and
> they would be testing their own stale build while believing they were on the channel.

**Test on Linux, not on Windows.** The app ships as a Linux container and CI runs on Ubuntu; a Windows run
uses win32 native binaries (better-sqlite3, argon2) that never ship. Use a WSL2 Ubuntu clone on ext4 —
never `npm ci` against `/mnt/c`, which would overwrite the Windows `node_modules` and thrash both.

Dev: `.env` with fake Fabric vars; curl fixtures for `/fabric/billing/*`; Stripe **test mode** for the
payment paths (there is no webhook to forward — see §13.4); a small mock of `/api/auth/session` and
`/api/fabric/stripe` in `packages/server/test/`. Simulate tunnel origin locally by sending `cf-ray: dev`.

---

## 18. Definition of done (any feature)

Builds via `npm run build`; `npm run lint` (`tsc --noEmit`) clean; the ledger / Fabric-contract / origin-policy tests pass;
**role × origin matrix verified for touched routes** (a password- or LAN-made admin session over simulated
tunnel gets 403 while a platform-vouched one passes; a parent token literally cannot fetch another
household — tested, not assumed); works light+dark, LTR+RTL,
reduced-motion honored; new/changed screens reviewed side-by-side with the OpenMasjidOS dashboard for
token/motion/typography parity (§15) **and checked on a phone-width viewport**; works with Fabric/mail/tunnel
absent (standalone) and present; payment features tested against Stripe test mode including a declined card;
printed documents checked in a real print preview, in black and white; every new date/money boundary validated
(§9); no raw error reaches the user; all strings in i18next — including generated keys; SPDX on every new
file; audit entries for every sensitive write touched; and the CHANGELOG entry written in the voice a masjid
reads, under the release heading — a **headline** if a masjid would notice it, under `### Also in this
release` if they would not (§19, "One changelog, two audiences").

**An academic-layer phase (§4a) additionally is not done until:** every new procedure is **admin-gated
server-side** and carries its role × origin row (a finance session gets `FORBIDDEN`, not a filtered view);
**no medical field, inquiry body or academic record appears in any log, alert text, export or Fabric
response** — asserted, not reviewed; every **derived** number is proven to move when its inputs move (a
closure day added in April changes March's rate; a mark corrected after finalization does **not** change
the finalized card); the **migration is safe on a live install that already has students, invoices and
payments** and its `_journal.json` `when` is strictly greater than the last applied one (§9); **nothing in
the phase touched the ledger, invoicing or the Fabric contract** (§11) — if `billing/` changed, say why in
the PR; §4a's status table, the §4 code comments the phase contradicts, §9's table list and
`docs/DATA_MODEL.md` are all updated **in the same commit**; and the phase's own test list at the bottom
of its `docs/` spec passes, with each non-obvious guard proven by mutation — delete the fix, watch it go
red, put it back (§20). **A guard that passes vacuously is worse than none**, and this repo has the scar:
a past-due test named the child after the household, so "the household name is gone" passed on a
substring of the student's name.

---

## 19. Version control & release policy — how a version actually ships

`VERSION` file at repo root, single source of truth, `MAJOR.MINOR.PATCH`; `1.0.0` reserved for launch.
**`main` is at the last release; `dev` carries `X.Y.Z-dev.N` for the NEXT one** — so once `v0.49.0` ships,
`dev`'s next build is `0.50.0-dev.1`, not another `0.49.0-dev.N` (that release exists now; a prerelease of it
would be a lie about which way round they are). Default branch: **`main`**; all work on **`dev`** (see
Branching policy).

**The key idea (two repos):** this repo builds and **digest-pins** the Docker image; the catalog repo
(`OpenMasjidAPPS`) is what makes a version downloadable — this app's entry in `OpenMasjidAPPS/registry.yaml`
names the tag and commit its "Build catalog" CI reads, and the `catalog.json` that produces is what every
OpenMasjidOS install fetches. **Nothing is "released" until that lands** — and on the STABLE channel, landing
it is not ours to do: we open a PR against the catalog's `dev` branch and a catalog maintainer runs the
release (step 7).

**Auth pieces (none typed per release):**
1. `gh` CLI's stored token — authenticates pushes to this repo and opening the catalog PR. It can also write
   to the catalog directly; that it *can* is not permission to (step 7).
2. GHCR push = CI's built-in `GITHUB_TOKEN` — the image is pushed by this repo's **"Build image" GitHub
   Action** (`.github/workflows/build-image.yml`), **never from a laptop**. One-time setup after the first
   build: set the GHCR package to **Public**.
3. ~~APK signing keystore~~ — **N/A here.** This is a web-only app; the keystore secrets are Kiosk-specific.
   Do not add Android/APK steps to this repo.

### One changelog, two audiences (0.49.0)

**A stable release shows its HEADLINES. A dev build shows everything.** Same file, same entry, read at two
depths — because the two channels want opposite things. A masjid updating on the stable channel wants the
few things that changed for them; 0.48.0 ran to fifty bullets, which makes the first line as easy to skip
as the last. Whoever is running the dev channel is testing the build and wants all of it, including the
fixes too small to announce.

How to write one, every time:

- Open the release with its **headlines** — the major changes, additions and fixes, and nothing else.
  **Six to eight**, in the voice a masjid reads (§15), each one a thing they will notice.
- Then `### Also in this release`, and everything else under it: the refinements, the small fixes, the
  detail behind the headlines. That heading is the marker; **everything from it onward is dev-only**,
  including any further `###` sub-headings inside it.
- `lib/changelog.ts` decides which half to show from **the version the app is running** — a `-dev.N` build
  shows all of it, a release build shows the headlines, and an unknown version shows the headlines (the
  safe direction). On GitHub, where the whole history belongs, both halves always show.
- `changelog.test.ts` holds the newest entry to a short headline list, so a forgotten marker fails in CI
  rather than in front of a madrasah.
- **Never rewrite a shipped release's notes** to fit this. Entries written before the convention have no
  marker and correctly still show in full; they are what those masajid already read.

**The release runbook (every release, in order):**
1. Bump the version **everywhere**: `VERSION`, `manifest.yaml`'s `version:`, root + both workspace
   `package.json`s, `docker-compose.yml`'s image tag, and a `CHANGELOG.md` entry (headlines + marker, above).
   **The server does NOT need editing** — `config.version` reads `packages/server/package.json` at runtime
   (it was a hand-typed literal until 0.42.1 and drifted two releases, telling every masjid they were on
   0.40.0). `packages/server/test/version.test.ts` asserts all of these agree, so a half-finished bump fails
   CI instead of shipping; the CHANGELOG entry is checked there too, since **What's new** in the app is built
   from that file.
2. Commit on `dev`; validate the build is green (CI on the branch).
3. **Merge `dev` into `main`, carrying the stable version bump in the merge commit**, and push → triggers
   **"Build image"** → pushes the **multi-arch** (amd64+arm64) image to GHCR.

   Concretely: `git checkout main && git merge --no-ff --no-commit dev`, resolve the version conflicts to the
   plain `X.Y.Z` (they conflict every time, by design — `dev` says `X.Y.Z-dev.N` and `main` says the previous
   release), **leave `docker-compose.yml` naming the PREVIOUS release's digest**, then commit as
   `release: vX.Y.Z — <headline>`.

   It is **not** a fast-forward and cannot be: `main` carries every release and pin commit, which `dev` never
   receives, so the two have diverged permanently by design. (This step said "FF-merge" until 0.49.0, which
   would fail on the first `git merge --ff-only`.) Keeping the previous digest for this one commit is also
   deliberate and is what `version.test.ts` enforces: a stable version must name a digest-pinned image, and
   the new digest does not exist until step 3 has run.
4. Grab the **`@sha256` digest** from that build and pin it in `docker-compose.yml`'s `image:` line. Confirm
   it with `docker buildx imagetools inspect …:<version>` before trusting the log line.
5. Commit the pin, then `git tag v<version>` and push `main` + the tag.

   **TAG THE DIGEST-PIN COMMIT, NOT THE COMMIT BEFORE IT.** Do not tag until step 4's pin is committed. The
   catalog fetches a COMMIT and serves the `docker-compose.yml` it finds there, so a tag placed one commit
   early carries the PREVIOUS release's digest — and every masjid installing that version then runs the wrong
   code under the new version number, while the release looks entirely successful. **This has already
   happened twice in the org.** Check it before you push: `git tag --points-at HEAD` on the pin commit, and
   `git rev-list -n 1 v<version>` must be that same SHA — the one you then put in the catalog PR's `commit:`.
   **This sentence used to say that `docker-compose.yml` being in the workflow's `paths-ignore` meant
   "neither the pin nor the tag rebuilds the image". Half of that was false, and v0.50.0 paid for it.**
   Path filters apply to a BRANCH push; GitHub ignores them entirely on a TAG push. So the pin commit
   correctly did not rebuild, and then pushing the tag DID — re-publishing `:X.Y.Z` as a different index
   (fresh attestations, plus any layer that missed the cache), which moved the tag off the digest step 4
   had just pinned. Nothing broke, because the compose pins by digest and the digest wins, but a masjid
   installed a build the release tag did not name.
   `build-image.yml` now makes a `v*` tag run the GUARD ONLY — it skips qemu, buildx, the GHCR login and
   the build — so the tag trigger still enforces "a stable compose must be digest-pinned and must not be a
   prerelease" (main's equivalent can only warn, since step 3 deliberately leaves main unpinned for one
   commit) while touching no registry. **After tagging, verify what the tag actually resolves to:**
   `docker buildx imagetools inspect …:<version>` must print the digest in your compose. If it does not,
   something rebuilt.
6. **Publish the GitHub release. A TAG IS NOT A RELEASE.**

   ```bash
   gh release create v<version> --title "v<version> — <the headline>" --notes-file notes.md
   ```

   This step did not exist until 0.51.0 and the runbook ended at the tag, so it kept being skipped: of the
   five app repos in the org, FOUR had a newest tag with no published release — and Kiosk and Companion had
   never published one at all. Hasan's report of that is what added this step.

   Why it matters, in his words: **OpenMasjidOS surfaces these notes to an admin as "What's new" after it
   updates the app in the background.** So a tag without a release means a masjid's software changes under
   them with no explanation of what changed or whether they need to do anything. (Noted for the next person:
   I could not find that fetch in the OpenMasjidOS checkout on this machine — nothing under
   `packages/core/src` calls the GitHub releases API, and `catalog.json` carries no notes field. Either the
   platform gained it after this checkout or it lives somewhere I did not look. Treat the step as required
   either way: a release is the only human-readable record of a version that exists outside this repo, and
   the CHANGELOG is not published anywhere a masjid can reach.)

   **Write it for a masjid volunteer, not as a changelog.** Not commit subjects, not a bullet list of
   internals. Three questions, in this order: what can they now do that they could not; what got fixed; and
   what needs no action from them. Name anything that DOES need action in its own section — v0.51.0's notes
   lead the reader to check whether they had been failing to invoice per-term fees, which is the single most
   useful sentence in them. The CHANGELOG's headline half (§19's "one changelog, two audiences") is the
   right raw material; the voice is §15's parent-facing register, not the dev-facing one.
7. **Open a PR against `OpenMasjid-Solutions/OpenMasjidAPPS` — base branch `dev`, NEVER `main`.** Change only
   this app's own entry in `registry.yaml`, nothing else in the file:

   ```yaml
     - id: students
       ref: v0.49.0        # the tag you just published — the human label
       commit: 222f0640…   # the 40-char SHA of that tagged commit — what actually gets FETCHED
   ```

   `git rev-list -n 1 v0.49.0` gives the SHA. If you followed steps 1–5 the tag and the pin commit are the
   same commit; **if they ever differ, pin the commit that carries the correct digest** — `commit:` is what
   the catalog fetches and `ref:` is only the label beside it. Leave `dev_ref: dev` alone.
8. **Verify it actually shipped. Two checks, and both are required.**

   ```bash
   gh release view v<version>                    # must print YOUR notes, not "release not found"
   curl -fsSL https://raw.githubusercontent.com/OpenMasjid-Solutions/OpenMasjidAPPS/main/catalog.json      | python -c "import json,sys; a=json.load(sys.stdin).get('apps',[]); print([x['version'] for x in a if x['id']=='students'])"
   ```

   The second one reads the catalog's **`main`**, which is what every OpenMasjidOS install actually fetches.
   (Grepping `'"students"' -A3` lands on `category`, not `version` — the id and the version are not
   adjacent in the entry. Parse it, or grep a wider window.)

   **A MERGED PR AGAINST THE CATALOG'S `dev` IS NOT SHIPPED.** `main` moves only when a catalog maintainer
   cuts a release. So if this still reports the old version, your part is finished and you are waiting on
   them — **say that plainly rather than reporting the release as done**. Do not go and move it yourself;
   step 9 is the whole reason.
9. **Stop there.** A catalog maintainer runs the release that moves the catalog's `main`. Do **not** commit to
   the catalog's `main`, and do **not** merge the catalog's `dev` into its `main`: those branches legitimately
   hold different builds of `catalog.json` — the dev channel's and the stable channel's — so merging either
   way publishes one channel's column to the other's masajid.

> **This section told you to do the opposite until 0.50.0, and I did.** It called a direct commit to the
> catalog's `main` (`gh api -X PUT …/registry.yaml`) "house standard, since we own the org". It is not:
> stable moves only through a catalog release, run by a maintainer. **v0.48.0 and v0.49.0 were both pushed
> straight to the catalog's `main` on 2026-08-13** under that instruction, and a maintainer had to reconcile
> the stable column afterwards. Open the PR against `dev` and wait for it.

**The dev channel needs none of steps 6–9.** `dev_ref: dev` tracks this repo's `dev` branch by itself and the
catalog rebuilds hourly, so a dev build never needs a catalog change at all. What the dev channel does ask is
that the prerelease version (`X.Y.Z-dev.N`) and the version-tagged image stay current — and that **the image
is published before the version bump is pushed**, since the catalog pins the exact tag and an entry that
arrives first hands a masjid a pull failure.

The `version:` in the registry entry, `manifest.yaml`, and `VERSION` must agree; the digest pin and the tag
must point at the same commit lineage. Commit messages per house style (`chore: bump version to x.y.z`,
`chore(release): pin image digest for vx.y.z`).

**Contract versioning is separate**: `students/billing` responses carry `"v": 2`; breaking the shape means
`v: 3` + coordinating all four repos — don't do it casually. (Adding the `students-portal` metadata value,
`creditCents`, and invoice `items` were all additive, not breaking.)

---

## 20. Working agreement for Claude (the coding agent)

- Read this file every session. **Branching policy** (above §1 — confirm you are on `dev` before editing
  anything), §3 (licensing), §5 (roles + origin), §9 (data rules), §11 (contract), §12.4 (origin policy),
  §13 (payments), §14 (security), §15 (UI parity) are **hard constraints**.
- Build **vertically** — one full slice (schema + router + UI + i18n + tests) before the next.
- **Where things are, when you need to change something:**

  | If the change is about… | Start in |
  | --- | --- |
  | who may do it | `trpc/trpc.ts` + `security/origin.ts` |
  | how a name, household label or Student ID is derived | `people/names.ts`, `people/household.ts`, `billing/studentCodes.ts` |
  | what a bill is made of, or what order money lands in | `billing/lines.ts`, then `billing/ledger.ts` |
  | a balance being wrong | `billing/ledger.ts` (`reallocateStudent` first) |
  | a month showing the wrong state | `billing/yearCells.ts`, `billing/period.ts` |
  | what a year of fees comes to | `billing/yearTotal.ts` |
  | a payment the app records on a schedule without Stripe | `billing/standingPayments.ts` |
  | whether a family is already paying, before anything charges them again | `payments/inFlight.ts` |
  | a card, a refund or a saved method | `payments/*` — and only `payments/stripe.ts` imports the SDK |
  | who pays the processing fee, or an amount read back off a PaymentIntent | `payments/fees.ts` |
  | who gets told | `alerts/index.ts`, then `mail/notify.ts` (which fans out BOTH parent channels) |
  | a WhatsApp message — whether it goes, to whom, or what it says | `whatsapp/index.ts`, `whatsapp/numbers.ts`, `whatsapp/templates.ts` |
  | which household a pause does NOT apply to (either channel) | `settings/testStudent.ts` |
  | a printed sheet | `billing/statements.ts`, `billing/invoiceDoc.ts`, `people/onboardingSheet.ts`, `people/idSheet.ts` |
  | what the onboarding message says, or the number it comes from | `people/onboarding.ts` |
  | a message reported sent that may not have arrived | `whatsapp/suspect.ts` |
  | which students a bulk action names (everyone, a course, a class), and the households behind them | `structure/audience.ts` — shared by mass-apply and the onboarding send |
  | a date, what day it is, or the school's time zone | `settings/dates.ts`; when a nightly job runs is `payments/scheduler.ts` `DAILY_JOBS` |
  | which Stripe account took a payment, or reading more than one | `payments/stripe.ts` `tuitionAccounts` |
  | whether Donations or Kiosk is connected, or the page parents are sent to pay on | `settings/connectedApps.ts`, `settings/index.ts` `donationUrl` |
  | whether email really works | `fabric/platform.ts` `mailStatus` |
  | the calendar or the roster tree | `structure/*`, `schools/index.ts` |
  | a screen that stutters, jitters or scrolls badly | `styles/shell.css`'s paint-cost block (§15) — count the `backdrop-filter` surfaces first, then `lib/money.ts` |
  | a link into the app (`?go=`, `&open=`), or what one may open | `lib/adminPath.ts` for the lists and who may, `components/Jump.tsx` for the opening. **A link shows; it never saves, sends or charges** (`docs/JUMP_LINKS.md`) |
  | the app inside the OpenMasjidOS dashboard: what it is told, and a warning about unsaved changes | `lib/embed.ts` |
  | what the search in the staff top bar finds | `lib/search.ts`. It lists pages, and who may see one is `lib/adminPath.ts`'s `arrivalFor`, the links' own rule |
  | the school's name, logo or contact showing the wrong thing | `settings/masjidProfile.ts` (yours, or the masjid's), read through `settings/index.ts` |
  | which student fields exist, who may see one, whether it is the CHILD's or the HOUSEHOLD's, or what an office switched off | `people/fields.ts` (§5's medical wall, §9) |
  | which class a child is in, or was in on a date | `structure/enrollment.ts` — never `UPDATE students SET class_id` |
  | whether the madrasah teaches on a given day | `structure/calendar.ts` |
  | an attendance rate, count or streak | `attendance/derive.ts` |
  | a percentage, a weighted average or a grade band | `academics/derive.ts` |
  | where an inquiry has got to, or who moved it and why | `admissions/transition.ts` — never `UPDATE inquiries SET state` |
  | what the public inquiry form accepts, answers, or refuses | `admissions/publicRoutes.ts`; what it SAYS is `admissions/text.ts` |
  | an inquiry becoming a student | `admissions/convert.ts`, then `admissions/fees.ts` for the enrollment fee |
  | a returning child confirming another year, or what an approval writes | `admissions/readmission.ts` |
  | what refuses a school or a school-year delete | `structure/blockers.ts` — a new RESTRICT reference means a count THERE |
  | a one-time link token — minting it, hashing it, whether it is still good | `auth/tokens.ts` |
  | creating a student, or where a Student ID comes from | `people/create.ts` — the ONLY place one is minted |
  | what a report card shows once it is finalized | its stored snapshot — not the live tables (§9) |

- **A fix goes where the rule lives, not where the symptom appeared.** Two places disagreeing about the same
  rule is the recurring shape of this codebase's real bugs — the username case defect, the display order that
  differed from the allocation order, the alert id declared in one file and consumed in another. When you find
  one, unify it and leave the reason in a comment.
- **Every non-obvious fix gets a test that fails without it.** Prove that: delete the fix, watch it go red,
  put it back. A guard that passes vacuously is worse than none.
- If a task seems to need card-present hardware, Stripe Billing subscriptions, or a webhook — **stop**:
  the first belongs to Kiosk, the second is §13.3, and the third was removed by design (§13.4). **Academic
  features are no longer on that list** (§4a) — but a **timetable**, a **teacher or student login**, a
  **user-defined student field**, or **any file upload** still are, and so is anything that would open a
  second path into the ledger.
- Write non-trivial decisions into `docs/DATA_MODEL.md` / `docs/PAYMENTS.md` / `docs/ADMISSIONS.md` /
  `docs/ATTENDANCE.md` / `docs/ACADEMICS.md`; security findings and what was done about them into
  `docs/audit/`. **When a §4a phase ships, move its row in §4a's table to "built", correct the §4 code
  comments it contradicts, and update §9's table list and `docs/DATA_MODEL.md` in the same commit** — the
  gap between "specified" and "built" is only honest while somebody closes it.

### Open questions to confirm with Hasan before the affected step

1. Default host port (`8360` proposed) — confirm free across the beta masajid.
2. Autopay's trigger is **on due date** (assumed and built) rather than on invoice generation; overpay on
   portal pay-now is allowed and becomes credit (built).
3. Parent **self-registration ON by default** (built: child's Student ID + on-file email + email verify).
4. The names of the two existing campaign types in OpenMasjidDonations/Kiosk that `tuition` joins (the
   consumer briefs say "verify in-repo" — confirm the real enum values).
5. **Partial refunds**: today the answer is a credit on the next bill, deliberately (§4 🔭). Say the word if
   an office needs a true partial refund through Stripe, since it means new money math in a second place.
6. **Saved bank accounts** can be added but micro-deposit verification is not finished — confirm whether any
   beta masjid actually takes ACH before that is built out.
7. ~~PIN policy~~ — **settled (v0.39.0): no PINs.** Student ID only, with a name-confirmation step and a
   per-ID lockout (§11.2, §14).

**The academic layer's thirteen decisions are SETTLED (Hasan, 0.52.0)** and are recorded here so the next
session does not reopen them. Each is implemented where its rule lives; this is the index, not the rule.

| # | Question | Settled as |
|---|---|---|
| 1 | Enrollment fee timing | **Charged on enrollment**, not pay-to-confirm — the latter means accepting money for a child with no student record, i.e. a new path into the ledger |
| 2 | What a parent sees | **Finalized report cards only** |
| 3 | Empty cells on import | On an **insert**, empty = "not provided"; on an **update**, empty = "leave unchanged", with an explicit sentinel to clear. Note the importer has **no update path at all** today, so re-uploading an edited template currently creates duplicates — Phase 1 fixes that |
| 4 | Grading scheme scope | **One per install**, plus the per-subject *type* (graded / pass-fail / narrative), which covers hifz without a second scheme |
| 5 | Report card snapshot | **Structured snapshot, re-rendered by current templates** (§9) |
| 6 | XLSX library | **None.** `lib/xlsx.ts` reads; a minimal STORE-only writer is ~120–160 lines (§7) |
| 7 | Waitlist capacity | **Manual ordering, no capacity** — capacity would have to be enforced in rollover, bulk assign and admission, three paths that cannot currently fail |
| 8 | Documents at admission | **Out of scope**, with the photo removed alongside them (§4 ❌, §14's attachment rules) |
| 9 | Inquiry form fields | **Fixed set** — a configurable public form is a configurable attack surface |
| 10 | Re-admission & the fee plan | **The office reconfirms per child, pre-filled, with the diff shown** |
| 11 | Attendance granularity | **Per class per session.** Per subject implies a timetable |
| 12 | Who takes the register | **Admin only.** Keyed `(class, date, session)` and storing `taken_by_user_id` from day one, so a teacher role later is an auth change rather than a data migration (`docs/ATTENDANCE.md` §3.4) |
| 13 | Attendance in the portal | **Not at all for now**, then on the finalized report card in Phase 5 |

**Newly open, and each is answered by the phase that needs it** — raise before the step, not during it:

8. **Whether the teacher record ever gains a login.** The record is in and the login is out (§4 ❌), and
   `teachers` deliberately carries **no `user_id`** so the model cannot drift into an auth path by
   accident. Ask before adding one.
9. **Whether `audit_log` gets a real reader.** §5 records that nothing reads it; §9 records that the
   academic layer therefore duplicates a facet of it wherever a history is a product surface. Building
   the reader would make most of that duplication unnecessary.
10. **Whether the medical fields' allow-list should ever admit finance** (§5's medical wall). Settled as
    **no** for 0.52.0; it is the kind of thing an office asks for once a nurse is involved.
