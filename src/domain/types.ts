// Raw Beanconqueror shapes and the normalized model the rest of the app uses.
//
// Only `parse.ts` should read the raw shapes. Everything else uses `Brew`,
// `Bean` and `BrewStats`, so field-name variants and unit quirks stay at the
// parsing boundary.

export interface BCConfig {
  /** Present on every entity; absent only in hand-written data. */
  uuid?: string
  /** Unix seconds. Older exports occasionally contain milliseconds. */
  unix_timestamp?: number
}

export interface BCBean {
  config?: BCConfig
  name?: string
  roaster?: string
  cost?: number
  weight?: number
  rating?: number
  buyDate?: string
  roastingDate?: string
}

export interface BCBrew {
  config?: BCConfig
  /** Bean uuid; the literal 'standard' means house blend / not recorded. */
  bean?: string
  grind_size?: string
  /** Dose actually recorded by most users. */
  grind_weight?: number
  /** Tracked dose; null on every brew in real v8 exports. */
  bean_weight_in?: number
  /** Target output; often 0 in favour of `brew_beverage_quantity`. */
  brew_quantity?: number
  brew_quantity_type?: string
  /** Measured output. */
  brew_beverage_quantity?: number
  brew_beverage_quantity_type?: string
  /** Preparation uuid; the literal 'standard' means the house method. */
  method_of_preparation?: string
  water?: string
  brew_time?: number
  brew_temperature?: number
  /** User-configurable scale; -1 means unrated. */
  rating?: number
  tds?: number
  note?: string
}

export interface BCPreparation {
  config?: BCConfig
  name?: string
}

/** Top-level export object keyed by storage name (BEANS, BREWS, ...). */
export interface BeanconquerorExport {
  BEANS?: unknown[]
  BREWS?: unknown[]
  PREPARATION?: unknown[]
  [key: string]: unknown
}

/** Normalized bean used by stats and the UI. */
export interface Bean {
  /** `config.uuid`; identity is the uuid so duplicate names stay distinct. */
  id: string
  name: string
  roaster: string | null
  addedAt: Date | null
  /** Bag cost in the user's own currency; null when unrecorded. */
  cost: number | null
  /** Bag weight in grams; null when unrecorded. */
  weightGrams: number | null
  /** Roast date, when present. */
  roastedAt: Date | null
}

/** Normalized brew. Every fallback has already been applied. */
export interface Brew {
  /** Local-time date; null when the export has no usable timestamp. */
  date: Date | null
  /** Dose in grams; 0 when unrecorded. */
  doseGrams: number
  /** Beverage output in millilitres (grams are treated as roughly equal). */
  beverageMl: number
  /** Normalized to 0-10; null when unrated (-1) or missing. */
  rating: number | null
  /** null for house blend / not recorded. */
  bean: Bean | null
  /** Display name, resolved from PREPARATION once during parsing. */
  method: string
}

export interface ParsedExport {
  brews: Brew[]
  beans: Bean[]
}

export interface RankedItem {
  name: string
  brews: number
}

export interface BrewStats {
  totalBrews: number
  totalDoseGrams: number
  totalBeverageMl: number
  /** Mean of rated brews on a 0-10 scale; null when nothing was rated. */
  averageRating: number | null
  distinctBeans: number
  distinctRoasters: number
  distinctMethods: number
  topBeans: RankedItem[]
  topRoasters: RankedItem[]
  topMethods: RankedItem[]
  /** 12 entries, January first. */
  brewsByMonth: number[]
  /** 7 entries, 0 = Sunday. */
  brewsByWeekday: number[]
  /** 24 entries, 0 = midnight. */
  brewsByHour: number[]
}
