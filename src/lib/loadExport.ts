import { mergeExportFiles, parseExport } from '../domain/parse'
import type { ParsedExport } from '../domain/types'
import { readZip } from './readZip'

/** Read a Beanconqueror ZIP, merge its files, and normalize the export. */
export async function loadExport(file: File): Promise<ParsedExport> {
  return parseExport(mergeExportFiles(await readZip(file)))
}
