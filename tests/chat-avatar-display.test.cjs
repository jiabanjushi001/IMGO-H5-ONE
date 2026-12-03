const { test } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')

const read = name => fs.readFileSync(path.join(__dirname, '..', 'utils', name), 'utf8')
const media = read('media-optimization.js').replace('export { imgoMedia };', '')
const avatars = read('avatar.js').replace(/^import .*$/gm, '').replace(/^export /gm, '')
const api = 'https://api.example.test'
const src = '/storage/image/old/avatar.png'
const info = { displayName: '测试' }

function harness(statuses) {
  let now = 1000
  const requests = []
  const context = vm.createContext({
    URL, Blob, document: {}, window: { httpUrl: api }, Date: { now: () => now },
    uni: { getStorageSync: () => 'Bearer test' },
    async fetch(url, options) {
      requests.push({ url, options })
      const status = statuses.shift()
      return { ok: status === 200, status, blob: async () => new Blob(['image']) }
    },
  })
  vm.runInContext(media + '\n' + avatars +
    '\nglobalThis.avatar = { resolveAvatarDisplayUrl, normalizeAvatarData, getDefaultAvatarUrl }', context)
  return { ...context.avatar, requests, advance: ms => { now += ms } }
}

test('a missing avatar shared by many messages gets one lookup, then retries after expiry', async () => {
  const h = harness([404, 200])
  const resolve = () => h.resolveAvatarDisplayUrl(src, info, { thumbnail: true })
  const result = await Promise.all(Array.from({ length: 15 }, resolve))
  assert.ok(result.every(url => url === h.getDefaultAvatarUrl(info)))
  assert.equal(await resolve(), result[0])
  assert.equal(h.requests.length, 1)
  assert.equal(h.requests[0].url, api + src + '?thumb=avatar')
  assert.deepEqual(Object.keys(h.requests[0].options.headers), ['Authorization'])
  h.advance(61_000)
  const fresh = await resolve()
  assert.match(fresh, /^blob:/)
  assert.equal(h.requests.length, 2)
  URL.revokeObjectURL(fresh)
})

test('a transient authorization failure permits a later success at the original resolution', async () => {
  const h = harness([401, 200])
  assert.equal(await h.resolveAvatarDisplayUrl(src, info), h.getDefaultAvatarUrl(info))
  const original = await h.resolveAvatarDisplayUrl(src, info)
  assert.match(original, /^blob:/)
  assert.deepEqual(h.requests.map(r => r.url), [api + src, api + src])
  URL.revokeObjectURL(original)
})

test('a mapped OSS avatar uses its returned object key directly without requesting the old API path', async () => {
  const h = harness([])
  const direct = 'https://oss.example.test/imgo-migrated/images/2-abc.png'
  const msg = { fromUser: { avatar: src, ossMedia: { avatar: direct } } }
  h.normalizeAvatarData(msg)
  assert.equal(await h.resolveAvatarDisplayUrl(msg.fromUser.avatar, info, { thumbnail: true }), direct)
  assert.equal(h.requests.length, 0)
})
