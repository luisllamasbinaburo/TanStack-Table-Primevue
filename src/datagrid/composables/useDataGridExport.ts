import type { ComputedRef, Ref } from 'vue'
import type { Row, Table } from '@tanstack/vue-table'
import type { Cell, SheetData } from 'write-excel-file/browser'
import type { DataGridColumn } from '../types'
import { parseDateValue } from '../filters'
import { getDisplayColumns } from '../utils/columns'

export interface UseDataGridExportOptions<TData extends object> {
  table: Table<TData>
  visibleRows: ComputedRef<Row<TData>[]>
  selectedRows: Ref<Set<string>>
  selectedCells: Ref<Set<string>>
  selectColumnId: string
  cellKey: (rowId: string, columnId: string) => string
  getRenderedCellValue: (row: Row<TData>, columnId: string) => unknown
  formatClipboardValue: (columnId: string, value: unknown, row?: TData) => string
  getColumnConfig: (columnId: string) => DataGridColumn<TData> | undefined
}

export function useDataGridExport<TData extends object>(options: UseDataGridExportOptions<TData>) {
  function getColumnLabel(column: ReturnType<Table<TData>['getVisibleLeafColumns']>[number]) {
    return typeof column.columnDef.header === 'string' ? column.columnDef.header : column.id
  }

  function getExportRows() {
    if (options.selectedRows.value.size) {
      return options.table
        .getSortedRowModel()
        .flatRows
        .filter((row) => !row.getIsGrouped() && options.selectedRows.value.has(row.id))
    }

    if (options.selectedCells.value.size) {
      const visibleColumns = getVisibleDataColumns()
      return options.visibleRows.value.filter((row) =>
        visibleColumns.some((column) => options.selectedCells.value.has(options.cellKey(row.id, column.id)))
      )
    }

    return options.table
      .getSortedRowModel()
      .flatRows
      .filter((row) => !row.getIsGrouped())
  }

  function getVisibleDataColumns() {
    return getDisplayColumns(options.table)
      .filter((column) => column.id !== options.selectColumnId)
  }

  function getExportColumns(rows: Row<TData>[]) {
    const columns = getVisibleDataColumns()
    if (!options.selectedCells.value.size || options.selectedRows.value.size) return columns

    return columns.filter((column) =>
      rows.some((row) => options.selectedCells.value.has(options.cellKey(row.id, column.id)))
    )
  }

  function getExcelCell(row: Row<TData>, columnId: string): Cell {
    if (
      options.selectedCells.value.size &&
      !options.selectedRows.value.size &&
      !options.selectedCells.value.has(options.cellKey(row.id, columnId))
    ) return null

    const value = options.getRenderedCellValue(row, columnId)
    if (value == null || value === '') return null
    const column = options.getColumnConfig(columnId)

    if (column?.type === 'date') {
      const timestamp = parseDateValue(value)
      return timestamp == null
        ? { value: String(value), type: String, format: '@' }
        : { value: new Date(timestamp), type: Date, format: 'dd/mm/yyyy' }
    }
    if (column?.type === 'number' || column?.type === 'currency') {
      const number = Number(value)
      if (Number.isFinite(number)) {
        return {
          value: number,
          type: Number,
          format: column.type === 'currency' ? '#,##0.00' : '#,##0.########',
        }
      }
    }
    if (typeof value === 'boolean') return value
    return { value: options.formatClipboardValue(columnId, value, row.original), type: String, format: '@' }
  }

  async function exportExcel(filename: string = 'export.xlsx') {
    const rows = getExportRows()
    const visibleColumns = getExportColumns(rows)
    const header = visibleColumns.map((column): Cell => ({
      value: getColumnLabel(column),
      type: String,
      fontWeight: 'bold',
      backgroundColor: '#E8EEF6',
      alignVertical: 'center',
    }))
    const data: SheetData = [
      header,
      ...rows.map((row) => visibleColumns.map((column) => getExcelCell(row, column.id))),
    ]
    const columns = visibleColumns.map((column) => ({
      width: Math.min(60, Math.max(10, Math.round(column.getSize() / 7))),
    }))

    // La libreria de Excel solo se descarga la primera vez que se exporta.
    const { default: writeXlsxFile } = await import('write-excel-file/browser')
    await writeXlsxFile(data, {
      sheet: 'Datos',
      columns,
      stickyRowsCount: 1,
    }).toFile(filename)
  }

  return {
    getExportRows,
    exportExcel
  }
}
