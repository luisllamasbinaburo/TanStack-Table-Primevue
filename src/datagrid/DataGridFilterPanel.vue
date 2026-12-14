<script setup lang="ts" generic="TData extends object">
import { computed, inject, ref, onMounted } from 'vue'
import type { ComputedRef, CSSProperties } from 'vue'
import type { Column } from '@tanstack/vue-table'
import Button from 'primevue/button'
import IconField from 'primevue/iconfield'
import InputIcon from 'primevue/inputicon'
import InputText from 'primevue/inputtext'
import Select from 'primevue/select'
import type { DataGridDensity, DataGridFilterOperator, DataGridI18n } from './types'
import type { DataGridFacetOption, DataGridFilterCondition, DataGridFilterJoin, DataGridFilterValue } from './filters'

const props = defineProps<{
  column: Column<TData, unknown>
  columnLabel: string
  density: DataGridDensity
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
}>()

const emit = defineEmits<{
  close: []
  'update:optionSearch': [value: string]
}>()

const i18n = inject<ComputedRef<DataGridI18n>>('dg-i18n')!
const panelRef = ref<HTMLElement | null>(null)

/** Condiciones del filtro en orden: la principal y las anadidas. */
const conditions = computed<DataGridFilterCondition[]>(() => {
  const { operator, query, min, max, conditions: extra = [] } = props.filterValue
  return [{ operator, query, min, max }, ...extra]
})
const isDate = computed(() => props.isDateFilterColumn(props.column.id))
const isNumeric = computed(() => props.isNumericFilterColumn(props.column.id))
const join = computed<DataGridFilterJoin>(() => props.filterValue.join ?? 'and')

function getOperator(condition: DataGridFilterCondition): DataGridFilterOperator {
  return condition.operator ?? (isNumeric.value || isDate.value ? 'equals' : 'contains')
}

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
    <div class="filter-sections">
      <div v-if="shouldShowOperatorFilter(column.id)" class="operator-filter-section">
        <template v-for="(condition, index) in conditions" :key="index">
          <div class="operator-filter" :class="{ removable: conditions.length > 1 }">
            <Select
              :model-value="getOperator(condition)"
              :options="getFilterOperators(column.id)"
              option-label="label"
              option-value="value"
              class="operator-select"
              :overlay-class="`data-grid-select-overlay data-grid-${density}`"
              @update:model-value="setFilterOperator(column, $event as DataGridFilterOperator, index)"
            />
            <template v-if="getOperator(condition) !== 'between'">
              <input
                v-if="isDate"
                type="date"
                class="date-input"
                :value="condition.query ?? ''"
                :placeholder="getFilterQueryPlaceholder(column.id)"
                @input="setFilterQuery(column, ($event.target as HTMLInputElement).value, index)"
              >
              <InputText
                v-else
                :model-value="condition.query ?? ''"
                :placeholder="getFilterQueryPlaceholder(column.id)"
                @update:model-value="setFilterQuery(column, $event, index)"
              />
            </template>
            <span v-else />
            <Button
              v-if="conditions.length > 1"
              class="remove-condition"
              icon="pi pi-times"
              severity="secondary"
              text
              size="small"
              :aria-label="i18n.filterRemoveCondition"
              :title="i18n.filterRemoveCondition"
              @click="removeFilterCondition(column, index)"
            />
          </div>

          <div v-if="getOperator(condition) === 'between' && (isDate || isNumeric)" class="number-filter">
            <label v-for="field in (['min', 'max'] as const)" :key="field">
              <span>{{ field === 'min' ? i18n.filterMin : i18n.filterMax }}</span>
              <input
                v-if="isDate"
                type="date"
                class="date-input"
                :value="String(condition[field] ?? '')"
                @input="setDateBoundary(column, field, ($event.target as HTMLInputElement).value, index)"
              >
              <InputText
                v-else
                :model-value="String(condition[field] ?? '')"
                inputmode="decimal"
                @update:model-value="setNumericBoundary(column, field, $event, index)"
              />
            </label>
          </div>
        </template>

        <div class="condition-actions">
          <!-- Una sola forma de combinar las condiciones de la columna: todas con Y o todas con O. -->
          <div
            v-if="conditions.length > 1"
            class="filter-join"
            role="radiogroup"
            :aria-label="`${i18n.filterAnd} / ${i18n.filterOr}`"
          >
            <button
              type="button"
              role="radio"
              :aria-checked="join === 'and'"
              :class="{ active: join === 'and' }"
              @click="setFilterJoin(column, 'and')"
            >
              {{ i18n.filterAnd }}
            </button>
            <button
              type="button"
              role="radio"
              :aria-checked="join === 'or'"
              :class="{ active: join === 'or' }"
              @click="setFilterJoin(column, 'or')"
            >
              {{ i18n.filterOr }}
            </button>
          </div>
          <Button
            class="add-condition"
            icon="pi pi-plus"
            :label="i18n.filterAddCondition"
            severity="secondary"
            text
            size="small"
            @click="addFilterCondition(column)"
          />
        </div>
      </div>

      <div v-if="shouldShowFacetValues(column.id)" class="facet-filter-section">
        <IconField class="option-search">
          <InputIcon class="pi pi-search" />
          <InputText
            :model-value="optionSearch"
            :placeholder="i18n.searchValues"
            @update:model-value="updateOptionSearch"
          />
        </IconField>

        <label class="check-row check-row-strong">
          <input
            type="checkbox"
            :checked="areVisibleFacetOptionsSelected(column.id)"
            @change="toggleAllFacetValues(column)"
          >
          <span>{{ i18n.selectAllValues }}</span>
        </label>

        <div class="facet-list">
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
      </div>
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
  font-size: 0.82rem;
}

.filter-panel :deep(.p-inputtext),
.filter-panel :deep(.p-select),
.filter-panel :deep(.p-select-label),
.filter-panel :deep(.p-button) {
  font-size: inherit;
}

.filter-sections {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.operator-filter-section {
  display: grid;
  gap: 8px;
}

.operator-filter-section + .facet-filter-section {
  border-top: 1px solid var(--dg-border);
  padding-top: 14px;
}

.panel-actions {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.check-row {
  display: flex;
  align-items: center;
  gap: 8px;
  min-height: 30px;
  border-radius: var(--dg-radius);
  color: var(--dg-text-secondary);
  cursor: pointer;
  font-size: inherit;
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
  font-weight: 400;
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
  color: var(--dg-text-muted);
  font-size: 0.72rem;
  font-weight: 400;
  padding: 2px 4px;
  text-align: center;
}

.operator-filter {
  display: grid;
  grid-template-columns: minmax(116px, 0.85fr) minmax(120px, 1fr);
  gap: 8px;
}

.operator-filter.removable {
  grid-template-columns: minmax(0, 0.85fr) minmax(0, 1fr) var(--data-grid-control-height);
}

.operator-filter .remove-condition {
  width: var(--data-grid-control-height);
  padding: 0;
}

.condition-actions {
  display: flex;
  align-items: center;
  gap: 8px;
  /* Recorta el aire bajo la fila antes de la lista de valores. */
  margin-bottom: -8px;
}

/* Siempre a la derecha, haya o no selector Y / O. */
.filter-panel .condition-actions .add-condition {
  min-height: 24px;
  height: 24px;
  margin-left: auto;
  font-size: 0.74rem;
  font-weight: 500;
  gap: 4px;
  padding: 0 6px;
}

.filter-panel .condition-actions .add-condition :deep(.p-button-label) {
  font-weight: 500;
}

.filter-panel .condition-actions .add-condition :deep(.p-button-icon) {
  font-size: 0.68rem;
}

.filter-join {
  display: inline-flex;
  border: 1px solid var(--dg-border-strong);
  border-radius: var(--dg-radius-md);
  overflow: hidden;
}

.filter-join button {
  min-width: 24px;
  height: 20px;
  border: 0;
  background: var(--dg-surface);
  color: var(--dg-text-muted);
  cursor: pointer;
  font: inherit;
  font-size: 0.66rem;
  font-weight: 800;
  padding: 0 5px;
}

.filter-join button + button {
  border-left: 1px solid var(--dg-border-strong);
}

.filter-join button.active {
  background: var(--dg-accent-bg);
  color: var(--dg-accent);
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

.filter-panel :deep(.p-select),
.filter-panel :deep(.p-inputtext) {
  height: var(--data-grid-control-height);
  min-height: var(--data-grid-control-height);
  font-size: var(--data-grid-control-font-size);
}

.filter-panel :deep(.p-inputtext) {
  padding-block: 0;
}

.filter-panel :deep(.p-button) {
  min-height: var(--data-grid-control-height);
  font-size: var(--data-grid-control-font-size);
}

.filter-panel :deep(.p-select-label) {
  display: flex !important;
  align-items: center !important;
  min-width: 0;
  overflow: hidden;
  background: transparent !important;
  padding-left: var(--data-grid-control-padding-x);
  padding-block: 0;
}

.filter-panel :deep(.p-select-dropdown) {
  width: var(--data-grid-select-dropdown-width);
}

.number-filter {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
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

.date-input {
  width: 100%;
  height: var(--data-grid-control-height);
  min-height: var(--data-grid-control-height);
  border: 1px solid var(--dg-border-strong);
  border-radius: var(--dg-radius-md);
  background: var(--dg-surface);
  color: var(--dg-text);
  font: inherit;
  font-weight: 400;
  padding: 0 0.75rem;
  outline: none;
}

.date-input:focus {
  border-color: var(--dg-accent);
}

.operator-filter .date-input {
  min-width: 120px;
}

.number-filter .date-input {
  width: 100%;
}
</style>

