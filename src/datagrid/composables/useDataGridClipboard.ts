import type { Ref } from 'vue'
import type { Row } from '@tanstack/vue-table'

export function useDataGridClipboard<TData extends object>(
  selectedCells: Ref<Set<string>>,
  selectedRows: Ref<Set<string>>,
  visibleRowIds: Ref<string[]>,
  visibleDataColumnIds: Ref<string[]>,
  visibleRows: Ref<Row<TData>[]>,
  allRows: Ref<Row<TData>[]>,
  formatClipboardValue: (columnId: string, value: unknown, row?: TData) => string,
  getRenderedCellValue: (row: Row<TData>, columnId: string) => unknown,
  cellKey: (rowId: string, columnId: string) => string,
  getColumnLabel: (columnId: string) => string
) {
  function quoteForClipboard(value: string) {
    const normalized = value.replace(/\r?\n/g, ' ')
    return /[\t"]/.test(normalized) ? `"${normalized.replace(/"/g, '""')}"` : normalized
  }

  function getCopyValue(row: Row<TData>, columnId: string) {
    return quoteForClipboard(formatClipboardValue(columnId, getRenderedCellValue(row, columnId), row.original))
  }

  function buildCellsClipboardText(includeHeaders = false) {
    const rowIds = visibleRowIds.value
    const columnIds = visibleDataColumnIds.value
    const selected = selectedCells.value
    const selectedKeys = Array.from(selected)
    const rowById = new Map(visibleRows.value.map((row) => [row.id, row]))
    
    const selectedRowIndexes = rowIds
      .map((rowId, index) => selectedKeys.some((key) => key.startsWith(`${rowId}::`)) ? index : -1)
      .filter((index) => index >= 0)
      
    const selectedColumnIndexes = columnIds
      .map((columnId, index) => selectedKeys.some((key) => key.endsWith(`::${columnId}`)) ? index : -1)
      .filter((index) => index >= 0)

    if (!selectedRowIndexes.length || !selectedColumnIndexes.length) return ''

    const fromRow = Math.min(...selectedRowIndexes)
    const toRow = Math.max(...selectedRowIndexes)
    const fromColumn = Math.min(...selectedColumnIndexes)
    const toColumn = Math.max(...selectedColumnIndexes)

    const selectedColumnIds = columnIds.slice(fromColumn, toColumn + 1)
    const dataRows = rowIds.slice(fromRow, toRow + 1).map((rowId) => {
      const row = rowById.get(rowId)
      if (!row) return ''

      return selectedColumnIds.map((columnId) =>
        selected.has(cellKey(rowId, columnId)) ? getCopyValue(row, columnId) : ''
      ).join('\t')
    })
    if (includeHeaders) {
      dataRows.unshift(selectedColumnIds.map((columnId) => quoteForClipboard(getColumnLabel(columnId))).join('\t'))
    }
    return dataRows.join('\r\n')
  }

  function buildRowsClipboardText(includeHeaders = false) {
    const rows = visibleRows.value.filter((row) => selectedRows.value.has(row.id))
    return buildRowsText(rows, includeHeaders)
  }

  function buildRowsText(rows: Row<TData>[], includeHeaders = false) {
    const columnIds = visibleDataColumnIds.value
    const dataRows = rows.map((row) =>
      columnIds.map((columnId) => getCopyValue(row, columnId)).join('\t')
    )
    if (includeHeaders) {
      dataRows.unshift(columnIds.map((columnId) => quoteForClipboard(getColumnLabel(columnId))).join('\t'))
    }
    return dataRows.join('\r\n')
  }

  function handleCopy(event: ClipboardEvent) {
    const text = getClipboardText()
    if (!text) return

    event.preventDefault()
    event.clipboardData?.setData('text/plain', text)
  }

  function getClipboardText(includeHeaders = false) {
    return selectedCells.value.size ? buildCellsClipboardText(includeHeaders) : buildRowsClipboardText(includeHeaders)
  }

  function copyWithTextarea(text: string) {
    const textarea = document.createElement('textarea')
    textarea.value = text
    textarea.setAttribute('readonly', '')
    textarea.style.position = 'fixed'
    textarea.style.top = '-9999px'
    textarea.style.left = '-9999px'
    document.body.appendChild(textarea)
    textarea.select()

    try {
      return document.execCommand('copy')
    } finally {
      document.body.removeChild(textarea)
    }
  }

  async function copySelectionToClipboard(includeHeaders = false) {
    const text = getClipboardText(includeHeaders)
    return copyTextToClipboard(text)
  }

  async function copyAllToClipboard(includeHeaders = false) {
    return copyTextToClipboard(buildRowsText(allRows.value, includeHeaders))
  }

  async function copyTextToClipboard(text: string) {
    if (!text) return false

    try {
      if (!navigator.clipboard?.writeText) return copyWithTextarea(text)
      await navigator.clipboard.writeText(text)
      return true
    } catch {
      return copyWithTextarea(text)
    }
  }

  return {
    handleCopy,
    getClipboardText,
    copySelectionToClipboard,
    copyAllToClipboard,
  }
}
