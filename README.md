# PrimeVue TanStack DataGrid

An enterprise-grade data grid component built with **Vue 3**, **PrimeVue 4**, and **TanStack Table**. Features virtual scrolling, inline editing, Excel-like filtering, grouping, and full keyboard navigation.

## Features

- **Virtual Scrolling** — handles thousands of rows with smooth performance via `@tanstack/vue-virtual`
- **Inline Editing** — buffered mode (batch save) or immediate mode per cell
- **Column Filters** — text, set (multi-select), number, currency, and date filters
- **Column Grouping** — drag columns to group, with aggregate support (sum, avg, count, min, max)
- **Sorting** — multi-column sorting with custom comparators
- **Pagination** — standard paginated mode or virtual (scroll-based)
- **Selection Modes** — row, rectangular cell selection, or selection disabled
- **Excel-like Copy** — copy cells/paste values with clipboard format hooks
- **Export** — copy selections with headers or export visible data to Excel
- **Column Resizing & Reordering** — drag to resize or reorder columns
- **Column Visibility** — toggle columns on/off
- **Custom Cell Templates** — Vue slots for full control over cell rendering
- **Global Search** — búsqueda por inclusión, sin falsos positivos fuzzy, ignorando mayúsculas y acentos
- **Loading Mask** — bloquea toda la rejilla con una máscara accesible durante la carga
- **Density Modes** — compact, normal, or custom row height
- **i18n** — locale and currency formatting via configurable props
- **Keyboard Navigation** — full keyboard-driven grid interaction
- **Accessibility** — ARIA labels and screen reader support

## Installation

```bash
npm install
```

## Development

```bash
npm run dev
```

## Build

```bash
npm run build
```

## Quick Start

```vue
<script setup lang="ts">
import { ref } from 'vue'
import type { PaginationState, SortingState } from '@tanstack/vue-table'
import { DataGrid, createDataGridColumns } from './datagrid'

interface Customer {
  id: number
  name: string
  country: string
  balance: number
}

const rows = ref<Customer[]>([])
const sorting = ref<SortingState>([])
const pagination = ref<PaginationState>({ pageIndex: 0, pageSize: 100 })
const column = createDataGridColumns<Customer>()

const columns = column.define([
  column.text('name', 'Name', { editable: true, filter: 'text' }),
  column.text('country', 'Country', { editable: true, filter: 'set', enableGrouping: true }),
  column.money('balance', 'Balance', { editable: true, filter: 'currency' }),
])
</script>

<template>
  <DataGrid
    v-model:data="rows"
    v-model:sorting="sorting"
    v-model:pagination="pagination"
    :columns="columns"
    row-key="id"
    currency="EUR"
  />
</template>
```

## Documentation

See the [DataGrid README](./src/datagrid/README.md) for full API documentation.

## Tech Stack

- [Vue 3](https://vuejs.org/)
- [PrimeVue 4](https://primevue.org/)
- [TanStack Table](https://tanstack.com/table)
- [TanStack Virtual](https://tanstack.com/virtual)
- [TypeScript](https://www.typescriptlang.org/)
- [Vite](https://vitejs.dev/)
