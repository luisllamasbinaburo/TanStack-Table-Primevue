<script setup lang="ts" generic="TData extends object">
import { inject, type ComputedRef } from 'vue'
import type { Table as TableLike } from '@tanstack/vue-table'
import type { DataGridI18n } from './types'
import Button from 'primevue/button'
import IconField from 'primevue/iconfield'
import InputIcon from 'primevue/inputicon'
import InputText from 'primevue/inputtext'

type GroupingOption = {
  label: string
  value: string
}

const props = defineProps<{
  activeFiltersCount: number
  availableGroupingOptions: GroupingOption[]
  columnLabels: Record<string, string>
  columnsMenuOpen: boolean
  optionsMenuOpen: boolean
  globalFilterInput: string
  grouping: string[]
  isGlobalFilterPending: boolean
  searchPlaceholder: string
  selectColumnId: string
  selectedCellCount: number
  selectedCount: number
  table: TableLike<TData>
  exportCsv: () => void
  flushGlobalFilter: () => void
  getGroupingLabel: (columnId: string) => string
  handleGroupDrop: (event: DragEvent) => void
  removeGrouping: (columnId: string) => void
  resetTableState: () => void
  toggleGrouping: (columnId: string) => void
  updateGlobalFilter: (value: string | undefined) => void
}>()

const i18n = inject<ComputedRef<DataGridI18n>>('dg-i18n')!

const emit = defineEmits<{
  'update:columnsMenuOpen': [value: boolean]
  'update:optionsMenuOpen': [value: boolean]
}>()

function toggleColumnsMenu() {
  emit('update:columnsMenuOpen', !props.columnsMenuOpen)
}

function toggleOptionsMenu() {
  emit('update:optionsMenuOpen', !props.optionsMenuOpen)
}
</script>

<template>
  <div class="grid-toolbar">
    <div class="toolbar-main">
      <IconField class="global-search">
        <InputIcon class="pi pi-search" />
        <InputText
          :model-value="globalFilterInput"
          :placeholder="searchPlaceholder"
          :aria-label="searchPlaceholder"
          @update:model-value="updateGlobalFilter"
          @keydown.enter="flushGlobalFilter"
          @blur="flushGlobalFilter"
        />
        <span v-if="isGlobalFilterPending" class="search-pending">{{ i18n.searching }}</span>
      </IconField>

      <div class="toolbar-actions">
        <div class="column-menu-wrap">
          <Button
            class="columns-button"
            icon="pi pi-sliders-h"
            :label="i18n.columns"
            severity="secondary"
            size="small"
            outlined
            :aria-expanded="columnsMenuOpen"
            aria-haspopup="menu"
            @click.stop="toggleColumnsMenu"
          />
          <div
            v-if="columnsMenuOpen"
            class="floating-panel column-panel"
            role="menu"
            @click.stop
          >
            <div class="panel-title">{{ i18n.visibleColumns }}</div>
            <div
              v-for="column in table.getAllLeafColumns().filter((item) => item.id !== selectColumnId)"
              :key="column.id"
              class="column-menu-row"
            >
              <label class="check-row">
                <input
                  type="checkbox"
                  :checked="column.getIsVisible()"
                  :disabled="!column.getCanHide()"
                  @change="column.getToggleVisibilityHandler()($event)"
                >
                <span>{{ columnLabels[column.id] }}</span>
              </label>
              <div class="pin-actions">
                <button
                  class="pin-button"
                  :class="{ active: column.getIsPinned() === 'left' }"
                  type="button"
                  :disabled="!column.getCanPin()"
                  :title="column.getIsPinned() === 'left' ? i18n.unpinColumn : i18n.pinColumnLeft"
                  :aria-label="column.getIsPinned() === 'left' ? i18n.unpinColumn : i18n.pinColumnLeft"
                  @click.stop="column.pin(column.getIsPinned() === 'left' ? false : 'left')"
                >
                  <i class="pi pi-angle-double-left" />
                </button>
                <button
                  class="pin-button"
                  :class="{ active: column.getIsPinned() === 'right' }"
                  type="button"
                  :disabled="!column.getCanPin()"
                  :title="column.getIsPinned() === 'right' ? i18n.unpinColumn : i18n.pinColumnRight"
                  :aria-label="column.getIsPinned() === 'right' ? i18n.unpinColumn : i18n.pinColumnRight"
                  @click.stop="column.pin(column.getIsPinned() === 'right' ? false : 'right')"
                >
                  <i class="pi pi-angle-double-right" />
                </button>
              </div>
            </div>
          </div>
        </div>

        <Button
          icon="pi pi-filter-slash"
          :label="i18n.clear"
          severity="secondary"
          text
          :disabled="!activeFiltersCount && !selectedCount && !selectedCellCount && !grouping.length"
          @click="resetTableState"
        />

        <div class="column-menu-wrap">
          <Button
            class="options-button"
            icon="pi pi-ellipsis-v"
            severity="secondary"
            text
            aria-haspopup="menu"
            :aria-label="i18n.options"
            :aria-expanded="optionsMenuOpen"
            @click.stop="toggleOptionsMenu"
          />
          <div
            v-if="optionsMenuOpen"
            class="floating-panel options-panel"
            role="menu"
            @click.stop
          >
            <button class="menu-item" type="button" @click="table.resetColumnSizing(); toggleOptionsMenu()">
              <i class="pi pi-arrows-h" />
              {{ i18n.resetColumns }}
            </button>
            <button class="menu-item" type="button" @click="exportCsv(); toggleOptionsMenu()">
              <i class="pi pi-file-export" />
              {{ i18n.exportToCsv }}
            </button>
          </div>
        </div>
      </div>
    </div>

    <div
      class="group-toolbar"
      :class="{ empty: !grouping.length }"
      :aria-label="i18n.groupRows"
      @dragover.prevent
      @dragenter.prevent
      @drop.prevent="handleGroupDrop"
    >
      <span class="toolbar-label">{{ i18n.groupBy }}</span>
      <button
        v-for="columnId in grouping"
        :key="columnId"
        class="group-chip active"
        type="button"
        @click="removeGrouping(columnId)"
      >
        {{ getGroupingLabel(columnId) }}
        <i class="pi pi-times" />
      </button>
      <span class="drop-hint">{{ i18n.dragHeaderHere }}</span>
      <button
        v-for="option in availableGroupingOptions"
        :key="option.value"
        class="group-chip"
        type="button"
        @click="toggleGrouping(option.value)"
      >
        <i class="pi pi-plus" />
        {{ option.label }}
      </button>
    </div>
  </div>
</template>

<style scoped>
.grid-toolbar {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.toolbar-main {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
}

.toolbar-actions,
.group-toolbar {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}

.global-search {
  position: relative;
  width: min(420px, 100%);
}

.global-search :deep(.p-inputtext) {
  width: 100%;
  height: var(--data-grid-toolbar-input-height, 38px);
  font-weight: 700;
  padding-right: 94px;
}

.search-pending {
  position: absolute;
  top: 50%;
  right: 10px;
  transform: translateY(-50%);
  color: var(--dg-text-muted);
  font-size: 0.76rem;
  font-weight: 800;
  pointer-events: none;
}

.toolbar-label {
  color: var(--dg-text-muted);
  font-size: 0.76rem;
  font-weight: 700;
  text-transform: uppercase;
}

.group-chip {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  height: var(--data-grid-group-chip-height, 26px);
  border: 1px solid var(--dg-border-strong);
  border-radius: var(--dg-radius-pill);
  background: var(--dg-surface);
  color: var(--dg-text-secondary);
  cursor: pointer;
  font: inherit;
  font-size: var(--data-grid-group-chip-font-size, 0.78rem);
  font-weight: 700;
  padding: 0 var(--data-grid-group-chip-padding-x, 8px);
}

.group-chip i {
  font-size: 0.62rem;
}

.group-chip.active {
  border-color: var(--dg-accent-border);
  background: var(--dg-accent-bg);
  color: var(--dg-accent);
}

.group-toolbar {
  min-height: var(--data-grid-group-toolbar-min-height, 32px);
  border: 1px solid var(--dg-border);
  border-bottom: 0;
  border-radius: var(--dg-radius) var(--dg-radius) 0 0;
  background: var(--dg-surface-header);
  padding: 3px 6px;
}

.group-toolbar.empty {
  border-color: var(--dg-border);
}

.drop-hint {
  color: var(--dg-text-muted);
  font-size: 0.75rem;
  font-weight: 400;
}

.column-menu-wrap {
  position: relative;
}

.floating-panel {
  position: absolute;
  z-index: 20;
  min-width: 240px;
  border: 1px solid var(--dg-border-strong);
  border-radius: var(--dg-radius-lg);
  background: var(--dg-surface);
  color: var(--dg-text);
  box-shadow: var(--dg-shadow-panel);
  padding: 10px;
}

.column-panel {
  top: calc(100% + 8px);
  right: 0;
}

.options-panel {
  top: calc(100% + 8px);
  right: 0;
  min-width: 180px;
}

.menu-item {
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
  border: 0;
  border-radius: var(--dg-radius);
  background: transparent;
  color: var(--dg-text-secondary);
  cursor: pointer;
  font: inherit;
  font-size: 0.86rem;
  font-weight: 600;
  padding: 8px 12px;
  text-align: left;
}

.menu-item:hover {
  background: var(--dg-surface-raised);
}

.menu-item i {
  color: var(--dg-text-muted);
}

.panel-title {
  color: var(--dg-text);
  font-size: 0.86rem;
  font-weight: 800;
  margin-bottom: 8px;
}

.column-menu-row {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  align-items: center;
  gap: 8px;
  border-radius: var(--dg-radius);
}

.column-menu-row:hover {
  background: var(--dg-surface-raised);
}

.check-row {
  display: flex;
  align-items: center;
  gap: 8px;
  min-height: 30px;
  border-radius: var(--dg-radius);
  color: var(--dg-text-secondary);
  cursor: pointer;
  font-size: 0.86rem;
  padding: 4px 6px;
}

.check-row span {
  min-width: 0;
  overflow: hidden;
  text-overflow: clip;
  white-space: nowrap;
}

.check-row input {
  width: 15px;
  height: 15px;
  accent-color: var(--dg-accent);
}

.pin-actions {
  display: inline-flex;
  gap: 2px;
  padding-right: 4px;
}

.pin-button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 24px;
  height: 24px;
  border: 1px solid transparent;
  border-radius: var(--dg-radius-sm);
  background: transparent;
  color: var(--dg-text-muted);
  cursor: pointer;
  font-size: 0.68rem;
  padding: 0;
}

.pin-button:hover,
.pin-button.active {
  border-color: var(--dg-accent-border);
  background: var(--dg-accent-bg);
  color: var(--dg-accent);
}

.pin-button:disabled {
  cursor: default;
  opacity: 0.45;
}

@media (max-width: 760px) {
  .toolbar-main {
    align-items: stretch;
    flex-direction: column;
  }

  .toolbar-actions,
  .global-search {
    width: 100%;
  }

  .toolbar-actions {
    justify-content: space-between;
  }
}
</style>

