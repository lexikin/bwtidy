import { Button, Chip, Stack, SvgIcon, Tab, Tabs, Typography } from '@mui/material'
import type { GridColumn } from '../api/grid.ts'
import ColumnChooser from './ColumnChooser.tsx'
import { TYPE_ICONS } from './nameSuffix.tsx'
import { VAULT_VIEWS, type VaultView } from './views.ts'

const ALL_ICON = 'M3 4h18v2H3zm0 4h18v2H3zm0 4h18v2H3zm0 4h18v2H3z'

export interface ToolbarProps {
  view: VaultView
  onViewChange: (view: VaultView) => void
  viewId: string
  hasColumnFilters: boolean
  onClearColumnFilters: () => void
  hideEmpty: boolean
  onHideEmpty: (hideEmpty: boolean) => void
  hideRare: boolean
  onHideRare: (hideRare: boolean) => void
  // Rare fields is off (N is 0), so there is nothing to hide.
  rareOff: boolean
  showQueued: boolean
  onShowQueued: (showQueued: boolean) => void
  columns: GridColumn[]
  hidden: ReadonlySet<string>
  onHidden: (hidden: Set<string>) => void
  selected: ReadonlySet<string>
  onSelected: (selected: Set<string>) => void
  onMergeSelected: () => void
  shown: number
  total: number
  toFillCount: number
  toFillOnly: boolean
  onToFillOnly: (toFillOnly: boolean) => void
  ownGeneratorCount: number
  ownGeneratorOnly: boolean
  onOwnGeneratorOnly: (ownGeneratorOnly: boolean) => void
}

export default function GridToolbar(props: ToolbarProps) {
  return (
    <Stack
      role="toolbar"
      aria-label="Vault controls"
      direction="row"
      useFlexGap
      sx={{
        flexShrink: 0,
        flexWrap: 'wrap',
        alignItems: 'center',
        gap: 1,
        px: 1.5,
        py: 0.5,
        borderTop: 1,
        borderColor: 'divider',
        bgcolor: 'background.paper',
      }}
    >
      <ColumnChooser
        columns={props.columns}
        hidden={props.hidden}
        onChange={props.onHidden}
        selected={props.selected}
        onSelected={props.onSelected}
        onMergeSelected={props.onMergeSelected}
        hideEmpty={props.hideEmpty}
        onHideEmpty={props.onHideEmpty}
        hideRare={props.hideRare}
        onHideRare={props.onHideRare}
        rareOff={props.rareOff}
        showQueued={props.showQueued}
        onShowQueued={props.onShowQueued}
      />
      <Tabs
        aria-label="Item type"
        value={props.view}
        onChange={(_, view: VaultView) => props.onViewChange(view)}
        variant="scrollable"
        scrollButtons="auto"
        allowScrollButtonsMobile
        sx={{
          minWidth: 0,
          minHeight: 36,
          '& .MuiTabs-indicator': { top: 0, bottom: 'auto' },
          '& .MuiTab-root': { minWidth: 0, minHeight: 36, px: 1.25, py: 0.5, textTransform: 'none' },
          '& .MuiTab-root.Mui-selected': { bgcolor: 'action.selected', color: 'text.primary' },
        }}
      >
        {VAULT_VIEWS.map(({ id, label }) => (
          <Tab
            key={id}
            id={`${props.viewId}-${id}`}
            aria-controls={`${props.viewId}-panel`}
            value={id}
            label={label}
            iconPosition="start"
            icon={<SvgIcon sx={{ fontSize: 16 }}><path d={id === 'all' ? ALL_ICON : TYPE_ICONS[id]} /></SvgIcon>}
          />
        ))}
      </Tabs>
      {props.toFillCount > 0 && (
        <Chip
          size="small"
          label={`To fill in (${props.toFillCount})`}
          color="warning"
          variant={props.toFillOnly ? 'filled' : 'outlined'}
          aria-pressed={props.toFillOnly}
          onClick={() => props.onToFillOnly(!props.toFillOnly)}
          onDelete={props.toFillOnly ? () => props.onToFillOnly(false) : undefined}
        />
      )}
      {props.ownGeneratorCount > 0 && (
        <Chip
          size="small"
          label={`Own generator settings (${props.ownGeneratorCount})`}
          color="primary"
          variant={props.ownGeneratorOnly ? 'filled' : 'outlined'}
          aria-pressed={props.ownGeneratorOnly}
          onClick={() => props.onOwnGeneratorOnly(!props.ownGeneratorOnly)}
          onDelete={props.ownGeneratorOnly ? () => props.onOwnGeneratorOnly(false) : undefined}
        />
      )}
      {props.hasColumnFilters && <Button size="small" onClick={props.onClearColumnFilters}>Clear filters</Button>}
      <Typography variant="body2" color="text.secondary" sx={{ ml: 'auto', whiteSpace: 'nowrap' }}>
        {props.shown === props.total ? `${props.total} items` : `${props.shown} of ${props.total} items`}
      </Typography>
    </Stack>
  )
}
