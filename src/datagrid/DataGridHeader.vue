<script setup lang="ts" generic="TData extends object">
import { inject, type ComputedRef } from 'vue'
import type { CSSProperties } from 'vue'
import type { Column, Table } from '@tanstack/vue-table'
import DataGridFilterPanel from './DataGridFilterPanel.vue'
import type { DataGridDensity, DataGridFilterOperator, DataGridI18n } from './types'
import type { DataGridFacetOption, DataGridFilterJoin, DataGridFilterValue } from './filters'

defineProps<{
  columnLabels: Record<string, string>
  filterPanelStyle: CSSProperties
  gridId: string
  density: DataGridDensity
  openFilterId: string | null
  optionSearch: Record<string, string>
  selectColumnId: string
  table: Table<TData>
  areAllVisibleRowsSelected: boolean
  areVisibleFacetOptionsSelected: (columnId: string) => boolean
  clearColumnFilter: (column: Column<TData, unknown>) => void
  formatNumber: (value: number) => string
  getAriaSort: (column: Column<TData, unknown>) => 'ascending' | 'descending' | 'none' | undefined
  getColumnFilterValue: (columnId: string) => DataGridFilterValue
  getFacetOptions: (columnId: string) => DataGridFacetOption[]
  getFilterOperators: (columnId: string) => { label: string; value: DataGridFilterOperator }[]
  getFilterQueryPlaceholder: (columnId: string) => string
  getSortIcon: (column: Column<TData, unknown>) => string
  handleHeaderDragStart: (event: DragEvent, column: Column<TData, unknown>) => void
  handleSelectAllVisibleRows: (event: PointerEvent) => void
  hasColumnFilter: (columnId: string) => boolean
  isNumericFilterColumn: (columnId: string) => boolean
  isDateFilterColumn: (columnId: string) => boolean
  setDateBoundary: (column: Column<TData, unknown>, field: 'min' | 'max', rawValue: string | undefined, index?: number) => void
  setFilterOperator: (column: Column<TData, unknown>, operator: DataGridFilterOperator, index?: number) => void
  setFilterQuery: (column: Column<TData, unknown>, query: string | undefined, index?: number) => void
  setNumericBoundary: (column: Column<TData, unknown>, field: 'min' | 'max', rawValue: string | number | undefined, index?: number) => void
  addFilterCondition: (column: Column<TData, unknown>) => void
  removeFilterCondition: (column: Column<TData, unknown>, index: number) => void
  setFilterJoin: (column: Column<TData, unknown>, join: DataGridFilterJoin) => void
  shouldShowFacetValues: (columnId: string) => boolean
  shouldShowOperatorFilter: (columnId: string) => boolean
  toggleAllFacetValues: (column: Column<TData, unknown>) => void
  toggleFacetValue: (column: Column<TData, unknown>, value: string) => void
  toggleFilterMenu: (columnId: string, event: MouseEvent) => void
  enableColumnReorder: boolean
  dropTargetColumnId: string | null
  dropPosition: 'left' | 'right' | null
  handleHeaderDragOver: (event: DragEvent, column: Column<TData, unknown>) => void
  handleHeaderDragLeave: (event: DragEvent) => void
  handleHeaderDrop: (event: DragEvent, column: Column<TData, unknown>) => void
  handleHeaderContextMenu: (event: MouseEvent, column: Column<TData, unknown>) => void
  resetReorderState: () => void
}>()

const i18n = inject<ComputedRef<DataGridI18n>>('dg-i18n')!

function getColumnStyle(column: Column<TData, unknown>) {
  const isPinned = column.getIsPinned()
  if (!isPinned) return undefined
  const isLeft = isPinned === 'left'

  return {
    position: 'sticky',
    [isLeft ? 'left' : 'right']: `${isLeft ? column.getStart('left') : column.getAfter('right')}px`,
    zIndex: 2,
  }
}

const emit = defineEmits<{
  closeFilter: []
  'update:optionSearch': [columnId: string, value: string]
}>()
</script>

<template>
  <thead role="rowgroup">
    <tr v-for="headerGroup in table.getHeaderGroups()" :key="headerGroup.id" role="row">
      <th
        v-for="(header, headerIndex) in headerGroup.headers"
        :key="header.id"
        :colspan="header.colSpan"
        :aria-colindex="headerIndex + 1"
        :aria-sort="getAriaSort(header.column)"
        :data-column-id="header.column.id"
        :draggable="header.column.id !== selectColumnId && (enableColumnReorder || header.column.getCanGroup()) && !header.subHeaders.length"
        role="columnheader"
        scope="col"
        :style="{ width: `${header.getSize()}px`, ...getColumnStyle(header.column) } as any"
        :class="{
          'select-column': header.column.id === selectColumnId,
          'group-header': header.subHeaders.length > 0,
          'numeric-header': isNumericFilterColumn(header.column.id),
          'draggable-header': header.column.id !== selectColumnId && (enableColumnReorder || header.column.getCanGroup()) && !header.subHeaders.length,
          'is-resizing': header.column.getIsResizing(),
          'drop-target-left': enableColumnReorder && dropTargetColumnId === header.column.id && dropPosition === 'left',
          'drop-target-right': enableColumnReorder && dropTargetColumnId === header.column.id && dropPosition === 'right',
        }"
        @dragstart="handleHeaderDragStart($event, header.column)"
        @dragenter="handleHeaderDragOver($event, header.column)"
        @dragover="handleHeaderDragOver($event, header.column)"
        @dragleave="handleHeaderDragLeave"
        @drop="handleHeaderDrop($event, header.column)"
        @dragend="resetReorderState"
        @contextmenu="handleHeaderContextMenu($event, header.column)"
      >
        <button
          v-if="!header.isPlaceholder && header.column.id === selectColumnId"
          class="row-selector all"
          type="button"
          :title="i18n.selectVisibleRows"
          :aria-label="i18n.selectVisibleRows"
          @pointerdown="handleSelectAllVisibleRows"
        >
          <span class="selector-checkbox" :class="{ checked: areAllVisibleRowsSelected }">
            <i v-if="areAllVisibleRowsSelected" class="pi pi-check" />
          </span>
        </button>

        <template v-else-if="!header.isPlaceholder">
          <div class="header-content" :class="{ centered: header.subHeaders.length > 0 }">
            <button
              v-if="header.column.getCanSort() && !header.subHeaders.length"
              class="header-sort"
              :class="{ active: header.column.getIsSorted() }"
              type="button"
              :aria-label="`${i18n.sortByColumn} ${columnLabels[header.column.id]}`"
              @click="header.column.getToggleSortingHandler()?.($event)"
            >
              <span>{{ columnLabels[header.column.id] ?? String(header.column.columnDef.header ?? '') }}</span>
              <i v-if="header.column.getIsSorted()" :class="getSortIcon(header.column)" />
            </button>
            <span v-else>{{ String(header.column.columnDef.header ?? '') }}</span>

            <span
              v-if="!header.subHeaders.length && header.column.getIsPinned()"
              class="pinned-indicator"
              :class="`pinned-${header.column.getIsPinned()}`"
              :title="header.column.getIsPinned() === 'left' ? i18n.pinColumnLeft : i18n.pinColumnRight"
              aria-hidden="true"
            >
              <i class="pi pi-thumbtack" />
            </span>

            <button
              v-if="header.column.getCanFilter() && !header.subHeaders.length"
              class="icon-button filter-button"
              :class="{ active: hasColumnFilter(header.column.id) || openFilterId === header.column.id }"
              type="button"
              :aria-controls="`${gridId}-${header.column.id}-filter-panel`"
              :aria-expanded="openFilterId === header.column.id"
              :aria-label="`${i18n.filterColumn} ${columnLabels[header.column.id]}`"
              @click.stop="toggleFilterMenu(header.column.id, $event)"
            >
              <svg class="filter-icon" viewBox="0 0 18 18" aria-hidden="true">
                <path fill="currentColor" d="M2 4h14v2H2zm2 4h10v2H4zm3 4h4v2H7z" />
              </svg>
            </button>
          </div>

          <Teleport to="body">
            <DataGridFilterPanel
              v-if="openFilterId === header.column.id"
              class="data-grid-popup"
              :class="`data-grid-${density}`"
              :column="header.column"
              :column-label="columnLabels[header.column.id]"
              :density="density"
              :filter-value="getColumnFilterValue(header.column.id)"
              :option-search="optionSearch[header.column.id] ?? ''"
              :panel-id="`${gridId}-${header.column.id}-filter-panel`"
              :panel-style="filterPanelStyle"
              :are-visible-facet-options-selected="areVisibleFacetOptionsSelected"
              :clear-column-filter="clearColumnFilter"
              :format-number="formatNumber"
              :get-facet-options="getFacetOptions"
              :get-filter-operators="getFilterOperators"
              :get-filter-query-placeholder="getFilterQueryPlaceholder"
              :is-numeric-filter-column="isNumericFilterColumn"
              :is-date-filter-column="isDateFilterColumn"
              :set-date-boundary="setDateBoundary"
              :set-filter-operator="setFilterOperator"
              :set-filter-query="setFilterQuery"
              :set-numeric-boundary="setNumericBoundary"
              :add-filter-condition="addFilterCondition"
              :remove-filter-condition="removeFilterCondition"
              :set-filter-join="setFilterJoin"
              :should-show-facet-values="shouldShowFacetValues"
              :should-show-operator-filter="shouldShowOperatorFilter"
              :toggle-all-facet-values="toggleAllFacetValues"
              :toggle-facet-value="toggleFacetValue"
              @close="emit('closeFilter')"
              @update:option-search="emit('update:optionSearch', header.column.id, $event)"
            />
          </Teleport>
        </template>

        <button
          v-if="header.column.getCanResize()"
          class="resize-handle"
          type="button"
          :aria-label="i18n.resizeColumn"
          @mousedown.stop.prevent="header.getResizeHandler()($event)"
          @touchstart.stop.prevent="header.getResizeHandler()($event)"
          @dblclick.stop.prevent="header.column.resetSize()"
        />
      </th>
    </tr>
  </thead>
</template>

<style scoped>
thead {
  position: sticky;
  top: 0;
  z-index: 5;
}

th {
  position: relative;
  height: var(--data-grid-header-height, 44px);
  border-bottom: 1px solid var(--dg-border);
  border-right: 1px solid var(--data-grid-vertical-line-color, transparent);
  background: var(--dg-surface-header);
  color: var(--dg-text-secondary);
  font-weight: 600;
  padding: 0 var(--data-grid-header-padding-x, 10px);
  text-align: left;
  user-select: none;
  vertical-align: middle;
}

th.draggable-header {
  cursor: grab;
}

th.draggable-header:active {
  cursor: grabbing;
}

th.is-resizing {
  background: var(--dg-accent-highlight);
}

th.group-header {
  height: var(--data-grid-group-header-height, 36px);
  background: var(--dg-surface-raised);
  color: var(--dg-secondary-text);
  font-size: 0.76rem;
  font-weight: 700;
  letter-spacing: 0;
  text-transform: uppercase;
}

.select-column {
  width: 44px;
  min-width: 44px;
  max-width: 44px;
  padding-left: 4px;
  padding-right: 4px;
  text-align: center;
  cursor: default;
}

.row-selector {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  min-width: 0;
  height: var(--data-grid-row-selector-height, 28px);
  appearance: none;
  border: 1px solid transparent;
  border-radius: var(--dg-radius-md);
  background: transparent;
  color: var(--dg-text-muted);
  cursor: pointer;
  font-size: 0.74rem;
  font-weight: 900;
  font-variant-numeric: tabular-nums;
  padding: 0;
}

.row-selector:hover,
.row-selector.active {
  border-color: var(--dg-accent-border);
  background: var(--dg-accent-surface);
  color: var(--dg-accent);
}

.row-selector.all {
  cursor: pointer;
}

.selector-checkbox {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 16px;
  height: 16px;
  border: 1.5px solid var(--dg-border-strong);
  border-radius: 3px;
  background: var(--dg-surface);
  color: #fff;
  font-size: 10px;
}

.selector-checkbox i {
  font-size: 10px;
  font-weight: 700;
}

.selector-checkbox.checked {
  border-color: var(--dg-accent);
  background: var(--dg-accent);
}

.header-content {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.header-content.centered {
  justify-content: center;
}

.header-sort {
  display: inline-flex;
  flex: 0 1 auto;
  align-items: center;
  justify-content: flex-start;
  gap: 4px;
  width: auto;
  min-width: 0;
  border: 0;
  background: transparent;
  color: inherit;
  cursor: pointer;
  font: inherit;
  font-weight: 600;
  padding: 0;
  text-align: left;
}

.header-sort span {
  overflow: hidden;
  text-overflow: clip;
  white-space: nowrap;
}

.header-sort i {
  flex: 0 0 auto;
  color: var(--dg-text-disabled);
  font-size: 0.78rem;
  opacity: 0 !important;
  transition: color 0.12s ease, opacity 0.12s ease;
}

th:hover .header-sort i,
th:focus-within .header-sort i,
.header-sort.active i,
th.draggable-header:hover .header-sort i {
  opacity: 1 !important;
}

.header-sort.active i {
  color: var(--dg-accent);
}

.pinned-indicator {
  display: inline-flex;
  flex: 0 0 auto;
  align-items: center;
  color: var(--dg-accent);
  font-size: 0.68rem;
  opacity: 0.75;
}

.pinned-indicator.pinned-right {
  transform: scaleX(-1);
}

.filter-button {
  flex: 0 0 auto;
  margin-left: auto;
}

.filter-icon {
  width: 18px;
  height: 18px;
}

.resize-handle {
  position: absolute;
  top: 0;
  right: 0;
  z-index: 4;
  width: 10px;
  height: 100%;
  border: 0;
  background: transparent;
  cursor: col-resize;
  padding: 0;
  touch-action: none;
}

.resize-handle::after {
  position: absolute;
  top: 9px;
  right: 0;
  bottom: 9px;
  width: 2px;
  border-radius: var(--dg-radius-pill);
  background: transparent;
  content: '';
}

.resize-handle:hover::after,
th.is-resizing .resize-handle::after {
  background: var(--dg-accent-hover);
}

.icon-button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: var(--data-grid-header-action-size, 28px);
  height: var(--data-grid-header-action-size, 28px);
  border: 0;
  border-radius: var(--dg-radius);
  background: transparent;
  color: var(--dg-text-muted);
  cursor: pointer;
  opacity: 0 !important;
  padding: 0 2px;
  pointer-events: none;
  transition: background 0.12s ease, color 0.12s ease, opacity 0.12s ease;
}

th:hover .icon-button,
th:focus-within .icon-button,
.icon-button.active {
  opacity: 1 !important;
  pointer-events: auto;
}

.icon-button:hover,
.icon-button.active {
  background: var(--dg-accent-bg);
  color: var(--dg-accent);
}

th.drop-target-left {
  box-shadow: inset 3px 0 0 var(--dg-accent);
}

th.drop-target-right {
  box-shadow: inset -3px 0 0 var(--dg-accent);
}

@media (hover: none) {
  .header-sort i,
  .icon-button {
    opacity: 1;
  }

  .icon-button {
    pointer-events: auto;
  }
}
</style>
