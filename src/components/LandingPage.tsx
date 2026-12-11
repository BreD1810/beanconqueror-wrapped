import { useRef } from 'react'

interface LandingPageProps {
  onImport: (file: File) => void
  loading: boolean
  error: string | null
}

export function LandingPage({ onImport, loading, error }: LandingPageProps) {
  const inputRef = useRef<HTMLInputElement>(null)

  return (
    <main className="landing">
      <h1>
        <span aria-hidden="true">☕</span> Coffee Wrapped
      </h1>
      <p>
        Spotify Wrapped for your coffee. Import the ZIP file from Beanconqueror and get your year in review.
      </p>
      <label className="import-button" aria-busy={loading}>
        {loading ? 'Reading export…' : 'Import Beanconqueror ZIP'}
        <input
          ref={inputRef}
          type="file"
          accept=".zip,application/zip"
          className="visually-hidden"
          disabled={loading}
          onChange={(event) => {
            const file = event.target.files?.[0]
            // Clear the value so selecting the same file again still fires change.
            event.target.value = ''
            if (file) onImport(file)
          }}
        />
      </label>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      <p className="privacy">Your data never leaves the browser — everything is computed locally.</p>
    </main>
  )
}
