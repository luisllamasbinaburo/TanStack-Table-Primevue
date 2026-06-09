<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import type { PaginationState, SortingState } from '@tanstack/vue-table'
import Badge from 'primevue/badge'
import Button from 'primevue/button'
import Rating from 'primevue/rating'
import Select from 'primevue/select'
import Tag from 'primevue/tag'
import { DataGrid } from './datagrid'
import { products } from './data'
import {
  primeExampleProducts,
  primeRowStyleColumns,
  primeTemplateColumns,
  type PrimeExampleProduct,
} from './primeExamples'
import { productGridColumns, productGridFieldCount } from './productGrid'

const gridProducts = ref(products)
const gridSorting = ref<SortingState>([{ id: 'createdAt', desc: true }])
const gridPagination = ref<PaginationState>({ pageIndex: 0, pageSize: 100 })
const primeProducts = ref(primeExampleProducts)
const productCount = computed(() => new Intl.NumberFormat('es-ES').format(gridProducts.value.length))
const denseProducts = computed(() => gridProducts.value.slice(0, 250))
const categoryOptions = computed(() =>
  Array.from(new Set(gridProducts.value.map((product) => product.category))).sort((a, b) => a.localeCompare(b))
)
const isLoadingData = ref(true)
const currencyFormatter = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
})

function getStatusClass(value: unknown) {
  return {
    'In Stock': 'ok',
    'Low Stock': 'low',
    'Out of Stock': 'out',
  }[String(value)] ?? 'neutral'
}

function formatCurrency(value: unknown) {
  return currencyFormatter.format(Number(value))
}

function getInventorySeverity(value: unknown) {
  return {
    INSTOCK: 'success',
    LOWSTOCK: 'warn',
    OUTOFSTOCK: 'danger',
  }[String(value)] ?? 'secondary'
}

function stockSeverity(product: PrimeExampleProduct) {
  if (product.quantity === 0) return 'danger'
  if (product.quantity < 10) return 'warn'
  return 'success'
}

function rowClass(product: PrimeExampleProduct) {
  return {
    'stock-row-low': product.quantity > 0 && product.quantity < 10,
    'stock-row-out': product.quantity === 0,
  }
}

function rowStyle(product: PrimeExampleProduct) {
  return product.quantity > 50
    ? { background: '#f0fdf4' }
    : undefined
}

onMounted(() => {
  window.setTimeout(() => {
    isLoadingData.value = false
  }, 450)
})
</script>

<template>
  <div class="app-container">
    <header class="app-header">
      <div>
        <p class="eyebrow">PrimeVue + TanStack Table</p>
        <h1>Inventario de productos</h1>
      </div>
      <div class="header-metrics" aria-label="Resumen">
        <span>{{ productCount }} items</span>
        <span>{{ productGridFieldCount }} campos</span>
      </div>
    </header>

    <main class="page-stack">
      <section class="workspace">
        <DataGrid
          v-model:data="gridProducts"
          v-model:sorting="gridSorting"
          v-model:pagination="gridPagination"
          :columns="productGridColumns"
          row-key="id"
          :loading="isLoadingData"
          currency="USD"
          :page-size-options="[50, 100, 250, 500]"
        >
          <template #cell-status="{ value, formattedValue }">
            <span class="custom-status" :class="getStatusClass(value)">
              <i class="pi pi-circle-fill" />
              {{ formattedValue }}
            </span>
          </template>

          <template #cell-category="{ value, updateValue }">
            <Select
              class="category-cell-select"
              :model-value="value"
              :options="categoryOptions"
              @pointerdown.stop
              @click.stop
              @update:model-value="updateValue($event)"
            />
          </template>
        </DataGrid>
      </section>

      <section class="example-section">
        <div class="example-header">
          <div>
            <p class="eyebrow">PrimeVue doc parity</p>
            <h2>Templates de producto</h2>
          </div>
          <Button icon="pi pi-refresh" rounded raised />
        </div>

        <DataGrid
          class="demo-grid"
          :data="primeProducts"
          :columns="primeTemplateColumns"
          row-key="id"
          :initial-pagination="{ pageIndex: 0, pageSize: 5 }"
          :page-size-options="[5, 10]"
          empty-text="No products found."
        >
          <template #cell-image="{ value }">
            <img
              class="prime-product-image"
              :src="`https://primefaces.org/cdn/primevue/images/product/${value}`"
              :alt="String(value)"
            >
          </template>

          <template #cell-price="{ value }">
            {{ formatCurrency(value) }}
          </template>

          <template #cell-rating="{ value }">
            <Rating :model-value="Number(value)" readonly :cancel="false" />
          </template>

          <template #cell-inventoryStatus="{ value }">
            <Tag :value="value" :severity="getInventorySeverity(value) as any" />
          </template>
        </DataGrid>

        <div class="example-footer">
          In total there are {{ primeProducts.length }} products.
        </div>
      </section>

      <section class="example-section">
        <div class="example-header">
          <div>
            <p class="eyebrow">PrimeVue doc parity</p>
            <h2>Row class, row style y badge</h2>
          </div>
        </div>

        <DataGrid
          class="demo-grid"
          :data="primeProducts"
          :columns="primeRowStyleColumns"
          row-key="id"
          :row-class="rowClass"
          :row-style="rowStyle"
          :initial-pagination="{ pageIndex: 0, pageSize: 5 }"
          :page-size-options="[5, 10]"
        >
          <template #cell-quantity="{ value, row }">
            <Badge :value="Number(value)" :severity="stockSeverity(row) as any" />
          </template>
        </DataGrid>
      </section>

      <section class="example-section">
        <div class="example-header">
          <div>
            <p class="eyebrow">Modo dense</p>
            <h2>Inventario compacto</h2>
          </div>
          <span class="example-note">250 filas de muestra, menos aire y mismo motor</span>
        </div>

        <DataGrid
          class="demo-grid dense-demo-grid"
          :data="denseProducts"
          :columns="productGridColumns"
          row-key="id"
          density="dense"
          striped-rows
          vertical-lines
          currency="USD"
          aria-label="Inventario compacto"
          :initial-pagination="{ pageIndex: 0, pageSize: 10 }"
          :page-size-options="[10, 25, 50]"
        />
      </section>
    </main>
  </div>
</template>

<style>
@import 'primeicons/primeicons.css';

* {
  margin: 0;
  padding: 0;
  box-sizing: border-box;
}

body {
  font-family: var(--p-font-family, Inter, -apple-system, sans-serif);
  min-height: 100vh;
  color-scheme: light;
  background: var(--p-surface-ground, #f8f9fa);
  color: var(--p-text-color, #334155);
  -webkit-font-smoothing: antialiased;
}

.app-container {
  max-width: 1320px;
  margin: 0 auto;
  padding: 28px 22px;
}

.app-header {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 18px;
  margin-bottom: 18px;
}

.app-header h1 {
  color: #102a43;
  font-size: clamp(1.6rem, 3vw, 2.25rem);
  font-weight: 850;
  line-height: 1.05;
}

.eyebrow {
  color: #0f766e;
  font-size: 0.78rem;
  font-weight: 900;
  letter-spacing: 0;
  margin-bottom: 6px;
  text-transform: uppercase;
}

.header-metrics {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}

.header-metrics span {
  display: inline-flex;
  align-items: center;
  height: 32px;
  border: 1px solid #cbd5e1;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.72);
  color: #334155;
  font-size: 0.84rem;
  font-weight: 800;
  padding: 0 12px;
}

.workspace {
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 6px;
  padding: 16px;
}

.page-stack {
  display: grid;
  gap: 18px;
}

.example-section {
  border: 1px solid #e2e8f0;
  border-radius: 6px;
  background: #ffffff;
  padding: 16px;
}

.example-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 12px;
}

.example-header h2 {
  color: #102a43;
  font-size: 1.15rem;
  font-weight: 850;
}

.example-footer {
  border-top: 1px solid #e2e8f0;
  color: #475569;
  font-size: 0.86rem;
  font-weight: 800;
  margin-top: 10px;
  padding-top: 10px;
}

.example-note {
  color: #64748b;
  font-size: 0.8rem;
  font-weight: 700;
}

.demo-grid .table-shell {
  height: auto !important;
  max-height: 520px;
}

.dense-demo-grid .table-shell {
  max-height: 430px;
}

.demo-grid .grid-toolbar {
  margin-bottom: 0;
}

.prime-product-image {
  display: block;
  width: 96px;
  height: 64px;
  border-radius: 7px;
  object-fit: cover;
}

.stock-row-low td {
  background: #fff7ed !important;
}

.stock-row-out td {
  background: #fef2f2 !important;
  color: #7f1d1d;
}

.custom-status {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  min-height: 26px;
  border: 1px solid transparent;
  border-radius: 999px;
  font-size: 0.8rem;
  font-weight: 900;
  padding: 0 10px;
}

.custom-status i {
  font-size: 0.45rem;
}

.custom-status.ok {
  border-color: #bbf7d0;
  background: #f0fdf4;
  color: #166534;
}

.custom-status.low {
  border-color: #fed7aa;
  background: #fff7ed;
  color: #9a3412;
}

.custom-status.out {
  border-color: #fecaca;
  background: #fef2f2;
  color: #991b1b;
}

.category-cell-select {
  width: 100%;
  max-width: 100%;
  min-width: 126px;
}

.category-cell-select :deep(.p-select-label) {
  min-width: 0;
  overflow: hidden;
  text-overflow: clip !important;
  font-size: 0.82rem;
  font-weight: 800;
  padding-top: 5px;
  padding-bottom: 5px;
}

@media (max-width: 760px) {
  .app-container {
    padding: 20px 14px;
  }

  .app-header {
    align-items: flex-start;
    flex-direction: column;
  }

  .workspace {
    padding: 10px;
  }
}
</style>
