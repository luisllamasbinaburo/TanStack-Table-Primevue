import { nextTick, ref, toRaw, type Ref } from 'vue'
import type { Row } from '@tanstack/vue-table'
import type {
  DataGridCellEdit,
  DataGridCellPosition,
  DataGridColumn,
  DataGridEditContext,
  DataGridPendingEdit,
  DataGridProps,
} from '../types'

type DataGridEditingEmit<TData extends object> = {
  (event: 'update:data', rows: TData[]): void
  (event: 'cell-edit', payload: DataGridCellEdit<TData>): void
  (event: 'edit-save', payload: { rows: TData[]; changes: DataGridPendingEdit<TData>[] }): void
  (event: 'edit-revert'): void
}

export interface UseDataGridEditingOptions<TData extends object> {
  sourceData: Readonly<Ref<readonly TData[]>>
  localData: Ref<TData[]>
  editableColumnIds: Ref<Set<string>>
  grouping: Ref<string[]>
  editMode: Ref<'buffered' | 'immediate'>

  pendingEdits: Readonly<Ref<Map<string, DataGridPendingEdit<TData>>>>
  pendingEditList: Readonly<Ref<DataGridPendingEdit<TData>[]>>
  hasPendingEdits: Readonly<Ref<boolean>>
  isSavingEdits: Ref<boolean>
  saveError: Ref<string>
  setPendingEdit: (edit: DataGridPendingEdit<TData>) => void
  clearPendingEdits: () => void
  removePendingEdit: (key: string) => void
  hasPendingEdit: (key: string) => boolean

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

  sourceRowIdIndex: Ref<Map<string, number>>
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
    sourceData, localData, editableColumnIds, grouping, editMode,
    pendingEdits, pendingEditList, hasPendingEdits, isSavingEdits, saveError,
    setPendingEdit, clearPendingEdits, removePendingEdit, hasPendingEdit,
    getColumnConfig, getColumnRawValue, setColumnRawValue, isReadonlyCell,
    resolveAccessFlag, editorOptionSets,
    sourceRowIdIndex, findLocalDataIndex, cloneRows,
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
    const value = pendingEdits.value.get(cellKey(row.id, columnId))?.value ?? row.getValue(columnId)
    return value == null ? '' : String(value)
  }

  function startCellEdit(row: Row<TData>, columnId: string) {
    if (!canEditCell(row, columnId)) return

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
      throw new Error('Valor no permitido')
    }

    if (column.type === 'currency' || column.type === 'number') {
      const parsed = Number(value.replace(',', '.'))
      if (!Number.isFinite(parsed)) throw new Error('Número inválido')
      return parsed
    }

    if (column.type === 'date' || column.editor === 'date') {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || Number.isNaN(new Date(value).getTime())) {
        throw new Error('Fecha YYYY-MM-DD')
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

  function getOriginalValueForEdit(rowId: string, column: DataGridColumn<TData>, fallback: unknown) {
    const currentKey = cellKey(rowId, column.id)
    const pending = pendingEdits.value.get(currentKey)
    if (pending) return pending.previousValue

    const originalIndex = sourceRowIdIndex.value.get(rowId) ?? -1
    if (originalIndex < 0) return fallback

    return getColumnRawValue(sourceData.value[originalIndex], column)
  }

  async function updateCellValue(rowId: string, columnId: string, nextValue: unknown, validate = true) {
    const dataIndex = findLocalDataIndex(rowId)
    if (dataIndex < 0) throw new Error('Fila no encontrada')

    const column = getColumnConfig(columnId)
    if (!column) throw new Error('Columna no encontrada')

    const row = localData.value[dataIndex]
    const previousValue = getOriginalValueForEdit(rowId, column, getColumnRawValue(row, column))

    if (validate) {
      await validateEditValue(column, row, rowId, nextValue, previousValue)
    }

    const nextRow = setColumnRawValue(row, column, nextValue)
    const key = cellKey(rowId, columnId)
    const pending = editMode.value === 'buffered'

    if (pending) {
      if (Object.is(nextValue, previousValue)) {
        removePendingEdit(key)
      } else {
        setPendingEdit({
          key,
          rowId,
          columnId,
          value: nextValue,
          previousValue,
          row,
          nextRow,
          pending,
        })
      }
    } else {
      const nextRows = localData.value.slice()
      nextRows[dataIndex] = nextRow
      localData.value = nextRows
      removePendingEdit(key)
      emitData(cloneRows(nextRows))
    }

    const payload = {
      rowId,
      columnId,
      value: nextValue,
      previousValue,
      row,
      nextRow,
      pending,
    }

    emit('cell-edit', payload)
    return payload
  }

  function buildRowsWithPendingEdits() {
    const rows = cloneRows(sourceData.value)

    for (const change of pendingEditList.value) {
      const column = getColumnConfig(change.columnId)
      if (!column) continue

      const rowIndex = sourceRowIdIndex.value.get(change.rowId)
      if (rowIndex == null || rowIndex < 0 || rowIndex >= rows.length) continue

      rows[rowIndex] = setColumnRawValue(rows[rowIndex], column, change.value)
    }

    return rows
  }

  function getCellValueUpdater(rowId: string, columnId: string) {
    return (nextValue: unknown) => updateCellValue(rowId, columnId, nextValue)
  }

  async function commitEdit(moveAfterCommit?: 'next' | 'prev' | 'down') {
    if (!editingCell.value) return

    const { rowId, columnId } = editingCell.value

    try {
      const column = getColumnConfig(columnId)
      if (!column) {
        cancelEdit()
        return
      }

      const dataIndex = findLocalDataIndex(rowId)
      if (dataIndex < 0) {
        cancelEdit()
        return
      }

      const row = localData.value[dataIndex]
      const previousValue = getOriginalValueForEdit(rowId, column, getColumnRawValue(row, column))
      const nextValue = parseEditValue(columnId, editDraft.value, row, rowId, previousValue)
      editValidationPending.value = true
      await updateCellValue(rowId, columnId, nextValue)
      const committedCell = { ...editingCell.value }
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
      editError.value = error instanceof Error ? error.message : 'Valor inválido'
    }
  }

  async function savePendingChanges() {
    if (!hasPendingEdits.value || isSavingEdits.value) return

    isSavingEdits.value = true
    saveError.value = ''

    try {
      const rows = buildRowsWithPendingEdits()
      const changes = pendingEditList.value.slice()

      await props.saveChanges?.({ rows, changes })
      emitData(rows)
      localData.value = cloneRows(rows)
      emit('edit-save', { rows, changes })
      clearPendingEdits()
    } catch (error) {
      saveError.value = error instanceof Error ? error.message : 'No se pudieron guardar los cambios'
    } finally {
      isSavingEdits.value = false
    }
  }

  function revertPendingChanges() {
    if (!hasPendingEdits.value) return

    localData.value = cloneRows(sourceData.value)
    clearPendingEdits()
    cancelEdit()
    emit('edit-revert')
  }

  function revertCellEdit(rowId: string, columnId: string) {
    const key = cellKey(rowId, columnId)
    if (!pendingEdits.value.has(key)) return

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
  }
}
