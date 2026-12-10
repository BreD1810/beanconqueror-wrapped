// File -> parsed JSON entries. JSZip is imported dynamically so it stays out of
// the landing-page bundle; this is the only module allowed to import it.

/**
 * Read every `.json` entry in a ZIP exactly once.
 *
 * Beanconqueror exports come in two shapes: an old single JSON file and a newer
 * multi-file archive. Returning a path-keyed map lets `mergeExportFiles` handle
 * both without caring about the archive layout. Entries that fail to read or
 * parse are skipped so one corrupt file cannot discard a usable export.
 */
export async function readZip(file: File): Promise<Record<string, unknown>> {
  const { default: JSZip } = await import('jszip')
  const zip = await JSZip.loadAsync(file)
  const files: Record<string, unknown> = {}

  for (const entry of Object.values(zip.files)) {
    if (entry.dir || !entry.name.toLowerCase().endsWith('.json')) continue

    try {
      files[entry.name] = JSON.parse(await entry.async('string'))
    } catch {
      // Malformed or unreadable entries are ignored.
    }
  }

  return files
}
