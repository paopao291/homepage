import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { test } from 'node:test'

const read = path => readFileSync(path, 'utf8')
const prod = JSON.parse(read('wrangler.jsonc'))
const stage = JSON.parse(read('wrangler.staging.jsonc'))
const dev = JSON.parse(read('wrangler.notes.jsonc'))
const files = dir => readdirSync(dir, { recursive: true }).filter(path => /\.(js|html|css)$/.test(path))

test('production stays static with no developer tools or API', () => {
  assert.equal(prod.name, 'wii-portfolio')
  assert.equal(prod.assets.directory, './dist')
  assert.ok(!prod.main && !prod.durable_objects && !prod.secrets)
  assert.ok(files('dist').length > 0)
  for (const file of files('dist')) {
    assert.doesNotMatch(file, /^(notes\/)|store-notes|composer-/)
    assert.ok(!/dev-notes|__DEV_NOTES__|\/api\/notes|開発メモ|NOTES_KEY|modern-screenshot/.test(read('dist/' + file)), file)
  }
})

test('staging has its own site and the same notes API as local development', () => {
  assert.equal(stage.name, 'wii-portfolio-staging')
  assert.equal(stage.account_id, prod.account_id)
  assert.notEqual(stage.name, dev.name)
  assert.equal(stage.assets.directory, './dist-staging')
  assert.equal(stage.main, dev.main)
  for (const key of ['durable_objects', 'secrets', 'migrations']) assert.deepEqual(stage[key], dev[key])
  assert.match(read('dist-staging/_headers'), /X-Robots-Tag: noindex/)
  assert.match(read('dist-staging/notes/index.html'), /開発メモ/)
  const site = files('dist-staging').map(file => read('dist-staging/' + file)).join('\n')
  assert.ok(site.includes('/api/notes') && site.includes('dev-notes.enabled'))
  assert.ok(!site.includes('NOTES_KEY'))
})

test('Wii button and old store paths target the separate store in the same environment', () => {
  for (const [dir, worker] of [['dist', 'pigment-store'], ['dist-staging', 'pigment-store-staging']]) {
    const url = 'https://' + worker + '.pigmentarchives26.workers.dev/'
    const js = files(dir).filter(file => file.endsWith('.js')).map(file => read(dir + '/' + file)).join('\n')
    assert.ok(js.includes(url))
    assert.ok(!files(dir).some(file => file.startsWith('store/')))
    const redirects = read(dir + '/_redirects').trim().split('\n')
    for (const path of ['/store', '/store/', '/store/index.html']) {
      assert.ok(redirects.includes(path + ' ' + url + ' 302'))
    }
  }
})
