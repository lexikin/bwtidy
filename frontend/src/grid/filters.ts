import { type CellValue, type GridColumn, type GridRow, TEMPLATE_COLUMN } from '../api/grid.ts'
import type { TemplateMatches } from '../api/templates.ts'
import { TYPE_LABELS } from '../shared/templateRules.ts'
import { isMasked } from '../shared/values.ts'
import type { CellFormats } from './formats.ts'
import { shownScore } from './matches.ts'
import { RARE_FIELDS_COLUMN, rareEntries } from './rareFields.ts'

export const FORMAT_OFF = 'off'
export const FORMAT_PARTIAL = 'partial'

export type FormatFilter = '' | typeof FORMAT_OFF | typeof FORMAT_PARTIAL

export const FORMAT_FILTER_LABELS: Record<FormatFilter, string> = {
  '': 'All',
  [FORMAT_OFF]: 'Off their format',
  [FORMAT_PARTIAL]: 'Partial',
}

export interface ColumnFilter {
  search: string
  values: readonly string[] | null
  format: FormatFilter
}

export interface ColumnFilterOption {
  value: string
  label: string
}

const blankLabels: ReadonlyMap<string, string> = new Map([
  ['folder', 'No folder'],
  ['organization', 'Personal'],
  ['collections', 'No collection'],
  [TEMPLATE_COLUMN, 'No template'],
])

interface FilterValues {
  options: ColumnFilterOption[]
  text: string[]
}

function readableValue(value: string | number | boolean): string {
  return typeof value === 'boolean' ? (value ? 'True' : 'False') : String(value)
}

function filterValues(columnId: string, values: readonly (CellValue | undefined)[]): FilterValues {
  const options: ColumnFilterOption[] = []
  const text: string[] = []
  for (const value of values) {
    if (isMasked(value)) {
      options.push({ value: 'hidden', label: '(Hidden)' })
    } else if (value !== undefined && value !== '') {
      for (const part of Array.isArray(value) ? value : [value]) {
        const label = columnId === 'type' && typeof part === 'string' ? (TYPE_LABELS[part] ?? part) : readableValue(part)
        options.push({ value: `value:${JSON.stringify(part)}`, label })
        text.push(label)
      }
    }
  }
  if (options.length === 0) {
    options.push({ value: 'blank', label: blankLabels.get(columnId) ?? '(Blanks)' })
  }
  return { options, text }
}

export function columnFilterValues(
  row: GridRow,
  columnId: string,
  matches: TemplateMatches | undefined,
  rareColumns: readonly GridColumn[],
): FilterValues {
  if (columnId === TEMPLATE_COLUMN) {
    const match = matches?.[row.id]
    const score = shownScore(match)
    if (match?.match) {
      return filterValues(columnId, [match.match])
    }
    if (score) {
      const label = `Near misses of ${score.template}`
      return { options: [{ value: `near:${score.template}`, label }], text: [label] }
    }
    return filterValues(columnId, [])
  }
  if (columnId === RARE_FIELDS_COLUMN) {
    return filterValues(columnId, rareEntries(row, rareColumns).map((entry) => entry.value))
  }
  const value = row.cells[columnId]
  const boolean = columnId === 'favorite' || columnId === 'reprompt' || row.booleanFields?.includes(columnId)
  return filterValues(columnId, [value ?? (boolean ? false : undefined)])
}

export function searchWords(text: string): string[] {
  return text.toLowerCase().split(/\s+/).filter(Boolean)
}

export function matchesColumnSearch(text: readonly string[], words: readonly string[]): boolean {
  if (words.length === 0) {
    return true
  }
  const lower = text.map((part) => part.toLowerCase())
  return words.every((word) => lower.some((part) => part.includes(word)))
}

export function filterRows(
  rows: GridRow[],
  filters: ReadonlyMap<string, ColumnFilter>,
  matches: TemplateMatches | undefined,
  formats: CellFormats,
  rareColumns: readonly GridColumn[],
): GridRow[] {
  if (filters.size === 0) {
    return rows
  }
  const entries = Array.from(filters, ([columnId, filter]) => ({
    columnId,
    words: searchWords(filter.search),
    selected: filter.values === null ? null : new Set(filter.values),
    format: filter.format,
  }))
  return rows.filter((row) => entries.every(({ columnId, words, selected, format }) => {
    if (format) {
      const level = formats.get(row.id)?.get(columnId)?.level
      if (level !== 'partial' && !(level === 'none' && format === FORMAT_OFF)) {
        return false
      }
    }
    const { options, text } = columnFilterValues(row, columnId, matches, rareColumns)
    return (selected === null || options.some((option) => selected.has(option.value))) && matchesColumnSearch(text, words)
  }))
}
