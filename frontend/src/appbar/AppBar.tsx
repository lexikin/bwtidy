import { AppBar as MuiAppBar, Box, ButtonBase, Toolbar, Typography } from '@mui/material'
import type { Account } from '../api/account.ts'
import type { GridRow } from '../api/grid.ts'
import { mcpBarSx } from './mcpStyle.ts'
import { useSession } from '../api/session.ts'
import { useLayout } from '../theme/layout.tsx'
import { useVersion } from '../api/version.ts'
import AccountMenu from './AccountMenu.tsx'
import NavButton from './NavButton.tsx'
import QueueButton from './QueueButton.tsx'
import UnsavedChanges from './UnsavedChanges.tsx'
import VaultSearch from './VaultSearch.tsx'

const TITLE = 'bwtidy'

export type Page = 'grid' | 'types' | 'queue' | 'changeLog' | 'settings' | 'statistics' | 'about'

interface AppBarProps {
  account: Account | null
  page: Page
  onPageChange: (page: Page) => void
  onFindItem?: (row: GridRow) => void
}

// The bar on every page: the page links, the Commit now button, the account and the session actions.
export default function AppBar({ account, page, onPageChange, onFindItem }: AppBarProps) {
  const mcpOn = useSession().data?.mcpEnabled ?? false
  const { layout } = useLayout()
  const version = useVersion()

  return (
    <MuiAppBar
      position="static"
      sx={(theme) => ({
        ...mcpBarSx(theme, mcpOn),
        // The buttons take the bar's text color, so their focus ring stands out from the bar as the text does.
        '& .MuiButton-root.Mui-focusVisible, & .MuiIconButton-root.Mui-focusVisible': { outlineColor: 'currentColor' },
      })}
    >
      <Toolbar
        variant={layout === 'compact' ? 'dense' : 'regular'}
        sx={{
          display: 'grid',
          gridTemplateColumns: onFindItem
            ? { xs: 'minmax(0, 1fr) auto', md: 'minmax(max-content, 1fr) minmax(11rem, 22rem) minmax(3rem, 1fr)' }
            : 'minmax(0, 1fr) auto',
          gridTemplateAreas: onFindItem
            ? { xs: '"navigation account" "search search"', md: '"navigation search account"' }
            : '"navigation account"',
          columnGap: { xs: 1, md: 2 },
          rowGap: 1,
          py: onFindItem ? { xs: 1, md: 0 } : 0,
        }}
      >
        <Box sx={{ gridArea: 'navigation', alignSelf: 'stretch', display: 'flex', alignItems: 'center', flexWrap: { xs: 'wrap', md: 'nowrap' } }}>
          <Typography variant="h6" component="h1" sx={{ mr: { xs: 1, md: 3 } }}>
            <ButtonBase
              aria-label={`${TITLE}, go to the Vault`}
              onClick={() => onPageChange('grid')}
              sx={{
                font: 'inherit',
                letterSpacing: 'inherit',
                color: 'inherit',
                textTransform: 'none',
                cursor: 'pointer',
                userSelect: 'none',
                borderRadius: 1,
                '&.Mui-focusVisible': { outline: '2px solid currentColor', outlineOffset: 2 },
              }}
            >
              {TITLE}
            </ButtonBase>
          </Typography>
          <Box component="nav" sx={{ display: 'flex', alignSelf: 'stretch', flexWrap: { xs: 'wrap', md: 'nowrap' }, gap: { xs: 0, md: 1 } }}>
            <NavButton current={page === 'grid'} onClick={() => onPageChange('grid')}>
              Vault
            </NavButton>
            <NavButton current={page === 'types'} onClick={() => onPageChange('types')}>
              Types
            </NavButton>
            <QueueButton current={page === 'queue'} onClick={() => onPageChange('queue')} />
            <UnsavedChanges />
            <NavButton current={page === 'changeLog'} onClick={() => onPageChange('changeLog')}>
              Change log
            </NavButton>
          </Box>
        </Box>
        {onFindItem && (
          <Box sx={{ gridArea: 'search', minWidth: 0 }}>
            <VaultSearch onFindItem={onFindItem} />
          </Box>
        )}
        <Box sx={{ gridArea: 'account', justifySelf: 'end' }}>
          <AccountMenu
            account={account}
            version={version}
            onSettings={() => onPageChange('settings')}
            onAbout={() => onPageChange('about')}
          />
        </Box>
      </Toolbar>
    </MuiAppBar>
  )
}
