import { test, after } from 'node:test'
import assert from 'node:assert/strict'
import { createServer } from 'vite'
import { ref, shallowRef, nextTick } from 'vue'
import { createTable, getCoreRowModel, getSortedRowModel } from '@tanstack/vue-table'

const vite = await createServer({
  configFile: false,
  server: { middlewareMode: true, hmr: false, watch: null },
  optimizeDeps: { noDiscovery: true },
})
after(() => vite.close())
const load = name => vite.ssrLoadModule('/src/datagrid/' + name + '.ts')
const { useDataGridEditing } = await load('composables/useDataGridEditing')
const { useDirtyEdits } = await load('composables/useDirtyEdits')
const { useDataGridSelection } = await load('composables/useDataGridSelection')
const { useDataGridExport } = await load('composables/useDataGridExport')
const { parseClipboardText, useDataGridClipboard } = await load('composables/useDataGridClipboard')
const { cellKey } = await load('utils/cellKey')
const { getColumnRawValue, setColumnRawValue, cloneRows } = await load('utils/rows')

function grid(props = {}, mode = 'buffered') {
  const localData = shallowRef([{ id: 'a', x: 1, y: 2 }])
  const dirty = useDirtyEdits()
  const emitted = []
  const edit = useDataGridEditing({
    ...dirty, props, localData, cellKey, cloneRows, getColumnRawValue, setColumnRawValue,
    editMode: ref(mode), editorOptionSets: ref({}),
    i18n: ref({ invalidNumber: 'Invalid number', editConflict: 'Conflict', saveFailed: 'Failed' }),
    getColumnConfig: id => ({ id, type: 'number', editable: true }),
    findLocalDataIndex: id => localData.value.findIndex(row => row.id === id),
    emit: (...args) => emitted.push(args),
    focusGrid() {}, syncTanStackRowSelection() {}, resolveAccessFlag: flag => flag,
    isReadonlyCell: () => false, editableColumnIds: ref(new Set(['x', 'y'])), grouping: ref([]),
    selectedRows: ref(), selectedCells: ref(), anchorCell: ref(), focusCell: ref(), editorInput: ref(),
  })
  return { ...dirty, ...edit, localData, emitted }
}

test('refresh merges by stable ID and blocks conflicting or missing rows', async () => {
  const g = grid()
  await g.updateCellValue('a', 'x', 5)
  g.localData.value = [{ id: 'b' }, { id: 'a', x: 1, y: 9 }]
  assert.equal(g.reconcilePendingEdits(), true)
  assert.deepEqual(g.pendingEditList.value[0].nextRow, { id: 'a', x: 5, y: 9 })
  for (const data of [[], [{ id: 'a', x: 3 }]]) {
    g.localData.value = data
    await g.savePendingChanges()
    assert.equal(g.saveError.value, 'Conflict')
    assert.equal(g.pendingEditCount.value, 1)
    assert.equal(g.emitted.some(([name]) => name === 'update:data'), false)
  }
  g.localData.value = [{ id: 'a', x: 5 }]
  g.reconcilePendingEdits()
  assert.equal(g.pendingEditCount.value, 0)
})

test('in-flight save keeps subsequent changes, including return to original value', async () => {
  let release
  const g = grid({ saveChanges: () => new Promise(resolve => { release = resolve }) })
  await g.updateCellValue('a', 'x', 5)
  const save = g.savePendingChanges()
  await g.updateCellValue('a', 'x', 1)
  await g.updateCellValue('a', 'y', 7)
  release()
  await save
  assert.deepEqual(g.localData.value, [{ id: 'a', x: 5, y: 2 }])
  assert.deepEqual(g.pendingEditList.value.map(c => [c.previousValue, c.value]), [[5, 1], [2, 7]])
})

test('failed save keeps edits and reports a localized error', async () => {
  const g = grid({ saveChanges: () => Promise.reject(null) })
  await g.updateCellValue('a', 'x', 3)
  await g.savePendingChanges()
  assert.equal(g.pendingEditCount.value, 1)
  assert.equal(g.saveError.value, 'Failed')
})

test('empty number stays null when reopening the editor', async () => {
  const g = grid()
  const row = { id: 'a', original: g.localData.value[0], getValue: () => 1, getIsGrouped: () => false }
  g.startCellEdit(row, 'x')
  g.editDraft.value = ''
  await g.commitEdit()
  assert.equal(g.pendingEditList.value[0].value, null)
  g.startCellEdit(row, 'x')
  assert.equal(g.editDraft.value, '')
})

test('Excel TSV supports quoted fields, blank cells, escaped quotes and CRLF', () => {
  assert.deepEqual(parseClipboardText('1\t"two\twords"\r\n"3""4"\t\r\n'), [['1', 'two\twords'], ['3"4', '']])
  assert.equal(parseClipboardText('"unfinished'), null)
})

test('paste is atomic, validates input and emits one immediate update', async () => {
  const g = grid({ validateEdit: async ({ value }) => value < 0 ? 'negative' : undefined }, 'immediate')
  const paste = value => g.pasteCells([
    { rowId: 'a', columnId: 'x', value: '3,5' },
    { rowId: 'a', columnId: 'y', value },
  ])
  await paste('oops')
  assert.equal(g.saveError.value, 'Invalid number')
  await paste('-1')
  assert.equal(g.saveError.value, 'negative')
  assert.equal(g.emitted.length, 0)
  await paste('4')
  assert.deepEqual(g.localData.value, [{ id: 'a', x: 3.5, y: 4 }])
  assert.equal(g.emitted.filter(([name]) => name === 'update:data').length, 1)
})

test('controlled selection initializes and round-trips IDs without feedback', async () => {
  const model = ref({ rowIds: ['first'], cells: [] })
  let updates = 0
  const s = useDataGridSelection(model, ref({}), ref([]), ref(new Map()), ref([]), ref([]), () => {},
    (event, value) => {
      if (event === 'update:selection' && ++updates < 5) model.value = value
    })
  assert.ok(s.selectedRows.value.has('first'))
  assert.notEqual(cellKey('a::b', 'c'), cellKey('a', 'b::c'))
  s.selectedCells.value = new Set([cellKey('a::b', 'c::d')])
  await nextTick()
  assert.equal(updates, 1)
  assert.deepEqual(model.value.cells, [{ rowId: 'a::b', columnId: 'c::d' }])
  const clipboard = useDataGridClipboard(s.selectedCells, s.selectedRows, ref(['a', 'a::b']),
    ref(['c::d']), ref([{ id: 'a::b' }]), ref([]), (_, v) => v, () => 'ok', cellKey, String)
  assert.equal(clipboard.getClipboardText(), 'ok')
})

test('Excel rows follow sorting for all rows and selected rows', () => {
  const table = createTable({
    data: [{ x: 1 }, { x: 2 }], columns: [{ accessorKey: 'x' }],
    state: { sorting: [{ id: 'x', desc: true }] },
    getCoreRowModel: getCoreRowModel(), getSortedRowModel: getSortedRowModel(),
  })
  for (const ids of [[], ['0', '1']]) {
    const excel = useDataGridExport({ table, selectedRows: ref(new Set(ids)), selectedCells: ref(new Set()) })
    assert.deepEqual(excel.getExportRows().map(row => row.original.x), [2, 1])
  }
})

test('refresh during save preserves remote fields and later local edits by ID', async () => {
  let release
  const g = grid({ saveChanges: () => new Promise(resolve => { release = resolve }) })
  await g.updateCellValue('a', 'x', 5)
  const save = g.savePendingChanges()
  await g.updateCellValue('a', 'x', 1)
  g.localData.value = [{ id: 'b' }, { id: 'a', x: 1, y: 9 }]
  g.reconcilePendingEdits()
  release()
  await save
  assert.deepEqual(g.localData.value, [{ id: 'b' }, { id: 'a', x: 5, y: 9 }])
  assert.equal(g.pendingEditList.value[0].value, 1)
  assert.equal(g.pendingEditList.value[0].previousValue, 5)
})
