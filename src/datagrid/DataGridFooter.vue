<script setup lang="ts">
import { inject, type ComputedRef } from 'vue'
import type { PaginationState } from '@tanstack/vue-table'
import type { DataGridDensity, DataGridFooterSummaryPosition, DataGridI18n } from './types'
import Button from 'primevue/button'
import Select from 'primevue/select'

type TableLike = {
  getCanNextPage: () => boolean
  getCanPreviousPage: () => boolean
  nextPage: () => void
  previousPage: () => void
  setPageIndex: (pageIndex: number) => void
  setPageSize: (pageSize: number) => void
  resetColumnSizing: () => void
}

type RowVirtualizerLike = {
  scrollToIndex: (index: number) => void
}

defineProps<{
  currentRowsDescription: string
  density: DataGridDensity
  hasPendingEdits: boolean
  isPaginated: boolean
  isSavingEdits: boolean
  pageCount: number
  pageSizeOptions: number[]
  showPageSizeSelector: boolean
  summaryPosition: DataGridFooterSummaryPosition
  pendingEditCount: number
  pagination: PaginationState
  rowVirtualizer: RowVirtualizerLike
  saveError: string
  showEditActions: boolean
  table: TableLike
  visibleRowsLength: number
  selectedCount?: number
  selectedCellCount?: number
  formatNumber: (value: number) => string
  revertPendingChanges: () => void
  savePendingChanges: () => void
}>()

const i18n = inject<ComputedRef<DataGridI18n>>('dg-i18n')!
</script>

<template>
  <div class="grid-footer">
    <div class="footer-start">
      <slot name="start" />
      <div v-if="summaryPosition === 'left'" class="pagination-info">
        {{ currentRowsDescription }}
        <div v-if="selectedCount !== undefined && selectedCount > 0" class="selection-stats">
          {{ i18n.selectedRows }}: {{ selectedCount }}
          <span v-if="selectedCellCount !== undefined && selectedCellCount > 0" class="cell-stats">
            ({{ i18n.selectedCells }}: {{ selectedCellCount }})
          </span>
        </div>
        <span v-if="hasPendingEdits" class="dirty-count">
          {{ formatNumber(pendingEditCount) }} {{ i18n.pendingChanges }}
        </span>
        <span v-if="saveError" class="save-error">{{ saveError }}</span>
      </div>
    </div>

    <div class="footer-controls">
      <div v-if="summaryPosition === 'pagination'" class="pagination-info">
        {{ currentRowsDescription }}
        <div v-if="selectedCount !== undefined && selectedCount > 0" class="selection-stats">
          {{ i18n.selectedRows }}: {{ selectedCount }}
          <span v-if="selectedCellCount !== undefined && selectedCellCount > 0" class="cell-stats">
            ({{ i18n.selectedCells }}: {{ selectedCellCount }})
          </span>
        </div>
        <span v-if="hasPendingEdits" class="dirty-count">
          {{ formatNumber(pendingEditCount) }} {{ i18n.pendingChanges }}
        </span>
        <span v-if="saveError" class="save-error">{{ saveError }}</span>
      </div>

      <template v-if="showEditActions && hasPendingEdits">
        <Button
          severity="secondary"
          text
          :disabled="isSavingEdits"
          @click="revertPendingChanges"
        >
          <i class="pi pi-undo" />
          {{ i18n.cancelChanges }}
        </Button>
        <Button
          :loading="isSavingEdits"
          @click="savePendingChanges"
        >
          <i class="pi pi-save" />
          {{ i18n.saveChanges }}
        </Button>
      </template>

      <template v-if="isPaginated">
        <Select
          v-if="showPageSizeSelector"
          :model-value="pagination.pageSize"
          :options="pageSizeOptions"
          class="page-size-select"
          :overlay-class="`data-grid-select-overlay data-grid-${density}`"
          :aria-label="i18n.rowsPerPage"
          @update:model-value="table.setPageSize(Number($event))"
        />
        <Button
          icon="pi pi-angle-double-left"
          severity="secondary"
          text
          :aria-label="i18n.firstPage"
          :disabled="!table.getCanPreviousPage()"
          @click="table.setPageIndex(0)"
        />
        <Button
          icon="pi pi-angle-left"
          severity="secondary"
          text
          :aria-label="i18n.previousPage"
          :disabled="!table.getCanPreviousPage()"
          @click="table.previousPage()"
        />
        <Button
          icon="pi pi-angle-right"
          severity="secondary"
          text
          :aria-label="i18n.nextPage"
          :disabled="!table.getCanNextPage()"
          @click="table.nextPage()"
        />
        <Button
          icon="pi pi-angle-double-right"
          severity="secondary"
          text
          :aria-label="i18n.lastPage"
          :disabled="!table.getCanNextPage()"
          @click="table.setPageIndex(pageCount - 1)"
        />
      </template>

      <template v-else>
        <Button
          icon="pi pi-angle-double-up"
          severity="secondary"
          text
          :aria-label="i18n.goToStart"
          @click="rowVirtualizer.scrollToIndex(0)"
        />
        <Button
          icon="pi pi-angle-double-down"
          severity="secondary"
          text
          :aria-label="i18n.goToEnd"
          @click="rowVirtualizer.scrollToIndex(Math.max(visibleRowsLength - 1, 0))"
        />
      </template>
    </div>
  </div>
</template>

<style scoped>
.grid-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
  font-size: var(--data-grid-footer-font-size, inherit);
}

.footer-controls {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}

.footer-start {
  display: flex;
  align-items: center;
  min-width: 0;
  gap: 10px;
}

.pagination-info {
  display: inline-flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  color: var(--dg-text-muted);
  font-size: var(--data-grid-footer-font-size, 0.88rem);
  font-weight: 400;
}

.dirty-count {
  border: 1px solid var(--dg-warn-bg);
  border-radius: var(--dg-radius-pill);
  background: var(--dg-warn-bg);
  color: var(--dg-warn-text);
  font-size: 0.76rem;
  font-weight: 900;
  padding: 3px 8px;
}

.save-error {
  color: var(--dg-danger-text);
  font-size: 0.78rem;
  font-weight: 900;
}

.page-size-select {
  width: 64px;
}

:deep(.page-size-select.p-select) {
  min-height: 28px;
  height: 28px;
}

:deep(.page-size-select .p-select-label) {
  display: flex !important;
  align-items: center !important;
  font-size: 0.76rem;
  padding: 0.3rem 0.4rem;
}

:deep(.page-size-select .p-select-dropdown) {
  width: 1.5rem;
}

@media (max-width: 760px) {
  .grid-footer {
    align-items: stretch;
    flex-direction: column;
  }

  .footer-controls {
    width: 100%;
  }

  .footer-start {
    width: 100%;
  }
}
</style>

