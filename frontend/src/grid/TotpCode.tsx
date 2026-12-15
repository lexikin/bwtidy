import { Box, CircularProgress } from '@mui/material'
import { useEffect, useMemo, useState, useSyncExternalStore } from 'react'
import { totpGenerator } from './totp.ts'

const listeners = new Set<() => void>()
let tick: ReturnType<typeof setTimeout> | undefined

function currentSecond() {
  return Math.floor(Date.now() / 1000)
}

function scheduleTick() {
  tick = setTimeout(() => {
    scheduleTick()
    listeners.forEach((listener) => listener())
  }, 1000 - Date.now() % 1000)
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  if (tick === undefined) {
    scheduleTick()
  }
  return () => {
    listeners.delete(listener)
    if (listeners.size === 0) {
      clearTimeout(tick)
      tick = undefined
    }
  }
}

type Generator = NonNullable<ReturnType<typeof totpGenerator>>

function LiveTotp({ generator, announce }: { generator: Generator; announce: boolean }) {
  const now = useSyncExternalStore(subscribe, currentSecond)
  const { period } = generator
  const counter = Math.floor(now / period)
  const remaining = period - now % period
  const [result, setResult] = useState<{ generator: Generator; counter: number; code: string | null }>()

  useEffect(() => {
    let cancelled = false
    void generator.code(counter).then((code) => {
      if (!cancelled) {
        setResult({ generator, counter, code })
      }
    })
    return () => {
      cancelled = true
    }
  }, [generator, counter])

  const code = result?.generator === generator && result.counter === counter ? result.code : undefined
  if (code === null) {
    return <span role="status" aria-live={announce ? 'polite' : 'off'}>TOTP unavailable</span>
  }

  const color = remaining <= period / 5 ? 'error' : remaining <= period / 2 ? 'warning' : 'success'
  return (
    <Box component="span" sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.75, verticalAlign: 'middle' }}>
      <Box component="span" data-testid="totp-code" aria-live={announce ? 'polite' : 'off'} aria-atomic="true" sx={{ fontVariantNumeric: 'tabular-nums' }}>
        {code ?? '…'}
      </Box>
      <Box
        component="span"
        title={`${remaining} s`}
        sx={{ display: 'inline-grid', placeItems: 'center', color: 'text.secondary', lineHeight: 1 }}
      >
        <CircularProgress
          aria-label="TOTP code time remaining"
          aria-live="off"
          aria-valuetext={remaining === 1 ? '1 second' : `${remaining} seconds`}
          size={24}
          thickness={4}
          variant="determinate"
          color={color}
          value={remaining}
          max={period}
          enableTrackSlot
          sx={{ gridArea: '1 / 1' }}
        />
        <Box
          component="span"
          aria-hidden="true"
          sx={{ gridArea: '1 / 1', fontSize: remaining < 100 ? '0.65rem' : '0.48rem', fontVariantNumeric: 'tabular-nums' }}
        >
          {remaining < 1000 ? remaining : null}
        </Box>
      </Box>
    </Box>
  )
}

export function TotpCode({ value, announce = true }: { value: string; announce?: boolean }) {
  const generator = useMemo(() => totpGenerator(value), [value])
  return generator
    ? <LiveTotp generator={generator} announce={announce} />
    : <span role="status" aria-live={announce ? 'polite' : 'off'}>TOTP unavailable</span>
}
