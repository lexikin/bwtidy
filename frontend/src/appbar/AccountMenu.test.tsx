import { fireEvent, screen, within } from '@testing-library/react'
import { expect, test, vi } from 'vitest'
import { renderWithQuery } from '../test-utils.tsx'
import AccountMenu from './AccountMenu.tsx'

// The menu and its invisible backdrop, which would take the page's clicks while they stay.
function menuParts(container: HTMLElement) {
  return container.ownerDocument.querySelectorAll('.MuiMenu-root, .MuiBackdrop-root')
}

function openMenu() {
  fireEvent.click(screen.getByRole('button', { name: 'Account menu' }))
  return screen.getByRole('menu', { name: 'Account' })
}

test('the first three lines show the email, italic server and build', () => {
  const account = { email: 'dev@bwtidy.test', server: 'https://vaultwarden' }
  const version = '1.0.0-beta.15 (261215 53e4c1b-dirty)'
  renderWithQuery(<AccountMenu account={account} version={version} onSettings={vi.fn()} onAbout={vi.fn()} />)
  expect(screen.queryByText(account.email)).toBeNull()

  const menu = within(openMenu())
  const email = menu.getByText(account.email)
  const server = menu.getByText(account.server)
  const build = menu.getByText('# 53e4c1b-dirty')
  expect(email.nextElementSibling).toBe(server)
  expect(server.tagName).toBe('EM')
  expect(server.nextElementSibling).toBe(build)
  expect(build).toHaveAttribute('title', version)
})

test('choosing Settings removes the menu and its backdrop at once', () => {
  const onSettings = vi.fn()
  const { container } = renderWithQuery(<AccountMenu account={null} onSettings={onSettings} onAbout={vi.fn()} />)
  openMenu()

  fireEvent.click(screen.getByRole('menuitem', { name: 'Settings' }))

  expect(onSettings).toHaveBeenCalledOnce()
  expect(screen.queryByRole('menu')).not.toBeInTheDocument()
  expect(menuParts(container)).toHaveLength(0)
})

test('Escape closes the menu without leaving its backdrop', () => {
  const { container } = renderWithQuery(<AccountMenu account={null} onSettings={vi.fn()} onAbout={vi.fn()} />)
  openMenu()

  fireEvent.keyDown(screen.getByRole('menu'), { key: 'Escape' })

  expect(screen.queryByRole('menu')).not.toBeInTheDocument()
  expect(menuParts(container)).toHaveLength(0)
})
