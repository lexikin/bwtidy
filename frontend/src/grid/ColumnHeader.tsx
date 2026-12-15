import { Box, Button, Stack, Tooltip, Typography } from '@mui/material'
import type { CustomHeaderProps } from 'ag-grid-react'
import { type RefObject, useContext, useEffect, useRef, useState } from 'react'
import { useColorMode } from '../theme/colorMode.tsx'
import type { GridRow } from '../api/grid.ts'
import { EyeIcon } from '../shared/EyeIcon.tsx'
import { HeaderContext, type NearDuplicate } from './normalize.ts'
import { canRevealColumn, REVEAL_COLUMN_LABELS, SecretColumnRevealContext, type RevealColumn } from './useSecretColumnReveal.ts'

// AG Grid sorts on a native click on the header and starts a column move on
// mousedown. Both are stopped right at the button, which also means React
// never sees the click, so the handler runs from the native listener.
function useOwnClick(ref: RefObject<HTMLElement | null>, onClick: (element: HTMLElement) => void) {
  const handler = useRef(onClick)
  useEffect(() => {
    handler.current = onClick
  })
  useEffect(() => {
    const element = ref.current
    if (!element) {
      return
    }
    const click = (event: Event) => {
      event.stopPropagation()
      handler.current(element)
    }
    const stop = (event: Event) => event.stopPropagation()
    element.addEventListener('click', click)
    element.addEventListener('mousedown', stop)
    return () => {
      element.removeEventListener('click', click)
      element.removeEventListener('mousedown', stop)
    }
  }, [ref])
}

const iconButton = {
  border: 0,
  background: 'none',
  padding: '0 2px',
  cursor: 'pointer',
  color: 'inherit',
  font: 'inherit',
  lineHeight: 1,
  flexShrink: 0,
}

function NearDuplicateMarker({ columnId, nearDuplicate }: { columnId: string; nearDuplicate: NearDuplicate }) {
  const { mode } = useColorMode()
  const { mergeColumns } = useContext(HeaderContext)
  const [open, setOpen] = useState(false)
  const marker = useRef<HTMLButtonElement>(null)
  useOwnClick(marker, () => setOpen((was) => !was))
  const others = nearDuplicate.group.columns.filter((column) => column !== columnId)
  const text = `Near duplicate of ${others.join(', ')}`
  return (
    <Tooltip
      // Above, so it stays clear of the grid's own header tooltip with the column name.
      placement="top"
      open={open}
      onOpen={() => setOpen(true)}
      onClose={() => setOpen(false)}
      title={
        <Stack spacing={0.5} sx={{ alignItems: 'flex-start' }}>
          <Typography variant="body2">{text}</Typography>
          <Button
            size="small"
            variant="contained"
            color="inherit"
            sx={{ color: 'text.primary' }}
            onClick={() => {
              setOpen(false)
              mergeColumns(nearDuplicate.group.columns)
            }}
          >
            Merge these
          </Button>
        </Stack>
      }
    >
      <Box
        component="button"
        type="button"
        ref={marker}
        aria-label={text}
        data-testid="near-duplicate-marker"
        sx={{ ...iconButton, display: 'inline-flex', alignItems: 'center' }}
      >
        <Box
          component="span"
          sx={{ width: 10, height: 10, borderRadius: '50%', bgcolor: mode === 'dark' ? nearDuplicate.darkColor : nearDuplicate.color, display: 'inline-block' }}
        />
      </Box>
    </Tooltip>
  )
}

interface HeaderControls {
  hasActions?: boolean
  filterable?: boolean
}

function ActionsButton({ columnId }: { columnId: string }) {
  const { openMenu } = useContext(HeaderContext)
  const button = useRef<HTMLButtonElement>(null)
  useOwnClick(button, (element) => openMenu(columnId, element))
  return (
    <Box component="button" type="button" ref={button} aria-label={`Actions for ${columnId}`} tabIndex={-1} sx={iconButton}>
      ⋮
    </Box>
  )
}

function FilterButton({ columnId, label }: { columnId: string; label: string }) {
  const { openFilter, filteredColumns } = useContext(HeaderContext)
  const button = useRef<HTMLButtonElement>(null)
  useOwnClick(button, (element) => openFilter(columnId, label, element))
  const active = filteredColumns.has(columnId)
  const buttonLabel = `Filter by ${label}`
  return (
    <Box
      component="button"
      type="button"
      ref={button}
      aria-label={buttonLabel}
      aria-haspopup="dialog"
      aria-pressed={active}
      title={buttonLabel}
      tabIndex={-1}
      sx={{
        ...iconButton,
        display: 'inline-grid',
        placeItems: 'center',
        minWidth: 22,
        minHeight: 24,
        ml: 'auto',
        borderRadius: 1,
        color: active ? 'primary.contrastText' : 'text.secondary',
        bgcolor: active ? 'primary.main' : 'transparent',
        '&:hover': { bgcolor: active ? 'primary.dark' : 'action.hover' },
      }}
    >
      <span className="ag-icon ag-icon-filter" aria-hidden="true" />
    </Box>
  )
}

function ColumnRevealButton({ columnId }: { columnId: RevealColumn }) {
  const { active, toggle } = useContext(SecretColumnRevealContext)
  const button = useRef<HTMLButtonElement>(null)
  const shown = active.has(columnId)
  useOwnClick(button, () => toggle(columnId))
  const labels = REVEAL_COLUMN_LABELS[columnId]
  const label = shown ? labels.hide : labels.show
  return (
    <Box
      component="button"
      type="button"
      ref={button}
      aria-label={label}
      aria-pressed={shown}
      title={label}
      tabIndex={-1}
      sx={{
        ...iconButton,
        display: 'inline-grid',
        placeItems: 'center',
        minWidth: 22,
        minHeight: 24,
        borderRadius: 1,
        fontSize: '1.1rem',
        color: shown ? 'primary.main' : 'text.secondary',
        '&:hover': { bgcolor: 'action.hover' },
      }}
    >
      <EyeIcon off={shown} />
    </Box>
  )
}

// AG Grid keeps sorting and resizing around the inner header.
export function ColumnHeader(props: CustomHeaderProps<GridRow> & HeaderControls) {
  const { nearDuplicates } = useContext(HeaderContext)
  const columnId = props.column.getColId()
  const nearDuplicate = nearDuplicates.get(columnId)
  return (
    <Box className="bw-column-header" sx={{ display: 'flex', alignItems: 'center', gap: 0.5, width: '100%', minWidth: 0 }}>
      {props.hasActions && nearDuplicate && <NearDuplicateMarker columnId={columnId} nearDuplicate={nearDuplicate} />}
      <Box component="span" sx={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
        {props.displayName}
      </Box>
      {props.hasActions && <ActionsButton columnId={columnId} />}
      {props.filterable && <FilterButton columnId={columnId} label={props.displayName} />}
      {props.filterable && canRevealColumn(columnId) && <ColumnRevealButton columnId={columnId} />}
    </Box>
  )
}
