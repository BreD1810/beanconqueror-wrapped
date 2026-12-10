import { LandingPage } from './components/LandingPage'
import { WrappedPage } from './components/WrappedPage'
import { useImportExport } from './hooks/useImportExport'
import './App.css'

export default function App() {
  const { state, importFile, reset } = useImportExport()

  if (state.status === 'ready') {
    return <WrappedPage fileName={state.fileName} data={state.data} onReset={reset} />
  }

  return (
    <LandingPage
      onImport={importFile}
      loading={state.status === 'loading'}
      error={state.status === 'error' ? state.message : null}
    />
  )
}
