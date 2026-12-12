import type { HighlightMarkPosition } from '@inkdropapp/types'

/** Characters of context kept in front of the match in a snippet. */
const SNIPPET_LEAD = 40
/** Upper bound for a snippet; the row ellipsizes it further to fit. */
const SNIPPET_MAX = 160

/**
 * Turns highlights into the flat `[start, end, start, end, ...]` list Telescope
 * expects for marking the label. The ranges must be sorted and must not
 * overlap, or the label renders garbled, so they are merged here.
 */
export function toMatchRanges(
  highlights: readonly HighlightMarkPosition[],
  text: string
): number[] {
  const sorted = highlights
    .map(h => [Math.max(0, h.offStart), Math.min(text.length, h.offEnd)] as const)
    .filter(([start, end]) => start < end)
    .sort((a, b) => a[0] - b[0])

  const ranges: number[] = []
  for (const [start, end] of sorted) {
    const last = ranges.length - 1
    if (last > 0 && start <= ranges[last]) {
      ranges[last] = Math.max(ranges[last], end)
    } else {
      ranges.push(start, end)
    }
  }
  return ranges
}

/**
 * A single line of the body around a match, with some context in front of it,
 * whitespace collapsed, and an ellipsis where text was cut off at the start.
 */
export function snippetAround(body: string, highlight: HighlightMarkPosition): string {
  const { offStart } = highlight
  if (offStart < 0 || offStart > body.length) return ''

  const lineStart = body.lastIndexOf('\n', offStart - 1) + 1
  const newline = body.indexOf('\n', offStart)
  const lineEnd = newline < 0 ? body.length : newline

  let start = Math.max(lineStart, offStart - SNIPPET_LEAD)
  if (start > lineStart) {
    // Do not start in the middle of a word.
    const space = body.slice(start, offStart).search(/\s/)
    if (space >= 0) start += space + 1
  }
  const end = Math.min(lineEnd, start + SNIPPET_MAX)
  const text = body.slice(start, end).replace(/\s+/g, ' ').trim()
  return start > lineStart ? `…${text}` : text
}

// English, like the rest of Inkdrop's UI.
const relativeTime = new Intl.RelativeTimeFormat('en', { numeric: 'auto' })
const UNITS: [Intl.RelativeTimeFormatUnit, number][] = [
  ['year', 365 * 24 * 60 * 60 * 1000],
  ['month', 30 * 24 * 60 * 60 * 1000],
  ['week', 7 * 24 * 60 * 60 * 1000],
  ['day', 24 * 60 * 60 * 1000],
  ['hour', 60 * 60 * 1000],
  ['minute', 60 * 1000]
]

/** "3 days ago", "yesterday", "now"... */
export function formatRelativeTime(timestamp: number, now = Date.now()): string {
  const diff = timestamp - now
  for (const [unit, ms] of UNITS) {
    if (Math.abs(diff) >= ms) return relativeTime.format(Math.round(diff / ms), unit)
  }
  return relativeTime.format(0, 'second')
}
