// Import lifecycle for a Beanconqueror ZIP. The state is a discriminated union
// so the UI cannot render a stale file name or stats while a new import is in
// flight.

import { useState } from 'react'
import { loadExport } from '../lib/loadExport'
import type { ParsedExport } from '../domain/types'

export type ImportState =
  | { status: 'idle' }
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'ready'; fileName: string; data: ParsedExport }

const ERROR_MESSAGE = 'Could not parse that ZIP file. Is it a Beanconqueror export?'

export interface ImportExport {
  state: ImportState
  importFile: (file: File) => void
  reset: () => void
}

export function useImportExport(): ImportExport {
  const [state, setState] = useState<ImportState>({ status: 'idle' })

  function importFile(file: File): void {
    setState({ status: 'loading' })

    void loadExport(file).then(
      (data) => setState({ status: 'ready', fileName: file.name, data }),
      () => setState({ status: 'error', message: ERROR_MESSAGE }),
    )
  }

  function reset(): void {
    setState({ status: 'idle' })
  }

  return { state, importFile, reset }
}
