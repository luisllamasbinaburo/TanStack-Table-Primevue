import { computed, type Ref } from 'vue'
import type { Row } from '@tanstack/vue-table'
import type { DataGridColumn, DataGridTone } from '../types'
import { parseDateValue } from '../filters'

export function useDataGridFormatters<TData extends object>(
  locale: Ref<string>,
  currency: Ref<string>,
  columnConfigById: Ref<Record<string, DataGridColumn<TData>>>,
  numericColumns: Ref<Set<string>>
) {
  const currencyFormatter = computed(() =>
    new Intl.NumberFormat(locale.value, {
      style: 'currency',
      currency: currency.value,
    })
  )

  const numberFormatter = computed(() => new Intl.NumberFormat(locale.value))

  const dateFormatter = computed(() =>
    new Intl.DateTimeFormat(locale.value, {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    })
  )

  function isNumericColumn(columnId: string) {
    return numericColumns.value.has(columnId)
  }

  function formatNumber(value: number) {
    return numberFormatter.value.format(value)
  }

  function formatCellValue(columnId: string, value: unknown, row?: TData) {
    if (value == null || value === '') return '-'

    const column = columnConfigById.value[columnId]

    if (column?.format) {
      return column.format({ column, row, value })
    }

    if (column?.type === 'currency') return currencyFormatter.value.format(Number(value))
    if (column?.type === 'number') return formatNumber(Number(value))
    if (column?.type === 'date') {
      const timestamp = parseDateValue(value)
      return timestamp == null ? String(value) : dateFormatter.value.format(new Date(timestamp))
    }

    return String(value)
  }

  function formatClipboardValue(columnId: string, value: unknown, row?: TData) {
    const column = columnConfigById.value[columnId]

    if (column?.clipboardFormat) {
      return column.clipboardFormat({ column, row, value })
    }

    return formatCellValue(columnId, value, row)
  }

  function getAggregatedValue(columnId: string, value: unknown) {
    const column = columnConfigById.value[columnId]

    if (column?.aggregateFormat) {
      return column.aggregateFormat({ column, value })
    }

    if (Array.isArray(column?.aggregation)) return String(value)
    if (column?.aggregation === 'count') return formatNumber(Number(value))

    return formatCellValue(columnId, value)
  }

  function getSkeletonWidth(columnId: string, index: number) {
    const column = columnConfigById.value[columnId]

    if (typeof column?.skeletonWidth === 'function') return column.skeletonWidth(index)
    if (typeof column?.skeletonWidth === 'string') return column.skeletonWidth
    if (isNumericColumn(columnId)) return `${42 + (index % 3) * 8}%`
    return `${50 + (index % 5) * 6}%`
  }

  function getColumnDisplay(columnId: string) {
    return columnConfigById.value[columnId]?.display ?? 'text'
  }

  function getCellTone(columnId: string, value: unknown, row: TData): DataGridTone {
    const column = columnConfigById.value[columnId]
    return column?.getTone?.({ column, row, value }) ?? 'secondary'
  }

  function getAvatarText(columnId: string, value: unknown, row: TData) {
    const column = columnConfigById.value[columnId]
    const text = column?.getAvatarText?.({ column, row, value }) ?? String(value ?? '')
    return text.slice(0, 2).toUpperCase()
  }

  function getMeterWidth(columnId: string, value: unknown) {
    const max = columnConfigById.value[columnId]?.meterMax ?? 100
    const numericValue = Number(value)

    if (!Number.isFinite(numericValue) || max <= 0) return '0%'
    return `${Math.min(Math.max(numericValue / max, 0), 1) * 100}%`
  }

  function getGroupedCellLabel(row: Row<TData>, columnId: string) {
    const groupPath = [...row.getParentRows(), row].filter((groupRow) => groupRow.getIsGrouped())
    if (!groupPath.length) return formatCellValue(columnId, row.getValue(columnId), row.original)

    return groupPath.map((groupRow) => {
      const groupColumnId = groupRow.groupingColumnId ?? columnId
      const value = groupRow.groupingValue ?? groupRow.getValue(groupColumnId)
      return formatCellValue(groupColumnId, value, groupRow.original)
    }).join(' > ')
  }

  return {
    currencyFormatter,
    numberFormatter,
    dateFormatter,
    isNumericColumn,
    formatNumber,
    formatCellValue,
    formatClipboardValue,
    getAggregatedValue,
    getSkeletonWidth,
    getColumnDisplay,
    getCellTone,
    getAvatarText,
    getMeterWidth,
    getGroupedCellLabel,
  }
}
