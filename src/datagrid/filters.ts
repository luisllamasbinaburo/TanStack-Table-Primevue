import { rankItem } from '@tanstack/match-sorter-utils'
import type { FilterFn } from '@tanstack/vue-table'
import type { DataGridFilterOperator } from './types'

export type DataGridFilterValue = {
  values: string[]
  operator?: DataGridFilterOperator
  query?: string
  min?: number | null
  max?: number | null
}

export type DataGridFacetOption = {
  label: string
  value: string
  sortValue: unknown
  count: number
}

export const textFilterOperators: { label: string; value: DataGridFilterOperator }[] = [
  { label: 'Contiene', value: 'contains' },
  { label: 'No contiene', value: 'notContains' },
  { label: 'Empieza por', value: 'startsWith' },
  { label: 'Termina en', value: 'endsWith' },
  { label: 'Igual a', value: 'equals' },
  { label: 'Distinto de', value: 'notEquals' },
]

export const numericFilterOperators: { label: string; value: DataGridFilterOperator }[] = [
  { label: 'Entre', value: 'between' },
  { label: 'Igual a', value: 'equals' },
  { label: 'Distinto de', value: 'notEquals' },
  { label: 'Mayor que', value: 'gt' },
  { label: 'Mayor o igual', value: 'gte' },
  { label: 'Menor que', value: 'lt' },
  { label: 'Menor o igual', value: 'lte' },
]

export function normalizeFacetValue(value: unknown) {
  if (value == null || value === '') return '(vacio)'
  return String(value)
}

export function createFuzzyFilter<TData>(): FilterFn<TData> {
  return (row, columnId, value, addMeta) => {
    const itemRank = rankItem(String(row.getValue(columnId) ?? ''), value)
    addMeta({ itemRank })
    return itemRank.passed
  }
}

export function createExcelFilter<TData>(
  isNumericFilterColumn: (columnId: string) => boolean
): FilterFn<TData> {
  return (row, columnId, rawValue) => {
    const filterValue = rawValue as DataGridFilterValue | undefined
    if (!filterValue) return true

    const value = row.getValue(columnId)
    const query = String(filterValue.query ?? '').trim()
    const operator = filterValue.operator ?? (isNumericFilterColumn(columnId) ? 'between' : 'contains')
    const normalizedValue = normalizeFacetValue(value)
    const hasValues = filterValue.values.length > 0
    const matchesValues = !hasValues || filterValue.values.includes(normalizedValue)

    if (!matchesValues) return false

    if (!isNumericFilterColumn(columnId)) {
      if (!query) return true

      const textValue = String(value ?? '').toLowerCase()
      const textQuery = query.toLowerCase()

      if (operator === 'startsWith') return textValue.startsWith(textQuery)
      if (operator === 'endsWith') return textValue.endsWith(textQuery)
      if (operator === 'equals') return textValue === textQuery
      if (operator === 'notEquals') return textValue !== textQuery
      if (operator === 'notContains') return !textValue.includes(textQuery)
      return textValue.includes(textQuery)
    }

    const numericValue = Number(value)
    const min = filterValue.min
    const max = filterValue.max
    const hasMin = min != null && !Number.isNaN(min)
    const hasMax = max != null && !Number.isNaN(max)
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

    const matchesMin = !hasMin || numericValue >= min
    const matchesMax = !hasMax || numericValue <= max

    return matchesMin && matchesMax
  }
}
