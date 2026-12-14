import type { FilterFn } from '@tanstack/vue-table'
import type { DataGridFilterOperator } from './types'

/** Una condicion de filtro: operador + valor (o rango min/max para "entre"). */
export type DataGridFilterCondition = {
  operator?: DataGridFilterOperator
  query?: string
  min?: number | string | null
  max?: number | string | null
}

export type DataGridFilterJoin = 'and' | 'or'

/**
 * Valor de filtro de una columna. La primera condicion vive en los campos de primer nivel
 * (compatible con filtros guardados de versiones anteriores); `conditions` anade condiciones
 * extra que se combinan con `join`. Los valores marcados (`values`) se aplican siempre en Y.
 */
export type DataGridFilterValue = DataGridFilterCondition & {
  values: string[]
  join?: DataGridFilterJoin
  conditions?: DataGridFilterCondition[]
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

function hasBoundary(value: number | string | null | undefined) {
  return value != null && value !== '' && (typeof value === 'string' || !Number.isNaN(value))
}

export function isFilterConditionActive(condition: DataGridFilterCondition) {
  return Boolean(String(condition.query ?? '').trim()) || hasBoundary(condition.min) || hasBoundary(condition.max)
}

/** Condiciones de un filtro en orden: la de primer nivel y despues las extra. */
export function getFilterConditions(filterValue: DataGridFilterValue): DataGridFilterCondition[] {
  const { operator, query, min, max } = filterValue
  return [{ operator, query, min, max }, ...(filterValue.conditions ?? [])]
}

export function isFilterValueActive(filterValue: DataGridFilterValue | undefined) {
  if (!filterValue) return false
  return filterValue.values.length > 0 || getFilterConditions(filterValue).some(isFilterConditionActive)
}

function matchesDateCondition(value: unknown, condition: DataGridFilterCondition, operator: DataGridFilterOperator) {
  const dateMs = parseDateValue(value)
  if (dateMs == null) return false

  const query = String(condition.query ?? '').trim()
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

  const minMs = hasBoundary(condition.min) ? parseDateBoundary(condition.min, false) : null
  const maxMs = hasBoundary(condition.max) ? parseDateBoundary(condition.max, true) : null
  return (minMs == null || dateMs >= minMs) && (maxMs == null || dateMs <= maxMs)
}

function matchesTextCondition(value: unknown, condition: DataGridFilterCondition, operator: DataGridFilterOperator) {
  const textValue = normalizeSearchValue(value)
  const textQuery = normalizeSearchValue(String(condition.query ?? '').trim())

  if (operator === 'startsWith') return textValue.startsWith(textQuery)
  if (operator === 'endsWith') return textValue.endsWith(textQuery)
  if (operator === 'equals') return textValue === textQuery
  if (operator === 'notEquals') return textValue !== textQuery
  if (operator === 'notContains') return !textValue.includes(textQuery)
  return textValue.includes(textQuery)
}

function matchesNumericCondition(value: unknown, condition: DataGridFilterCondition, operator: DataGridFilterOperator) {
  const numericValue = Number(value)
  if (!Number.isFinite(numericValue)) return false

  const query = String(condition.query ?? '').trim()
  if (query) {
    const queryNumber = Number(query)
    if (!Number.isFinite(queryNumber)) return false
    if (operator === 'equals') return numericValue === queryNumber
    if (operator === 'notEquals') return numericValue !== queryNumber
    if (operator === 'gt') return numericValue > queryNumber
    if (operator === 'gte') return numericValue >= queryNumber
    if (operator === 'lt') return numericValue < queryNumber
    if (operator === 'lte') return numericValue <= queryNumber
  }

  const matchesMin = !hasBoundary(condition.min) || numericValue >= Number(condition.min)
  const matchesMax = !hasBoundary(condition.max) || numericValue <= Number(condition.max)
  return matchesMin && matchesMax
}

export function createExcelFilter<TData>(
  isNumericFilterColumn: (columnId: string) => boolean,
  isDateFilterColumn?: (columnId: string) => boolean
): FilterFn<TData> {
  return (row, columnId, rawValue) => {
    const filterValue = rawValue as DataGridFilterValue | undefined
    if (!filterValue) return true

    const value = row.getValue(columnId)
    if (filterValue.values.length > 0 && !filterValue.values.includes(normalizeFacetValue(value))) return false

    const isNumeric = isNumericFilterColumn(columnId)
    const isDate = isDateFilterColumn?.(columnId) ?? false
    const defaultOperator: DataGridFilterOperator = isNumeric || isDate ? 'equals' : 'contains'
    const matches = isDate ? matchesDateCondition : isNumeric ? matchesNumericCondition : matchesTextCondition

    // Las condiciones vacias no filtran: solo cuentan las que tienen valor.
    const results = getFilterConditions(filterValue)
      .filter(isFilterConditionActive)
      .map((condition) => matches(value, condition, condition.operator ?? defaultOperator))
    if (!results.length) return true
    return filterValue.join === 'or' ? results.some(Boolean) : results.every(Boolean)
  }
}
