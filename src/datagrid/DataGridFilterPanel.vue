<script setup lang="ts" generic="TData extends object">
import { inject, ref, onMounted } from 'vue'
import type { ComputedRef, CSSProperties } from 'vue'
import type { Column } from '@tanstack/vue-table'
import Button from 'primevue/button'
import IconField from 'primevue/iconfield'
import InputIcon from 'primevue/inputicon'
import InputText from 'primevue/inputtext'
import Select from 'primevue/select'
import type { DataGridFilterOperator, DataGridI18n } from './types'
import type { DataGridFacetOption, DataGridFilterValue } from './filters'

const props = defineProps<{
  column: Column<TData, unknown>
  columnLabel: string
  filterValue: DataGridFilterValue
  optionSearch: string
  panelId: string
  panelStyle: CSSProperties
  areVisibleFacetOptionsSelected: (columnId: string) => boolean
  clearColumnFilter: (column: Column<TData, unknown>) => void
  formatNumber: (value: number) => string
  getFacetOptions: (columnId: string) => DataGridFacetOption[]
  getFilterOperators: (columnId: string) => { label: string; value: DataGridFilterOperator }[]
  getFilterQueryPlaceholder: (columnId: string) => string
  isNumericFilterColumn: (columnId: string) => boolean
  setFilterOperator: (column: Column<TData, unknown>, operator: DataGridFilterOperator) => void
  setFilterQuery: (column: Column<TData, unknown>, query: string | undefined) => void
  setNumericBoundary: (column: Column<TData, unknown>, field: 'min' | 'max', rawValue: string | number | undefined) => void
  shouldShowFacetValues: (columnId: string) => boolean
  shouldShowOperatorFilter: (columnId: string) => boolean
  toggleAllFacetValues: (column: Column<TData, unknown>) => void
  toggleFacetValue: (column: Column<TData, unknown>, value: string) => void
}>()

const emit = defineEmits<{
  close: []
  'update:optionSearch': [value: string]
}>()

const i18n = inject<ComputedRef<DataGridI18n>>('dg-i18n')!
const panelRef = ref<HTMLElement | null>(null)

function getFocusableElements() {
  if (!panelRef.value) return []
  return Array.from(
    panelRef.value.querySelectorAll<HTMLElement>(
      'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
    )
  ).filter((element) => !element.hasAttribute('disabled') && element.tabIndex !== -1)
}

function handleKeyDown(e: KeyboardEvent) {
  if (e.key === 'Escape') {
    e.preventDefault()
    e.stopPropagation()
    emit('close')
    return
  }
  
  if (e.key === 'Tab' && panelRef.value) {
    const focusableElements = getFocusableElements()
    if (focusableElements.length === 0) return

    const firstElement = focusableElements[0]
    const lastElement = focusableElements[focusableElements.length - 1]

    if (e.shiftKey) {
      if (document.activeElement === firstElement) {
        lastElement.focus()
        e.preventDefault()
      }
    } else {
      if (document.activeElement === lastElement) {
        firstElement.focus()
        e.preventDefault()
      }
    }
  }
}

onMounted(() => {
  getFocusableElements()[0]?.focus()
})

function updateOptionSearch(value: string | undefined) {
  emit('update:optionSearch', value ?? '')
}
</script>

<template>
  <div
    :id="panelId"
    ref="panelRef"
    class="floating-panel filter-panel"
    role="dialog"
    :aria-label="`${i18n.filterForColumn} ${columnLabel}`"
    :style="panelStyle"
    @click.stop
    @keydown="handleKeyDown"
  >
    <div class="panel-header">
      <strong>{{ columnLabel }}</strong>
      <button
        class="icon-button"
        type="button"
        :aria-label="i18n.closeFilter"
        @click="emit('close')"
      >
        <i class="pi pi-times" />
      </button>
    </div>

    <div v-if="shouldShowOperatorFilter(column.id)" class="operator-filter">
      <Select
        :model-value="filterValue.operator ?? (isNumericFilterColumn(column.id) ? 'between' : 'contains')"
        :options="getFilterOperators(column.id)"
        option-label="label"
        option-value="value"
        class="operator-select"
        @update:model-value="setFilterOperator(column, $event as DataGridFilterOperator)"
      />
      <InputText
        v-if="!isNumericFilterColumn(column.id) || filterValue.operator !== 'between'"
        :model-value="filterValue.query ?? ''"
        :placeholder="getFilterQueryPlaceholder(column.id)"
        @update:model-value="setFilterQuery(column, $event)"
      />
    </div>

    <div
      v-if="isNumericFilterColumn(column.id) && (filterValue.operator ?? 'between') === 'between'"
      class="number-filter"
    >
      <label>
        <span>{{ i18n.filterMin }}</span>
        <InputText
          :model-value="String(filterValue.min ?? '')"
          inputmode="decimal"
          @update:model-value="setNumericBoundary(column, 'min', $event)"
        />
      </label>
      <label>
        <span>{{ i18n.filterMax }}</span>
        <InputText
          :model-value="String(filterValue.max ?? '')"
          inputmode="decimal"
          @update:model-value="setNumericBoundary(column, 'max', $event)"
        />
      </label>
    </div>

    <IconField v-if="shouldShowFacetValues(column.id)" class="option-search">
      <InputIcon class="pi pi-search" />
      <InputText
        :model-value="optionSearch"
        :placeholder="i18n.searchValues"
        @update:model-value="updateOptionSearch"
      />
    </IconField>

    <label v-if="shouldShowFacetValues(column.id)" class="check-row check-row-strong">
      <input
        type="checkbox"
        :checked="areVisibleFacetOptionsSelected(column.id)"
        @change="toggleAllFacetValues(column)"
      >
      <span>{{ i18n.selectAllValues }}</span>
    </label>

    <div v-if="shouldShowFacetValues(column.id)" class="facet-list">
      <label
        v-for="option in getFacetOptions(column.id)"
        :key="option.value"
        class="check-row"
      >
        <input
          type="checkbox"
          :checked="filterValue.values.includes(option.value)"
          @change="toggleFacetValue(column, option.value)"
        >
        <span>{{ option.label }}</span>
        <span class="facet-count">{{ formatNumber(option.count) }}</span>
      </label>
    </div>

    <div class="panel-actions">
      <Button
        :label="i18n.clear"
        severity="secondary"
        text
        size="small"
        @click="clearColumnFilter(column)"
      />
      <Button
        :label="i18n.done"
        size="small"
        @click="emit('close')"
      />
    </div>
  </div>
</template>

<style scoped>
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

.filter-panel {
  position: fixed;
  z-index: 1000;
  width: 320px;
  overflow: auto;
}

.panel-header,
.panel-actions {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.panel-header {
  color: var(--dg-text);
  font-size: 0.86rem;
  font-weight: 800;
  margin-bottom: 8px;
}

.icon-button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  border: 1px solid transparent;
  border-radius: var(--dg-radius);
  background: transparent;
  color: var(--dg-text-muted);
  cursor: pointer;
}

.icon-button:hover,
.icon-button.active {
  border-color: var(--dg-accent-border);
  background: var(--dg-accent-bg);
  color: var(--dg-accent);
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

.check-row:hover {
  background: var(--dg-surface-raised);
}

.check-row input {
  width: 15px;
  height: 15px;
  accent-color: var(--dg-accent);
}

.check-row-strong {
  border-bottom: 1px solid var(--dg-border);
  border-radius: 0;
  font-weight: 800;
  margin: 6px 0;
  padding-bottom: 8px;
}

.facet-list {
  max-height: 190px;
  overflow: auto;
  padding-right: 2px;
}

.facet-count {
  margin-left: auto;
  min-width: 28px;
  border-radius: var(--dg-radius-pill);
  background: var(--dg-border);
  color: var(--dg-secondary-text);
  font-size: 0.72rem;
  font-weight: 900;
  padding: 2px 7px;
  text-align: center;
}

.operator-filter {
  display: grid;
  grid-template-columns: minmax(116px, 0.85fr) minmax(120px, 1fr);
  gap: 8px;
  margin-bottom: 8px;
}

.operator-filter :deep(.p-select),
.operator-filter :deep(.p-inputtext),
.number-filter :deep(.p-inputtext),
.option-search :deep(.p-inputtext) {
  width: 100%;
}

.filter-panel :deep(.p-select) {
  border-radius: var(--dg-radius-md);
  overflow: hidden;
}

.filter-panel :deep(.p-select-label) {
  min-width: 0;
  overflow: hidden;
  background: transparent !important;
  padding-left: 0.75rem;
}

.number-filter {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
  margin-bottom: 8px;
}

.number-filter label {
  display: grid;
  gap: 4px;
  color: var(--dg-text-muted);
  font-size: 0.76rem;
  font-weight: 800;
  text-transform: uppercase;
}

.panel-actions {
  border-top: 1px solid var(--dg-border);
  margin-top: 10px;
  padding-top: 10px;
}
</style>

