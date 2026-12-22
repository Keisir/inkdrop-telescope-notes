/*
 * Rewrites queries in Inkdrop's search syntax:
 * https://docs.inkdrop.app/reference/search-and-filter-notes
 */

/** Qualifiers Inkdrop's search handles. Any other `word:` prefix is part of the search term. */
const QUALIFIERS = new Set(['book', 'bookId', 'tag', 'tagId', 'status', 'pinned', 'title', 'body'])

/** How Inkdrop splits a query: an optional `-`, an optional `word:`, then a quoted phrase or a word. */
const TOKEN = /(-?)(\w+:)?("[^"]*"|'[^']*'|[^\s]+)/g
/** Inkdrop drops search terms made of these characters only. */
const IGNORED_TERM = /^[-[\]/{}()*+?.\\^$|&%#=]+$/
const PHRASE = /^(["']).+\1$/

/**
 * Limits the search terms in a query to note titles. A `title:` qualifier applies
 * to the one word or phrase after it, so each term gets its own: `foo -"bar baz" tag:x`
 * becomes `title:foo -title:"bar baz" tag:x`. Qualifiers, including `body:`, stay as
 * they are.
 */
export function limitToTitles(query: string): string {
  return query.replace(TOKEN, (token, minus: string, prefix: string | undefined, term: string) => {
    if (prefix) {
      if (QUALIFIERS.has(prefix.slice(0, -1))) return token
      // The prefix is part of the term, so it goes inside the quotes of a phrase.
      const quote = PHRASE.exec(term)?.[1]
      if (!quote) return `${minus}title:${prefix}${term}`
      const text = term.slice(1, -1).replace(/^ +/, '')
      return `${minus}title:${quote}${prefix}${text}${quote}`
    }
    // Inkdrop searches for `--word` with its dashes instead of excluding `-word`.
    const exclude = minus !== '' && !token.startsWith('--')
    if (IGNORED_TERM.test(exclude ? term : token)) return token
    return exclude ? `-title:${term}` : `title:${token}`
  })
}
