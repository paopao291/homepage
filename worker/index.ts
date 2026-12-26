import { handleNotes } from '../dev-notes/worker'
export { DevNotes } from '../dev-notes/worker'

export default {
  async fetch(request, env) {
    return await handleNotes(request, env, 'homepage') ?? env.ASSETS.fetch(request)
  },
} satisfies ExportedHandler<Env>
