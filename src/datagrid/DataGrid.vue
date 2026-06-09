<script setup lang="ts" generic="TData extends object">
import type { ComputedRef } from 'vue'
import { computed, nextTick, onBeforeUnmount, onMounted, ref, shallowRef, watch, provide } from 'vue'
import {
  getCoreRowModel,
  getExpandedRowModel,
  getFilteredRowModel,
  getGroupedRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  useVueTable,
  type Column,
  type ColumnDef,
  type ColumnFiltersState,
  type ColumnPinningState,
  type ColumnSizingInfoState,
  type ColumnSizingState,
  type ExpandedState,
  type GroupingState,
  type PaginationState,
  type Row,
  type RowSelectionState,
  type SortingState,
  type VisibilityState,
} from '@tanstack/vue-table'
import DataGridFooter from './DataGridFooter.vue'
import DataGridRow from './DataGridRow.vue'
import DataGridHeader from './DataGridHeader.vue'
import DataGridToolbar from './DataGridToolbar.vue'
import { applyStateUpdater, useControllableState } from './composables/useControllableState'
import { useDirtyEdits } from './composables/useDirtyEdits'
import { useVirtualRows } from './composables/useVirtualRows'
import { useDataGridFormatters } from './composables/useDataGridFormatters'
import { useDataGridSelection } from './composables/useDataGridSelection'
import { useDataGridEditing } from './composables/useDataGridEditing'
import { useDataGridClipboard } from './composables/useDataGridClipboard'
import { useDataGridColumns } from './composables/useDataGridColumns'
import { useDataGridFilters } from './composables/useDataGridFilters'
import { useDataGridKeyboard } from './composables/useDataGridKeyboard'
import { useDataGridExport } from './composables/useDataGridExport'
import { createExcelFilter, createFuzzyFilter } from './filters'
import './DataGrid.shared.css'
import type {
  DataGridCellPosition,
  DataGridColumn,
  DataGridProps,
  DataGridRowId,
  DataGridTone,
  DataGridI18n,
} from './types'
import {
  cloneRows,
  createRowIdIndex,
  getColumnRawValue,
  resolveRowId as resolveDataGridRowId,
  setColumnRawValue,
} from './utils/rows'

defineOptions({ name: 'DataGrid' })

const props = withDefaults(defineProps<DataGridProps<TData>>(), {
  showEditActions: true,
  i18n: () => ({}),
})

const defaultI18n: DataGridI18n = {
  loadingText: 'Cargando datos...',
  emptyText: 'No hay resultados con los filtros actuales.',
  exportToCsv: 'Exportar a CSV',
  contextMenu: 'Menu contextual',
  editCell: 'Editar celda',
  copySelection: 'Copiar seleccion',
  selectRow: 'Seleccionar fila',
  clearSelection: 'Limpiar seleccion',
  searchPlaceholder: 'Buscar en toda la tabla...',
  searching: 'Buscando...',
  clearFilters: 'Limpiar filtros',
  clear: 'Limpiar',
  groupByColumn: 'Agrupar por columna',
  ungroupColumn: 'Desagrupar',
  selectedRows: 'Filas seleccionadas',
  selectedCells: 'Celdas seleccionadas',
  saveChanges: 'Guardar cambios',
  cancelChanges: 'Descartar',
  pendingChanges: 'cambios pendientes',
  resetTable: 'Restablecer tabla',
  resetColumns: 'Reset columnas',
  columns: 'Columnas',
  visibleColumns: 'Columnas visibles',
  options: 'Opciones',
  selectVisibleRows: 'Seleccionar filas visibles',
  sortByColumn: 'Ordenar por',
  filterColumn: 'Filtrar',
  resizeColumn: 'Redimensionar columna',
  groupRows: 'Agrupar filas',
  groupBy: 'Agrupar por',
  dragHeaderHere: 'Arrastra una cabecera aqui',
  pinColumnLeft: 'Fijar a la izquierda',
  pinColumnRight: 'Fijar a la derecha',
  unpinColumn: 'Desfijar columna',
  undoCellEdit: 'Revertir esta celda',
  filterForColumn: 'Filtro de',
  closeFilter: 'Cerrar filtro',
  filterMin: 'Min',
  filterMax: 'Max',
  searchValues: 'Buscar valores',
  selectAllValues: 'Seleccionar todos',
  done: 'Hecho',
  validating: 'Validando...',
  rowsPerPage: 'Filas por pagina',
  firstPage: 'Primera pagina',
  previousPage: 'Pagina anterior',
  nextPage: 'Pagina siguiente',
  lastPage: 'Ultima pagina',
  goToStart: 'Ir al inicio',
  goToEnd: 'Ir al final',
  page: 'Pagina',
  of: 'de',
  filteredRows: 'filtradas',
  rows: 'filas',
  renderedRows: 'renderizadas',
}

const mergedI18n = computed(() => ({ ...defaultI18n, ...props.i18n }))
provide('dg-i18n', mergedI18n)

const emit = defineEmits<{
  'update:data': [rows: TData[]]
  'update:sorting': [state: SortingState]
  'update:columnFilters': [state: ColumnFiltersState]
  'update:columnVisibility': [state: VisibilityState]
  'update:grouping': [state: GroupingState]
  'update:expanded': [state: ExpandedState]
  'update:columnSizing': [state: ColumnSizingState]
  'update:globalFilter': [state: string]
  'update:selection': [state: import('./types').DataGridSelectionChange]
  'update:pagination': [state: PaginationState]
  'cell-edit': [payload: import('./types').DataGridCellEdit<TData>]
  'edit-save': [payload: { rows: TData[]; changes: import('./types').DataGridPendingEdit<TData>[] }]
  'edit-revert': []
  'selection-change': [payload: import('./types').DataGridSelectionChange]
}>()

// ── Constants ──────────────────────────────────────────────────────────────────
const SELECT_COLUMN_ID = '__select__'
const DEFAULT_FACET_OPTION_LIMIT = 250
const DEFAULT_ROW_HEIGHT = 52
const DEFAULT_DENSE_ROW_HEIGHT = 40
const DEFAULT_GLOBAL_FILTER_DEBOUNCE_MS = 250
const DEFAULT_PAGE_SIZE = 100
const DEFAULT_PAGE_SIZE_OPTIONS = [25, 50, 100, 250, 500]

// ── Derived props ──────────────────────────────────────────────────────────────
const locale = computed(() => props.locale ?? 'es-ES')
const currency = computed(() => props.currency ?? 'USD')
const density = computed(() => props.density ?? 'comfortable')
const rowHeight = computed(() =>
  props.rowHeight ?? (density.value === 'dense' ? DEFAULT_DENSE_ROW_HEIGHT : DEFAULT_ROW_HEIGHT)
)
const facetOptionLimit = computed(() => props.facetOptionLimit ?? DEFAULT_FACET_OPTION_LIMIT)
const globalFilterDebounceMs = computed(() => props.globalFilterDebounceMs ?? DEFAULT_GLOBAL_FILTER_DEBOUNCE_MS)
const searchPlaceholder = computed(() => props.globalSearchPlaceholder ?? mergedI18n.value.searchPlaceholder)
const emptyText = computed(() => props.emptyText ?? mergedI18n.value.emptyText)
const paginationMode = computed(() => props.paginationMode ?? 'paginated')
const isPaginated = computed(() => paginationMode.value === 'paginated')
const pageSizeOptions = computed(() => props.pageSizeOptions ?? DEFAULT_PAGE_SIZE_OPTIONS)
const editMode = computed(() => props.editMode ?? 'buffered')
const showEditActions = computed(() => props.showEditActions ?? true)
const ariaLabel = computed(() => props.ariaLabel ?? 'Rejilla de datos')
const rootClasses = computed(() => [
  `data-grid-${density.value}`,
  {
    'data-grid-vertical-lines': props.verticalLines,
    'data-grid-striped-rows': props.stripedRows,
  },
])

// ── Controllable state ─────────────────────────────────────────────────────────
const { state: globalFilter, setState: setGlobalFilterState, resetState: resetGlobalFilterState } = useControllableState<string>({
  controlled: () => props.globalFilter,
  initial: () => '',
  emit: (state) => emit('update:globalFilter', state),
})
const { state: sorting, setState: setSortingState, resetState: resetSortingState } = useControllableState<SortingState>({
  controlled: () => props.sorting,
  initial: () => [...(props.initialSorting ?? [])],
  emit: (state) => emit('update:sorting', state),
})
const { state: columnFilters, setState: setColumnFiltersState, resetState: resetColumnFiltersState } = useControllableState<ColumnFiltersState>({
  controlled: () => props.columnFilters,
  initial: () => [...(props.initialColumnFilters ?? [])],
  emit: (state) => emit('update:columnFilters', state),
})
const { state: columnVisibility, setState: setColumnVisibilityState, resetState: resetColumnVisibilityState } = useControllableState<VisibilityState>({
  controlled: () => props.columnVisibility,
  initial: () => ({ ...(props.initialColumnVisibility ?? {}) }),
  emit: (state) => emit('update:columnVisibility', state),
})
const { state: grouping, setState: setGroupingState, resetState: resetGroupingState } = useControllableState<GroupingState>({
  controlled: () => props.grouping,
  initial: () => [...(props.initialGrouping ?? [])],
  emit: (state) => emit('update:grouping', state),
})
const { state: expanded, setState: setExpandedState, resetState: resetExpandedState } = useControllableState<ExpandedState>({
  controlled: () => props.expanded,
  initial: () => (props.initialGrouping?.length ? true : {}),
  emit: (state) => emit('update:expanded', state),
})
const { state: columnSizing, setState: setColumnSizingState, resetState: resetColumnSizingState } = useControllableState<ColumnSizingState>({
  controlled: () => props.columnSizing,
  initial: () => ({}),
  emit: (state) => emit('update:columnSizing', state),
})
const { state: pagination, setState: setPaginationState, resetState: resetPaginationState } = useControllableState<PaginationState>({
  controlled: () => props.pagination,
  initial: () => ({ pageIndex: 0, pageSize: DEFAULT_PAGE_SIZE, ...(props.initialPagination ?? {}) }),
  emit: (state) => emit('update:pagination', state),
})
function getDefaultColumnPinning(): ColumnPinningState {
  return {
    left: [SELECT_COLUMN_ID],
    right: [],
  }
}

const columnPinning = ref<ColumnPinningState>(getDefaultColumnPinning())
const columnSizingInfo = ref<ColumnSizingInfoState>({
  columnSizingStart: [],
  deltaOffset: null,
  deltaPercentage: null,
  isResizingColumn: false,
  startOffset: null,
  startSize: null,
})

// ── UI state ───────────────────────────────────────────────────────────────────
const columnsMenuOpen = ref(false)
const optionsMenuOpen = ref(false)
const gridId = `data-grid-${Math.random().toString(36).slice(2)}`
const gridRoot = ref<HTMLElement | null>(null)
const tableContainer = ref<HTMLDivElement | null>(null)

type DataGridContextMenuTarget = {
  rowId: string
  columnId: string
  row: Row<TData>
  column: Column<TData, unknown>
}

const contextMenuOpen = ref(false)
const contextMenuTop = ref(0)
const contextMenuLeft = ref(0)
const contextMenuTarget = shallowRef<DataGridContextMenuTarget | null>(null)
const contextMenuStyle = computed(() => ({
  top: `${contextMenuTop.value}px`,
  left: `${contextMenuLeft.value}px`,
}))

// ── Local data ─────────────────────────────────────────────────────────────────
const localData = shallowRef<TData[]>(cloneRows(props.data))
const sourceData = computed(() => props.data)
const isHydratingData = ref(true)
const rowSelection = ref<RowSelectionState>({})

// ── Column composable ──────────────────────────────────────────────────────────
const {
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
  getEditorType,
  getEditorListId,
} = useDataGridColumns<TData>({
  columns: () => props.columns,
  localData,
  grouping,
  facetOptionLimit,
})

// ── Formatters (single source — no duplicates) ─────────────────────────────────
const {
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
  isNumericColumn,
} = useDataGridFormatters(locale, currency, columnConfigById, numericColumns)

// ── Dirty edits ────────────────────────────────────────────────────────────────
const {
  pendingEdits,
  pendingEditCount,
  pendingEditList,
  hasPendingEdits,
  isSavingEdits,
  saveError,
  setPendingEdit,
  clearPendingEdits,
  removePendingEdit,
  hasPendingEdit,
} = useDirtyEdits<TData>()

// ── Filter functions ───────────────────────────────────────────────────────────
const fuzzyFilter = createFuzzyFilter<TData>()
const excelFilter = createExcelFilter<TData>(isNumericFilterColumn)

// ── TanStack column definitions ────────────────────────────────────────────────
function getColumnSortingFn(column: DataGridColumn<TData>) {
  if (column.sortingFn) return column.sortingFn
  return column.type === 'text' ? 'text' : 'basic'
}

function createColumnDefinition(column: DataGridColumn<TData>): ColumnDef<TData, unknown> {
  return {
    id: column.id,
    header: column.header,
    accessorFn: (row) => getColumnRawValue(row, column),
    size: column.size,
    minSize: column.minSize,
    maxSize: column.maxSize,
    filterFn: excelFilter,
    aggregationFn: column.aggregation,
    enableSorting: column.enableSorting ?? true,
    sortingFn: getColumnSortingFn(column),
    enableColumnFilter: isColumnFilterEnabled(column),
    enableGrouping: column.enableGrouping ?? false,
    enableHiding: column.enableHiding ?? true,
    enableResizing: column.enableResizing ?? true,
  }
}

const columnDefinitions = computed<ColumnDef<TData, unknown>[]>(() => [
  {
    id: SELECT_COLUMN_ID,
    header: '',
    size: 44,
    minSize: 44,
    maxSize: 44,
    enableHiding: false,
    enableSorting: false,
    enableColumnFilter: false,
    enableGrouping: false,
    enableResizing: false,
    enablePinning: false,
  },
  ...props.columns.map((definition) => {
    if (isColumnGroup(definition)) {
      return {
        id: definition.id,
        header: definition.header,
        columns: definition.columns.map(createColumnDefinition),
      }
    }
    return createColumnDefinition(definition)
  }),
])

// ── Table instance ─────────────────────────────────────────────────────────────
const dataRef = computed(() => localData.value)

const table = useVueTable<TData>({
  get data() { return dataRef.value },
  get columns() { return columnDefinitions.value },
  columnResizeMode: 'onChange',
  columnResizeDirection: 'ltr',
  groupedColumnMode: 'remove',
  get manualPagination() { return !isPaginated.value },
  state: {
    get sorting() { return sorting.value },
    get columnFilters() { return columnFilters.value },
    get columnVisibility() { return columnVisibility.value },
    get rowSelection() { return rowSelection.value },
    get grouping() { return grouping.value },
    get expanded() { return expanded.value },
    get columnSizing() { return columnSizing.value },
    get columnSizingInfo() { return columnSizingInfo.value },
    get globalFilter() { return globalFilter.value },
    get pagination() { return pagination.value },
    get columnPinning() { return columnPinning.value },
  },
  onSortingChange: (updater) => {
    setSortingState(updater)
    if (isPaginated.value) table.setPageIndex(0)
  },
  onColumnFiltersChange: (updater) => {
    setColumnFiltersState(updater)
    if (isPaginated.value) table.setPageIndex(0)
  },
  onColumnVisibilityChange: (updater) => setColumnVisibilityState(updater),
  onRowSelectionChange: (updater) => {
    rowSelection.value = typeof updater === 'function' ? updater(rowSelection.value) : updater
  },
  onGroupingChange: (updater) => {
    const nextGrouping = applyStateUpdater(updater, grouping.value)
    setGroupingState(nextGrouping)
    setExpandedState(nextGrouping.length ? true : {})
    if (isPaginated.value) table.setPageIndex(0)
  },
  onExpandedChange: (updater) => setExpandedState(updater),
  onColumnSizingChange: (updater) => setColumnSizingState(updater),
  onColumnSizingInfoChange: (updater) => {
    columnSizingInfo.value = typeof updater === 'function' ? updater(columnSizingInfo.value) : updater
  },
  onColumnPinningChange: (updater) => {
    columnPinning.value = applyStateUpdater(updater, columnPinning.value)
  },
  onGlobalFilterChange: (value) => setGlobalFilterState(String(value ?? '')),
  onPaginationChange: (updater) => setPaginationState(updater),
  globalFilterFn: fuzzyFilter,
  getRowId: (row, index) => String(resolveRowId(row, index)),
  getCoreRowModel: getCoreRowModel(),
  getSortedRowModel: getSortedRowModel(),
  getFilteredRowModel: getFilteredRowModel(),
  getGroupedRowModel: getGroupedRowModel(),
  getExpandedRowModel: getExpandedRowModel(),
  getPaginationRowModel: getPaginationRowModel(),
})

// ── Row computeds ──────────────────────────────────────────────────────────────
const visibleGridColumnCount = computed(() => table.getVisibleLeafColumns().length)
const visibleDataColumnIds: ComputedRef<string[]> = computed(() =>
  table.getVisibleLeafColumns()
    .map((column) => column.id)
    .filter((columnId) => columnId !== SELECT_COLUMN_ID)
)
const rowsBeforePagination: ComputedRef<Row<TData>[]> = computed(() => table.getPrePaginationRowModel().rows)
const rowsBeforeExpansion: ComputedRef<Row<TData>[]> = computed(() => table.getPreExpandedRowModel().rows)
const filteredCount = computed(() => table.getFilteredRowModel().flatRows.length)
const pageCount = computed(() => Math.max(1, Math.ceil(filteredCount.value / pagination.value.pageSize)))
const currentPage = computed(() => Math.min(pagination.value.pageIndex + 1, pageCount.value))
const visibleRows: ComputedRef<Row<TData>[]> = computed(() => {
  if (!isPaginated.value) return rowsBeforePagination.value
  const pageStart = pagination.value.pageIndex * pagination.value.pageSize
  const pageEnd = pageStart + pagination.value.pageSize
  if (!grouping.value.length) {
    return rowsBeforePagination.value.slice(pageStart, pageEnd)
  }
  return getGroupedPageRows(rowsBeforeExpansion.value, pageStart, pageEnd)
})
const visibleDataRows: ComputedRef<Row<TData>[]> = computed(() =>
  visibleRows.value.filter((row) => !row.getIsGrouped())
)
const visibleRowIds: ComputedRef<string[]> = computed(() => visibleDataRows.value.map((row: Row<TData>) => row.id))
const visibleRowIdIndex: ComputedRef<Map<string, number>> = computed(() =>
  new Map(visibleRowIds.value.map((rowId: string, index: number) => [rowId, index]))
)
const visibleDisplayRowIdIndex: ComputedRef<Map<string, number>> = computed(() =>
  new Map(visibleRows.value.map((row: Row<TData>, index: number) => [row.id, index]))
)
const visibleRowNumberById: ComputedRef<Map<string, number>> = computed(() => {
  const offset = isPaginated.value ? pagination.value.pageIndex * pagination.value.pageSize : 0
  return new Map(visibleDataRows.value.map((row, index) => [row.id, offset + index + 1]))
})
const localRowIdIndex = computed(() => createRowIdIndex(localData.value, props.rowKey))
const sourceRowIdIndex: ComputedRef<Map<string, number>> = computed(() => createRowIdIndex(props.data, props.rowKey))

// ── Virtual rows ───────────────────────────────────────────────────────────────
const {
  rowVirtualizer,
  virtualRows,
  virtualPaddingTop,
  virtualPaddingBottom,
  renderedRows,
} = useVirtualRows<TData>({
  rows: visibleRows,
  scrollElement: tableContainer,
  rowHeight,
})

const isDataLoading = computed(() => Boolean(props.loading) || isHydratingData.value)
const showVirtualSkeleton = computed(() =>
  !isDataLoading.value
    && rowVirtualizer.value.isScrolling
    && visibleRows.value.length > 1000
    && !editingCell.value
)

// ── Filters composable ─────────────────────────────────────────────────────────
const {
  openFilterId,
  optionSearch,
  filterPanelStyle,
  globalFilterInput,
  isGlobalFilterPending,
  activeFiltersCount,
  getColumnFilterValue,
  clearColumnFilter,
  setOptionSearch,
  toggleFacetValue,
  toggleAllFacetValues,
  getFacetOptions,
  areVisibleFacetOptionsSelected,
  setNumericBoundary,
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
} = useDataGridFilters<TData>({
  localData,
  columnFilters,
  globalFilter,
  setGlobalFilterState: (v) => {
    if (typeof v === 'function') setGlobalFilterState(v)
    else setGlobalFilterState(v)
  },
  isPaginated,
  globalFilterDebounceMs,
  filterableColumns,
  isNumericFilterColumn,
  getColumnConfig,
  getColumnFilterType,
  getColumnFacetOptionLimit,
  shouldShowFacetValues,
  getColumnFilterOperators,
  formatCellValue,
  resetPageIndex: () => table.setPageIndex(0),
  getTableColumn: (columnId) => table.getColumn(columnId),
})

// ── Selection ──────────────────────────────────────────────────────────────────
const propsSelectionRef = computed(() => props.selection)
const {
  selectedCells,
  selectedRows,
  focusCell,
  anchorCell,
  cellKey,
  isCellSelected,
  isActiveCell,
  isRowSelected,
  clearSelection,
  handleCellPointerDown,
  handleCellPointerEnter,
  handleRowPointerDown,
  handleRowPointerEnter,
  handleSelectAllVisibleRows,
  endDragSelection,
  getCellRange,
  syncTanStackRowSelection,
} = useDataGridSelection<TData>(
  propsSelectionRef,
  rowSelection,
  visibleRowIds,
  visibleRowIdIndex,
  visibleDataColumnIds,
  visibleDataRows,
  () => gridRoot.value?.focus({ preventScroll: true }),
  emit
)

// ── Clipboard ──────────────────────────────────────────────────────────────────
const { handleCopy, copySelectionToClipboard } = useDataGridClipboard<TData>(
  selectedCells,
  selectedRows,
  visibleRowIds,
  visibleDataColumnIds,
  visibleDataRows,
  formatClipboardValue,
  getRenderedCellValue,
  cellKey
)

// ── Export ─────────────────────────────────────────────────────────────────────
const { exportCsv } = useDataGridExport<TData>({
  table,
  visibleRows: visibleDataRows,
  selectedRows,
  selectedCells,
  selectColumnId: SELECT_COLUMN_ID,
  cellKey,
  getRenderedCellValue,
  formatClipboardValue,
})

// ── Keyboard composable ────────────────────────────────────────────────────────
// We use a deferred ref for startCellEdit to break the circular dependency
// between keyboard (needs startCellEdit) and editing (needs moveFromCell).
let startCellEditFn: (row: Row<TData>, columnId: string) => void = () => {}
let revertCellEditFn: (rowId: string, columnId: string) => void = () => {}

const {
  focusGrid,
  handleKeyDown,
  moveFromCell,
} = useDataGridKeyboard<TData>({
  gridRoot,
  visibleRowIds,
  visibleDataColumnIds,
  visibleRowIdIndex,
  visibleDisplayRowIdIndex,
  visibleRows,
  visibleDataRows,
  selectedRows,
  selectedCells,
  focusCell,
  anchorCell,
  getCellRange,
  syncTanStackRowSelection,
  rowVirtualizer,
  cellKey,
  hasPendingEdit,
  revertCellEdit: (rowId, columnId) => revertCellEditFn(rowId, columnId),
  startCellEdit: (row, columnId) => startCellEditFn(row, columnId),
  clearSelection,
})

// ── Editing composable ─────────────────────────────────────────────────────────
const editorInput = ref<HTMLInputElement | null>(null)

const {
  editingCell,
  editDraft,
  editError,
  editValidationPending,
  canEditCell,
  startCellEdit,
  cancelEdit,
  commitEdit,
  updateCellValue,
  getCellValueUpdater,
  savePendingChanges,
  revertPendingChanges,
  revertCellEdit,
} = useDataGridEditing<TData>({
  sourceData,
  localData,
  editableColumnIds,
  grouping,
  editMode,
  pendingEdits,
  pendingEditList,
  hasPendingEdits,
  isSavingEdits,
  saveError,
  setPendingEdit,
  clearPendingEdits,
  removePendingEdit,
  hasPendingEdit,
  getColumnConfig,
  getColumnRawValue,
  setColumnRawValue,
  isReadonlyCell,
  resolveAccessFlag,
  editorOptionSets,
  sourceRowIdIndex,
  findLocalDataIndex,
  cellKey,
  cloneRows,
  syncTanStackRowSelection,
  focusGrid,
  moveFromCell: (source, rD, cD, ext) => moveFromCell(source, rD, cD, ext),
  emit,
  props,
  selectedRows,
  selectedCells,
  anchorCell,
  focusCell,
  editorInput,
})

// Wire up deferred reference
startCellEditFn = startCellEdit
revertCellEditFn = revertCellEdit

// ── Helper functions ───────────────────────────────────────────────────────────
function resolveRowId(row: TData, index: number): DataGridRowId {
  return resolveDataGridRowId(row, index, props.rowKey)
}

function findLocalDataIndex(rowId: string) {
  return localRowIdIndex.value.get(rowId) ?? -1
}

function resolveAccessFlag(
  flag: boolean | ((context: { column: DataGridColumn<TData>; row?: TData; value: unknown }) => boolean) | undefined,
  column: DataGridColumn<TData>,
  row: TData | undefined,
  value: unknown
) {
  return typeof flag === 'function' ? flag({ column, row, value }) : flag
}

function isReadonlyCell(row: Row<TData>, columnId: string) {
  const column = getColumnConfig(columnId)
  if (!column) return true
  const value = row.getValue(columnId)
  const gridReadonly = resolveAccessFlag(props.readonly, column, row.original, value)
  const columnReadonly = resolveAccessFlag(column.readonly, column, row.original, value)
  return Boolean(gridReadonly || columnReadonly)
}

function getRenderedCellValue(row: Row<TData>, columnId: string) {
  return pendingEdits.value.get(cellKey(row.id, columnId))?.value ?? row.getValue(columnId)
}

function setEditorInput(element: HTMLInputElement | null) {
  editorInput.value = element
}

function getEditorListIdForRow(columnId: string) {
  return getEditorListId(gridId, columnId)
}

const contextMenuColumnLabel = computed(() => {
  const target = contextMenuTarget.value
  if (!target || target.columnId === SELECT_COLUMN_ID) return ''
  return columnLabels.value[target.columnId] ?? target.columnId
})
const contextMenuPinState = computed(() => contextMenuTarget.value?.column.getIsPinned() ?? false)
const contextMenuCanPin = computed(() =>
  Boolean(contextMenuTarget.value && contextMenuTarget.value.columnId !== SELECT_COLUMN_ID && contextMenuTarget.value.column.getCanPin())
)
const contextMenuCanEdit = computed(() =>
  Boolean(
    contextMenuTarget.value
      && contextMenuTarget.value.columnId !== SELECT_COLUMN_ID
      && canEditCell(contextMenuTarget.value.row, contextMenuTarget.value.columnId)
  )
)
const contextMenuHasPendingEdit = computed(() =>
  Boolean(
    contextMenuTarget.value
      && contextMenuTarget.value.columnId !== SELECT_COLUMN_ID
      && hasPendingEdit(cellKey(contextMenuTarget.value.rowId, contextMenuTarget.value.columnId))
  )
)
const contextMenuHasSelection = computed(() => selectedRows.value.size > 0 || selectedCells.value.size > 0)

function findContextMenuTarget(event: MouseEvent): DataGridContextMenuTarget | null {
  const eventTarget = event.target as HTMLElement | null
  const cellElement = eventTarget?.closest('td[data-row-id][data-column-id]') as HTMLElement | null
  if (!cellElement || !tableContainer.value?.contains(cellElement)) return null

  const rowId = cellElement.dataset.rowId
  const columnId = cellElement.dataset.columnId
  if (!rowId || !columnId) return null

  const row = visibleDataRows.value.find((item) => item.id === rowId)
  const column = table.getColumn(columnId)
  if (!row || !column) return null

  return { rowId, columnId, row, column }
}

function updateSelectionForContextMenu(target: DataGridContextMenuTarget) {
  if (target.columnId === SELECT_COLUMN_ID) {
    if (selectedRows.value.has(target.rowId)) return

    selectedCells.value = new Set()
    selectedRows.value = new Set([target.rowId])
    anchorCell.value = null
    focusCell.value = null
    syncTanStackRowSelection(selectedRows.value)
    return
  }

  const key = cellKey(target.rowId, target.columnId)
  if (selectedCells.value.has(key) || selectedRows.value.has(target.rowId)) return

  const position = { rowId: target.rowId, columnId: target.columnId }
  selectedRows.value = new Set()
  selectedCells.value = new Set([key])
  anchorCell.value = position
  focusCell.value = position
  syncTanStackRowSelection(selectedRows.value)
}

function positionContextMenu(event: MouseEvent) {
  const padding = 8
  const estimatedWidth = 238
  const estimatedHeight = 318
  const maxLeft = Math.max(padding, window.innerWidth - estimatedWidth - padding)
  const maxTop = Math.max(padding, window.innerHeight - estimatedHeight - padding)

  contextMenuLeft.value = Math.min(Math.max(event.clientX, padding), maxLeft)
  contextMenuTop.value = Math.min(Math.max(event.clientY, padding), maxTop)
}

function closeContextMenu() {
  contextMenuOpen.value = false
  contextMenuTarget.value = null
}

function handleGridContextMenu(event: MouseEvent) {
  event.preventDefault()

  const target = findContextMenuTarget(event)
  if (!target) {
    closeContextMenu()
    return
  }

  closeFilterMenu()
  columnsMenuOpen.value = false
  optionsMenuOpen.value = false
  updateSelectionForContextMenu(target)
  contextMenuTarget.value = target
  positionContextMenu(event)
  contextMenuOpen.value = true
}

function handleTableScroll() {
  closeFilterMenu()
  closeContextMenu()
}

function handleContextEditCell() {
  const target = contextMenuTarget.value
  if (!target || !contextMenuCanEdit.value) return

  closeContextMenu()
  startCellEdit(target.row, target.columnId)
}

async function handleContextCopySelection() {
  await copySelectionToClipboard()
  closeContextMenu()
  focusGrid()
}

function handleContextSelectRow() {
  const target = contextMenuTarget.value
  if (!target) return

  selectedCells.value = new Set()
  selectedRows.value = new Set([target.rowId])
  anchorCell.value = null
  focusCell.value = null
  syncTanStackRowSelection(selectedRows.value)
  closeContextMenu()
  focusGrid()
}

function handleContextClearSelection() {
  clearSelection()
  closeContextMenu()
  focusGrid()
}

function handleContextRevertCell() {
  const target = contextMenuTarget.value
  if (!target || !contextMenuHasPendingEdit.value) return

  revertCellEdit(target.rowId, target.columnId)
  closeContextMenu()
  focusGrid()
}

function handleContextExportCsv() {
  exportCsv()
  closeContextMenu()
  focusGrid()
}

function handleContextPinColumn(pin: 'left' | 'right' | false) {
  const target = contextMenuTarget.value
  if (!target || !contextMenuCanPin.value) return

  target.column.pin(pin)
  closeContextMenu()
  focusGrid()
}

// ── Pagination ─────────────────────────────────────────────────────────────────
function clampPageIndex(pageIndex: number) {
  return Math.min(Math.max(pageIndex, 0), pageCount.value - 1)
}

function setPageIndex(pageIndex: number) {
  setPaginationState({ ...pagination.value, pageIndex: clampPageIndex(pageIndex) })
}

function setPageSize(pageSize: number) {
  setPaginationState({ pageIndex: 0, pageSize })
}

function getCurrentPageDataRowCount() {
  if (!isPaginated.value) return visibleDataRows.value.length
  const pageStart = pagination.value.pageIndex * pagination.value.pageSize
  return Math.max(0, Math.min(pagination.value.pageSize, filteredCount.value - pageStart))
}

function getGroupedPageRows(rows: Row<TData>[], pageStart: number, pageEnd: number) {
  const nextRows: Row<TData>[] = []
  let dataRowIndex = 0

  function visit(pageRows: Row<TData>[]) {
    for (const row of pageRows) {
      if (row.getIsGrouped()) {
        const groupStart = dataRowIndex
        const leafCount = row.getLeafRows().length
        const groupEnd = groupStart + leafCount
        const intersectsPage = groupStart < pageEnd && groupEnd > pageStart

        if (intersectsPage) {
          nextRows.push(row)
          if (row.getIsExpanded()) {
            visit(row.subRows)
          } else {
            dataRowIndex += leafCount
          }
        } else {
          dataRowIndex += leafCount
        }
        continue
      }

      if (dataRowIndex >= pageStart && dataRowIndex < pageEnd) {
        nextRows.push(row)
      }
      dataRowIndex += 1
    }
  }

  visit(rows)
  return nextRows
}

// ── Grouping / Drag-and-drop ───────────────────────────────────────────────────
function handleHeaderDragStart(event: DragEvent, column: Column<TData, unknown>) {
  if (!column.getCanGroup()) {
    event.preventDefault()
    return
  }
  event.dataTransfer?.setData('text/plain', column.id)
  event.dataTransfer?.setData('application/x-data-grid-column', column.id)
  if (event.dataTransfer) event.dataTransfer.effectAllowed = 'copyMove'
}

function handleGroupDrop(event: DragEvent) {
  const columnId = event.dataTransfer?.getData('application/x-data-grid-column')
    || event.dataTransfer?.getData('text/plain')
  if (!columnId || !groupableColumnOptions.value.some((option) => option.value === columnId)) return
  table.setGrouping((old) => old.includes(columnId) ? old : [...old, columnId])
}

function removeGrouping(columnId: string) {
  table.setGrouping((old) => old.filter((item) => item !== columnId))
}

function toggleGrouping(columnId: string) {
  table.setGrouping((old) =>
    old.includes(columnId) ? old.filter((item) => item !== columnId) : [...old, columnId]
  )
}

// ── Display helpers ────────────────────────────────────────────────────────────
function getSortIcon(column: Column<TData, unknown>) {
  const sorted = column.getIsSorted()
  if (sorted === 'asc') return 'pi pi-sort-up-fill'
  if (sorted === 'desc') return 'pi pi-sort-down-fill'
  return 'pi pi-sort-alt'
}

function getAriaSort(column: Column<TData, unknown>) {
  const sorted = column.getIsSorted()
  if (sorted === 'asc') return 'ascending'
  if (sorted === 'desc') return 'descending'
  return column.getCanSort() ? 'none' : undefined
}

function getAriaRowIndex(virtualIndex: number) {
  return isPaginated.value
    ? pagination.value.pageIndex * pagination.value.pageSize + virtualIndex + 1
    : virtualIndex + 1
}

function getRowNumber(row: Row<TData>) {
  return visibleRowNumberById.value.get(row.id) ?? null
}

function getGroupingLabel(columnId: string) {
  return groupableColumnOptions.value.find((option) => option.value === columnId)?.label ?? columnLabels.value[columnId]
}

function getRowClass(row: Row<TData>) {
  return typeof props.rowClass === 'function' ? props.rowClass(row.original) : props.rowClass
}

function getRowStyle(row: Row<TData>) {
  const style = typeof props.rowStyle === 'function' ? props.rowStyle(row.original) : props.rowStyle
  if (!style) return undefined
  const background = style.background ?? style.backgroundColor
  return background ? { ...style, '--data-grid-row-background': String(background) } : style
}

// ── Reset ──────────────────────────────────────────────────────────────────────
function resetTableState() {
  resetGlobalFilterState('')
  resetFilterState()
  resetSortingState()
  resetColumnFiltersState()
  resetColumnVisibilityState()
  rowSelection.value = {}
  selectedCells.value = new Set()
  selectedRows.value = new Set()
  resetGroupingState()
  resetExpandedState()
  resetColumnSizingState()
  columnPinning.value = getDefaultColumnPinning()
  resetPaginationState()
}

// ── Footer / computed descriptions ─────────────────────────────────────────────
const selectedCount = computed(() => selectedRows.value.size)
const selectedCellCount = computed(() => selectedCells.value.size)
const currentRowsDescription = computed(() => {
  const rows = getCurrentPageDataRowCount()
  const total = filteredCount.value
  const rendered = virtualRows.value.length
  if (isPaginated.value) {
    return `${mergedI18n.value.page} ${formatNumber(currentPage.value)} ${mergedI18n.value.of} ${formatNumber(pageCount.value)} · ${formatNumber(total)} ${mergedI18n.value.filteredRows}`
  }
  return `${formatNumber(rows)} ${mergedI18n.value.rows} ${mergedI18n.value.of} ${formatNumber(total)} ${mergedI18n.value.filteredRows} · ${formatNumber(rendered)} ${mergedI18n.value.renderedRows}`
})
const footerTable = {
  getCanNextPage: () => pagination.value.pageIndex < pageCount.value - 1,
  getCanPreviousPage: () => pagination.value.pageIndex > 0,
  nextPage: () => setPageIndex(pagination.value.pageIndex + 1),
  previousPage: () => setPageIndex(pagination.value.pageIndex - 1),
  setPageIndex,
  setPageSize,
  resetColumnSizing: () => table.resetColumnSizing(),
}

// ── Document event listeners ───────────────────────────────────────────────────
function isInsidePopupOrTrigger(target: HTMLElement | null, selectors: string) {
  return Boolean(target?.closest(selectors))
}

function handleDocumentPointerDown(event: PointerEvent) {
  const target = event.target as HTMLElement | null
  const primeOverlaySelectors = '.p-select-overlay, .p-datepicker-panel, .p-popover, .p-tooltip'

  if (!isInsidePopupOrTrigger(target, `.filter-panel, .filter-button, ${primeOverlaySelectors}`)) {
    closeFilterMenu()
  }

  if (!isInsidePopupOrTrigger(target, '.column-panel, .columns-button')) {
    columnsMenuOpen.value = false
  }

  if (!isInsidePopupOrTrigger(target, '.options-panel, .options-button')) {
    optionsMenuOpen.value = false
  }

  if (!isInsidePopupOrTrigger(target, '.data-grid-context-menu')) {
    closeContextMenu()
  }
}

function handleDocumentKeyDown(event: KeyboardEvent) {
  if (event.key === 'Escape') closeContextMenu()
}

// ── Watchers ───────────────────────────────────────────────────────────────────
watch(pagination, () => {
  nextTick(() => { rowVirtualizer.value.scrollToIndex(0) })
})

watch(pageCount, (nextPageCount) => {
  if (pagination.value.pageIndex < nextPageCount) return
  setPageIndex(nextPageCount - 1)
})

watch(
  () => props.data,
  (nextData) => {
    isHydratingData.value = true
    localData.value = cloneRows(nextData)
    clearPendingEdits()
    clearSelection()
    nextTick(() => {
      rowVirtualizer.value.scrollToIndex(0)
      requestAnimationFrame(() => { isHydratingData.value = false })
    })
  }
)

// ── Lifecycle ──────────────────────────────────────────────────────────────────
onMounted(() => {
  document.addEventListener('pointerup', endDragSelection)
  document.addEventListener('pointerdown', handleDocumentPointerDown)
  document.addEventListener('keydown', handleDocumentKeyDown)
  requestAnimationFrame(() => { isHydratingData.value = false })
})

onBeforeUnmount(() => {
  document.removeEventListener('pointerup', endDragSelection)
  document.removeEventListener('pointerdown', handleDocumentPointerDown)
  document.removeEventListener('keydown', handleDocumentKeyDown)
})
</script>

<template>
  <div
    ref="gridRoot"
    class="data-grid"
    :class="rootClasses"
    role="region"
    tabindex="0"
    :aria-label="ariaLabel"
    @copy="handleCopy"
    @keydown="handleKeyDown"
  >
    <DataGridToolbar
      v-model:columns-menu-open="columnsMenuOpen"
      v-model:options-menu-open="optionsMenuOpen"
      :active-filters-count="activeFiltersCount"
      :available-grouping-options="availableGroupingOptions"
      :column-labels="columnLabels"
      :global-filter-input="globalFilterInput"
      :grouping="grouping"
      :is-global-filter-pending="isGlobalFilterPending"
      :search-placeholder="searchPlaceholder"
      :select-column-id="SELECT_COLUMN_ID"
      :selected-cell-count="selectedCellCount"
      :selected-count="selectedCount"
      :table="table"
      :flush-global-filter="flushGlobalFilter"
      :get-grouping-label="getGroupingLabel"
      :handle-group-drop="handleGroupDrop"
      :remove-grouping="removeGrouping"
      :reset-table-state="resetTableState"
      :toggle-grouping="toggleGrouping"
      :update-global-filter="updateGlobalFilter"
      :export-csv="exportCsv"
    />

    <div
      ref="tableContainer"
      class="table-shell"
      @scroll="handleTableScroll"
      @contextmenu="handleGridContextMenu"
    >
      <div v-if="isDataLoading" class="table-loader" role="status" aria-live="polite">
        <span class="loader-spinner" />
        <span>{{ mergedI18n.loadingText }}</span>
      </div>

      <table
        role="grid"
        :aria-label="ariaLabel"
        :aria-rowcount="filteredCount"
        :aria-colcount="visibleGridColumnCount"
        :style="{ width: `${table.getTotalSize()}px` }"
      >
        <colgroup>
          <col
            v-for="column in table.getVisibleLeafColumns()"
            :key="column.id"
            :style="{ width: `${column.getSize()}px` }"
          >
        </colgroup>
        <DataGridHeader
          :column-labels="columnLabels"
          :filter-panel-style="filterPanelStyle"
          :grid-id="gridId"
          :open-filter-id="openFilterId"
          :option-search="optionSearch"
          :select-column-id="SELECT_COLUMN_ID"
          :table="table"
          :are-visible-facet-options-selected="areVisibleFacetOptionsSelected"
          :clear-column-filter="clearColumnFilter"
          :format-number="formatNumber"
          :get-aria-sort="getAriaSort"
          :get-column-filter-value="getColumnFilterValue"
          :get-facet-options="getFacetOptions"
          :get-filter-operators="getFilterOperators"
          :get-filter-query-placeholder="getFilterQueryPlaceholder"
          :get-sort-icon="getSortIcon"
          :handle-header-drag-start="handleHeaderDragStart"
          :handle-select-all-visible-rows="handleSelectAllVisibleRows"
          :has-column-filter="hasColumnFilter"
          :is-numeric-filter-column="isNumericFilterColumn"
          :set-filter-operator="setFilterOperator"
          :set-filter-query="setFilterQuery"
          :set-numeric-boundary="setNumericBoundary"
          :should-show-facet-values="shouldShowFacetValues"
          :should-show-operator-filter="shouldShowOperatorFilter"
          :toggle-all-facet-values="toggleAllFacetValues"
          :toggle-facet-value="toggleFacetValue"
          :toggle-filter-menu="toggleFilterMenu"
          @close-filter="openFilterId = null"
          @update:option-search="setOptionSearch"
        />

        <tbody role="rowgroup">
          <tr v-if="virtualPaddingTop > 0" class="virtual-spacer" aria-hidden="true">
            <td :colspan="table.getVisibleLeafColumns().length" :style="{ height: `${virtualPaddingTop}px` }" />
          </tr>

          <DataGridRow
            v-for="{ row, virtualRow } in renderedRows"
            :key="row.id"
            :row="row"
            :virtual-row-index="virtualRow.index"
            :show-virtual-skeleton="showVirtualSkeleton"
            :editing-cell="editingCell"
            :edit-draft="editDraft"
            @update:edit-draft="editDraft = $event"
            :edit-error="editError"
            :edit-validation-pending="editValidationPending"
            :visible-grid-column-count="visibleGridColumnCount"
            :row-number="getRowNumber(row)"
            :select-column-id="SELECT_COLUMN_ID"
            :is-row-selected="isRowSelected(row.id)"
            :set-editor-input="setEditorInput"
            :format-number="formatNumber"
            :get-aria-row-index="getAriaRowIndex"
            :get-row-class="getRowClass as any"
            :get-row-style="getRowStyle as any"
            :is-readonly-cell="isReadonlyCell as any"
            :is-numeric-column="isNumericColumn"
            :is-cell-selected="isCellSelected"
            :is-active-cell="isActiveCell"
            :has-pending-edit="hasPendingEdit"
            :cell-key="cellKey"
            :get-skeleton-width="getSkeletonWidth"
            :get-editor-type="getEditorType"
            :get-editor-list-id="getEditorListIdForRow"
            :get-grouped-cell-label="getGroupedCellLabel as any"
            :get-aggregated-value="getAggregatedValue as any"
            :get-rendered-cell-value="getRenderedCellValue as any"
            :format-cell-value="formatCellValue"
            :get-column-config="getColumnConfig as any"
            :get-column-display="getColumnDisplay"
            :get-avatar-text="getAvatarText as any"
            :get-cell-tone="getCellTone as any"
            :get-meter-width="getMeterWidth"
            :get-cell-value-updater="getCellValueUpdater"
            :handle-cell-pointer-down="(e, r, c) => handleCellPointerDown(e, r as any, c, SELECT_COLUMN_ID)"
            :handle-cell-pointer-enter="handleCellPointerEnter as any"
            :start-cell-edit="startCellEdit as any"
            :handle-row-pointer-down="handleRowPointerDown as any"
            :handle-row-pointer-enter="handleRowPointerEnter as any"
            :commit-edit="commitEdit"
            :cancel-edit="cancelEdit"
            :revert-cell-edit="revertCellEdit"
          >
            <template v-for="(_, name) in $slots" #[name]="slotData">
              <slot :name="name" v-bind="slotData || {}" />
            </template>
          </DataGridRow>

          <tr v-if="virtualPaddingBottom > 0" class="virtual-spacer" aria-hidden="true">
            <td :colspan="table.getVisibleLeafColumns().length" :style="{ height: `${virtualPaddingBottom}px` }" />
          </tr>

          <tr v-if="visibleRows.length === 0" role="row">
            <td :colspan="table.getVisibleLeafColumns().length" class="empty-state" role="gridcell">
              {{ emptyText }}
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <Teleport to="body">
      <div
        v-if="contextMenuOpen"
        class="data-grid-popup data-grid-context-menu"
        role="menu"
        tabindex="-1"
        :aria-label="mergedI18n.contextMenu"
        :style="contextMenuStyle"
        @click.stop
        @pointerdown.stop
        @contextmenu.prevent
      >
        <button
          class="context-menu-item"
          type="button"
          role="menuitem"
          :disabled="!contextMenuCanEdit"
          @click="handleContextEditCell"
        >
          <i class="pi pi-pencil" />
          <span>{{ mergedI18n.editCell }}</span>
        </button>
        <button
          class="context-menu-item"
          type="button"
          role="menuitem"
          :disabled="!contextMenuHasSelection"
          @click="handleContextCopySelection"
        >
          <i class="pi pi-copy" />
          <span>{{ mergedI18n.copySelection }}</span>
        </button>
        <button
          class="context-menu-item"
          type="button"
          role="menuitem"
          @click="handleContextSelectRow"
        >
          <i class="pi pi-list-check" />
          <span>{{ mergedI18n.selectRow }}</span>
        </button>
        <button
          class="context-menu-item"
          type="button"
          role="menuitem"
          :disabled="!contextMenuHasPendingEdit"
          @click="handleContextRevertCell"
        >
          <i class="pi pi-undo" />
          <span>{{ mergedI18n.undoCellEdit }}</span>
        </button>

        <span class="context-menu-separator" role="separator" />

        <button
          class="context-menu-item"
          type="button"
          role="menuitem"
          :disabled="!contextMenuCanPin"
          :title="contextMenuColumnLabel"
          @click="handleContextPinColumn(contextMenuPinState === 'left' ? false : 'left')"
        >
          <i class="pi pi-angle-double-left" />
          <span>{{ contextMenuPinState === 'left' ? mergedI18n.unpinColumn : mergedI18n.pinColumnLeft }}</span>
        </button>
        <button
          class="context-menu-item"
          type="button"
          role="menuitem"
          :disabled="!contextMenuCanPin"
          :title="contextMenuColumnLabel"
          @click="handleContextPinColumn(contextMenuPinState === 'right' ? false : 'right')"
        >
          <i class="pi pi-angle-double-right" />
          <span>{{ contextMenuPinState === 'right' ? mergedI18n.unpinColumn : mergedI18n.pinColumnRight }}</span>
        </button>

        <span class="context-menu-separator" role="separator" />

        <button
          class="context-menu-item"
          type="button"
          role="menuitem"
          @click="handleContextExportCsv"
        >
          <i class="pi pi-file-export" />
          <span>{{ mergedI18n.exportToCsv }}</span>
        </button>
        <button
          class="context-menu-item"
          type="button"
          role="menuitem"
          :disabled="!contextMenuHasSelection"
          @click="handleContextClearSelection"
        >
          <i class="pi pi-times" />
          <span>{{ mergedI18n.clearSelection }}</span>
        </button>
      </div>
    </Teleport>

    <datalist
      v-for="(options, columnId) in editorOptionSets"
      :id="getEditorListId(gridId, String(columnId))"
      :key="columnId"
    >
      <option v-for="option in options" :key="option" :value="option" />
    </datalist>

    <DataGridFooter
      class="grid-footer-gap"
      :current-rows-description="currentRowsDescription"
      :format-number="formatNumber"
      :has-pending-edits="hasPendingEdits"
      :is-paginated="isPaginated"
      :is-saving-edits="isSavingEdits"
      :page-count="pageCount"
      :page-size-options="pageSizeOptions"
      :pending-edit-count="pendingEditCount"
      :pagination="pagination"
      :revert-pending-changes="revertPendingChanges"
      :row-virtualizer="rowVirtualizer"
      :save-error="saveError"
      :save-pending-changes="savePendingChanges"
      :show-edit-actions="showEditActions"
      :table="footerTable"
      :visible-rows-length="visibleRows.length"
    />
  </div>
</template>

<style scoped>
.data-grid {
  display: flex;
  flex-direction: column;
  color-scheme: light;
  color: var(--dg-text);
  outline: none;
  user-select: none;
  -webkit-user-select: none;
}

.data-grid.data-grid-vertical-lines {
  --data-grid-vertical-line-color: var(--dg-border);
}

.data-grid.data-grid-striped-rows {
  --data-grid-striped-row-background: var(--dg-surface-hover);
}

.data-grid.data-grid-dense {
  --data-grid-row-height: 40px;
  --data-grid-header-height: 38px;
  --data-grid-group-header-height: 30px;
  --data-grid-cell-padding-x: 8px;
  --data-grid-cell-font-size: 0.8rem;
  --data-grid-cell-gap: 6px;
  --data-grid-row-selector-height: 22px;
  --data-grid-editor-height: 28px;
  --data-grid-avatar-size: 22px;
  --data-grid-avatar-font-size: 0.68rem;
  --data-grid-pill-height: 21px;
  --data-grid-pill-min-width: 36px;
  --data-grid-meter-width: 54px;
  --data-grid-meter-height: 6px;
  --data-grid-row-count-height: 18px;
  --data-grid-toolbar-input-height: 32px;
  --data-grid-group-toolbar-min-height: 28px;
  --data-grid-group-chip-height: 22px;
  --data-grid-group-chip-font-size: 0.72rem;
  --data-grid-group-chip-padding-x: 7px;
  --data-grid-footer-font-size: 0.78rem;
}

.data-grid.data-grid-dense.data-grid-striped-rows {
  --data-grid-striped-row-background: #f9fbfd;
}

.data-grid :deep(.p-inputtext),
.data-grid :deep(.p-select) {
  background: var(--dg-surface) !important;
  color: var(--dg-text) !important;
}

.data-grid,
.data-grid *,
.data-grid :deep(*) {
  text-overflow: clip !important;
}

.data-grid :deep(.p-select-label) {
  background: transparent !important;
  min-width: 0;
  overflow: hidden;
  padding-left: 0.75rem !important;
}

.data-grid :deep(.p-inputtext),
.data-grid :deep(.p-select) {
  border-color: var(--dg-border-strong) !important;
  border-radius: var(--dg-radius-md) !important;
  box-shadow: none !important;
}

.data-grid :deep(.p-select) {
  overflow: hidden;
}

.data-grid :deep(.p-inputtext::placeholder) {
  color: var(--dg-text-muted) !important;
  opacity: 1;
}

.data-grid :deep(.p-inputicon),
.data-grid :deep(.p-select-dropdown) {
  color: var(--dg-text-muted) !important;
}

.data-grid.data-grid-dense :deep(.p-inputtext),
.data-grid.data-grid-dense :deep(.p-select) {
  min-height: 30px;
  font-size: 0.8rem;
}

.data-grid.data-grid-dense :deep(.p-button) {
  min-height: 30px;
  font-size: 0.78rem;
  padding-block: 0.25rem;
}

.data-grid :deep(.p-button:not(.p-button-text)) {
  background: var(--dg-surface);
  color: var(--dg-text-secondary);
}

.data-grid :deep(.p-button:disabled) {
  color: var(--dg-text-disabled) !important;
  opacity: 0.8;
}

.table-shell {
  position: relative;
  overflow: auto;
  height: clamp(420px, 62vh, 720px);
  border: 1px solid var(--dg-border);
  border-radius: 0 0 var(--dg-radius) var(--dg-radius);
  background: var(--dg-surface);
  user-select: none;
}

:global(.data-grid-context-menu) {
  position: fixed;
  z-index: 1200;
  display: grid;
  gap: 2px;
  width: 238px;
  border: 1px solid var(--dg-border-strong);
  border-radius: var(--dg-radius-lg);
  background: var(--dg-surface);
  color: var(--dg-text);
  box-shadow: var(--dg-shadow-panel);
  padding: 6px;
}

:global(.data-grid-context-menu .context-menu-item) {
  display: grid;
  grid-template-columns: 20px minmax(0, 1fr);
  align-items: center;
  gap: 8px;
  min-height: 32px;
  width: 100%;
  border: 0;
  border-radius: var(--dg-radius);
  background: transparent;
  color: var(--dg-text-secondary);
  cursor: pointer;
  font: inherit;
  font-size: 0.82rem;
  font-weight: 800;
  letter-spacing: 0;
  padding: 0 9px;
  text-align: left;
}

:global(.data-grid-context-menu .context-menu-item span) {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

:global(.data-grid-context-menu .context-menu-item i) {
  color: var(--dg-text-muted);
  font-size: 0.84rem;
  text-align: center;
}

:global(.data-grid-context-menu .context-menu-item:hover),
:global(.data-grid-context-menu .context-menu-item:focus-visible) {
  background: var(--dg-surface-raised);
  color: var(--dg-text);
  outline: none;
}

:global(.data-grid-context-menu .context-menu-item:hover i),
:global(.data-grid-context-menu .context-menu-item:focus-visible i) {
  color: var(--dg-accent);
}

:global(.data-grid-context-menu .context-menu-item:disabled) {
  color: var(--dg-text-disabled);
  cursor: default;
}

:global(.data-grid-context-menu .context-menu-item:disabled i) {
  color: var(--dg-text-disabled);
}

:global(.data-grid-context-menu .context-menu-item:disabled:hover) {
  background: transparent;
}

:global(.data-grid-context-menu .context-menu-separator) {
  display: block;
  height: 1px;
  margin: 4px 2px;
  background: var(--dg-border);
}

.table-loader {
  position: sticky;
  top: 52px;
  left: 0;
  z-index: 12;
  display: inline-flex;
  align-items: center;
  gap: 10px;
  min-width: 220px;
  height: 42px;
  margin: 12px;
  border: 1px solid var(--dg-loader-border);
  border-radius: var(--dg-radius-lg);
  background: var(--dg-loader-bg);
  color: var(--dg-loader-text);
  font-size: 0.86rem;
  font-weight: 900;
  padding: 0 14px;
  box-shadow: var(--dg-shadow-loader);
}

.loader-spinner {
  width: 16px;
  height: 16px;
  border: 2px solid var(--dg-accent-border);
  border-top-color: var(--dg-accent);
  border-radius: var(--dg-radius-pill);
  animation: spin 0.75s linear infinite;
}

@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}

table {
  min-width: 940px;
  border-collapse: separate;
  border-spacing: 0;
  color: var(--dg-text-table);
  font-size: 0.88rem;
  table-layout: fixed;
}

.empty-state {
  height: 120px;
  color: var(--dg-text-muted);
  font-weight: 700;
  text-align: center;
}

.grid-footer-gap {
  margin-top: 14px;
}
</style>

