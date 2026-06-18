<script setup lang="ts" generic="TData extends object">
import { inject, ref, watch, type ComputedRef } from 'vue'
import type { Table as TableLike } from '@tanstack/vue-table'
import type { DataGridI18n, DataGridToolbarMode } from './types'
import Button from 'primevue/button'
import IconField from 'primevue/iconfield'
import InputIcon from 'primevue/inputicon'
import InputText from 'primevue/inputtext'

const props = defineProps<{
  activeFiltersCount: number
  columnLabels: Record<string, string>
  columnsMenuOpen: boolean
  toolbarMode: DataGridToolbarMode
  optionsMenuOpen: boolean
  globalFilterInput: string
  grouping: string[]
  isGlobalFilterPending: boolean
  searchPlaceholder: string
  selectColumnId: string
  selectedCellCount: number
  selectedCount: number
  table: TableLike<TData>
  copyAll: (includeHeaders?: boolean) => void | Promise<boolean>
  clearSelection: () => void
  exportExcel: () => void | Promise<void>
  flushGlobalFilter: () => void
  getGroupingLabel: (columnId: string) => string
  handleGroupDrop: (event: DragEvent) => void
  removeGrouping: (columnId: string) => void
  resetColumnsState: () => void
  resetTableState: () => void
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

function handleCopyAll(includeHeaders = false) {
  void props.copyAll(includeHeaders)
  toggleOptionsMenu()
}

function handleClearSelection() {
  props.clearSelection()
  toggleOptionsMenu()
}

const submenuOpen = ref(false)

watch(
  () => props.optionsMenuOpen,
  (val) => {
    if (!val) {
      submenuOpen.value = false
    }
  }
)
</script>

<template>
  <div
    class="grid-toolbar"
    :class="`mode-${toolbarMode}`"
  >
    <IconField v-if="toolbarMode === 'expanded'" class="global-search">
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

    <div
      v-if="toolbarMode !== 'compact'"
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
    </div>

    <div class="toolbar-actions">
      <div v-if="toolbarMode !== 'compact'" class="column-menu-wrap">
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
          </div>
        </div>
      </div>

      <Button
        v-if="toolbarMode !== 'compact'"
        :label="i18n.clear"
        severity="secondary"
        text
        :disabled="!activeFiltersCount && !selectedCount && !selectedCellCount && !grouping.length"
        @click="resetTableState"
      >
        <template #icon>
          <svg class="p-button-icon clear-filter-icon" viewBox="0 0 24 24" aria-hidden="true">
            <path fill="currentColor" d="M10.83 8H21V6H8.83zm5 5H18v-2h-4.17zM14 16.83V18h-4v-2h3.17l-3-3H6v-2h2.17l-3-3H3V6h.17L1.39 4.22L2.8 2.81l18.38 18.38l-1.41 1.41z" />
          </svg>
        </template>
      </Button>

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
          <template v-if="toolbarMode === 'compact'">
            <div
              class="submenu-wrap"
              @mouseenter="submenuOpen = true"
              @mouseleave="submenuOpen = false"
            >
              <button
                class="menu-item submenu-trigger"
                type="button"
                @click.stop="submenuOpen = !submenuOpen"
              >
                <i class="pi pi-sliders-h" />
                <span>{{ i18n.columns }}</span>
                <i class="pi pi-angle-right submenu-chevron" />
              </button>
              <div
                v-if="submenuOpen"
                class="floating-panel submenu-panel"
                role="menu"
                @click.stop
              >
                <div class="panel-title">{{ i18n.visibleColumns }}</div>
                <div class="submenu-columns-list">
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
                  </div>
                </div>
              </div>
            </div>
            <span class="menu-separator" />
            <button
              class="menu-item"
              type="button"
              :disabled="!activeFiltersCount && !selectedCount && !selectedCellCount && !grouping.length"
              @click="resetTableState(); toggleOptionsMenu()"
            >
              <svg class="clear-filter-icon" viewBox="0 0 24 24" aria-hidden="true">
                <path fill="currentColor" d="M10.83 8H21V6H8.83zm5 5H18v-2h-4.17zM14 16.83V18h-4v-2h3.17l-3-3H6v-2h2.17l-3-3H3V6h.17L1.39 4.22L2.8 2.81l18.38 18.38l-1.41 1.41z" />
              </svg>
              {{ i18n.clear }}
            </button>
          </template>
          <button class="menu-item" type="button" @click="handleCopyAll()">
            <i class="pi pi-copy" />
            {{ i18n.copyAll }}
          </button>
          <button class="menu-item" type="button" @click="handleCopyAll(true)">
            <i class="pi pi-table" />
            {{ i18n.copyAllWithHeaders }}
          </button>
          <button
            class="menu-item"
            type="button"
            :disabled="!selectedCount && !selectedCellCount"
            @click="handleClearSelection"
          >
            <i class="pi pi-times" />
            {{ i18n.clearSelection }}
          </button>
          <span class="menu-separator" />
          <button class="menu-item" type="button" @click="resetColumnsState(); toggleOptionsMenu()">
            <i class="pi pi-arrows-h" />
            {{ i18n.resetColumns }}
          </button>
          <button class="menu-item" type="button" @click="exportExcel(); toggleOptionsMenu()">
            <i class="pi pi-file-excel" />
            {{ i18n.exportToExcel }}
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.grid-toolbar {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  align-items: center;
  gap: 6px 14px;
}

.global-search {
  grid-column: 1;
  grid-row: 1;
}

.toolbar-actions {
  grid-column: 2;
  grid-row: 1;
  justify-self: end;
}

.group-toolbar {
  grid-column: 1 / -1;
  grid-row: 2;
}

.grid-toolbar.mode-default {
  min-height: var(--data-grid-group-toolbar-min-height, 32px);
  border: 1px solid var(--dg-border);
  border-bottom: 0;
  border-radius: var(--dg-radius) var(--dg-radius) 0 0;
  background: var(--dg-surface-header);
  gap: 8px;
  padding: 5px 6px;
}

.grid-toolbar.mode-default .group-toolbar {
  grid-column: 1;
  grid-row: 1;
  min-width: 0;
  min-height: 0;
  border: 0;
  border-radius: 0;
  background: transparent;
  padding: 0;
}

.grid-toolbar.mode-default .toolbar-actions {
  grid-column: 2;
  grid-row: 1;
}

.grid-toolbar.mode-default .toolbar-actions :deep(.p-button) {
  min-height: 26px;
  height: 26px;
  font-size: 0.75rem;
  padding-block: 0.15rem;
}

.grid-toolbar.mode-compact {
  position: absolute;
  top: 5px;
  right: 22px;
  z-index: 8;
  display: block;
}

.grid-toolbar.mode-compact .toolbar-actions {
  display: block;
}

.grid-toolbar.mode-compact .options-panel {
  top: calc(100% + 4px);
  right: 0;
  min-width: 240px;
  overflow: visible;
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
  height: var(--data-grid-group-chip-height, 22px);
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
  transform: translateY(1px);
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
  padding: 5px 6px;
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
  display: grid;
  gap: 2px;
  padding: 6px;
}

:deep(.options-button.p-button) {
  width: 28px;
  height: 28px;
  padding: 0;
}

:deep(.options-button .p-button-icon) {
  font-size: 0.76rem;
}

.menu-item {
  display: grid;
  grid-template-columns: 20px minmax(0, 1fr);
  align-items: center;
  gap: 8px;
  min-height: var(--data-grid-menu-item-height, 32px);
  width: 100%;
  border: 0;
  border-radius: var(--dg-radius);
  background: transparent;
  color: var(--dg-text-secondary);
  cursor: pointer;
  font: inherit;
  font-size: var(--data-grid-menu-font-size, 0.82rem);
  font-weight: 400;
  padding: 0 9px;
  text-align: left;
}

.menu-item:hover {
  background: var(--dg-surface-raised);
  color: var(--dg-text);
}

.menu-item i {
  color: var(--dg-text-muted);
  font-size: 0.84rem;
  text-align: center;
}

.menu-item:hover i {
  color: var(--dg-accent);
}

.clear-filter-icon {
  flex: 0 0 auto;
  width: 1rem;
  height: 1rem;
}

.menu-item .clear-filter-icon {
  width: 0.84rem;
  height: 0.84rem;
  justify-self: center;
}

.menu-item:disabled {
  color: var(--dg-text-disabled);
  cursor: default;
}

.menu-item:disabled:hover {
  background: transparent;
  color: var(--dg-text-disabled);
}

.menu-item:disabled:hover i {
  color: var(--dg-text-disabled);
}

.menu-separator {
  display: block;
  height: 1px;
  margin: 4px 2px;
  background: var(--dg-border);
}

.panel-title {
  color: var(--dg-text);
  font-size: var(--data-grid-menu-font-size, 0.82rem);
  font-weight: 800;
  padding: 3px 9px 5px;
}

.column-menu-row {
  border-radius: var(--dg-radius);
}

.column-menu-row:hover {
  background: var(--dg-surface-raised);
}

.check-row {
  display: flex;
  align-items: center;
  gap: 8px;
  min-height: 32px;
  border-radius: var(--dg-radius);
  color: var(--dg-text-secondary);
  cursor: pointer;
  font-size: var(--data-grid-menu-font-size, 0.82rem);
  padding: 0 9px;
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

.submenu-wrap {
  position: relative;
}

.submenu-trigger {
  grid-template-columns: 20px minmax(0, 1fr) 14px;
}

.submenu-chevron {
  font-size: 0.7rem;
  justify-self: end;
  color: var(--dg-text-muted);
}

.menu-item:hover .submenu-chevron {
  color: var(--dg-accent);
}

.submenu-panel {
  position: absolute;
  top: -6px;
  right: calc(100% + 4px);
  z-index: 21;
  min-width: 220px;
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 6px;
}

.submenu-columns-list {
  max-height: 250px;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 2px;
}

@media (max-width: 760px) {
  .grid-toolbar,
  .grid-toolbar.mode-default {
    grid-template-columns: minmax(0, 1fr);
  }

  .global-search,
  .group-toolbar,
  .toolbar-actions,
  .grid-toolbar.mode-default .group-toolbar,
  .grid-toolbar.mode-default .toolbar-actions {
    grid-column: 1;
    grid-row: auto;
    width: 100%;
  }

  .toolbar-actions {
    justify-content: space-between;
  }

  .grid-toolbar.mode-compact {
    display: block;
  }

  .grid-toolbar.mode-compact .toolbar-actions {
    width: auto;
  }
}
</style>

