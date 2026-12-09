import JSZip from 'jszip'

/**
 * Load a ZIP file from Beanconqueror and extract the merged export.
 * 
 * The newer export format produces multiple JSON files where:
 * - Each brew is stored with a numeric key ("0", "1", etc.) as top-level property
 * - BEANS are in the original Beanconqueror.json (old format) or separate file
 * 
 * This function merges all files and returns a single object with { BREWS: [...], BEANS: [...] }.
 */

/** A single brew entry from the export. */
interface BCBrew {
  config?: { uuid?: string; unix_timestamp?: number }
  bean?: string // bean uuid, 'standard' for house blend / unknown
  grind_weight?: number
  bean_weight_in?: number
  brew_quantity?: number
  brew_quantity_type?: string
  brew_beverage_quantity?: number
  brew_time?: number
  brew_temperature?: number
  rating?: number
}

/** Raw export object after unzipping: merged brews and beans from all JSON files. */
interface MergedExport {
  BREWS?: BCBrew[]
  BEANS?: { config?: { uuid?: string; unix_timestamp?: number }; name?: string }[]
}

/** Load and parse a ZIP file, returning a merged export with all brews and beans. */
export async function loadZip(file: File): Promise<MergedExport> {
  const zip = await JSZip.loadAsync(file)

  // We need two sets of data:
  // 1. BEANS: all bean records from any JSON file that has a "BEANS" key
  // 2. BREWS: from either:
  //    - a file with "BREWS": [...] (old format)
  //    - files where each brew is top-level with numeric key

  let beans: { config?: { uuid?: string; unix_timestamp?: number }; name?: string }[] = []
  let brews: BCBrew[] = []

  // Collect beans from all JSON files that have a BEANS key
  const jsonFiles = Object.keys(zip.files).filter(
    (name) => zip.file(name)?.name.endsWith('.json')
  )

  for (const entryName of jsonFiles) {
    try {
      const content = await zip.file(entryName)?.async('string')
      if (!content) continue

      let obj: Record<string, unknown>

      try {
        obj = JSON.parse(content)
      } catch {
        // skip parse errors silently
        continue
      }

      // Collect beans if this file has a BEANS key (array of bean objects)
      const maybeBeans = (obj as { BEANS?: unknown[] }).BEANS
      if (Array.isArray(maybeBeans)) {
        for (const bean of maybeBeans) {
          if (bean && typeof bean === 'object') {
            // Extract name and config, then deduplicate by UUID
            const beanName = (bean as { name?: string })?.name
            const beanUuid = (bean as { config?: { uuid?: string } }).config?.uuid

            // Skip if no name and no UUID for deduplication
            if (!beanName && !beanUuid) continue

            const existingIndex = beans.findIndex(
              (b) => b.config?.uuid === beanUuid
            )
            if (existingIndex === -1 || !beans[existingIndex].name) {
              beans.push({ config: (bean as any).config, name: beanName })
            } else if (beanName && !beans[existingIndex].name) {
              // Only add name if missing
              const existing = beans.find((b) => b.config?.uuid === beanUuid)!
              existing.name = beanName
            }
          }
        }
      }
    } catch {
      // Skip any JSON parse errors silently
    }
  }

  // Collect brews from all JSON files
  for (const entryName of jsonFiles) {
    try {
      const content = await zip.file(entryName)?.async('string')
      if (!content) continue

      let obj: Record<string, unknown>

      try {
        obj = JSON.parse(content)
      } catch {
        continue // skip parse errors
      }

      // Check for BREWS array key (old format)
      const brewsArrayKey = ['BREWS', 'brews', 'Brew']
      let foundBrewsArray = false

      for (const key of brewsArrayKey) {
        if ((obj as any)[key]) {
          const arrValue = (obj as { [K in typeof key]?: unknown[] })[key]
          if (Array.isArray(arrValue)) {
            foundBrewsArray = true
            // Cast: the array contains objects with config keys
            for (const item of arrValue) {
              if (item && typeof item === 'object' && !Array.isArray(item)) {
                brews.push(item as BCBrew)
              }
            }
          }
        }
      }

      // If we already found a BREWS array, skip this file's other data to avoid duplication
      if (foundBrewsArray) continue

      // Check for numeric-key format: all keys are numbers or "0", "1", etc.
      const keys = Object.keys(obj)
      const isNumericKeys = keys.length > 0 && keys.every((k) => /^\d+$/.test(k))

      if (isNumericKeys) {
        // Each value is a single brew object
        for (const entry of Object.values(obj)) {
          const val = Array.isArray(entry) ? [] : (entry as any)
          
          // Skip empty arrays
          if (val.length === 0) continue

          // Check if it looks like a brew: has config with unix_timestamp OR grind_weight
          const maybeConfig = (val as any).config
          const unixTimestamp = maybeConfig?.unix_timestamp

          // Also accept brews that use grind_weight for dose tracking
          if (unixTimestamp !== undefined || 'grind_weight' in val) {
            brews.push(val as BCBrew)
          }
        }
      }
    } catch {
      continue
    }
  }

  return {
    BREWS: brews,
    BEANS: beans,
  }
}
