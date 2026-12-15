import { render, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { TotpCode } from './TotpCode.tsx'
import { totpGenerator } from './totp.ts'

// The public keys and codes in the RFC 6238 Appendix B test vectors.
const SHA1_KEY = 'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ'
const SHA256_KEY = 'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQGEZA===='
const SHA512_KEY = 'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQGEZDGNA='

beforeEach(async () => {
  const { webcrypto } = await vi.importActual<{ webcrypto: Crypto }>('node:crypto')
  vi.stubGlobal('crypto', webcrypto)
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

test.each([
  ['SHA1', SHA1_KEY, '94287082'],
  ['SHA256', SHA256_KEY, '46119246'],
  ['SHA512', SHA512_KEY, '90693936'],
])('generates %s codes from an otpauth URI', async (algorithm, key, expected) => {
  const generator = totpGenerator(`otpauth://totp/Fixture?secret=${key}&algorithm=${algorithm}&digits=8&period=60`)
  expect(generator?.period).toBe(60)
  expect(await generator?.code(1)).toBe(expected)
})

test('uses the five-character Steam code when the key has a steam prefix', async () => {
  const generator = totpGenerator(`steam://${SHA1_KEY}`)
  expect(generator?.period).toBe(30)
  expect(await generator?.code(1)).toBe('PV9M4')
})

test('counts down and replaces the code when the period changes', async () => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(59_900))
  const { container } = render(<TotpCode value={SHA1_KEY.toLowerCase()} />)

  const code = screen.getByTestId('totp-code')
  const timer = screen.getByRole('progressbar', { name: 'TOTP code time remaining' })
  expect(await within(code).findByText('287082')).toBeInTheDocument()
  expect(timer).toHaveAttribute('aria-valuenow', '1')
  expect(timer).toHaveAttribute('aria-valuemax', '30')
  expect(timer).toHaveAttribute('aria-live', 'off')
  expect(code).toHaveAttribute('aria-live', 'polite')

  vi.setSystemTime(new Date(60_000))
  expect(await within(code).findByText('359152')).toBeInTheDocument()
  expect(timer).toHaveAttribute('aria-valuenow', '30')
  expect(container.innerHTML).not.toContain(SHA1_KEY.toLowerCase())
})

test('bulk reveals can turn off live announcements of the code', () => {
  render(<TotpCode value={SHA1_KEY} announce={false} />)
  expect(screen.getByTestId('totp-code')).toHaveAttribute('aria-live', 'off')
})

test('an invalid key or an unavailable crypto service gives a generic message', () => {
  const invalid = 'otpauth://totp/Fixture?secret=invalid-key'
  const { container, rerender } = render(<TotpCode value={invalid} />)
  expect(screen.getByRole('status')).toHaveTextContent('TOTP unavailable')
  expect(container.innerHTML).not.toContain(invalid)

  vi.stubGlobal('crypto', {})
  rerender(<TotpCode value={SHA1_KEY} />)
  expect(screen.getByRole('status')).toHaveTextContent('TOTP unavailable')
  expect(container.innerHTML).not.toContain(SHA1_KEY)
})
