import { useState } from 'react'
import type { ShareCardModel } from '../domain/shareCard'
import { downloadCard } from '../lib/renderCard'

interface ShareCardButtonProps {
  model: ShareCardModel
}

/** "2025" -> coffee-wrapped-2025.png, "all time" -> coffee-wrapped-all-time.png. */
function filenameFor(model: ShareCardModel): string {
  const period = model.periodLabel.trim().toLowerCase().replace(/\s+/g, '-')
  return `coffee-wrapped-${period || 'all-time'}.png`
}

/** Download the share card, surfacing failures instead of throwing at the UI. */
export function ShareCardButton({ model }: ShareCardButtonProps) {
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(false)

  async function handleDownload() {
    setBusy(true)
    setFailed(false)

    try {
      await downloadCard(model, filenameFor(model))
    } catch {
      setFailed(true)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="share-card-action">
      <button
        type="button"
        className="share-btn"
        onClick={handleDownload}
        disabled={busy}
        aria-busy={busy || undefined}
      >
        {busy ? 'Preparing card…' : 'Download card'}
      </button>
      {failed && (
        <p className="share-error" role="alert">
          Could not download the card. Please try again.
        </p>
      )}
    </div>
  )
}
