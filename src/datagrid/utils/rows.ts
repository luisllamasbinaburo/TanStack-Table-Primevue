import type { DataGridColumn, DataGridRowId } from '../types'

export type DataGridRowKey<TData extends object> =
  | (keyof TData & string)
  | ((row: TData, index: number) => DataGridRowId)

export function cloneRows<TData extends object>(rows: readonly TData[]) {
  return rows.map((item) => ({ ...item })) as TData[]
}

export function getValueByPath<TData extends object>(row: TData, path: string | undefined) {
  if (!path) return undefined

  return path.split('.').reduce<unknown>((value, key) => {
    if (value == null || typeof value !== 'object') return undefined
    return (value as Record<string, unknown>)[key]
  }, row)
}

export function setValueByPath<TData extends object>(row: TData, path: string, value: unknown): TData {
  const keys = path.split('.').filter(Boolean)
  if (!keys.length) return row

  const root = { ...(row as Record<string, unknown>) }
  let cursor = root

  for (const key of keys.slice(0, -1)) {
    const current = cursor[key]
    const next = current && typeof current === 'object'
      ? { ...(current as Record<string, unknown>) }
      : {}

    cursor[key] = next
    cursor = next
  }

  cursor[keys[keys.length - 1]] = value
  return root as TData
}

export function getColumnRawValue<TData extends object>(row: TData, column: DataGridColumn<TData>) {
  return getValueByPath(row, column.field ?? column.id)
}

export function setColumnRawValue<TData extends object>(
  row: TData,
  column: DataGridColumn<TData>,
  value: unknown
) {
  return setValueByPath(row, column.field ?? column.id, value)
}

export function resolveRowId<TData extends object>(
  row: TData,
  index: number,
  rowKey: DataGridRowKey<TData> | undefined
): DataGridRowId {
  const resolvedRowKey = rowKey ?? 'id'

  if (typeof resolvedRowKey === 'function') return resolvedRowKey(row, index)

  const value = getValueByPath(row, resolvedRowKey)
  return value == null ? index : String(value)
}

export function createRowIdIndex<TData extends object>(
  rows: readonly TData[],
  rowKey: DataGridRowKey<TData> | undefined
) {
  return new Map(rows.map((item, index) => [String(resolveRowId(item, index, rowKey)), index]))
}
