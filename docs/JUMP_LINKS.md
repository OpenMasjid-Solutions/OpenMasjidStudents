<!-- SPDX-License-Identifier: AGPL-3.0-only -->
<!-- Copyright (C) 2026 OpenMasjid-Solutions -->

# Links into OpenMasjid Students

**Built** (0.54.0). For OpenMasjidOS and the other apps. The lists live in `packages/web/src/lib/adminPath.ts`, and
its test names every one, so a link listed here cannot stop working unnoticed.

```
<app address>/?go=<page>[/<section>][&open=<item>[:<id>]]
```

From another app, go through OpenMasjidOS: `<dashboard>/open/students?to=<encoded path and query>`.

**A link only shows something.** It never saves, sends, charges or fills in a form or an amount. Any other parameter
is ignored. The address is read once, after signing in, then cleared, so a refresh does not open the window again.

| `go=` | Opens |
| --- | --- |
| `dashboard` | Dashboard |
| `students` | Students |
| `admissions`, `admissions/readmission` | Admissions, and its returning families part |
| `classes`, `classes/year`, `classes/structure` | Classes, This year, Years & classes |
| `billing`, `billing/<panel>` | Billing. Panels: `record-payment` `plans` `items` `charges` `invoices` `sync` |
| `attendance` | Reserved. The Dashboard until the register is built |
| `settings/school`, `settings/school/wording` | Your school |
| `settings/students/fields`, `settings/students/admissions` | Students |
| `settings/messages/emails`, `…/whatsapp`, `…/alerts` | Messages |
| `settings/payments`, `settings/team`, `settings/advanced` | Those sections |

| `open=` | Opens | Finance |
| --- | --- | :-: |
| `family:<id>`, `student:<id>` | That record | yes, read only |
| `inquiry:<id>` | That inquiry | no |
| `add` | The add form, on Students or with `go=admissions` | no |
| `import`, `siblings`, `welcome-message` | That form on Students | no |
| `bill-many` | Bill many students | yes |
| `mid-year`, `new-year`, `setup` | Starting mid-year, a new school year, first time setup | no |

- **Ids are our internal ones** (`fam_…`, `stu_…`). Never put a Student ID, a name or an amount in a link.
- **Who may see it is decided by the server**, as for every screen. Finance following a link it may not use lands on
  Billing. Parents always land on their own home page.
- **An unknown page or a deleted record** opens the nearest page that exists, with "That screen isn't here any more".
- Older addresses with the tab as the path (`/billing`, `/staff`) still work. Prefer `?go=`: the app may itself be
  shared under `/students`, and only `?go=students` means the tab everywhere.
