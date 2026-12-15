import { createContext, useCallback, useEffect, useMemo, useState } from 'react'
import type { ViewApi } from './nameSuffix.tsx'
import type { VaultView } from './views.ts'

export const PASSWORD_COLUMN = 'login.password'
export const TOTP_COLUMN = 'login.totp'

export const REVEAL_COLUMN_LABELS = {
  [PASSWORD_COLUMN]: { show: 'Reveal passwords in column', hide: 'Hide passwords in column' },
  [TOTP_COLUMN]: { show: 'Reveal TOTP column', hide: 'Hide TOTP column' },
} as const

export type RevealColumn = keyof typeof REVEAL_COLUMN_LABELS

const HIDDEN_COLUMNS: ReadonlyMap<RevealColumn, number> = new Map()

export const SecretColumnRevealContext = createContext<{
  active: ReadonlyMap<RevealColumn, number>
  toggle: (column: RevealColumn) => void
}>({ active: HIDDEN_COLUMNS, toggle: () => {} })

export function canRevealColumn(column: string): column is RevealColumn {
  return Object.hasOwn(REVEAL_COLUMN_LABELS, column)
}

export function useSecretColumnReveal(view: VaultView, timeoutMs: number) {
  const [state, setState] = useState({ view, active: HIDDEN_COLUMNS })
  const active = state.view === view ? state.active : HIDDEN_COLUMNS
  if (state.view !== view) {
    setState({ view, active: HIDDEN_COLUMNS })
  }

  const toggle = useCallback((column: RevealColumn) => {
    const openedAt = Date.now()
    setState((current) => {
      const next = new Map(current.active)
      if (!next.delete(column)) {
        next.set(column, openedAt)
      }
      return { ...current, active: next }
    })
  }, [])
  const hide = useCallback((column: RevealColumn, openedAt?: number) => {
    setState((current) => {
      const opened = current.active.get(column)
      if (opened === undefined || (openedAt !== undefined && opened !== openedAt)) {
        return current
      }
      const next = new Map(current.active)
      next.delete(column)
      return { ...current, active: next }
    })
  }, [])
  useEffect(() => {
    if (timeoutMs === 0 || active.size === 0) {
      return
    }
    const now = Date.now()
    const timers = Array.from(active, ([column, openedAt]) =>
      setTimeout(() => hide(column, openedAt), Math.max(0, openedAt + timeoutMs - now)),
    )
    return () => timers.forEach((timer) => clearTimeout(timer))
  }, [active, hide, timeoutMs])
  return useMemo(() => ({ active, toggle, hide }), [active, toggle, hide])
}

export function secretColumnInView(api: ViewApi, columnId: RevealColumn): boolean {
  const column = api.getColumn(columnId)
  if (!column?.isVisible()) {
    return false
  }
  const left = column.getLeft()
  const range = api.getHorizontalPixelRange()
  return !!column.getPinned() || range.left === range.right ||
    (left !== null && left < range.right && left + column.getActualWidth() > range.left)
}
