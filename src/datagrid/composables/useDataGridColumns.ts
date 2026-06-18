import { computed, type ComputedRef, type Ref } from 'vue'
import type {
  DataGridColumn,
  DataGridColumnDefinition,
  DataGridColumnGroup,
  DataGridFilterType,
} from '../types'

export interface UseDataGridColumnsOptions<TData extends object> {
  columns: () => DataGridColumnDefinition<TData>[]
  localData: Ref<TData[]>
  grouping: Ref<string[]>
  facetOptionLimit: ComputedRef<number>
}

export function useDataGridColumns<TData extends object>(
  options: UseDataGridColumnsOptions<TData>
) {
  function isColumnGroup(
    definition: DataGridColumnDefinition<TData>
  ): definition is DataGridColumnGroup<TData> {
    return 'columns' in definition
  }

  const flatColumns = computed<DataGridColumn<TData>[]>(() =>
    options.columns().flatMap((def) =>
      isColumnGroup(def) ? def.columns : [def]
    )
  )

  const columnConfigById = computed<Record<string, DataGridColumn<TData>>>(() =>
    Object.fromEntries(flatColumns.value.map((col) => [col.id, col]))
  )

  const columnLabels = computed<Record<string, string>>(() =>
    Object.fromEntries(flatColumns.value.map((col) => [col.id, col.header]))
  )

  const editableColumnIds = computed(() =>
    new Set(
      flatColumns.value
        .filter((col) => col.editable)
        .map((col) => col.id)
    )
  )

  const numericColumns = computed(() =>
    new Set(
      flatColumns.value
        .filter((col) => col.type === 'number' || col.type === 'currency')
        .map((col) => col.id)
    )
  )

  const filterableColumns = computed(() =>
    flatColumns.value.filter((col) => isColumnFilterEnabled(col))
  )

  const groupableColumnOptions = computed(() =>
    flatColumns.value
      .filter((col) => col.enableGrouping)
      .map((col) => ({ label: col.header, value: col.id }))
  )

  const availableGroupingOptions = computed(() =>
    groupableColumnOptions.value.filter(
      (opt) => !options.grouping.value.includes(opt.value)
    )
  )

  const editorOptionSets = computed<Record<string, string[]>>(() => {
    const entries: Record<string, string[]> = {}
    for (const col of flatColumns.value) {
      const opts = resolveEditorOptions(col)
      if (opts.length) entries[col.id] = opts
    }
    return entries
  })

  function getColumnConfig(columnId: string) {
    return columnConfigById.value[columnId]
  }

  function isColumnFilterEnabled(column: DataGridColumn<TData>) {
    return column.enableFiltering !== false && column.filter !== false
  }

  function getDefaultFilterType(column: DataGridColumn<TData>): DataGridFilterType {
    if (column.type === 'currency') return 'currency'
    if (column.type === 'number') return 'number'
    if (column.type === 'date') return 'date'
    return 'text'
  }

  function getColumnFilterType(columnId: string): DataGridFilterType {
    const column = getColumnConfig(columnId)
    if (!column) return 'text'
    if (typeof column.filter === 'string') return column.filter
    if (column.filter && typeof column.filter === 'object' && column.filter.type)
      return column.filter.type
    return getDefaultFilterType(column)
  }

  function getColumnFilterOperators(columnId: string) {
    const filter = getColumnConfig(columnId)?.filter
    if (filter && typeof filter === 'object' && filter.operators?.length) {
      return filter.operators
    }
    return undefined
  }

  function shouldShowFacetValues(columnId: string) {
    const filter = getColumnConfig(columnId)?.filter
    if (filter && typeof filter === 'object' && filter.enableValues === false)
      return false
    return true
  }

  function getColumnFacetOptionLimit(columnId: string) {
    const filter = getColumnConfig(columnId)?.filter
    return filter && typeof filter === 'object' && filter.optionLimit
      ? filter.optionLimit
      : options.facetOptionLimit.value
  }

  function isNumericFilterColumn(columnId: string) {
    const filterType = getColumnFilterType(columnId)
    return filterType === 'number' || filterType === 'currency'
  }

  function isDateFilterColumn(columnId: string) {
    return getColumnFilterType(columnId) === 'date'
  }

  function resolveEditorOptions(column: DataGridColumn<TData>) {
    const rawOptions =
      typeof column.editorOptions === 'function'
        ? column.editorOptions(options.localData.value)
        : column.editorOptions
    return Array.from(new Set(rawOptions ?? []))
      .map(String)
      .sort((a, b) => a.localeCompare(b))
  }

  function getEditorType(columnId: string) {
    const column = getColumnConfig(columnId)
    if (column?.editor) return column.editor
    if (column?.type === 'date') return 'date'
    if (numericColumns.value.has(columnId)) return 'number'
    return 'text'
  }

  function getEditorListId(gridId: string, columnId: string) {
    return editorOptionSets.value[columnId]?.length
      ? `${gridId}-${columnId}-options`
      : undefined
  }

  return {
    flatColumns,
    columnConfigById,
    columnLabels,
    editableColumnIds,
    numericColumns,
    filterableColumns,
    groupableColumnOptions,
    availableGroupingOptions,
    editorOptionSets,
    isColumnGroup,
    getColumnConfig,
    isColumnFilterEnabled,
    getColumnFilterType,
    getColumnFilterOperators,
    shouldShowFacetValues,
    getColumnFacetOptionLimit,
    isNumericFilterColumn,
    isDateFilterColumn,
    getEditorType,
    getEditorListId,
  }
}
