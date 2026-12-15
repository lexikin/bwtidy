import {
  Box,
  Button,
  Checkbox,
  FormControl,
  FormControlLabel,
  InputLabel,
  MenuItem,
  Popover,
  Select,
  Stack,
  TextField,
  Typography,
} from '@mui/material'
import { useId, useState } from 'react'
import { NO_PASSWORD_MANAGER } from '../shared/noPasswordManager.ts'
import { type ColumnFilter, type ColumnFilterOption, FORMAT_FILTER_LABELS, FORMAT_OFF, FORMAT_PARTIAL, searchWords } from './filters.ts'

interface ColumnFilterMenuProps {
  anchor: HTMLElement
  label: string
  options: readonly ColumnFilterOption[]
  filter: ColumnFilter | undefined
  canSearch: boolean
  canFilterFormat: boolean
  onApply: (filter: ColumnFilter | undefined) => void
  onClose: () => void
}

export function ColumnFilterMenu({ anchor, label, options, filter, canSearch, canFilterFormat, onApply, onClose }: ColumnFilterMenuProps) {
  const formatId = useId()
  const [search, setSearch] = useState(filter?.search ?? '')
  const [selection, setSelection] = useState(() => filter?.values == null ? null : new Set(filter.values))
  const [format, setFormat] = useState<ColumnFilter['format']>(filter?.format ?? '')
  const words = searchWords(search)
  const shown = options.filter(({ label }) => {
    const text = label.toLowerCase()
    return words.every((word) => text.includes(word))
  })
  const selected = selection ?? new Set(options.map(({ value }) => value))
  const checkedCount = shown.filter(({ value }) => selected.has(value)).length
  const title = `Filter by ${label}`

  function setChecked(list: readonly ColumnFilterOption[], checked: boolean) {
    const next = new Set(selected)
    for (const { value } of list) {
      if (checked) {
        next.add(value)
      } else {
        next.delete(value)
      }
    }
    setSelection(next)
  }

  function apply() {
    const values = selection === null || (options.length > 0 && options.every(({ value }) => selection.has(value)))
      ? null
      : [...selection]
    const query = canSearch ? search.trim() : ''
    const formatFilter = canFilterFormat ? format : ''
    onApply(query === '' && values === null && formatFilter === '' ? undefined : { search: query, values, format: formatFilter })
  }

  return (
    <Popover
      open
      anchorEl={anchor}
      onClose={onClose}
      anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
      transformOrigin={{ vertical: 'top', horizontal: 'right' }}
      slotProps={{ paper: { role: 'dialog', 'aria-label': title, 'aria-modal': true } }}
    >
      <Stack
        component="form"
        spacing={1}
        onSubmit={(event) => {
          event.preventDefault()
          apply()
        }}
        sx={{ p: 1.5, width: 300, maxWidth: '100%', maxHeight: '70dvh' }}
      >
        <Typography variant="subtitle2" noWrap title={title}>{title}</Typography>
        {canSearch && (
          <TextField
            autoFocus
            size="small"
            label="Search"
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            slotProps={{ htmlInput: { ...NO_PASSWORD_MANAGER, spellCheck: false } }}
          />
        )}
        {canFilterFormat && (
          <FormControl size="small">
            <InputLabel id={formatId} shrink>Format</InputLabel>
            <Select<ColumnFilter['format']>
              autoFocus={!canSearch}
              labelId={formatId}
              label="Format"
              value={format}
              notched
              displayEmpty
              inputProps={NO_PASSWORD_MANAGER}
              renderValue={(value) => FORMAT_FILTER_LABELS[value]}
              onChange={(event) => setFormat(event.target.value as ColumnFilter['format'])}
            >
              <MenuItem value="">All</MenuItem>
              <MenuItem value={FORMAT_OFF}>{FORMAT_FILTER_LABELS[FORMAT_OFF]}</MenuItem>
              <MenuItem value={FORMAT_PARTIAL}>{FORMAT_FILTER_LABELS[FORMAT_PARTIAL]}</MenuItem>
            </Select>
          </FormControl>
        )}
        {shown.length > 0 ? (
          <Box role="group" aria-label="Values" sx={{ minHeight: 0, display: 'flex', flexDirection: 'column' }}>
            <FormControlLabel
              sx={{ mr: 0 }}
              control={
                <Checkbox
                  autoFocus={!canSearch && !canFilterFormat}
                  size="small"
                  checked={checkedCount === shown.length}
                  indeterminate={checkedCount > 0 && checkedCount < shown.length}
                  onChange={() => setChecked(shown, checkedCount !== shown.length)}
                />
              }
              label="Select all"
            />
            <Box sx={{ maxHeight: 250, overflowY: 'auto', pl: 1, border: 1, borderColor: 'divider', borderRadius: 1 }}>
              {shown.map((option) => (
                <FormControlLabel
                  key={option.value}
                  title={option.label}
                  sx={{
                    display: 'flex',
                    mr: 0,
                    minWidth: 0,
                    '& .MuiFormControlLabel-label': {
                      typography: 'body2',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                    },
                  }}
                  control={
                    <Checkbox
                      size="small"
                      checked={selected.has(option.value)}
                      onChange={(event) => setChecked([option], event.target.checked)}
                    />
                  }
                  label={option.label}
                />
              ))}
            </Box>
          </Box>
        ) : (
          <Typography variant="body2" color="text.secondary">No matching values</Typography>
        )}
        <Stack direction="row" spacing={1} sx={{ justifyContent: 'flex-end' }}>
          <Button size="small" onClick={() => onApply(undefined)}>Clear</Button>
          <Button
            autoFocus={!canSearch && !canFilterFormat && shown.length === 0}
            type="submit"
            size="small"
            variant="contained"
          >
            Apply
          </Button>
        </Stack>
      </Stack>
    </Popover>
  )
}
