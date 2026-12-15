import { createContext, use, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { fetchSecret } from '../api/grid.ts'
import { DEFAULT_SECRET_REVEAL_SECONDS } from '../api/settings.ts'

export const REVEAL_MS = DEFAULT_SECRET_REVEAL_SECONDS * 1000
export const SecretRevealTimeoutContext = createContext(REVEAL_MS)

// A secret is fetched only on request and kept only in this hook's state,
// never in the query cache. An optional timer and unmounting hide it.
// An answer is dropped when inView says false at arrival, and when
// the request went stale: hide, another toggle or a new item or column came
// after it started.
export function useRevealedSecret(itemId: string, column: string, inView: () => boolean = () => true) {
  const timeoutMs = use(SecretRevealTimeoutContext)
  const [value, setValue] = useState<string | null>(null)
  const [failed, setFailed] = useState(false)
  const [loading, setLoading] = useState(false)
  const mounted = useRef(true)
  const token = useRef(0)

  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
    }
  }, [])

  useEffect(() => {
    if (value === null || timeoutMs === 0) {
      return
    }
    const timer = setTimeout(() => setValue(null), timeoutMs)
    return () => clearTimeout(timer)
  }, [value, timeoutMs])

  const hide = useCallback(() => {
    token.current += 1
    setValue(null)
    setLoading(false)
    setFailed(false)
  }, [])

  useLayoutEffect(hide, [itemId, column, hide])

  async function toggle() {
    if (value !== null) {
      hide()
      return
    }
    token.current += 1
    const mine = token.current
    setLoading(true)
    setFailed(false)
    try {
      const secret = await fetchSecret(itemId, column)
      if (mounted.current && token.current === mine && inView()) {
        setValue(secret)
      }
    } catch {
      if (mounted.current && token.current === mine) {
        setFailed(true)
      }
    } finally {
      if (mounted.current && token.current === mine) {
        setLoading(false)
      }
    }
  }

  return { value, failed, loading, toggle, hide }
}
