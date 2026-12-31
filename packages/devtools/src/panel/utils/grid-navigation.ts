type Direction = 'ArrowLeft' | 'ArrowRight' | 'ArrowUp' | 'ArrowDown'

// Sub-pixel rounding of two cards that touch
const TOLERANCE = 1
// How much a card out of line costs, against one further away but in line
const MISALIGNED_WEIGHT = 2

interface Candidate {
  element: HTMLElement
  gap: number
  offset: number
  aligned: boolean
}

function isDirection(key: string): key is Direction {
  return key === 'ArrowLeft' || key === 'ArrowRight' || key === 'ArrowUp' || key === 'ArrowDown'
}

/** The card the eye finds in that direction, from where the cards are drawn rather than their order */
function neighbor(cards: HTMLElement[], current: HTMLElement, direction: Direction): HTMLElement | undefined {
  const horizontal = direction === 'ArrowLeft' || direction === 'ArrowRight'
  const forward = direction === 'ArrowRight' || direction === 'ArrowDown'
  const from = current.getBoundingClientRect()
  const candidates: Candidate[] = []

  for (const element of cards) {
    if (element === current)
      continue
    const rect = element.getBoundingClientRect()
    const [start, end, fromStart, fromEnd] = horizontal
      ? [
          rect.left,
          rect.right,
          from.left,
          from.right,
        ]
      : [
          rect.top,
          rect.bottom,
          from.top,
          from.bottom,
        ]
    const gap = forward
      ? start - fromEnd
      : fromStart - end
    if (gap < -TOLERANCE)
      continue

    const [side, sideEnd, fromSide, fromSideEnd] = horizontal
      ? [
          rect.top,
          rect.bottom,
          from.top,
          from.bottom,
        ]
      : [
          rect.left,
          rect.right,
          from.left,
          from.right,
        ]
    candidates.push({
      element,
      gap,
      offset: Math.abs((side + sideEnd) / 2 - (fromSide + fromSideEnd) / 2),
      aligned: side < fromSideEnd - TOLERANCE && sideEnd > fromSide + TOLERANCE,
    })
  }

  const aligned = candidates.filter(candidate => candidate.aligned)
  if (aligned.length > 0)
    return aligned.sort((a, b) => a.gap - b.gap || a.offset - b.offset)[0].element

  const score = (candidate: Candidate) => candidate.gap + MISALIGNED_WEIGHT * candidate.offset
  return candidates.sort((a, b) => score(a) - score(b))[0]?.element
}

/** The card an arrow, Home or End leads to, if any: without one, the key keeps scrolling the page */
export function navigationTarget(cards: HTMLElement[], current: HTMLElement, key: string): HTMLElement | undefined {
  const visible = cards.filter(card => card.checkVisibility())
  if (key === 'Home')
    return visible[0]
  if (key === 'End')
    return visible.at(-1)
  if (isDirection(key))
    return neighbor(visible, current, key)
}
