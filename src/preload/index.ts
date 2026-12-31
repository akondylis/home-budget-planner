import { contextBridge, ipcRenderer, webFrame } from 'electron'

// The renderer's only door to main. Channels are 'domain:action'; every method
// here has a matching type in src/renderer/src/env.d.ts.
contextBridge.exposeInMainWorld('api', {
  // ── Settings ────────────────────────────────────────────────────────────────
  getSettings:   ()              => ipcRenderer.invoke('settings:get'),
  setLanguage:   (l: string)     => ipcRenderer.invoke('settings:setLanguage', l),
  setDateFormat: (f: string)     => ipcRenderer.invoke('settings:setDateFormat', f),
  getAppInfo:    ()              => ipcRenderer.invoke('settings:appInfo'),
  openDataDir:   ()              => ipcRenderer.invoke('settings:openDataDir'),
  setNotificationSettings: (input: unknown) => ipcRenderer.invoke('settings:setNotifications', input),
  setWeekStart:  (day: number)   => ipcRenderer.invoke('settings:setWeekStart', day),

  // ── Members ─────────────────────────────────────────────────────────────────
  listMembers:       (opts?: unknown)                 => ipcRenderer.invoke('member:list', opts),
  createMember:      (input: unknown)                 => ipcRenderer.invoke('member:create', input),
  updateMember:      (id: string, input: unknown)     => ipcRenderer.invoke('member:update', id, input),
  archiveMember:     (id: string, archived?: boolean) => ipcRenderer.invoke('member:archive', id, archived),

  // ── Banks ───────────────────────────────────────────────────────────────────
  listInstitutions:   (opts?: unknown)                 => ipcRenderer.invoke('institution:list', opts),
  createInstitution:  (input: unknown)                 => ipcRenderer.invoke('institution:create', input),
  updateInstitution:  (id: string, input: unknown)     => ipcRenderer.invoke('institution:update', id, input),
  archiveInstitution: (id: string, archived?: boolean) => ipcRenderer.invoke('institution:archive', id, archived),
  moveInstitution:    (id: string, direction: string)  => ipcRenderer.invoke('institution:move', id, direction),

  // ── Accounts ────────────────────────────────────────────────────────────────
  listAccounts:      (opts?: unknown)                 => ipcRenderer.invoke('account:list', opts),
  createAccount:     (input: unknown)                 => ipcRenderer.invoke('account:create', input),
  createAccounts:    (inputs: unknown)                => ipcRenderer.invoke('account:createMany', inputs),
  updateAccount:     (id: string, input: unknown)     => ipcRenderer.invoke('account:update', id, input),
  archiveAccount:    (id: string, archived?: boolean) => ipcRenderer.invoke('account:archive', id, archived),

  // ── Categories ──────────────────────────────────────────────────────────────
  listCategories:    ()                               => ipcRenderer.invoke('category:list'),
  createCategory:    (input: unknown)                 => ipcRenderer.invoke('category:create', input),
  updateCategory:    (id: string, input: unknown)     => ipcRenderer.invoke('category:update', id, input),
  archiveCategory:   (id: string, archived?: boolean) => ipcRenderer.invoke('category:archive', id, archived),
  manageCategories:  ()                               => ipcRenderer.invoke('category:manage'),
  moveCategory:      (id: string, parentId: string)   => ipcRenderer.invoke('category:move', id, parentId),
  reorderCategories: (parentId: string | null, orderedIds: string[]) => ipcRenderer.invoke('category:reorder', parentId, orderedIds),
  mergeCategory:     (sourceId: string, targetId: string) => ipcRenderer.invoke('category:merge', sourceId, targetId),
  deleteCategory:    (id: string)                     => ipcRenderer.invoke('category:delete', id),
  setCarryOver:      (id: string, carryOver: boolean) => ipcRenderer.invoke('category:setCarryOver', id, carryOver),

  // ── Transactions ────────────────────────────────────────────────────────────
  listTransactions:  (filter: unknown)                => ipcRenderer.invoke('transaction:list', filter),
  listPayees:        ()                               => ipcRenderer.invoke('transaction:payees'),
  createTransaction: (input: unknown)                 => ipcRenderer.invoke('transaction:create', input),
  updateTransaction: (id: string, input: unknown)     => ipcRenderer.invoke('transaction:update', id, input),
  setCategory:       (ids: string[], categoryId: string | null) => ipcRenderer.invoke('transaction:setCategory', ids, categoryId),
  setMember:         (ids: string[], memberId: string | null)   => ipcRenderer.invoke('transaction:setMember', ids, memberId),
  setPayee:          (ids: string[], payee: string | null)      => ipcRenderer.invoke('transaction:setPayee', ids, payee),
  createTransfer:    (input: unknown)                 => ipcRenderer.invoke('transaction:createTransfer', input),
  updateTransfer:    (transferId: string, input: unknown) => ipcRenderer.invoke('transaction:updateTransfer', transferId, input),
  linkTransfer:      (idA: string, idB: string)       => ipcRenderer.invoke('transaction:linkTransfer', idA, idB),
  makeTransfer:      (ids: string[], otherAccountId: string) => ipcRenderer.invoke('transaction:makeTransfer', ids, otherAccountId),
  deleteTransaction: (id: string)                     => ipcRenderer.invoke('transaction:delete', id),

  // ── Statement import ────────────────────────────────────────────────────────
  pickStatement:     (labels: unknown)                => ipcRenderer.invoke('import:pickFile', labels),
  previewImport:     (accountId: string, fileId: string, mapping?: unknown) => ipcRenderer.invoke('import:preview', accountId, fileId, mapping),
  previewImportText: (accountId: string, text: string) => ipcRenderer.invoke('import:previewText', accountId, text),
  commitImport:      (input: unknown)                 => ipcRenderer.invoke('import:commit', input),
  listImports:       (accountId?: string)             => ipcRenderer.invoke('import:history', accountId),
  undoImport:        (batchId: string)                => ipcRenderer.invoke('import:undo', batchId),

  // ── Category rules ──────────────────────────────────────────────────────────
  listRules:         ()                               => ipcRenderer.invoke('rule:list'),
  createRule:        (input: unknown)                 => ipcRenderer.invoke('rule:create', input),
  updateRule:        (id: string, input: unknown)     => ipcRenderer.invoke('rule:update', id, input),
  deleteRule:        (id: string)                     => ipcRenderer.invoke('rule:delete', id),

  // ── Subscriptions ───────────────────────────────────────────────────────────
  subscriptionHints: ()                               => ipcRenderer.invoke('subscription:hints'),

  // ── Budget ──────────────────────────────────────────────────────────────────
  getBudget:         (month: string)                  => ipcRenderer.invoke('budget:get', month),
  setPlanned:        (month: string, categoryId: string, plannedCents: number) => ipcRenderer.invoke('budget:setPlanned', month, categoryId, plannedCents),
  copyBudget:        (input: unknown)                 => ipcRenderer.invoke('budget:copy', input),
  clearBudget:       (month: string)                  => ipcRenderer.invoke('budget:clear', month),
  getBudgetYear:     (year: number)                   => ipcRenderer.invoke('budget:getYear', year),
  fillBudgetYear:    (input: unknown)                 => ipcRenderer.invoke('budget:fillYear', input),

  // ── Recurring (subscriptions & bills) ───────────────────────────────────────
  listBills:         ()                               => ipcRenderer.invoke('recurring:list'),
  createBill:        (input: unknown)                 => ipcRenderer.invoke('recurring:create', input),
  updateBill:        (id: string, input: unknown)     => ipcRenderer.invoke('recurring:update', id, input),
  setBillArchived:   (id: string, archived: boolean)  => ipcRenderer.invoke('recurring:setArchived', id, archived),
  billOccurrences:   (range: unknown)                 => ipcRenderer.invoke('recurring:occurrences', range),
  billCandidates:    (input: unknown)                 => ipcRenderer.invoke('recurring:candidates', input),
  countBillMatches:  (input: unknown)                 => ipcRenderer.invoke('recurring:countMatches', input),
  markBillPaid:      (input: unknown)                 => ipcRenderer.invoke('recurring:markPaid', input),
  payBillInCash:     (input: unknown)                 => ipcRenderer.invoke('recurring:payInCash', input),
  skipBill:          (input: unknown)                 => ipcRenderer.invoke('recurring:skip', input),
  unmarkBill:        (input: unknown)                 => ipcRenderer.invoke('recurring:unmark', input),

  // ── Debts & loans ───────────────────────────────────────────────────────────
  listDebts:             ()                               => ipcRenderer.invoke('debt:list'),
  getDebt:               (id: string)                     => ipcRenderer.invoke('debt:get', id),
  createDebt:            (input: unknown)                 => ipcRenderer.invoke('debt:create', input),
  updateDebt:            (id: string, input: unknown)     => ipcRenderer.invoke('debt:update', id, input),
  setDebtBalance:        (input: unknown)                 => ipcRenderer.invoke('debt:setBalance', input),
  setDebtArchived:       (id: string, archived: boolean)  => ipcRenderer.invoke('debt:setArchived', id, archived),
  debtPaymentCandidates: (id: string)                     => ipcRenderer.invoke('debt:paymentCandidates', id),
  linkDebtPayment:       (input: unknown)                 => ipcRenderer.invoke('debt:linkPayment', input),
  unlinkDebtPayment:     (transactionId: string)          => ipcRenderer.invoke('debt:unlinkPayment', transactionId),
  recordDebtCash:        (input: unknown)                 => ipcRenderer.invoke('debt:recordCash', input),

  // ── Saving goals ────────────────────────────────────────────────────────────
  listGoals:             ()                               => ipcRenderer.invoke('goal:list'),
  getGoal:               (id: string)                     => ipcRenderer.invoke('goal:get', id),
  createGoal:            (input: unknown)                 => ipcRenderer.invoke('goal:create', input),
  updateGoal:            (id: string, input: unknown)     => ipcRenderer.invoke('goal:update', id, input),
  setGoalArchived:       (id: string, archived: boolean)  => ipcRenderer.invoke('goal:setArchived', id, archived),
  addGoalEntry:          (input: unknown)                 => ipcRenderer.invoke('goal:addEntry', input),
  removeGoalEntry:       (id: string)                     => ipcRenderer.invoke('goal:removeEntry', id),

  // ── Overview ────────────────────────────────────────────────────────────────
  getOverview:       (month: string)                  => ipcRenderer.invoke('overview:get', month),
  getProjection:     (months: number)                 => ipcRenderer.invoke('projection:get', months),
  reportCategories:  (input: unknown)                 => ipcRenderer.invoke('report:categories', input),
  reportTrend:       (input: unknown)                 => ipcRenderer.invoke('report:trend', input),
  reportMembers:     (input: unknown)                 => ipcRenderer.invoke('report:members', input),
  reportBalances:    (input: unknown)                 => ipcRenderer.invoke('report:balances', input),
  reportNet:         (input: unknown)                 => ipcRenderer.invoke('report:net', input),
  saveCsv:           (content: string, fileName: string, title: string) => ipcRenderer.invoke('report:saveCsv', content, fileName, title),

  // ── Notifications ───────────────────────────────────────────────────────────
  listNotifications:        ()               => ipcRenderer.invoke('notification:list'),
  markNotificationsRead:    (keys: string[]) => ipcRenderer.invoke('notification:markRead', keys),
  markAllNotificationsRead: ()               => ipcRenderer.invoke('notification:markAllRead'),
  dismissNotification:      (key: string)    => ipcRenderer.invoke('notification:dismiss', key),
  dismissAllNotifications:  ()               => ipcRenderer.invoke('notification:dismissAll'),
  // A Windows toast was clicked: open the bell (key null = the summary toast)
  onNotificationOpen: (cb: (key: string | null) => void) => {
    const listener = (_e: unknown, key: string | null) => cb(key)
    ipcRenderer.on('notification:open', listener)
    return () => { ipcRenderer.removeListener('notification:open', listener) }
  },

  // ── PDF ─────────────────────────────────────────────────────────────────────
  exportPdf:     (report: unknown, fileName: string, dialogTitle: string) => ipcRenderer.invoke('pdf:export', report, fileName, dialogTitle),
  openFile:      (filePath: string) => ipcRenderer.invoke('shell:openFile', filePath),

  // ── Calendar ────────────────────────────────────────────────────────────────
  exportCalendarIcs: (entries: unknown, calendarName: string, fileName: string, dialogTitle: string) =>
    ipcRenderer.invoke('calendar:exportIcs', entries, calendarName, fileName, dialogTitle),

  // ── Backups ─────────────────────────────────────────────────────────────────
  listBackups:        ()                => ipcRenderer.invoke('backup:list'),
  createBackup:       ()                => ipcRenderer.invoke('backup:create'),
  chooseBackupFolder: (title: string)   => ipcRenderer.invoke('backup:chooseFolder', title),
  clearBackupFolder:  ()                => ipcRenderer.invoke('backup:clearFolder'),
  openBackupFolder:   (place: string)   => ipcRenderer.invoke('backup:openFolder', place),
  pickBackupFile:     (labels: unknown) => ipcRenderer.invoke('backup:pickFile', labels),
  previewBackup:      (id: string)      => ipcRenderer.invoke('backup:preview', id),
  restoreBackup:      (id: string)      => ipcRenderer.invoke('backup:restore', id),

  // ── Window ──────────────────────────────────────────────────────────────────
  setTheme:      (mode: string)  => ipcRenderer.invoke('window:setTheme', mode),

  zoom: {
    setFactor: (factor: number) => webFrame.setZoomFactor(factor),
    getFactor: () => webFrame.getZoomFactor(),
  },
})
