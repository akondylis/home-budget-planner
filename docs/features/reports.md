# Reports & stats

**User's job:** "Where did our money go, and is it getting better?" Pick a period once; each tab answers one
question, and any row opens the transactions behind it. Starts from **Reports** in the sidebar (also `Ctrl+K`).

## UX

- **Header:** "Reports" with the context line (`01/01/2026 – 30/10/2026 • transfers left out`; Money minus debts says `property not included` instead). On the right:
  **PDF…** (preview first, as every printout) and **CSV for Excel…** (save dialog, then a banner with **Open**).
- **Toolbar**, one row (two in a narrow window), remembered while the app is open: period and **Compare with** on the
  left, the five reports on the right.
  - period picker (decided 2026-10-30): **This month · Last month · This year · Last 12 months · Last year · Custom**;
  - periods that include today end today, so a comparison always covers the same days;
  - **Custom** shows two date fields in the Settings format, with an inline error when the start is after the end;
  - **Compare with** *Nothing / Previous period / Same period last year*, on By category and By member only.
  - reports (decided 2026-10-30: one tab each): **By category · Month by month · By member · Balances**, and since 2026-12-31
    **Money minus debts**.
- **Summary card**, the report's answer first:

  | Report | First figure | Then |
  | --- | --- | --- |
  | By category | Total spending or income | Change · largest category (or group) and its share |
  | Month by month | Net | Income · Spending |
  | By member | Total spending | Change · largest share |
  | Balances | At the end | At the start · Change |
  | Money minus debts | Accounts − debts, with its change | In accounts · We owe · Owed to us (when there is some) |

  There is no "average month": with part of a year of data it would read too low.
- **Nothing to compare with** (the compared period adds up to 0): no change figure or column, on screen, in PDF and in
  CSV, and the summary says so.
- **By category:** **Spending | Income** and **Categories | Groups** in the list's heading; they stay when the list is
  empty, so there is a way back.
  - Ranked bars in one hue (`chart-expense`, or `chart-income` for income), the amount, the share, and the change
    (signed amount and %, an arrow, and the words for screen readers).
  - *No category* is its own row, with a warning icon.
  - The name opens the log on that category (a group means all its categories) and period.
- **Month by month:** grouped columns of in and out per month (legend, values on the last month, crosshair
  tooltip with net; arrow keys read each month and Enter opens it), then a table: month · in · out · net · rows.
  - A month below zero shows red with an icon and the word "overspent".
  - Over 24 months the chart and table group by quarter, and the title says so.
- **By member:** spending per *For* (each parent, or Household for none), with the member's colour dot beside the
  name (bars in one hue), share and change. The chevron shows the member's top 5 categories; the name opens the
  log on that member and period.
- **Balances:** the line of money in accounts at each month end from the day before the period (vouchers apart,
  the Projections line chart), then each account's start · end · change, a total row, and meal vouchers listed
  apart.
  - Archived accounts show only for a period they held money or moved in.
- **Money minus debts:** "Are we better off than before, counting what we owe?" The line at each month end (the tooltip
  gives its parts), then start · end · change for the accounts together, each debt and the total.
  - Debts are negative, so paying one off reads as a gain. Below zero is not red: with a mortgage it is normal.
  - It is not called net worth, because property (house, car) is not included (decided 2026-12-31).
  - No debts in the period: a banner says it equals Balances and offers **New debt**.
- **States:** spinner; nothing booked in the period → an empty card with **This year** / **Last 12 months**; load
  or export error → banner.

## Behaviour

- Transfers never count.
- **By category** uses the budget's rule: a refund lowers its category (`actualFromSum`).
- **Month by month** and **By member** count rows as the Overview does: money in > 0, money out < 0, categorised
  or not.
- **Previous period** is the same number of days just before. **Same period last year** is the same dates a
  year earlier (29 Feb → 28 Feb).
- **Balances** = opening balance + every row up to each month end, the same rule as an account's balance.
- **Money minus debts** = spendable accounts (as in Balances) − what is left on debts we owe + what is owed to us.
  Computed from rows and payments, never stored; at today it matches the [Debts page](debts.md).
  - It stops at today, even if the period ends later.
  - A past day counts only what had been paid by then: by the bank row's date, or the due date when marked by hand.
  - A statement balance counts from its own date; an archived debt until the day it was archived.
  - A debt begins a month before its first instalment (a personal one on its date), or when it was added if earlier.
    One added with "what is left today" therefore lowers the line on that day; a note names it.
  - The bank is taken to book card instalments one by one. If it books the whole purchase at once, the card's balance
    already holds it and it counts twice.
- **Drill-down:** the log gained a **date range** filter beside the month. It shows as `01/01/2026 –
  30/10/2026` with ✕ (back to this month), and a range and a month never apply together.
- **CSV:** UTF-8 with a BOM, `;` between cells, CRLF lines; amounts with no currency or grouping in the app's
  language (`1234,56` in Greek), so Excel opens it in either language (decided 2026-10-30, no new dependency).

## Code

| Path | Role |
| --- | --- |
| `src/shared/reports.ts` | Types, presets and ranges, `hasComparison`, `netFigures`, quarter grouping, ranking, shares, `csvMoney`, `toCsv` |
| `src/main/services/reports.ts` | `categoryReport`, `trendReport`, `memberReport`, `balanceReport`, `netReport` (with `debtBalancesAt` of `debts.ts`) |
| `src/main/services/pdf/pdf-export.ts` | `saveCsv`; `openSavedFile` opens a PDF or CSV |
| `src/main/services/transactions.ts` | Log filter `from`/`to` |
| `src/renderer/src/pages/ReportsScreen.tsx` | Page: header, exports, tabs, states |
| `src/renderer/src/components/reports/` | `PeriodBar` (the toolbar), `ReportSummary`, `ReportTabs` and `NetTab` (one component per tab), `BalanceTable` |
| `src/renderer/src/components/charts/` | `LineChart` (also Projections), `ColumnChart`, `BarList` |
| `src/renderer/src/lib/report-documents.ts` | A tab as tables → `ReportDocument` (PDF) or CSV |
| `src/renderer/src/lib/chart-scale.ts` | y-axis scale and month labels shared by the charts |
| `src/renderer/src/store/reports.ts` | Period, tab and toggles per session; load (latest answer wins) |

## IPC

| Channel | Args → result | Errors |
| --- | --- | --- |
| `report:categories` | `({ range, compare, direction: 'OUT' \| 'IN', level: 'CATEGORY' \| 'GROUP' })` → `CategoryReport` | `INVALID_INPUT` |
| `report:trend` | `({ range })` → `TrendReport` | `INVALID_INPUT` |
| `report:members` | `({ range, compare })` → `MemberReport` | `INVALID_INPUT` |
| `report:balances` | `({ range })` → `BalanceReport` | `INVALID_INPUT` |
| `report:net` | `({ range })` → `NetReport` | `INVALID_INPUT` |
| `report:saveCsv` | `(content, fileName, title)` → saved path or cancelled | `INVALID_INPUT`, `CSV_EXPORT_FAILED` |

## Tests

- `src/shared/reports.test.ts`: presets ending today, previous and last-year ranges, months, quarters, ranking,
  shares, CSV.
- `src/main/__tests__/report-services.test.ts`: refunds, transfers, no category, groups, income, comparisons,
  bad range, month buckets cut to the period, quarters, members with Household, balances with vouchers and an
  archived account, money minus debts against the Debts page, and the log's date range.
- `src/shared/debt.test.ts`: a debt's balance on a past day.
- `components/reports/reports.test.tsx`: the summary per report, nothing to compare with, the toggles on an empty list, money minus
  debts with and without debts.
- `lib/report-documents.test.ts`: a valid PDF document, no compared column without amounts, CSV decimals per language, member and quarter rows, file
  name.
- `lib/chart-scale.test.ts`: chart scale and labels.

**Later:** a real `.xlsx` export if CSV is not enough; a per-account balance chart.
