import assert from 'node:assert/strict'

const baseUrl = new URL(process.argv[2] ?? 'http://127.0.0.1:3000')

for (const [source, destination] of [
  ['/presentation', '/articles'],
  ['/contact', '/'],
]) {
  const url = new URL(`${source}?ref=legacy`, baseUrl)
  const response = await fetch(url, { redirect: 'manual' })
  assert.equal(response.status, 308, source)
  const location = response.headers.get('location')
  assert.ok(location, `${source}: missing Location header`)
  assert.equal(new URL(location, url).href, new URL(`${destination}?ref=legacy`, baseUrl).href)
  console.log(`${source}: 308 → ${location}`)
}

for (const path of ['/does-not-exist', '/background/does-not-exist']) {
  const response = await fetch(new URL(path, baseUrl))
  assert.equal(response.status, 404, path)
  const html = await response.text()
  assert.match(html, /<header[\s>]/, path)
  assert.match(html, /<footer[\s>]/, path)
  assert.match(html, /<a\b[^>]*\bhref="\/"[^>]*>Back to home<\/a>/, path)
  console.log(`${path}: 404 with navigation`)
}

const detail = await fetch(new URL('/background/programming_mentor_2', baseUrl))
assert.equal(detail.status, 200)
assert.equal((await detail.text()).match(/<main[\s>]/g)?.length, 1)
console.log('/background/programming_mentor_2: 200 with one main landmark')

const { canonicalUrl, publishedPagePaths } = await import('../src/lib/siteSeo')
const sitemapResponse = await fetch(new URL('/sitemap.xml', baseUrl))
assert.equal(sitemapResponse.status, 200)
assert.match(sitemapResponse.headers.get('content-type') ?? '', /application\/xml/)
const sitemap = await sitemapResponse.text()
const locations = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => match[1])
assert.deepEqual(locations, publishedPagePaths.map(canonicalUrl))

for (const path of publishedPagePaths) {
  const response = await fetch(new URL(path, baseUrl))
  assert.equal(response.status, 200, path)
  assert.ok(!response.headers.get('x-robots-tag')?.includes('noindex'), path)
  const html = await response.text()
  assert.equal(html.match(/<title>/g)?.length, 1, path)
  assert.ok(!html.includes('<title>Yugo&#x27;s Site</title>'), path)
  assert.equal(html.match(/<meta\b[^>]*name="description"/g)?.length, 1, path)
  assert.equal(html.match(/<link\b[^>]*rel="canonical"/g)?.length, 1, path)
  assert.ok(html.includes(`href="${canonicalUrl(path)}"`), path)
  assert.ok(!/<meta\b[^>]*name="robots"[^>]*content="[^"]*noindex/.test(html), path)
  console.log(`${path}: 200 with title, description and canonical`)
}

const robots = await fetch(new URL('/robots.txt', baseUrl))
assert.equal(robots.status, 200)
assert.ok((await robots.text()).split('\n').includes(`Sitemap: ${canonicalUrl('/sitemap.xml')}`))
console.log('/sitemap.xml and /robots.txt: published page discovery verified')

const worksHtml = await (await fetch(new URL('/works', baseUrl))).text()
assert.ok(worksHtml.includes('href="/works/swinwin"'))
assert.match(worksHtml, /<a\b[^>]*href="\/works\/trev"[^>]*>About trev<\/a>/)
assert.ok(worksHtml.includes('href="https://github.com/yugo-ibuki/trev"'))
assert.ok(worksHtml.includes('src="/assets/trev.svg"'))
const swinwinHtml = await (await fetch(new URL('/works/swinwin', baseUrl))).text()
assert.match(swinwinHtml, /<h1\b[^>]*>swinwin<\/h1>/)
assert.ok(swinwinHtml.includes('Design and implementation'))
assert.ok(swinwinHtml.includes('href="https://github.com/yugo-ibuki/swinwin"'))
assert.ok(swinwinHtml.includes('src="/assets/swinwin.png"'))
console.log('/works/swinwin: project content and links rendered in HTML')

const trevHtml = await (await fetch(new URL('/works/trev', baseUrl))).text()
assert.match(trevHtml, /<h1\b[^>]*>trev<\/h1>/)
assert.ok(trevHtml.includes('cargo install --path . --locked'))
assert.ok(trevHtml.includes('href="https://github.com/yugo-ibuki/trev"'))
assert.ok(trevHtml.includes('src="/assets/trev.svg"'))
console.log('/works/trev: project content and links rendered in HTML')

const homeHtml = await (await fetch(new URL('/', baseUrl))).text()
assert.ok(homeHtml.includes('href="/works/swinwin"'))
assert.ok(homeHtml.includes('href="/background/programming_mentor_2"'))
console.log('/: profile links to project and mentoring detail pages')

const llmResponse = await fetch(new URL('/llm.txt', baseUrl))
assert.equal(llmResponse.status, 200)
const llmText = await llmResponse.text()
assert.ok(llmText.includes('TanStack Start'))
assert.ok(llmText.includes('/works/swinwin'))
assert.ok(llmText.includes('/works/trev'))
assert.ok(llmText.includes('/background/programming_mentor_2'))
assert.ok(!llmText.includes('Next.js'))
assert.ok(!llmText.includes('/contact'))
console.log('/llm.txt: current framework and representative pages verified')
