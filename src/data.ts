import type { Product } from './types'

const productNames = [
  'Wireless Headphones',
  'Organic Coffee Beans',
  'Running Shoes',
  'Bluetooth Speaker',
  'Yoga Mat',
  'Desk Lamp',
  'Protein Powder',
  'Mechanical Keyboard',
  'Water Bottle',
  'Office Chair',
  'USB-C Hub',
  'Green Tea Set',
  'Resistance Bands',
  'Standing Desk',
  'Smart Watch',
  'Monitor Arm',
  'Travel Backpack',
  'Air Purifier',
  'Ceramic Mug',
  'Trail Jacket',
]

const categories = ['Electronics', 'Food & Drink', 'Sports', 'Furniture', 'Home', 'Office']
const statuses: Product['status'][] = ['In Stock', 'Low Stock', 'Out of Stock']

function buildProduct(index: number): Product {
  const name = productNames[index % productNames.length]
  const category = categories[index % categories.length]
  const stockPattern = (index * 37) % 230
  const stock = index % 17 === 0 ? 0 : stockPattern
  const status = stock === 0 ? statuses[2] : stock < 15 ? statuses[1] : statuses[0]
  const price = Number((12 + ((index * 19) % 900) + ((index % 9) * 0.99)).toFixed(2))
  const rating = Number((3.4 + ((index * 7) % 17) / 10).toFixed(1))
  const date = new Date(2024, index % 12, (index % 27) + 1)

  return {
    id: index + 1,
    name: `${name} ${String(index + 1).padStart(5, '0')}`,
    category,
    price,
    stock,
    status,
    createdAt: date.toISOString().slice(0, 10),
    rating: Math.min(rating, 5),
  }
}

export const products: Product[] = Array.from({ length: 10000 }, (_, index) => buildProduct(index))
