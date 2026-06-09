import { createDataGridColumns } from './datagrid'

export interface PrimeExampleProduct {
  id: number
  code: string
  name: string
  image: string
  price: number
  category: string
  rating: number
  inventoryStatus: 'INSTOCK' | 'LOWSTOCK' | 'OUTOFSTOCK'
  quantity: number
}

const column = createDataGridColumns<PrimeExampleProduct>()

export const primeExampleProducts: PrimeExampleProduct[] = [
  {
    id: 1000,
    code: 'f230fh0g3',
    name: 'Bamboo Watch',
    image: 'bamboo-watch.jpg',
    price: 65,
    category: 'Accessories',
    rating: 5,
    inventoryStatus: 'INSTOCK',
    quantity: 24,
  },
  {
    id: 1001,
    code: 'nvklal433',
    name: 'Black Watch',
    image: 'black-watch.jpg',
    price: 72,
    category: 'Accessories',
    rating: 4,
    inventoryStatus: 'LOWSTOCK',
    quantity: 8,
  },
  {
    id: 1002,
    code: 'zz21cz3c1',
    name: 'Blue Band',
    image: 'blue-band.jpg',
    price: 79,
    category: 'Fitness',
    rating: 3,
    inventoryStatus: 'INSTOCK',
    quantity: 38,
  },
  {
    id: 1003,
    code: '244wgerg2',
    name: 'Blue T-Shirt',
    image: 'blue-t-shirt.jpg',
    price: 29,
    category: 'Clothing',
    rating: 5,
    inventoryStatus: 'OUTOFSTOCK',
    quantity: 0,
  },
  {
    id: 1004,
    code: 'h456wer53',
    name: 'Bracelet',
    image: 'bracelet.jpg',
    price: 15,
    category: 'Accessories',
    rating: 4,
    inventoryStatus: 'INSTOCK',
    quantity: 61,
  },
]

export const primeTemplateColumns = column.define([
  column.text('name', 'Name', { filter: 'text' }),
  column.text('image', 'Image', { filter: false, enableSorting: false, size: 140 }),
  column.money('price', 'Price', { filter: 'currency', size: 120 }),
  column.text('category', 'Category', { filter: 'set', enableGrouping: true }),
  column.number('rating', 'Reviews', { filter: 'number', size: 150 }),
  column.text('inventoryStatus', 'Status', { filter: 'set', enableGrouping: true, size: 140 }),
])

export const primeRowStyleColumns = column.define([
  column.text('code', 'Code', { filter: 'text' }),
  column.text('name', 'Name', { filter: 'text' }),
  column.text('category', 'Category', { filter: 'set', enableGrouping: true }),
  column.number('quantity', 'Quantity', { filter: 'number', enableGrouping: true, size: 130 }),
])
