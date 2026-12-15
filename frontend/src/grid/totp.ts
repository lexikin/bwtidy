const BASE32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'
const STEAM_CHARACTERS = '23456789BCDFGHJKMNPQRTVWXY'
const HASHES = new Map([
  ['sha1', 'SHA-1'],
  ['sha256', 'SHA-256'],
  ['sha512', 'SHA-512'],
])

interface TotpGenerator {
  period: number
  code: (counter: number) => Promise<string | null>
}

function decodeBase32(value: string): Uint8Array<ArrayBuffer> | null {
  const text = value.replace(/\s/g, '').toUpperCase()
  if (!/^[A-Z2-7]+={0,6}$/.test(text)) {
    return null
  }
  const digits = text.replace(/=+$/, '')
  const bytes = new Uint8Array(Math.floor(digits.length * 5 / 8))
  let valueBits = 0
  let bits = 0
  let offset = 0
  for (const digit of digits) {
    valueBits = (valueBits << 5) | BASE32.indexOf(digit)
    bits += 5
    if (bits >= 8) {
      bits -= 8
      bytes[offset++] = valueBits >> bits
      valueBits &= (1 << bits) - 1
    }
  }
  return bytes.length > 0 && bits < 5 && valueBits === 0 ? bytes : null
}

function positiveInteger(text: string | null, fallback: number): number {
  if (text === null) {
    return fallback
  }
  const number = /^\d+$/.test(text) ? Number(text) : NaN
  return Number.isSafeInteger(number) && number > 0 ? number : 0
}

export function totpGenerator(value: string): TotpGenerator | null {
  const input = value.trim()
  const steam = input.toLowerCase().startsWith('steam://')
  let secret = steam ? input.slice('steam://'.length) : input
  let parameters = new URLSearchParams()
  if (input.toLowerCase().startsWith('otpauth://')) {
    try {
      const uri = new URL(input)
      if (uri.hostname.toLowerCase() !== 'totp') {
        return null
      }
      parameters = uri.searchParams
      secret = parameters.get('secret') ?? ''
    } catch {
      return null
    }
  }

  const hash = HASHES.get((parameters.get('algorithm') ?? 'sha1').toLowerCase())
  const digits = positiveInteger(parameters.get('digits'), steam ? 5 : 6)
  const period = positiveInteger(parameters.get('period'), 30)
  const secretBytes = decodeBase32(secret)
  const subtle = globalThis.crypto?.subtle
  if (!hash || digits < 1 || digits > 10 || period < 1 || !secretBytes || !subtle) {
    return null
  }

  let key: Promise<CryptoKey> | undefined
  return {
    period,
    async code(counter) {
      try {
        key ??= subtle.importKey('raw', secretBytes, { name: 'HMAC', hash }, false, ['sign'])
          .finally(() => secretBytes.fill(0))
        const message = new DataView(new ArrayBuffer(8))
        message.setBigUint64(0, BigInt(counter))
        const signed = await subtle.sign('HMAC', await key, message)
        // RFC 4226 selects four bytes from the hash and drops the sign bit.
        const bytes = new Uint8Array(signed)
        const offset = bytes[bytes.length - 1] & 0xf
        const truncated = new DataView(signed).getUint32(offset) & 0x7fffffff
        if (steam) {
          let code = ''
          let remaining = truncated
          for (let i = 0; i < digits; i += 1) {
            code += STEAM_CHARACTERS[remaining % STEAM_CHARACTERS.length]
            remaining = Math.floor(remaining / STEAM_CHARACTERS.length)
          }
          return code
        }
        return String(truncated % 10 ** digits).padStart(digits, '0')
      } catch {
        return null
      }
    },
  }
}
