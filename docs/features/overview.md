# Overview

**User's job:** open the app and see in five seconds how this month is going and the one thing that needs the
parents next. It is the default page (**Overview** in the sidebar, `Ctrl+K`) and always shows the current month.

## UX

- **Header:** "Overview", the month and the days left in it, **Add transaction** (the one primary button; disabled with
  the reason until there is an account) and a **More** menu with **Print worksheet** (the blank monthly sheet).
- **Summary** (one card; stacked on narrow windows, one row from `lg`). **Left to spend** comes first and is drawn
  largest. Each figure is a button that opens where its number comes from:
  - **Income this month**: every income row, categorised or not. The hint shows "Expected €x" when the budget plans
    income. Opens the log on this month.
  - **Spent this month**: every expense row. Opens the log on this month.
  - **Left to spend**: from the budget (available − spent), with the budget's meter and "Over the plan by €x" in red
    text. Without a plan it reads **No plan yet · Plan this month →** instead of a made-up 0. Opens **Budget** on
    this month.
  - **In accounts**: the sum of the active accounts that can pay for anything (credit cards count as debt). The
    meal-voucher balance is shown beside it as "+ €x meal vouchers" (food only, not in the total). Opens
    **Accounts & cards**.
- **Where the money went:** the six biggest outgoing categories of the month, then "and N more categories" with their
  sum (opens [Reports](reports.md)). A row opens the log on that category and month. With a plan, the bar and the text
  measure against it ("of €260", "Over by €x" in red, "no plan" without a bar); in a month with no plan they show the
  share of spending. No spending yet offers **Import transactions**.
- **Needs attention**, most urgent first; each row opens the place that settles it, and "All in order" shows when
  nothing waits:
  - **Over the plan**: names the two categories furthest over, then "and N more". Opens Budget.
  - **Without a category**: this month's rows outside the budget. Opens the log on them.
  - **Spending with no plan**: count and amount. Opens Budget.
  - **Charges that look like subscriptions**: opens Subscriptions & bills, where they are reviewed.
  - **Setup steps left**: opens the next one.
- **Coming up:** overdue bills and those due in the next 14 days, oldest first (5 rows, then "and N more"), each
  with its relative date, signed amount and status; rows and **See all** open **Subscriptions & bills**. Without
  bills it offers **Add a bill**. See [subscriptions & bills](subscriptions-bills.md).
- **First run:** until there is a parent and an account, the four-step checklist (members, accounts, categories,
  budget, ticked from real data) takes the place of *Where the money went*. After that, what is left is one row in
  *Needs attention*. The categories step ticks once the household has created a category of its own: the starter
  list is written in one go on first run, so anything created more than a minute after the first category counts
  (`countOwnCategories()`, the meal-voucher category the app adds to older databases left out).
- **States:** "…" in place of the figures while loading. A load error shows a warning banner with **Try again**. The page
  reloads after every write (the ledger store's `revision`), so a transaction saved with `Ctrl+N` updates it at once.

## Behaviour

- Income and Spent are cash flow: every row of the month, with transfers between own accounts left out. They can
  differ from the budget's actuals, which count only categorised rows.
- Left to spend and the over-budget list come from `getBudgetMonth` unchanged, so the Overview and Budget always
  agree. Only **planned** outgoing categories with
  `leftCents < 0` count as over, as in the notifications; spending with no plan is its own row.
- *Where the money went* uses the budget's actuals (refunds lower them, rows with no category are left out), so its sum
  can differ from **Spent this month**.
- Meal-voucher cards are never in the spendable total (`isSpendable`). Archived accounts are left out.
- The Budget step counts as done when this month or last month has a plan.

## Code

| Path | Role |
| --- | --- |
| `src/main/services/overview.ts` | `getOverview(month)`: the budget month, the month's income and spending, unpaid bills |
| `src/main/ipc/overview.ts` | `overview:get` handler |
| `src/shared/overview.ts` | `OverviewMonth`, `spendingByCategory`, `overBudgetCategories`, `accountTotals` |
| `src/renderer/src/pages/OverviewScreen.tsx` | Page: loading, layout, where each row leads |
| `src/renderer/src/lib/overview.ts` | `attentionList` (what waits, in order), setup steps |
| `src/renderer/src/components/overview/UpcomingBillsCard.tsx` | *Coming up* card |
| `src/renderer/src/components/overview/OverviewTiles.tsx` | The summary card, each figure a button |
| `src/renderer/src/components/overview/` | also `SpendingCard`, `AttentionCard`, `SetupCard` |

## IPC

| Channel | Args → result | Errors |
| --- | --- | --- |
| `overview:get` | `month: 'yyyy-MM'` → `OverviewMonth` | `INVALID_INPUT` |

## Tests

- `src/shared/overview.test.ts`: spending order, over-budget order, no plan is not over, income ignored, account totals (vouchers apart, archived out).
- `src/renderer/src/lib/overview.test.ts`: order of what waits, a month with no plan, the next setup step.
- `src/main/__tests__/overview-services.test.ts`: uncategorised rows counted, transfers left out, an empty month is 0; own categories counted, the starter list and the voucher category left out
  and not −0, the plan comes along, and a bad month is rejected.
