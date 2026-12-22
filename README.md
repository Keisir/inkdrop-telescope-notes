# telescope-notes

A [Telescope](https://docs.inkdrop.app/reference/fuzzy-finder-telescope) source for Inkdrop that searches your notes with the app's full-text search.

## Features

- Full-text search over titles, bodies and tags, ranked by relevance, or over titles only
- Supports Inkdrop's [search syntax](https://docs.inkdrop.app/reference/search-and-filter-notes): `book:`, `tag:`, `status:`, `title:`, `body:`, `"text with spaces"` and `-` to exclude
- Each result shows the matched part of the body, its notebook, and highlights the matched title
- Notes with a status (Active, On hold, Completed, Dropped) show the same status icon as in the note list
- Opens the note with the first match selected
- An empty query lists recently updated notes
- Notes whose title matches also show up in the regular (unscoped) Telescope search; this can be turned off

## How to install

```sh
ipm install telescope-notes
```

## How to use

- Run **Navigate > Search Notes...**, or the `telescope-notes:show` command
- Or, in Telescope, type `n` followed by a space (or `notes` followed by a space) to switch to the Notes source

| Key                  | Action                                                  |
| -------------------- | ------------------------------------------------------- |
| `Enter`              | Open the note and select the first match                |
| `Cmd/Ctrl` + `Enter` | Open the note in a new window                           |
| `Shift` + `Enter`    | Run the same search in the note list to see all results |

When a workspace is open, `telescope-notes:show` searches the notes in that workspace only, the same way the built-in notebook and tag finders do.

## Settings

| Setting                 | Default | Description                                                                                                                             |
| ----------------------- | ------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| `searchTitlesOnly`      | `false` | Match search words against note titles only, not against bodies or tag names. Qualifiers such as `book:`, `tag:` and `body:` still work |
| `includeInGlobalSearch` | `true`  | List notes whose title matches in the unscoped Telescope search too                                                                     |
| `jumpToMatch`           | `true`  | Select the first match in the body after opening a note                                                                                 |

With `searchTitlesOnly` on, each search word gets its own `title:` qualifier: `react -hooks "state management"` runs as `title:react -title:hooks title:"state management"`. `Shift` + `Enter` opens the note list with that query, so it searches titles too. Unless the query has a `body:` term, results show when the note was last updated instead of a snippet of the body, and the note opens without selecting a match.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md) for how to build the plugin and run it in Inkdrop.
