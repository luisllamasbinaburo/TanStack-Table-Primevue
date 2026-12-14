import type {
  ColumnFiltersState,
  ColumnOrderState,
  ColumnSizingState,
  ExpandedState,
  GroupingState,
  PaginationState,
  SortingFnOption,
  SortingState,
  VisibilityState,
} from '@tanstack/vue-table'

export type DataGridRowId = string | number
export type DataGridTone = 'success' | 'warn' | 'danger' | 'info' | 'secondary'
export type DataGridColumnType = 'text' | 'number' | 'currency' | 'date'
export type DataGridColumnDisplay = 'text' | 'avatar' | 'tag' | 'pill' | 'meter'
export type DataGridAggregation = 'sum' | 'mean' | 'median' | 'min' | 'max' | 'count'
export type DataGridPaginationMode = 'paginated' | 'virtual'
export type DataGridFooterSummaryPosition = 'left' | 'pagination'
export type DataGridSelectionMode = 'cell' | 'row' | 'none'
export type DataGridEditMode = 'buffered' | 'immediate'
export type DataGridDensity = 'large' | 'normal' | 'dense'
export type DataGridToolbarMode = 'default' | 'expanded' | 'compact'
export type DataGridFilterOperator =
  | 'contains'
  | 'notContains'
  | 'startsWith'
  | 'endsWith'
  | 'equals'
  | 'notEquals'
  | 'gt'
  | 'gte'
  | 'lt'
  | 'lte'
  | 'between'
export type DataGridFilterType = 'text' | 'number' | 'currency' | 'date' | 'set'

export interface DataGridColumnFilter {
  type?: DataGridFilterType
  operators?: DataGridFilterOperator[]
  enableValues?: boolean
  optionLimit?: number
  placeholder?: string
}

export interface DataGridColumnContext<TData extends object> {
  column: DataGridColumn<TData>
  row?: TData
  value: unknown
}

export interface DataGridEditContext<TData extends object> {
  column: DataGridColumn<TData>
  rawValue: unknown
  row: TData
  rowId: string
  previousValue: unknown
}

export interface DataGridEditValidationContext<TData extends object> {
  column: DataGridColumn<TData>
  row: TData
  rowId: string
  value: unknown
  previousValue: unknown
}

export interface DataGridColumn<TData extends object = Record<string, unknown>> {
  id: string
  field?: (keyof TData & string) | string
  header: string
  type?: DataGridColumnType
  display?: DataGridColumnDisplay
  size?: number
  minSize?: number
  maxSize?: number
  enableSorting?: boolean
  sortingFn?: SortingFnOption<TData>
  enableFiltering?: boolean
  enableGrouping?: boolean
  enableHiding?: boolean
  enableResizing?: boolean
  filter?: boolean | DataGridFilterType | DataGridColumnFilter
  editable?: boolean | ((context: DataGridColumnContext<TData>) => boolean)
  readonly?: boolean | ((context: DataGridColumnContext<TData>) => boolean)
  aggregation?: DataGridAggregation | DataGridAggregation[]
  meterMax?: number
  strictOptions?: boolean
  editor?: 'text' | 'number' | 'date'
  editorOptions?: readonly string[] | ((rows: readonly TData[]) => readonly string[])
  format?: (context: DataGridColumnContext<TData>) => string
  clipboardFormat?: (context: DataGridColumnContext<TData>) => string
  aggregateFormat?: (context: Omit<DataGridColumnContext<TData>, 'row'>) => string
  parseEditValue?: (context: DataGridEditContext<TData>) => unknown
  validateEditValue?: (context: DataGridEditValidationContext<TData>) => void | string | Promise<void | string>
  getTone?: (context: DataGridColumnContext<TData>) => DataGridTone
  getAvatarText?: (context: DataGridColumnContext<TData>) => string
  skeletonWidth?: string | ((rowIndex: number) => string)
}

export interface DataGridColumnGroup<TData extends object = Record<string, unknown>> {
  id: string
  header: string
  columns: DataGridColumn<TData>[]
}

export type DataGridColumnDefinition<TData extends object = Record<string, unknown>> =
  | DataGridColumn<TData>
  | DataGridColumnGroup<TData>

export interface DataGridCellPosition {
  rowId: string
  columnId: string
}

export interface DataGridCellEdit<TData extends object = Record<string, unknown>> {
  rowId: string
  columnId: string
  value: unknown
  previousValue: unknown
  row: TData
  nextRow: TData
  pending: boolean
}

export interface DataGridSelectionChange {
  rowIds: string[]
  cells: DataGridCellPosition[]
}

export interface DataGridPendingEdit<TData extends object = Record<string, unknown>> extends DataGridCellEdit<TData> {
  key: string
}

export interface DataGridSaveChangesPayload<TData extends object = Record<string, unknown>> {
  rows: TData[]
  changes: DataGridPendingEdit<TData>[]
}

export type DataGridReadonly<TData extends object = Record<string, unknown>> =
  | boolean
  | ((context: DataGridColumnContext<TData>) => boolean)
export type DataGridRowClass<TData extends object = Record<string, unknown>> =
  | string
  | Record<string, boolean>
  | ((row: TData) => string | Record<string, boolean> | undefined)
export type DataGridRowStyle<TData extends object = Record<string, unknown>> =
  | Record<string, string | number>
  | ((row: TData) => Record<string, string | number> | undefined)

export interface DataGridI18n {
  invalidOption: string
  invalidNumber: string
  invalidDate: string
  missingRow: string
  missingColumn: string
  invalidValue: string
  saveFailed: string
  editConflict: string
  invalidPaste: string
  loadingText: string
  emptyText: string
  exportToExcel: string
  contextMenu: string
  editCell: string
  copySelection: string
  copySelectionWithHeaders: string
  copyAll: string
  copyAllWithHeaders: string
  selectRow: string
  clearSelection: string
  searchPlaceholder: string
  searching: string
  clearFilters: string
  clear: string
  groupByColumn: string
  ungroupColumn: string
  selectedRows: string
  selectedCells: string
  saveChanges: string
  cancelChanges: string
  pendingChanges: string
  resetTable: string
  resetColumns: string
  columns: string
  visibleColumns: string
  options: string
  selectVisibleRows: string
  sortByColumn: string
  filterColumn: string
  resizeColumn: string
  groupRows: string
  groupBy: string
  dragHeaderHere: string
  pinColumn: string
  pinColumnLeft: string
  pinColumnRight: string
  noPinColumn: string
  unpinColumn: string
  sortAscending: string
  sortDescending: string
  clearSorting: string
  hideColumn: string
  autosizeColumn: string
  autosizeAllColumns: string
  undoCellEdit: string
  filterForColumn: string
  closeFilter: string
  filterMin: string
  filterMax: string
  searchValues: string
  selectAllValues: string
  done: string
  validating: string
  rowsPerPage: string
  firstPage: string
  previousPage: string
  nextPage: string
  lastPage: string
  goToStart: string
  goToEnd: string
  page: string
  of: string
  filteredRows: string
  rows: string
  renderedRows: string
  filterContains: string
  filterNotContains: string
  filterStartsWith: string
  filterEndsWith: string
  filterEquals: string
  filterNotEquals: string
  filterBetween: string
  filterGreaterThan: string
  filterGreaterThanOrEqual: string
  filterLessThan: string
  filterLessThanOrEqual: string
  filterValuePlaceholder: string
  filterTextPlaceholder: string
  filterAddCondition: string
  filterRemoveCondition: string
  filterAnd: string
  filterOr: string
}

export interface DataGridProps<TData extends object = Record<string, unknown>> {
  data: TData[]
  columns: DataGridColumnDefinition<TData>[]
  rowKey?: (keyof TData & string) | ((row: TData, index: number) => DataGridRowId)
  loading?: boolean
  locale?: string
  currency?: string
  density?: DataGridDensity
  rowHeight?: number
  facetOptionLimit?: number
  globalFilterDebounceMs?: number
  globalSearchPlaceholder?: string
  ariaLabel?: string
  emptyText?: string
  verticalLines?: boolean
  stripedRows?: boolean
  selectionMode?: DataGridSelectionMode
  toolbarMode?: DataGridToolbarMode
  paginationMode?: DataGridPaginationMode
  pageSizeOptions?: number[]
  showPageSizeSelector?: boolean
  footerSummaryPosition?: DataGridFooterSummaryPosition
  rowClass?: DataGridRowClass<TData>
  rowStyle?: DataGridRowStyle<TData>
  sorting?: SortingState
  columnFilters?: ColumnFiltersState
  columnVisibility?: VisibilityState
  grouping?: GroupingState
  expanded?: ExpandedState
  columnSizing?: ColumnSizingState
  columnOrder?: ColumnOrderState
  globalFilter?: string
  selection?: DataGridSelectionChange
  pagination?: PaginationState
  enableColumnReorder?: boolean
  storageKey?: string
  initialSorting?: SortingState
  initialColumnFilters?: ColumnFiltersState
  initialGrouping?: string[]
  initialColumnVisibility?: VisibilityState
  initialColumnOrder?: ColumnOrderState
  initialPagination?: PaginationState
  editMode?: DataGridEditMode
  readonly?: DataGridReadonly<TData>
  showEditActions?: boolean
  validateEdit?: (context: DataGridEditValidationContext<TData>) => void | string | Promise<void | string>
  saveChanges?: (payload: DataGridSaveChangesPayload<TData>) => void | Promise<void>
  i18n?: Partial<DataGridI18n>
}
