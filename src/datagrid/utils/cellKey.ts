import type { DataGridCellPosition } from '../types'

export function cellKey(rowId: string, columnId: string) {
  return JSON.stringify([rowId, columnId])
}

export function decodeCellKey(key: string): DataGridCellPosition {
  const [rowId, columnId] = JSON.parse(key) as [string, string]
  return { rowId, columnId }
}
