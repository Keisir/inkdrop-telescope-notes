import type {
  Environment,
  NoteQueryResult,
  NoteQueryResultExtraInfo,
  NoteSearchHighlights,
  TelescopeAction,
  TelescopeContext,
  TelescopeModifierKey,
  TelescopeResult,
  TelescopeSourceItem
} from '@inkdropapp/types'
import { TelescopeSource, logger } from 'inkdrop'

import { BookIcon, NoteIcon, NoteSearchIcon } from './components/icons'
import { type BodyMatch, openNote, openNoteInNewWindow } from './open-note'
import { limitToTitles } from './query'
import { formatRelativeTime, snippetAround, toMatchRanges } from './text'

export const SOURCE_ID = 'notes'
const CONFIG_NAMESPACE = 'telescope-notes'
const ITEM_ID_PREFIX = `${SOURCE_ID}:`
/** Every listed note is loaded with its full text, on each search. */
const MAX_RESULTS = 30

type Note = Extract<NoteQueryResult, { includeDocs: true }>['rows'][number]['doc']
type Row = { doc: Note; extra?: NoteQueryResultExtraInfo }

interface NoteStatusIconProps {
  status: Note['status']
  inline?: boolean
}

interface BookState {
  _id: string
  name: string
}
type BookHash = Record<string, BookState | undefined>

/** The slices of the app state this source reads. */
interface AppState {
  books?: { hash?: BookHash }
  telescope?: {
    query?: string
    scopedSourceId?: string | null
    scopedWorkspaceId?: string | null
  }
}

/** What to list: the query to run, and where it applies. */
interface Search {
  /** Trimmed, and limited to titles when `searchTitlesOnly` is on. */
  query: string
  scoped: boolean
  workspaceId: string | null
}

// The enum in @inkdropapp/types has no runtime value to import, so use its string values.
const CMD_OR_CTRL = 'cmd-or-ctrl' as TelescopeModifierKey
const SHIFT = 'shift' as TelescopeModifierKey

const OPEN_ACTIONS: TelescopeAction[] = [
  { type: 'open', label: 'Open Note' },
  { type: 'open-new-window', label: 'Open in New Window', modifierKeys: [CMD_OR_CTRL] }
]
const SEARCH_ACTIONS: TelescopeAction[] = [
  ...OPEN_ACTIONS,
  { type: 'show-in-note-list', label: 'Show All Results in Note List', modifierKeys: [SHIFT] }
]

/**
 * A Telescope source that finds notes with Inkdrop's full-text search. The
 * query is passed on as is, so Inkdrop's search syntax (`book:`, `tag:`,
 * `status:`, `"phrases"`, `-exclude`, ...) works the same as in the note list.
 *
 * Scoped to this source (by its alias, or the `telescope-notes:show` command),
 * it lists the search results in relevance order, with a snippet of where the
 * body matched. An empty query lists recently updated notes instead.
 *
 * In the unscoped search, its results go through Telescope's own fuzzy
 * filtering on the title, so only notes whose title matches show up next to
 * commands, notebooks and tags.
 *
 * With `searchTitlesOnly` on, the search terms only match note titles, also in
 * the note list that "Show All Results in Note List" opens.
 */
export class TelescopeSourceNotes extends TelescopeSource {
  id = SOURCE_ID
  name = 'Notes'
  description = 'Search notes'
  defaultAlias = 'n'

  private readonly env: Environment
  /** The query and first body matches of the last result, for `apply()`. */
  private lastQuery = ''
  private bodyMatches = new Map<string, BodyMatch>()
  private warnedNoScopeState = false

  constructor(env: Environment) {
    super()
    this.env = env
  }

  async getItems(context: TelescopeContext): Promise<TelescopeResult> {
    let search = this.getSearch(context)
    let rows = await this.runSearch(search)
    for (;;) {
      if (context.aborted) return { options: [] }
      const latest = this.getSearch(context)
      if (isSameSearch(search, latest)) break
      search = latest
      rows = await this.runSearch(search)
    }
    if (!rows) return { options: [] }

    const { query, scoped } = search
    const books = this.getBooks()
    const titleMatches = new Map<string, number[]>()
    const bodyMatches = new Map<string, BodyMatch>()
    const options = rows.map(({ doc, extra }) => {
      const item = this.toItem(doc, extra?.fts, books, !!query)
      if (extra?.fts) {
        titleMatches.set(item.id, toMatchRanges(extra.fts.titleHighlights, item.label))
        const match = toBodyMatch(doc.body, extra.fts)
        if (match) bodyMatches.set(item.id, match)
      }
      return item
    })

    this.lastQuery = query
    this.bodyMatches = bodyMatches

    if (!scoped) return { options }
    return {
      options,
      // Already ranked by the search; Telescope's fuzzy filter would drop notes that matched in the body only.
      filter: false,
      getMatch: item => titleMatches.get(item.id) ?? []
    }
  }

  apply(item: TelescopeSourceItem, action: string): boolean {
    if (!item.id.startsWith(ITEM_ID_PREFIX)) return true
    const { env } = this
    const noteId = item.id.slice(ITEM_ID_PREFIX.length)
    const match = this.getConfig('jumpToMatch', true) ? this.bodyMatches.get(item.id) : undefined
    const keyword = this.lastQuery

    // Run after Telescope has closed and handed the focus back.
    setTimeout(() => {
      switch (action) {
        case 'open':
          openNote(env, noteId, match)
          break
        case 'open-new-window':
          openNoteInNewWindow(env, noteId)
          break
        case 'show-in-note-list':
          env.commands.dispatch(document.body, 'core:search-notes', { keyword })
          break
      }
    }, 1)
    return true
  }

  getIcon() {
    return <NoteSearchIcon />
  }

  /** The current search, which may be newer than the one `context` was created for. */
  private getSearch(context: TelescopeContext): Search {
    const { telescope } = this.env.store.getState() as AppState
    const { query = context.query, scopedWorkspaceId = context.workspaceId } = telescope ?? {}
    const trimmed = query.trim()
    return {
      query: this.getConfig('searchTitlesOnly', false) ? limitToTitles(trimmed) : trimmed,
      scoped: this.isScoped(),
      workspaceId: scopedWorkspaceId
    }
  }

  /** The notes to list, or `null` when there is nothing to search for or the search failed. */
  private async runSearch({ query, scoped, workspaceId }: Search): Promise<Row[] | null> {
    if (!scoped && (!query || !this.getConfig('includeInGlobalSearch', true))) return null
    try {
      return await this.fetchRows(query, workspaceId)
    } catch (error) {
      logger.error('[telescope-notes] Search failed:', query, error)
      return null
    }
  }

  private async fetchRows(query: string, workspaceId: string | null): Promise<Row[]> {
    const { localDB } = this.env
    const find = (opts: { limit: number | false; includeDocs: boolean }) =>
      query
        ? localDB.utils.search(query, { ...opts, highlightMatches: true })
        : localDB.notes.all({ ...opts, sort: [{ updatedAt: 'desc' }], pinnedFirst: false })

    if (!workspaceId) {
      const result = await find({ limit: MAX_RESULTS, includeDocs: true })
      return result.includeDocs ? result.rows : []
    }

    // `search()` cannot be limited to a workspace, so get the ids of all matches, keep
    // those in the workspace, and load only the notes that are listed.
    const [result, workspaceNoteIds] = await Promise.all([
      find({ limit: false, includeDocs: false }),
      localDB.notes.findAllIdsInBook(workspaceId, { includeChildren: true })
    ])
    // A query without any search terms gives an empty result that claims to include docs.
    if (result.includeDocs) return []

    const inWorkspace = new Set(workspaceNoteIds)
    const matches = result.rows.filter(({ id }) => inWorkspace.has(id)).slice(0, MAX_RESULTS)
    const extras = new Map(matches.map(({ id, extra }) => [id, extra]))
    const docs = await localDB.notes.get(matches.map(({ id }) => id))
    return docs.map(doc => ({ doc, extra: extras.get(doc._id) }))
  }

  private toItem(
    note: Note,
    fts: NoteSearchHighlights | undefined,
    books: BookHash,
    hasQuery: boolean
  ): TelescopeSourceItem {
    const firstBodyMatch = fts?.bodyHighlights[0]
    const bookName = books[note.bookId]?.name
    const title = note.title ?? ''

    return {
      id: ITEM_ID_PREFIX + note._id,
      type: 'Note',
      label: title.trim() ? title : 'Untitled',
      detail: firstBodyMatch
        ? snippetAround(note.body ?? '', firstBodyMatch)
        : formatRelativeTime(note.updatedAt),
      icon: this.getNoteIcon(note.status),
      accessoryView: bookName
        ? () => (
            <span className="telescope-notes-book">
              <BookIcon />
              {bookName}
            </span>
          )
        : undefined,
      source: this.id,
      actions: hasQuery ? SEARCH_ACTIONS : OPEN_ACTIONS
    }
  }

  /** The note list's icon for the status, or the plain note icon for notes without a status. */
  private getNoteIcon(status: Note['status']) {
    const StatusIcon = this.env.components.getComponentClass<NoteStatusIconProps>('NoteStatusIcon')
    if (!StatusIcon || !status || status === 'none') return () => <NoteIcon />
    return () => <StatusIcon status={status} inline={false} />
  }

  private getBooks(): BookHash {
    const { books } = this.env.store.getState() as AppState
    return books?.hash ?? {}
  }

  /**
   * Whether Telescope is scoped to this source.
   */
  private isScoped(): boolean {
    const { telescope } = this.env.store.getState() as AppState
    if (!telescope || !('scopedSourceId' in telescope)) {
      if (!this.warnedNoScopeState) {
        this.warnedNoScopeState = true
        logger.warn(
          '[telescope-notes] Cannot read the Telescope scope; treating every search as scoped to Notes.'
        )
      }
      return true
    }
    return telescope.scopedSourceId === SOURCE_ID
  }

  private getConfig<T>(key: string, fallback: T): T {
    return this.env.config.get<T | undefined>(`${CONFIG_NAMESPACE}.${key}`) ?? fallback
  }
}

function isSameSearch(a: Search, b: Search): boolean {
  return a.query === b.query && a.scoped === b.scoped && a.workspaceId === b.workspaceId
}

function toBodyMatch(body: string, fts: NoteSearchHighlights): BodyMatch | undefined {
  const first = fts.bodyHighlights[0]
  if (!first) return undefined
  return {
    line: first.line,
    chStart: first.chStart,
    chEnd: first.chEnd,
    text: (body ?? '').slice(first.offStart, first.offEnd)
  }
}
