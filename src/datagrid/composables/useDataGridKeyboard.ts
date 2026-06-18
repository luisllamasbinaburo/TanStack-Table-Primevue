import type { ComputedRef, Ref } from 'vue'
import type { Row } from '@tanstack/vue-table'
import type { DataGridCellPosition, DataGridSelectionMode } from '../types'

export interface UseDataGridKeyboardOptions<TData extends object> {
  gridRoot: Ref<HTMLElement | null>
  selectionMode: ComputedRef<DataGridSelectionMode>
  visibleRowIds: ComputedRef<string[]>
  visibleDataColumnIds: ComputedRef<string[]>
  visibleRowIdIndex: ComputedRef<Map<string, number>>
  visibleDisplayRowIdIndex: ComputedRef<Map<string, number>>
  visibleRows: ComputedRef<Row<TData>[]>
  visibleDataRows: ComputedRef<Row<TData>[]>
  selectedRows: Ref<Set<string>>
  selectedCells: Ref<Set<string>>
  focusCell: Ref<DataGridCellPosition | null>
  anchorCell: Ref<DataGridCellPosition | null>
  getCellRange: (start: DataGridCellPosition, end: DataGridCellPosition) => Set<string>
  syncTanStackRowSelection: (rows: Set<string>) => void
  rowVirtualizer: Ref<{ scrollToIndex: (index: number) => void }>
  cellKey: (rowId: string, columnId: string) => string
  hasPendingEdit: (key: string) => boolean
  revertCellEdit: (rowId: string, columnId: string) => void
  startCellEdit: (row: Row<TData>, columnId: string) => void
  clearSelection: () => void
}

export function useDataGridKeyboard<TData extends object>(
  options: UseDataGridKeyboardOptions<TData>
) {
  function focusGrid() {
    options.gridRoot.value?.focus({ preventScroll: true })
  }

  function isGridKeyboardNavigationTarget(target: HTMLElement | null) {
    if (!target || target === options.gridRoot.value) return true
    return !target.closest(
      'button, input, textarea, select, a[href], [contenteditable="true"], .p-select, .p-select-overlay, [role="combobox"]'
    )
  }

  function moveFromCell(
    source: DataGridCellPosition,
    rowDelta: number,
    columnDelta: number,
    extend: boolean
  ) {
    const rowIds = options.visibleRowIds.value
    const columnIds = options.visibleDataColumnIds.value
    const currentRowIndex = Math.max(
      0,
      options.visibleRowIdIndex.value.get(source.rowId) ?? -1
    )
    const currentColumnIndex = Math.max(0, columnIds.indexOf(source.columnId))
    const nextRowIndex = Math.min(
      Math.max(currentRowIndex + rowDelta, 0),
      rowIds.length - 1
    )
    const nextColumnIndex = Math.min(
      Math.max(currentColumnIndex + columnDelta, 0),
      columnIds.length - 1
    )
    const nextPosition = {
      rowId: rowIds[nextRowIndex],
      columnId: columnIds[nextColumnIndex],
    }
    const nextDisplayRowIndex =
      options.visibleDisplayRowIdIndex.value.get(nextPosition.rowId) ??
      nextRowIndex

    if (!nextPosition.rowId || !nextPosition.columnId) return

    options.focusCell.value = nextPosition

    if (options.selectionMode.value === 'none') {
      options.selectedRows.value = new Set()
      options.selectedCells.value = new Set()
      options.anchorCell.value = nextPosition
      options.syncTanStackRowSelection(options.selectedRows.value)
      options.rowVirtualizer.value.scrollToIndex(nextDisplayRowIndex)
      return
    }

    if (options.selectionMode.value === 'row') {
      options.selectedCells.value = new Set()
      if (extend && options.anchorCell.value) {
        const anchorIndex = options.visibleRowIdIndex.value.get(options.anchorCell.value.rowId) ?? nextRowIndex
        const [from, to] = anchorIndex <= nextRowIndex
          ? [anchorIndex, nextRowIndex]
          : [nextRowIndex, anchorIndex]
        options.selectedRows.value = new Set(rowIds.slice(from, to + 1))
      } else {
        options.anchorCell.value = nextPosition
        options.selectedRows.value = new Set([nextPosition.rowId])
      }
      options.syncTanStackRowSelection(options.selectedRows.value)
      options.rowVirtualizer.value.scrollToIndex(nextDisplayRowIndex)
      return
    }

    options.selectedRows.value = new Set()

    if (extend && options.anchorCell.value) {
      options.selectedCells.value = options.getCellRange(
        options.anchorCell.value,
        nextPosition
      )
    } else {
      options.anchorCell.value = nextPosition
      options.selectedCells.value = new Set([
        options.cellKey(nextPosition.rowId, nextPosition.columnId),
      ])
    }

    options.syncTanStackRowSelection(options.selectedRows.value)
    options.rowVirtualizer.value.scrollToIndex(nextDisplayRowIndex)
  }

  function moveActiveCell(
    rowDelta: number,
    columnDelta: number,
    extend: boolean
  ) {
    const source = options.focusCell.value ?? options.anchorCell.value
    if (!source) {
      const firstRow = options.visibleDataRows.value[0]
      const firstColumn = options.visibleDataColumnIds.value[0]
      if (!firstRow || !firstColumn) return
      moveFromCell({ rowId: firstRow.id, columnId: firstColumn }, 0, 0, false)
      return
    }
    moveFromCell(source, rowDelta, columnDelta, extend)
  }

  function handleKeyDown(event: KeyboardEvent) {
    if (!isGridKeyboardNavigationTarget(event.target as HTMLElement | null))
      return

    if ((event.ctrlKey || event.metaKey) && !event.shiftKey && event.key.toLowerCase() === 'z' && options.focusCell.value) {
      const { rowId, columnId } = options.focusCell.value
      if (options.hasPendingEdit(options.cellKey(rowId, columnId))) {
        event.preventDefault()
        options.revertCellEdit(rowId, columnId)
      }
      return
    }

    if (event.key === 'Enter' && options.focusCell.value) {
      const row = options.visibleRows.value.find(
        (item) => item.id === options.focusCell.value?.rowId
      )
      if (row) {
        event.preventDefault()
        options.startCellEdit(row, options.focusCell.value.columnId)
      }
      return
    }

    if (event.key === 'Tab') {
      event.preventDefault()
      moveActiveCell(0, event.shiftKey ? -1 : 1, false)
      return
    }

    if (event.key === 'ArrowUp') {
      event.preventDefault()
      moveActiveCell(-1, 0, event.shiftKey)
      return
    }

    if (event.key === 'ArrowDown') {
      event.preventDefault()
      moveActiveCell(1, 0, event.shiftKey)
      return
    }

    if (event.key === 'ArrowLeft') {
      event.preventDefault()
      moveActiveCell(0, -1, event.shiftKey)
      return
    }

    if (event.key === 'ArrowRight') {
      event.preventDefault()
      moveActiveCell(0, 1, event.shiftKey)
      return
    }

    if (event.key === 'Escape') {
      options.clearSelection()
    }
  }

  return {
    focusGrid,
    isGridKeyboardNavigationTarget,
    moveFromCell,
    moveActiveCell,
    handleKeyDown,
  }
}
