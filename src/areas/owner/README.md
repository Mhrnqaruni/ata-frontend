# owner (frontend)

The owner's admin panel at `/owner` (Phase 1.44): the screens say "Admin", the code says "owner". Until Phase 1.53 it only looked. Now its billing pages also change things (plans, plan settings, an account's plan, limits and grants), and every change needs a reason and is recorded by the server. Its routes sit outside the teacher `AuthProvider`, so an owner page never sends a teacher's token (design §3.0).

| Part | What it is |
| --- | --- |
| `ownerSession.js`, `ownerApi.js` | The owner token in `sessionStorage` (`mst.owner.*`), and the owner API's own axios client. A 401 ends the session and goes to the sign-in. Never use `services/api.js` here: it sends the teacher's token. |
| `ownerQueries.js` | One React Query hook per owner route, reads and (Phase 1.53) writes, and `problemLink()` / `taskLink()`. Every owner call is here. `ownerApi.js`'s `ownerSend()` is the one write; `ownerErrors.js` words a refusal. |
| `OwnerGuard.jsx`, `shell/` | The guard, and the frame: the sidebar with the Admin mark, search ("/" focuses it), the sections and the account menu. |
| `sections.js` | The navigation, as one list. |
| `useRange.js` | The range in the address (`?range=7d`, `?from&to`); `linkTo()` keeps it on links between pages. |
| `format.js` | Design §5's numbers: tokens, cost, durations, UTC times and model names. |
| `components/` | The shared parts below. |
| `billing/` | Plans, plan settings, an account's Plan section and the owner's actions (Phase 1.53): see below. |
| `aiModels/` | AI models' parts (Phase 1.70): the two AIs' cards, the table of jobs, and the dialogs Change model and Switch off Claude. `SignInDialog` shows how the owner connects Claude, by signing in or with a key, both in their own terminal; the page asks for nothing secret, and the command comes from the server, because this code is public. `modelWords` (every sentence on the page) and `modelRules` (what the dialog offers, warns about and sends) are tested in `tests/ownerAiModels.test.mjs`. The jobs' own words come from the server. The page is `pages/AiModelsPage.jsx`. `fallbackWords` says which AI did a task and why the fallback stepped in, for AI use and a task's page: tested in `tests/ownerFallbackWords.test.mjs`, and the pages in `tests/ownerAiUse.test.mjs`. |
| `vouchers/` | The Vouchers tab's parts (Phase 1.67): New voucher, Edit, Send by email, the copy button and the state chip. `voucherRules` (the forms' defaults, checks and bodies) and `voucherWords` (the tab's words, design.md §5.3) are tested in `tests/ownerVouchers.test.mjs`; `voucherSend` (Send's words, the addresses, the daily cap's room) in `tests/ownerVoucherSend.test.mjs`. The pages are `pages/VouchersPage.jsx` and `pages/VoucherPage.jsx`. |
| `pages/` | One file per page. |

## The shared parts (design §3.13)
- **`RangeMenu`:** the range button for a page whose numbers have dates. Days are in UTC.
- **`StatTile`:** a stacked tile, as a link when it opens something; `changeOf()` words its change on the previous period.
- **`ChartCard`:** one series per day, days before "complete from" lighter.
- **`RankedList`:** names, bars, values and shares, with an "Other" row so the list adds up.
- **`OwnerTable`:** toolbar, three-state sort, header groups, a pinned name column, rows that open their page, and paging. **`TableSearch`** is its debounced search field.
- **`SectionBar`:** the jump bar on a page with sections.
- **`TextViewer`:** stored text exactly as kept, as plain text or pretty JSON, **never HTML or Markdown**.
- **`LogTimeline`:** a task's calls, each opening to its tokens, price, error and reply.
- **`Chips`:** outcomes, call outcomes, problem kinds, cost notes and tags, each filled with an icon.
- **`DataNote`:** "Records are complete from {date}…", shown when a page's range starts before it.
- **`PageState`:** loading, a failed load, and an empty range.

Colours come only from the theme's tokens; charts draw one series in `--mst-accent`, with no categorical palette and no animation.

## The billing part (Phase 1.53, `billing/`)
- **Pages:** Plans, Edit plan, Plan settings, Business, Sign-ups to check, Over fair use, Billing problems, Owner actions, and an organization's page. Users and Organizations gained the plan columns and filters, and a teacher's page gained a Plan section.
- **Pure logic, tested in `tests/owner*.test.mjs`:** `ukTime` (UK dates and the field that types them), `planRules`, `settingsRules`, `actionRules` (which actions fit an account, their fields, checks and bodies), `listState` (filters and the cursor in the address), `months`, `links`, `changeWords`, `planWords`, `businessRules`, `reasonRule`.
- **`ReasonDialog`:** the one dialog for a change: its fields, a required Reason (5 to 500 characters) and the verb as its button. A refusal shows inside it, scrolled into view. `width` makes room for a table.
- **`PlanSection`:** an account's Plan section, with the action buttons. A new action is one entry in `actionRules.js` (its button, fields and body), not a new dialog.
- **End access and Restore early access** (Phase 1.67, `access/`): two entries in `actionRules.js`, from `access/accessRules.js`, each with a dialog of its own. End access has steps (check, end, results) and also takes a pasted list; Restore says until when, from Plan settings.
- **Lists page by cursor** (`OwnerTable`'s `pager`, from `listState.pagerFor()`): Previous needs no stored state, because the cursors before the page are in the address.
- **Before plans launch** every billing answer says `launched: false`, and `LaunchBanner` says "Plans aren't launched yet".
- **UK time:** the billing pages show UK dates ("Resets at midnight UK time"); the rest of the panel stays in UTC.

## Adding to the panel (design §3.15)
Nothing new is drawn for a new feature: it reuses the parts above.
- **A new page:** one entry in `sections.js` (label, icon, group, path), its literal route in `App.jsx`, its page name in `services/pages.js`, and a page in `pages/` built from the parts, with a `PageHeader`. It shows the range only if its data has dates. Its route comes first, as the backend's README says ("Adding a panel section").
- **A new AI job:** nothing here. It's one line in the backend's `ai_jobs.JOBS` with its words, and then it shows up on AI models, in Where the AI goes, AI use's filters and a user's By job list (Phase 1.70). Its task's title comes from the backend's category registry; a call without a category shows as "No category" under Data gaps.
- **A new reason why an AI couldn't do its work** (the backend's `ai_failure.py`): one line in `aiModels/fallbackWords.js`, with its words for the sentence and for the call's chip.
- **A new kind of record users make:** nothing here either. It's one entry in the backend's `TEACHING` or `PARENT` list, and it becomes one more mini on the user page.
- **A new owner action:** one entry in `billing/actionRules.js`: its label, where it applies, its fields and its body. The dialog, the reason and the record come with it.
- **A new section on the user page:** one entry in the page's sections, from the backend's `sections`; the section bar picks it up.
