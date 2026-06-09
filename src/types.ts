export interface Product {
  id: number
  name: string
  category: string
  price: number
  stock: number
  status: 'In Stock' | 'Low Stock' | 'Out of Stock'
  createdAt: string
  rating: number
}
