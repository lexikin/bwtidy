import { ListItemIcon, ListItemText, Menu, MenuItem } from '@mui/material'
import { type KeyboardEvent, type ReactNode, useId, useState } from 'react'
import { type ColorModeSetting, useColorMode } from '../theme/colorMode.tsx'
import { MoonIcon, SunIcon, SystemIcon } from './icons.tsx'

const COLOR_MODE_CHOICES: { setting: ColorModeSetting; label: string; icon: ReactNode }[] = [
  { setting: 'system', label: 'System', icon: <SystemIcon /> },
  { setting: 'light', label: 'Light', icon: <SunIcon /> },
  { setting: 'dark', label: 'Dark', icon: <MoonIcon /> },
]

export default function ColorModeButton() {
  const { setting, setSetting } = useColorMode()
  const [anchor, setAnchor] = useState<HTMLElement | null>(null)
  const menuId = useId()
  const current = COLOR_MODE_CHOICES.find((choice) => choice.setting === setting) ?? COLOR_MODE_CHOICES[0]
  const label = `Color mode: ${current.label}`
  return (
    <>
      <MenuItem
        aria-haspopup="menu"
        aria-expanded={anchor !== null}
        aria-controls={anchor === null ? undefined : menuId}
        onClick={(event) => setAnchor(event.currentTarget)}
        onKeyDown={(event) => {
          if (event.key === 'ArrowRight') {
            event.preventDefault()
            setAnchor(event.currentTarget)
          }
        }}
      >
        <ListItemIcon>{current.icon}</ListItemIcon>
        <ListItemText>{label}</ListItemText>
      </MenuItem>
      <Menu
        anchorEl={anchor}
        open={anchor !== null}
        onClose={() => setAnchor(null)}
        anchorOrigin={{ vertical: 'top', horizontal: 'left' }}
        transformOrigin={{ vertical: 'top', horizontal: 'right' }}
        slotProps={{
          list: {
            id: menuId,
            'aria-label': 'Color mode',
            onKeyDown: (event: KeyboardEvent) => {
              if (event.key === 'ArrowLeft') {
                event.stopPropagation()
                setAnchor(null)
              }
            },
          },
        }}
      >
        {COLOR_MODE_CHOICES.map((choice) => (
          <MenuItem
            key={choice.setting}
            role="menuitemradio"
            aria-checked={choice.setting === setting}
            selected={choice.setting === setting}
            onClick={() => {
              setAnchor(null)
              setSetting(choice.setting)
            }}
          >
            <ListItemIcon>{choice.icon}</ListItemIcon>
            {choice.label}
          </MenuItem>
        ))}
      </Menu>
    </>
  )
}
