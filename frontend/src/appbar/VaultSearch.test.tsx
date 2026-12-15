import { fireEvent, screen } from '@testing-library/react'
import { afterEach, expect, test, vi } from 'vitest'
import type { GridRow } from '../api/grid.ts'
import { jsonResponse, mockFetch, renderWithQuery } from '../test-utils.tsx'
import VaultSearch from './VaultSearch.tsx'

function row(id: string, cells: GridRow['cells']): GridRow {
  return { id, cells, revisionDate: '2026-12-01T12:00:00Z' }
}

const login = row('login', { name: 'Maple mail', type: 'login', folder: 'Work', 'login.uris': ['https://maple.example'] })
const card = row('card', { name: 'Maple card', type: 'card', folder: 'Home', 'card.brand': 'Visa', 'card.number': { masked: true } })
const untyped = row('untyped', { name: 'Maple record' })
const note = row('tool', { name: 'bwtidy', type: 'note' })

function renderSearch(hideToolNote = false) {
  const requests = mockFetch({
    'GET /api/grid': () => jsonResponse(200, { columns: [], rows: [login, card, untyped, note], toolNoteId: 'tool' }),
    'GET /api/settings/display': () => jsonResponse(200, { dateFormat: 'system', hideToolNote, rareFieldsMax: 0 }),
  })
  const onFindItem = vi.fn()
  renderWithQuery(<VaultSearch onFindItem={onFindItem} />)
  const input = screen.getByRole('combobox', { name: 'Search vault' })
  function search(value: string) {
    fireEvent.focus(input)
    fireEvent.change(input, { target: { value } })
  }
  return { requests, onFindItem, input, search }
}

afterEach(() => vi.unstubAllGlobals())

test('search finds different item types and matches all words across saved text fields', async () => {
  const { search, onFindItem, input } = renderSearch()
  search('mAPle')
  expect(await screen.findByRole('option', { name: /Maple mail.*Login.*Work/ })).toBeInTheDocument()
  expect(screen.getByRole('option', { name: /Maple card.*Card.*Home/ })).toBeInTheDocument()
  expect(screen.getByRole('option', { name: 'Maple record' })).toBeInTheDocument()

  search('work maple.example')
  expect(screen.getAllByRole('option')).toHaveLength(1)
  fireEvent.click(screen.getByRole('option', { name: /Maple mail/ }))
  expect(onFindItem).toHaveBeenCalledExactlyOnceWith(login)
  expect(input).toHaveValue('')
})

test('search uses only the grid data and skips masked values and a hidden tool note', async () => {
  const { requests, search } = renderSearch(true)
  search('maple visa')
  expect(await screen.findByRole('option', { name: /Maple card/ })).toBeInTheDocument()

  search('masked')
  expect(await screen.findByText('No matching items')).toBeInTheDocument()
  search('bwtidy')
  expect(screen.queryByRole('option')).not.toBeInTheDocument()
  expect(requests.mock.calls.map(([path]) => path)).toEqual(['/api/grid', '/api/settings/display'])
})
