import { type GridColumn, type GridRow, TEMPLATE_COLUMN } from '../api/grid.ts'
import type { ShownRow } from './queued.ts'

export const VAULT_VIEWS = [
  { id: 'all', label: 'All' },
  { id: 'login', label: 'Logins' },
  { id: 'identity', label: 'Identities' },
  { id: 'card', label: 'Cards' },
  { id: 'note', label: 'Secure notes' },
  { id: 'sshKey', label: 'SSH keys' },
] as const

export type VaultView = (typeof VAULT_VIEWS)[number]['id']

export interface VaultSearchTarget {
  itemId: string
}

const ALL_OVERVIEW_COLUMNS = new Set(['name', 'type', 'folder', 'organization', 'collections', 'notes', 'favorite'])

export function itemView(row: GridRow): VaultView {
  return VAULT_VIEWS.find(({ id }) => id === row.cells.type)?.id ?? 'all'
}

export function columnsInView(columns: GridColumn[], rows: readonly ShownRow[], view: VaultView): GridColumn[] {
  if (view === 'all') {
    return columns
  }
  // Empty custom fields can still be edited. Some only appear in a pending change.
  const fields = new Set<string>()
  for (const row of rows) {
    for (const key of [
      ...Object.keys(row.cells),
      ...(row.emptyTextFields ?? []),
      ...(row.emptySecrets ?? []),
      ...(row.booleanFields ?? []),
      ...(row.linkedFields ?? []),
      ...(row.queued?.cells.keys() ?? []),
    ]) {
      fields.add(key)
    }
  }
  return columns.filter(({ id, group }) => {
    if (id === 'passkeys') {
      return view === 'login'
    }
    if (group === 'fields') {
      return fields.has(id)
    }
    return group === 'item' || group === view
  })
}

export function initiallyHidden(view: VaultView, columns: readonly GridColumn[]): Set<string> {
  if (view === 'all') {
    return new Set(columns.filter(({ id }) => !ALL_OVERVIEW_COLUMNS.has(id)).map(({ id }) => id))
  }
  return new Set([TEMPLATE_COLUMN])
}
