# Design Direction

How Home Budget looks and is organised (approved 2026-12-26). [design-principles.md](design-principles.md) says what the
user should experience, [interaction-patterns.md](interaction-patterns.md) how controls act; this doc fixes the
grouping, the page layout, the sizes and the words, so new screens match without a discussion.

## 1. Places, grouped by question

The sidebar follows the household's questions, not the data model (`NAV_GROUPS` in `lib/nav-items.ts`):

| Group | Places | Question |
| --- | --- | --- |
| *(no heading)* | Overview | How are we doing? |
| This month · Ο μήνας | Transactions, Budget | What came in and out, and what is left? |
| Payments · Πληρωμές | Subscriptions & bills, Calendar, Debts & loans | What is due, and when? |
| Our picture · Η εικόνα μας | Accounts & cards, Projections, Reports | What do we have, and where is it going? |

- A new page joins a group; it does not start one. The app tour walks the places in the same order (tested).
- Collapsed, a thin line replaces each heading. In a short window the places scroll and the foot stays in reach.
- The title bar holds only what is used often (search, theme, zoom). Swapping the sidebar's side is in Settings,
  `Ctrl+K` and `Ctrl+Shift+\`.

## 2. Page layout, top to bottom

1. **`PageHeader`**: title, one context line, at most one primary button.
2. **`Toolbar`**: period on the left, filters in the middle, view (Month · Year) on the right.
3. **`SummaryCard`**: two to four figures in one card. The first answers the page's question and is drawn largest.
4. **Banners**, most urgent first, then the content.

- Every page is `.page` (1152px), so titles do not move while navigating; the Budget year grid may be wider. Reading
  and form pages (Settings, Categories) keep a `max-w-3xl` column on the same left edge.
- Months and years move only through `PeriodSwitcher` (`MonthSwitcher`, `YearSwitcher`).

| Page | First figure |
| --- | --- |
| Overview, Budget | Left to spend |
| Subscriptions & bills | Due in the next 30 days |
| Debts & loans | We owe |
| Projections | Balance at the end of the period |

## 3. Sizes

| Class | Size | For |
| --- | --- | --- |
| `.figure-lead` | 32px | The page's answer, once per page |
| `.page-title` · `.figure` | 20px | Page title · supporting figures |
| `.dialog-title` | 18px | Dialog title |
| `.section-title` | 16px | Card and section titles |
| `text-sm` | 14px | Body, rows, controls |
| `text-xs` | 12px | Labels, hints, meta |

No other text sizes, and never a size by hand for these roles.

## 4. Words

One word, one meaning. In Greek «λογαριασμός» alone means a **bank account**:

| Concept | Greek | English |
| --- | --- | --- |
| Bank account | Λογαριασμός | Account |
| Recurring rule and its page | Πάγια, πάγια πληρωμή | Bill, Subscriptions & bills |
| Something due on a date | Πληρωμή | Payment |
| Category type for utilities and rent | Λογαριασμοί σπιτιού | Bills |

The starting category group is **Λογαριασμοί σπιτιού** for new households; an existing household's group keeps the
name it has, because category names are the household's own data.

## Status

Applied to the shell, the page frame and the summary cards. Transactions still uses `StatTile`; its page, and the
content of Overview, Budget, Reports and Settings, are proposed in the [roadmap](roadmap.md) (#23).
