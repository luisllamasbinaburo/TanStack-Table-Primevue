import { cellKey, decodeCellKey } from '../utils/cellKey'
import { ref, type Ref, watch } from 'vue'
import type { DataGridCellPosition, DataGridSelectionChange } from '../types'
import type { Row, RowSelectionState } from '@tanstack/vue-table'

export type DragSelection =
  | { mode: 'cell'; anchor: DataGridCellPosition; additive: boolean; baseCells: Set<string> }
  | { mode: 'row'; anchorRowId: string; additive: boolean; baseRows: Set<string> }

type DataGridSelectionEmit = {
  (event: 'update:selection', payload: DataGridSelectionChange): void
  (event: 'selection-change', payload: DataGridSelectionChange): void
}

export function useDataGridSelection<TData extends object>(
  propsSelection: Ref<DataGridSelectionChange | undefined>,
  rowSelection: Ref<RowSelectionState>,
  visibleRowIds: Ref<string[]>,
  visibleRowIdIndex: Ref<Map<string, number>>,
  visibleDataColumnIds: Ref<string[]>,
  visibleRows: Ref<Row<TData>[]>,
  focusGrid: () => void,
  emit: DataGridSelectionEmit
) {
  const selectedCells = ref<Set<string>>(new Set())
  const selectedRows = ref<Set<string>>(new Set())
  const anchorCell = ref<DataGridCellPosition | null>(null)
  const focusCell = ref<DataGridCellPosition | null>(null)
  const anchorRowId = ref<string | null>(null)
  const dragSelection = ref<DragSelection | null>(null)

  function isCellSelected(rowId: string, columnId: string) {
    return selectedCells.value.has(cellKey(rowId, columnId))
  }

  function isActiveCell(rowId: string, columnId: string) {
    return focusCell.value?.rowId === rowId && focusCell.value?.columnId === columnId
  }

  function getCellSelectionEdges(rowId: string, columnId: string) {
    if (!isCellSelected(rowId, columnId)) return undefined

    const rowIndex = visibleRowIdIndex.value.get(rowId) ?? -1
    const columnIndex = visibleDataColumnIds.value.indexOf(columnId)
    const previousRowId = visibleRowIds.value[rowIndex - 1]
    const nextRowId = visibleRowIds.value[rowIndex + 1]
    const previousColumnId = visibleDataColumnIds.value[columnIndex - 1]
    const nextColumnId = visibleDataColumnIds.value[columnIndex + 1]

    return {
      'cell-selection-top': !previousRowId || !isCellSelected(previousRowId, columnId),
      'cell-selection-right': !nextColumnId || !isCellSelected(rowId, nextColumnId),
      'cell-selection-bottom': !nextRowId || !isCellSelected(nextRowId, columnId),
      'cell-selection-left': !previousColumnId || !isCellSelected(rowId, previousColumnId),
    }
  }

  function isRowSelected(rowId: string) {
    return selectedRows.value.has(rowId)
  }

  function syncTanStackRowSelection(rows: Set<string>) {
    rowSelection.value = Object.fromEntries(Array.from(rows).map((rowId) => [rowId, true]))
  }

  function clearSelection() {
    selectedCells.value = new Set()
    selectedRows.value = new Set()
    focusCell.value = null
    anchorCell.value = null
    syncTanStackRowSelection(selectedRows.value)
  }

  function matches(selection: DataGridSelectionChange) {
    return selectedRows.value.size === selection.rowIds.length
      && selectedCells.value.size === selection.cells.length
      && selection.rowIds.every(id => selectedRows.value.has(id))
      && selection.cells.every(({ rowId, columnId }) => isCellSelected(rowId, columnId))
  }

  watch(
    propsSelection,
    (selection) => {
      if (!selection || matches(selection)) return
      selectedRows.value = new Set(selection.rowIds)
      selectedCells.value = new Set(selection.cells.map(cell => cellKey(cell.rowId, cell.columnId)))
      syncTanStackRowSelection(selectedRows.value)
    },
    { deep: true, immediate: true }
  )

  watch([selectedCells, selectedRows], () => {
    if (propsSelection.value && matches(propsSelection.value)) return
    const selection = {
      rowIds: Array.from(selectedRows.value),
      cells: Array.from(selectedCells.value, decodeCellKey),
    }
    emit('update:selection', selection)
    emit('selection-change', selection)
  })

  function getRowRange(startRowId: string, endRowId: string) {
    const ids = visibleRowIds.value
    const start = visibleRowIdIndex.value.get(startRowId) ?? -1
    const end = visibleRowIdIndex.value.get(endRowId) ?? -1
    if (start < 0 || end < 0) return new Set<string>()

    const [from, to] = start <= end ? [start, end] : [end, start]
    return new Set(ids.slice(from, to + 1))
  }

  function getCellRange(start: DataGridCellPosition, end: DataGridCellPosition) {
    const rowIds = visibleRowIds.value
    const columnIds = visibleDataColumnIds.value
    const startRow = visibleRowIdIndex.value.get(start.rowId) ?? -1
    const endRow = visibleRowIdIndex.value.get(end.rowId) ?? -1
    const startColumn = columnIds.indexOf(start.columnId)
    const endColumn = columnIds.indexOf(end.columnId)
    const next = new Set<string>()

    if (startRow < 0 || endRow < 0 || startColumn < 0 || endColumn < 0) return next

    const [fromRow, toRow] = startRow <= endRow ? [startRow, endRow] : [endRow, startRow]
    const [fromColumn, toColumn] = startColumn <= endColumn
      ? [startColumn, endColumn]
      : [endColumn, startColumn]

    for (let rowIndex = fromRow; rowIndex <= toRow; rowIndex += 1) {
      for (let columnIndex = fromColumn; columnIndex <= toColumn; columnIndex += 1) {
        next.add(cellKey(rowIds[rowIndex], columnIds[columnIndex]))
      }
    }

    return next
  }

  function applyCellRange(end: DataGridCellPosition, additive: boolean, baseCells: Set<string>) {
    const range = getCellRange(dragSelection.value?.mode === 'cell' ? dragSelection.value.anchor : end, end)
    selectedRows.value = new Set()
    selectedCells.value = additive ? new Set([...baseCells, ...range]) : range
    syncTanStackRowSelection(selectedRows.value)
  }

  function handleCellPointerDown(event: PointerEvent, row: Row<TData>, columnId: string, selectColumnId: string) {
    if (event.button !== 0 || columnId === selectColumnId) return
    if ((event.target as HTMLElement).closest('button, input, textarea, select, .p-select, .p-select-overlay, [role="combobox"]')) return

    event.preventDefault()
    focusGrid()

    const position = { rowId: row.id, columnId }
    const additive = event.ctrlKey || event.metaKey
    const baseCells = new Set(selectedCells.value)

    selectedRows.value = new Set()

    if (event.shiftKey && anchorCell.value) {
      selectedCells.value = getCellRange(anchorCell.value, position)
      focusCell.value = position
    } else if (additive) {
      const next = new Set(selectedCells.value)
      const key = cellKey(row.id, columnId)
      next.has(key) ? next.delete(key) : next.add(key)
      selectedCells.value = next
      anchorCell.value = position
      focusCell.value = position
    } else {
      selectedCells.value = new Set([cellKey(row.id, columnId)])
      anchorCell.value = position
      focusCell.value = position
    }

    syncTanStackRowSelection(selectedRows.value)
    dragSelection.value = { mode: 'cell', anchor: anchorCell.value ?? position, additive, baseCells }

    if (event.pointerType === 'touch') {
      const controller = new AbortController()
      window.addEventListener('pointermove', (e) => {
        const el = document.elementFromPoint(e.clientX, e.clientY) as HTMLElement | null
        const td = el?.closest('td[data-row-id]') as HTMLElement | null
        if (td) {
          const rId = td.getAttribute('data-row-id')
          const cId = td.getAttribute('data-column-id')
          if (rId && cId) applyCellRange({ rowId: rId, columnId: cId }, additive, baseCells)
        }
      }, { signal: controller.signal })
      window.addEventListener('pointerup', () => controller.abort(), { once: true })
      window.addEventListener('pointercancel', () => controller.abort(), { once: true })
    }
  }

  function handleCellPointerEnter(row: Row<TData>, columnId: string) {
    const drag = dragSelection.value
    if (!drag || drag.mode !== 'cell') return
    applyCellRange({ rowId: row.id, columnId }, drag.additive, drag.baseCells)
  }

  function handleRowPointerDown(event: PointerEvent, row: Row<TData>) {
    if (event.button !== 0) return
    const target = event.target as HTMLElement
    const isCheckbox = target.closest('.row-selector') !== null
    if (!isCheckbox && target.closest('button, input, textarea, select, a[href], .p-select, .p-select-overlay, [role="combobox"]')) return

    event.preventDefault()
    focusGrid()

    const additive = isCheckbox || event.ctrlKey || event.metaKey
    const baseRows = new Set(selectedRows.value)
    selectedCells.value = new Set()

    if (event.shiftKey && anchorRowId.value) {
      selectedRows.value = getRowRange(anchorRowId.value, row.id)
    } else if (additive) {
      const next = new Set(selectedRows.value)
      next.has(row.id) ? next.delete(row.id) : next.add(row.id)
      selectedRows.value = next
      anchorRowId.value = row.id
    } else {
      selectedRows.value = new Set([row.id])
      anchorRowId.value = row.id
    }

    syncTanStackRowSelection(selectedRows.value)
    dragSelection.value = { mode: 'row', anchorRowId: anchorRowId.value ?? row.id, additive, baseRows }
  }

  function handleRowPointerEnter(row: Row<TData>) {
    const drag = dragSelection.value
    if (!drag || drag.mode !== 'row') return

    const range = getRowRange(drag.anchorRowId, row.id)
    selectedCells.value = new Set()
    selectedRows.value = drag.additive ? new Set([...drag.baseRows, ...range]) : range
    syncTanStackRowSelection(selectedRows.value)
  }

  function handleSelectAllVisibleRows(event: PointerEvent) {
    if (event.button !== 0) return

    event.preventDefault()
    focusGrid()

    const visibleIds = visibleRows.value.map((row) => row.id)
    const allVisibleSelected = visibleIds.length > 0 && visibleIds.every((rowId) => selectedRows.value.has(rowId))
    const nextRows = new Set(selectedRows.value)

    for (const rowId of visibleIds) {
      if (allVisibleSelected) nextRows.delete(rowId)
      else nextRows.add(rowId)
    }

    selectedCells.value = new Set()
    selectedRows.value = nextRows
    syncTanStackRowSelection(selectedRows.value)
  }

  function endDragSelection() {
    dragSelection.value = null
  }

  return {
    selectedCells,
    selectedRows,
    focusCell,
    anchorCell,
    cellKey,
    isCellSelected,
    isActiveCell,
    getCellSelectionEdges,
    isRowSelected,
    clearSelection,
    handleCellPointerDown,
    handleCellPointerEnter,
    handleRowPointerDown,
    handleRowPointerEnter,
    handleSelectAllVisibleRows,
    endDragSelection,
    syncTanStackRowSelection,
    getCellRange,
  }
}
