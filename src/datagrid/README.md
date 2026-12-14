# DataGrid

Componente reusable de rejilla empresarial basado en Vue, PrimeVue, TanStack Table y virtualizacion.

## Uso basico

```vue
<script setup lang="ts">
import { ref } from 'vue'
import type { PaginationState, SortingState } from '@tanstack/vue-table'
import { DataGrid, createDataGridColumns } from './datagrid'

interface Customer {
  id: number
  name: string
  country: string
  balance: number
}

const rows = ref<Customer[]>([])
const sorting = ref<SortingState>([])
const pagination = ref<PaginationState>({ pageIndex: 0, pageSize: 100 })
const column = createDataGridColumns<Customer>()

const columns = column.define([
  column.text('name', 'Nombre', { editable: true, filter: 'text' }),
  column.text('country', 'Pais', { editable: true, filter: 'set', enableGrouping: true }),
  column.money('balance', 'Saldo', { editable: true, filter: 'currency' }),
])
</script>

<template>
  <DataGrid
    v-model:data="rows"
    v-model:sorting="sorting"
    v-model:pagination="pagination"
    :columns="columns"
    row-key="id"
    currency="EUR"
  />
</template>
```

## API principal

- `data`: filas del grid. Se puede usar con `v-model:data` para recoger ediciones inline.
- `columns`: columnas planas o agrupadas.
- `rowKey`: campo o funcion para identificar filas de forma estable.
- `loading`: bloquea visualmente toda la rejilla con una mascara, spinner y `i18n.loadingText`.
- `stripedRows`, `verticalLines`: activa filas alternas y lineas verticales grises para una lectura mas tipo hoja de calculo.
- `compactToolbar`: `true` por defecto. Coloca Columnas, Limpiar y Opciones en la misma barra de agrupacion.
- `showGroupingSuggestions`: `false` por defecto. Activalo para mostrar los pills que proponen columnas agrupables.
- `showGroupingBar`: `true` por defecto. Con `false` desaparecen la etiqueta, el drop target y los grupos activos; las acciones siguen disponibles.
- `showGlobalSearch`: `false` por defecto. Activalo junto a `compactToolbar="false"` para recuperar el buscador dentro de la toolbar.
- `selectionMode`: `'row'` por defecto. Admite `'row'`, `'cell'` y `'none'`. El modo `cell` conserva selección rectangular y copia tipo Excel; `none` elimina también la columna de checkboxes.
- `paginationMode`: `paginated` por defecto. Usa `virtual` para demos/stress sin paginar.
- `v-model:sorting`, `v-model:column-filters`, `v-model:column-visibility`, `v-model:grouping`, `v-model:expanded`, `v-model:column-sizing`, `v-model:global-filter`, `v-model:selection`, `v-model:pagination`: estado controlable desde la aplicacion.
- `initialSorting`, `initialGrouping`, `initialColumnVisibility`, `initialPagination`: estado inicial cuando no se usa `v-model`.
- `locale`, `currency`, `density`, `rowHeight`, `facetOptionLimit`, `globalFilterDebounceMs`, `ariaLabel`: ajustes de comportamiento y accesibilidad. `density` admite `large`, `normal` (por defecto) y `dense`; `rowHeight` sigue teniendo prioridad si lo defines.
- `editMode`: `buffered` por defecto. Las celdas editadas quedan pendientes hasta pulsar Guardar. Usa `immediate` para emitir `update:data` en cada celda.
- `readonly`, `saveChanges`, `validateEdit`: permisos, guardado y validacion global.
- `i18n`: permite sustituir todos los textos de interfaz, incluidos loader, paginacion, seleccion y operadores/placeholder de filtros.

## Toolbar y buscador externo

El preset por defecto reproduce la composicion compacta de Ideo: acciones en la barra de agrupacion, sin pills sugeridos y sin una fila reservada para buscar.

```vue
<script setup lang="ts">
import { ref } from 'vue'

const filter = ref('')
</script>

<template>
  <header>
    <input v-model="filter" type="search" placeholder="Filtrar clientes...">
  </header>

  <DataGrid
    v-model:global-filter="filter"
    :data="rows"
    :columns="columns"
    row-key="id"
  />
</template>
```

Para recuperar la composicion extensa anterior:

```vue
<DataGrid
  :compact-toolbar="false"
  :show-global-search="true"
  :show-grouping-suggestions="true"
  :data="rows"
  :columns="columns"
/>
```

## Seleccion

```vue
<DataGrid selection-mode="row" />
<DataGrid selection-mode="cell" />
<DataGrid selection-mode="none" />
```

El checkbox superior alterna únicamente las filas visibles. Con paginacion mantiene la seleccion realizada en otras paginas y refleja el estado de la pagina actual.

## Pie y paginacion

- `showPageSizeSelector` muestra el selector de filas por pagina. Por defecto esta oculto y se utiliza el valor configurado en `pagination` o `initialPagination`.
- `footerSummaryPosition="left"` deja el resumen a la izquierda. Usa `"pagination"` para colocarlo junto a los controles de paginacion.
- El slot `footer-start` reserva la zona izquierda del pie para acciones del programa anfitrion.

## Notas importantes

- Usa siempre un `rowKey` estable y unico. Si no se encuentra valor para la fila, el grid cae al indice como ultimo recurso, pero eso no es recomendable con ordenacion, filtros, seleccion o edicion.
- El patron recomendado para buscar es controlar `v-model:global-filter` desde un input situado en el header de la aplicacion. Asi la rejilla no reserva una fila completa para un unico campo.
- La búsqueda global y los operadores de texto usan coincidencia por inclusión, ignorando mayúsculas y acentos. No se aplican aproximaciones difusas: buscar `60522` solo encuentra valores que contienen realmente `60522`.
- En `editMode: 'buffered'`, los valores pendientes se muestran en la celda y se copian desde la UI, pero el modelo base de TanStack sigue trabajando con los datos originales hasta guardar. Esto evita reordenaciones sorpresivas mientras editas; si quieres que sort/filter reaccionen a cada cambio, usa `editMode: 'immediate'`.
- Las filas se clonan de forma superficial para proteger el array original. Si editas estructuras profundamente anidadas, define `parseEditValue`/`set` de columna con cuidado o normaliza esos datos antes de pasarlos al grid.

## Columnas

El camino recomendado es definir columnas simples y usar templates para celdas especiales.

Los super-headers son opcionales: usa `column.group(...)` si quieres agrupar visualmente varias columnas; si pasas columnas planas, no aparece la cabecera superior.

Cada columna soporta formato, filtros tipo Excel, agrupacion, resizing, edicion y copy compatible con Excel:

- `filter: 'text' | 'set' | 'number' | 'currency' | 'date' | false`: filtros comodos por columna.
- `filter: { type, operators, enableValues, optionLimit, placeholder }`: configuracion avanzada del filtro.
- En el panel de filtro se pueden anadir varias condiciones por columna ("Anadir condicion") y combinarlas con Y / O; por ejemplo, *empieza por* `mon` Y *contiene* `arm`. Los valores marcados en la lista se aplican ademas en Y. El valor del filtro guarda la primera condicion en `operator`/`query`/`min`/`max` y las demas en `conditions`, con `join: 'and' | 'or'`.
- `format`, `clipboardFormat`, `parseEditValue`, `aggregateFormat`: puntos de extension por columna.
- `editable`, `readonly`, `validateEditValue`: control fino de edicion por columna/celda.

Las opciones `display`, `getTone`, `getAvatarText`, `meterMax` y `skeletonWidth` existen para casos rapidos, pero no son necesarias si usas templates.

## Templates

Puedes personalizar una celda con slots dinamicos:

```vue
<DataGrid :data="rows" :columns="columns" row-key="id">
  <template #cell-name="{ value, row, updateValue }">
    <strong>{{ value }}</strong>
    <small>{{ row.id }}</small>
  </template>
</DataGrid>
```

El slot recibe `value`, `formattedValue`, `row`, `rowModel`, `column`, `columnId` y `updateValue`.

## Edición, actualización de datos y pegado

- En modo `buffered`, usa un `rowKey` único y estable. Al sustituir `data`, la tabla conserva los cambios pendientes por fila y columna. Si cambia el valor original en el servidor o desaparece una fila, el guardado se bloquea. Revisa y vuelve a editar la celda para aceptar la nueva base o descarta los cambios.
- Durante un guardado puedes seguir editando. Las modificaciones posteriores quedan pendientes para el siguiente guardado.
- Al vaciar un número o importe, el editor predeterminado devuelve `null`. Usa `validateEditValue` para rechazarlo en campos obligatorios o `parseEditValue` para personalizar la conversión.
- Con `selection-mode="cell"`, selecciona la celda inicial y pulsa Ctrl+V o Cmd+V para pegar texto tabulado desde Excel. El bloque sigue el orden visible y respeta las posiciones de las celdas no editables. Si no cabe en la página o falla una validación, se rechaza el bloque completo.
- Puedes traducir los errores mediante `i18n` con las claves `invalidOption`, `invalidNumber`, `invalidDate`, `missingRow`, `missingColumn`, `invalidValue`, `saveFailed`, `editConflict` e `invalidPaste`.
- Trata `change.key` como una clave opaca. Para identificar una celda usa `rowId` y `columnId`.
