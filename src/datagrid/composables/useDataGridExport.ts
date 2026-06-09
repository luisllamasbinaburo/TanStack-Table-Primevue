import type { ComputedRef, Ref } from 'vue'
import type { Row, Table } from '@tanstack/vue-table'

export interface UseDataGridExportOptions<TData extends object> {
  table: Table<TData>
  visibleRows: ComputedRef<Row<TData>[]>
  selectedRows: Ref<Set<string>>
  selectedCells: Ref<Set<string>>
  selectColumnId: string
  cellKey: (rowId: string, columnId: string) => string
  getRenderedCellValue: (row: Row<TData>, columnId: string) => unknown
  formatClipboardValue: (columnId: string, value: unknown, row?: TData) => string
}

export function useDataGridExport<TData extends object>(options: UseDataGridExportOptions<TData>) {
  function escapeCsvField(field: string): string {
    const stringField = String(field ?? '')
    if (stringField.includes(',') || stringField.includes('"') || stringField.includes('\n')) {
      return `"${stringField.replace(/"/g, '""')}"`
    }
    return stringField
  }

  function getColumnLabel(column: ReturnType<Table<TData>['getVisibleLeafColumns']>[number]) {
    return escapeCsvField(typeof column.columnDef.header === 'string' ? column.columnDef.header : column.id)
  }

  function getExportRows() {
    if (options.selectedRows.value.size) {
      return options.table
        .getFilteredRowModel()
        .flatRows
        .filter((row) => !row.getIsGrouped() && options.selectedRows.value.has(row.id))
    }

    if (options.selectedCells.value.size) {
      const visibleColumns = getVisibleDataColumns()
      return options.visibleRows.value.filter((row) =>
        visibleColumns.some((column) => options.selectedCells.value.has(options.cellKey(row.id, column.id)))
      )
    }

    return options.visibleRows.value
  }

  function getVisibleDataColumns() {
    return options.table
      .getVisibleLeafColumns()
      .filter((column) => column.id !== options.selectColumnId)
  }

  function getExportColumns(rows: Row<TData>[]) {
    const columns = getVisibleDataColumns()
    if (!options.selectedCells.value.size || options.selectedRows.value.size) return columns

    return columns.filter((column) =>
      rows.some((row) => options.selectedCells.value.has(options.cellKey(row.id, column.id)))
    )
  }

  function getExportValue(row: Row<TData>, columnId: string) {
    if (
      options.selectedCells.value.size &&
      !options.selectedRows.value.size &&
      !options.selectedCells.value.has(options.cellKey(row.id, columnId))
    ) {
      return ''
    }

    const value = options.getRenderedCellValue(row, columnId)
    return options.formatClipboardValue(columnId, value, row.original)
  }

  function exportCsv(filename: string = 'export.csv') {
    const rows = getExportRows()
    const visibleColumns = getExportColumns(rows)

    const headers = visibleColumns.map(getColumnLabel)
    const csvContent = [
      headers.join(','),
      ...rows.map(row => {
        return visibleColumns.map(col => {
          return escapeCsvField(getExportValue(row, col.id))
        }).join(',')
      })
    ].join('\n')

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' })
    const link = document.createElement('a')
    if (link.download !== undefined) {
      const url = URL.createObjectURL(blob)
      link.setAttribute('href', url)
      link.setAttribute('download', filename)
      link.style.visibility = 'hidden'
      document.body.appendChild(link)
      link.click()
      document.body.removeChild(link)
      URL.revokeObjectURL(url)
    }
  }

  return {
    exportCsv
  }
}
