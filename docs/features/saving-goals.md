# Saving goals

**User's job:** "Are we on track for the holidays, and how much do we put aside this month?" The page also says how much
of each account is really free. It opens from **Saving goals** in the sidebar, `Ctrl+K` "New saving goal", or the
"set aside" line of an account card.

Money is **set aside inside an account** (decided 2026-12-31): several goals can share one account, amounts are added and
taken out by hand, and nothing moves at the bank.

## UX

- **Header:** title, one line, **New goal** (the one primary action).
- **Summary:** **Set aside** first and largest, **To add this month** ("€358 of €1,195 done"), **Free** in the same accounts.
- **Banner** for each account that holds less than its goals, with what to do about it.
- **Cards:** nearest date first, then no date, then ongoing. Each has the name, account and date, what is saved of the
  target, a meter, "Add €84 more this month • 6 months left" or "This month's share is in", and **Add money**. Badges:
  *Reached*, *Date passed*, *Bill paid*, *Choose another account / bill*. Archived goals fold away.
- **Form:** what it is for comes first (**A target · A bill · Ongoing**), then only that kind's fields, with a live
  "€134 a month for 6 months". A new goal starts in the account that already holds goals, else in a savings account.
  *A bill* is off, with the reason, when no bill fits.
- **Detail:** figures, what to do when the bill is paid, the history (each entry can be removed), **Add money** (primary),
  **Take money out**, and Edit and Archive under **⋮**. It opens after a create.
- **Money dialog:** starts with what is left of this month's share and shows what is free. More than that warns and can
  still be saved.
- **Account card:** "€1,800 set aside · €1,200 free", only when the account holds goals.
- **States:** no account → **Go to Accounts**; no goals → what the page does and **New goal**; error → banner with a retry.

## Behaviour

- **Not spending** (decided 2026-12-31): no transaction is made, so the budget, reports, projections and Money minus debts
  never change. The spending counts once, when the thing is paid. A goal does not fill the *Actual* of a Savings category.
- **Saved** = the sum of the goal's entries, never below 0 (`GOAL_NOT_ENOUGH`), also when an old entry is removed.
  Entries are dated today or earlier.
- **Free** = balance − what the account's active goals hold. It can go below 0: a statement may not be imported yet.
- **Accounts:** current, savings and cash. Cards are debt and meal vouchers buy only food.
- **This month's share** = what was missing when the month began ÷ the months left (this one included, the target's month
  not, at least 1), rounded up to whole euros. Adding money does not change it; taking money out does.
- **For a bill:** only bills due less often than monthly, never a debt's instalments. The amount and date are those of
  the first unpaid due date since the goal was made; a skipped one is passed over.
- **Bill paid** (matched or by hand): the goal offers to **take out** what the bank row says, or the bill's amount when
  there is no row, never more than is saved. **Keep the money** is for a bill paid with other money. Either is stored with
  that due date, so it is asked once. Only money set aside by the day of the payment is offered.
- **Carry over** in the [budget](budget.md) can build up for the same bill: that is the plan, the goal is where the money
  sits. The form says so when the bill's category carries over.
- **Archiving** makes the money count as free again; restoring sets it aside again. Goals are never deleted.
- A goal whose account or bill is archived stays, and asks for another one.

## Code

| Path | Role |
| --- | --- |
| `src/shared/goals.ts` | Types, the month's share, status, which accounts and bills fit, order |
| `src/main/services/goals.ts` | Goals and entries, bill state, free per account |
| `src/main/ipc/goal.ts` | `goal:*` handlers |
| `src/renderer/src/lib/goals.ts` | Form draft, live amount, page totals |
| `src/renderer/src/store/goals.ts` | Data and the open dialog |
| `src/renderer/src/pages/GoalsScreen.tsx`, `components/goals/` | Page, `GoalCard`, `GoalForm`, `GoalDetail`, `GoalMoneyDialog` |

## IPC

| Channel | Args → result | Errors |
| --- | --- | --- |
| `goal:list` | — → `GoalOverview` (goals, accounts, bills that fit) | — |
| `goal:get` | `id` → `GoalDetail` | `INVALID_INPUT`, `GOAL_NOT_FOUND` |
| `goal:create` / `goal:update` | (`id`,) `GoalInput` → id / — | `INVALID_INPUT`, `ACCOUNT_NOT_FOUND`, `GOAL_ACCOUNT_KIND`, `RULE_NOT_FOUND`, `GOAL_BILL_NOT_ALLOWED`, `GOAL_NOT_FOUND` |
| `goal:setArchived` | `id, archived` → — | `INVALID_INPUT`, `GOAL_NOT_FOUND` |
| `goal:addEntry` | `GoalEntryInput` → — | `INVALID_INPUT`, `INVALID_AMOUNT`, `INVALID_DATE`, `GOAL_NOT_FOUND`, `GOAL_NOT_ENOUGH`, `GOAL_BILL_DONE`, `MEMBER_NOT_FOUND` |
| `goal:removeEntry` | `id` → — | `INVALID_INPUT`, `GOAL_NOT_FOUND`, `GOAL_NOT_ENOUGH` |

## Tests

- `src/shared/goals.test.ts`: the month's share (steady while adding, after a withdrawal, date passed, reached), status, months, bills that fit.
- `src/main/__tests__/goal-services.test.ts`: shared accounts and archived goals, below zero refused with nothing written,
  account and bill kinds, a bill paid by a row or by hand, kept, skipped and archived, and that budget, Overview,
  projection and Money minus debts stay the same.
- `src/renderer/src/lib/goals.test.ts`, `components/goals/goals.test.tsx`, `components/accounts/AccountCard.test.tsx`: form, totals, card states, account line.

**Later:** goals on Overview and in the bell (roadmap #25).
