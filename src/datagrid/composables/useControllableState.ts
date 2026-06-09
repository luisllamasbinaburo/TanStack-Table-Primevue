import { ref, watch, type Ref } from 'vue'

type StateUpdater<TValue> = TValue | ((old: TValue) => TValue)

function cloneState<TValue>(value: TValue): TValue {
  if (Array.isArray(value)) return [...value] as TValue
  if (value && typeof value === 'object') return { ...(value as Record<string, unknown>) } as TValue
  return value
}

export function applyStateUpdater<TValue>(updater: StateUpdater<TValue>, currentValue: TValue) {
  return typeof updater === 'function'
    ? (updater as (old: TValue) => TValue)(currentValue)
    : updater
}

export function useControllableState<TValue>(options: {
  controlled: () => TValue | undefined
  initial: () => TValue
  emit: (value: TValue) => void
}) {
  const state = ref(cloneState(options.controlled() ?? options.initial())) as Ref<TValue>

  watch(options.controlled, (value) => {
    if (value !== undefined) {
      state.value = cloneState(value)
    }
  })

  function setState(updater: StateUpdater<TValue>) {
    const nextValue = cloneState(applyStateUpdater(updater, state.value))
    state.value = nextValue
    options.emit(nextValue)
  }

  function resetState(value = options.initial()) {
    const nextValue = cloneState(value)
    state.value = nextValue
    options.emit(nextValue)
  }

  return {
    state,
    setState,
    resetState,
  }
}
