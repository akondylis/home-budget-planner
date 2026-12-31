# Home Budget — Feature Roadmap

As of 2026-12-31 · Andrew Kondylis

## Overview

The project starts from the Matchday shell (theme, UI kit, UX rules). The Matchday conveniences (palette, hover cards, tour, portable edition, PDF preview) have been ported.
The first domain slice has shipped: accounts and cards, categories, transactions with quick cash entry, and Alpha
Bank / Eurobank statement import (retired plan `in-the-app-i-quizzical-stroustrup`). **6 items** are queued
in Future, grouped by theme with one global priority (`#`); the order is a proposal to discuss. Four items wait on a
decision.

- **Users:** the parents of one household (Greek first, English available).
- **Rule:** every item gets its own plan with a UX section before work starts (see `docs/ux-review.md`).
- **Plans:** saved in `.claude/plans/`; a roadmap row names its plan file in *Depends on / plan*. Plans that touch
  this file include a `## Roadmap entry` section (see `docs/ux-review.md`). How plans end → `docs/plan-lifecycle.md`.
- **Model:** draft entities and open questions → [domain-model.md](domain-model.md).

## Done

Details live in the linked feature doc (`docs/features/`). Newest first.

| Shipped | Feature | Notes |
| --- | --- | --- |
| 2026-12-31 | Saving goals | Money set aside inside an account for a target, a bill that is not monthly, or with no target; what to add each month, what is free in each account, and an offer to take the money out once the bill is paid. Never counts as spending (decided 2026-12-31) · [saving goals](features/saving-goals.md) |
| 2026-12-31 | Money minus debts | A fifth report: money in accounts minus what is left on debts, plus money owed to the household, at each month end, with what changed per debt; PDF and CSV. Computed, nothing stored; property is left out for now (decided 2026-12-31) · [reports](features/reports.md) |
| 2026-12-31 | Backups & restore | A checked copy of the data on every quit (the newest 3, one a day for 14 days of use, one a month for 12 months), also to a second folder if chosen; **Back up now**; restore from the list or a file, with the current data kept first; a damaged data file is offered its newest backup at start; one window at a time. Local only, not encrypted (decided 2026-12-31) · [backups](features/backups.md) |
| 2026-12-31 | Budget year, calmer | Opens on the current month instead of January, a type's sums sit under the month names instead of a repeated row, and empty categories fold as in the month · [budget](features/budget.md) |
| 2026-12-31 | Reports & Settings | A summary card per report, one toolbar, no change column when there is nothing to compare; Settings with a section menu (decided 2026-12-31); archive icon, steady bill columns, the same button order on every account card. Income with no rows no longer hides the way back to spending · [reports](features/reports.md) |
| 2026-12-31 | Budget month, shorter | One table with a section per type, categories with no plan or transactions folded with their count, **All** or **Over the plan (n)**; the bills' suggestion shows its **Use** in Greek too, and **Show** opens a folded section · [budget](features/budget.md) |
| 2026-12-31 | Transactions, calmer | One toolbar with **Filters (n)** and removable chips, totals in the context line, spending in plain text and income in green with + (decided 2026-12-31), categories as quiet pickers, the entry form's buttons in one row in Greek too. An empty list under a "For" filter now says nothing matches · [transactions](features/transactions.md) |
| 2026-12-29 | Overview, answer first | **Where the money went** (biggest categories against their plan), **Needs attention** (over the plan, rows without a category, spending with no plan, likely subscriptions, setup steps left) and **Coming up**; **Add transaction** as the main button. A category with no plan is no longer called over the plan · [overview](features/overview.md) |
| 2026-12-26 | Keyboard, focus & design base | A changed form asks before it closes (Esc, ×, Cancel); a switch is one Tab stop with arrow keys; field hints and errors are read with their field; the page language follows the app. Sidebar grouped by question, one page width and period switcher, one summary card per page with its answer largest, «Πάγια» instead of a second meaning of «λογαριασμός» (decided 2026-12-26) · [design direction](design-direction.md) · [interaction patterns](interaction-patterns.md) |
| 2026-12-26 | Safe data updates & project rules | An update of the database is copied first, runs in one transaction per step and is undone if it fails, with a message in both languages; data saved by a newer version is refused, never changed. Guard tests (translations, IPC channels, UI kit), `npm run docs:check`, and Matchday's workflow, interaction and documentation rules adapted (decided 2026-12-26) · [architecture](architecture.md#build--development), [testing](testing-strategy.md) |
| 2026-11-01 | Cash CSV template | Cash accounts import too: **Download template** in the wizard (Date, Description, Expense, Income, Category; headers in the app language), filled in Excel and read back with no mapping; Expense/Income columns instead of a sign, and a Category name that matches starts selected (decided 2026-11-01) · [statement import](features/statement-import.md) |
| 2026-11-01 | Payment calendar | **Calendar** page with **Month \| List \| Year**: bills, subscriptions, instalments and expected pay days on their dates with paid, skipped and overdue marks, day and week totals still due; Mark as paid / Skip from any item; year tiles of money out vs in per month; week starts Monday or Sunday in Settings (Monday by default, decided 2026-11-01); **Export .ics** of the next 12 months for phone calendars (decided 2026-11-01) · [payment calendar](features/payment-calendar.md) |
| 2026-11-01 | Meal-card paste import | Up Hellas and Edenred have no export: on a meal card, **Import** takes the list copied from the issuer's page (or its saved `.mhtml` page) with a live "found" line; declined payments left out, top-ups in **Meal vouchers**, no transfer pairing; any import's row dated after today starts unticked (decided 2026-11-01) · [statement import](features/statement-import.md) |
| 2026-11-01 | More statement formats (part 2) | Viva Wallet (an HTML table saved as `.xls`) and Eurobank's reserved card payments read with no mapping; **IBAN** on current and savings accounts, so money out to an own account's IBAN starts as a transfer and any other IBAN stays an expense (decided 2026-10-31); **pending** card payments imported and replaced by the booked row (decided 2026-10-31); a debit card's own file stops with a message, its payments being on the account statement (decided 2026-11-01); Alpha account header and rounded reference fixed from a real export · [statement import](features/statement-import.md) |
| 2026-10-30 | More statement formats (part 1) | Piraeus (account, Excel) and Revolut (account and its cards, CSV) read with no column mapping, layouts taken from real exports (banks picked 2026-10-30: Piraeus, NBG, Revolut); Excel `.xlsx` read with no new dependency, for any bank through the mapping step (Piraeus offers no CSV, decided 2026-10-30); Revolut keeps completed rows only, takes fees off the amount and marks other currencies unreadable. NBG, Piraeus card and the Alpha/Eurobank real-file check stay in #13 · [statement import](features/statement-import.md) |
| 2026-10-30 | Reports & stats | Reports page with one period bar (presets that end today + custom; compare with the previous period or the same period last year, decided 2026-10-30) and four tabs: by category (spending or income, categories or groups, ranked with share and change), month by month (in, out, net; quarters past 24 months), by member, balances over time; every row opens the log on that period (new date-range filter); PDF and CSV for Excel, no new dependency (decided 2026-10-30) · [reports](features/reports.md) |
| 2026-10-30 | Projections | Month-end balance for the next 6, 12 or 24 months (12 by default, decided 2026-10-30) from today's money (vouchers apart), bills, instalments and income rules on their dates and the budget plan (the larger of plan and bills per category; a month with no plan repeats this month's, so a one-off never spreads, decided 2026-10-30); lowest point and the month it goes below €0 with **Open budget**; chart + month table with each month's categories · [projections](features/projections.md) |
| 2026-10-30 | Yearly budget | **Month \| Year** on the Budget page: 12-month plan grid edited in place with what was spent and over marks per month, fills for empty months (from a month's plan, the bills or one amount; never overwrite, decided 2026-10-30); **vs last year** compares actual spending over the same dates (decided 2026-10-30); printable landscape sheet. Pay-period budgeting moved to #20 (decided 2026-10-30) · [budget](features/budget.md) |
| 2026-10-30 | Debts & loans | Bank loans with interest (monthly schedule, interest before payment) and interest-free card instalments (decided 2026-10-30), plus money owed by or to relatives (both ways, decided 2026-10-30); what is left, payoff date and schedule; instalments are bill rules, so imported rows tick them off and the bell says **Instalment due** (decided 2026-10-30); balance from a statement, extra payments; **Snowball / Avalanche** plan with an extra monthly amount · [debts & loans](features/debts.md) |
| 2026-10-30 | Notifications | Sidebar bell for bills due and overdue (remind N days before, household-wide in Settings or per bill, decided 2026-10-30), income not come in, planned categories over budget, rows to categorise and accounts not imported for 30 days; one click to **Mark as paid**, **Open budget**, **Categorise** or **Import**; Windows toasts for what is due today or late while the app is open, on/off in Settings (decided 2026-10-30). Instalment due added with Debts & loans · [notifications](features/notifications.md) |
| 2026-10-30 | Subscriptions & bills | Weekly, monthly, yearly and every-N rules (quarterly, every 2 weeks) for bills, subscriptions and income; a typed or imported row that matches marks the date paid on its own, **Mark as paid** picks a row or adds a cash one, **Skip** for a missed one (no auto-created rows, decided 2026-10-30); fixed costs per month; yearly charges offered as a monthly plan line in the budget with Carry over (decided 2026-10-30); **Track it** turns a subscription hint into a rule; fills the Overview's **Upcoming bills** · [subscriptions & bills](features/subscriptions-bills.md) |
| 2026-10-30 | Overview (live) | The start page from real data: tiles for income and spending this month (transfers left out), **Left to spend** from the budget with its meter (or **No plan yet**), and money in accounts (meal vouchers apart). Each tile opens its detail. Banners name the categories over the plan and the rows to categorise; the setup checklist ticks itself and hides once done; **Upcoming bills** filled by #7 · [overview](features/overview.md) |
| 2026-10-29 | Banks as an editable list | Add a bank (Revolut, Piraeus, NBG…) from the account form's **+ New bank…** or Settings › **Banks** (rename, reorder, archive) with no code change; common Greek banks and the meal-card issuers listed from the start; grouping and filters on Accounts follow the list and its order, **No bank** last; existing accounts keep their bank (decided 2026-10-29) · [banks](features/banks.md) |
| 2026-10-28 | Meal-voucher cards | Edenred and Up Hellas cards as their own account kind: top-up = income in **Meal vouchers**, food = ordinary expense, so the budget shows what the family really eats; balance marked **Food only** and kept beside the accounts total; never a transfer source, never imported; overspending warns, never blocks (decided 2026-10-28) · [meal vouchers](features/meal-vouchers.md) |
| 2026-10-28 | Accounts: group by & filters | Group the account cards by bank, holder or type, each group with its subtotal; filter by type, bank and holder (a parent's card counts as theirs); grouping remembered per PC, filters per session · [accounts](features/accounts.md) |
| 2026-10-28 | Back/forward & shortcuts | Same as Matchday: mouse back/forward buttons, `Alt+←`/`Alt+→` and title-bar arrows through the pages visited; `?`/`F1` cheat-sheet; `Ctrl+P` prints the page on screen (or the monthly worksheet) · [command palette & shortcuts](features/command-palette.md) |
| 2026-10-28 | Monthly budget | Plan per category (groups sum), income planned per category; inline amounts that save on their own; copy last month's plan or last month's spending into empty lines; budget vs actual with meters; **Left to budget** (zero-based) and **Left to spend**; per-category **Carry over** of unspent money only (plan level, income, rollover and editing decided 2026-10-28); banners for rows to categorise and unplanned spending; printable sheet filled from the plan · [budget](features/budget.md) |
| 2026-10-28 | Category management | Categories page off Transactions (and Settings, `Ctrl+K`): rename, reorder, move between groups, merge (the merged one is archived, decided 2026-10-28), archive/restore, delete when unused, counts per category, **Show transactions**; **Merchant rules** tab to search, add, edit and delete rules · [categories](features/categories.md) |
| 2026-10-28 | Account holders & cards | Each account has a holder (a parent or Joint), shown on its card; cards per account (debit cards, main and supplementary credit cards) with last 4 digits and holder, edited in the account form and saved in one go. The holder is shown only, never a default "For" (decided 2026-10-27) · [accounts](features/accounts.md) |
| 2026-10-27 | Members | Parents only ("children included?" answered 2026-10-27), name and colour, in Settings → Household (now Parents); "who is using the app" chip in the sidebar (per PC, `Ctrl+K`) stamps who entered each row and import; transactions carry **For** (a parent or Household) with a payee default, a log filter and bulk **Set "For"…** · [members](features/members.md) |
| 2026-10-27 | Statement import | Alpha Bank and Eurobank CSV (accounts and cards; "which banks first?" answered 2026-10-26). Wizard: account + file, column mapping once per account for unknown files, review with status chips. Never doubles a row (fingerprint with in-file occurrence, hand-entered twin → **Link**, transfer pairing, ATM → Cash); merchant rules learned with "Always put X in Y?"; undo; past imports; statement balance checked against the app. Bank presets read the column layouts of the household's earlier converter (2026-10-27); a real file of each type still to be tried · [statement import](features/statement-import.md) |
| 2026-10-26 | Transactions & categories | Log with month/account/type/category filters and a **To categorise** inbox; entry form (expense, income, transfer; amount first, smart defaults, **Add & new**, `Ctrl+N`); six category types (income, bills, subscriptions, spending, debt, savings) with a Greek starter set. Added 2026-10-27: dates typed in the Settings format, rule prompt in the log, "looks like a subscription" hints · [transactions](features/transactions.md) |
| 2026-10-26 | Accounts & cards | Quick setup of the usual five (Alpha and Eurobank account and card, Cash) with balances; balance per account (a card's debt is negative); cash as an account; archive instead of delete · [accounts](features/accounts.md) |
| 2026-10-26 | Docs, roadmap & diagram conventions | One doc per feature in `docs/features/` (template, 150-line rule, overflow to `docs/details/` since 2026-12-26); roadmap rows name their plan; `/redraw-diagram` draws the architecture + IPC diagram, checked against the code · [features](features/README.md) |
| 2026-10-26 | PDF export with preview | Page-size preview of exactly what will print, sheet language ΕΛ/EN, **Export PDF** then **Open**; first report: a printable monthly budget worksheet (Overview, `Ctrl+K`); Greek fonts embedded · [pdf export](features/pdf-export.md) |
| 2026-10-26 | Portable USB edition | `HomeBudget-Portable-{version}.zip`: data in `HomeBudget-data/` next to the exe, USB-safe SQLite (`DELETE` + `FULL`), startup copy (newest 5), clear error on a read-only stick, **Portable** badge · [portable](features/portable.md) |
| 2026-10-26 | App tour | Spotlight walk through every sidebar area and `Ctrl+K`; runs once on first launch, replay from Settings or `Ctrl+K` · [app tour](features/app-tour.md) |
| 2026-10-26 | Hover cards | Generic `HoverCard` in the UI kit; collapsed sidebar shows each page and what is coming, the Portable badge shows the data folder · [hover cards](features/hover-cards.md) |
| 2026-10-26 | Command palette & shortcuts | `Ctrl+K` over pages and commands (worksheet, tour, theme, language, sidebar, zoom); ignores accents and script; one shortcut table · [command palette](features/command-palette.md) |
| 2026-10-26 | Project foundation | Electron + React + Prisma/SQLite skeleton; Matchday theme (light/dark/system), UI kit, sidebar shell; ΕΛ/EN; money helpers (`formatMoney`/`parseMoney`, integer cents); Overview with setup steps; Settings (theme, sidebar, language, date format, data folder) |

## Future

Sizes: S ≈ ½ day, M ≈ 1–2 days, L > 2 days. *New* marks items added after 2026-10-26.

### Planning & reminders

| # | Feature | Size | What it does | Depends on / plan | Open |
| --- | --- | --- | --- | --- | --- |
| 20 | Pay-period budgeting *(new)* | M–L | Months that start on pay day (e.g. the 25th) for the budget, carry, Overview and notifications | Yearly budget | Which day; per household or per income? |

### Insight & data

| # | Feature | Size | What it does | Depends on / plan | Open |
| --- | --- | --- | --- | --- | --- |
| 18 | Net worth with property | S–M | House, car and other things owned, with a value updated by hand, added to Money minus debts | Money minus debts (2026-12-31) | Wanted in a later release? |
| 19 | Card matching *(new)* | S | Read the last 4 digits in statement text and mark which card (and so which parent) paid | Account holders & cards; Statement import | Do Alpha/Eurobank files show the card number? |
| 13 | More statement formats (rest) | S | Alpha and Eurobank **credit-card** exports (check the sign flip), an Alpha row with cents (decimal mark), a Viva pending row (no post date?), Revolut pending rows; NBG account and card presets; a "where to download" line per bank in the wizard | Parts 1–2 (2026-10-30, 2026-11-01); plans `.claude/plans/compiled-swimming-adleman.md`, `.claude/plans/snappy-snuggling-cupcake.md` | Real files of those exports; each bank's menu path; does the household bank with NBG? |
| 16 | Direct printing *(new)* | S | **Print** button in the PDF preview: silent print to the default printer (Matchday's `pdf-to-printer`) | PDF export with preview | Needed, or is Open → print enough? |
| 25 | Goals on Overview and in the bell *(new)* | S | What is left to add this month on Overview; a reminder when a goal's bill is paid or its date is near; marking a bank transfer as money for a goal | Saving goals (2026-12-31) | Which of the three are wanted? |

## Needs a decision

Not queued until the open questions are answered.

| Item | Question | Where |
| --- | --- | --- |
| Multi-PC / multi-user (L) | Do both parents use the same PC, or each their own (and phones)? Options: **(a)** one PC, desktop only; **(b)** database in a shared cloud folder (simple, but two people must never have it open at once); **(c)** small sync server or hosted web version with login (Matchday's "web version" discussion: `window.api` behind a transport adapter, same services). Services are kept transport-agnostic now so (c) stays possible | [domain-model.md](domain-model.md) (question 1) |
| Bank connectivity | Manual + statement import only, or open-banking (PSD2) sync later? Sync needs a provider, consent renewal every 90 days and a server | [domain-model.md](domain-model.md) (question 2) |
| Checks on GitHub (CI) | Run tests and type checks on GitHub for every push, as Matchday does, or keep them local? The repo's code goes there already; no household data is involved | [testing-strategy.md](testing-strategy.md) |
| Privacy between members | Can a parent keep accounts private? Needs members as users (PIN/password) | [domain-model.md](domain-model.md) (question 5) |

## Last

Nothing yet.

## Dropped

| Item | Why |
| --- | --- |
| Card limit, statement day, due day | Not needed for now (2026-10-27); Notifications (#8) shipped without them, a card-due provider can be added later |
