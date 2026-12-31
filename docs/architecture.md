# System Architecture

## Process Architecture

![How a user action travels renderer → preload → main → data](diagrams/architecture.svg)

Generated from `diagrams/architecture.json` by `/redraw-diagram`, which checks every channel against the code.

**Rule**: Never import Prisma, better-sqlite3 or fs in the renderer.

## IPC Pattern

```ts
// Renderer: window.api.setLanguage('en')
// Preload:  setLanguage: l => ipcRenderer.invoke('settings:setLanguage', l)
// Main:     ipcMain.handle('settings:setLanguage', (_e, l) => setLanguage(l))   // service call only
```

Errors are thrown as code strings (e.g. `'INVALID_LANGUAGE'`) and mapped to `error.*` i18n keys in the renderer.

**Transport-agnostic services.** Handlers only unpack arguments and call a service in `src/main/services/`. Services
take plain data and return plain data (no `event`, no `BrowserWindow`). If the app later needs several PCs or a web
version (see roadmap, *Needs a decision*), the same services can sit behind an HTTP or sync layer and `window.api`
behind a transport adapter, without rewriting business logic.

## Project Structure

```
src/main/
  index.ts                   Window, single window, startup (portable check → staged restore → damage check → migrations → settings → handlers), backup and clean shutdown
  user-data.ts               Portable edition: marker detection, data folder next to the exe
  ipc/                       One file per domain: account, backup, budget, calendar, category, debt, goal, import, institution, member, notifications, overview, pdf, projection, recurring, report, rule, settings, subscription, transaction, window
  services/                  Business logic (one file per domain, plus import/ and pdf/)
  services/pdf/              report-pdf.ts (ReportDocument → PDF, pdf-lib), pdf-export.ts (save dialog), pdf-text.ts
  db/                        migrate.ts (start-up) → migration-runner.ts (pure core), startup-backup.ts (copies), backup-files.ts + restore.ts + startup-recovery.ts (backups), reset-guard.ts, prisma.ts, db-path.ts, pragmas.ts (journal mode)
src/shared/                  Pure code used by both processes
  money.ts                   formatMoney / parseMoney / sumMoney (integer cents)
  date-format.ts             formatDate / formatDateTime in the chosen format
  report-document.ts         Printable report model (zod), shared by the PDF and its on-screen preview
  budget.ts                  Budget types and maths (actual, carry, left to budget / to spend)
  recurrence.ts              Bills: due dates, monthly equivalent, status, matching rows to due dates
  search-normalise.ts        Greek → Latin, accent-free text for search
src/preload/index.ts         contextBridge → window.api
src/renderer/
  index.html
  src/
    App.tsx                  Shell: TitleBar + Sidebar + routed view, zoom, shell shortcuts
    assets/theme.css         Colour tokens (light + .dark), shell CSS
    assets/index.css         Component classes (.btn-*, .badge-*, .amount-*, .card, .input-field …)
    components/ui/           Design-system primitives (see UI Primitives)
    components/shell/        TitleBar, Sidebar, icons
    hooks/                   useThemeSync, useSidebarResize
    lib/                     nav-items, ui-actions, transitions, date-format, ipc-errors
    pages/                   OverviewScreen (live month: tiles, banners, setup, upcoming bills), RecurringScreen, SettingsScreen (section menu, `lib/settings-sections.ts`; sections in `components/settings/`), PlannedScreen (placeholder for unbuilt areas)
    store/ui.ts              Theme, sidebar, folded cards, tour seen (persisted); palette, tour step (session)
    i18n/                    el.json, en.json
prisma/
  schema.prisma              SQLite schema
  migrations/                SQL applied at startup
```

## Navigation

Sidebar (`NAV_GROUPS` in `lib/nav-items.ts`): **Overview**; *This month*: Transactions, Budget; *Payments*:
Subscriptions & bills, Calendar, Debts & loans; *Our picture*: Accounts & cards, Saving goals, Projections, Reports; footer:
**Settings**. Why these groups → [design-direction.md](design-direction.md). Default view: `overview`. Areas not built yet render
`PlannedScreen` with a one-line description of what they will do.

## Theme & Shell

- Frameless window; the renderer draws a 36px `TitleBar` (drag region) and Windows keeps native caption buttons via
  `titleBarOverlay`, recoloured on theme change (`ipc/window.ts`).
- Theme: Light / Dark / System (`store/ui.ts`), applied as `.dark` on `<html>` before first paint (`main.tsx`) and
  kept in sync with `nativeTheme`. Colour changes fade (`theme-anim`), sidebar side swaps use a view transition.
- Sidebar: resizable (drag, arrows, double-click resets), collapsible to icons (`Ctrl+\`, hover cards name each
  item), left or right (`Ctrl+Shift+\`). Zoom: `Ctrl +`, `Ctrl −`, `Ctrl 0` and the titlebar control.
- Shortcuts live in one table (`hooks/useShortcuts.ts`); `Ctrl+K` opens the command palette
  ([features/command-palette.md](features/command-palette.md)); a spotlight tour runs once
  ([features/app-tour.md](features/app-tour.md)).

## UI Primitives

`src/renderer/src/components/ui/` is the single source for shared UI; pages compose it and never hand-roll button,
badge or modal styles.
- **Styles** live only in `assets/index.css`; colours are tokens in `assets/theme.css`
  (`--c-success|danger|warning|neutral|info-{bg,fg}`, `--c-surface-hover`, `--c-surface-input`,
  `--c-chart-income|expense`) and flip under `.dark`.
- **Components**: `Button` (primary/secondary/ghost/danger/success/warning/finalize, `loading`), `IconButton`,
  `Badge`/`StatusBadge` (payment status)/`DraftBadge`, `Money`, `SummaryCard`, `Toolbar`, `PeriodSwitcher`,
  `Modal` (Escape, focus trap), `ConfirmDialog`, `DiscardDialog` (through `hooks/useCloseGuard.ts`),
  `Field`/`Input`/`Select`/`Textarea`, `PageHeader`, `ListCard`/`ListHeader`/`ListRow`/`RowTitle`/`MetaLine`/`SortHeader`,
  `TABLE_ROW`, `TableScroller` (fixed layout, `stickyHead`)/`TruncCell`, `CollapsibleCard`, `CopyButton`, `Pagination`, `Segmented`, `Popover`, `SelectMenu`,
  `MultiSelectDropdown`, `FilterPopoverButton`/`FilterChip`/`ActiveFilterPills`, `Banner` (`warning` amber with accent edge for open steps,
  `success`, `info`, `danger` red with accent edge for failed actions; `title`/`actions` block layout), `Spinner`.
  Inline field errors stay under the field (`Field error`). Popover hooks: `usePopoverEscape` (one Escape stack),
  `autofocusTarget`, `useHighlightIntoView` (scrolls the list only, via `lib/scroll.ts`).
- **Layering**: sticky headers `z-10`; dropdowns, popovers and modals `z-50` (floating panels portal to `<body>`);
  toast `z-[60]`. Rows are 48px (`h-12`); controls 36px (`h-9`). **Zoom**: the app zoom is CSS `zoom` on the
  content wrapper, so portaled panels (Popover, HoverCard, CopyButton bubble, ContextMenu anchor) carry the anchor's
  zoom (`lib/zoom.ts` `effectiveZoom`/`toZoomedBox`) and match the page they open from.

## Internationalization (i18n)

- Every visible string uses `t('key')`; Greek (`el`) is the default and fallback, English (`en`) the alternative.
- The language is stored in `AppSettings.language` (and `localStorage` for the first paint); changing it also switches
  date month names and the money format (`el-GR`: `1.234,56 €`, `en`: `€1,234.56`).

## Build & Development

```bash
npm run dev          # Electron + Vite HMR
npm run typecheck    # main + renderer
npm test             # Vitest
npm run build        # → dist/HomeBudget-Setup-<version>.exe + dist/HomeBudget-Portable-<version>.zip
```

**Database**: SQLite at `%APPDATA%\home-budget-planner\home-budget.db` (portable: `HomeBudget-data/` next to the exe,
see [features/portable.md](features/portable.md)), migrated at startup by `src/main/db/migrate.ts`: one transaction per
migration, after a copy to `backups/`; a failure is undone and explained in a dialog (rules → `.claude/rules/database.md` › Migrations).
Backups on quit and restore → [features/backups.md](features/backups.md).
**Node.js**: 22.14+ required.
