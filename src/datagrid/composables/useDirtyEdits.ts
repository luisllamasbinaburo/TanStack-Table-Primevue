import { computed, ref, shallowRef } from 'vue'
import type { DataGridPendingEdit } from '../types'

export function useDirtyEdits<TData extends object>() {
  const pendingEdits = shallowRef<Map<string, DataGridPendingEdit<TData>>>(new Map())
  const isSavingEdits = ref(false)
  const saveError = ref('')

  const pendingEditCount = computed(() => pendingEdits.value.size)
  const hasPendingEdits = computed(() => pendingEdits.value.size > 0)
  const pendingEditList = computed(() => Array.from(pendingEdits.value.values()))

  function setPendingEdit(change: DataGridPendingEdit<TData>) {
    const next = new Map(pendingEdits.value)
    next.set(change.key, change)
    pendingEdits.value = next
  }

  function clearPendingEdits() {
    pendingEdits.value = new Map()
    saveError.value = ''
  }

  function removePendingEdit(key: string) {
    const next = new Map(pendingEdits.value)
    next.delete(key)
    pendingEdits.value = next
  }

  function hasPendingEdit(key: string) {
    return pendingEdits.value.has(key)
  }

  return {
    pendingEdits,
    pendingEditCount,
    pendingEditList,
    hasPendingEdits,
    isSavingEdits,
    saveError,
    setPendingEdit,
    clearPendingEdits,
    removePendingEdit,
    hasPendingEdit,
  }
}
