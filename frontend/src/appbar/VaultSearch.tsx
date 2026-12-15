import { Autocomplete, Box, InputAdornment, SvgIcon, TextField, Typography } from '@mui/material'
import { useMemo, useState } from 'react'
import { FOLDER_COLUMN, isToolNote, NAME_COLUMN, useGridData, type GridRow } from '../api/grid.ts'
import { useDisplay } from '../api/settings.ts'
import { caseFold } from '../shared/caseFold.ts'
import { NO_PASSWORD_MANAGER } from '../shared/noPasswordManager.ts'
import { TYPE_LABELS } from '../shared/templateRules.ts'

const MAX_RESULTS = 20

interface SearchItem {
  row: GridRow
  name: string
  details: string
  foldedName: string
  searchable: string
}

function searchItem(row: GridRow): SearchItem {
  const nameValue = row.cells[NAME_COLUMN]
  const name = typeof nameValue === 'string' && nameValue ? nameValue : 'Unnamed item'
  const type = typeof row.cells.type === 'string' ? (TYPE_LABELS[row.cells.type] ?? row.cells.type) : ''
  const folder = row.cells[FOLDER_COLUMN]
  const details = [type, typeof folder === 'string' ? folder : ''].filter(Boolean).join(' · ')
  // Saved grid values represent secrets as objects. Only plain text and lists can be searched.
  const values = Object.values(row.cells).flatMap((value) =>
    typeof value === 'string' || Array.isArray(value) ? value : [],
  )
  return { row, name, details, foldedName: caseFold(name), searchable: caseFold([...values, type].join('\n')) }
}

function matchesFor(items: SearchItem[], query: string): SearchItem[] {
  const phrase = caseFold(query.trim())
  if (!phrase) {
    return []
  }
  const terms = phrase.split(/\s+/)
  const nameRank = ({ foldedName }: SearchItem) => foldedName.startsWith(phrase) ? 0 : foldedName.includes(phrase) ? 1 : 2
  return items
    .filter(({ searchable }) => terms.every((term) => searchable.includes(term)))
    .sort((a, b) => nameRank(a) - nameRank(b) || a.name.localeCompare(b.name))
    .slice(0, MAX_RESULTS)
}

export default function VaultSearch({ onFindItem }: { onFindItem: (row: GridRow) => void }) {
  const grid = useGridData()
  const hideToolNote = useDisplay().data?.hideToolNote ?? false
  const [query, setQuery] = useState('')
  const [open, setOpen] = useState(false)
  const items = useMemo(
    () => (grid.data?.rows ?? []).filter((row) => !(hideToolNote && isToolNote(row))).map(searchItem),
    [grid.data?.rows, hideToolNote],
  )
  const results = useMemo(() => matchesFor(items, query), [items, query])

  return (
    <Autocomplete
      size="small"
      options={results}
      filterOptions={(options) => options}
      open={open && query.trim() !== ''}
      openOnFocus
      onOpen={() => setOpen(true)}
      onClose={() => setOpen(false)}
      clearOnBlur={false}
      autoHighlight
      forcePopupIcon={false}
      value={null}
      inputValue={query}
      onInputChange={(_, next, reason) => {
        if (reason === 'input' || reason === 'clear') {
          setQuery(next)
        }
      }}
      onChange={(_, result) => {
        if (result !== null) {
          setQuery('')
          onFindItem(result.row)
        }
      }}
      getOptionKey={({ row }) => row.id}
      getOptionLabel={({ name }) => name}
      loading={grid.isPending}
      loadingText="Loading vault…"
      noOptionsText={grid.isError ? 'Unable to load the vault' : 'No matching items'}
      fullWidth
      renderOption={({ key, ...props }, { name, details }) => (
        <li key={key} {...props}>
          <Box sx={{ minWidth: 0 }}>
            <Typography variant="body2" noWrap>{name}</Typography>
            {details && <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }} noWrap>{details}</Typography>}
          </Box>
        </li>
      )}
      renderInput={(params) => (
        <TextField
          {...params}
          placeholder="Search vault"
          slotProps={{
            ...params.slotProps,
            htmlInput: { ...params.slotProps.htmlInput, ...NO_PASSWORD_MANAGER, 'aria-label': 'Search vault', spellCheck: false },
            input: {
              ...params.slotProps.input,
              startAdornment: (
                <InputAdornment position="start" sx={{ color: 'text.secondary', ml: 0.5 }}>
                  <SvgIcon fontSize="small">
                    <path d="M10 2a8 8 0 1 0 5 14.245l5.378 5.377 1.414-1.414-5.377-5.377A8 8 0 0 0 10 2m0 2a6 6 0 1 1 0 12 6 6 0 0 1 0-12" />
                  </SvgIcon>
                </InputAdornment>
              ),
            },
          }}
          sx={{
            '& .MuiOutlinedInput-root': { borderRadius: 2, bgcolor: 'background.paper' },
            '& input::placeholder': { opacity: 1, color: 'text.secondary' },
          }}
        />
      )}
    />
  )
}
