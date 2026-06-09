import type {
  DataGridColumn,
  DataGridColumnDefinition,
  DataGridColumnGroup,
  DataGridColumnType,
} from './types'

type FieldKey<TData extends object> = (keyof TData & string) | string
type ColumnOptions<TData extends object> = Omit<DataGridColumn<TData>, 'field' | 'header' | 'id' | 'type'> & {
  id?: string
}

export function createDataGridColumns<TData extends object>() {
  function column(type: DataGridColumnType, field: FieldKey<TData>, header: string, options: ColumnOptions<TData> = {}) {
    return {
      id: field,
      field,
      header,
      type,
      ...options,
    } satisfies DataGridColumn<TData>
  }

  function group(id: string, header: string, columns: DataGridColumn<TData>[]) {
    return { id, header, columns } satisfies DataGridColumnGroup<TData>
  }

  function define(columns: DataGridColumnDefinition<TData>[]) {
    return columns
  }

  return {
    column,
    date: (field: FieldKey<TData>, header: string, options?: ColumnOptions<TData>) =>
      column('date', field, header, options),
    define,
    group,
    money: (field: FieldKey<TData>, header: string, options?: ColumnOptions<TData>) =>
      column('currency', field, header, options),
    number: (field: FieldKey<TData>, header: string, options?: ColumnOptions<TData>) =>
      column('number', field, header, options),
    text: (field: FieldKey<TData>, header: string, options?: ColumnOptions<TData>) =>
      column('text', field, header, options),
  }
}
