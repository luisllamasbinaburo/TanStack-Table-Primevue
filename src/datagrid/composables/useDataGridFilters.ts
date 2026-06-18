import { computed, onBeforeUnmount, ref, watch, type ComputedRef, type Ref } from 'vue'
import type { Column, ColumnFiltersState } from '@tanstack/vue-table'
import {
  normalizeFacetValue,
  parseDateValue,
  numericFilterOperators,
  textFilterOperators,
  dateFilterOperators,
  type DataGridFacetOption,
  type DataGridFilterValue,
} from '../filters'
import type { DataGridColumn, DataGridFilterOperator, DataGridI18n } from '../types'

export interface UseDataGridFiltersOptions<TData extends object> {
  i18n: ComputedRef<DataGridI18n>
  columnFilters: Ref<ColumnFiltersState>
  globalFilter: Ref<string>
  setGlobalFilterState: (value: string | ((old: string) => string)) => void
  isPaginated: ComputedRef<boolean>
  globalFilterDebounceMs: ComputedRef<number>
  filterableColumns: ComputedRef<DataGridColumn<TData>[]>
  isNumericFilterColumn: (columnId: string) => boolean
  isDateFilterColumn: (columnId: string) => boolean
  getColumnConfig: (columnId: string) => DataGridColumn<TData> | undefined
  getColumnFilterType: (columnId: string) => string
  getColumnFacetOptionLimit: (columnId: string) => number
  shouldShowFacetValues: (columnId: string) => boolean
  getColumnFilterOperators: (columnId: string) => DataGridFilterOperator[] | undefined
  formatCellValue: (columnId: string, value: unknown) => string
  resetPageIndex: () => void
  getTableColumn: (columnId: string) => Column<TData, unknown> | undefined
}

export function useDataGridFilters<TData extends object>(
  options: UseDataGridFiltersOptions<TData>
) {
  const openFilterId = ref<string | null>(null)
  const filterPanelPosition = ref({ top: 0, left: 0 })
  const optionSearch = ref<Record<string, string>>({})
  const selectedOperators = ref<Record<string, DataGridFilterOperator>>({})

  const globalFilterInput = ref(options.globalFilter.value)
  const isGlobalFilterPending = ref(false)
  let globalFilterTimer: ReturnType<typeof setTimeout> | null = null

  const filterPanelStyle = computed(() => ({
    top: `${filterPanelPosition.value.top}px`,
    left: `${filterPanelPosition.value.left}px`,
    maxHeight: `calc(100vh - ${filterPanelPosition.value.top + 16}px)`,
  }))

  const activeFiltersCount = computed(() =>
    options.columnFilters.value.length +
    (options.globalFilter.value.trim() ? 1 : 0)
  )

  const facetOptionsByColumn = computed<Record<string, DataGridFacetOption[]>>(() => {
    const entries: Record<string, DataGridFacetOption[]> = {}
    const columnId = openFilterId.value
    
    if (!columnId || !options.shouldShowFacetValues(columnId)) {
      return entries
    }

    const column = options.filterableColumns.value.find(c => c.id === columnId)
    if (!column) {
      return entries
    }

    const values = new Map<string, DataGridFacetOption>()
    const facetedValues = options.getTableColumn(columnId)?.getFacetedUniqueValues() ?? new Map<unknown, number>()

    for (const [rawValue, count] of facetedValues) {
      const value = normalizeFacetValue(rawValue)
      const existing = values.get(value)

      if (existing) {
        existing.count += count
      } else {
        values.set(value, {
          label: options.formatCellValue(columnId, rawValue),
          value,
          sortValue: rawValue,
          count,
        })
      }
    }

    entries[columnId] = Array.from(values.values()).sort((a, b) => {
      if (options.isNumericFilterColumn(columnId))
        return Number(a.sortValue) - Number(b.sortValue)
      if (options.isDateFilterColumn(columnId))
        return (parseDateValue(a.sortValue) ?? 0) - (parseDateValue(b.sortValue) ?? 0)
      return a.label.localeCompare(b.label)
    })

    return entries
  })

  watch(options.globalFilter, (value) => {
    if (!globalFilterTimer) {
      globalFilterInput.value = value
      isGlobalFilterPending.value = false
    }
  })

  // --- Column filter value access ---

  function getColumnFilterValue(columnId: string): DataGridFilterValue {
    const column = options.getTableColumn(columnId)
    const value = column?.getFilterValue() as DataGridFilterValue | undefined
    return {
      values: value?.values ?? [],
      operator: value?.operator ?? selectedOperators.value[columnId] ?? getDefaultFilterOperator(columnId),
      query: value?.query ?? '',
      min: value?.min ?? null,
      max: value?.max ?? null,
    }
  }

  function setColumnFilterValue(
    column: Column<TData, unknown>,
    patch: Partial<DataGridFilterValue>
  ) {
    const currentValue = getColumnFilterValue(column.id)
    const nextValue = { ...currentValue, ...patch }
    const hasValues = nextValue.values.length > 0
    const hasQuery = Boolean(nextValue.query?.trim())
    const hasMin = nextValue.min != null && (typeof nextValue.min === 'string' || !Number.isNaN(nextValue.min))
    const hasMax = nextValue.max != null && (typeof nextValue.max === 'string' || !Number.isNaN(nextValue.max))
    column.setFilterValue(
      hasValues || hasQuery || hasMin || hasMax ? nextValue : undefined
    )
  }

  function clearColumnFilter(column: Column<TData, unknown>) {
    column.setFilterValue(undefined)
    const { [column.id]: _removed, ...remainingOperators } = selectedOperators.value
    selectedOperators.value = remainingOperators
    optionSearch.value[column.id] = ''
  }

  function setOptionSearch(columnId: string, value: string) {
    optionSearch.value = { ...optionSearch.value, [columnId]: value }
  }

  // --- Facet value toggles ---

  function toggleFacetValue(column: Column<TData, unknown>, value: string) {
    const currentValue = getColumnFilterValue(column.id)
    const nextValues = currentValue.values.includes(value)
      ? currentValue.values.filter((item) => item !== value)
      : [...currentValue.values, value]
    setColumnFilterValue(column, { values: nextValues })
  }

  function toggleAllFacetValues(column: Column<TData, unknown>) {
    const currentValue = getColumnFilterValue(column.id)
    const opts = getFacetOptions(column.id)
    const allSelected = opts.every((opt) =>
      currentValue.values.includes(opt.value)
    )
    setColumnFilterValue(column, {
      values: allSelected ? [] : opts.map((opt) => opt.value),
    })
  }

  function getMatchedFacetOptions(columnId: string) {
    const search = (optionSearch.value[columnId] ?? '').trim().toLowerCase()
    const opts = facetOptionsByColumn.value[columnId] ?? []
    if (!search) return opts
    return opts.filter((opt) => opt.label.toLowerCase().includes(search))
  }

  function getFacetOptions(columnId: string) {
    return getMatchedFacetOptions(columnId).slice(
      0,
      options.getColumnFacetOptionLimit(columnId)
    )
  }

  function areVisibleFacetOptionsSelected(columnId: string) {
    const opts = getFacetOptions(columnId)
    const values = getColumnFilterValue(columnId).values
    return opts.length > 0 && opts.every((opt) => values.includes(opt.value))
  }

  // --- Numeric boundaries ---

  function setNumericBoundary(
    column: Column<TData, unknown>,
    field: 'min' | 'max',
    rawValue: string | number | undefined
  ) {
    const value = rawValue === '' ? null : Number(rawValue)
    setColumnFilterValue(column, { [field]: value })
  }

  function setDateBoundary(
    column: Column<TData, unknown>,
    field: 'min' | 'max',
    rawValue: string | undefined
  ) {
    const value = !rawValue || rawValue === '' ? null : rawValue
    setColumnFilterValue(column, { [field]: value })
  }

  // --- Operator / query ---

  function setFilterOperator(
    column: Column<TData, unknown>,
    operator: DataGridFilterOperator
  ) {
    selectedOperators.value = { ...selectedOperators.value, [column.id]: operator }
    const patch: Partial<DataGridFilterValue> = { operator }
    if (operator !== 'between') {
      patch.min = null
      patch.max = null
    }
    setColumnFilterValue(column, patch)
  }

  function setFilterQuery(
    column: Column<TData, unknown>,
    query: string | undefined
  ) {
    setColumnFilterValue(column, { query: query ?? '' })
  }

  function getFilterOperators(columnId: string) {
    const configuredOperators = options.getColumnFilterOperators(columnId)
    const operatorValues = options.isDateFilterColumn(columnId)
      ? dateFilterOperators
      : options.isNumericFilterColumn(columnId)
        ? numericFilterOperators
        : textFilterOperators
    const visibleOperators = configuredOperators
      ? operatorValues.filter((operator) => configuredOperators.includes(operator))
      : operatorValues
    const labels: Record<DataGridFilterOperator, string> = {
      contains: options.i18n.value.filterContains,
      notContains: options.i18n.value.filterNotContains,
      startsWith: options.i18n.value.filterStartsWith,
      endsWith: options.i18n.value.filterEndsWith,
      equals: options.i18n.value.filterEquals,
      notEquals: options.i18n.value.filterNotEquals,
      between: options.i18n.value.filterBetween,
      gt: options.i18n.value.filterGreaterThan,
      gte: options.i18n.value.filterGreaterThanOrEqual,
      lt: options.i18n.value.filterLessThan,
      lte: options.i18n.value.filterLessThanOrEqual,
    }
    return visibleOperators.map((value) => ({ value, label: labels[value] }))
  }

  function getDefaultFilterOperator(columnId: string): DataGridFilterOperator {
    const preferred = options.isNumericFilterColumn(columnId) || options.isDateFilterColumn(columnId)
      ? 'equals'
      : 'contains'
    const operators = getFilterOperators(columnId)
    return operators.some((operator) => operator.value === preferred)
      ? preferred
      : operators[0]?.value ?? preferred
  }

  function shouldShowOperatorFilter(columnId: string) {
    return options.getColumnFilterType(columnId) !== 'set'
  }

  function getFilterQueryPlaceholder(columnId: string) {
    const filter = options.getColumnConfig(columnId)?.filter
    if (filter && typeof filter === 'object' && filter.placeholder)
      return filter.placeholder
    if (options.isDateFilterColumn(columnId)) return 'YYYY-MM-DD'
    return options.isNumericFilterColumn(columnId)
      ? options.i18n.value.filterValuePlaceholder
      : options.i18n.value.filterTextPlaceholder
  }

  function hasColumnFilter(columnId: string) {
    return options.columnFilters.value.some((f) => f.id === columnId)
  }

  // --- Filter menu ---

  function toggleFilterMenu(columnId: string, event: MouseEvent) {
    if (openFilterId.value === columnId) {
      openFilterId.value = null
      return
    }

    const trigger = event.currentTarget as HTMLElement
    const rect = trigger.getBoundingClientRect()
    const panelWidth = 320
    const viewportPadding = 12
    const left = Math.min(
      Math.max(viewportPadding, rect.right - panelWidth),
      window.innerWidth - panelWidth - viewportPadding
    )

    filterPanelPosition.value = {
      top: Math.max(viewportPadding, rect.bottom + 8),
      left,
    }
    openFilterId.value = columnId
  }

  function closeFilterMenu() {
    openFilterId.value = null
  }

  // --- Global filter ---

  function applyGlobalFilter(value: string) {
    options.setGlobalFilterState(value)
    isGlobalFilterPending.value = false
    if (options.isPaginated.value) options.resetPageIndex()
  }

  function updateGlobalFilter(value: string | undefined) {
    const nextValue = value ?? ''
    globalFilterInput.value = nextValue
    isGlobalFilterPending.value = nextValue !== options.globalFilter.value

    if (globalFilterTimer) clearTimeout(globalFilterTimer)

    globalFilterTimer = setTimeout(() => {
      applyGlobalFilter(nextValue)
      globalFilterTimer = null
    }, options.globalFilterDebounceMs.value)
  }

  function flushGlobalFilter() {
    if (globalFilterTimer) {
      clearTimeout(globalFilterTimer)
      globalFilterTimer = null
    }
    applyGlobalFilter(globalFilterInput.value)
  }

  function resetFilterState() {
    globalFilterInput.value = ''
    isGlobalFilterPending.value = false
    if (globalFilterTimer) {
      clearTimeout(globalFilterTimer)
      globalFilterTimer = null
    }
    optionSearch.value = {}
    selectedOperators.value = {}
    openFilterId.value = null
  }

  onBeforeUnmount(() => {
    if (globalFilterTimer) clearTimeout(globalFilterTimer)
  })

  return {
    openFilterId,
    filterPanelPosition,
    optionSearch,
    filterPanelStyle,
    globalFilterInput,
    isGlobalFilterPending,
    activeFiltersCount,
    facetOptionsByColumn,
    getColumnFilterValue,
    setColumnFilterValue,
    clearColumnFilter,
    setOptionSearch,
    toggleFacetValue,
    toggleAllFacetValues,
    getFacetOptions,
    areVisibleFacetOptionsSelected,
    setNumericBoundary,
    setDateBoundary,
    setFilterOperator,
    setFilterQuery,
    getFilterOperators,
    shouldShowOperatorFilter,
    getFilterQueryPlaceholder,
    hasColumnFilter,
    toggleFilterMenu,
    closeFilterMenu,
    updateGlobalFilter,
    flushGlobalFilter,
    resetFilterState,
  }
}
