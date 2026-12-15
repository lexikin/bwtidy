import { useDisplay } from '../api/settings.ts'

// 0 (Rare fields off) until the setting has loaded, or when it cannot be loaded.
export function useRareFieldsMax(): number {
  return useDisplay().data?.rareFieldsMax ?? 0
}
