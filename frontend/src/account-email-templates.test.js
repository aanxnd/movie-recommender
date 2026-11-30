import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { JSDOM } from 'jsdom'

const root = new URL('../../supabase/templates/', import.meta.url)
const subjects = JSON.parse(await readFile(new URL('subjects.json', root), 'utf8'))
for (const [name, variable] of [['confirmation', 'Token'], ['recovery', 'ConfirmationURL'],
  ['email-change', 'ConfirmationURL'], ['reauthentication', 'Token']]) {
  test('branded ' + name + ' preserves exact native variables and has no tracking or script', async () => {
    const html = await readFile(new URL(name + '.html', root), 'utf8')
    assert.deepEqual([...html.matchAll(/{{\s*\.([A-Za-z]+)\s*}}/g)].map(m => m[1]), [variable])
    assert.match(subjects[name], /Movelle/); assert.doesNotMatch(subjects[name], /[\r\n]|{{/)
    const dom = new JSDOM(html), doc = dom.window.document
    try {
      assert.equal(doc.documentElement.lang, 'en')
      assert.equal(doc.querySelectorAll('h1').length, 1)
      assert.ok(doc.querySelector('meta[name=viewport]'))
      assert.ok(doc.querySelector('main').textContent.includes('MOVELLE'))
      assert.equal(doc.querySelectorAll('script,img,iframe,form,input,link,video,object').length, 0)
      assert.doesNotMatch(html, /on(?:click|load|error)=|TokenHash|\.Data|\.Email|service_role|access_token|refresh_token/)
      const links = [...doc.querySelectorAll('a')]
      assert.equal(links.length, variable === 'Token' ? 0 : 1)
      if (links.length) {
        assert.equal(links[0].getAttribute('href'), '{{ .ConfirmationURL }}')
        assert.ok(links[0].textContent.length > 10)
      } else assert.doesNotMatch(html, /href=|src=|ConfirmationURL/)
      if (name === 'recovery') assert.match(doc.body.textContent, /authenticator is still required/)
      if (name === 'email-change') assert.match(doc.body.textContent, /both your current and new inboxes/)
      if (name === 'reauthentication') assert.match(doc.body.textContent, /does not replace your enrolled MFA/)
    } finally { dom.window.close() }
  })
}

test('unexposed magic-link/invite flows have no new candidate templates', async () => {
  assert.equal(Object.hasOwn(subjects, 'magic-link'), false)
  assert.equal(Object.hasOwn(subjects, 'invite'), false)
})
