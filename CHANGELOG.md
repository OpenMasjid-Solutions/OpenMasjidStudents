<!-- SPDX-License-Identifier: AGPL-3.0-only -->
<!-- Copyright (C) 2026 OpenMasjid-Solutions -->

# Changelog

All notable changes to **OpenMasjid Students** are recorded here. The format
follows [Keep a Changelog](https://keepachangelog.com/), and the project uses
[Semantic Versioning](https://semver.org/). `1.0.0` is reserved for launch.

<!-- TWO AUDIENCES, ONE FILE (0.49.0).

     A masjid on the STABLE channel wants the few things that changed for them; a wall of text makes the
     first line as easy to skip as the last. Whoever runs the DEVELOPMENT channel is testing the build and
     wants all of it, including the fixes too small to announce.

     So each release opens with its HEADLINES — the major changes, additions and fixes, and nothing else —
     and everything after the `### Also in this release` heading is detail. The app's What's new shows the
     headlines on a release build and the whole entry on a `-dev.N` one, deciding from the version it is
     actually running (packages/web/src/lib/changelog.ts). On GitHub, where the full history belongs, both
     halves always show.

     Keep the headline list SHORT — six or so — and write it for someone who has never read a changelog. -->

## [Unreleased]

<!-- Entries are filed under the RELEASE they are heading toward, not per dev build. The dev branch's
     manifest reads `X.Y.Z-dev.N`, and the version test checks the CHANGELOG for the base `X.Y.Z`,
     so a dev build does not need its own heading — see CLAUDE.md "Branching policy". -->

## [0.54.0]

<!-- The line opened when 0.53.0 shipped. Headlines first, then `### Also in this release` and
     everything else below it (see the two-audiences note at the top of this file).

     §4a Phase 3 (attendance) is the work this line is heading toward — enrollment history first,
     because a register taken last term must not be reattributed by next term's rollover. -->

- **Bills, autopay and reminders now follow your own clock.** They used to follow UTC, so in America autopay
  could charge a card the evening before a bill was due, and a payment taken in the evening was dated tomorrow.
  **Please open Settings → Your school and check your time zone.** Until you choose one, nothing changes.
- **You can see whether your donation site and kiosk are connected.** Settings → Payments shows when each one
  was last seen and whether tuition is showing there. Parents are sent to the right page to pay without you
  typing its address. Both apps need an update to report this.
- **Your school can use the masjid's own name, logo and contact details.** They are kept once in OpenMasjidOS.
  **If you already use this app, nothing you saved has changed.** Settings → Your school shows yours beside the
  masjid's, and you choose. The app never changes your currency or time zone by itself.
- **Reaching the app over Tailscale now counts as being at the masjid.** An office connecting to the
  masjid's box through Tailscale was treated as coming from the internet, so the first admin account
  could not be created and the admin password was refused. A Tailscale device is now treated exactly
  like one on the masjid's own Wi-Fi.
- **A parent who answers “No” to emergency medical consent is now recorded as “No”.** The admission form
  saved every answer to that question as “Yes”. We have not changed any saved record. **If any of your
  students are affected, a notice on the Dashboard lists them. Please open each one, check with the family,
  and correct the record.**
- **Starting a new school year twice no longer moves children up two classes.** If the last step failed
  and you pressed Start again, everybody moved a second time. Now only the unfinished step runs again.
- **A new school year withdraws only the children you can see on the leavers list.** A child ticked as
  leaving, and then given a different class, was still withdrawn.
- **A family is no longer charged twice while a payment is on its way.** Bank payments take days to arrive.
  Until they do, the portal now says so instead of “Payment received”, offers no second payment, and autopay
  waits. Autopay also checks Stripe for payments it missed before it charges anyone.
- **Refunding a payment can now turn autopay off, so the family is not charged again the next morning.** It
  is ticked for you, and you can untick it. Refunds you make in Stripe, and payments a bank takes back after
  a dispute, now open the bill again here too.

### Also in this release

- **The office and finance pages have the same new look as OpenMasjidOS.** Pages are down the side, or along the
  bottom on a phone, where Settings is in the ⋯ menu. If you opened the app from OpenMasjidOS, the top bar also
  takes you home and to your other apps. **Those links open in the same tab, so save what you are typing first.**
  Nothing works differently, and the parent portal looks as it did.
- **The office and finance pages have a color of their own: the amber of the app's icon.** If you prefer the
  neutral look, choose Plain under Appearance in OpenMasjidOS. It changes every app together.
- The office and finance pages fit a phone better. Lists show a card for each student, bill or charge, buttons are
  big enough for a finger, and nothing runs off the side. If you opened the app from OpenMasjidOS, your other apps
  are in a row under the top bar.
- The top bar has a search for pages. Press `/` or Ctrl+K. If you opened the app from OpenMasjidOS, it finds your
  other apps and OpenMasjidOS settings too. It does not search students.
- The top bar shows your masjid's name and the same clock as OpenMasjidOS. Your school's name stays on your own
  pages and papers.
- The background is now one plain color, dark or light. The patterns and moving colors are gone.
- The office pages can now open inside OpenMasjidOS, under its own top bar. This needs an OpenMasjidOS update, and
  only works on the masjid's network. Everywhere else the app opens as before. If you typed something and have not
  saved it, OpenMasjidOS can warn you before you leave. While you are on another page there, this app waits quietly
  and is as you left it when you come back.
- Links can open one exact screen, a family's record for example. A link only shows the screen. It never saves,
  sends or charges anything, and people without access see their normal first page.
- Hints that send you to OpenMasjidOS now open the exact page there. Settings → Payments also has a link to the
  tuition appeal in Donations.
- On the masjid's own network, a link to the Students tab opens Students instead of the Dashboard.
- Clearing a fee or a number of days in Settings no longer saves it as zero. An empty box goes back to
  what was there, and a new number saves when you leave the box.
- Parents see the thank-you after paying for selected bills. It used to disappear the moment the
  payment went through, which looked as though nothing had happened.
- If your masjid has more than one Stripe account, the daily check now looks in all of them for tuition, and a
  refund goes back through the account that took the payment. The first check looks back 35 days. If you typed
  in a card payment by hand because it was missing, check that it is not there twice.
- Tuition no longer shows on the donation site or kiosk until you have added a student.
- Settings no longer says email works when it may not. It says ready, not set up, or not checked yet.
- Admins can open the OpenMasjidOS dashboard from the account menu, and from the hints that mention it.
- The app opens in the right colors straight away instead of flashing dark first.
- The list of payments you can refund shows the date of each payment again.
- Printed statements, invoices, family sheets and Student ID sheets fit the page. Long notes and names no longer
  run off the edge, dates stay on one line, totals print once at the end, and a long table starts on the first
  page instead of leaving it almost empty. The printed year view no longer starts with a blank page.
- A very pale school color is darkened on printed pages so the headings can be read.
- The app asks first before joining two households, changing what a staff member can do, changing the current
  year or the currency, making invoices for everyone, sending reminders now, and putting back our wording.
- When something fails, the app now says so. Some buttons used to do nothing at all. If the app cannot be
  reached, it says to check your connection.
- After a payment, the amount box on the parent portal shows what is still owed, not the old balance. Saving a
  card no longer gets stuck, and the card form matches the light theme.
- Plainer words: “Bill many students” instead of “Mass apply”, “Check for missing payments” instead of
  “Reconcile now”, and “Cancel bill” instead of “Void”. The terms screen now says that per-term fees cannot be
  billed yet; it used to say the opposite.
- Buttons that are hard to undo are red, and every box can be read out by a screen reader.
- **The bottom menu has six tabs instead of eight, each with its name on it.** Year view and Structure are
  now one tab, **Classes**, with a switch at the top: “This year” and “Years & classes”. Staff moved to
  **Settings → Team & access**. Nothing was removed.
- **Settings is easier to find your way around.** Six sections are listed down the side, or in a strip you
  can swipe on a phone, and match OpenMasjidOS. Every setting has a plain name and one line saying what it
  does, on/off choices are switches that save at once, and rarely used options moved to **Advanced**.
- Buttons and links are easier to read in Light mode, and the background no longer repeats on long pages.
- The bottom menu fits on one row on a phone, and stays on the screen in right-to-left languages. The page
  no longer shows through it, and no button or box ends up stuck behind it at the end of a page.
- The date shows under the clock on phones too, and the smallest gray text is easier to read in both themes.
- Before the school year is set up, **Classes → This year** says so on a card with a button that takes you
  straight to where you add it.
- The switch at the top of a page shows the open view in the same color as the bottom menu, on the parent
  portal too.
- First time setup on the Dashboard says what it does in two short sentences.
- A number outside the allowed range in Settings says which numbers are allowed, and a refused value anywhere
  in the app is explained in words instead of code.
- Opening the app by its address on the masjid's own network no longer logs a certificate error in the
  browser console. The app stops asking for the background script browsers refuse there.
- The medical consent notice is also on Admissions and Students. Press a name to open that student's record. A
  name goes away when you correct the record, or when you say you have checked them. Changing a “No” to “Yes”
  yourself no longer brings the notice up.
- Slow bank payments are always recorded in the end. The search that kept track of them had never worked,
  so one could be skipped for good once a newer payment was recorded.
- The office is told when autopay could not run because of a connection or setup problem, in one message
  however many families it affects. Before, only declined cards were reported. It uses the “Autopay switched
  off” alert, now called “Autopay switched off, or could not run”.
- With more than one school, automatic invoices follow each school's own school year. One school's calendar
  was used for everybody. **A school with children but no current school year is no longer billed
  automatically**: Billing names it, and it catches up once you set the year.
- Switching to a different Stripe account asks first, and says how many families would lose their saved cards
  and autopay. If the new account cannot be reached, nothing changes.
- If part of a payment is refunded in Stripe, or a family's bank questions a payment, the office gets a
  message saying what to do. Refunds made in Stripe are picked up from the first daily check after this
  update. For an older one, press Refund: the app sees the money already went back and only corrects the bill.
- A payment taken by a Stripe account that is no longer in OpenMasjidOS can be recorded as refunded once you
  have refunded it there.
- The public inquiry page asks for an email address or a phone number before it sends. Without one it
  said “thank you” for an inquiry the madrasah never received. It and the website widget now also say so
  when sending fails.
- Admitting a brother or sister into a household that already exists no longer lists the same parent
  twice.
- Changing or resetting a password cancels any reset link still unused for that account, including when
  an admin resets it under Settings → Team & access.
- An account on a temporary password can do nothing but choose a new one or sign out. The server enforces
  it now, including on printed sheets, where before only the screen did.
- A request the server cannot read, or an unexpected failure outside the main app screens, answers with a
  plain sentence instead of the internal error text (`http/server.ts`). The Fastify `maxParamLength`
  deprecation warning at startup is gone.
- `security/origin.ts` `isPrivateIp` now accepts `100.64.0.0/10`, Tailscale's IPv4 range; its IPv6 range
  (`fd7a:115c:a1e0::/48`) was already inside the ULA check. That one predicate decides both whether a
  request is `lan` and whether a TCP peer's forwarded headers are trusted, so the LAN TLS proxy
  forwarding a Tailscale client now classifies correctly too. `cf-ray` still wins before any address is
  examined. Accepted trade-off, written beside the code: `100.64.0.0/10` is RFC 6598 shared space, so a
  host whose own ISP does carrier-grade NAT could in principle see a neighbouring CGNAT customer arrive
  from it — rare for a box behind a router.

## [0.53.0]

<!-- The line opened when 0.52.0 shipped. Headlines first, then `### Also in this release` and
     everything else below it (see the two-audiences note at the top of this file). -->

- **Nothing changes on screen in this update, and there is nothing for you to do.** It is a
  housekeeping release: a security audit, a check of the whole codebase, and a rewrite of the
  documentation so it describes the app you actually have.
- **A full security review found nothing wrong with what runs on your hardware.** Every dependency
  that ships inside the container is clear of known advisories. The handful of advisories that do
  exist are in developer tools that are never built into the image, so they cannot reach a masjid.
- **The guide that comes with the app was a release out of date and is now correct.** It still said
  the student record and admissions did not exist — the two biggest things in v0.52.0. Anyone reading
  it to decide whether Students can run their madrasah was being told no.

### Also in this release

**The v0.52.0 release was verified end to end.** The tag, the published release, the digest the
compose file pins and the entry the App Store serves were all checked against each other and agree:
`v0.52.0` resolves to the exact image digest `docker-compose.yml` names, the GitHub release is
published, and the catalog's stable column serves `0.52.0`. The merge itself was a fast-forward
rather than the `--no-ff` §19 asks for, which left the release and pin commits on `dev` as well as
`main`. The content is identical either way and nothing is broken by it; it is recorded here rather
than quietly corrected.

**Documentation, measured against the code rather than reread.**

- `CONTRIBUTING.md` told contributors that attendance, gradebooks, report cards and "the admissions
  pipeline" were removed in v0.35.0 and that "a pull request that adds academics will be declined
  however good it is". That was reversed in v0.52.0 and two phases have shipped. It now says what is
  built, what is specified, and — separately — the four things that genuinely stay out: a timetable,
  a teacher or student login, user-defined fields, and file uploads.
- `README.md` said in three places that the academic layer was "specified and not yet shipped" and
  that "none of it has shipped yet". The student record and admissions are now in the feature list
  where a masjid will actually find them, each phase is marked ✅ built or 🚧 specified, and the
  "what's coming" section no longer describes shipped features in the future tense.
- `CLAUDE.md`: the repository tree had no `admissions/` directory in it and the note beneath it still
  said `admissions/` and `people/fields.ts` "do not exist yet"; the manifest example carried a stale
  `0.51.0-dev.N`; the test count said "1,100+". All corrected, and `trpc/admissions.ts`,
  `people/create.ts`, `people/fields.ts`, `auth/tokens.ts` and `structure/blockers.ts` are now in the
  tree where someone looking for them would look.
- **§9's table list was missing `student_notes`** — shipped with Phase 1, never added, so the document
  that calls itself the canonical schema spec was a table short for a whole release.
- The container's own description label still advertised "SIS, grades, report cards, transcripts".
  Transcripts are permanently out of scope and the other two are not built; it now matches the
  manifest.
- Every documented command, every internal link and every file path referenced across all 19 markdown
  files was resolved. No broken links.

**Three new guards, each proven by deleting the thing it guards and watching it go red (§20).**

- **A table added to the schema and not to the docs now fails the build.** The `student_notes` drift
  above is the kind that only gets found by someone reading two documents side by side. The guard is
  one-directional on purpose: tables must appear in the docs, but the docs may name tables that do
  not exist yet, because §9's forward-looking list of Phase 3–5 tables is the point of it.
- **Adding a currency without two decimal places now fails the build.** `fromCents` divides by 100
  unconditionally, which is right for every currency an install can choose today (`usd`, `cad`,
  `gbp`, `eur`) and silently wrong for the ones it cannot: adding `jpy` is a one-word change that
  would make every amount in the app read 100× too small, with no test failing and the ledger itself
  still correct. The guard sits where the divisor lives.
- **A local session stored under a platform-shaped token is now proven not to vouch for an admin.**
  `sessionFromRequest` requires both an access-token-shaped cookie and `source === 'sso'`, and a
  mutation run showed the second half could be deleted with the suite still green — our own tokens
  are dotless base64url and can never match `a1.<22>.<43>`, so nothing could reach it. The test now
  builds that row by hand. It becomes load-bearing the moment session tokens change shape, which is a
  one-line change somebody will make without reading that file.

**Security audit — what was checked, and what it found.**

- `npm audit --omit=dev`: **0 vulnerabilities**. All 9 advisories in the full tree are dev-only
  (vitest/tinypool, esbuild, vite, drizzle-kit) and the runtime stage installs with `--omit=dev`, so
  none of them is in the published image. The two critical tinypool advisories are in vitest's worker
  pool and would need a breaking major to clear; they never ship.
- The Stripe SDK is imported by exactly one file (§16). No `innerHTML`, `dangerouslySetInnerHTML`,
  `eval`, `new Function` or `child_process` anywhere in either workspace — every textual hit is a
  comment forbidding it. No string-built SQL.
- The **medical wall** holds: `medicalNotes`, `allergies` and `medicalConsent` appear in four server
  files and reach no alert, no WhatsApp template, no Fabric response, no log and no parent-facing
  route. All three are `readableBy: ADMIN_ONLY` and `onByDefault: false`.
- All **28 admissions procedures are `adminProcedure`** — a finance session gets `FORBIDDEN`, not a
  filtered view (§18).
- The 11 unauthenticated tRPC procedures are the expected auth doors, each rate-limited per §14.
- The migration journal is intact: 46 entries, `when` strictly increasing, every file present and
  every file listed.
- Every i18n key used in code exists in `en.json` (1,602 keys, 1,251 distinct literal lookups), and
  the existing orphan guard still reports none dead.

**Dead code.** `inquiryForStudent` in `admissions/convert.ts` — a provenance query whose own docblock
said it was "read by the student's own record", referenced by nothing in src, tests or docs — and the
import it was the last user of. The ~19 other symbols the scan flagged are exported-but-internal
rather than dead; churning `export` off them would be noise, so they were left alone and are recorded
here instead.

## [0.52.0]

<!-- The line opened when 0.51.0 shipped. Headlines first, then `### Also in this release` and
     everything else below it (see the two-audiences note at the top of this file). -->

- **Students now runs on Node.js 22.23.4,** the release that fixes ten security problems in
  Node.js published on 21 October, one of them serious. If Stripe emailed you about your Node.js
  version, this is the update it means. Nothing changes on screen and there is nothing else to do.
- **A student is a record now, not just a name and a bill.** You can keep when a child was admitted,
  when they left and why, their address, where they studied before and how far they had memorized on
  arrival, the languages they speak and their nationality (those three are kept once, on the
  household, so brothers and sisters share them) — and, if your madrasah needs them, medical
  notes, allergies and emergency medical consent. Open a child's **Record** from their row on the
  household screen.

  **You choose what your madrasah keeps.** Every one of those fields can be switched off under
  Settings → Students, and anything switched off disappears from every screen rather than sitting
  there as an empty box. Switching one off hides what is in it; it never deletes it.
- **The medical fields are treated differently, on purpose.** Only an admin can see or edit them —
  the finance manager never can, on any screen — and they never appear on anything a parent reads, in
  an alert, in a log or in a payment record. They are off until you turn them on.
- **Office notes are signed and dated.** A note now records who wrote it and when, and sits on the
  child's record where it can be read back. A note cannot be edited — if something was written in
  error, add another saying so — but an admin can delete one, and the trail keeps who wrote it and
  when without keeping what it said. Anything in the old notes box has been kept and appears as the
  first note on that child.
- **Families can ask about a place from your website.** A new **Admissions** screen holds every
  inquiry, where each conversation has got to, and a waiting list you order by hand. Put the form on
  your own site with one line of HTML, or share the link. It is **off until you turn it on** under
  Settings → Admissions, and you can close intake when the year is full — the page then says so
  rather than quietly swallowing what somebody writes. There are three things to do with an inquiry —
  put them on the **waiting list**, **decline** them, or **start their admission** — and an inquiry
  nobody has touched carries no label at all. A decline can be **reopened** if it was a mis-click or
  the family rings back, and anything that is not a real family — a test entry, a duplicate, spam off
  your website — can be **deleted for good**, after the screen asks you by name. Nothing here is a
  student yet: a child joins your roster, and gets their Student ID, only when you **admit** them —
  one press that creates the household, the child, their Student ID and their fee plan, and raises
  your enrollment fee if the year has one. If the family already has a child with you, the screen
  says so before you press it, so a younger brother or sister joins the household they belong to
  instead of starting a second one.

  Asking the families you **already** have now lives where you actually do it: **Structure → Start a
  new year**, the same button that rolls your classes forward. It gained two steps — what it costs
  to join this year, carried over from last year so you change it or leave it, and a tick to put
  every returning child on the list. Withdrawn children are never asked, and you can untick it if
  you are only planning ahead.

  **If you run more than one school, admissions now follow it.** An inquiry can be handed to the
  school that will deal with it, and staff limited to that school see their own inquiries and no
  others — including the counts. An inquiry nobody has handed over yet stays with whoever can see
  every school, since routing it is their job, and assigning one tells the office it has arrived. Each family gets a one-time link showing what you hold for them, already filled in;
  they correct what has changed and say yes or no. You see **exactly what they changed, before and
  after**, and approve it field by field — nothing they send is written until you have looked at it.
  The screen says who has answered and who has not, which during re-enrollment fortnight is the job.
- **A real admission form, filled in by the family.** Once you have spoken to a family and decided
  to take their child, press **Send the admission form** on their inquiry. They get a one-time link
  they can open on a phone — already filled in with what they told you on the inquiry, so nobody is
  asked their own name twice — and what comes back sits on the inquiry as a **proposal**. You read
  it, tick anything you would rather type yourself, and press Admit; only then does a child, a
  household and a Student ID exist. **The admission date is stamped for you** — the day you admit
  them. Which questions the form asks is the same list you control under Settings → Students, and
  Settings → Admissions is where you say which of them a family must answer. **If you keep medical
  notes, allergies or consent, the form asks for those too** — they are the one thing a family is
  ever asked about that nobody outside the office can read, and the form only ever asks: it never
  shows a family anything your office has written.

  The same form can stand open on a **tablet in the office**, the way a doctor's waiting room does
  it — turn on tablet mode under Settings → Admissions, sign a tablet in, and a family taps their
  child's name from the list and fills it in there. They cannot reach anything else in the app,
  because the tablet holds a one-off pass rather than your login, and you can end it whenever you
  like. **It works on the masjid's own network only** unless you say otherwise, since a form left
  open on a shared device is safest when being in the building is what unlocks it.

  And the form on **your own website now looks like your website** — it is built into the page
  instead of sitting in a box on it, so it takes on your site's fonts, colours and spacing. Copy the
  two lines from Settings → Admissions and paste them where you want it. You can also say which
  questions a family must answer before the form will send.
- **Admins can work in Students from anywhere — by opening it from the OpenMasjidOS dashboard.** Away
  from the masjid, press **Open** on Students in your OpenMasjidOS dashboard and you are signed in as an
  admin, with every screen working. It rides on the dashboard's own two-step sign-in, and it ends the moment
  you sign out of the dashboard there. An admin **password** still only works on the masjid network, and an
  admin password can no longer be reset by emailed link — open the app from the dashboard, or ask another
  admin to reset it under Staff. Finance and parents sign in from anywhere exactly as before.
- **Fill in your whole roster from a spreadsheet.** Download your students **with everything the app
  already knows already in the file**, add the missing details in Excel, and upload it back. A row
  with a Student ID fills in that child rather than adding a new one, an empty cell leaves what is
  there alone, and the preview lists every field it would change — from what, to what — before a
  single row is written. Fee plans, guardians and Student IDs are never changed by an import. The
  template now downloads as a real **Excel file** as well as a CSV — a CSV opened in Excel and saved
  back is where a date column quietly changes meaning, and a workbook skips that step.

### Also in this release

- **Settings is in tabs** — School, Students, Admissions, Documents, Messages, Payments — instead of
  one very long page.
- **Address, languages and nationality belong to the household, not to each child.** Type an address
  once and every child on the record has it — including a sibling linked in later. They are kept on
  the household record, and only there: a child's record shows which household they are in, and the
  household's own details are one screen away rather than repeated on each child.
- **Security updates to the parts Students is built on.** The web server underneath the app, the piece
  that serves its pages, the one that talks to its database and a small part of the card-payments
  library are updated past published security problems — among them a way a carefully malformed web
  address could get past a check. Nothing changes on screen and there is nothing to do.
- **Finance's empty fee-plan note no longer says plans are set up "on the masjid network"** — an admin
  sets them up, wherever they are working from.
- **The tools used to build and test Students are updated too**, for the same reason. They never run on
  your server; the test runner is the one left behind, because its fix needs a larger upgrade of its own.
- **Opening Students from outside no longer shows a blank page.** If Students was not shared online, opening
  it from the dashboard away from the masjid loaded a white screen: the page looked for its own files at
  the dashboard's address. It now finds them under its own, whatever address OpenMasjidOS gives it — and so
  do the forms, the printed sheets' QR codes and the links you copy for a parent.
- **Signing in from outside keeps your session to Students.** The sign-in is only ever sent back to this
  app's own address on the shared internet address, never to the other apps beside it, and signing out
  clears any older one as well.
- **Leaving a medical consent question blank no longer records a "no".** The admission form offers
  "—", Yes and No, and leaving it on "—" was being stored as though the family had refused. It is now
  left unanswered, which is what it meant.
- **"2 per-term fees" said "2 per-term fee".** The plural wording existed but was written in a form
  the app's translation library stopped using, so it was never picked.
- **Dead wording removed, and a check so it stops accumulating.** Four strings whose screens no longer
  exist were still in the app's wording file — still being read as evidence a feature existed, still
  waiting to be translated into Arabic and Urdu for buttons nobody can press. The build now fails if a
  string becomes unreachable.
- **A test that was wrong about once in three.** The year-view check voided one sibling's invoice and
  then asserted the other's, so it depended on which row the database happened to return first.

- **Buttons are readable whichever colour your dashboard is set to.** If your OpenMasjidOS accent is
  anything but the default, and you use the light theme, the writing on every blue button in this app
  was white on a bright colour — pale enough to be hard to read, and well under the accessibility
  standard the rest of the platform meets. The colour of the writing now changes with the button.
- **The same was true of every delete button, in dark mode.** White on the warning red is too faint to
  read comfortably; it is now dark text on that red. This affected erasing a student, deleting an
  inquiry and refunding a payment — the three places you most want to be sure what you are pressing.

- **Fixed: inquiries could not be added at all on some installs.** Two faults from the previous dev
  build, which together stopped both the website form and adding one by hand. Marking a question
  required on the **website** form was also being applied to the office typing an inquiry in — and
  the office's own form does not have all those boxes, so it refused every attempt and blamed a
  missing name that had been filled in. Separately, a staff account limited to one school added an
  inquiry and watched it vanish: it saved correctly with no school attached, and an account limited
  to a school does not see unattached ones. An inquiry now takes the school of whoever added it, and
  a masjid with only one school attaches it automatically — so nothing lands where nobody can see it.
- **The website form now tells a family which box they missed**, instead of thanking them and
  quietly dropping it. That silence is deliberate on everything else the form refuses — it is what
  stops the form being used to test whether a child is already known — but a family who left out a
  question you marked required should simply be told.

- **The forms work on a tablet held sideways.** Everything was laid out for a phone held upright, so
  a tablet in landscape got one narrow column down the middle with the Send button below the fold.
  Wide screens now put the questions side by side.
- **Every form says Jazakumullahu khairan** rather than "Thank you", and carries a small line saying
  it is managed with OpenMasjid Students.
- **Signing a tablet in gives the address on your own network**, not the public one — it only works
  on your network, so the public address was a link guaranteed not to open.
- **"Saved" now looks like an answer.** The green confirmation style used by seven screens — the
  admissions settings, admitting a child, re-admissions, a household's details, a student's record,
  a family's record and the parent portal's payment screen — had no styling behind it at all, so
  every confirmation in the app rendered as plain text beside the form it belonged to. It has looked
  like that since the style was first used.

- **The admissions form reads properly on a dark phone.** Its stylesheet set the dark colors *above*
  the rules they were meant to replace, and a browser takes the later rule — so a phone in dark mode
  got a white card with pale grey labels on it, which is close to unreadable. Every color on that page
  is now a single named value with one dark override, and two tests hold it there. The page also
  stopped shipping a paragraph of our own notes to everybody who opens it.
- **Panels stopped overlapping their own contents.** An inquiry's parent and contact details were
  drawn with the styling used for the list that drops down under a search box — which floats above the
  page by design — so it covered the school and year boxes underneath it. The same borrowed styling
  was on the settings origin list and a student's office notes. There is now a separate style for a
  list that sits *in* the page, and a test that fails the build if the floating one is used for a list
  again.
- **The wording on the public form is shorter.** "Nothing here is a commitment — it starts a
  conversation" and the rest of it are gone; the form says what it is for and stops. Every one of
  those sentences is still yours to rewrite under Settings → Admissions.

- **The academic layer is specified.** The v0.35.0 decision to narrow this app to fees and money is
  reversed: a real student record, admissions, a daily register, a gradebook and report cards are
  being built back, in six phases that each ship on their own. **No feature code yet** — this is the
  specification, written before the code the way the payments and WhatsApp doctrines were.
  `CLAUDE.md` §4a is the scope and carries the status per phase; `docs/ADMISSIONS.md`,
  `docs/ATTENDANCE.md` and `docs/ACADEMICS.md` are the specs; `docs/DATA_MODEL.md` lists the
  eighteen planned tables; the README says plainly which of it exists.
- **Two invariants were amended rather than quietly worked around.** §14's "no medical fields"
  becomes an amendment with conditions — admin-only through a role-keyed column allow-list, off
  until an office turns them on, never parent-facing, never in a log, alert, export or Fabric
  response — because the default without that mechanism is that finance sees them with no code
  change at all. And §14 now carries the **attachment rules** §4 had been citing since before they
  existed, which is the same dangling-citation defect §14 recorded about itself in 0.51.0-dev.17.
  **Photos, documents and uploads of every kind stay out**, so nothing needs them yet.
- **Three things the spec records as costs rather than discovering later.** Class history cannot be
  reconstructed — every class-change audit row holds the new value and never the old one — so
  `enrollments` comes back and roster history starts the day it ships. `charges` has no unique index
  and `chargeAdd` does not check for an existing row, so re-approving a re-admission would charge a
  family twice; a natural key lands before admissions does. And a migration whose hand-typed `when`
  is not strictly increasing applies on a fresh database and is skipped forever on a live one, so a
  journal guard test lands first.
- **Admissions, first half: the door and the desk** (§4a Phase 2, `docs/ADMISSIONS.md`). Four tables
  and two fee columns on the school year, in one migration verified against a live database holding
  students, invoices, payments and charges. The hardest rule in the phase is what the shape enforces:
  **an inquiry is not a student and not a household.** It never mints a Student ID, never reaches the
  directory, is never billable, and the one column linking it to a child points forward and is null
  until conversion — so nothing on the payment path can reach back into an unconfirmed, publicly
  submitted record. Its state is **stored truth**, never inferred from whether some other row exists,
  which is how a half-failed conversion would otherwise read back as a success; and `admitted` is
  unreachable from the office's own transition by TYPE, so nothing can claim a student nobody created.
  Every move writes two rows from one function — the audit row §14 requires, and the trail row the
  office actually reads, because nothing in this app reads the audit log (§5, §9).
- **The public form is the only unauthenticated write surface in this project, and every control on
  it is written out rather than inherited** — there are no Fastify hooks in this repo, so nothing is
  applied to a plain route by default. It answers `{"ok":true}` and nothing else, byte for byte,
  whether the submission was stored, recognized as a repeat, missing a field, caught by the honeypot,
  filled in faster than a person types, over one source's hourly cap, over the install's ceiling for
  the day, or sent after intake closed — because any difference answers "is this child already known
  to you?" for anybody who asks, on a surface with no lockout behind it. The minimum time-to-submit
  is **signed**, since an unsigned timestamp is a number a bot edits, and the key is stored rather
  than held in memory: a restart between opening the form and sending it would otherwise discard a
  real family's inquiry silently, and the identical response means nobody would ever find out.
  `frame-ancestors` comes from an origin allowlist re-validated on read, never `*`; nothing submitted
  reaches a log line or an audit detail, the body being attacker-controlled and therefore also an
  injection sink; and the new `admissions-inquiry` alert names the child only in the mail going to
  addresses an office typed — the platform channel and the webhook get "1 new admission inquiry" and
  no name, the per-event naming exception staying granted to `payment-received` alone.
- **What an adversarial review of the phase found, and what it cost to fix** (0.52.0-dev.10). Seven
  real defects, every one of them the same shape: **something new was added without revisiting the
  code that already depended on there being less of it.** Three new `ON DELETE restrict` foreign keys
  landed while the two delete procedures kept refusing on their old hand-written lists — so a masjid
  that assigned one inquiry to a second school could never delete that school, and saw "Something
  went wrong at our end" with nothing on any screen naming the one record in the way. Those lists now
  live in `structure/blockers.ts`, together, with the rule stated once, because Phase 3 adds three
  more references to the same two tables. The screen's warning is built from the same function the
  refusal uses, so they cannot name different things.
  Alongside it: clearing a guardian's name on a re-admission form no longer silently discards the
  phone number changed in the same submission (a rule about ONE field was deciding the fate of two
  others); a reorder list that names the same waitlist row twice can no longer leave a hole in the
  queue; opening re-admission for a year no longer reaches the other school's children, since a year
  belongs to one school and "everyone" did not; and clearing the daily-ceiling box to retype it no
  longer reads as a ceiling of zero and quietly closes the form.
- **Two things that were shipped as switches and did nothing, now do it.** The year's **enrollment
  fee** had columns, a procedure and a charge path, and no screen anywhere that could set one — it is
  now on the school-year form, where blank means no fee, which is what most madāris charge. And the
  **acknowledgement email** had a switch and an editable message with no sender behind them; it sends
  now, holding the master parent-mail pause first, the office's own switch second, and carrying
  nothing the sender wrote — quoting a stranger's message back to an address the same stranger typed
  is how a form becomes a way to deliver text to somebody else over the madrasah's name.
- **Re-admission — the children who are already here** (§5 of the spec). Opening a year for a cohort
  goes through the SAME `structure/audience.ts` that mass fee apply and the onboarding send use, which
  is also what enforces "withdrawn students are excluded" — that resolver returns active students
  only, so it is enforced in one place rather than remembered in three. **What comes back is a diff,
  not a blind overwrite:** the form is pre-filled, so most of what a family sends is what was already
  there, and only what actually moved is written — `updated_at` still means something after three
  hundred families re-enroll. An absent field means the form never carried it; an empty one means
  somebody cleared a box on purpose, and conflating the two would either wipe untouched fields or
  refuse to honor a deliberate clear. The office can refuse one field and accept the rest. **Preview
  and commit agree because they call the same function**, which a test asserts over the same input.
  Everything is idempotent — opening, approving, and the re-enrollment fee, keyed
  `readmission:<student>:<year>` — because the normal mode of use is three hundred families and every
  button pressed twice. `lapsed` is a button, never an inference from silence: deriving it at read
  time would make the screen disagree with itself between two refreshes.
- **One-time link tokens now live in `auth/tokens.ts`**, and invites and password resets were
  repointed at it in the same commit. There were three copies of "CSPRNG, then SHA-256, then an
  expiry" and a fourth was about to be written — three places to get single-use or hashing wrong, on
  surfaces reachable from the internet. The family's re-admission link is minted there, stored only
  as a hash, single-use, and is **email or print only** — a token link is auth-critical and never
  travels by WhatsApp, where a number can be banned overnight.
- **The re-admission link says which failure it is** — expired, already used, already dealt with —
  unlike the inquiry form, which answers identically whatever happens. Not an inconsistency: the
  inquiry form's key is a child's name, so any variation is an enumeration oracle, while a 256-bit
  token is unguessable and telling its holder "you already sent this" reveals nothing to anybody who
  did not already have it. A family staring at "not found" is a phone call to the office.
- **Conversion — an inquiry becomes a student** (`admissions/convert.ts`, §4 of the spec). One
  transaction: the household, the child, their guardians, their fee plan, their class and the move to
  `admitted`. **Idempotent by construction rather than by a guard bolted on** — a double-clicked
  Admit, a retried request and a double-submitted form all find the inquiry already admitted and get
  the existing child back, because the state is stored truth written in the same transaction as the
  student it is true about. Not "does a student with this name exist", which is a question a madrasah
  with two children called Muhammad Ali cannot answer. The **enrollment fee** goes through the charge
  machinery that already existed, keyed `admission:<inquiryId>` in the UNIQUE `charges.source_key`
  Phase 0 added for exactly this — so a family cannot be charged twice for enrolling once, and a
  waiver or a per-family override is honored without touching what the year charges everybody else.
  It is raised AFTER the transaction commits, deliberately: a failure there leaves an admitted child
  with no enrollment charge, which an office can see and fix, rather than rolling back a conversion
  that had already succeeded.
- **`createStudentRow` moved out of the router into `people/create.ts`**, unchanged. It was
  module-private inside `trpc/people.ts`, and an inquiry has to become a student through the existing
  write path because that is what mints the Student ID (§16) — so the choice was to lift it or to
  write a second thing that mints an ID its own way. Every path that creates a child now goes through
  one file, which is also the only place a Student ID can come from.
- **A sibling is offered, never assumed — in either direction.** `siblingHints` reuses `identityKeys`
  from `people/household.ts` rather than adding a third matcher, and reports WHY a household matched
  (an email match outranks a name). It is a hint and nothing else: silently joining a matched
  household is the same mistake as silently duplicating one, and worse, because it attaches a child
  to an address and a set of guardians nobody confirmed.
- **`admitted` is reachable from every live state, which the spec's diagram does not draw.** Written
  down as a deviation rather than slipped in: a family admitted the same morning they walked in would
  otherwise need four actions for one conversation, two of them recording an offer nobody made. The
  invariant is untouched — `admitted` still means a student exists, and only conversion can apply it.
- **Forty new tests, nine guards proven by mutation**, and one of those mutations found a real bug
  rather than confirming a fix: the hardened limiter's eviction never ran at all, because the map
  refuses new keys AT its ceiling and so can never exceed it — which would have left a limiter that
  filled with expired entries and then refused every new key forever, on a surface that fails closed.
  Reclaiming dead entries now has its own test.
- **The rate limiters stopped forgiving themselves under a flood**, which they had been doing since
  they were written, and two live surfaces were bypassable through it with no secret needed. Both
  limiter maps were bounded by evicting the oldest entry, and the repo's own test asserted the
  consequence out loud: flood fifty thousand junk keys and a key that was at its cap is allowed
  again. The per-Student-ID lockout — the only thing standing behind an ID with no PIN — is keyed on
  the code the caller supplies, so an attacker sweeping codes generated that flood for free and
  unlocked the ones they had already locked. Eviction is now ordered and a live block is never
  dropped; a map that fills with live blocks stops admitting new keys instead of growing, failing
  closed on public surfaces and open on the login path, where locking every parent out of their own
  portal is the worse of the two. Alongside it, an IPv6 address is now folded to its **/64** before it
  is used as a limiter key, in the one place a request becomes a key: the smallest block anybody is
  assigned is a /64, so one ordinary household held 18 quintillion free buckets and every per-IP
  limit in the app counted to one. The old test asserting the forgiving behavior is inverted, and
  there is no raw client-IP helper left for a future limiter to key on by mistake.
- **The import update path, and the five rules that make it safe.** The Student ID column is the
  identity and a name is never matched on; an ID matching nothing is an error rather than a silent
  create; an empty cell leaves the field alone (`(clear)` empties one on purpose); only what changed is
  written, so a row matching the record produces no write at all; and repeating an exported fee plan,
  amount or guardian is silent while trying to change one is refused. Twenty-four tests, including a
  full export → re-import round trip asserting that nothing at all is written. Two proven by mutation:
  making empty mean "clear", and letting an unknown ID fall through to a create, each turn the right
  tests red.
- **Address, languages and nationality moved from the student to the household** (migration 0043),
  one release after they shipped and before any stable release carried them. `people/fields.ts` gained
  a `scope` per field, `familyColumnsFor` projects the household through the same allow-list the child
  goes through, and a field submitted to the wrong procedure is refused rather than written into the
  wrong table. Verified against a live database: the first NON-EMPTY value per household is carried
  across, whitespace is not a value, and the student columns are dropped in place.
- **Under it all: `people/fields.ts`, and it matters more than the fields.** `familyGet` was an
  admin-or-finance procedure selecting the whole student row, and the finance shell renders the same
  household component the admin shell does — its read-only flag only ever wrapped buttons. So a medical
  column would have reached finance through an ALTER TABLE and no code change at all. One file now
  answers all three questions about a field (does it exist, did the office switch it off, may this role
  see it) and a role's query fetches only the columns it may have, so what a role cannot see is never
  read out of the database. Proven by mutation: widening the allow-list to finance turns three tests
  red. Migration 0042 was verified against a live database holding students with notes.
- **`lib/xlsxWrite.ts` — writing a workbook with no spreadsheet library**, the other half of the reader
  added in 0.48.0. STORE-only ZIP, inline strings so there is no string table, ISO date TEXT so there
  is no style table and no handing the value back to Excel's locale. Every test round-trips through the
  real reader, which is the assertion that matters: a file we hand an office is one this app reads back.
- **Phase 0 is built — three foundations, none of them visible to a masjid.** A guard test on the
  migration journal, because since 0032 the timestamps that decide whether a migration runs have been
  typed by hand, and one that is not strictly greater than the last applies fine on a fresh database
  and is skipped **forever** on a live one — the app boots, reports success, and fails later on a
  missing table. A `source_key` natural key on `charges` with one writer, so software raising the same
  fee twice creates one charge and reports that it did; the database enforces it rather than a
  check-then-insert, and the upgrade was verified against a database that already held charges. And
  the CSV formula guard now round-trips: `+44…` phone numbers and negative amounts came back with a
  `'` welded to the front once a template is exported pre-filled and re-imported. The guard itself is
  untouched — it is reversed on the way IN, and only when a formula character follows, so `'Abd Allah`
  is not quietly renamed.

## [0.51.0]

- **Parents can now cover the card processing fee, if you want them to.** Every card payment costs the
  madrasah about 2.9% plus 30¢, so a $100 bill has always brought in $96.80. Switch this on and the payer
  is charged $103.30 instead and you receive the full $100. It is **off until you turn it on**, it never
  touches cash or checks, and parents see the fee on its own line before they pay — with a sentence
  saying plainly that the money is not the madrasah’s but what Visa, Mastercard and Amex charge to accept
  a card. Bank payments cost a fifth as much, so they have their own switch and their own figure, and the
  screen shows you exactly what a $100 and a $500 bill would come to before you decide.
- **WhatsApp messages now say whether they actually arrived.** The queue log used to stop at "Queued",
  which only ever meant OpenMasjidOS had accepted the message — and when a masjid hit a platform fault
  where nothing was delivered for over a day, neither the office nor this app had anything to look at.
  Rows now settle to **Sent**, or say plainly that a message failed or expired. (Needs OpenMasjidOS
  0.51.1 or later; on anything older a row stops at Queued and the screen says so.)
- **There are no more quiet hours.** OpenMasjidOS used to hold every message between 9pm and 7am, staff
  alerts included — so a declined card on a Sunday evening waited until Monday morning, which is the
  opposite of why anyone puts their number in. A message now goes out when the pacing allows, whatever
  the hour.
- **The office can record that a parent does not want WhatsApp.** It sits with their name on the family’s
  record. Parents say it at pickup rather than by signing into a portal, and until now the only way to
  honor it was to delete their number — which also lost you the ability to ring them.
- **The screens that scroll are faster.** Opening a family’s billing record and moving down it used to
  stutter, worst on an older office PC or a Raspberry Pi. Two things were behind it: the frosted-glass
  effect was being computed separately for every input box on screen — about thirty of them inside one
  billing record — and recomputed on every frame of the scroll; and the money on a busy screen was being
  formatted the slow way, hundreds of times per redraw. **Nothing looks different.** The hover
  animations, the glass and the window entrance are all still there.
- **"Which month?" is now a dropdown everywhere it is asked.** Adding a one-off charge, or applying one to
  a whole class, used to want a period key typed as `2026-07`. A typo there put the charge on a month that
  would never be billed, where it sat unnoticed.
- **A test WhatsApp now tells you which phone it went to.** A household usually has two parents and the
  test goes to whichever number can be read — so if you were watching your own handset, you could wait a
  day and conclude the whole feature was broken.
- **A month you voided can be billed again.** It could not be: voiding a bill to correct it left that
  child unbillable for that month for good — by hand and by the nightly job — and the only feedback was
  "Generated 0 invoice(s)", which reads like there was nothing to bill. Any one-off charge that was on the
  voided bill also stopped being owed, silently. Both fixed: the month regenerates, and the charge comes
  back with it.
- **Per-term fee plans are not billed, and the app now says so instead of implying otherwise.** The
  cadence can be chosen and assigned, but invoices are generated by month and nothing raises a per-term
  line — so a madrasah could set a term fee and collect none of it. The fee-plan form now says this when
  you pick "Per term", and the full-year figure leaves those fees out rather than quoting money that will
  not be charged. If you have per-term plans configured, check whether you have been invoicing them.
- **The app writes American English throughout.** "Cheque" is now "check", and the same for every other
  British spelling in the app, on printed sheets and in emails.

### Also in this release

**The 0.51.0 audit** — a full documentation, security, bug and dead-code pass over the repo before
release. Twelve parallel review dimensions, findings adversarially verified, 82 confirmed and applied.

- **Security.** `staff.resetPassword` did not revoke the target account's sessions — the only one of the
  three password-writing paths that did not, so a held cookie kept full API authority for the rest of its
  12-hour life after an admin reset the password, which is often done precisely because an account looks
  compromised. `mustChangePassword` is not a substitute: it steers the browser and gates nothing. It now
  signs that account out, sparing only the caller's own cookie when they reset their own password (the
  `keep` pattern `changePassword` already uses, since this procedure has no self guard and the UI offers
  it on every row).
- The printed statement's **QR code** resolved its address from the install-time env mirror and could fall
  back to the LAN host, so a masjid whose tunnel URL changed printed QRs pointing at an address that no
  longer resolved. It now uses the same resolver as every emailed link (`portalBase`), with the request
  host kept only as the last resort — which is correct for a LAN-only install and wrong for anything else.
- A replayed autopay **success** reset the retry ladder on an already-charged run, so a reconcile pass over
  an old PaymentIntent handed a family mid-decline a fresh three attempts and pushed back the auto-disable.
  The failure path has always guarded on a still-pending run; the success path now does too.
- The **year grid** re-derived an invoice's status instead of using the ledger's rule, and asked "has
  anything been paid?" before "does this cost anything?" — so a fully-waived month read Open in the grid
  while the statement called it Paid. `statusFor` is now exported and used by both; the comment on it
  already named this exact symptom, one file over.
- `assertBillablePeriod` skipped the reserved-name check for a term period, not just the month-spelling
  rule it is meant to exempt — so a term run could be aimed at `carry-in` or at a single charge's own
  invoice. Split into `reservedPeriodError`, which nothing is exempt from.
- Autopay's emails called a saved **bank account** a "card" (`cardLabelFor` read `brand` only, and a
  `us_bank_account` row keeps its institution in `bankName`). Telling a family their card was declined
  when they never gave one is a phone call. One namer now, in `payments/methods.ts` beside `feeKindOf`.
- The parent portal printed a **raw i18n key** after a successful card payment — `paidOptimiztic` with a
  `z`, against a catalog holding `paidOptimistic`. One character, on the screen a parent sees the moment
  their money leaves.
- Household **statements** printed the raw enums `ach` and `carry_in` to parents; the invoice document's
  copy of the same table had both. The **past-due digest** told an office "parent reminders are switched
  off" in the same email that reported the reminders it had just sent by WhatsApp. The **Recorded by**
  column printed the channel word for a card payment instead of the "Automatic" label written for it.
- **Documentation.** Every `.md` file checked against the code. `CLAUDE.md`'s §8 repository tree was
  missing seven modules and two routers and mislocated `public/`; §9's schema list claimed to be complete
  and was one table short; §11.2's wire contract omitted the two 0.51.0 processing-fee fields that §11.3
  and the shipped code both depend on; §17 documented a build step that typechecks (it does not) and a dev
  proxy missing two of the three document prefixes. `docs/FABRIC_BILLING_CONTRACT.md` — the extract four
  repos read — had dropped `students_channel` from the metadata block, undercounted reconciliation's
  channels, and lost the receipt a recorded external payment sends. `PAYMENTS.md` did not know about
  standing payments, quoted a card fee the code disagreed with ($59.79 against the real $60.05 — the
  code's own comment was wrong too, at $59.98), and numbered its Refunds section §13.4, which is
  CLAUDE.md's no-webhook doctrine. `WHATSAPP.md` credited the platform queue with pacing removed in
  platform 0.51.1 and documented a 404 behavior its own next section calls a defect. `DATA_MODEL.md`
  asserted a live gradebook and tracked five assumptions the v0.35.0 pivot closed. `README` claimed an
  admin can force autopay off (never built) and that nobody in the office can override a WhatsApp opt-out
  (they can, since 0.51.0). All eight anchor links in `AUDIT-2026-08-13.md` were broken — GitHub does not
  support `{#id}` heading attributes.
- **Dead code removed:** three unused exports (`isParentEvent`, `cachedWhatsAppStatus`,
  `setTestStudentId`), a DB column nothing has ever read (`users.staff_notes`), two env vars parsed into
  config and never used (`SCHOOL_NAME`, `CURRENCY` — the school name and currency are collected in-app),
  80 lines of dead CSS in `admin.css` (a replaced top-bar layout, `.back-link`, `.fam-card`, `.admin-nav`
  and a phone rule for grid classes nothing uses), and two superseded i18n keys. A third orphaned key was
  the success message for the hard-delete, which is now shown rather than deleted. The print stylesheet
  hid `.scene-bg`, a class the app has never rendered — so the ambient backdrop was not being hidden when
  printing; it is `.scene`.
- Dead rules in the three **ported** stylesheets (48 of them) were found and deliberately left alone:
  those files are kept structurally identical to OpenMasjidOS for re-sync (§15), so the dead rules are
  upstream's. Recorded so they are not re-discovered as a cleanup opportunity.
- A test was a **latent time bomb**: `joinMidYear` asserted that `2026-09` was "still ahead of us", which
  was true until the calendar reached it. It now derives the month from the clock.

- **Payment notices to your notification channel can now name the child.** OpenMasjidOS forwards this
  app's routine notices to whatever channel your masjid set up — usually Slack or Discord. Those notices
  have always said "A tuition payment of $250.00 was received (cash)" and deliberately no more, because
  this app cannot see who is in that channel. Under **Settings → Who to tell at the masjid** there is now
  a switch that sends "$250.00 paid for Yusuf Ismail (cash)" instead. **Off until you turn it on**, admin
  only, and it covers payment notices and nothing else — no other notice this app sends there will ever
  name a family, whatever the switch says. Two things the screen tells you before you decide: a payment
  recorded by hand also names whoever recorded it, and there is one notice per payment, so a busy Sunday
  is a busy channel.
- The app now says so in its log when your notification channel rejects a message. It used to ignore the
  answer completely, so a webhook that had been removed or misconfigured looked exactly like a quiet day.
- **A Billing button on every child in a family's record.** The billing window could already open the
  household record; the way back did not exist, so an office looking at a child and asked what they owe
  had to leave, change tab and find them again. It opens on that child, and finance can use it.

- Four paint-cost fixes behind "the screens that scroll are faster", all in `shell.css` because
  `glass.css` and `app.css` are verbatim ports (§15). **`backdrop-filter` was uncapped on
  `.glass-inset`** — glass.css caps a `.glass` nested in a `.glass` and says why, but never the inset,
  which is on every input, select and inset panel in the staff shell: 286 across the app, 27 inside one
  billing record, each its own render surface, all inside one scroll container. **A window's entrance
  animated `filter`**, and being declared `both` it left `filter: blur(0)` applied for the life of the
  window — not the same as no filter: it holds a render surface and makes `.win` a backdrop root, so
  every frosted element inside was re-blurring the window's own scrolling content on every frame,
  permanently, for a blur of zero pixels. **A window's scroll chained into the page** behind it at the
  ends of a long record, which is both wrong and expensive. **The aurora now stands down during a
  scroll** (`lib/scrollIdle.ts`) — it is cheap in itself but it sits behind every frosted surface, so
  looping forever held the whole page's glass in a permanent repaint loop.
- `formatMoney` builds one `Intl.NumberFormat` per currency instead of one per amount, on both the
  browser and the server. Constructing one costs an order of magnitude more than formatting with one that
  exists, and it is called once per money cell — a billing record is every invoice, every line of every
  invoice and every payment, and the year view is every child times twelve months, with the lot
  re-rendered on each keystroke in any form beside them. The server pays the same cost per amount in
  every statement, invoice and CSV export.
- The window override needed its own `prefers-reduced-motion` branch: a media query adds no specificity,
  so a two-class override wins inside app.css's reduced-motion block too and would have handed the
  animation back to the people who asked not to have one. `styles/paintCost.test.ts` fails without it —
  along with the inset cap, the entrance filter, and the attribute name `scrollIdle.ts` and `shell.css`
  have to agree on, which is silent on both sides if they drift.
- Three headlines of this release had been pasted inside the changelog's own explanatory HTML comment, so
  they reached neither GitHub nor the app's What's new: the WhatsApp delivery status, the end of quiet
  hours, and American English. Recovered, and the comment's sentence put back together.

- **A family who always pays the same way can now be recorded automatically.** Open a child’s billing
  record, set the channel — cash, check, bank transfer, Zelle — and the day of the month, and the app
  records the payment for you instead of somebody keying it in twelve times a year. **It records the
  payment whether or not the money arrived**, which the screen says plainly: the bill shows as paid and
  the family will not be chased for it, so if a month is missed you reverse that payment in the history
  below. Two things stop it going wrong quietly — it records only what is actually OWED that day, so it
  can never mint credit or charge more than the bill, and it can never record the same month twice.

- **A student who has already been billed can now be deleted for good.** Until now the app refused, and
  withdrawing was the only option — right nearly always, but useless for a test roster you billed by
  accident while setting up, which left children on every screen who could never be removed. The refusal
  is still what you meet first; behind it there is now an option to erase them anyway. It tells you
  exactly how many bills and payments it will destroy and what they came to, and asks you to type the
  child’s name, because none of it can be undone. It does not touch Stripe — a card payment or refund
  stays on your Stripe account exactly as it is; only this app’s record of it goes. Admin only, and the
  audit trail keeps a note of what was removed.
- Withdrawing or deleting a child from their family record now updates the Students tab straight away,
  instead of leaving the old status there until you reloaded the page.

- **You can see what a year of fees comes to.** Open a family’s billing record and there is a Full year
  figure per child — counted **from where that student’s billing actually starts to the end of the year**,
  which for a child who joined in February is five months and not ten. The whole year is shown underneath
  when the two differ. It uses however many months you actually teach and that child’s own agreed amount
  rather than the plan’s list price. It is a **quote, not a bill**: nothing is charged and their balance
  does not move, so you can tell a parent the number at the enrollment desk without committing anything.
- **A student joining mid-year can have their first month set to whatever you agreed.** You could already
  say which month to bill them from; now you can also say what that first month comes to, for a child who
  starts on the 15th and is charged part of it. It appears on their bill as its own line, so a parent can
  see why it differs instead of wondering. The field is on both places you add a student — the Students
  tab and a family’s own record — which it was not when this first shipped.
- WhatsApp delivery checking is now exact rather than approximate: OpenMasjidOS names the specific
  messages it was wrong about, so the right rows are marked and no others. It also says what went wrong
  — a session that signed itself out, a phone needing re-linking — which is the difference between
  knowing what to check and going looking.

- **A one-off charge is now billed straight away, without generating the month first.** Adding a book fee
  in the middle of August used to leave it waiting: either you generated August's tuition early —
  committing every child's bill — or you told the parent to wait. Now it becomes a small bill of its own,
  due today, payable in the portal, at the kiosk or on your website the moment you add it. That is the
  default, and it works the same when you apply a charge to a whole class. Putting it on a month's
  invoice is still there when you'd rather the family got one bill than two, and it is still how a credit
  works — a credit has to come off something, so it stays on the month it reduces.
- **A WhatsApp that says "Sent" now admits when it might not have arrived.** A masjid's WhatsApp can sign
  itself out on its own, the way WhatsApp Desktop does. When that happened, OpenMasjidOS kept accepting
  messages and recording them as sent while none of them were delivered — for over a day. The platform
  now spots it within about ten minutes and tells us which messages it was wrong about, so those rows say
  **"May not have arrived"** instead of "Sent", and Settings → WhatsApp tells you how many and what they
  were about. Nothing is resent automatically: sending a family a second copy of a bill they already read
  risks the very number you need, and every one of these messages also went out by email. What the screen
  does tell you is **which families have no email address**, because those are the only ones who were
  genuinely left uninformed — and they are the ones worth a phone call.
- **"Failed" no longer appears next to messages that probably arrived.** When OpenMasjidOS can no longer
  say what became of a message — its record has aged out, or your server is older than that feature — the
  log said *Failed*. It now says *May not have arrived*, because those are different things and the first
  one had offices chasing families who had already been told.
- A message can now sit at *Queued* for much longer than before, on purpose: if the WhatsApp link drops,
  messages are held until somebody re-links the phone rather than being thrown away.
- **You can now send families a message explaining what all of this is.** Every other message this app
  sends is about something that happened — a bill, a receipt, a reminder — and none of them says what a
  parent portal is, or why an unfamiliar number is suddenly texting about fees. This one does, and then
  tells families to ask the office for their family sheet, which has their children's IDs, the fees and
  every way to pay. It goes by email and WhatsApp, and on WhatsApp it tells them messages will come from
  that number so nobody blocks it. **Students → Onboarding message**: send to everyone, a course, a
  class, or students you pick — and picking one child picks their brothers and sisters, because parents
  belong to the whole household. There is a button on each family's own record too. It shows you how
  many households you are about to write to, and how many of them you can actually reach, before you
  press anything. Every word of it is yours to change in **Settings → Onboarding message**, where you
  can read exactly what a family will get on each channel.
- It sends to the first 50 households each press and tells you how many are left — messages go out
  slowly on purpose, because the risk of a ban attaches to your masjid's phone number and a burst of two
  hundred is how that number is lost.
- **The processing fee on the printed family sheet is now one line, not a paragraph.** It reads as a
  short italic note at the end of the portal, website and kiosk lines — the ways to pay that carry a
  fee — and the office line simply does not have it, which says "not this one" without spending a
  sentence on it.
- **If parents cover the card fee, they are now told so in all three places it matters.** Setting up
  automatic payments shows the tuition, the fee and the total — worked out on what the family owes
  today — and it shows this while they are still deciding, before any card is saved. It used to appear
  only after a card was already on file, which is the one moment it was no use. An automatic payment
  happens with nobody watching a screen, so that page is the only chance to show the figure at all.
- **And the printed family sheet says it too**, with a worked example and the line that matters to a
  family choosing how to pay: cash or a check handed to the office avoids the fee entirely. The sheet
  is where that choice is made — the portal only mentions the fee once somebody is already paying. It
  is your own wording, editable in Settings like every other sentence on the sheet, and the figures are
  worked out by the same code that will charge the card, on the same example bill Settings shows you.
- **Buttons sit level with the boxes they belong to again.** "Send test" beside the email address had
  dropped a line below it, and the Send-a-test button on the WhatsApp test student had fallen to the
  bottom of the card with an empty gap above it. One layout rule was at fault for both, and it also
  quietly affected every screen where you pick a student by name — recording a payment, linking a
  sibling, applying a charge to a class.

- **An alert that can fire over and over now speaks once every half hour, and says how many it held
  back.** Three of them could repeat without limit: one per Student ID when somebody is guessing IDs
  at the kiosk, one per payment when the daily check recovers a backlog, and one per account when a
  password is being guessed. OpenMasjidOS used to absorb that and no longer does. The held count is
  reported rather than dropped — with someone guessing IDs, how many is the whole point.

- **WhatsApp messages are now paced by this app, not by OpenMasjidOS.** The platform used to refuse to
  send too fast; as of its 0.51.1 it does not, because its own pacing was blocking every app’s
  messages behind whichever one was stuck. So there is now a limit here — 12 parent messages an hour
  and 60 a day by default, both adjustable under Settings → WhatsApp. It matters because the risk of a
  ban attaches to the masjid’s phone number, it is shared with every other app on the server, and a
  blocked number cannot be got back. An invoice run messages every household, so without a limit that
  is two hundred messages in a few seconds. Anything over the limit is not sent on WhatsApp — the
  email still goes, which is why the limit is safe.
- Staff alerts are deliberately outside that limit: a declined card must not go unsent because an
  invoice run used up the day’s messages first. A test message is outside it too.
- **When OpenMasjidOS refuses a message it now says why, in plain words** — "That phone number needs a
  country code", "That is the number WhatsApp is linked to", "That group has not been approved". Those
  used to be recorded as a bare error number, which made a five-second fix look identical to a
  message that vanished.

- If your masjid was waiting on WhatsApp messages from before the platform fix, they are gone rather
  than late — the queue was never durable, so each restart discarded it. Re-send anything you need.
- The queue log records the platform's own message id, and a job asks every fifteen minutes what became
  of anything still waiting.
- A test WhatsApp says which parent's phone it went to, and a parent about to switch autopay on is told
  that the automatic charge carries the processing fee.

- **Why a WhatsApp says *Queued* and nothing arrives is now answerable.** This app hands a message to
  OpenMasjidOS and is told it was accepted; everything after that belonged to the platform, and we had
  no way to ask. Two blind spots on our side are closed: the queue log now records what the platform
  actually answered instead of treating any success as a hand-over, and a reply that explicitly refuses
  a message is no longer logged as queued.
- **There are no quiet hours any more.** OpenMasjidOS used to hold every message between 9pm and 7am —
  including staff alerts, so a declined card on a Sunday evening waited until Monday morning, which is
  the opposite of why staff carry a number. That window is gone, and the pacing that remains lives here
  instead (12 messages an hour, 60 a day, adjustable).
- Past-due reminders were already configurable and still are — off until you turn them on, then after a
  grace period (3 days) and at most once every so many days (7), both set under Past due in Settings.
- The processing fee is advertised to the kiosk and the donation site over the Fabric (`info.fee`), so
  those two can quote the same figure and word it the same way. A consumer that ignores it keeps working
  exactly as it does now.
- The fee is never recorded as tuition. It rides on the Stripe charge itself and is taken back off before
  anything reaches the ledger — including a day later, by the reconciliation job that never saw the
  payment being made.
- A refund still returns everything the payer handed over, fee included.

## [0.50.0]

- **You can now message parents on WhatsApp** — through your masjid's own server, with nothing passing
  through an outside company. Everything with detail in it still goes by email; a WhatsApp is the short
  note that tells a family to look.
- **Four new things you can tell a parent, by email as well as WhatsApp:** a new bill is ready, an
  automatic payment is coming up in three days, a saved card is about to expire, and a refund has been
  made. The first closes the biggest gap the app had — until now the first a family heard about a month's
  tuition was the reminder that it was late — and the card one heads off the usual reason automatic
  payments quietly stop working.
- **It starts switched off, paused, with nothing selected.** Turning it on sends nobody anything. You choose
  which messages, set a **test student** whose household receives them — **by email as well as WhatsApp** —
  while everyone else stays quiet, see a real one arrive, and only then lift the pause.
- **You can rewrite what every message says.** Ours are short on purpose, but if your madrasah says it
  differently, or wants the balance in every message, write your own — with the family's name, the
  children, the amount, the balance and a payment link available as tags, and a preview of exactly what a
  real family will read.
- **Before you turn it on, the screen tells you who you could actually reach** — how many parents have a
  number that works, how many have asked not to be messaged, and which numbers it cannot read, with a
  country box beside each one to fix it.
- **One button asks the families with no email address for one.** It names their children, explains why the
  school needs it, and you can rewrite the wording and read exactly what each family will get before it
  goes.
- **Staff alerts can go to a WhatsApp group** your admin approved for the app in OpenMasjidOS — a finance
  group that gets every payment, a committee group that hears when autopay switches itself off. The same
  alerts a staff member can get on their own phone, and by default they say what happened without naming
  the family.
- **Parents can turn it off themselves**, from the portal, and back on again — for either parent on the
  account, since both of them sign in to the same household. Nobody in the office can override that.
- **Staff can get alerts on their phone.** A declined card on a Sunday evening reaches whoever chases it,
  rather than sitting in an inbox until Monday. Each person adds their own number and picks what they want
  to hear about.
- **Nothing about signing in is ever sent by WhatsApp.** Invites, password resets and confirmation links
  stay on email, which always works.

### Also in this release

**WhatsApp — how it is put together**

- OpenMasjidOS owns the connection (a self-hosted OpenWA install linked to the masjid's own phone) and runs
  **one paced queue shared by every app** — spaced sends, per-recipient cooldowns, hourly and daily caps,
  quiet hours. That queue is the whole defence for a number WhatsApp does not officially permit and can
  restrict at any time, so this app never talks to a gateway, never retries a refusal, and never designs
  anything as a broadcast. The daily allowance belongs to the number and is shared with every other app on
  the server.
- **"Queued" is never reported as "sent."** Delivery is minutes away, and hours if it lands in quiet hours.
  No screen claims otherwise and nothing waits for a message to arrive.
- One place decides whether a message goes out and to whom (`whatsapp/index.ts`), with the gates in a fixed
  order: the master switch, the gateway, the event, the pause, the person's own opt-out, the number. The
  first three are checked once per event rather than per family, so a switch that is off cannot write two
  hundred log rows.
- The pause **narrows** rather than stops — the test student's household still hears everything. That
  household is resolved from the student on every send, so a child moved between households takes the
  setting with them and a withdrawn one fails closed (and the settings screen says so, rather than looking
  configured while nothing gets through).
- The opt-out lives on the **person**, not the household: one parent silencing their phone does not silence
  the other's. Nothing overrides it — not the pause exception, not the outreach button, not an admin screen.
- The queue log records the event, who it was for, when, and what happened. **Never the message itself** — a
  tuition message names a child and their family's fees. Pruned weekly.
- Country codes are configured for the install and then per parent or staff member, because a madrasa's
  families are not all in one country. One place turns a stored number into the form WhatsApp accepts, and
  it refuses rather than guesses: a national trunk zero is dropped before the country code goes on, a number
  containing a letter is refused outright (an extension typed into the field would otherwise be dialled as
  somebody else's number), and a ten-digit number is read as national even when it starts with the country
  code.
- The outreach sends to the first adult it can reach per household rather than to both parents, and is
  capped at 50 households per press with the remainder reported — asking one question should not cost the
  masjid's number twice, and handing the queue two hundred messages at once is what gets a number
  restricted.
- A staff WhatsApp carries the same wording as the alert email, which may name a household and an amount.
  The de-identified version is for third-party sinks (a Slack webhook, the platform's own alert channel); a
  number an admin typed, on the masjid's own gateway, is the same audience as their inbox — and an alert
  that cannot say which family is not worth sending.
- Staff phone numbers came back to the database with a purpose. They had been deliberately removed on the
  grounds that nothing ever contacted staff by phone; that is what changed, and the column is opt-in per
  account with clearing the number as the off switch.

**Fixed after the first madrasah set it up**

- **Settings now says why nothing is being sent.** Turning WhatsApp on and stopping there is a working
  set-up that sends nothing, because every message type starts switched off — and there was no sign of
  that anywhere: no message, and no entry in the queue log either. The panel now lists exactly which
  thing is stopping it, whether that is the master switch, the gateway, an empty message list, or a pause
  with nobody excepted from it.
- **"Send a test" works before WhatsApp does.** It now sends an email as well, so an office setting this
  up on a server that has no WhatsApp gateway yet can still prove the test student is working — and it
  says what happened on each channel rather than just failing.
- **"WhatsApp isn't set up on this server" no longer appears when it plainly is.** Two different
  problems were being reported with that one sentence, and one of them sent an admin to check a setting
  that was already correct: a server can have WhatsApp working perfectly while *this app* has not been
  granted permission to use it, which comes from the app catalogue and not from your settings. Each now
  says what it actually is, and the panel prints exactly what the server answered underneath — which is
  what identified the real cause on the first install, in a third repository entirely.

- **The test student now lifts the email pause as well.** It only ever lifted the WhatsApp one, so on a
  fresh install — where parent email starts paused too — an office could set a test student, take a
  payment, and get nothing at all on either channel. Every send path honours it now, including the
  address lookup that was quietly cancelling it.
- **"Send a test" is no longer greyed out on a working install.** The screen read a gateway status that
  nothing filled in until a quarter of an hour after the app started, so a perfectly good set-up reported
  "not ready". It now asks when the screen is opened, and again as soon as the app starts.
- **Staff phone numbers can be added before WhatsApp is switched on.** The editor was hidden until the
  channel was live, which is the opposite of the order anyone works in — and looked exactly like the
  feature not existing. Every staff row has it, with a phone column beside the name, and it says plainly
  when the ticks will not do anything yet.
- **The opt-out covers the household, not just whoever is signed in.** The portal is a household — both
  parents log in to the same balance, bills and cards — so a parent can switch messages off for either
  number without ringing the office. A guardian on somebody else's household is still refused.

**The four new notification types**

- A bill notice goes out **once per household**, not once per child, and only for invoices actually
  created in that run — so re-generating a period (which is safe by design) does not message anybody a
  second time. It names the children, because "what is this for?" is the question it answers.
- The upcoming-payment notice fires only when a bill falls due **exactly three days out**. Anything
  looser would message a family with an older overdue bill every single day until they paid, which is
  not a courtesy.
- The card-expiry notice runs on the 1st of the month and covers cards expiring this month or next, so a
  card gets at most two notices ever. Only the card autopay would actually charge — warning about a
  spare nobody is using is noise.
- All four are off on both channels until an office turns them on, and each carries the card by brand
  and last four only.

- **The app now says what "queued" actually means.** OpenMasjidOS spaces messages out and holds them
  through the masjid’s quiet hours — 9pm to 7am unless your admin changed it — so a receipt from three
  in the morning arrives at seven, not at three. The screen used to say "give it a minute", which made
  a working set-up look broken.

**Alerts to a group**

- You only ever see the groups an admin approved for this app; the platform never shows the masjid's
  other groups, and approval can be withdrawn at any time. No approved groups means the section simply
  isn't there, rather than a button that fails.
- **A group is a staff channel, never a way to reach parents.** Nothing about a family's own bill can be
  sent to one: there is no message box, and none of the parent notifications can be pointed at a group.
- Each group has one switch for whether its alerts may name the household and the amount, and it starts
  OFF. A small finance group usually wants the names; anything wider must not have them, and the app
  cannot see who is in a group — only you can.
- A per-group test sends a fixed message, so you can check a group receives before deciding what should
  flow through it.
- **Staff alerts get straight to the point** — no salam, no letterhead, just what happened. They arrive
  on the masjid’s own number for someone who has to act on them, so a line of greeting is a line to
  scroll past first. Messages to parents still greet properly; that is the madrasah speaking to a family.
- The screen now says **what a group post costs**: about ten a day, one every half hour to the same
  group, and that budget is shared with every other app on the masjid’s number. Alerts past it are not
  lost — they wait — so a busy Sunday can push Monday’s alert back, which looks like nothing at all
  until you go looking. “A payment came in” will fill a day on its own, and the screen says so.
- **“No groups approved” and “couldn’t ask OpenMasjidOS” are no longer the same answer.** They looked
  identical before, so a moment’s hiccup made the whole section vanish as if nothing were approved, and
  ticking a box could report that a group wasn’t approved when the platform simply hadn’t replied —
  sending you to fix something that was already right.
- **A group that loses its approval keeps its settings, and now shows them.** It used to disappear from
  the screen while still switched on underneath, so approving that group again — months later, perhaps
  with different people in it — quietly resumed the old alerts, family names and all. It is now listed
  as no longer approved, spelling out exactly what it would resume with, with a Forget button.
- Sending a test to a group checks it is still approved first, the same as ticking an alert does, and
  says so plainly instead of “that didn’t reach the queue”.

**Ask the app for your numbers by WhatsApp**

- **Message the masjid’s number with `!students` and get this month’s tuition figures back** — what came
  in, what was billed, what is outstanding, how many students are behind, and when Stripe was last
  checked. Your admin decides in OpenMasjidOS who is allowed to; it is off until they do.
- **It answers with numbers, never names.** A WhatsApp conversation keeps a copy forever and the phone
  holding it can change hands, so “who is behind” stays behind a login — the reply tells you there are
  four and points you at the app. Nothing it can do changes anything, either.
- Two totals worth trusting: a child who has paid ahead never cancels out a child who is behind (that
  would report a madrasah as square when somebody still has to be chased), and a withdrawn child’s
  unpaid bill still counts as owed.

**Alerts name the child, not the family**

- **Past-due digests now list the students and what each of them owes**, instead of “the Ahmed family —
  $430”. A bill belongs to a child, so a family total made you open two records to find that $430 was
  one child’s two missed months and the other was square. It still sends one reminder per household —
  one parent pays for all their children — and now says both numbers, so nine students producing five
  emails isn’t a mystery.
- **Payment alerts say who the money was for.** “$250.00 paid for Yusuf Ismail” rather than “the Ismail
  family paid $250.00” — and where one card charge covered several children, it names each of them and
  their share, which is how the payment was actually recorded.
- The same for a recovered payment, a part-recorded one, and a declined card. A card and an autopay
  setting do belong to the household, so those name the children they pay **for** rather than pretending
  a child owns the card.
- Worth saying why, beyond it being clearer: the family label is **made up from the children’s
  surnames**, so a madrasah with four Ismail households got four alerts that read exactly the same, and
  a household with two surnames read “Farooqi / Ismail” — naming a child who might not be the one behind.
- Nothing changed about what leaves the building: the webhook and the OpenMasjidOS alert channel still
  get a count and a figure and no names at all.
- **A parent’s own reminder now says which of their children is behind**, by first name, and breaks the
  total down when it is more than one — by email and by WhatsApp. “$430 is past due” is true but not
  something a parent with three children can act on. Each family only ever sees their own children, and
  a Student ID still never travels by email.

**Found in the pre-release audit**

- **Reversing a card payment used to leave the family charged.** "Reverse" writes a ledger entry: the
  bill re-opens and the family owes it again. For cash that is the whole story, because somebody hands
  the notes back — for a card it was only half of one, because Stripe still had the money. Worse, the
  real refund was then refused, so it could not be put right from any screen. Card payments now say
  "use Refunds" instead, which gives the money back *and* re-opens the bill, in that order.
- **Three of the four printable documents did not open for developers** running the app locally —
  household sheets, per-child invoices and class ID sheets each showed the app instead of the page. A
  masjid was unaffected.
- **A mid-year go-live no longer reads as this month's takings.** Recording what each family already
  owed on the day you start using the app is history, not money that arrived today; the new WhatsApp
  numbers were counting it.
- **Errors no longer show a masjid our internal plumbing.** An unexpected fault used to pass its raw
  technical message — and, on a development server, a full stack trace — through to whoever was on the
  screen. It now says one plain sentence and keeps the detail in the log.
- **An autopay charge interrupted at exactly the wrong moment can no longer be recorded twice.**
- Fifty-one leftover translation entries from features removed in v0.35.0 were deleted, along with a
  stale copy of the App Store catalogue that still advertised this app at v0.33.0.
- A pile of documentation was wrong and is now right — most of all the data-model reference, which had
  been describing the pre-v0.35.0 schema for fifteen releases. Two claims about who may do what were
  also removed rather than left: **nothing in the app reads the audit trail yet**, and **only a parent
  can switch autopay off** — both were previously written as though they worked.

**Elsewhere**

- Past-due reminders now run when **either** channel wants to chase. Gated on the email switch alone, a
  madrasah that wanted reminders by WhatsApp only had a nightly job that quietly never ran — and a household
  reached by either channel now starts its cooldown, so it is not chased again tomorrow.
- The family record shows when a parent has asked not to be messaged, so "why didn't they get the reminder?"
  has a visible answer on the screen the office is already looking at.
- `docs/WHATSAPP.md` records the whole contract: every gate, what never travels this channel, how a number
  is read, and how much goes in a message versus the email it points at.

## [0.49.0]

- **What's new says less on a release, and everything on a development build.** A masjid updating to a
  stable version now reads the handful of things that actually changed for them, instead of every fix and
  refinement that went into it. Nothing is lost — the full entry is still in the changelog, and a
  development build still shows all of it.

## [0.48.0]

- **Refund any payment, from the bottom of Billing.** A card or bank payment goes back through Stripe; cash
  or a check is put right on the ledger for you to hand over — and each row says which of the two it will be
  before you press it.

- **Every payment record says what the money was for**, not just how much and how it arrived. On a monthly
  plan that is the difference between a column of identical figures and an answer.

- **Setting up is one guided pass** — the school year and its terms, classes, fee plans, payments, email,
  staff, then your students from a spreadsheet. **Excel workbooks (.xlsx)** import directly now, and a
  student can span several rows for their guardians.

- **Starting a new school year is a proper handover**: classes promote, children carry forward, and you
  approve the plan before anything moves.

- **Add it to your phone's home screen and it looks like an app** — your own logo, your madrasah's name,
  and no address bar. It offers to do it on every account, once.

- **Parents can add a bank account**, put their saved payment methods in the order they should be charged,
  and see their whole year at a glance.

- **Past-due reminders**: a digest to you saying who is behind, and — if you switch it on — one reminder per
  household on a grace period and cadence you set.

- **From a security review of the whole app**: repeated failed sign-ins on one account are now stopped and
  you are told; two staff accounts can no longer differ only by capital letters; and dates on the money path
  are checked, so an empty date box can no longer answer with a database error.

### Also in this release

- **Refund any payment, at the bottom of Billing.** Every transaction the madrasah has taken, newest first,
  each with one button. A card or bank payment is **sent back automatically** through Stripe; cash, a check
  or a bank transfer is put right on the ledger for you to hand back — and each row says which of the two
  it is *before* you press, because they are not the same act. One card payment covering three children is
  one row, and refunding it reverses all three while asking Stripe once. Pressing twice refunds once.
  Whatever it paid becomes owing again, and the office is emailed that money went out.

  Reversing a payment used to only put the ledger right: press it on a card payment and the balance went
  back up while the family's money stayed with Stripe, with nothing saying so. That is what this replaces.
  To give back only part of a payment, add a credit on the household's record instead.

  **A balance carried forward is not listed and cannot be refunded** — it is not money this app took, so
  there is nothing to send back; reversing one would only re-open arrears the family doesn't owe. Correct it
  by re-running the go-live step.

- **Every payment record says what the money was for.** The office's ledger gave the amount, how it arrived
  and the date — which on a monthly plan is a column of identical figures, so "which bill did that clear?"
  couldn't be answered from the screen you have open when a parent asks. Each row now names the bill, and
  the line too when only part of a bill was paid. Money paid before any bill exists says "paid ahead".

- **The refund alert says how much, for whom, and what it covered** instead of just "a refund was
  recorded". The names stay in the madrasah's own email; the copy that goes to a webhook or the
  OpenMasjidOS alert channel carries the amount and nothing that identifies a family.

- **The billing record says whether autopay is on**, and what it will charge — "Autopay is on for this
  household — Visa ···· 4242". Nothing in the office showed this, so a family whose card pays on Friday
  looked exactly like one ignoring reminders.

- **Confirmations where things are hard to undo**, each saying what will actually happen rather than just
  asking: withdrawing a student, voiding a bill or a charge, taking a fee off a child, archiving a course,
  a class, a year or a charge item, deleting a term, and disabling a staff account. Archiving a class tells
  you how many children it is about to leave unplaced. Actions that take nothing away — reinstating a
  student, re-enabling an account — still don't ask, because a dialog on a harmless action is how people
  learn to click through the ones that matter.

- **Add it to your phone's home screen and it looks like an app** — **your madrasah's own logo** as the
  icon, your name under it, and it opens without the browser's address bar. With no logo set it uses the
  OpenMasjid Students logo instead. Icons for Android and iPhone both.

  On a phone the app offers to add itself — **on every account, not just the parent portal**, since a finance
  manager taking cash at the desk wants it on their home screen too. It comes up as a pop-up with a **one-tap
  install button** on Android, and on iPhone the two taps to do it through the Share sheet (Safari has no
  install button of any kind — nothing a page can call). **Remind me later** keeps it quiet for a week and
  **Don't show again** for good; closing it counts as later, never as a refusal. It never appears once the
  app is installed, or on a computer.

- **The staff screens fit an iPhone properly.** The title bar was printed underneath the phone's own clock
  and battery, and on Billing the last card sat under the floating dock with no way to scroll past it. Both
  were the same oversight: the parent portal allowed for the notch and the home bar, the admin and finance
  shell didn't. They do now, and nothing changes on a desktop.

- **A record you open on a phone has a proper header.** The window's title and its three little dots sat
  under the status bar — so the close button couldn't be tapped at all, that strip belonging to the phone.
  On a phone it is now the title, and one real close button big enough for a thumb, below the clock.
  Minimise and full-screen are gone there: the sheet already fills the screen, and minimising it left no
  visible way back.

- **Tapping a phone number dials it again.** In the list of students with no email on file, the numbers were
  linked to `/students/4453062685` — a dead page inside the app — because the link was built without the
  `tel:` part. Fixed at the source, so no screen can get it wrong.

- **The email-alerts table shows "Refund made"** instead of `settings.ev_payment-refunded`. The refund alert
  arrived without its column heading; a test now fails the build if that happens to another one.

- **Fewer columns saying the same thing.** The list of students with no email on file drops the household
  column — it repeated the surname already in the child's name, and what the list is for is the phone number
  beside it. And the go-live step no longer ends with a per-household table of balances: step 2 already
  shows each child's, and a household's is only ever the sum of theirs. The confirm and the button stay.

- **Parents can put their saved payment methods in order** — 1st, 2nd, 3rd — with arrows on each row.
  Autopay charges the first; **if it's declined the next attempt tries the second**, rather than presenting
  the same declining card again two days later. A newly added card goes to the end rather than quietly
  taking over, and removing the first one promotes the second instead of switching autopay off — it is only
  switched off when nothing is left to charge.

- **A bank account can be added in the parent portal.** There was no option — the "add a payment method"
  step only ever asked Stripe for cards, so whatever the madrasah had switched on, a parent could pay *from*
  a bank account at the checkout but never save one. It now offers exactly what your Stripe account
  accepts: a card, a bank account, whatever else you have enabled. A masjid taking cards only sees no
  change. If a bank needs to confirm the account first, the portal says so instead of looking as though it
  worked.

- **Saved cards say what they are.** A saved payment method showed as `CARD ····` with an empty expiry
  whenever it wasn't a card — the app only ever read the card fields, so a **bank account** saved in the
  portal stored nothing at all. Now: the network and last four digits (**Visa ···· 4242**), the expiry, and
  **Apple Pay** or **Google Pay** where a card came through a wallet; for a bank account, the bank's name,
  the last four and whether it's checking or savings. An expired card is flagged, since that's the usual
  reason autopay stops. Anything already saved is put right the next time a parent opens the tab — nobody
  has to re-add a card. Nothing extra is stored: no routing number, no account holder's name.

- **The payment history says what each payment was for.** It gave the child, the amount and the date, which
  on a monthly plan is a column of identical figures — so "which one was February, and did it cover the
  books?" was unanswerable. Each row now names the bill it settled, and the line too when only part of a
  bill was paid ("Tuition — Feb 2027 · Book fee"). Money paid before any bill exists says so, rather than
  looking like a payment that went nowhere.

- **The family sheet mentions paying by bank account** in the parent-portal section, and that wording is
  editable like the rest of it.

- **The portal's third tab is just "Payment methods"** — the longer name wrapped onto two lines in a pill
  sized for one. The tabs centre their text properly now whether it takes one line or two, so a longer name
  can't make the bar look broken again.

- **Recording a payment no longer lists the household under every name.** A payment lands on one child, so
  the household had no bearing on the choice and mostly repeated the surname already in the name. It still
  shows where it *is* the choice — linking a brother or sister, which merges two households.

- **The year view prints properly.** Names came out in a very light grey — the app's text colours are built
  for a dark screen and were going to paper unchanged — and centred, because a name is a button on screen.
  They're black and left-aligned now, along with everything else that was printing pale. **Each class stays
  on one page**, with two small classes sharing a sheet where they fit, so a class is no longer split down
  the middle with no heading overleaf; the month headings repeat on every page.

- **Import an Excel workbook (.xlsx)**, not just a CSV — no "save it as a CSV first" step, and birthdays
  come out as the dates they are. An older `.xls` is refused with a note on what to do instead.

- **The template has example rows in it.** All eleven columns, and four rows showing what a header can't:
  a nameless row is another adult for the student above, the Amount column overrides the plan for one
  child, and an "Aunt" is the sort of relationship the importer asks you about. Replace them with your own
  students — an example row left in is refused rather than imported.

- **A student can span several lines.** Exports give each extra parent or relative a row of their own,
  with the name column blank. Those lines are now added to the student above them, and the review step
  shows which lines became which student. A nameless line that carries a class, a birthday or an amount
  is treated as a child whose name was left out, and reported rather than folded in.

- **Fathers and mothers are filed as parents; you decide about everyone else.** The **Relationship**
  column is now read. For "Relative" — or anything else — the importer asks once whether people with
  that relationship are parents/guardians or emergency contacts, and applies your answer to all of them.
  A child whose only listed adult is a relative keeps them as a guardian either way, so no household is
  left with nobody to contact.

- **Set the right fee before you leave the import.** After the sibling step you get every student it
  added, with their plan and amount, both editable — including a note for why ("sibling discount",
  "hardship"), which prints beside the figure. Changing a plan replaces the old one rather than billing
  twice. Skippable, and all of it stays editable later.

- **Parents get a "My year" tab** — their own children, month by month, showing what's settled and what
  isn't. Built for a phone: the months are chips that wrap, so nothing drags sideways. It uses the same
  code as the office's year view, so a parent ringing up sees what the volunteer sees.

- **Generating invoices no longer means typing the month twice.** Pick the month from your school year's
  own months, and write the name once with tags in it — `Tuition — [month] [year]`. The tags fill in from
  the month you picked, so the wording and the month can no longer disagree. Your wording is remembered,
  and automatic generation uses it too. The Generate box inside a family's record works the same way now.

- **The last admin account can be removed on an OpenMasjidOS install**, where an admin can always open
  the app from the dashboard. It still refuses on a standalone install, and says which of the two things
  to do about it.

- **Find a student by name** in the import's fee step and the mid-year setup — type as you go. Searching
  only narrows what's on screen; answers you've already made still count.

- **The phone layout is fixed on the dialogs** — importing, the go-live wizard, a family record. Bigger
  controls, one-column forms, and the editing tables become one card per student instead of a row you
  drag sideways. Statements and the printed sheets read properly on a phone now too, and each tells you
  that Print opens your phone's own preview, where the share button will email it or save it as a PDF.
  Nothing about the desktop layout changed.

- **Fixed: adding a second school could move which one is the "default"**, and file a student created
  without a class into the wrong one. New schools are added to the end of the list.

- **Pause all email to parents** — a switch in Settings → Email alerts that holds everything, including
  invites and password resets. For setting the app up with your real families already in it. Nothing is
  lost: an invite still gives you the link to copy or print, and staff email is unaffected.

- **The year view shows how far each family had paid when you went live.** The go-live step already
  asked; the grid now reads that answer back per child — a hollow ✓ for a month already paid, ○ for one
  still in their carried-forward bill, which turns into a ✓ once that bill is settled.

- **"Hasn't paid at all" is now an option in the mid-year setup**, after "Not said". It carries in every
  month of the year before you went live, and it's on the "set the whole column" list too.

- **An update now actually takes effect when you reload.** The app's shell page was sent with no caching
  instructions at all, which lets a browser keep serving the old one — and because every script file is
  named after its contents, the old shell keeps loading the old app. The version in the account menu comes
  from the server, so it would read the new version while every screen was still the previous build: "I
  updated and the new feature isn't there", with the version number seeming to prove otherwise. The shell
  is now never cached. **If you're on an older version, one hard refresh (Ctrl+Shift+R, or Cmd+Shift+R on a
  Mac) gets you the current build.**

- **Fields in a row line up properly.** A row of fields was aligned along its bottom edge, which only looks
  right while every field is the same height — so any field with a hint under it floated a line above its
  neighbours. It was visible on the add-student row, the invoice row and the past-due settings. Rows are
  aligned along the top now, so labels and boxes agree, and a button in the row sits level with the boxes it
  acts on. Also: the fee-plan dropdown says **Choose a plan…** rather than repeating its own label.

- **Adding a student mid-year.** The add-student form has a **Bill them from** dropdown, on the Students tab
  and on a household's record. Leave it on **Not yet** — the default, and what adding a student has always
  done — and no invoices are created; they're billed from the next time you generate. Pick a month and they
  get **one invoice per month from then until now**, so a child who has really been attending since October
  is caught up in one go.
  - **Your go-live month is always offered, even before it arrives.** If you ran the mid-year setup and said
    you bill from September, then in August there is no month that is both before today and on or after
    September — so the dropdown had nothing in it and hid itself. September is now offered: picking it bills
    nothing yet, says so, and that child is billed with everybody else when you generate September.
  - The hint under the box now says which of the two things picking a month will do — catch up the months
    since then, or nothing yet because that month hasn't started.
  - Every catch-up month is **due today**, not in its own month. You're telling the family about all of it
    now, so they shouldn't be five months overdue the moment their child is added — and the past-due
    reminder shouldn't chase them for a bill they've only just been given. The amount owed is the same.
  - Only months your school year actually teaches, and never earlier than the month you started billing
    from — those arrears are already in the balance carried forward. It tells you what it billed, and if
    it billed nothing, why.

- **Starting a new school year is a proper handover now.** **Structure → Start a new year** walks through
  the four things a rollover actually is, and saves nothing until the last step:
  - **Where each class goes** — stays as it is, moves its children up into another class, or **graduated**.
    It guesses from the order you put your classes in (Hifz 1 → Hifz 2, the top one graduates) so an
    ordinary year is a matter of reading. Expand any class to send **one child** somewhere different, which
    is what a student repeating the year needs.
  - **Who is leaving** — the children whose class graduated are listed to tick. Ticking marks them
    withdrawn, which stops future billing and keeps their record. Nobody is withdrawn who wasn't ticked.
  - **Fees** — every plan with its current amount and a box for the new one. **Individual amounts you've
    agreed with a family — a sibling rate, a hardship — are kept exactly as they are.**
  - **What's still owed** — who owes what, before you move on. It changes nothing; those are real unpaid
    bills and they carry over as they are.
  - Your terms are copied into the new year with their dates a year on, and the whole thing is applied in
    one go — so it either all happens or none of it does. Before this, "Activate" flipped which year the
    app was looking at and nothing else: same classes, same prices, no explanation.

- **First time setup.** With nobody on the roster yet, the dashboard now offers a **First time setup**
  button instead of an empty page, covering everything the app needs before it can bill anybody: your
  madrasah's name and currency, your logo and colour, **your school year** (and terms, if you charge per
  term), **your courses and classes**, **what tuition costs**, the Stripe account tuition is paid into, a
  **test email** to prove invites and receipts will arrive, **an account for anyone else in the office**,
  importing your students (with the template to download), and then a plain list of what each tab is for.

  The staff step generates the temporary password rather than asking you to invent one, shows it once to
  hand over, and says plainly that a finance manager can work from home while an admin can only sign in on
  the masjid network — which is the thing to know before choosing between them.

  The order matters: if your spreadsheet has a Class or Fee plan column, the importer matches those names
  against what exists and refuses a file naming a class you haven't made — so the year, the classes and the
  fees come first. Every step is skippable, each one lists what you've already got rather than inviting a
  second copy, and every step writes exactly what its own tab writes, so nothing is locked in and there's
  nothing to undo. It disappears once you have a student.

- **Rules between the columns on the year view**, and the ticks now sit properly under the month name —
  the heading and the cells were centred on slightly different boxes, which got worse the further along
  the row you read. Both show up on the printout, and hovering **Print** now says legal paper is
  recommended.

- **The year view uses the whole window.** It's a table a full year wide, and with the optional columns on
  it was scrolling sideways while a few hundred pixels of screen sat empty either side. It now stretches to
  fit the window, and only scrolls when it genuinely runs out of room. Every other screen keeps its normal
  reading width.

- **"Not paid" is a bold ● instead of a faint dot** on the year view — the one state you're scanning for
  was the hardest to see.

- **A printable Student ID sheet.** Students → Print IDs gives every active child's ID, grouped by class,
  two to a row, on your letterhead. It replaces a button that printed whatever was on the screen — the
  window frame, the dock and all. Admin and finance only.

- **The family sheet says what you want it to say.** Every sentence on it is yours to write, under
  Settings → Wording on the family sheet. Put `*stars*` around words for **bold**, and use `[names]`,
  `[child]`, `[school]`, `[website]` or `[date]` to have it fill them in per family. Clear a box to put
  our wording back. The figures and balances are still worked out for you, and re-wording a payment route
  can't switch one on.

- **New default wording.** The cash/check/Zelle/ACH line no longer says to "ask for confirmation" — it
  says you'll get a receipt by email, and only when receipts are actually switched on. "Masjid's website"
  now reads "madrasah's website", on the sheet and the statement.

- **Your donations page, in brackets.** Add the page tuition is paid on (Settings → Page where tuition is
  paid — `/donate`, or a whole address if it's elsewhere) and the family sheet and statement print it
  beside "on the madrasah's website".

- **Past-due reminders, to you and to parents.** Settings → Email alerts shows who is behind, and lets
  you set how long to wait after the due date and how often to follow up. Your summary lists each
  household and what they owe; there's a Run now button. **Emails to parents start switched off** — it's
  a message the app has never sent before — and when on, it's one reminder per family per cadence, not a
  daily email. Only bills that are actually overdue count, so next month's invoice never makes a family
  look behind.

- **A list of the families you can't email**, under Settings → Email alerts: every student whose
  household has nobody with an email address, with a name and phone number to ring. Receipts, invites,
  resets and reminders all need an address.

- **The app has its own icon** — the crescent, dome and ledger mark — in the browser tab, at the top left
  of the dashboard, and as the icon the App Store shows. In the tab and the topbar the lettering and the
  badge are cut out of the mark rather than filled in, so it reads on a light or a dark background and
  takes on the theme's own colour. (The App Store icon appears once this version is released; the catalog
  pins it to a released commit.)

- **The account menu in the parent portal is opaque.** The tabs behind it were reading through it.

### From a security & correctness review of the whole app

- **A refund never tells you to hand cash back for a card payment.** If the connection to your payments
  account dropped for a moment, every card payment in the refund list was relabelled as one you had to
  repay by hand — and an office that did what it said would have paid the family twice, because the card
  gets refunded as soon as the connection returns. A row now says how the money actually arrived, which
  never changes, and card refunds are simply switched off with a line explaining why until the connection
  is back.

- **Recording a payment with an empty date box said "NOT NULL constraint failed".** A database error, in
  front of whoever was taking cash at the desk. The date is now required like the amount and the child, and
  a date that isn't a real one is refused with a sentence instead. The same check now covers a bill's due
  date, where a bad value was worse for being silent: the bill would have sat there for good — never chased,
  never collected by autopay — because nothing could compare the date to today.

- **Repeated failed sign-ins on one account are stopped, and you're told.** Attempts were only counted per
  device, so somebody trying one of your logins from a hundred different places was never slowed down at
  all. Now the account itself is capped — 25 tries in a quarter of an hour — and Settings → Email alerts
  gains **Sign-in blocked**, which emails you the first time it happens so you can change that password.
  It's generous enough that forgetting your own password a few times won't lock you out, and a parent can
  always reset by email.

- **Two staff accounts can no longer differ only by capital letters.** "Office" and "office" were accepted
  as two accounts, and only the first could ever be signed into — so an admin account created that way
  silently didn't work, with no error to say so. Signing in has always ignored capitals; creating an
  account now does too, and an install that already has such a pair keeps working.

## [0.47.0]

- **More than one school, in one masjid.** If your madrasah runs programmes on different calendars —
  a weekend maktab alongside a full-time hifz programme, say — you can now set them up as separate
  **schools** under **Structure → Schools**. Each school gets **its own school year** and **its own
  courses and classes**, so one can run September to June while the other runs all year, and "Level 1"
  can mean a different room in each. A switcher appears across the top of **Students**, **Year** and
  **Structure** to move between them, and the dashboard gains a tile per school with its headcount.
  - **Families are deliberately not split up.** A parent with one child in the maktab and another in
    hifz is still **one family**: one balance, one portal login, one payment, one printed sheet. Fee
    plans, staff accounts, payment settings and the whole ledger stay shared across schools — the only
    things a school owns are its calendar and its class list. Linking two children as siblings works
    across schools exactly as it does within one.
  - **Staff see every school by default.** An admin can limit an account to particular schools under
    **Staff** if that is useful, but nothing changes for anyone until they do — adding a second school
    never quietly locks a colleague out of the first. Limiting someone narrows what they are looking
    at; it never changes what their role is allowed to do.
  - **Year and Structure always show exactly one school** — there is no "all schools" option on either,
    because there could not honestly be one. The year grid is a single school year laid out as months,
    and two schools have different years; Structure configures one school's calendar and classes.
  - **If you only have one school, nothing about this appears.** No switcher, no tabs, no extra column
    — your existing students, courses and school years are simply filed under your madrasah's name.

- **A printable invoice.** Open a family's billing and every bill now has an **Invoice** button beside
  it. It gives you that one child's bill for that one period on your letterhead: what it is made up of
  line by line, what is still owed on each line, the total, what has been paid and what is outstanding,
  the payments that landed on it, and where the child stands overall — because a settled September bill
  should not read as "you are square" when October is open. It is what to hand a parent who asks for
  "the bill for Yusuf for September", which the household statement — everything, across every child —
  was never the right shape for.
  - The per-line figures say what each item **costs** and what is **still owed on it**, and nothing
    else. A discount on the same bill reduces a line just as a payment does, so a per-line "paid"
    column would have told a family they handed over more than they did. Money received is stated
    once, for the bill, where it is unambiguous.

- **Your address and phone number now appear where parents actually need them.** Set them once under
  **Settings → How you appear to parents** and they go on the **family information sheet**, the
  **invoice**, the **statement**, and the foot of **every email** a parent gets — in one place on each,
  at the bottom, on their own line. Every one of those documents ends by asking the family to "tell the
  office" if something is wrong, and until now not one of them said how. The phone number is written
  the same way guardian numbers are, `(555) 123-4567`, as you type it.

- **Dates are written the way your madrasah writes them.** Choose the format in the same settings
  section — `2026-03-04`, `03/04/2026`, `04/03/2026` or `4 Mar 2026` — and it applies everywhere,
  printed and on screen. **CSV imports read it too**, so a spreadsheet with a `03/04/2015` column no
  longer has to be reformatted by hand before it will import, which is exactly where the wrong day used
  to creep in. Dates are always stored the same way underneath, so changing this is safe at any time
  and never alters a record.

- **Printed sheets can be in your masjid's colour.** Pick one in the same place and the rules,
  headings and boxes on the family sheet and the statement follow it.

- **Fixes to what you print and read.**
  - The **year view print** no longer cuts off the right-hand months. Cells can now wrap, which is what
    lets the grid shrink onto the page, and the margins are tighter so there is more room for it. The
    month headings themselves stay on one line — letting them wrap turned "Jan" into a column of single
    letters.
  - The family information sheet no longer has a **gap under the title** where the family name used to
    sit — the printed date has moved up onto the same line.
  - **Father** and **Mother** are capitalised in the parents and guardians list, including relations
    typed in by hand.
  - The mid-year setup step says **"1 child"** rather than **"1 child(ren)"**.

## [0.46.0]

- **A printable information sheet for each family, on their record.** Open a household and there is a
  **Print family sheet** button. It gives you one page — front and back of a single sheet — to hand or
  post to the family when their children go on the system: **every child together**, each with their
  date of birth, class and **Student ID**; the fees assigned to each of them, at the rate you agreed
  with them rather than the plan's list price, so a bursary or a sibling rate reads correctly; what
  each child owes and what the family owes altogether; any bill still open; the parents, guardians
  and emergency contacts you hold; and a **QR code** to set up the parent portal. Then, in plain words,
  what the portal is for and **every way this masjid can take a payment** — by card in the portal, with
  a Student ID on the masjid website or at the kiosk (including Apple Pay and Google Pay), or by cash,
  check, Zelle or bank transfer through the office, which has to be handed over and recorded by a
  person. It ends by asking the family to check it and tell the office if anything is wrong, which is
  far easier to sort out on the day they join than at the end of the year.
  - **One sheet for the household, not one per child.** The parents, the emergency contacts, the portal
    and the whole list of ways to pay are the same for every child, so a sheet each meant handing a
    family of three three mostly identical pages — and none of them showing what the family actually
    owed. Sized to one double-sided sheet: children and money on the front, everything else on the back.
  - It only ever offers what your install actually has. With card payments not set up, the sheet does
    not mention paying by card; with kiosk and donation-site tuition switched off, it does not send
    anyone to the website or the kiosk; and where parents cannot sign themselves up, the QR stops being
    a signup link and the sheet asks them to request an invite instead — rather than printing a code
    that leads to a page which turns them away.
  - Prints from your browser, so you get a proper preview and can save it as a PDF. Both the office and
    the finance manager can print it; nobody else can open it, because it carries children's dates of
    birth and the household's phone numbers.

- **"What's new" now reads the way it does in OpenMasjid Kiosk.** The release notes used to put every
  version in its own panel with a **Show what changed** lid on it, so catching up after an update meant
  opening each release in turn and the window greeted you with a stack of closed boxes rather than the
  news. It is now one list you simply scroll: a line at the top saying which version you are running,
  then each release under its number, with a green **You're on this** tag against the one you have.
  Nothing was removed from the notes themselves — the same text, minus a click per release.

## [0.45.2]

- **Nothing about the app changes in this release, and nothing you have set up needs redoing.** It
  exists so that new versions can be tried out before they reach everyone: there is now a second,
  optional **development channel** you can switch an install onto in OpenMasjidOS, which follows the
  newest build as it is made. Everyone stays on the normal channel unless they deliberately choose
  otherwise, and the normal channel keeps installing exact, pinned versions the way it always has —
  so for almost every masjid this release changes nothing at all, which is the point. The benefit is
  that the next release will have been run somewhere real before it is offered to you.
- Also in this release: the project's own README was rewritten, because it still described the app as
  billing each household one combined bill. Bills have been **per child since 0.39.0**, and that is
  the single most important thing to understand about how the money is recorded, so it should not have
  been wrong in the first place. No screens, wording or figures in the app are affected.

## [0.45.1]

- **Fixed: parts of these release notes were never shown to you.** What's new only displayed text
  written as a bullet point, so any plain paragraph in the notes was quietly dropped on its way to the
  screen. Four things had gone missing that way: the summary at the top of the 0.45.0 entry, the note
  explaining that 0.36.0's features arrived without any screens to reach them by, the whole of the
  0.1.0 entry — and a **correction published against the 0.36.0 notes**, which existed precisely to
  say what that release had really delivered and was the one thing there that most needed reading. All
  of it is readable now, and the 0.45.0 notes below have been rewritten to read the way the rest of
  the OpenMasjid apps do. Nothing about the app itself changes in this release; it exists so the notes
  reach you.

## [0.45.0]

- **Security: changing your password now signs you out on your other devices.** Resetting a
  *forgotten* password always did that; changing a password you still knew did not — and that is the
  version of it people actually reach for, as well as the only one available from inside the app. So a
  parent who signed in on a borrowed phone, forgot to sign out, and later changed their password from
  home precisely because they were worried left that phone signed in for up to another twelve hours.
  **The device you change it on stays signed in; every other one is signed out.** Nothing else about
  signing in changes.
- **Fixed: accepting a parent-portal invite left the family on a blank page.** A parent who opened
  their invite link and set a password was signed in correctly — and then sent somewhere else
  entirely, because the app forgot it was being served under a sub-address when reached over the
  internet. Their account existed and worked, but the first thing they saw said otherwise, so the
  reasonable conclusion was that signing up had failed. This was the first step for every family who
  joins by invite.
- **Fixed: generating a month's invoices got slower every year.** Matching payments to bills was
  re-reading the whole school's payment history once for every child, so the nightly run and the
  Generate button got heavier as the years added up — most noticeably on a Raspberry Pi and at the
  largest madāris. Balances, the ticks on the year grid and the order money lands in are all exactly as
  before.
- **Security: the app no longer ships a mail library it never used.** Sending email moved to
  OpenMasjidOS a while ago, but the old mail component was still being installed into every copy of the
  app, and eight security problems had since been found in it. It was never switched on and could never
  have sent anything, so nobody was at risk — but it had no business being there. A leftover PDF
  component from the old report cards went with it, which makes the download smaller too.
- **Printed family statements are served locked down.** A statement carries every child's Student ID
  and the household's payment history, so the page can no longer load anything from another website or
  send anything to one, and it cannot be embedded in one.
- The release process is harder to tamper with: every build step is now pinned to an exact verified
  version, so the app you install is the app we built. Five shared components were updated to close
  published vulnerabilities, one of them in the part that answers every web request. Nothing about how
  the app looks or behaves changes.
- Housekeeping: all 527 automatic checks — the money and allocation rules, the access walls, the
  version numbers, the alert list — now run before any release can ship, where before they only ever
  ran on a developer's machine.

## [0.44.0]

### Added

- **Autopay is its own tab in the parent portal, with an offer on the front page.** Saving a card and
  switching autopay on used to be the very last thing on a long page — below the balance, the children,
  every open bill and the whole payment history — so on a phone the feature that saves a family from
  thinking about tuition at all was several screens of scrolling, and most parents never found it. There
  is now a card directly under the balance offering to set it up, and a tab for cards and autopay of its
  own. Once it is on, that same card says which card will be charged.
- **Email alerts, in Settings.** Two separate questions that had no answer before:
  - **What parents are emailed.** A receipt every time they pay, and a notice when their card is
    declined — both switchable. A receipt now goes out however the money arrived, including **cash, a
    check or Zelle recorded by the office**, and payments made at the kiosk or on the donation site.
    Until now only portal and autopay payments told the family anything, which meant most families got
    nothing. (Invites and password resets are not switchable and always send — they are the only way a
    parent can reach their account.)
  - **Who to tell at the masjid.** Add any address — the treasurer, the imām, a trustee — and tick which
    alerts it receives: autopay switching itself off, a Student ID being locked after repeated failed
    lookups, a payment recovered by the daily Stripe check, a payment only partly recorded, the nightly
    invoice run, or every single payment. An address grants no access to the app; it only receives what
    you ticked. New addresses start on the alerts that cost money or hide a problem, because one email
    per payment is how somebody ends up muting the lot.
- **Payments say who recorded them.** Cash is the one payment nobody else can verify — no card, no
  receipt from Stripe, nothing to reconcile against — so the office's payment list now has a **Recorded
  by** column naming the person, using the name their staff account was created with. Card payments say
  "Automatic". It shows on reversals too, and in the payments CSV.

### Fixed

- **Alerts now reach a person, and say who they are about.** They went to two channels that could both
  be silently dead: a webhook most masajid never set up, and the OpenMasjidOS alert list, which needs
  each alert declared in the app's catalog entry. `payment-short` — raised when a card payment covering
  several children is only partly recorded — was added to the code in 0.43.0 but not to that list, so
  every one of those alerts was rejected and dropped without a trace. It is declared now, a test fails
  the build if another one goes missing, and alerts additionally go out by email from the app itself, so
  they no longer depend on that plumbing at all. Alert wording now **names the household and the
  amount** ("the Ismail family had three failed card charges") instead of "a family", which was true but
  useless to act on.

## [0.43.1]

### Fixed

- **The student search list on the Billing tab was unreadable.** Opening it showed the page behind it
  straight through the names, and the bottom of the list disappeared underneath the next section — so
  choosing a child, the first thing you do when recording a payment, meant guessing. The list is now a
  solid panel that sits above everything on the page.

## [0.43.0]

### Added

- **Recording a payment is now the first thing on the Billing tab.** It used to be two clicks down —
  find the household in a grid of cards, open its window, then pick the child — which is a strange
  place to bury the thing an office does twenty times a morning. There is now a search box at the top:
  type a few letters of a name or paste a Student ID, and the amount, method and date are right there.
  The same control is also a dropdown, so you can browse the roster when you don't know how a name is
  spelled.
- **Bills are itemised, and a single line can be paid.** A February bill that is $200 of tuition plus a
  $50 book fee showed up everywhere as one $250 lump, so a parent who came in to pay for the trip could
  not, and the office had to explain why. Tuition and one-off charges are now listed separately — on the
  parent portal, at the kiosk, on the donation site and on the office's own screens — and ticking a line
  records the money **against that line**. It stays that way: the choice is kept with the payment and
  re-applied whenever bills change, so the book fee somebody settled last month does not quietly reappear
  as unpaid when the next month is generated.
- **Starting mid-year.** A madrasa that adopts this in February of a September–June year had no honest
  way in: bill the autumn and you charge families who already paid in cash, skip it and you forgive money
  that is owed. There is now a one-time **Starting mid-year** step. Pick the month you start billing, then
  for each child pick the last month they are square for — one dropdown, settable for the whole roster at
  once — and the app works out what each one carries in from their own rate, editable where the office
  book disagrees. **You see every parent's resulting balance before anything is written.** Committing
  records one dated line per child ("Balance carried forward", or a dated payment for a family already
  paid ahead) and never invents the months themselves.
- **Parents are told plainly that their username is their email address.** There is no separate username
  for a parent — the account is created with both set to the same address — but the sign-in form asks for
  a "username", which is exactly where that catches people out. The login page now says so, the invite
  email names the address, and the page where a parent sets their password repeats it.

### Changed

- **Pressing a child's name in the Year view opens their billing** — balance, bills line by line, and the
  box to record a payment, with that child already selected. The grid of household cards at the bottom of
  the Billing tab is gone: it was a wall of names with one number each, while the year view shows the same
  name alongside their course, class and which months they have paid.
- **A monthly bill always carries a due date now** — the day you configured, or the 1st of that month.
  A bill with no date was not "no opinion": autopay only ever looks for bills that are due, so an undated
  one was never charged, and money skipped past it to newer months. A February bill nobody had dated was
  therefore never chased and never ticked off in the year grid.

### Fixed

- **A month typed without its leading zero would bill that month twice.** `2027-2` is a different period
  from `2027-02` as far as the "don't bill a month twice" check is concerned, so it quietly raised a second
  February invoice for every child, and nothing on screen suggested anything was wrong — the year's total
  just grew. The Generate box now refuses it and says how to write it.
- **A kiosk or donation-site payment aimed at a specific bill was silently ignored.** The Fabric contract
  has accepted an invoice-level instruction since v1; this app parsed it and then allocated
  oldest-due-first anyway, with nothing to say so. It is now honoured — and, like the new per-line
  instruction, it survives later recalculations.
- **Autopay could charge a card money the app itself said was not owed.** It added up the bills that were
  due and counted only the positive ones, so a family holding a credit larger than one month's bill — a
  scholarship, or a correction for a month that was over-billed — could be charged every month while
  their own screen said they owed nothing and were in credit. The charge is now capped at the household's
  actual balance, so a family who owes nothing can never be charged.
- **A bill covered entirely by a scholarship stayed "Open" forever.** With the full amount credited off
  there was nothing left to pay, and no payment can be made against a bill that costs nothing — so it sat
  on the statement and in the year grid indefinitely. It now reads as settled.
- **Part of a payment could be dropped without anything saying so.** When a card payment covering several
  children was described one bill at a time rather than one child at a time, the second amount for the
  same child was mistaken for a repeat of the first and discarded, while the response reported the whole
  amount as recorded. The amounts are now added together. Separately, if a payment ever ends up only
  partly recorded (a container restarting mid-way), the office is now told, instead of it going quiet.
- **Two smaller ones in the new mid-year step:** running it a second time no longer moves the start month
  forward and start refusing months you have already billed, and a child who left part-way through the
  year is now included — they can still owe for the months they attended.

## [0.42.1]

### Fixed

- **The app was reporting the wrong version.** An install updated to 0.42.0 still said 0.40.0 in the
  account menu and at the top of What's new, even with all the newer features plainly working. The
  number was typed into the server by hand and the release checklist never listed that file, so it
  stopped being updated after 0.40.0 — which made the one thing you'd use to confirm an update had
  landed the one thing that couldn't be trusted. The server now reads its version from the package it
  was built from, so it cannot drift again, and a test checks that every place a release states its
  version agrees — including the changelog entry, since What's new is built from it.

## [0.42.0]

### Added

- **After a CSV import, the app now offers you the siblings to link.** An import deliberately gives
  every row its own household — guessing a family from a spreadsheet and getting it wrong would merge
  two families' money — but that left 120 children in 120 households and a parent with four separate
  balances. The step after importing now shows the likely families and links each one on a click, and
  it distinguishes the two kinds of guess honestly: children whose guardians **share a phone number or
  email** are almost certainly siblings and come pre-ticked, while children who only **share a surname**
  start unticked, because three unrelated Ismail families in one roster is completely normal. It is also
  reachable any time from the Students tab, so a roster imported months ago can be tidied up now.
- **Linking siblings folds duplicate guardian records into one.** A father with three children arrived
  from a CSV as three separate people; linking the children stacked all three copies on the record.
  They now merge into a single guardian, and blanks are filled rather than overwritten — if one copy had
  the phone and another the email, the survivor keeps both. A guardian who has a parent portal login is
  never removed silently.
- **Mass enrolment.** Pick a class under Courses & classes and tick everyone who belongs in it, instead
  of setting the class one student at a time from the roster. The per-student way still works.
- **Guardians and emergency contacts can be deleted**, not only edited. Deleting tells you what will
  actually happen first: a guardian on two households is only removed from this one, and one with a
  parent portal account loses that login — which is worth a sentence, not a surprise.
- **What's new** — this changelog, in the app, under the account menu.
- **The year view has a labelled, tappable column per number**: Father's, Mother's, Other and
  Emergency, plus father's and mother's email. Tap a number to call it or an address to email it, which
  turns the page into the office's call list on a phone. "Other" covers guardians with no relation
  recorded, including everyone a CSV import created, so no number disappears. Installs that had the old
  combined "Phone" column keep the same numbers, in the new columns, with nothing to reconfigure.

### Changed

- **Fee plans are admin-only now.** Finance still reads them — no invoice screen means anything without
  the plan names — but creating, archiving and deleting them is the office's decision. Archiving a plan
  silently unassigns every student on it, and deleting is permanent.
- **Getting rid of a fee plan says which is possible.** The × used to archive silently; it now deletes a
  plan that has never been billed and archives one that has, explaining why and how many students stop
  being billed for it either way.
- **The sibling picker lets you type.** Both the "add a sibling" control and the one in the add-student
  form are now search boxes that are still dropdowns: click for the whole list, type to narrow it. Rows
  show the Student ID and household, because a madrasa really does enrol two children with the same name.
- **The "emergency contact" tick is gone from the add-guardian form** — there is a whole Emergency
  contacts section right below it, and two ways to say the same thing meant ticking the box and then
  wondering why nobody appeared in that list. Guardians flagged before this release keep their badge.
- **Phones are tappable on a household record too**, and formatted consistently everywhere.
- **The mobile view drops what a phone cannot do and fixes what it can.** CSV export and CSV import are
  hidden on a phone — a downloaded spreadsheet has nothing to open it, and there is no file to pick.
  Records open as full-screen sheets rather than as a small draggable box with the desktop showing
  around it, and the sheet clears the browser's own toolbar so the last row of a list is reachable.

### Fixed

- **Deleting a student who had paid in advance failed with a database error.** The check that decides
  whether a student can be deleted counted invoices but not payments, so a child with an advance payment
  and nothing billed looked deletable and then wasn't. Money that has arrived is part of your records:
  those students are withdrawn instead — which stops all future billing — and the refusal now says so,
  including what to do if the payment really belonged to another child.

## [0.41.0]

### Added

- **The kiosk and the donation site can now take a payment when nothing is due, and can show a
  credit.** Paying a term up front, or handing over a lump sum at the start of Ramadan, has always
  been recorded correctly here — the money sits as that child's credit and their next invoice absorbs
  it. What was missing was any way for the other two apps to *know* that: a balance is worked out as
  billed-minus-paid, so a family who has paid the year ahead and a family who is exactly square both
  looked like "nothing to pay". Tuition lookups now report a **credit** alongside the balance (for the
  household, the child whose ID was typed, and each sibling), and the campaign info says outright that
  paying ahead is allowed, with the minimum amount to accept. Donations and Kiosk pick these up on
  their side; nothing about the money path changed, so an un-updated build keeps working.
- **Age on the student list.** Birthdays were being collected and never shown anywhere. Worked out in
  the browser from today's date, so it is never a day out.

### Changed

- **Adding a sibling is one choice now.** It used to ask which child on the record the new one was a
  sibling *of* — a question with no useful answer, since everyone on a record already shares one
  household. Open a student, pick the child to bring in, done: they inherit the guardians and emergency
  contacts on that record. It also fixes a real fault in the old flow, which merged the *other* way and
  left the window you were looking at pointing at a household it had just deleted.
- **"Relation" for a guardian is a dropdown** — Father, Mother, Relative, Other — instead of an open
  box that collected "Dad", "father" and "Father" as three different answers. Anything typed before is
  kept and still shown as it was written. Emergency contacts keep the open box on purpose: "neighbour,
  two doors down" is the useful answer there.
- **Phone numbers format themselves** as `(555) 123-4567`, as you type and everywhere they are shown —
  including numbers entered years ago, with no data migration. A number that isn't a ten-digit US one
  (an overseas grandparent, an extension) is left exactly as it was entered rather than mangled.
- **The Family column is gone from the student list**, replaced by Age. The household is still what
  opens when you click a student, and searching a surname still finds every sibling.

### Fixed

- **The school logo no longer appears squashed** in Settings after uploading it. The preview was being
  stretched to the width of its column while its height was held down.
- **The test email carries the logo**, like every real email the app sends. It was the one message built
  outside the shared email path, so it skipped the letterhead — which looked like a broken upload.
  Settings now also explains the one case where a logo genuinely cannot appear in email: it has to load
  from a web address, so Remote access must be on. Statements always show it.

## [0.40.0]

### Fixed

- **A lump sum now marks every month it pays for.** Paying $1,400 against a $350/month fee settles
  four months, not some of them. The balance was always right; the *months* were not, and the year
  view reads the months — so an office could see "nothing owed" on the account and unpaid squares in
  the grid at the same time.
  - The cause: a bill's paid/unpaid state comes from which payments are attached to it, and money
    handed over **before** a bill existed was never attached to it afterwards. So the month that was
    already invoiced got ticked and everything paid for in advance did not.
  - Attaching is now re-derived, oldest bill first, whenever an invoice or a charge changes. Money
    paid ahead lands on each month as it is generated, with no second entry from the office.
- **Light mode was unreadable, and now isn't.** Every wallpaper was a dark one, including in light
  mode, so light mode painted its pale panels over a near-black background and wrote dark text on the
  muddy grey that produced — on every tab at once. Each wallpaper now has a light counterpart that
  keeps its colour (ocean is still blue, forest still green), and the text on the desktop follows the
  theme. The parent portal had a related bug of its own: thirteen places asked for a colour that was
  never defined and silently fell back to near-white, which was invisible on a light background.
- **"School Years", "Courses" and "Classes" no longer wrap their icon onto its own line.** The
  underlying cause was a global rule making every icon a block; the headings now lay their icon and
  text out as one row, so it cannot come back.
- **A migration that would have failed on a real install.** Rebuilding a table means dropping it, and
  the safety switch the generated migration relies on does nothing where it sits — so this upgrade
  worked on an empty database and would have refused to start on any install with a single student
  on file. The switch is now thrown where it actually applies, with a check afterwards that reports
  anything a migration orphaned. Verified against a populated database, not just a fresh one.

### Added

- **Pay ahead.** Parents can now add money to their account when nothing is due — the portal offers
  it rather than hiding the button until a bill exists, and the kiosk and donation site could always
  take it. It is held as credit and comes off the next invoices automatically.
- **A one-off charge comes out of an advance balance first.** Add a book fee to a family who has paid
  the term up front and it is taken from what they have already paid, oldest bill first. If that
  leaves a month short, the month goes back to unpaid so it is chased normally, and the family is
  billed for the difference — nothing is quietly written off or double-charged.
- **Permanent delete, alongside archive** — for the mistakes an office actually makes: a course
  added twice, a fee plan with a typo, a school year entered wrong. The line is the same one the app
  draws everywhere: configuration can be deleted, money history cannot. A fee plan that has appeared
  on an invoice archives instead, and says why. Deleting a course or class unplaces its students
  rather than deleting them, and tells you how many before you click.
- **Link siblings**, on the student's own record — replacing "move to family". You pick the other
  *student*, which is how an office thinks about it, and the two households merge, so the guardians
  and emergency contacts on either side apply to both. **Move out** undoes it. Nobody names a family
  at any point.
- **Finance can open the Students tab, read-only** — profiles, contact details, Student IDs and
  balances, with no way to add a student, place them in a class, link siblings or edit a record.
- **A school logo**, uploaded in Settings and used on printed statements and every email the app
  sends. PNG/JPEG/WebP up to 512 KB, checked by content rather than by what the file claims to be.

### Changed

- **Students have ONE name field.** "First name" and "Last name" are gone, replaced by **Full name**.
  Plenty of the names a madrasa enrols do not split into two western halves — a compound given name,
  a nasab, a mononym — and the form was quietly mangling them. Existing names are joined together on
  upgrade, so nothing is lost and nothing needs re-typing.
  - The Student ID still reads the way it always did (`YUS1234`), and now handles a compound name
    better: "Al Amin" gives `ALA` rather than a padded `ALX`.
  - The kiosk and donation site are **unaffected** — the tuition contract still sends a given name
    and a last initial, still never a full surname, both now derived from the one field.
  - CSV import takes a single **Name** column.
- **CSV import no longer tries to work out siblings**, and says so before and after you commit. Every
  row becomes one student in a household of their own; you link brothers and sisters afterwards on
  either child's record. Guessing from the file was the wrong trade in both directions — matching on
  a surname marries unrelated children who happen to share one, and a typed "family" column means
  the office maintains a name for something it never names anywhere else. Either way the mistake
  ends up buried in a 200-row spreadsheet instead of visible on a record, and linking two children
  is one click.
- **The student directory and the year view are organised Course → Class → Student**, with course
  buttons across the top and **All** selected by default.
- **Staff accounts no longer have a phone number.** The app never rings staff, so holding one was
  personal data collected for no reason. Guardian and emergency-contact numbers are untouched.
- **A new school year no longer assumes April–March.** Both months start unset and must be chosen —
  the old default silently decided the billing calendar for anyone who did not notice the dropdowns,
  and a wrong start month generates a whole year of wrong invoice periods.

## [0.39.0]

### Removed

- **Student PINs are gone.** Paying tuition on the donation site or at the kiosk now takes only the
  child's **Student ID** — type it, check the name the screen shows back, then pay for any of your
  children from there. No keypad, no second number to remember, nothing to reissue when a parent
  forgets it.
  - Why it's safe: the only thing anyone can do with someone else's Student ID is *pay their tuition*.
    There is no route from an ID to changing a record, reading a phone number, or taking money out. A
    secret that buys nothing and costs every parent friction at a kiosk was the wrong trade.
  - What protects it instead: the **name-confirmation step** (which catches the realistic mistake — a
    mistyped ID — in a way a PIN never did), and a **hard per-ID lockout**: 6 failed attempts on one ID
    per hour locks it for an hour and raises an admin alert. The kiosk name check, the balance lookup
    and parent sign-up all share one lockout, so failures can't be laundered by switching screens.
  - Parent self-sign-up now asks for the **Student ID plus an email the office already has on file**.
    The email half is deliberate: an ID alone may pay, but creating an *account* needs an address the
    school chose, so an invite can only ever land in an inbox already on the record.
  - Gone with it: the PIN column on the student record and the statement, the "New PIN" button, the
    year-view PIN column, and the `students.pin` / `pin_updated_at` columns (migration `0025`).

### Changed

- **Adding people starts with the student.** The Students tab's button is now **Add student**, not "Add
  family" — you fill in the child, pick their fee plan and class, and if they have a **brother or sister
  already enrolled you pick them from a list**. That link is what puts them in one household, so the
  guardian and emergency-contact details already on file apply to the new child with nothing to re-type.
- **Nobody names a family any more.** The household label is worked out from the children in it —
  "Ismail family", or "Farooqi / Ismail" for step-siblings, because picking one child's surname to stand
  for the household would be wrong in exactly the case where it matters. It updates itself when children
  are added, so it is one less field to keep current. Two unrelated children who happen to share a
  surname stay separate households, as they should.
- **One bill per child.** Invoices and payments used to belong to a household; now they belong to a
  student. What this fixes, in the office's words: *"Yusuf paid April, Sara hasn't"* is finally
  something the app can say. The year view shows each child's own months, the balance column is that
  child's, and a statement lists what each child owes.
  - **Recording an in-person payment now asks which child** — "Yusuf brought cash for April". It lands
    in his balance, pays down his oldest unpaid bill first, and anything left over stays as **his**
    credit that his next invoice absorbs automatically. Nothing is stored, so it cannot go stale.
  - Parents still see **one combined balance and pay once.** A single card charge covering three
    children is recorded as three ledger rows, one per child, so each child's balance moves by their
    own share — and the payment history says which child each row was for.
  - Moving a child between households now takes their billing with them. An unpaid bill stranded on a
    household the child has left is a debt nobody is looking at.
- **Family discounts are gone.** A household-level discount had nowhere honest to sit once each child
  gets their own bill. A reduced rate is the **per-student amount** on their fee assignment, which is
  where a parent sees it on the invoice anyway. Any family currently on a discount needs that amount
  entered per child.
- **Fabric contract `students/billing` → `v: 2`** (breaking, `lookup` only). `lookup` takes
  `studentCode` and nothing else; `name` and `pin` are gone, and a v1-shaped body now gets a `400`
  rather than half-working. It also returns **each child's own balance** alongside the household total,
  and `record-payment` accepts an optional per-child `students[]` breakdown (omit it and this app
  derives the split). `info`, `record-payment` and `check` still accept `"v": 1`, so a Donations or
  Kiosk build that hasn't shipped its update keeps its **money path** working — only its lookup screen
  needs the change. See [`docs/FABRIC_BILLING_CONTRACT.md`](docs/FABRIC_BILLING_CONTRACT.md) §11.0.
  - **Action required in the consumer apps.** At this release both **OpenMasjid Donations** and
    **OpenMasjid Kiosk** still ask for a student name and PIN, so **their tuition lookup screens stop
    working on this version** until each ships its v2 update (the campaign tile and every other campaign
    type are unaffected, as is any tuition payment already in flight). This deliberately isn't papered
    over: PINs no longer exist anywhere in this app, so a compatibility shim would leave those screens
    asking parents for a number that was never issued and accepting anything typed into it. A loud `400`
    while the consumers are updated is the honest failure. Masajid using tuition at the kiosk or the
    donation site should update all three apps together.

### Fixed

- **`check` would have missed every multi-child payment.** It matched the idempotency key exactly, but a
  charge covering N children is stored as N rows keyed `<key>:<studentId>` — so a consumer's outbox
  would have retried forever. (The first attempt at the fix used SQL `LIKE`, which was worse: `_` is a
  LIKE wildcard and Stripe ids are full of them.)
- **A replayed `record-payment` could have recorded the money twice.** Deriving a per-child split reads
  the invoices the first attempt already paid down, so re-deriving produced a *different* split under
  fresh keys, which the per-key idempotency check couldn't catch. Every path that derives a split now
  checks whether the charge was already recorded first.
- **Reconciliation could have dropped a payment** for a family whose students hadn't been imported yet.
  It now holds its cursor and retries rather than skipping past real money (§11.4).
- The `pin-lockout` admin alert is now **`lookup-lockout`** ("Tuition Student ID lookup locked"). The
  id changes in the manifest, so the alert starts working again once the catalog entry updates.
- CSV student export and the year view now carry the Student ID where they used to offer a PIN column.

## [0.38.0]

### Added

- **A Student ID for every child** — `YUS1234`: the first three letters of their first name plus four
  digits. At the kiosk a parent types the ID, the screen shows the name back and asks whether it's the
  right child, then they enter the PIN — and can pay for **any of their children from that one
  screen**, without typing a second ID. The ID is printed on the statement, shown on the student
  record, offered as a year-view column, and visible in the parent portal.
  - Generated here, always: never chosen by a caller and never importable from a spreadsheet, since an
    imported ID could collide with a real one or be picked to impersonate another child.
  - Awkward names are handled deliberately: diacritics stripped (*Yūsuf* → `YUS`), a one- or
    two-letter name padded (*Bo* → `BOX`), and a name with no Latin letters falls back to `STU`
    rather than guessing a transliteration. Unique in the database, so a clash is an error, not two
    children sharing a payment code.
  - Existing students get one automatically on the next start-up.
- **Staff roles** — create a user as **admin or finance** (it was hardcoded to finance), see admins in
  the list at all, and **change someone's role**, which takes effect immediately without them signing
  out. Password reset is reachable from the same screen.
- **Delete a student**, not only withdraw them — for a duplicate, a typo, or a child who never
  enrolled. A student who has ever been billed can't be deleted, because they appear on invoices you've
  already raised; the app checks first and says so, pointing at withdrawal instead.
- **Automatic monthly invoices** — switch it on, pick the day, and optionally a due day. It runs
  overnight, bills only months inside your current school year, only once per month, and **catches up
  if the app was switched off on the day** rather than skipping the month. "Run now" uses the identical
  code path, and says plainly why it did nothing when it did nothing. Off by default.
- **CSV export** (admin + finance) — payments, invoices, family balances, and students with their fees
  and guardian contacts. The app had no export at all before this.
- **Bank transfer / ACH** as a way to record an offline payment, alongside cash, check and Zelle.

### Fixed

- **A negative charge couldn't be entered.** The amount field used the owed-amount parser, which
  rejects negatives, so the credit / scholarship / correction path documented in 0.36.0 silently never
  submitted. Charges and charge items now use a signed parser; payments, fee-plan prices, overrides and
  discounts still refuse a minus sign, where it is a typo.

### Security

- The CSV export escapes **spreadsheet formula injection** (§14). Guardian names, family names and
  payment memos are free text a parent can influence, and a cell beginning `=`, `+`, `-`, `@`, tab or
  CR is executed by a spreadsheet — so opening an export could otherwise run whatever was typed. Every
  cell is defused before the structural quoting. Tested with a family literally named `=cmd|/c calc`.
- **A student ID is not a secret, and is not treated as one.** Its letters come from the child's first
  name and it is printed on statements, so it establishes *who* while the PIN still establishes *may
  you*. The new `identify` Fabric method returns a first name and last initial and **nothing else** —
  no balance, no invoices, no sibling list, not even the family id — and a test fails if that ever
  widens. Because a code is much more guessable than a PIN it is locked harder: 6 failed attempts per
  code per hour against the PIN's 10, with an admin alert on lockout.
- The CSV student sheet includes the Student ID but **never PINs**: a spreadsheet of every child's
  payment PIN is a far wider exposure than the per-family statement it belongs on.
- Staff role changes refuse the two lockout paths: removing the **last active admin** (by demotion or
  by disabling — admin is the only role that reaches settings, and admin sign-in is LAN-only, so there
  would be no way back in) and acting on **your own** account. A parent's portal account is out of
  reach from the staff screen entirely, guarded by role *and* by a guardian link.

### Contract

- `students/billing` stays at **`v: 1`** — both additions are additive, so Donations and Kiosk keep
  working untouched. New method **`identify`**; `lookup` now accepts `studentCode` + PIN as well as
  `name` + PIN; and `lookup`'s sibling list gained `studentId` + `studentCode` per child, which is what
  lets a kiosk pay for a sibling without a second ID. Documented in
  `docs/FABRIC_BILLING_CONTRACT.md`, including the not-a-secret rule.

## [0.37.0]

- **The office can now reach everything v0.36.0 built.** That release shipped the school year, terms,
  courses, classes, mass apply, the charge catalogue and per-student fee overrides **on the server
  only** — around 28 procedures with no screen behind them — so on a real install none of it could be
  used, and the v0.36.0 notes below have been corrected to say what actually shipped.

### Added

- **Structure tab** (admin) — the configuration surface those features were missing:
  - **School years**: create one, **edit an existing one** (name, starting calendar year, from/to
    months), make another current, or archive it. Previously a year could only be created, and a
    year saved before `start_year` existed could not be repaired at all.
  - **Terms**: create, edit and delete the terms inside a year — what `per-term` tuition needs.
  - **Courses → classes**: create, rename, reorder and archive both. **This is the one that
    unblocked the rest**: with no class in existence, `courseTree` was empty, so the Students tab's
    class dropdown had no options, every student stayed unplaced, and the course→class grouping in
    both the roster and the year view had nothing to group by. Archiving a class unplaces its
    students first and says how many moved.
- **Mass apply** (admin + finance) — a fee plan or a one-off charge, applied to **explicit
  students, a whole class, or a whole course**, with the resolved head-count shown before you
  commit. Assigning a fee plan is repeat-safe (a student who already has it is skipped); a charge is
  not, so it confirms first and says so.
- **Charge items + charges** in Billing — the catalogue (add, rename, re-price, archive) and the
  charges raised from it, with void for anything not yet invoiced. Re-pricing an item never rewrites
  a charge already applied.
- **Per-student fee override** in a family's billing — charge one student a different amount for the
  same plan, with a note, and clear it back to the plan's price. The overridden amount is shown with
  the plan's price struck through, and it flows into the year view's *Paying* column.
- **Per-student one-off charges** in a family's billing, from the catalogue or free-typed.
- **Edit a guardian** (name, phone, email). Without this there was no way to add an email to a
  guardian, which silently blocked the password-reset feature added below.
- **Bank transfer / ACH** as a way to record an offline payment, alongside cash, check and Zelle.
  Text column, no CHECK constraint, so no migration and existing rows are untouched. This is money
  the masjid received directly — not the Stripe ACH debit that stays out of scope (§4 ❌).
- **Year view** (admin + finance) — every student as a row, every billing month as a column, so a
  year of tuition reads at a glance and prints. A cell is the family's invoice for that month, so
  siblings share it. Admin chooses the extra columns (guardian phone, email, names, DOB, balance,
  PIN); the choice is enforced server-side, so a column that is off is never sent to the browser.
  **PIN is off by default** — a whole-school grid of payment PINs is a far wider exposure than the
  per-family statement it belongs on (§14).
- **Guardian portal accounts are visible to the office** — whether each guardian has signed up and
  whether that account is active — and staff can **send a password reset** to one who has. That
  distinguishes "never accepted the invite" from "signed up and forgot", which decides whether to
  re-invite or reset.
- **Transactional email through OpenMasjidOS** (`email: true` → `POST /api/fabric/email`), so local
  SMTP is genuinely optional: the OS owns the credentials and the From address. Local SMTP is still
  tried first, keeping a standalone install fully working.
- **The app learns its own public URL from the platform** (`domain: true` → `GET /api/fabric/site`,
  refreshed every 15 minutes). `OPENMASJID_PUBLIC_URL` is only a mirror written at install and is
  empty until an admin turns on Remote access — so without this, invite and reset links had no
  absolute base and could not be emailed at all.
- **Admin alerts** (`alerts:` → `POST /api/fabric/alert`) for the three events where a dropped
  notification costs money or hides an attack: autopay switched off after repeated failures, a PIN
  lookup locked, and a payment recovered by reconciliation. Unlike the webhook-only notifications
  these can reach the admin's email, and the admin gets a per-alert on/off in OpenMasjidOS.
- **A "reaching parents" panel** in Settings, shown first: whether there is a public web address, a
  mail transport, and a working self-registration door — because every "the invite never arrived"
  report comes down to one of those three, and all three used to fail silently.
- **A suppressed email now says why** — no public URL yet, or no mail set up — in the UI next to the
  copy/print link, and in the audit log. A reset or invite that could not be sent is no longer
  invisible.
- **Database snapshot for backups** — a `VACUUM INTO` copy on the data volume every 30 minutes,
  verified with `integrity_check` before it is published. The platform tars the volume while the
  container is running, and SQLite in WAL mode has three files at rest, so a naive capture can be
  torn in a way nothing downstream can detect. The archive now always contains one restorable copy.

### Fixed

- **Autopay could stop for a family, silently and permanently.** With no webhook, a run whose
  PaymentIntent ended in a terminal failure was never resolved, stayed `pending` forever, and the
  pending-run guard then blocked that family from ever being charged again. Reconciliation now asks
  Stripe what happened to every stuck run and resolves it. A run whose PaymentIntent never existed
  is closed **without** a retry strike — nothing was presented to the card, so our own network error
  must not count against the family.
- **Every admin alert would have failed.** The platform reads the alert id from `alert`; we sent
  `id`, so all three alerts 400'd — and because they replaced working webhook notifications, this
  would have made those events *less* reachable than v0.36.0. Alerts now also carry a severity
  (a recovered payment is `info`, not a warning).
- **A suppressed platform email was reported as sent.** `POST /api/fabric/email` answers **HTTP 200**
  with `{ sent: false, reason }` when the masjid has no mail provider configured, so trusting the
  status code marked an unsent invite as emailed and audited it as delivered. The response body is
  now the signal, and the reason is logged.
- A disabled *Send password reset* button explained itself only through a `title` tooltip, which
  browsers do not show on disabled controls and which never reaches touch or keyboard users. It is
  real text now, and actionable, since a guardian's email can finally be edited.
- **A negative charge could not be entered.** The amount field used the owed-amount parser, which
  rejects negatives, so the credit / scholarship / correction path documented in 0.36.0 silently
  never submitted. Charges and charge items now use a signed parser; payments, fee-plan prices,
  overrides and discounts still refuse a minus sign, where it is a typo.

### Notes

- `payment_channels` gains `ach`. The column is plain text with no CHECK constraint, so there is no
  migration and existing rows are untouched. This deviates from the list in CLAUDE.md §9 by one
  value, deliberately.
- `packages/server/src/config.ts`'s `version` is bumped with the release. §19 does not list it, but
  it feeds the version shown to every user and the `appVersion` stamped into each DB snapshot
  manifest — worth adding to that runbook.

## [0.36.0]

- **Corrected after release.** The entries below originally described the school year, terms,
  courses, classes, mass apply, the charge catalogue and the fee-override note as delivered
  features. They were built on the server but had **no user interface**, so none of them could be
  reached on a real install. The wording now says what shipped; the screens arrived in 0.37.0.

### Added

- **School year + terms — data model and API only (no UI until 0.37.0).** A year carries the
  from/to months the billing periods derive from; terms exist so `per-term` tuition means something.
- **Courses → classes — data model and API only (no UI until 0.37.0).** An organisational grouping
  (e.g. Hifz → Hifz 1): no teachers, attendance, grades or capacity — that scope stays out (§4 ❌).
  Because nothing could create a course or class, every student remained unplaced in practice.
- **Students tab**, replacing the family-first Directory: every student grouped by course and
  class, search, a withdrawn filter, and inline class placement. (The grouping only became usable in
  0.37.0, once classes could be created; the *No class* bucket is forced last in the roster view.)
- **CSV student import** — pick a file, confirm the auto-matched column mapping, review every
  resolved row and its problems, then commit. The commit is all-or-nothing: a file with any bad
  row imports nothing. A blank template is downloadable. Student IDs and PINs are never imported;
  they are always generated here.
- **One-off charges** (books, uniform, registration, late fees) with a configurable item
  catalogue — **API only (no UI until 0.37.0)**. A charge lands on the period's invoice immediately
  when one is open, otherwise it waits for the next generation. A negative charge is how a credit or
  scholarship is issued.
- **Mass apply** for both fee plans and charges, targeting explicit students, a class, or a whole
  course — **API only (no UI until 0.37.0)**.
- **Per-student fee override + note** — charge one student a different amount without minting a
  parallel plan. **API only (no UI until 0.37.0);** the note renders beside the amount from 0.37.0.
- **Move a student to another family**, which is how siblings are linked. Guardians hang off the
  family, so nothing is copied per student. Invoices already raised stay with the family that was
  billed; only future billing redirects.
- First **frontend test suite** (`packages/web`), covering CSV parsing and column auto-matching.

### Changed

- **Adding a student now requires a fee plan.** A student on no plan is skipped silently by invoice
  generation, which is how a child stops being billed without anyone noticing. Enforced
  server-side, not just in the form.
- **English only.** The Arabic and Urdu locales and the language picker were removed by decision.
  Strings still go through i18next so copy stays in one reviewable file.

### Fixed

- **`fee_plans.cadence` is now honoured.** It was stored and never read, so a **`one_time` plan
  re-billed every single period** — a live over-billing bug. Monthly plans now bill only on month
  periods, per-term plans only on term periods, and a one-time plan exactly once. **Behaviour
  change on existing data:** any one-time plan that has been re-billing will stop.
- The bundled Arabic Naskh face was referenced with a root-absolute URL and so **404'd behind the
  Cloudflare tunnel prefix**; the stylesheet went with the locales.

## [0.35.0]

### Changed — major scope pivot: tuition & fee management only
- **OpenMasjid Students is now a tuition/fee app, not a full SIS.** Everything academic was
  **removed**: classes, weekly timetable/scheduling, attendance, gradebook, grading scales,
  merit points, the comment bank, exams, report cards, transcripts, term finals, the
  admissions pipeline (including the public enquiry form), the Report Creator, custom student
  fields, documents-on-file, and student notes/incidents. The **teacher role** is gone too.
- **What remains** is the whole money side: families & students (name + PIN), **per-student
  fee plans**, family invoices, the derived ledger, manual (cash/Zelle/check) and card
  payments (parent-portal Stripe + autopay + saved cards), printable statements, and the
  `students/billing` Fabric provider that powers tuition on the **OpenMasjid Donations** site
  and **Kiosk**. Three roles: admin (LAN-only), finance, and parent.
- **Fees are now assigned per student** (`student_fees`) instead of per class enrollment. The
  invoice engine, ledger, payments, statements, portal, and the entire Fabric contract are
  unchanged — the money never moved, only where a fee hangs. **Upgrades preserve every existing
  fee assignment**: migration `0020` creates `student_fees` and **backfills it from the old
  per-enrollment assignments** before `0021` tears down the SIS tables.
- **Repo + image renamed** `OpenMasjidStudentManager` → `OpenMasjidStudents`
  (`ghcr.io/openmasjid-solutions/openmasjidstudents`). App id stays `students`.
- Migration `0021` drops all SIS tables (children-before-parents so it's safe on a populated
  DB) and **disables any leftover `teacher` accounts + kills their sessions** (the role was
  removed). **Academic data is dropped** — intended; families, students, invoices, payments and
  fee assignments are preserved.

## [0.34.0]

### Added
- **Turn tuition payments on your donation site & kiosk on or off** — a new switch in
  **Settings → Payments**. When it's on (the default), families can pay their balance with their
  child's name + PIN through the masjid's OpenMasjid **Donations** site and **Kiosk**; turn it off to
  hide tuition there without touching the parent portal. This is the admin control behind the
  `students/billing` Fabric capability's `info.enabled` — the first consumer, **OpenMasjid Donations,
  is now wired up to it** (its `tuition` campaign type looks up the balance and records the payment
  through this app over the OpenMasjidOS Fabric).

## [0.33.0]

### Added
- **Parents can sign themselves up** (§12) — a **"New here? Create your account"** link on sign-in.
  A parent enters their **child's name + PIN + an email the office already has on file** (all must
  match the same family — a PIN alone is never enough), and the app emails that guardian a setup link.
  Admins can turn this off in **Settings** (default on); it needs email set up, and falls back to
  office invites when off. The response is always the same generic "check your inbox", so it never
  reveals whether a child, PIN, or email is on file.

### Security
- The PIN is protected by a **per-PIN lockout** (shared with the donation/kiosk lookup) **and** a
  per-IP throttle, and — hardened in review — the setup email is sent **fire-and-forget** so a correct
  guess can't be told from a wrong one by timing (no PIN-discovery oracle, §14). The setup link only
  ever goes to the on-file email, so only its owner can complete signup. PINs are never logged.

## [0.32.0]

### Changed
- **Payments settings are now a Stripe-account picker, not a webhook form.** The admin chooses which
  of the masjid's **OpenMasjidOS Stripe accounts** tuition is collected into (a dropdown), and that one
  account is used everywhere — parent-portal pay-now, autopay, and the **`tuition` campaign type on the
  donation site and kiosk** (which this app fully drives over the Fabric). Only the account id + label
  ever leave the platform; keys stay in server memory.
- **Removed all Stripe-webhook machinery** (no endpoint, no auto-registration, no signing secret to
  manage). Payments are recorded by: the Fabric record-payment calls (donations/kiosk), the portal's
  **confirm-on-return** (the app retrieves the PaymentIntent after the parent pays and records it), and
  autopay's synchronous confirm — with the **daily reconciliation** as the catch-all. Nothing to
  configure.

### Security / correctness (hardening from the step review)
- A **failed account switch never leaves the old account's keys live** — `loadStripeKeys` clears its
  cached client on any error, so charges can't silently route to the wrong Stripe account.
- **Switching the tuition account resets stale per-family Stripe state** — saved cards + Customers live
  on the old account, so they're cleared and autopay is turned off (parents re-add a card on the new
  account); the ledger and payment history are untouched.
- **Reconciliation holds its cursor below any still-pending PI**, so a payment that settles after a
  later one can never be skipped — important now that reconcile is the sole backstop.

## [0.31.0]

### Fixed
- **Accessibility / RTL polish pass** over the newest screens (email settings, password reset,
  payment sync, saved cards + autopay, payments). The autopay toggle now honors
  `prefers-reduced-motion` (it still switches, just without the sliding animation). The sweep
  confirmed the new UI already uses logical (RTL-safe) layout properties, theme tokens (no hardcoded
  colours), and light/dark throughout.

## [0.30.0]

### Added
- **Stripe webhook auto-setup** (§13.4) — when the masjid is online (has a public URL) and Stripe is
  configured, the app now **registers its own Stripe webhook endpoint on boot** and stores the signing
  secret, so card-payment confirmations arrive instantly with no manual Stripe configuration. It's
  idempotent (an endpoint already at our URL is reclaimed, never duplicated) and best-effort (a failure
  never blocks startup — the daily reconcile still recovers any missed payment).
- **Settings → Payments** — shows whether the webhook is set up (automatically, via OpenMasjidOS, or
  not yet), the webhook URL for manual setup, and a field to **paste a signing secret by hand** as a
  fallback. Inbound webhooks verify against the stored secret first, then the platform's.

### Security
- The webhook signing secret is stored in the app DB (already a secret, §9) and is **never logged or
  returned to the client**; the manual-paste field validates the `whsec_` prefix and is admin-only.

## [0.29.0]

### Added
- **Password reset** (§12) — a **"Forgot password?"** link on the sign-in page. A parent (or staff)
  enters their email and, when email is set up, gets a one-time link (1-hour expiry) to set a new
  password at `/family/reset`; completing it signs them out everywhere and they sign in fresh. The
  request response is always generic — it never reveals whether an email is registered. Without email
  configured, resets go through the office (an admin sets a temporary password), exactly as before.

### Security / correctness
- No account-enumeration oracle: the reset request looks the same whether or not the email exists, and
  no un-deliverable token is minted when email isn't set up.
- The reset target is resolved **deterministically** — the unique username first (case-insensitive,
  matching login), then the email address only when it identifies exactly one active account — so a
  username⇄email collision can never reset the wrong account. Tokens are single-use, hashed at rest,
  short-lived, and rate-limited on both request and confirm.

## [0.28.0]

### Added
- **Email (SMTP)** (§4) — an admin **Settings → Email** page (host/port/from/username/password/TLS +
  a "Send test" button; the password is write-only and never shown again). With email set up, the app
  now sends, automatically and best-effort:
  - **Parent-portal invites** — the invite link is emailed to the guardian; the office still gets the
    copy/print link too (so a failed send never blocks anything). **Admissions one-click enroll now
    auto-invites** the guardian.
  - **Payment receipts** — after a portal or autopay card payment, the family's guardians get a receipt
    (worded "payment", never "donation", §13.2.5). Exactly one receipt per payment.
  - **Autopay-failure notices** — parents are emailed when a charge fails (with a "pay now / update
    card" note) and again if autopay is turned off after the third failure.
- **Graceful degradation** — with no SMTP configured (or no public URL for invite links), everything
  still works: invites fall back to copy/print links and nothing errors. Email is optional.

### Security / correctness
- The SMTP password is stored in the app DB (the DB is already a secret, §9) but is **never logged,
  never returned to the client, and never written to the audit log**; saving other fields without
  re-typing the password keeps the stored one.
- Invites are only emailed when an absolute (tunnel) URL exists, so a parent never receives a dead
  relative link; the office copy/print link (absolute-ized in the browser) is the LAN fallback.

## [0.27.0]

### Added
- **Runs behind the OpenMasjidOS Cloudflare tunnel at `/students`** (§12/§15). Teachers, the finance
  manager, and parents can now sign in and work over the tunnel (admin stays LAN-only via the
  `omos_session` SSO cookie — enforced server-side, unchanged). One build serves at the root on the
  LAN and under the admin-chosen tunnel prefix: the server strips the forwarded prefix before routing
  and injects a `<base href>` + `window.__OMOS_BASE__`; the client (Vite `base: './'` + a small
  `base.ts`) keeps the prefix on tRPC, the public `/apply` form, report/transcript/statement links,
  and the Stripe webhook URL. Mirrors the shipped OpenMasjidDonations pattern.
- **Inherits the OS dashboard's appearance** (§15) — the parent portal and staff surfaces now pick up
  the masjid's **wallpaper** and **light/dark** theme from OpenMasjidOS: a one-shot `#omos=` hand-off
  when opened from the dashboard, plus live sync via a same-origin `/api/public/appearance` relay
  (polled every 45s). Preset wallpapers are local CSS gradients, so they render over the tunnel with
  no OS-hosted assets. A manual theme change in-app stops the app from following the OS.

### Security / correctness (hardening from the step review)
- **The session cookie is scoped to the app's mount path** (e.g. `/students`) instead of `/`, so the
  token is never sent to sibling apps sharing the tunnel domain (defense-in-depth, §14).
- **The appearance relay's 4-second timeout now bounds the whole exchange** (the abort is cleared only
  after the body is read), and a 10s cache keeps many polling tabs from piling up outbound requests.

## [0.26.0]

### Added
- **Stripe reconciliation — the payments safety net** (§11.4). A daily job (07:00) plus an on-demand
  **"Reconcile now"** button on the finance Billing page list every succeeded tuition PaymentIntent
  (`metadata.purpose == "students-billing"`) since a stored cursor and record any the ledger is
  missing — flagged `via: reconciliation`. This recovers **both** a missed Donations/Kiosk broker call
  **and** a missed webhook for our own portal/autopay intents, so **money is never lost, only delayed**.
  Recording goes through the one idempotent ledger path (keyed on the PaymentIntent id), so a
  reconcile that overlaps a late webhook, or a re-run over the same window, is a harmless no-op.
  Recovering an autopay charge also resolves its stuck-`pending` run and resets the retry ladder.

### Security / correctness (hardening from the step-17 adversarial review)
- **The cursor never advances past a PI that failed to record.** A transient write error on one PI
  (e.g. a family row not yet present) now holds the cursor strictly below that PaymentIntent so the
  next run retries it — a payment collected in Stripe can never be silently skipped. Truly
  unattributable PIs (missing family / unknown origin) are logged for manual handling and don't wedge
  the scan.
- **A stuck-`pending` autopay run is healed even when its payment was already recorded** — reconcile
  now mirrors the webhook and resolves the run unconditionally, so a crash between the ledger write
  and the run update can't leave a family's autopay silently blocked forever.

## [0.25.0]

### Added
- **Saved cards + autopay in the parent portal** (§13.3) — a parent can save a card with a Stripe
  **SetupIntent** (off-session capable; card data never touches our server — only brand/last4/expiry
  references are stored, never a PAN) and toggle **autopay** for their family, with clear consent
  copy. A daily in-process scheduler (croner) charges every autopay-on family the sum of its invoices
  **due by today**, off-session, against the default card. `autopay_runs` is UNIQUE per (family, day)
  and the Stripe idempotency key is derived from the run id — one attempt per family per day.
- **Retry ladder** — a failed autopay charge retries on **day +2** then **day +5**; after the **third**
  failure autopay auto-disables and finance is notified. A successful charge — through **any** channel —
  resets the ladder. All autopay changes are audited.

### Security / correctness (hardening from the step-16 adversarial review)
- **No cross-day double-charge on an unrecorded success.** An off-session confirm returns the outcome
  synchronously, so a successful charge is now recorded to the ledger **immediately** (idempotent on the
  PaymentIntent id — the webhook re-delivery is a harmless no-op). The balance clears before the next
  daily tick, so a delayed/lost webhook can no longer leave the family "due" and get charged again. A
  belt-and-suspenders **pending-run guard** additionally blocks a re-charge while a prior charge's
  outcome is still unknown.
- **Indeterminate failures no longer corrupt the ladder.** A definite card decline advances the ladder;
  an ambiguous network/timeout error (where the charge may have gone through) leaves the run pending for
  the webhook/reconciliation and does **not** advance the ladder — preventing a false early auto-disable.
- **Robust run linkage.** Webhook success/failure now resolve the autopay run by our own run id (carried
  in the PaymentIntent metadata) with a PaymentIntent-id fallback, and backfill the id — so a run whose
  create() timed out before persisting the id is still reconciled correctly.
- **Ladder resets on any balance-clearing payment.** Paying the balance via portal, cash, or the
  Donations/Kiosk Fabric now resets a stale autopay failure count, so a fresh billing cycle starts clean.

## [0.24.0]

### Added
- **Pay tuition by card in the parent portal** (§13.1/§13.2) — Stripe pay-now. A parent with a
  balance sees **Pay now**, enters an amount (default their full balance), and pays with **Stripe
  Elements** — card data never touches our server. Stripe keys are fetched from the OS over the
  Fabric (`GET /api/fabric/stripe`); the publishable key goes to the browser, the secret key stays
  in server memory only. The **ledger truth lands on the signature-verified webhook**
  (`POST /api/stripe/webhook`): it verifies the Stripe signature over the raw body, dedupes events,
  records the payment on the `portal` (or `autopay`) channel with the PaymentIntent id as the
  idempotency key, and only ever touches OUR intents (`metadata.omos_app = students-portal`).
  Success is worded honestly ("it'll show on your account in a moment"), since the webhook confirms
  it. Card payments degrade gracefully ("temporarily unavailable") when keys aren't configured.
  9 payment tests (184 total) covering the webhook→ledger core; the live Elements flow needs a
  Stripe test account wired through the OS.

### Fixed (from an adversarial review of the slice)
- The webhook only **notifies finance on a genuinely-new payment** — a re-delivery or a
  reconciliation overlap (payment already recorded via the PI-id key) no longer re-alerts.
- A live Stripe/DB error during pay-now now returns a **warm one-line message** instead of a raw
  technical string (§18: no raw error reaches the user).

## [0.23.0]

### Added
- **Fabric provider — `students/billing` capability** (§11, the shared cross-repo contract). The
  `/fabric/billing/*` methods the OpenMasjidOS core brokers from Donations and Kiosk so a parent can
  pay tuition with their **child's name + PIN**: `info` (school + currency + enabled), `lookup`
  (name + PIN → family + balance + open invoices), `record-payment` (idempotent, through the one
  ledger write path), and `check` (outbox retry helper). Every response carries `"v": 1`.
  Security (§11.1/§14): constant-time app-secret check (401 first; a standalone install with no
  secret accepts nothing), tunnel-origin refused, strict zod, and idempotency at the DB. The lookup
  gives a **uniform `found:false`** for every mismatch (no enumeration oracle), never returns full
  last names / DOB / contact (first name + last initial only), and enforces a **per-PIN lockout**
  (10 failed matches/hour → the PIN is locked and finance is notified) to compensate for the PIN's
  low entropy. External payments fire a best-effort Fabric notification. An admin toggle can turn
  external payments off (`info.enabled=false` → consumers hide the tuition campaign). 8 contract
  tests (179 total). Consumers reach this only through the OS broker; it's never exposed over the tunnel.

## [0.22.0]

### Added
- **Report Creator** (§4/§5/§14) — the office's own saved-report builder over **code-defined
  datasets, never raw SQL**. Pick a dataset (Student directory, Invoices, Payments, Admissions),
  choose columns, add filters and a sort, and **Run** → an on-screen table, **CSV export**
  (formula-injection-escaped), and print. Datasets are **role-scoped at the registry**: admin sees
  all; **finance sees billing + directory datasets only**; teachers/parents get no Report Creator.
  Every run re-checks the dataset's minimum role, and user picks (columns/filters/sort) are validated
  against the registry and applied in memory — unknown keys are dropped, never interpolated into SQL.
  Available to admin and finance in their docks. i18n en/ar/ur. 6 tests (170 total) incl. the
  no-injection guarantee and role walls; browser-verified build → run → table → CSV.

### Fixed (from an adversarial review of the slice)
- Report **filters are now type-aware**: a money column (stored in cents, shown as dollars) filtered
  with "50" / "50.00" now matches the $50.00 rows (equals parses dollars; contains matches the
  formatted value), instead of comparing against raw cents. 1 more test (171 total).

## [0.21.0]

### Added
- **Public admissions form** (§4/§14) — a families' **enquiry form served over the tunnel with no
  login** at `/apply`: guardian name + contact, child name + DOB, and program interest. It's the
  app's most hostile surface, so it's locked down: strict zod with hard length caps (oversized input
  rejected generically — no field or data leak), a **honeypot** field (bots that fill it get a
  success response but nothing is stored), **per-IP burst + daily rate limits** keyed on the real
  client IP, no file uploads, and submissions stored as **inert** data that can only ever create one
  `enquiry` row (never pre-enrolled). New public submissions land in the staff pipeline flagged
  "from website." i18n en/ar/ur. 5 hostile-input tests (162 total); browser-verified end to end.

### Fixed (from an adversarial review of the slice)
- The in-process rate-limiter maps are now **hard-bounded** (evict oldest-first) instead of only
  pruning expired entries above a soft threshold — so a distributed flood (or IPv6-prefix rotation)
  of distinct IPs can't grow the map unbounded or force an O(n) scan on every request. Removes the
  per-request full-scan hot path entirely; applied to both the login and submission limiters. 2 more
  tests (164 total).

## [0.20.0]

### Added
- **Admissions pipeline + one-click enroll** (§4/§5), staff-facing. Admin and finance run the
  pipeline — **enquiry → application → accepted / waitlisted / declined → enrolled** — add applicants,
  move stages, and keep per-applicant notes. **One-click enroll** creates the family + student (with
  an auto PIN) + guardian (linked) + class enrollment, optionally assigns a fee plan and generates
  the first invoice, and flips the applicant to *enrolled* — all in one atomic transaction. Admin
  gets an **Admissions** dock section; finance's app now has Billing **and** Admissions. `enrolled`
  is reachable only via enroll (never a manual stage move); applicant data is stored inert and
  rendered as text only (the anonymous public /apply form lands next). i18n en/ar/ur. 5 new tests
  (157 total); browser-verified the pipeline and enroll.

### Fixed (from an adversarial review of the slice)
- One-click enroll now **audits the enrollment before** the (post-transaction) first-invoice step,
  and treats an invoice failure as **non-fatal** — the enroll always succeeds and is recorded, and
  the UI says "generate the first invoice in Billing" instead of erroring and wedging a retry.
- Enroll **refuses an archived fee plan** up front (it would otherwise create an enrollment fee that
  silently never invoices).

## [0.19.0]

### Added
- **Each child's weekly schedule in the parent portal** (§4/§15) — the child page now opens with a
  week-at-a-glance timetable (day cards with time, class, type, and room) built from the class
  sessions across all the child's enrolled classes. New parent-scoped `portal.childSchedule` (gated
  by `assertStudentAccess` — own kids only), rendering through the shared `WeekGrid` so it matches
  the staff timetable and collapses cleanly to one column on a phone. i18n en/ar/ur. 1 new test
  (152 total); browser-verified. This completes the parent portal's read surface (schedule, grades,
  attendance, merit, report cards & transcripts, balance & payments). A clean adversarial review
  found nothing.

## [0.18.0]

### Added
- **Per-child academics in the parent portal** (§4/§5/§15) — tapping a child on the family home opens
  a phone-first page with their **grades** (gradebook items + the child's score, by class), an
  **attendance** summary (present / late / excused / absent tallies + recent records) and **merit
  points** (running total + award history). New parent-scoped `portal.childGrades` / `childAttendance`
  / `childMerit`, each gated by `assertStudentAccess` — a parent can read only their own kids, never
  another family's (enforced in the query, not the UI). i18n en/ar/ur. 1 new test (151 total) plus the
  scoping wall; browser-verified end to end.

### Fixed (from an adversarial review of the slice)
- The child page now distinguishes **loading and errors from a genuinely empty record** — a transient
  failure no longer tells a parent their child has "No grades yet." (mirrors the family-home guard).

## [0.17.0]

### Added
- **Report cards & transcripts in the parent portal** (§4/§5/§14) — the documents families keep,
  now in the portal. Parents see and **download their own kids' PUBLISHED report cards** (the latest
  published version per class) **and transcripts**, right on the My-Family home. The PDFs are served
  only through the authed route, which now also honors the **parent** role: a parent may fetch an
  artifact **only when it is published AND belongs to one of their kids** — never another family's,
  never an unpublished draft (admin/assigned-teacher access and the finance/staff walls are
  unchanged). New `portal.myReports` (published-only, own-kids-only, scoped in the query). i18n
  en/ar/ur. 2 new tests (150 total); browser-verified own published card → 200, unpublished → 403.

### Fixed (from an adversarial review of the slice)
- The report-card, transcript, and combined-class PDF responses now send **`Cache-Control:
  no-store`**, matching the family-statement route — so a minor's academic PDF opened over the
  tunnel on a shared device isn't left in the browser cache after the session ends.

## [0.16.0]

### Added
- **Parent portal — the door + My-Family home** (§4/§5/§12/§14), the read-only first slice of the
  headline feature. Finance/admin **invite a guardian to the portal** (one-time CSPRNG link, stored
  SHA-256-hashed, single-use, 7-day expiry — emailed once SMTP lands; for now the office copies the
  link). The guardian **accepts the invite** on an anonymous page (reachable over the Cloudflare
  tunnel), sets a password → a `parent` account + `guardian_users` link are created and they're
  signed in. The **phone-first portal** shows their **own family only** — kids (with PINs), the
  family balance, open invoices, and the unified payment history. Parents work LAN **and** tunnel;
  scoping is enforced in every query (via `guardian_users`), never the UI — a parent can't reach
  another family or any staff data. `parent`-role wall, per-IP rate-limit on invite acceptance, and
  an in-transaction single-use guard. i18n en/ar/ur. Grades / schedule / merit / attendance /
  report cards, and self-registration (needs SMTP), arrive in later slices. 11 new tests (148 total).

### Fixed (from an adversarial review of the slice)
- **Parent login is now case-insensitive.** Accounts store the guardian email lowercased, but the
  login lookup matched case-sensitively — so a parent whose email had any capital (or whose phone
  keyboard auto-capitalized) was locked out. Lookup now compares on `lower()`, existing mixed-case
  admin/staff logins still work, and the login field disables auto-capitalize/correct.
- **Long emails no longer break login** — the login username cap now fits a full email address.
- **The portal home distinguishes a load error from “no family”** — a transient failure no longer
  tells a parent to call the office.

## [0.15.0]

### Added
- **Printable family statements** (§4/§14) — a self-contained, print-CSS HTML sheet finance/admin
  hand to a family. It shows the family balance, open invoices (oldest-due-first), recent payments,
  **each child's PIN**, the "pay with your child's name + PIN at the donation site or kiosk" line,
  and a **QR code to the parent-portal signup** (points at the tunnel public URL when set, else the
  LAN address the request came in on). A "Print statement" button opens it from the family billing
  window; a Print button in the sheet is hidden in the print stylesheet, and the layout is neutral
  ink so it photocopies cleanly in black-and-white. Served by an authed route that re-checks the
  role × origin matrix on every fetch — **admin (LAN only) and finance (LAN + tunnel) only; teacher
  and parent never** — with `Cache-Control: no-store` and never on a public static mount (it embeds
  minors' PINs, §14). Every embedded value (school/family/student names, memos, labels) is
  HTML-escaped. Student PIN generate/regenerate/view already shipped (people router + Family detail);
  per-PIN lookup lockout lands with the Fabric lookup endpoint it protects. 6 new tests (137 total).

### Fixed (from an adversarial review of the slice)
- Open invoices on the statement now sort **oldest-due-first with undated invoices last**, matching
  the ledger's allocation order (SQLite sorts NULL first under a bare `ASC`, which would otherwise
  float an undated invoice to the top of the printed sheet).

## [0.14.0]

### Added
- **Billing core** (§4/§5/§9/§16) — the money side, ours end to end. **Fee plans** (amount in
  integer cents, cadence monthly/per-term/one-time) assignable per enrollment; a per-family
  **discount** (fixed or percent). **Invoice generation** — per family or per period, idempotent on
  family+period, one negative line for the discount, skips families with no fees. The **ledger** is
  the single money-write path (`billing/ledger.ts`): derived balances (never stored), payments are
  immutable (corrections are reversal rows), allocation is oldest-due-first with surplus → family
  credit, and every write is idempotent on its key. **Manual payments** (cash/Zelle/check/other)
  with reverse; **void** an unpaid invoice. Admin + finance only — finance works LAN **and** over
  the tunnel; admin stays LAN-only (origin policy). New **finance role app** (Billing-only shell), a
  **Billing** section in admin (fee plans, period generation, families-with-balances overview), and
  a per-family billing window (balance, fee assignment, invoices, payment entry, ledger, discount).
  i18n en/ar/ur. 10 new tests (131 total).

### Fixed (from an adversarial review of the money layer)
- **Oldest-due-first no longer skips dated invoices.** SQLite sorts `NULL` before any value, so an
  undated invoice would jump ahead of a genuinely-due one and absorb a payment first — leaving the
  real bill open. Undated invoices now sort **last** in auto-allocation.
- **Explicit allocations can't overpay a bill.** The Fabric/webhook allocation path now rejects an
  allocation that exceeds an invoice's remaining balance, one whose total exceeds the payment
  amount, or one against a voided invoice — no more negative credit or `paid > total`.
- **Voiding a paid invoice is refused server-side.** Voiding dropped the invoice from the invoiced
  total while its payment stayed counted, understating the family balance; the server now returns a
  friendly conflict and asks you to reverse the payment first (the UI already discouraged it).
- **The family-discount form now shows the current discount** instead of silently defaulting to
  "None" (which could overwrite a saved discount on an unrelated save).

## [0.13.0]

### Added
- **Comment bank** (§4/§5) — reusable remark snippets to speed up term-end writing. A **shared**
  bank the office manages (admin) plus each teacher's **personal** bank; both are **inserted into
  the term-remark field** from an "Insert snippet…" picker in the exam panel. Teachers read shared
  + their own and manage only their own; admin manages the shared bank in **Settings → Comment
  bank**; finance/parent never see it. 4 new tests (113 total).

### Fixed (from an adversarial review of the slice)
- The term-remark field now only saves on blur when it was actually **edited**, so blurring an
  untouched field can't overwrite a co-teacher's meanwhile-saved remark (a last-write-wins
  regression the controlled-draft change would otherwise have introduced).

## [0.12.0]

### Added
- **Term close → finals → transcripts** (§4/§9/§16) — the term-end machine. Closing a term
  **freezes** each active enrollment's final grade into `term_finals` (recomputed on every close,
  UNIQUE per student+class); reopening lets the office fix something and re-close. The final-grade
  math now lives in ONE place (`grades/final.ts` `computeFinal`) shared by term close **and** the
  report card's overall, so they can never diverge. **Transcripts** — a student's cumulative,
  multi-year record built ONLY from the frozen finals (every term, every class with type, the
  final % + scale band) — render on the same @react-pdf pipeline as report cards: immutable,
  versioned, with a frozen data snapshot, served through the authed route (admin-LAN-only for now).
  Admin UI: **Close/Reopen term** in Classes and a **Transcript** panel (generate/download/publish)
  on the student record. 7 new tests (109 total).

### Fixed (from an adversarial review of the slice)
- **A closed term now locks its exam marks** — edits are refused until the term is reopened, so a
  frozen final can never silently diverge from the marks.
- **Re-closing a term reconciles its finals** — a since-withdrawn or mistaken enrollment's stale
  final is dropped (no orphan rows on the transcript), and classes archived after they finished
  still get their finals.
- **Transcripts order terms by start date** (then creation), so backfilled historical terms sit in
  the right place. Closed terms are now marked in the term list.

## [0.11.0]

### Added
- **Report cards** (§4/§9/§14) — the artifact families keep. The admin generates a dignified
  **PDF report card** per student (or the whole class), rendered server-side with @react-pdf
  (Pi-friendly, no headless browser) using a bundled Amiri font so Arabic names/subjects shape
  correctly. Each card carries the school name, term, class + type, a **per-subject marks matrix
  across the term's exams**, totals + percentage + the class's **scale band**, an attendance
  summary, an optional **merit total** (admin toggle), and the teacher's remark. Cards are
  **immutable, versioned artifacts** filed on the record — regenerating after a fix creates
  version N+1; a **combined class PDF** (a page per student) prints the filed versions.
  A **publish** flag (per class) is set now for the parent portal that follows. PDFs are served
  ONLY through an **authed route** that re-checks the role × origin matrix on every fetch (admin
  LAN-only, the assigned teacher for their class; finance never; parents with the portal) — never
  a guessable URL, never a public mount. New admin **School** settings (name, currency, merit
  toggle). 7 new tests (103 total).

### Fixed (from an adversarial review of the slice)
- **Concurrent regeneration can no longer collide on a version** — the next version is reserved
  in a synchronous transaction, backed by a UNIQUE(student, class, version) constraint.
- The **combined class PDF now reproduces the filed versions exactly** (a frozen data snapshot on
  each card) instead of re-aggregating live data, and skips students with no generated card.
- The **scale band is computed from the exact ratio**, so a score just under a cutoff isn't
  promoted a band by display rounding.
- Duplicate subject names in a class are rejected (they would collide on the report card);
  generating for a non-enrolled student returns a friendly error; the School settings form no
  longer risks saving stale defaults before it loads.

## [0.10.0]

### Added
- **Exams** (§4/§5/§9) — the first half of the term-end machine. The admin defines a term's
  exams (e.g. Mid-Term, Final) and **assigns each to classes**; assigning **snapshots** the
  class's subjects into the exam with an editable per-subject **max mark** (default 100), so
  later edits to the class's subjects never corrupt a past exam. Teachers (and admin) fill a
  students × subjects **score grid** — a mark, or an explicit **absent** / **exempt** (a blank
  means "not entered", which blocks completion) — plus an optional per-student **term remark**,
  with a live **progress bar**. The admin gets a **completion dashboard** (scored-vs-enrolled
  per class). Definitions/assignment are admin-only; score entry is admin or the assigned
  teacher (scoped via `classAccess`); finance/parent are refused; admin stays LAN-only. Lowering
  a subject's max below an already-entered mark is rejected; score writes are audited without
  per-student PII. New **Exams** admin section + an **Exams** panel in every class window.
  5 new tests (96 total).

### Notes
- Report-card PDFs, term close/finals, transcripts and the comment bank build on this in the
  next slices. Reviewed solo this release (the shared session limit was active); the access
  walls reuse the pattern already hardened by the 0.7.0/0.8.0 adversarial reviews.

## [0.9.0]

### Added
- **Merit points** (§4/§5) — very madrasa: teachers (and admin) **award or deduct** points to
  students in their own classes against **admin-defined categories with default point values**.
  Ships four editable defaults — **Ādāb, Sunnah practice, Hifz milestone, Helping others** —
  seeded on first boot. A `MeritPanel` in the class window has the award form (category picks a
  default, adjustable, negative allowed), a staff-side **leaderboard** of term totals, and the
  recent awards with a one-tap **undo**; admin manages categories in **Settings → Merit categories**.
  Teacher access is scoped to their own classes (via `classAccess`); finance never sees merit;
  parents see their own kids in the portal (later). Awards are audited with no per-student PII.
  5 new tests (91 total).

## [0.8.0]

### Added
- **Gradebook** (§4/§5/§9): assignments (grade items — title, out-of, optional category) and
  student scores per class, from the class window. A spreadsheet-style grid (assignments ×
  students) with per-cell save, a per-student **overall %** (total-points weighted) and its
  **scale band**, plus a per-assignment class average. Only enrolled students can be scored;
  scores are stored as integer hundredths of a point (no float drift). Admin **or** the assigned
  teacher can grade (scoped via `classAccess`); finance/parent are refused; admin stays LAN-only.
  Sensitive writes are audited with no per-student PII.
- **Grading scales** (§4): admin-defined scales (band label + min %). Ships three editable
  defaults — **Percentage**, **A–F**, and a madrasa scale **Mumtāz / Jayyid Jiddan / Jayyid /
  Maqbūl / Rāsib** — seeded on first boot. Each class picks its scale (admin sets it; teachers
  see it read-only). 8 new tests (86 total).

### Fixed (from an adversarial review of the slice)
- **`itemUpdate` can no longer lower an assignment's maximum below an already-entered score**
  (which would push a student over 100% and skew the band) — it's rejected with a friendly message.
- **Score-save errors are surfaced** to the teacher (over-max, etc.) instead of being silently
  swallowed, with an instant client-side over-max hint.
- **`scaleArchive`** now returns a clean *not found* (and writes no phantom audit entry) for a
  missing scale, matching its sibling mutations.
- A failed gradebook load now shows a friendly error with **Try again** instead of a stuck
  "Loading…"; deleting an assignment (which removes its scores) now **asks for confirmation**.

## [0.7.0]

### Added
- **Attendance** (§4/§5/§9): a teacher (or admin) marks a class's roster for a day —
  **present / late / absent / excused** with a bulk **All present** — from the class window.
  One row per (student, class, date), UNIQUE, so a save is an upsert. Only actively-enrolled
  students can be marked. **Same-day marking is routine; later edits and past-date (backfill)
  marks are audited** (who last marked is always stored), with **no PII in the audit detail**
  (counts + date only). Teacher access is scoped to their own classes (the wall is in the
  `classAccess` guard, not the UI); finance/parent are refused; admin stays LAN-only. A shared
  `AttendancePanel` (phone-friendly, semantic status colours, RTL-safe) serves both the teacher
  and admin class windows. 9 new tests (78 total).

### Fixed (from an adversarial review of the slice)
- **Timezone-safe backfill detection**: the client sends its local day so a routine evening
  mark isn't mislabelled a backfill across a UTC-container midnight (previously the audit could
  wrongly log `lateMark`, or miss a genuine backfill).
- **Duplicate student in one submission** is now rejected at the input boundary with a friendly
  error instead of surfacing a raw SQLite UNIQUE-constraint error.
- **AttendancePanel**: the "Saved" confirmation no longer gets wiped by the post-save refetch,
  and changing the date with unsaved marks now asks before discarding them.

## [0.6.0]

### Added
- **Weekly timetable** (§4): recurring class sessions (day + start/end + room), edited per class
  from the class window. **Soft double-booking warnings** — a shared teacher or a shared room at
  an overlapping time (same term + weekday) — that surface inline but **never block** (a madrasa
  reality is one ustādh covering two rooms). A new **Timetable** section views the week **by class,
  by teacher, or by student**, with a print-clean handout (black-on-white for a masjid photocopier).
- **Teacher app** (§5/§15): teachers now sign in to their own desktop shell (same dock + windows
  as admin) with **My week** (their scheduled sessions) and **My classes** (open a class read-only:
  schedule, subjects, co-teachers, roster). **Teacher scoping is enforced server-side** — a teacher
  sees only their assigned classes/students and cannot open another teacher's class (403), tested;
  teachers never see PINs, notes, incidents or money. Teachers work on the LAN **and** over the
  Cloudflare tunnel; admin stays LAN-only.
- 9 new tests (69 total): session CRUD + end-before-start guard, conflict detection (teacher/room,
  cross-term isolation), by-teacher/by-student views, and the teacher wall (mine/mineGet scoping,
  `mySchedule` isolation over the tunnel, non-admin/tunnel-admin refusals).

### Fixed
- **Light-theme legibility on the shell**: the desktop wallpaper is dark in *both* themes, so
  on-scene chrome (brand, clock, page titles, empty states) now uses a dedicated light on-scene
  token in both themes instead of the theme's ink — glass panels re-assert adaptive ink so their
  content stays readable in light mode. (Dark theme is visually unchanged.)

## [0.5.1]

### Fixed
- Top-bar chrome now matches the sibling **apps** (Kiosk / Donations / Display), not the
  OpenMasjidOS platform dashboard: a plain `.topclock` (time over a muted date, no glass
  box) and a subtle cyan-ring profile button, replacing the OS's boxed `.clock-widget` +
  filled avatar (§15 — copy the apps, not the platform). Added on-scene text legibility.

## [0.5.0]

### Changed
- **UI now uses the OpenMasjid family shell** (§15 — continuity with Kiosk / OpenMasjidOS /
  Display): the admin app has a top bar (brand + glass clock + profile menu), a **bottom
  dock** for navigation, and records (a family, a student, a class) open as **draggable
  macOS-style windows** — traffic-light controls, minimize-to-dock, stacking. Ported the
  shell from OpenMasjidOS (AppShell / Dock / WindowManager / Windows / Clock / ErrorBoundary;
  ProfileMenu adapted). Replaces the earlier bespoke topbar-nav so a masjid admin can't tell
  they left the platform.

### Added
- **Classes & scheduling groundwork** (§4): academic **terms** (one marked current),
  **classes** with a type (maktab / hifz / nazrah / ʿālim / custom) + an ordered, free-text
  **subject** list, **teacher assignment**, and **student enrollments** per class
  (withdraw / re-enroll). A **Dashboard** with live counts. Admin-only; teacher views +
  scoping + the weekly timetable come next.
- **Staff accounts** (§12): admin creates teacher/finance users with a temporary password;
  a **forced password change** on first sign-in; enable/disable (a disabled account's live
  sessions are revoked on the next request, via the session user re-check). 8 new tests
  (60 total): terms/classes/enrollments, teacher assignment (finance rejected), staff
  role walls, and the change-password flow.

## [0.4.0]

### Added
- **Student record extras** (§4/§5/§9/§14):
  - **Custom fields** — admin defines typed fields once (text / number / date / choose-one)
    in Settings; values live on each student and are validated against the field type on
    every write. Defs are soft-deleted so old values keep their meaning.
  - **Staff notes** — a running, append-only, staff-eyes-only activity log per student.
  - **Incidents** — date, category, description, action taken, recorded-by, with a
    per-incident **"visible to parents" toggle that defaults OFF** (§4). Finance never sees them.
- Admin UI: a **Settings** page (custom-field definitions) and a per-student record view
  (custom fields, notes, incidents) reached from the family record. i18n en/ar/ur, RTL.
- Walls tested (52 tests total): finance may read custom-field values but never notes/incidents;
  teacher/parent are denied for now (scoped reads land with classes/portal); the PIN and
  note/incident bodies never enter the audit trail.

### Fixed
- **`414 URI Too Long`** on the student record: tRPC batches multiple queries into one GET
  whose path exceeded Fastify's default `maxParamLength` (100), silently failing the batch
  (notes/incidents rendered empty). Raised `maxParamLength`. Caught by driving the real
  browser — the `createCaller` tests bypass HTTP and never hit it.

## [0.3.0]

### Added
- **People & SIS — the record of record** (§4/§5/§9/§14): families, students, guardians,
  the guardian↔family and guardian↔user links, and emergency contacts.
  - **Student PINs**: a 6-digit, CSPRNG, install-unique PIN is generated automatically at
    registration (the name+PIN lookup index for payments + portal). Retrievable by admin/
    finance, regenerable (audited) — never logged, never in the audit trail.
  - **Audit log** (append-only): every family/student/guardian create, update, withdraw and
    PIN regeneration records who/when/what — with PIN values and secrets excluded.
  - **Admin directory UI**: families as cards → family record with a students table (PIN,
    New-PIN, withdraw/reinstate), guardians (with emergency flag), and emergency contacts —
    the first admin dashboard, over the family scene. i18n en/ar/ur, RTL, dark/light.
- **Role walls enforced + tested** (§5): writes are admin-only; the directory + student
  records are admin **or** finance; teachers and parents have no access yet (their scoped
  reads land with classes/portal); admin remains LAN-only. 8 new tests (46 total) cover PIN
  uniqueness/regeneration, the create/withdraw/link flows, the role×origin walls, and that
  the PIN never reaches the audit detail.

## [0.2.0]

### Added
- **Authentication + access-origin policy** (the security foundation — §5, §12, §12.4, §14):
  - Local accounts with **argon2id** password hashing (`@node-rs/argon2`), server-side
    sessions (opaque token; only its SHA-256 is stored), first-run admin setup, login,
    logout. Login is brute-force rate-limited on the real TCP peer with generic errors.
  - **Origin policy: `admin` is LAN-only** — admin login AND existing admin sessions are
    refused over the Cloudflare tunnel; teacher/finance/parent work from both origins.
    Enforced in one tRPC middleware consulted by every procedure. Admin-over-tunnel is
    refused *before* password verification, so the tunnel is never a password oracle.
  - **SSO fast-path** (LAN only, env-gated): a valid OpenMasjidOS dashboard session mints
    a short-lived (1 h) local admin session; `username` treated as untrusted display text.
  - 32 tests: argon2id, origin classification + the full role × origin matrix, rate
    limiting, first-run, login, admin@tunnel → 403 at login and session-use, role walls, SSO.
- Auth UI: first-run **Setup**, **Login** (with the friendly admin-only-on-LAN note),
  signed-in **Home** placeholder + sign out; all strings in i18n (en/ar/ur), RTL-correct.

### Changed
- **One-click install** — removed the manifest `settings:` block; school name, currency and
  the Stripe account are configured inside the app (matches OpenMasjid Donations).

### Note
- Origin classification keys on `cf-ray` only (not `x-forwarded-proto`) — a deliberate,
  documented deviation from §12.4's literal wording, required because this `https: true`
  app's LAN TLS proxy also sets `x-forwarded-proto: https`. See `docs/DATA_MODEL.md`.

## [0.1.0]

- Initial scaffolding, published to the OpenMasjidAPPS catalog: monorepo skeleton (npm
  workspaces), Fastify + tRPC + SQLite (WAL) via Drizzle with migrations-on-boot, the
  OpenMasjidOS "liquid glass" design system ported verbatim (i18n/RTL, dark/light, Amiri
  Naskh), the `students/billing` contract + docs, and the multi-arch → GHCR CI.
