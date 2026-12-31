# Backups & restore

**User's job:** know that the household's data survives a mistake or a broken disk, and go back to an earlier day
without looking for files. It starts in Settings › **Data** (also `Ctrl+K` "Backups").

Everything stays on the PC and its drives, and the copies are **not encrypted** (decided 2026-12-31).

## UX

- **Answer first:** "Last one: 31/12/2026 18:40", then **Back up now** (primary). Nothing needs to be set up.
- **Second folder:** optional, e.g. on an external drive. Until one is chosen, a hint says the backups are on the same
  disk as the data. Choosing one writes a copy there at once. When it is away, an amber line says so and the copies
  next to the data go on.
- **List:** date, kind (Automatic, Yours, Before a restore, At start, Before an update), size, **Restore…**. The 5 newest
  show, the rest under **All (n)**. **Restore from a file…** takes any Home Budget database.
- **Restore** asks first: transactions in the backup and now, what will be missing, that the current data is kept, and
  that the app restarts. Afterwards the app opens on this card with the outcome.
- **Failure:** a red banner with the cause here, and **The backup failed** in the [bell](notifications.md).
- **Damaged data file at start:** a bilingual dialog offers the newest backup that opens, or **Quit**. The data left
  behind by a restore is offered only when nothing else opens, and the dialog says so.
- The Greek texts say «αντίγραφο ασφαλείας», because «αντίγραφο» alone is a bank statement in this app.

## Behaviour

| Kind | File name | Made | Kept |
| --- | --- | --- | --- |
| Automatic | `auto-<time>.db` | On quit; at the next start if the app did not close normally; right after a restore; when a second folder is chosen | The newest 3, one a day for the last 14 days of use, one a month for 12 months |
| Yours | `manual-<time>.db` | **Back up now** | Until the user deletes it |
| Before a restore | `pre-restore-<time>.db` | On the start that applies a restore | Newest 3 |
| At start | `startup-<time>.db` | [Portable edition](portable.md) only | Newest 5 |
| Before an update | `pre-migrate-<time>.db` | Before a data update | Newest 3 |

- They live in `backups/` next to the database. Automatic ones and the user's own also go to the second folder.
- **Writing:** `VACUUM INTO` a `.tmp` file (changes still in the WAL are included), `quick_check`, rename, and only then
  prune. A failed or damaged copy never costs a good one. Files with any other name are never touched.
- The second folder is never created: a missing one is an unplugged drive. The bell mentions it after 7 days. One that
  does not answer within 3 seconds (an offline network folder) counts as away, so the app stays usable.
- **Restore:** the file is copied and checked (sound, a Home Budget database, not from a newer version), left as
  `restore-staged.db`, and swapped in on the next start before anything opens the database. An older one is then brought up
  to date by the normal migrations. If a step fails, the migrations included, the original file is put back and the app
  opens with it.
- **Any source works:** a read-only backup gives a writable copy, and a write cut off in the picked file (its `-journal`)
  is undone in the copy. The source is never changed. If the listed copy is damaged or gone, the same one in the other
  folder is used. A full disk or a file in use is told as such, not as a damaged backup.
- When the current data can't be copied first (damaged file, full disk), the replaced file itself stays in the data folder
  as `home-budget.replaced-<time>.db`. A file found damaged at start is always kept this way, even when it could be copied.
- **Settings are in `backup-settings.json`** next to the database, not in it, so a restore does not bring old ones back.
  A file that can't be read for a moment is left alone, never replaced by defaults; what can't be saved is remembered
  until the app closes.
- **One window at a time:** opening the app again brings the first window forward, or starts it again once the last
  backup is written (`requestSingleInstanceLock`). Two copies on the same data could swap the file under each other.

**Limits**
- Theme, zoom and other per-PC preferences (localStorage) are not included.
- While the second folder is a network folder that is offline, the closed app stays in the background until Windows gives
  up on it (about 20 seconds). The copy next to the data is already made; opening the app again waits for that.
- Two households, or an installed and a portable copy, should not share a second folder: the keep rule counts them as one.
- With `npm run dev`, a restore restarts Electron without the dev server; start it again by hand.

## Code

| Path | Role |
| --- | --- |
| `src/main/db/backup-files.ts` | Names, keep rule, write, check, stage (no Electron) |
| `src/main/db/restore.ts` | Staged restore: put in line, apply, undo on failure (`migrateAfterRestore`) |
| `src/main/db/startup-recovery.ts` | Damaged file at start |
| `src/main/services/backups.ts` | Session copies, overview, second folder, restore, bell provider |
| `src/main/services/backup-state.ts` | `backup-settings.json` |
| `src/main/index.ts` | Order at start and quit, single window |
| `src/renderer/src/components/settings/BackupSettings.tsx`, `lib/backups.ts` | The card |

## IPC

The renderer sends ids, never paths. Ids: `local:<file>`, `extra:<file>`, `file:<uuid>` (picked).

| Channel | Args → result | Errors |
| --- | --- | --- |
| `backup:list` | — → `BackupOverview` | — |
| `backup:create` | — → — | `BACKUP_WRITE_FAILED`, `BACKUP_SOURCE_DAMAGED` |
| `backup:chooseFolder` | `title` → `boolean` | `BACKUP_SAME_FOLDER`, `BACKUP_FOLDER_NOT_WRITABLE`, as create |
| `backup:clearFolder` | — → — | — |
| `backup:openFolder` | `local \| extra` → — | `INVALID_INPUT`, `BACKUP_FOLDER_MISSING` |
| `backup:pickFile` | `{ title, filterName }` → `PickedBackup \| null` | — |
| `backup:preview` | `id` → `BackupPreview` | `BACKUP_NOT_FOUND`, `BACKUP_UNREADABLE`, `BACKUP_CHECK_FAILED`, `BACKUP_NOT_HOME_BUDGET`, `BACKUP_NEWER_THAN_APP` |
| `backup:restore` | `id` → — (restarts) | as preview |

## Tests

`src/main/__tests__/backup-files.test.ts` (keep rule, WAL, damaged and read-only files, cut-off writes, staging, swap and undo),
`backup-services.test.ts` (sessions, second folder, locked settings, full disk, ids, recovery at start, bell), `src/renderer/src/lib/backups.test.ts`.
