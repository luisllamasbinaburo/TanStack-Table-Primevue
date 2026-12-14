import type { Table } from '@tanstack/vue-table'

/**
 * Columnas hoja visibles en el orden en que se pintan: fijadas a la izquierda, centro y
 * fijadas a la derecha. `getVisibleLeafColumns()` ignora el fijado, asi que no sirve para
 * el `<colgroup>`, la navegacion con teclado ni el orden de copia/exportacion.
 */
export function getDisplayColumns<TData>(table: Table<TData>) {
  return [
    ...table.getLeftVisibleLeafColumns(),
    ...table.getCenterVisibleLeafColumns(),
    ...table.getRightVisibleLeafColumns(),
  ]
}
