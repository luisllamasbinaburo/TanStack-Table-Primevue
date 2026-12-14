import { nextTick, ref, toRaw, type Ref } from 'vue'
import type { Row } from '@tanstack/vue-table'
import type {
  DataGridCellEdit,
  DataGridCellPosition,
  DataGridColumn,
  DataGridEditContext,
  DataGridPendingEdit,
  DataGridProps,
  DataGridI18n,
} from '../types'

type DataGridEditingEmit<TData extends object> = {
  (event: 'update:data', rows: TData[]): void
  (event: 'cell-edit', payload: DataGridCellEdit<TData>): void
  (event: 'edit-save', payload: { rows: TData[]; changes: DataGridPendingEdit<TData>[] }): void
  (event: 'edit-revert'): void
}

export interface UseDataGridEditingOptions<TData extends object> {
  i18n: Readonly<Ref<DataGridI18n>>
  localData: Ref<TData[]>
  editableColumnIds: Ref<Set<string>>
  grouping: Ref<string[]>
  editMode: Ref<'buffered' | 'immediate'>

  pendingEdits: Readonly<Ref<Map<string, DataGridPendingEdit<TData>>>>
  pendingEditList: Readonly<Ref<DataGridPendingEdit<TData>[]>>
  hasPendingEdits: Readonly<Ref<boolean>>
  isSavingEdits: Ref<boolean>
  saveError: Ref<string>
  replacePendingEdits: (edits: Map<string, DataGridPendingEdit<TData>>) => void
  clearPendingEdits: () => void
  removePendingEdit: (key: string) => void

  getColumnConfig: (columnId: string) => DataGridColumn<TData> | undefined
  getColumnRawValue: (row: TData, column: DataGridColumn<TData>) => unknown
  setColumnRawValue: (row: TData, column: DataGridColumn<TData>, value: unknown) => TData
  isReadonlyCell: (row: Row<TData>, columnId: string) => boolean
  resolveAccessFlag: (
    flag: boolean | ((ctx: { column: DataGridColumn<TData>; row?: TData; value: unknown }) => boolean) | undefined,
    column: DataGridColumn<TData>,
    row: TData | undefined,
    value: unknown
  ) => boolean | undefined
  editorOptionSets: Ref<Record<string, string[]>>

  findLocalDataIndex: (rowId: string) => number
  cloneRows: (rows: readonly TData[]) => TData[]

  cellKey: (rowId: string, columnId: string) => string
  syncTanStackRowSelection: (rows: Set<string>) => void
  focusGrid: () => void
  moveFromCell: (source: DataGridCellPosition, rowDelta: number, columnDelta: number, extend: boolean) => void

  emit: DataGridEditingEmit<TData>
  props: Pick<DataGridProps<TData>, 'saveChanges' | 'validateEdit'>

  selectedRows: Ref<Set<string>>
  selectedCells: Ref<Set<string>>
  anchorCell: Ref<DataGridCellPosition | null>
  focusCell: Ref<DataGridCellPosition | null>
  editorInput: Ref<HTMLInputElement | null>
}

export function useDataGridEditing<TData extends object>(
  options: UseDataGridEditingOptions<TData>
) {
  const {
    i18n, localData, editableColumnIds, grouping, editMode,
    pendingEdits, pendingEditList, hasPendingEdits, isSavingEdits, saveError,
    replacePendingEdits, clearPendingEdits, removePendingEdit,
    getColumnConfig, getColumnRawValue, setColumnRawValue, isReadonlyCell,
    resolveAccessFlag, editorOptionSets,
    findLocalDataIndex, cloneRows,
    cellKey, syncTanStackRowSelection, focusGrid, moveFromCell,
    emit, props,
    selectedRows, selectedCells, anchorCell, focusCell, editorInput,
  } = options

  const editingCell = ref<DataGridCellPosition | null>(null)
  /** Ultimo array emitido con `update:data`; cuando vuelve por v-model no hay que reiniciar la rejilla. */
  let emittedData: readonly TData[] | null = null

  function emitData(rows: TData[]) {
    emittedData = rows
    emit('update:data', rows)
  }

  function isEmittedData(rows: readonly TData[]) {
    return emittedData !== null && toRaw(rows) === emittedData
  }

  const editDraft = ref('')
  const editError = ref('')
  const editValidationPending = ref(false)

  function canEditCell(row: Row<TData>, columnId: string) {
    const column = getColumnConfig(columnId)
    if (!column) return false

    const editable = resolveAccessFlag(column.editable, column, row.original, row.getValue(columnId))

    return !!editable
      && editableColumnIds.value.has(columnId)
      && !isReadonlyCell(row, columnId)
      && !row.getIsGrouped()
      && !grouping.value.includes(columnId)
  }

  function getRawEditValue(row: Row<TData>, columnId: string) {
    const change = pendingEdits.value.get(cellKey(row.id, columnId))
    const value = change ? change.value : row.getValue(columnId)
    return value == null ? '' : String(value)
  }

  function startCellEdit(row: Row<TData>, columnId: string) {
    if (editValidationPending.value || !canEditCell(row, columnId)) return

    editingCell.value = { rowId: row.id, columnId }
    editDraft.value = getRawEditValue(row, columnId)
    editError.value = ''
    selectedRows.value = new Set()
    selectedCells.value = new Set([cellKey(row.id, columnId)])
    anchorCell.value = { rowId: row.id, columnId }
    focusCell.value = { rowId: row.id, columnId }
    syncTanStackRowSelection(selectedRows.value)

    nextTick(() => {
      editorInput.value?.focus()
      editorInput.value?.select()
    })
  }

  function cancelEdit() {
    editingCell.value = null
    editDraft.value = ''
    editError.value = ''
    editValidationPending.value = false
    nextTick(focusGrid)
  }

  function parseEditValue(columnId: string, rawValue: string, row: TData, rowId: string, previousValue: unknown) {
    const value = String(rawValue ?? '').trim()
    const column = getColumnConfig(columnId)

    if (!column) return value

    if (column.parseEditValue) {
      return column.parseEditValue({ column, rawValue, row, rowId, previousValue } as DataGridEditContext<TData>)
    }

    const columnOptions = editorOptionSets.value[columnId] ?? []
    if (column.strictOptions && columnOptions.length && !columnOptions.includes(value)) {
      throw new Error(i18n.value.invalidOption)
    }

    if (column.type === 'currency' || column.type === 'number') {
      if (!value) return null
      const parsed = Number(value.replace(',', '.'))
      if (!Number.isFinite(parsed)) throw new Error(i18n.value.invalidNumber)
      return parsed
    }

    if (column.type === 'date' || column.editor === 'date') {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || Number.isNaN(new Date(value).getTime())) {
        throw new Error(i18n.value.invalidDate)
      }
      return value
    }

    return value
  }

  async function validateEditValue(
    column: DataGridColumn<TData>,
    row: TData,
    rowId: string,
    value: unknown,
    previousValue: unknown
  ) {
    const context = { column, row, rowId, value, previousValue }
    const columnResult = await column.validateEditValue?.(context)
    if (typeof columnResult === 'string' && columnResult.trim()) throw new Error(columnResult)

    const gridResult = await props.validateEdit?.(context)
    if (typeof gridResult === 'string' && gridResult.trim()) throw new Error(gridResult)
  }

  // Keep the submitted snapshot separate from edits made while awaiting the server.
  let saving = new Map<string, DataGridPendingEdit<TData>>()

  function reconcilePendingEdits() {
    saveError.value = ''
    const next = new Map(pendingEdits.value)
    for (const change of pendingEditList.value) {
      const row = localData.value[findLocalDataIndex(change.rowId)]
      const column = getColumnConfig(change.columnId)
      if (!row || !column) {
        saveError.value = i18n.value.editConflict
        continue
      }
      const current = getColumnRawValue(row, column)
      if (saving.has(change.key)) continue
      if (Object.is(current, change.value)) {
        next.delete(change.key)
      } else if (!Object.is(current, change.previousValue)) {
        saveError.value = i18n.value.editConflict
      } else {
        next.set(change.key, { ...change, row, nextRow: setColumnRawValue(row, column, change.value) })
      }
    }
    replacePendingEdits(next)
    return !saveError.value
  }

  async function applyValues(inputs: Array<DataGridCellPosition & { value: unknown }>, parse: boolean, validate = true) {
    const originalRows = localData.value
    const originalEdits = pendingEdits.value
    const pending = editMode.value === 'buffered'
    const staged = new Map<number, TData>()
    const changes: DataGridPendingEdit<TData>[] = []

    for (const { rowId, columnId, value } of inputs) {
      const index = findLocalDataIndex(rowId)
      const row = staged.get(index) ?? originalRows[index]
      if (!row) throw new Error(i18n.value.missingRow)
      const column = getColumnConfig(columnId)
      if (!column) throw new Error(i18n.value.missingColumn)
      const key = cellKey(rowId, columnId)
      const previousValue = getColumnRawValue(row, column)
      const next = parse ? parseEditValue(columnId, String(value), row, rowId, previousValue) : value
      if (validate) await validateEditValue(column, row, rowId, next, previousValue)
      const nextRow = setColumnRawValue(row, column, next)
      staged.set(index, nextRow)
      changes.push({ key, rowId, columnId, value: next, previousValue, row, nextRow, pending })
    }

    // Validation can yield to a refresh or a second edit. Never apply stale indices.
    if (originalRows !== localData.value || originalEdits !== pendingEdits.value) {
      throw new Error(i18n.value.editConflict)
    }
    if (pending) {
      const next = new Map(originalEdits)
      for (const change of changes) {
        if (!saving.has(change.key) && Object.is(change.value, change.previousValue)) next.delete(change.key)
        else next.set(change.key, change)
      }
      replacePendingEdits(next)
    } else {
      const rows = originalRows.slice()
      staged.forEach((row, index) => { rows[index] = row })
      localData.value = rows
      emitData(cloneRows(rows))
    }
    for (const change of changes) emit('cell-edit', change)
    return changes
  }

  async function updateCellValue(rowId: string, columnId: string, value: unknown, validate = true) {
    return (await applyValues([{ rowId, columnId, value }], false, validate))[0]
  }

  async function pasteCells(inputs: Array<DataGridCellPosition & { value: string }>) {
    if (!inputs.length) return
    saveError.value = ''
    try {
      await applyValues(inputs, true)
    } catch (error) {
      saveError.value = error instanceof Error ? error.message : i18n.value.invalidValue
    }
  }

  function getCellValueUpdater(rowId: string, columnId: string) {
    return (nextValue: unknown) => updateCellValue(rowId, columnId, nextValue)
  }

  async function commitEdit(moveAfterCommit?: 'next' | 'prev' | 'down') {
    if (!editingCell.value || editValidationPending.value) return
    const committedCell = editingCell.value
    try {
      editValidationPending.value = true
      await applyValues([{ ...committedCell, value: editDraft.value }], true)
      if (editingCell.value !== committedCell) return
      editingCell.value = null
      editDraft.value = ''
      editError.value = ''
      editValidationPending.value = false
      nextTick(() => {
        focusGrid()
        if (moveAfterCommit === 'next') moveFromCell(committedCell, 0, 1, false)
        if (moveAfterCommit === 'prev') moveFromCell(committedCell, 0, -1, false)
        if (moveAfterCommit === 'down') moveFromCell(committedCell, 1, 0, false)
      })
    } catch (error) {
      editValidationPending.value = false
      editError.value = error instanceof Error ? error.message : i18n.value.invalidValue
    }
  }

  async function savePendingChanges() {
    if (!hasPendingEdits.value || isSavingEdits.value) return

    isSavingEdits.value = true
    saveError.value = ''

    try {
      if (!reconcilePendingEdits() || !hasPendingEdits.value) return
      const base = localData.value
      const rows = cloneRows(base)
      const changes = pendingEditList.value.slice()
      saving = new Map(pendingEdits.value)
      for (const change of changes) {
        const index = findLocalDataIndex(change.rowId)
        const column = getColumnConfig(change.columnId)!
        rows[index] = setColumnRawValue(rows[index], column, change.value)
      }
      await props.saveChanges?.({ rows, changes })
      saving.clear()
      // Merge confirmed values into the latest rows by ID. A refresh may have
      // reordered rows or changed unrelated fields while the request was pending.
      const refreshed = localData.value !== base
      const merged = refreshed ? cloneRows(localData.value) : rows
      const remaining = new Map(pendingEdits.value)
      for (const submitted of changes) {
        const latest = remaining.get(submitted.key)
        if (refreshed) {
          const index = findLocalDataIndex(submitted.rowId)
          const row = merged[index]
          const column = getColumnConfig(submitted.columnId)
          if (!row || !column) continue
          const current = getColumnRawValue(row, column)
          if (!Object.is(current, submitted.previousValue) && !Object.is(current, submitted.value)) continue
          merged[index] = setColumnRawValue(row, column, submitted.value)
        }
        if (!latest || Object.is(latest.value, submitted.value)) remaining.delete(submitted.key)
        else remaining.set(latest.key, { ...latest, previousValue: submitted.value })
      }
      replacePendingEdits(remaining)
      localData.value = cloneRows(merged)
      reconcilePendingEdits()
      emitData(merged)
      emit('edit-save', { rows: merged, changes })
    } catch (error) {
      saveError.value = error instanceof Error ? error.message : i18n.value.saveFailed
    } finally {
      saving.clear()
      isSavingEdits.value = false
    }
  }

  function revertPendingChanges() {
    if (!hasPendingEdits.value || isSavingEdits.value) return
    clearPendingEdits()
    cancelEdit()
    emit('edit-revert')
  }

  function revertCellEdit(rowId: string, columnId: string) {
    const key = cellKey(rowId, columnId)
    if (!pendingEdits.value.has(key) || saving.has(key)) return

    removePendingEdit(key)
    saveError.value = ''

    if (editingCell.value?.rowId === rowId && editingCell.value.columnId === columnId) {
      cancelEdit()
    }
  }

  return {
    editingCell,
    editDraft,
    editError,
    editValidationPending,
    canEditCell,
    startCellEdit,
    cancelEdit,
    commitEdit,
    updateCellValue,
    getCellValueUpdater,
    savePendingChanges,
    revertPendingChanges,
    revertCellEdit,
    isEmittedData,
    reconcilePendingEdits,
    pasteCells,
  }
}
