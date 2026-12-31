# Home Budget

**A family budget planner for the parents of one household.**
Monthly/yearly budget, accounts and cards, transactions with categories, subscriptions and bills (including non-monthly ones), debts and loans, projections, stats and reminders.

**Tech stack**: Electron 41 (Node.js + React 19), Prisma/SQLite, Tailwind 3, Zustand, i18next (ΕΛ/EN).
Theme, UI kit and UX rules are inherited from the Matchday project (`../chess-board`); keep them in sync by hand when either side improves.

---

## Always Follow

**Core Constraints**
- Offline-first desktop app; one household per database. Multi-PC / multi-user access is **undecided** → `docs/roadmap.md` (Needs a decision). Until then, keep main-process handlers transport-agnostic (plain `(args) => result` services) so an HTTP/sync layer can be added without rewriting them.
- No renderer DB access; IPC isolation enforced (renderer uses `window.api.*` only).

**Critical Implementation** *(one-line rule → canonical doc)*
- Money: amounts are `Int` minor units (cents), never `Float`; format with `formatMoney()` / `<Money>`, parse input with `parseMoney()` (`src/shared/money.ts`) → `docs/domain-model.md`
- Signs: an expense is negative, income positive; transfers between own accounts are two linked rows and never count as income/expense → `docs/domain-model.md`
- Dates: display with `formatDate()` / `formatDateTime()` (`src/shared/date-format.ts`); never `toLocaleDateString()`
- Design & usability: every UI/UX decision and every visual (screens, PDFs, charts, diagrams) follows current UI/UX best practice and trends, stays clear, starts from the user's job and makes it clearer and easier; every change must improve clarity, visual hierarchy and UX; every feature plan includes a **UX** section and a UX walkthrough in its verification; UI/UX, review and frontend-refactor requests use the Principal Frontend + UX/UI role and answer structure → `docs/ux-review.md` (principles: `docs/design-principles.md`, keys and focus: `docs/interaction-patterns.md`)
- Logic work and reviews in `src/main` / `src/shared` use the Engineering Role → `docs/code-quality-conventions.md`
- Database updates: one transaction per migration, after a copy; never edit an applied migration → `.claude/rules/database.md`
- Charts: follow the `dataviz` skill; income/expense series use `chart-income` / `chart-expense` tokens (validated for colour-blind readers, light + dark)

**Definition of Done** *(every task, unasked)*
- Docs are part of done: every doc the change affects agrees with the code; stale statements found on the way are fixed when evidence settles them, otherwise registered in the roadmap (*Needs a decision*) and asked → `docs/documentation-guidelines.md`
- Every bug fix gets a regression test that fails without the fix, or the report says why not
- End with a short sweep report: docs updated, inconsistencies still open, decisions needed

**Repository State Is the Source of Truth**
- Never infer that something is complete from docs, plans, checkboxes, commit messages or earlier conversation: check the code, its tests and its docs in the current checkout, and report every gap
- Status words: **Complete** (exists, meets the requirements, verification passed) · **Partial** · **Missing** · **Unverified** (seems to exist, not checked) · **Not applicable** (with the reason)

**Workflow**
- **Authorization levels**: the request sets the level; when unclear, it is A
  - **A · Investigation** (inspect, analyse, recommend): read-only; deliver findings with evidence and proposed batches
  - **B · Approved batch**: run it end to end (root cause, whole scope, tests, docs, verification, report) without asking about routine choices. Stop only for a Level C matter, visible behaviour outside the scope, or risk to data
  - **C · Always explicit approval**: architecture, schema or data model, money rules, anything that sends data off the PC, reopening a decision, new dependencies, releases
  - Approval covers that batch only. Commit or push only when asked, each time
- **Batches**: one root cause or one area each. No unrelated refactoring; never revert or overwrite changes the user made
- **Plan lifecycle**: plans are temporary; decisions go to the docs, leftovers to the roadmap; offer closure and delete only after approval → `docs/plan-lifecycle.md`
- **Verification**: focused tests first, then `npm test`, `npm run typecheck`, `npm run docs:check`. Report failures that already exist on HEAD separately
- **Batch report**: scope done · root causes · files changed (paths only) · tests and results, what was not verified · docs synced · remaining issues · decisions needed

**Runtime Verification**
- Run every check that can be automated before asking the user to look; keep the user for visual and product judgement
- Never call something verified without evidence, or claim a visual, dark-theme, ΕΛ/EN or screen-reader check that was not done
- Drive the app only on a throw-away profile (`--user-data-dir=<temp folder>`), never on the household's data

**Working Style**
- Tool output efficiency: prefer grep `files_with_matches` over `content`; cap with `head_limit`; use `offset`+`limit` for file sections.
- No re-reads: if a file was already read or edited this session, use the known content from context.

**Quick Reference** *(answers common questions without reading docs)*
- IPC naming: `'domain:action'` (e.g. `'transaction:create'`, `'account:list'`); handler files in `src/main/ipc/` — one per domain: `account`, `backup`, `budget`, `calendar`, `category`, `debt`, `goal`, `import`, `institution`, `member`, `notifications`, `overview`, `pdf`, `projection`, `recurring`, `report`, `rule`, `settings`, `subscription`, `transaction`, `window`; after changing channels run `/redraw-diagram`
- Business logic in `src/main/services/`; IPC handlers stay thin
- Error codes: thrown as strings in main process, mapped to `error.*` i18n keys in the renderer (`src/renderer/src/lib/ipc-errors.ts`)
- Component split threshold: 800 lines

---

## Documentation Map

### Product
- **[docs/roadmap.md](docs/roadmap.md)** — Feature roadmap: Done, Future (queued), Needs a decision
- **[docs/features/](docs/features/README.md)** — One doc per shipped feature; template, 150-line rule, where docs go
- **[docs/domain-model.md](docs/domain-model.md)** — Draft entities (members, accounts, cards, transactions, budgets, recurring, debts) and money rules

### System Architecture
- **[docs/architecture.md](docs/architecture.md)** — Process design, IPC pattern, project structure, theme, i18n, build & dev
- **[docs/diagrams/](docs/diagrams/README.md)** — Architecture + IPC diagram (JSON source → SVG/PNG)
- **docs/details/** — Current detail split from long docs · **docs/archived/** — history only
- **[docs/testing-strategy.md](docs/testing-strategy.md)** — Coverage tiers, test conventions, commands

### Code Quality & Standards
- **[docs/design-principles.md](docs/design-principles.md)** — Design & usability principles
- **[docs/design-direction.md](docs/design-direction.md)** — Sidebar groups, page layout, text sizes, one word per concept
- **[docs/interaction-patterns.md](docs/interaction-patterns.md)** — How keys, focus, feedback and lists behave
- **[docs/ux-review.md](docs/ux-review.md)** — UX plan template, review role, checklist, acceptance
- **[docs/documentation-guidelines.md](docs/documentation-guidelines.md)** — One source per concept, folders, doc sweep, contradictions
- **[docs/plan-lifecycle.md](docs/plan-lifecycle.md)** — From approval to closing a plan
- **[docs/code-quality-solid.md](docs/code-quality-solid.md)** — SOLID principles (S, D, I) with code examples
- **[docs/code-quality-conventions.md](docs/code-quality-conventions.md)** — Naming, error handling, query optimization, modularity
- **[docs/model-selection.md](docs/model-selection.md)** — Which Claude model runs which job (cost, efficiency, result), prices, how to change it

### Coding Rules (`.claude/rules/`, auto-loaded)
- **database.md** — Prisma/SQLite conventions, migrations, money columns, query patterns
- **frontend.md** — React, Zustand, Tailwind tokens, i18n, IPC, component patterns
- **maintenance.md** — Docs upkeep, release triggers, file management

### Skills (`.claude/skills/`) — model per skill set in frontmatter → [docs/model-selection.md](docs/model-selection.md)
- **/git-commit** *(sonnet)* — Grouped Conventional Commit + push with confirmation
- **/release** *(sonnet)* — CHANGELOG notes, version bump, tag & push
- **/redraw-diagram** *(opus)* — Validate `docs/diagrams/architecture.json` against IPC/preload code and redraw the SVG/PNG

---

## Core Commands
- **Dev**: `npm run dev`
- **Test**: `npm test` (Vitest) · **Types**: `npm run typecheck` · **Doc links**: `npm run docs:check`
- **New migration**: `npm run db:migrate -- --name <description>` · **Reset dev DB**: `npm run db:reset`
- **Build installer**: `npm run build`

## Project Standards
- **Verbosity Control:** Do NOT summarize code changes or diffs in the chat window. A batch ends with the batch report (Workflow), which lists paths, not diffs. Propose a commit message and ask for confirmation only when a commit is requested.

## Simplify Rules
- Do NOT run `/simplify` automatically after responses
- Only use `/simplify` when explicitly requested by the user
- Only apply `/simplify` after real code changes (not plan files or documentation)
