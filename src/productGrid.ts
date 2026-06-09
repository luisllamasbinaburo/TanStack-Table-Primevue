import { createDataGridColumns, type DataGridColumnDefinition, type DataGridTone } from './datagrid'
import type { Product } from './types'

export const productGridFieldCount = 7
const column = createDataGridColumns<Product>()

const statusOptions: Product['status'][] = ['In Stock', 'Low Stock', 'Out of Stock']
const currencyFormatter = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
})
const numberFormatter = new Intl.NumberFormat('es-ES')

function normalizeEditInput(rawValue: unknown) {
  return String(rawValue ?? '').trim()
}

function parsePrice(rawValue: unknown) {
  const parsed = Number(normalizeEditInput(rawValue).replace(',', '.'))
  if (!Number.isFinite(parsed) || parsed < 0) throw new Error('Precio invalido')
  return Number(parsed.toFixed(2))
}

function parseStock(rawValue: unknown) {
  const parsed = Number(normalizeEditInput(rawValue))
  if (!Number.isInteger(parsed) || parsed < 0) throw new Error('Stock invalido')
  return parsed
}

function parseRating(rawValue: unknown) {
  const parsed = Number(normalizeEditInput(rawValue).replace(',', '.'))
  if (!Number.isFinite(parsed) || parsed < 0 || parsed > 5) throw new Error('Rating 0-5')
  return Number(parsed.toFixed(1))
}

function parseStatus(rawValue: unknown) {
  const value = normalizeEditInput(rawValue)
  if (!statusOptions.includes(value as Product['status'])) throw new Error('Estado invalido')
  return value as Product['status']
}

function getStatusTone(value: unknown): DataGridTone {
  return ({
    'In Stock': 'success',
    'Low Stock': 'warn',
    'Out of Stock': 'danger',
  }[String(value)] as DataGridTone | undefined) ?? 'secondary'
}

function getStockTone(value: unknown): DataGridTone {
  const stock = Number(value)
  if (stock === 0) return 'danger'
  if (stock <= 12) return 'warn'
  return 'success'
}

function getCategoryOptions(rows: readonly Product[]) {
  return Array.from(new Set(rows.map((item) => item.category)))
}

export const productGridColumns: DataGridColumnDefinition<Product>[] = column.define([
  column.group('productBlock', 'Producto', [
    column.text('name', 'Producto', {
      size: 260,
      minSize: 170,
      maxSize: 520,
      editable: true,
      filter: 'text',
    }),
    column.text('category', 'Categoria', {
      size: 150,
      minSize: 120,
      maxSize: 280,
      enableGrouping: true,
      editable: true,
      filter: 'set',
      editorOptions: getCategoryOptions,
    }),
  ]),
  column.group('inventoryBlock', 'Inventario', [
    column.money('price', 'Precio', {
      size: 130,
      minSize: 100,
      maxSize: 220,
      aggregation: 'mean',
      editable: true,
      filter: 'currency',
      parseEditValue: ({ rawValue }) => parsePrice(rawValue),
      aggregateFormat: ({ value }) => `Media ${currencyFormatter.format(Number(value))}`,
    }),
    column.number('stock', 'Stock', {
      size: 110,
      minSize: 90,
      maxSize: 180,
      aggregation: 'sum',
      enableGrouping: true,
      editable: true,
      filter: 'number',
      parseEditValue: ({ rawValue }) => parseStock(rawValue),
      getTone: ({ value }) => getStockTone(value),
      aggregateFormat: ({ value }) => `Total ${numberFormatter.format(Number(value))}`,
    }),
    column.text('status', 'Estado', {
      size: 145,
      minSize: 120,
      maxSize: 240,
      enableGrouping: true,
      editable: true,
      filter: 'set',
      strictOptions: true,
      editorOptions: statusOptions,
      parseEditValue: ({ rawValue }) => parseStatus(rawValue),
      getTone: ({ value }) => getStatusTone(value),
    }),
  ]),
  column.group('qualityBlock', 'Calidad', [
    column.number('rating', 'Rating', {
      size: 140,
      minSize: 110,
      maxSize: 220,
      aggregation: 'mean',
      editable: true,
      filter: {
        type: 'number',
        operators: ['between', 'equals', 'gte', 'lte'],
      },
      format: ({ value }) => Number(value).toFixed(1),
      parseEditValue: ({ rawValue }) => parseRating(rawValue),
      aggregateFormat: ({ value }) => `Media ${Number(value).toFixed(1)}`,
    }),
    column.date('createdAt', 'Alta', {
      size: 145,
      minSize: 120,
      maxSize: 220,
      editable: true,
      filter: false,
    }),
  ]),
])
