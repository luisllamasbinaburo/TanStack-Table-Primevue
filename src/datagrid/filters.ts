import type { FilterFn } from '@tanstack/vue-table'
import type { DataGridFilterOperator } from './types'

export type DataGridFilterValue = {
  values: string[]
  operator?: DataGridFilterOperator
  query?: string
  min?: number | string | null
  max?: number | string | null
}

export type DataGridFacetOption = {
  label: string
  value: string
  sortValue: unknown
  count: number
}

export const textFilterOperators: DataGridFilterOperator[] = [
  'contains', 'notContains', 'startsWith', 'endsWith', 'equals', 'notEquals',
]

export const numericFilterOperators: DataGridFilterOperator[] = [
  'between', 'equals', 'notEquals', 'gt', 'gte', 'lt', 'lte',
]

export const dateFilterOperators: DataGridFilterOperator[] = [
  'between', 'equals', 'notEquals', 'gt', 'gte', 'lt', 'lte',
]

export function normalizeFacetValue(value: unknown) {
  if (value == null || value === '') return '(vacio)'
  return String(value)
}

export function normalizeSearchValue(value: unknown) {
  return String(value ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
}

export function createTextContainsFilter<TData>(): FilterFn<TData> {
  return (row, columnId, value) => {
    const query = normalizeSearchValue(value).trim()
    if (!query) return true

    return normalizeSearchValue(row.getValue(columnId)).includes(query)
  }
}

export function parseDateValue(value: unknown): number | null {
  if (value == null || value === '') return null
  if (value instanceof Date) {
    const time = value.getTime()
    return Number.isNaN(time) ? null : time
  }
  if (typeof value === 'number') return Number.isFinite(value) ? value : null
  const str = String(value).trim()
  if (/^[+-]?\d{11,}$/.test(str)) {
    const timestamp = Number(str)
    return Number.isFinite(timestamp) ? timestamp : null
  }
  const d = new Date(str)
  return Number.isNaN(d.getTime()) ? null : d.getTime()
}

function parseDateBoundary(value: unknown, endOfDay: boolean): number | null {
  if (typeof value === 'string') {
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim())
    if (match) {
      const start = Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]))
      return endOfDay ? start + 86_400_000 - 1 : start
    }
  }
  return parseDateValue(value)
}

export function createExcelFilter<TData>(
  isNumericFilterColumn: (columnId: string) => boolean,
  isDateFilterColumn?: (columnId: string) => boolean
): FilterFn<TData> {
  return (row, columnId, rawValue) => {
    const filterValue = rawValue as DataGridFilterValue | undefined
    if (!filterValue) return true

    const value = row.getValue(columnId)
    const query = String(filterValue.query ?? '').trim()
    const isNumeric = isNumericFilterColumn(columnId)
    const isDate = isDateFilterColumn?.(columnId) ?? false
    const operator = filterValue.operator ?? (isNumeric || isDate ? 'equals' : 'contains')
    const normalizedValue = normalizeFacetValue(value)
    const hasValues = filterValue.values.length > 0
    const matchesValues = !hasValues || filterValue.values.includes(normalizedValue)

    if (!matchesValues) return false

    // ── Date filter branch ───────────────────────────────────────────────────
    if (isDate) {
      const dateMs = parseDateValue(value)
      if (dateMs == null) return !query && !filterValue.min && !filterValue.max

      if (query) {
        const queryStartMs = parseDateBoundary(query, false)
        const queryEndMs = parseDateBoundary(query, true)
        if (queryStartMs == null || queryEndMs == null) return false
        if (operator === 'equals') return dateMs >= queryStartMs && dateMs <= queryEndMs
        if (operator === 'notEquals') return dateMs < queryStartMs || dateMs > queryEndMs
        if (operator === 'gt') return dateMs > queryEndMs
        if (operator === 'gte') return dateMs >= queryStartMs
        if (operator === 'lt') return dateMs < queryStartMs
        if (operator === 'lte') return dateMs <= queryEndMs
      }

      const min = filterValue.min
      const max = filterValue.max
      const minMs = min != null && min !== '' ? parseDateBoundary(min, false) : null
      const maxMs = max != null && max !== '' ? parseDateBoundary(max, true) : null
      const matchesMin = minMs == null || dateMs >= minMs
      const matchesMax = maxMs == null || dateMs <= maxMs
      return matchesMin && matchesMax
    }

    // ── Text filter branch ───────────────────────────────────────────────────
    if (!isNumeric) {
      if (!query) return true

      const textValue = normalizeSearchValue(value)
      const textQuery = normalizeSearchValue(query)

      if (operator === 'startsWith') return textValue.startsWith(textQuery)
      if (operator === 'endsWith') return textValue.endsWith(textQuery)
      if (operator === 'equals') return textValue === textQuery
      if (operator === 'notEquals') return textValue !== textQuery
      if (operator === 'notContains') return !textValue.includes(textQuery)
      return textValue.includes(textQuery)
    }

    // ── Numeric filter branch ────────────────────────────────────────────────
    const numericValue = Number(value)
    const min = filterValue.min
    const max = filterValue.max
    const hasMin = min != null && (typeof min === 'string' || !Number.isNaN(min))
    const hasMax = max != null && (typeof max === 'string' || !Number.isNaN(max))
    const hasNumericConstraint = Boolean(query) || hasMin || hasMax

    if (!Number.isFinite(numericValue)) return !hasNumericConstraint

    const queryNumber = Number(query)
    if (query && !Number.isFinite(queryNumber)) return false

    if (operator === 'equals' && query) return numericValue === queryNumber
    if (operator === 'notEquals' && query) return numericValue !== queryNumber
    if (operator === 'gt' && query) return numericValue > queryNumber
    if (operator === 'gte' && query) return numericValue >= queryNumber
    if (operator === 'lt' && query) return numericValue < queryNumber
    if (operator === 'lte' && query) return numericValue <= queryNumber

    const matchesMin = !hasMin || numericValue >= Number(min!)
    const matchesMax = !hasMax || numericValue <= Number(max!)

    return matchesMin && matchesMax
  }
}
