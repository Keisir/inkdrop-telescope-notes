import type { Environment } from '@inkdropapp/types'
import { logger } from 'inkdrop'

/** Where a search matched in a note's body. `line` is 0-based, `ch*` are offsets within that line. */
export interface BodyMatch {
  line: number
  chStart: number
  chEnd: number
  /** The matched text, used to check the editor shows the note before selecting it. */
  text: string
}

interface AppState {
  editingNote?: { _id: string } | null
  telescope?: { isOpen?: boolean }
}

const POLL_INTERVAL = 50
const POLL_TIMEOUT = 3000
/**
 * After a note opens, the app restores its last cursor and scroll position over
 * the next frames (and once more after 100 ms). Select the match only after that,
 * so the restore does not undo it.
 */
const SETTLE_DELAY = 150
/**
 * The user moved on: revealing the match now would take the focus away, and
 * what they type next would replace the selected match in the note.
 */
const CANCEL_EVENTS = ['keydown', 'pointerdown'] as const

let pendingTimer: ReturnType<typeof setTimeout> | null = null

function cancelPendingReveal() {
  if (pendingTimer !== null) {
    clearTimeout(pendingTimer)
    pendingTimer = null
  }
  for (const type of CANCEL_EVENTS) window.removeEventListener(type, cancelPendingReveal, true)
}

/** Opens a note in edit mode and, when given a match, selects it once the note is shown. */
export function openNote(env: Environment, noteId: string, match?: BodyMatch) {
  cancelPendingReveal()
  env.commands.dispatch(document.body, 'core:open-note', {
    noteId,
    viewMode: 'edit',
    focus: !match
  })
  if (match) revealMatchOnceOpen(env, noteId, match)
}

export function openNoteInNewWindow(env: Environment, noteId: string) {
  env.commands.dispatch(document.body, 'core:open-note', {
    noteId,
    newWindow: true,
    viewMode: 'edit'
  })
}

function getState(env: Environment): AppState {
  return env.store.getState()
}

function revealMatchOnceOpen(env: Environment, noteId: string, match: BodyMatch) {
  const deadline = Date.now() + POLL_TIMEOUT
  const isNoteOpen = () => getState(env).editingNote?._id === noteId

  /** Runs `step` after `delay`, unless the user does something else in the meantime. */
  const schedule = (step: () => void, delay: number) => {
    pendingTimer = setTimeout(() => {
      pendingTimer = null
      // Telescope can be reopened from the menu, without a key press or click in the window.
      if (getState(env).telescope?.isOpen) cancelPendingReveal()
      else step()
    }, delay)
  }

  const poll = () => {
    if (isNoteOpen() && isShowingMatch(env, match)) {
      schedule(() => {
        cancelPendingReveal()
        if (isNoteOpen()) revealMatch(env, match)
      }, SETTLE_DELAY)
    } else if (Date.now() < deadline) {
      schedule(poll, POLL_INTERVAL)
    } else {
      cancelPendingReveal()
      logger.debug('[telescope-notes] Gave up waiting for the note to open:', noteId)
      if (isNoteOpen()) env.commands.dispatch(document.body, 'editor:focus')
    }
  }

  for (const type of CANCEL_EVENTS) window.addEventListener(type, cancelPendingReveal, true)
  poll()
}

/**
 * Whether the editor holds the opened note's text yet: the matched text sits
 * where the search said it would.
 */
function isShowingMatch(env: Environment, match: BodyMatch): boolean {
  const cm = env.getActiveEditor()
  if (!cm) return false
  const { doc } = cm.state
  if (match.line + 1 > doc.lines) return false
  return doc.line(match.line + 1).text.slice(match.chStart, match.chEnd) === match.text
}

function revealMatch(env: Environment, match: BodyMatch) {
  const line = match.line + 1
  const cm = env.getActiveEditor()
  if (cm && line <= cm.state.doc.lines) {
    // Centers the line in the viewport and puts the cursor at its start...
    env.commands.dispatch(cm.dom, 'editor:jump-to-line', { line })
    // ...then select the matched text on it.
    const { from, length } = cm.state.doc.line(line)
    const anchor = from + Math.min(match.chStart, length)
    const head = from + Math.min(match.chEnd, length)
    cm.dispatch({ selection: { anchor, head } })
  }
  env.commands.dispatch(document.body, 'editor:focus')
}
