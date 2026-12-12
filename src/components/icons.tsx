// Drawn to match Inkdrop's built-in icons: a 24×24 grid, 1.5 strokes with round
// caps and joins, sized 1em so they scale with the surrounding text.

const svgProps = {
  width: '1em',
  height: '1em',
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.5,
  strokeLinecap: 'round',
  strokeLinejoin: 'round'
} as const

/** A sheet of paper with a folded corner and text lines: one note. */
export const NoteIcon = () => (
  <svg {...svgProps}>
    <path d="M14.25.75h-9a1.5 1.5 0 0 0-1.5 1.5v19.5a1.5 1.5 0 0 0 1.5 1.5h13.5a1.5 1.5 0 0 0 1.5-1.5v-15Z" />
    <path d="M14.25.75v4.5a1.5 1.5 0 0 0 1.5 1.5h4.5" />
    <path d="M7.5 11.25h9M7.5 15h9m-9 3.75h5.25" />
  </svg>
)

/** A note with a magnifier: the source itself, as listed by the index source. */
export const NoteSearchIcon = () => (
  <svg {...svgProps}>
    <path d="M9.75 23.25h-4.5a1.5 1.5 0 0 1-1.5-1.5V2.25a1.5 1.5 0 0 1 1.5-1.5h9l6 6v3" />
    <path d="M14.25.75v4.5a1.5 1.5 0 0 0 1.5 1.5h4.5" />
    <path d="M7.5 11.25h3.75M7.5 15h2.25" />
    <circle cx="16.5" cy="16.5" r="4.5" />
    <path d="m19.682 19.682 3.568 3.568" />
  </svg>
)

/** A closed book, shown in front of the notebook name. */
export const BookIcon = () => (
  <svg {...svgProps}>
    <path d="M19.5 23.25H7.125A2.625 2.625 0 0 1 4.5 20.625V3.75A3 3 0 0 1 7.5.75h12V18H7.125A2.625 2.625 0 0 0 4.5 20.625" />
  </svg>
)
