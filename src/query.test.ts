import { describe, expect, it } from 'vitest'

import { limitToTitles } from './query'

describe('limitToTitles', () => {
  it('leaves an empty query empty', () => {
    expect(limitToTitles('')).toBe('')
  })

  it('limits every word to titles', () => {
    expect(limitToTitles('foo bar')).toBe('title:foo title:bar')
  })

  it('limits excluded words to titles', () => {
    expect(limitToTitles('foo -bar')).toBe('title:foo -title:bar')
  })

  it.each([
    ['"foo bar"', 'title:"foo bar"'],
    ["'foo bar'", "title:'foo bar'"],
    ['-"foo bar"', '-title:"foo bar"'],
    ['\'say "hi"\'', 'title:\'say "hi"\'']
  ])('limits the phrase %s to titles', (query, expected) => {
    expect(limitToTitles(query)).toBe(expected)
  })

  it.each([
    'book:Blog',
    'book:"Desktop App"',
    'bookId:kGlLniaV',
    'tag:JavaScript',
    '-tag:JavaScript',
    'tagId:pQ7xYt2R',
    'status:onHold',
    'pinned:true',
    'title:foo',
    'title:"JavaScript setTimeout"',
    'body:foo',
    '-body:"foo bar"'
  ])('keeps the qualifier %s', qualifier => {
    expect(limitToTitles(`${qualifier} baz`)).toBe(`${qualifier} title:baz`)
  })

  it('limits the words of the example in the docs', () => {
    expect(limitToTitles('-status:dropped title:"Sprint 10.0" debounce')).toBe(
      '-status:dropped title:"Sprint 10.0" title:debounce'
    )
  })

  describe('a prefix that is not a qualifier', () => {
    it.each([
      ['http://example.com', 'title:http://example.com'],
      ['-http://example.com', '-title:http://example.com'],
      ['10:30', 'title:10:30'],
      // Qualifier names are case-sensitive.
      ['Title:foo', 'title:Title:foo']
    ])('keeps %s as one word', (query, expected) => {
      expect(limitToTitles(query)).toBe(expected)
    })

    it.each([
      ['foo:"bar baz"', 'title:"foo:bar baz"'],
      ["foo:'bar baz'", "title:'foo:bar baz'"],
      ['foo:"  bar baz"', 'title:"foo:bar baz"']
    ])('moves into the quotes of the phrase in %s', (query, expected) => {
      expect(limitToTitles(query)).toBe(expected)
    })

    it('stays in front of empty quotes, which are not a phrase', () => {
      expect(limitToTitles('foo:""')).toBe('title:foo:""')
    })
  })

  it('searches for a word with two leading dashes instead of excluding it', () => {
    expect(limitToTitles('--force')).toBe('title:--force')
  })

  it.each([
    ['foo -', 'title:foo -'],
    ['foo --', 'title:foo --'],
    ['foo &', 'title:foo &'],
    ['foo -#', 'title:foo -#']
  ])('leaves the symbols Inkdrop ignores in %s as they are', (query, expected) => {
    expect(limitToTitles(query)).toBe(expected)
  })

  it('limits the words of a phrase that is still being typed', () => {
    expect(limitToTitles('"foo bar')).toBe('title:"foo title:bar')
  })

  it('limits words in any script', () => {
    expect(limitToTitles('über 日本語')).toBe('title:über title:日本語')
  })
})
