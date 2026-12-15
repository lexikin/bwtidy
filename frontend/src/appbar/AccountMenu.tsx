import { Divider, IconButton, ListSubheader, Menu, MenuItem, Typography } from '@mui/material'
import { useQueryClient } from '@tanstack/react-query'
import { useId, useState } from 'react'
import type { Account } from '../api/account.ts'
import { useLayout } from '../theme/layout.tsx'
import { AccountIcon } from './icons.tsx'
import { switchAccount } from '../shared/account.ts'
import ColorModeButton from './ColorModeButton.tsx'
import LogoutButton from './LogoutButton.tsx'
import { useMcpAccountControls } from './McpToggle.tsx'
import { shortVersion } from './version.ts'

interface AccountMenuProps {
  account: Account | null
  version?: string
  onSettings: () => void
  onAbout: () => void
}

export default function AccountMenu({ account, version, onSettings, onAbout }: AccountMenuProps) {
  const queryClient = useQueryClient()
  const compact = useLayout().layout === 'compact'
  const [anchor, setAnchor] = useState<HTMLElement | null>(null)
  const menuId = useId()
  const close = () => setAnchor(null)
  const { toggleItem, tokenItem, overlays } = useMcpAccountControls(close)
  const hasDetails = account !== null || version !== undefined

  return (
    <>
      <IconButton
        color="inherit"
        aria-label="Account menu"
        title="Account menu"
        aria-haspopup="menu"
        aria-expanded={anchor !== null}
        aria-controls={anchor === null ? undefined : menuId}
        onClick={(event) => setAnchor(event.currentTarget)}
        sx={{
          width: compact ? 40 : 48,
          height: compact ? 40 : 48,
          flexShrink: 0,
          '& .MuiSvgIcon-root': { fontSize: compact ? 30 : 36 },
        }}
      >
        <AccountIcon />
      </IconButton>
      {/* A closed Menu stays in the page until its exit transition ends, and its invisible backdrop
          takes every click until then. In a busy e2e run that transition never ended. */}
      {anchor !== null && (
        <Menu
          anchorEl={anchor}
          open
          onClose={close}
          anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
          transformOrigin={{ vertical: 'top', horizontal: 'right' }}
          slotProps={{
            paper: { sx: { minWidth: 240, maxWidth: 'calc(100vw - 32px)' } },
            list: { id: menuId, 'aria-label': 'Account' },
          }}
        >
          {hasDetails && (
            <ListSubheader disableSticky role="presentation" sx={{ px: 2, pt: 0.75, pb: 1, overflowWrap: 'anywhere' }}>
              {account !== null && (
                <>
                  <Typography variant="body2" color="text.primary" sx={{ fontWeight: 600 }}>{account.email}</Typography>
                  <Typography component="em" variant="body2" sx={{ display: 'block' }}>{account.server}</Typography>
                </>
              )}
              {version !== undefined && (
                <Typography variant="caption" component="p" title={version} data-shot-hide sx={{ mt: 0.5 }}>
                  # {shortVersion(version)}
                </Typography>
              )}
            </ListSubheader>
          )}
          {hasDetails && <Divider component="li" />}
          <MenuItem
            onClick={() => {
              close()
              onSettings()
            }}
          >
            Settings
          </MenuItem>
          {account !== null && (
            <MenuItem
              onClick={() => {
                close()
                void switchAccount(queryClient, true)
              }}
            >
              Switch account
            </MenuItem>
          )}
          <MenuItem
            onClick={() => {
              close()
              onAbout()
            }}
          >
            About bwtidy
          </MenuItem>
          <Divider component="li" />
          {toggleItem}
          {tokenItem}
          <ColorModeButton />
          <Divider component="li" />
          <LogoutButton />
        </Menu>
      )}
      {overlays}
    </>
  )
}
