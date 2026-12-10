import { formatInt } from '../domain/format'
import type { RankedItem } from '../domain/types'

interface RankedListProps {
  items: RankedItem[]
}

export function RankedList({ items }: RankedListProps) {
  return (
    <ol className="rank-list">
      {items.map((item) => (
        <li key={item.name}>
          <span className="rank-name">{item.name}</span>
          <span className="rank-count">{formatInt(item.brews)} brews</span>
        </li>
      ))}
    </ol>
  )
}
