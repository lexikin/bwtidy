import type { QueryClient } from '@tanstack/react-query'
import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import { useState } from 'react'
import { expect } from 'vitest'
import { columnGroup } from '../shared/coordinates.ts'
import type { GridColumn, GridData, GridRow } from '../api/grid.ts'
import { jsonResponse, mockFetch, newQueryClient, renderWithQuery } from '../test-utils.tsx'
import GridPage from './GridPage.tsx'
import type { VaultView } from './views.ts'

// A plain column of the grid answer: its label is its id and its group the id's prefix. The extra
// fields turn on secret, multi or readOnly (or set another group).
export function gridColumn(id: string, extra: Partial<GridColumn> = {}): GridColumn {
  return { id, label: id, group: columnGroup(id), secret: false, multi: false, readOnly: false, ...extra }
}

// A row without a revisionDate gets one from its place: 2026-10-01T10:00:00Z for the first row,
// 2026-10-02T10:00:00Z for the second, and so on.
type RowSpec = Omit<GridRow, 'revisionDate'> & { revisionDate?: string }

// The server's grid answer from a short description: a column given as an id is a plain one. The
// rest (toFill, folders and the like) goes in extra.
export function gridAnswer(
  columns: (string | GridColumn)[],
  rows: RowSpec[],
  extra: Omit<GridData, 'columns' | 'rows'> = {},
): GridData {
  return {
    columns: columns.map((column) => (typeof column === 'string' ? gridColumn(column) : column)),
    rows: rows.map((row, index) => ({
      revisionDate: `2026-10-${String(index + 1).padStart(2, '0')}T10:00:00Z`,
      ...row,
    })),
    ...extra,
  }
}

export type Routes = Parameters<typeof mockFetch>[0]

interface RenderGridOptions {
  // More routes for the fetch mock, or another answer for GET /api/grid.
  routes?: Routes
  queryClient?: QueryClient
  initialView?: VaultView
}

function TestGridPage({ initialView }: { initialView: VaultView }) {
  const [view, setView] = useState(initialView)
  return <GridPage view={view} onViewChange={setView} />
}

// Mounts GridPage with the query client of test-utils and a fetch mock that answers GET /api/grid.
// The answer may be a function, to change it during the test. Every other request a test makes
// needs a route of its own.
export function renderGrid(answer: GridData | (() => GridData), { routes = {}, queryClient = newQueryClient(), initialView = 'all' }: RenderGridOptions = {}) {
  const fetchMock = mockFetch({
    'GET /api/grid': () => jsonResponse(200, typeof answer === 'function' ? answer() : answer),
    ...routes,
  })
  renderWithQuery(<TestGridPage initialView={initialView} />, queryClient)
  return { fetchMock, queryClient }
}

export async function renderWideGrid(answer: GridData | (() => GridData), options?: RenderGridOptions) {
  const rendered = renderGrid(answer, options)
  fireEvent.click(await screen.findByRole('button', { name: /^Columns/ }))
  const dialog = await screen.findByRole('dialog', { name: 'Columns' })
  fireEvent.click(within(dialog).getByRole('button', { name: 'Show all' }))
  fireEvent.keyDown(dialog, { key: 'Escape' })
  await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Columns' })).toBeNull())
  return rendered
}

export async function openColumnFilter(column: string) {
  const name = `Filter by ${column}`
  fireEvent.click(await screen.findByRole('button', { name }))
  return within(await screen.findByRole('dialog', { name }))
}

export async function toggleColumn(label: string) {
  fireEvent.click(await screen.findByRole('button', { name: /^Columns/ }))
  const dialog = await screen.findByRole('dialog', { name: 'Columns' })
  fireEvent.click(within(dialog).getByRole('checkbox', { name: label }))
  fireEvent.keyDown(dialog, { key: 'Escape' })
  await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Columns' })).toBeNull())
}

export async function chooseColumnValues(column: string, ...values: string[]) {
  const menu = await openColumnFilter(column)
  const all = menu.getByRole<HTMLInputElement>('checkbox', { name: 'Select all' })
  if (!all.checked) {
    fireEvent.click(all)
  }
  fireEvent.click(all)
  for (const name of values) {
    fireEvent.click(menu.getByRole('checkbox', { name }))
  }
  fireEvent.click(menu.getByRole('button', { name: 'Apply' }))
}
