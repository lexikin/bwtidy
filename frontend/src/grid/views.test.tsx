import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import { afterEach, expect, test, vi } from 'vitest'
import { chooseColumnValues, gridAnswer, gridColumn, renderGrid, toggleColumn } from './testSupport.tsx'

afterEach(() => vi.unstubAllGlobals())

const grid = gridAnswer(
  [
    'name', 'type', 'folder', 'login.uris', 'passkeys', 'login.totp',
    gridColumn('login.password', { secret: true }),
    'login.username', 'card.brand', 'fields.Limit',
  ],
  [
    { id: 'mail', cells: { name: 'Mail account', type: 'login', 'login.username': 'dev', 'login.password': { masked: true } } },
    { id: 'wiki', cells: { name: 'Wiki account', type: 'login' } },
    { id: 'card', cells: { name: 'Travel card', type: 'card', 'card.brand': 'Visa', 'fields.Limit': 'Monthly' } },
    { id: 'note', cells: { name: 'Garage note', type: 'note' } },
  ],
)

async function selectType(label: string) {
  const tablist = await screen.findByRole('tablist', { name: 'Item type' })
  fireEvent.click(within(tablist).getByRole('tab', { name: label }))
  expect(await screen.findByRole('tabpanel', { name: label })).toBeInTheDocument()
}

function headers() {
  return Array.from(document.querySelectorAll('.ag-header-cell[col-id]'), (cell) => cell.getAttribute('col-id'))
}

test('item type tabs show a table with the matching rows and columns', async () => {
  renderGrid(grid)
  await screen.findByText('Travel card')

  await selectType('Logins')
  await waitFor(() => expect(headers()).toContain('login.username'))
  expect(headers().filter((id) => id?.startsWith('login.') || id === 'passkeys')).toEqual([
    'login.username', 'login.password', 'login.totp', 'passkeys', 'login.uris',
  ])
  expect(headers()).not.toContain('card.brand')
  expect(headers()).not.toContain('fields.Limit')
  expect(headers()).not.toContain('template')
  await waitFor(() => expect(screen.queryByText('Travel card')).not.toBeInTheDocument())
  expect(screen.getByText('2 items')).toBeInTheDocument()

  await selectType('Cards')
  expect(await screen.findByText('Travel card')).toBeInTheDocument()
  await waitFor(() => expect(screen.queryByText('Mail account')).not.toBeInTheDocument())
  expect(headers()).toContain('card.brand')
  expect(headers()).toContain('fields.Limit')
  expect(headers()).not.toContain('login.totp')
  expect(headers()).not.toContain('passkeys')

  await selectType('Secure notes')
  expect(await screen.findByText('Garage note')).toBeInTheDocument()
  expect(headers()).not.toContain('card.brand')
  expect(headers()).not.toContain('fields.Limit')
})

test('column visibility and filters are remembered for each item type', async () => {
  renderGrid(grid)
  await screen.findByText('Travel card')

  await selectType('Logins')
  await toggleColumn('login.username')
  await chooseColumnValues('name', 'Mail account')
  await waitFor(() => expect(screen.queryByText('Wiki account')).not.toBeInTheDocument())
  expect(headers()).not.toContain('login.username')
  expect(screen.getByText('1 of 2 items')).toBeInTheDocument()

  await selectType('All')
  expect(await screen.findByText('Wiki account')).toBeInTheDocument()
  expect(screen.getByText('4 items')).toBeInTheDocument()
  await toggleColumn('login.username')
  await waitFor(() => expect(headers()).toContain('login.username'))

  await selectType('Logins')
  await waitFor(() => expect(headers()).not.toContain('login.username'))
  expect(screen.getByText('Mail account')).toBeInTheDocument()
  await waitFor(() => expect(screen.queryByText('Wiki account')).not.toBeInTheDocument())
  expect(screen.getByText('1 of 2 items')).toBeInTheDocument()
})
