import type { Environment, IInkdropPlugin } from '@inkdropapp/types'

import { SOURCE_ID, TelescopeSourceNotes } from './notes-source'

class InkdropPlugin implements IInkdropPlugin {
  private disposable: { dispose(): void } | null = null

  activate(env: Environment) {
    env.telescope.registerSource(new TelescopeSourceNotes(env))

    this.disposable = env.commands.add(document.body, {
      'telescope-notes:show': {
        displayName: 'Search Notes',
        description: 'Search notes with full-text search in Telescope',
        didDispatch: () => {
          // Like the built-in notebook and tag finders, stay within the open workspace.
          const { sidebar } = env.store.getState()
          env.commands.dispatch(document.body, 'core:show-telescope', {
            scopedSourceId: SOURCE_ID,
            scopedWorkspaceId: sidebar?.workspace?.bookId || null,
            cancelBehavior: 'close'
          })
        }
      }
    })
  }

  deactivate(env: Environment) {
    env.telescope.unregisterSource(SOURCE_ID)
    this.disposable?.dispose()
    this.disposable = null
  }
}

export default new InkdropPlugin()
