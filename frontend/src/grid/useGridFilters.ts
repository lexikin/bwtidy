import { useMemo, useState } from 'react'
import type { TemplateMatches } from '../api/templates.ts'
import type { GridColumn, GridRow } from '../api/grid.ts'
import type { ToolbarProps } from './GridToolbar.tsx'
import { noCellMarks } from './cellMarks.ts'
import { ownGeneratorCount, ownGeneratorRows } from './ownGenerator.ts'
import { type ToFill, toFillRows } from './toFill.ts'
import { columnFilterValues, filterRows, type ColumnFilter, matchesColumnSearch, searchWords } from './filters.ts'
import type { CellFormats } from './formats.ts'
import { RARE_FIELDS_COLUMN } from './rareFields.ts'
import { initiallyHidden, type VaultSearchTarget, type VaultView } from './views.ts'

type FilterToolbarProps = Pick<
  ToolbarProps,
  | 'hasColumnFilters'
  | 'onClearColumnFilters'
  | 'hideEmpty'
  | 'onHideEmpty'
  | 'hideRare'
  | 'onHideRare'
  | 'rareOff'
  | 'hidden'
  | 'onHidden'
  | 'toFillCount'
  | 'toFillOnly'
  | 'onToFillOnly'
  | 'ownGeneratorCount'
  | 'ownGeneratorOnly'
  | 'onOwnGeneratorOnly'
>

interface GridFilters {
  // The rows every filter keeps, with their vault values (the queued overlay comes after).
  visibleRows: GridRow[]
  hideEmpty: boolean
  // Hide rare field columns, never while Rare fields is off.
  hideRare: boolean
  // The columns hidden in the column chooser.
  hidden: ReadonlySet<string>
  columnFilters: ReadonlyMap<string, ColumnFilter>
  setColumnFilter: (columnId: string, filter: ColumnFilter | undefined) => void
  searchHit: (row: GridRow, columnId: string) => boolean
  toolbar: FilterToolbarProps
}

interface ViewFilters {
  columnFilters: ReadonlyMap<string, ColumnFilter>
  visibility: ReadonlyMap<string, boolean>
  showAll: boolean
  toFillOnly: boolean
  ownGeneratorOnly: boolean
}

const DEFAULT_VIEW_FILTERS: ViewFilters = {
  columnFilters: new Map(),
  visibility: new Map(),
  showAll: false,
  toFillOnly: false,
  ownGeneratorOnly: false,
}

interface GridFilterInputs {
  rows: GridRow[]
  matches: TemplateMatches | undefined
  formats: CellFormats
  rareColumns: readonly GridColumn[]
  toFill: ToFill
  rareMax: number
  view: VaultView
  chooserColumns: readonly GridColumn[]
  searchTarget: VaultSearchTarget | null
}

export function useGridFilters({ rows, matches, formats, rareColumns, toFill, rareMax, view, chooserColumns, searchTarget }: GridFilterInputs): GridFilters {
  const [filtersByView, setFiltersByView] = useState<ReadonlyMap<VaultView, ViewFilters>>(() => new Map())
  const currentView = filtersByView.get(view) ?? DEFAULT_VIEW_FILTERS
  const { columnFilters } = currentView
  const [hideEmpty, setHideEmpty] = useState(false)
  const [hideRareChoice, setHideRareChoice] = useState(false)
  const [lastRareMax, setLastRareMax] = useState(rareMax)
  const [lastTarget, setLastTarget] = useState<VaultSearchTarget | null>(null)

  function updateView(update: (current: ViewFilters) => ViewFilters) {
    setFiltersByView((current) => new Map(current).set(view, update(current.get(view) ?? DEFAULT_VIEW_FILTERS)))
  }

  if (searchTarget !== null && searchTarget !== lastTarget) {
    setLastTarget(searchTarget)
    updateView((current) => ({ ...current, columnFilters: DEFAULT_VIEW_FILTERS.columnFilters, toFillOnly: false, ownGeneratorOnly: false }))
  }
  // Turned on when Rare fields goes from off to on, which is also the page load with N above 0
  // (N is 0 until the setting has loaded). Not saved, like Hide empty columns.
  if (rareMax !== lastRareMax) {
    setLastRareMax(rareMax)
    if (lastRareMax === 0 && rareMax > 0) {
      setHideRareChoice(true)
    }
    if (rareMax === 0) {
      setFiltersByView((current) => new Map(Array.from(current, ([key, state]) => [
        key,
        { ...state, columnFilters: new Map([...state.columnFilters].filter(([id]) => id !== RARE_FIELDS_COLUMN)) },
      ])))
    }
  }
  const rareOff = rareMax <= 0
  const hideRare = hideRareChoice && !rareOff
  const defaultHidden = useMemo(() => initiallyHidden(view, chooserColumns), [view, chooserColumns])
  const hidden = useMemo(() => new Set(chooserColumns.filter(({ id }) => (
    currentView.visibility.get(id) ?? (!currentView.showAll && defaultHidden.has(id))
  )).map(({ id }) => id)), [chooserColumns, currentView.showAll, currentView.visibility, defaultHidden])
  const toFillTotal = useMemo(() => rows.reduce((count, row) => count + (toFill[row.id]?.length ?? 0), 0), [rows, toFill])
  // A chip's filter goes with the chip once nothing is left to count.
  const toFillOnly = currentView.toFillOnly && toFillTotal > 0
  const ownGeneratorTotal = useMemo(() => ownGeneratorCount(rows), [rows])
  const ownGeneratorOnly = currentView.ownGeneratorOnly && ownGeneratorTotal > 0
  const visibleRows = useMemo(() => {
    const filtered = filterRows(rows, columnFilters, matches, formats, rareColumns)
    const toFillShown = toFillOnly ? toFillRows(filtered, toFill) : filtered
    return ownGeneratorOnly ? ownGeneratorRows(toFillShown) : toFillShown
  }, [rows, columnFilters, matches, formats, rareColumns, toFillOnly, toFill, ownGeneratorOnly])
  const searchHit = useMemo(() => {
    const wordsByColumn = new Map<string, string[]>()
    for (const [id, filter] of columnFilters) {
      const words = searchWords(filter.search)
      if (words.length > 0) {
        wordsByColumn.set(id, words)
      }
    }
    if (wordsByColumn.size === 0) {
      return noCellMarks.searchHit
    }
    return (row: GridRow, columnId: string) => {
      const words = wordsByColumn.get(columnId)
      return words !== undefined && matchesColumnSearch(columnFilterValues(row, columnId, matches, rareColumns).text, words)
    }
  }, [columnFilters, matches, rareColumns])
  function setColumnFilter(columnId: string, filter: ColumnFilter | undefined) {
    updateView((current) => {
      const next = new Map(current.columnFilters)
      if (filter) {
        next.set(columnId, filter)
      } else {
        next.delete(columnId)
      }
      return { ...current, columnFilters: next }
    })
  }
  function setHidden(selected: Set<string>) {
    updateView((current) => {
      const showAll = current.showAll || selected.size === 0
      const visibility = new Map(current.visibility)
      for (const { id } of chooserColumns) {
        const isHidden = selected.has(id)
        if (isHidden === (!showAll && defaultHidden.has(id))) {
          visibility.delete(id)
        } else {
          visibility.set(id, isHidden)
        }
      }
      return { ...current, visibility, showAll }
    })
  }
  return {
    visibleRows,
    hideEmpty,
    hideRare,
    hidden,
    columnFilters,
    setColumnFilter,
    searchHit,
    toolbar: {
      hasColumnFilters: columnFilters.size > 0,
      onClearColumnFilters: () => updateView((current) => ({ ...current, columnFilters: DEFAULT_VIEW_FILTERS.columnFilters })),
      hideEmpty,
      onHideEmpty: setHideEmpty,
      hideRare,
      onHideRare: setHideRareChoice,
      rareOff,
      hidden,
      onHidden: setHidden,
      toFillCount: toFillTotal,
      toFillOnly,
      onToFillOnly: (toFillOnly) => updateView((current) => ({ ...current, toFillOnly })),
      ownGeneratorCount: ownGeneratorTotal,
      ownGeneratorOnly,
      onOwnGeneratorOnly: (ownGeneratorOnly) => updateView((current) => ({ ...current, ownGeneratorOnly })),
    },
  }
}
