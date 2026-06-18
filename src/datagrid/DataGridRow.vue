<script setup lang="ts" generic="TData extends object">
import { computed, inject, type ComponentPublicInstance, type ComputedRef } from 'vue'
import type { Row, Column } from '@tanstack/vue-table'
import Tag from 'primevue/tag'
import type { DataGridColumn, DataGridI18n, DataGridTone } from './types'

type DataGridRowClassValue = string | Record<string, boolean> | undefined
type DataGridRowStyleValue = Record<string, string | number> | undefined

const props = defineProps<{
  row: Row<TData>
  virtualRowIndex: number
  showVirtualSkeleton: boolean
  editingCell: { rowId: string, columnId: string } | null
  editDraft: string
  editError: string
  editValidationPending: boolean
  visibleGridColumnCount: number
  rowNumber: number | null
  selectColumnId: string
  setEditorInput: (element: HTMLInputElement | null) => void
  
  // States
  isRowSelected: boolean
  
  // Formatters
  formatNumber: (value: number) => string
  getAriaRowIndex: (index: number) => number
  getRowClass: (row: Row<TData>) => DataGridRowClassValue
  getRowStyle: (row: Row<TData>) => DataGridRowStyleValue
  isReadonlyCell: (row: Row<TData>, columnId: string) => boolean
  isNumericColumn: (columnId: string) => boolean
  isCellSelected: (rowId: string, columnId: string) => boolean
  isActiveCell: (rowId: string, columnId: string) => boolean
  getCellSelectionEdges: (rowId: string, columnId: string) => Record<string, boolean> | undefined
  hasPendingEdit: (key: string) => boolean
  cellKey: (rowId: string, columnId: string) => string
  getSkeletonWidth: (columnId: string, index: number) => string
  getEditorType: (columnId: string) => string
  getEditorListId: (columnId: string) => string | undefined
  getGroupedCellLabel: (row: Row<TData>, columnId: string) => string
  getAggregatedValue: (columnId: string, value: unknown) => string
  getRenderedCellValue: (row: Row<TData>, columnId: string) => unknown
  formatCellValue: (columnId: string, value: unknown, row?: TData) => string
  getColumnConfig: (columnId: string) => DataGridColumn<TData> | undefined
  getColumnDisplay: (columnId: string) => string
  getAvatarText: (columnId: string, value: unknown, row: TData) => string
  getCellTone: (columnId: string, value: unknown, row: TData) => DataGridTone
  getMeterWidth: (columnId: string, value: unknown) => string
  getCellValueUpdater: (rowId: string, columnId: string) => (nextValue: unknown) => void
  
  // Handlers
  handleCellPointerDown: (event: PointerEvent, row: Row<TData>, columnId: string) => void
  handleCellPointerEnter: (row: Row<TData>, columnId: string) => void
  startCellEdit: (row: Row<TData>, columnId: string) => void
  handleRowPointerDown: (event: PointerEvent, row: Row<TData>) => void
  handleRowPointerEnter: (row: Row<TData>) => void
  commitEdit: (moveAfterCommit?: 'next' | 'prev' | 'down') => void
  cancelEdit: () => void
  revertCellEdit?: (rowId: string, columnId: string) => void
}>()

const emit = defineEmits<{
  'update:editDraft': [value: string]
}>()

const i18n = inject<ComputedRef<DataGridI18n>>('dg-i18n')!

const draft = computed({
  get: () => props.editDraft,
  set: (value) => emit('update:editDraft', value)
})

const groupedCell = computed(() => props.row.getAllCells().find((cell) => cell.getIsGrouped()))
const groupedColumnId = computed(() => props.row.groupingColumnId ?? groupedCell.value?.column.id ?? '')
function getColumnStyle(column: Column<TData, unknown>) {
  const isPinned = column.getIsPinned()
  if (!isPinned) return undefined
  const isLeft = isPinned === 'left'
  
  return {
    position: 'sticky',
    [isLeft ? 'left' : 'right']: `${isLeft ? column.getStart('left') : column.getAfter('right')}px`,
    zIndex: 1,
  }
}

const groupedLabel = computed(() =>
  groupedColumnId.value ? props.getGroupedCellLabel(props.row, groupedColumnId.value) : String(props.row.id)
)
const groupedLeafCount = computed(() => props.row.getLeafRows().length || props.row.subRows.length)

function editorInputRef(el: Element | ComponentPublicInstance | null) {
  props.setEditorInput(el instanceof HTMLInputElement ? el : null)
}
</script>

<template>
  <tr
    v-if="row.getIsGrouped()"
    :data-index="virtualRowIndex"
    :aria-rowindex="getAriaRowIndex(virtualRowIndex)"
    role="row"
    class="group-row"
    :style="getRowStyle(row)"
  >
    <td
      class="group-row-cell"
      :colspan="visibleGridColumnCount"
      role="gridcell"
    >
      <button
        class="group-row-toggle"
        type="button"
        :aria-expanded="row.getIsExpanded()"
        :style="{ paddingLeft: `${row.depth * 14}px` }"
        @click="row.getToggleExpandedHandler()()"
      >
        <i :class="row.getIsExpanded() ? 'pi pi-chevron-down' : 'pi pi-chevron-right'" />
        <span class="group-row-label">{{ groupedLabel }}</span>
        <span class="row-count">{{ formatNumber(groupedLeafCount) }} {{ i18n.rows }}</span>
      </button>
    </td>
  </tr>

  <tr
    v-else
    :data-index="virtualRowIndex"
    :aria-rowindex="getAriaRowIndex(virtualRowIndex)"
    :aria-selected="isRowSelected || undefined"
    role="row"
    :class="[{ selected: isRowSelected, 'row-striped': rowNumber != null && rowNumber % 2 === 0 }, getRowClass(row)]"
    :style="getRowStyle(row)"
  >
    <td
      v-for="(cell, cellIndex) in row.getVisibleCells()"
      :key="cell.id"
      :data-row-id="row.id"
      :data-column-id="cell.column.id"
      :aria-colindex="cellIndex + 1"
      :aria-readonly="cell.column.id !== selectColumnId && isReadonlyCell(row, cell.column.id)"
      :aria-selected="(isRowSelected || isCellSelected(row.id, cell.column.id)) || undefined"
      :role="cell.column.id === selectColumnId ? 'rowheader' : 'gridcell'"
      :style="getColumnStyle(cell.column) as any"
      :class="[
        {
          'select-column': cell.column.id === selectColumnId,
          'numeric-cell': isNumericColumn(cell.column.id),
          'placeholder-cell': cell.getIsPlaceholder(),
          'cell-selected': isCellSelected(row.id, cell.column.id),
          'cell-active': isActiveCell(row.id, cell.column.id),
          'cell-editing': editingCell?.rowId === row.id && editingCell?.columnId === cell.column.id,
          'cell-dirty': hasPendingEdit(cellKey(row.id, cell.column.id)),
          'cell-readonly': cell.column.id !== selectColumnId && isReadonlyCell(row, cell.column.id),
        },
        getCellSelectionEdges(row.id, cell.column.id),
      ]"
      @pointerdown="handleCellPointerDown($event, row, cell.column.id)"
      @pointerenter="handleCellPointerEnter(row, cell.column.id)"
      @dblclick="startCellEdit(row, cell.column.id)"
    >
      <button
        v-if="cell.column.id === selectColumnId"
        class="row-selector"
        :class="{ active: isRowSelected }"
        type="button"
        :title="`${i18n.selectRow} ${row.id}`"
        :aria-label="`${i18n.selectRow} ${row.id}`"
        :aria-pressed="isRowSelected"
        @pointerdown.stop="handleRowPointerDown($event, row)"
        @pointerenter="handleRowPointerEnter(row)"
      >
        <span class="selector-checkbox" :class="{ checked: isRowSelected }">
          <i v-if="isRowSelected" class="pi pi-check" />
        </span>
      </button>

      <span
        v-else-if="showVirtualSkeleton && !row.getIsGrouped()"
        class="cell-skeleton"
        :style="{ width: getSkeletonWidth(cell.column.id, virtualRowIndex) }"
      />

      <div
        v-else-if="editingCell?.rowId === row.id && editingCell?.columnId === cell.column.id"
        class="cell-editor"
      >
        <input
          :ref="editorInputRef"
          v-model="draft"
          class="cell-editor-input"
          :type="getEditorType(cell.column.id)"
          :list="getEditorListId(cell.column.id)"
          :step="isNumericColumn(cell.column.id) ? 'any' : undefined"
          :disabled="editValidationPending"
          @keydown.enter.prevent="commitEdit('down')"
          @keydown.tab.prevent="commitEdit($event.shiftKey ? 'prev' : 'next')"
          @keydown.esc.prevent="cancelEdit"
          @blur="commitEdit()"
        >
        <span v-if="editValidationPending" class="cell-editor-error neutral">{{ i18n.validating }}</span>
        <span v-else-if="editError" class="cell-editor-error">{{ editError }}</span>
      </div>

      <template v-else-if="cell.getIsGrouped()">
        <button
          class="group-cell"
          type="button"
          @click="row.getToggleExpandedHandler()()"
        >
          <i :class="row.getIsExpanded() ? 'pi pi-chevron-down' : 'pi pi-chevron-right'" />
          <span>{{ getGroupedCellLabel(row, cell.column.id) }}</span>
          <span class="row-count">{{ formatNumber(row.subRows.length) }} {{ i18n.rows }}</span>
        </button>
      </template>

      <span v-else-if="cell.getIsAggregated()" class="aggregated-value">
        {{ getAggregatedValue(cell.column.id, cell.getValue()) }}
      </span>

      <span v-else-if="cell.getIsPlaceholder()" />

      <slot
        v-else
        :name="`cell-${cell.column.id}`"
        :value="getRenderedCellValue(row, cell.column.id)"
        :formatted-value="formatCellValue(cell.column.id, getRenderedCellValue(row, cell.column.id), row.original)"
        :row="row.original"
        :row-model="row"
        :column="getColumnConfig(cell.column.id)"
        :column-id="cell.column.id"
        :update-value="getCellValueUpdater(row.id, cell.column.id)"
      >
        <template v-if="getColumnDisplay(cell.column.id) === 'avatar'">
          <div class="avatar-cell">
            <span class="cell-avatar">{{ getAvatarText(cell.column.id, getRenderedCellValue(row, cell.column.id), row.original) }}</span>
            <span>{{ formatCellValue(cell.column.id, getRenderedCellValue(row, cell.column.id), row.original) }}</span>
          </div>
        </template>

        <template v-else-if="getColumnDisplay(cell.column.id) === 'tag'">
          <Tag
            :value="formatCellValue(cell.column.id, getRenderedCellValue(row, cell.column.id), row.original)"
            :severity="getCellTone(cell.column.id, getRenderedCellValue(row, cell.column.id), row.original)"
            rounded
          />
        </template>

        <template v-else-if="getColumnDisplay(cell.column.id) === 'pill'">
          <span class="value-pill" :class="getCellTone(cell.column.id, getRenderedCellValue(row, cell.column.id), row.original)">
            {{ formatCellValue(cell.column.id, getRenderedCellValue(row, cell.column.id), row.original) }}
          </span>
        </template>

        <template v-else-if="getColumnDisplay(cell.column.id) === 'meter'">
          <span class="meter-cell">
            <span class="meter-bar">
              <span :style="{ width: getMeterWidth(cell.column.id, getRenderedCellValue(row, cell.column.id)) }" />
            </span>
            <span>{{ formatCellValue(cell.column.id, getRenderedCellValue(row, cell.column.id), row.original) }}</span>
          </span>
        </template>

        <template v-else>
          {{ formatCellValue(cell.column.id, getRenderedCellValue(row, cell.column.id), row.original) }}
        </template>
      </slot>

      <button
        v-if="cell.column.id !== selectColumnId && hasPendingEdit(cellKey(row.id, cell.column.id)) && !(editingCell?.rowId === row.id && editingCell?.columnId === cell.column.id)"
        class="cell-undo-button"
        type="button"
        :title="i18n.undoCellEdit"
        :aria-label="i18n.undoCellEdit"
        @pointerdown.stop.prevent
        @click.stop="revertCellEdit?.(row.id, cell.column.id)"
      >
        <i class="pi pi-undo" />
      </button>
    </td>
  </tr>
</template>

<style scoped>
td {
  height: var(--data-grid-row-height, 52px);
  border-bottom: 1px solid var(--dg-border);
  border-right: 1px solid var(--data-grid-vertical-line-color, transparent);
  background: var(--data-grid-row-background, var(--dg-surface));
  padding: 0 var(--data-grid-cell-padding-x, 12px);
  vertical-align: middle;
  cursor: cell;
  font-size: var(--data-grid-cell-font-size, inherit);
  overflow: hidden;
  text-overflow: clip;
  white-space: nowrap;
}

tr.row-striped td {
  background: var(--data-grid-striped-row-background, var(--data-grid-row-background, var(--dg-surface)));
}

tr.group-row td {
  background: var(--dg-surface-raised);
  border-bottom: 1px solid var(--dg-border-strong);
}

tr:hover td {
  background: var(--dg-surface-hover);
}

tr.group-row:hover td {
  background: var(--dg-surface-hover);
}

tr.selected td {
  background: var(--dg-surface-selected);
}

td.cell-selected {
  position: relative;
  background: var(--dg-surface-selected) !important;
}

td.cell-selected::before {
  position: absolute;
  z-index: 2;
  inset: 0;
  border: 1px solid transparent;
  content: '';
  pointer-events: none;
}

td.cell-selection-top::before {
  border-top-color: var(--dg-accent);
}

td.cell-selection-right::before {
  border-right-color: var(--dg-accent);
}

td.cell-selection-bottom::before {
  border-bottom-color: var(--dg-accent);
}

td.cell-selection-left::before {
  border-left-color: var(--dg-accent);
}

td.cell-editing {
  overflow: visible;
  padding: 4px;
  white-space: normal;
}

td.cell-dirty {
  position: relative;
}

td.cell-dirty::after {
  position: absolute;
  top: 0;
  right: 0;
  width: 0;
  height: 0;
  border-top: 9px solid var(--dg-dirty-indicator);
  border-left: 9px solid transparent;
  content: '';
  transition: opacity 0.16s ease;
}

.cell-undo-button {
  position: absolute;
  top: 2px;
  right: 2px;
  z-index: 3;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 20px;
  height: 20px;
  border: 1px solid var(--dg-warn-bg);
  border-radius: var(--dg-radius-sm);
  background: var(--dg-surface);
  color: var(--dg-warn-text);
  cursor: pointer;
  font-size: 0.68rem;
  opacity: 0;
  padding: 0;
  transition: opacity 0.16s ease, transform 0.16s ease;
  transform: scale(0.92);
}

td.cell-dirty:hover .cell-undo-button,
td.cell-dirty:focus-within .cell-undo-button,
td.cell-dirty.cell-active .cell-undo-button {
  opacity: 1;
  transform: scale(1);
}

td.cell-dirty:hover::after,
td.cell-dirty:focus-within::after,
td.cell-dirty.cell-active::after {
  opacity: 0;
}

td.cell-readonly {
  cursor: default;
}

td.cell-selected.select-column {
  box-shadow: none;
}

tr:last-child td {
  border-bottom: 0;
}

tr.group-row .group-row-cell {
  height: var(--data-grid-row-height, 52px);
  border-top: 1px solid var(--dg-border);
  border-bottom: 1px solid var(--dg-border);
  border-right: 0;
  background: var(--dg-surface-hover);
  padding: 0 var(--data-grid-cell-padding-x, 16px);
  cursor: default;
}

:deep(.virtual-spacer td) {
  height: auto;
  border: 0;
  padding: 0;
}

.cell-skeleton {
  display: inline-flex;
  height: var(--data-grid-skeleton-height, 14px);
  min-width: 42px;
  overflow: hidden;
  border-radius: var(--dg-radius-pill);
  background: linear-gradient(90deg, var(--dg-border) 0%, var(--dg-surface-hover) 46%, var(--dg-border) 92%);
  background-size: 220% 100%;
  animation: skeleton-shimmer 0.9s ease-in-out infinite;
}

@keyframes skeleton-shimmer {
  from {
    background-position: 120% 0;
  }

  to {
    background-position: -120% 0;
  }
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

.checkbox-cell {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 100%;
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
.row-selector.active,
tr.selected .row-selector {
  border-color: transparent;
  background: transparent;
  color: var(--dg-accent);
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

.row-selector:hover .selector-checkbox,
.row-selector.active .selector-checkbox,
tr.selected .selector-checkbox {
  border-color: var(--dg-accent);
}

.selector-checkbox.checked {
  border-color: var(--dg-accent);
  background: var(--dg-accent);
}

.cell-editor {
  position: relative;
  display: grid;
  gap: 2px;
}

.cell-editor-input {
  width: 100%;
  height: var(--data-grid-editor-height, 34px);
  border: 1px solid var(--dg-accent);
  border-radius: var(--dg-radius);
  background: var(--dg-surface);
  color: var(--dg-text);
  font: inherit;
  font-weight: 700;
  outline: none;
  padding: 0 8px;
}

.cell-editor-error {
  position: absolute;
  top: calc(100% + 4px);
  left: 0;
  z-index: 30;
  border: 1px solid var(--dg-danger-border);
  border-radius: var(--dg-radius);
  background: var(--dg-danger-bg);
  color: var(--dg-danger-text);
  font-size: 0.72rem;
  font-weight: 800;
  padding: 4px 6px;
  white-space: nowrap;
}

.cell-editor-error.neutral {
  border-color: var(--dg-accent-border);
  background: var(--dg-surface-selected);
  color: var(--dg-accent);
}

.avatar-cell,
.meter-cell,
.group-cell {
  display: inline-flex;
  align-items: center;
  gap: var(--data-grid-cell-gap, 9px);
}

.cell-avatar {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: var(--data-grid-avatar-size, 28px);
  height: var(--data-grid-avatar-size, 28px);
  border-radius: var(--dg-radius-md);
  background: var(--dg-avatar-bg);
  color: var(--dg-avatar-text);
  font-size: var(--data-grid-avatar-font-size, 0.78rem);
  font-weight: 900;
}

.numeric-cell {
  font-variant-numeric: tabular-nums;
}

.value-pill {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: var(--data-grid-pill-min-width, 44px);
  height: var(--data-grid-pill-height, 26px);
  border-radius: var(--dg-radius-pill);
  font-weight: 800;
}

.value-pill.success {
  background: var(--dg-success-bg);
  color: var(--dg-success-text);
}

.value-pill.warn {
  background: var(--dg-warn-bg);
  color: var(--dg-warn-text);
}

.value-pill.danger {
  background: var(--dg-danger-bg);
  color: var(--dg-danger-text);
}

.value-pill.info {
  background: var(--dg-accent-surface);
  color: var(--dg-accent);
}

.value-pill.secondary {
  background: var(--dg-secondary-bg);
  color: var(--dg-secondary-text);
}

.meter-bar {
  position: relative;
  width: var(--data-grid-meter-width, 68px);
  height: var(--data-grid-meter-height, 8px);
  overflow: hidden;
  border-radius: var(--dg-radius-pill);
  background: var(--dg-meter-track);
}

.meter-bar span {
  display: block;
  height: 100%;
  border-radius: inherit;
  background: var(--dg-meter-fill);
}

.group-cell {
  border: 0;
  background: transparent;
  color: var(--dg-text-secondary);
  cursor: pointer;
  font: inherit;
  font-weight: 700;
  padding: 0;
}

.group-row-toggle {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  height: 100%;
  border: 0;
  background: transparent;
  color: var(--dg-text-heading);
  cursor: pointer;
  font: inherit;
  font-size: var(--data-grid-cell-font-size, 0.9rem);
  font-weight: 700;
  padding: 0;
  text-align: left;
  transition: color 0.15s ease;
}

.group-row-toggle:hover {
  color: var(--dg-accent);
}

.group-row-toggle i {
  color: var(--dg-accent);
  font-size: 0.78rem;
  transition: transform 0.2s ease;
}

.group-row-label {
  color: var(--dg-text);
  font-weight: 700;
}

.row-count {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 24px;
  height: var(--data-grid-row-count-height, 24px);
  border-radius: var(--dg-radius-sm);
  background: var(--dg-secondary-bg);
  color: var(--dg-secondary-text);
  font-size: 0.75rem;
  font-weight: 700;
  padding: 0 8px;
  margin-left: auto;
}

.aggregated-value {
  color: var(--dg-secondary-text);
  font-weight: 800;
}

.placeholder-cell {
  color: var(--dg-text-disabled);
}

</style>

