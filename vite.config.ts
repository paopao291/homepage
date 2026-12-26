import { defineConfig, type Plugin, type PluginOption } from 'vite'

const storePaths = ['/store', '/store/', '/store/index.html']

function storeRedirects(store: string, staging: boolean): Plugin {
  return {
    name: 'store-redirects',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const path = req.url?.split('?')[0]
        if (!path || !storePaths.includes(path)) return next()
        res.writeHead(302, { Location: store })
        res.end()
      })
    },
    generateBundle() {
      this.emitFile({
        type: 'asset', fileName: '_redirects',
        source: storePaths.map(path => `${path} ${store} 302\n`).join(''),
      })
      if (staging) this.emitFile({
        type: 'asset', fileName: '_headers', source: '/*\n  X-Robots-Tag: noindex, nofollow\n',
      })
    },
  }
}

export default defineConfig(async ({ command, isPreview, mode }) => {
  const dev = command === 'serve' && !isPreview
  const staging = command === 'build' && mode === 'staging'
  const store = dev ? 'http://localhost:5174/'
    : staging ? 'https://pigment-store-staging.pigmentarchives26.workers.dev/'
    : 'https://pigment-store.pigmentarchives26.workers.dev/'
  const plugins: PluginOption[] = [storeRedirects(store, staging)]
  if (dev) {
    const { cloudflare } = await import('@cloudflare/vite-plugin')
    plugins.push(cloudflare({ configPath: 'wrangler.notes.jsonc' }))
  }
  return {
    define: { __DEV_NOTES__: JSON.stringify(dev || staging), __STORE_URL__: JSON.stringify(store) },
    build: staging ? {
      outDir: 'dist-staging',
      rolldownOptions: { input: { main: 'index.html', notes: 'notes/index.html' } },
    } : { outDir: 'dist' },
    server: { fs: { deny: ['.env', '.env.*', '*.{crt,pem}', '**/.git/**', '**/.dev.vars*', '**/.wrangler/**'] } },
    plugins,
  }
})
