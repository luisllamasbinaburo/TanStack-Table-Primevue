import { computed, type ComputedRef, type Ref } from 'vue'
import { useVirtualizer } from '@tanstack/vue-virtual'
import type { Row } from '@tanstack/vue-table'

export function useVirtualRows<TData extends object>(options: {
  rows: ComputedRef<Row<TData>[]>
  scrollElement: Ref<HTMLDivElement | null>
  rowHeight: ComputedRef<number>
  overscan?: number
}) {
  const rowVirtualizerOptions = computed(() => ({
    count: options.rows.value.length,
    getScrollElement: () => options.scrollElement.value,
    estimateSize: () => options.rowHeight.value,
    overscan: options.overscan ?? 14,
  }))
  const rowVirtualizer = useVirtualizer<HTMLDivElement, HTMLTableRowElement>(rowVirtualizerOptions)
  const virtualRows = computed(() => rowVirtualizer.value.getVirtualItems())
  const virtualPaddingTop = computed(() => virtualRows.value[0]?.start ?? 0)
  const virtualPaddingBottom = computed(() => {
    const lastItem = virtualRows.value[virtualRows.value.length - 1]
    if (!lastItem) return 0
    return Math.max(0, rowVirtualizer.value.getTotalSize() - lastItem.end)
  })
  const renderedRows = computed(() =>
    virtualRows.value
      .map((virtualRow) => ({
        row: options.rows.value[virtualRow.index],
        virtualRow,
      }))
      .filter((item) => Boolean(item.row))
  )

  return {
    rowVirtualizer,
    virtualRows,
    virtualPaddingTop,
    virtualPaddingBottom,
    renderedRows,
  }
}
