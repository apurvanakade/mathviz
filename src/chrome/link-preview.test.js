/**
 * Copyright (c) 2026 Apurva Nakade. All rights reserved.
 * Released under Apache 2.0 license as described in the file LICENSE.
 * Authors: Apurva Nakade
 */

import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

// link-preview.js is one of mathviz's opt-in chrome scripts (see
// mathviz.lua), loaded the way a <script> tag would: an IIFE evaluated in
// global scope. With no document it defines its pure helpers and stops;
// the card itself is checked in a browser (scripts/check-layout.mjs).
globalThis.window = globalThis
delete globalThis.document
const here = path.dirname(fileURLToPath(import.meta.url))
;(0, eval)(fs.readFileSync(path.join(here, 'link-preview.js'), 'utf8'))
const { isPagePath, previewTarget } = globalThis.VM.chrome.linkPreview

const here_ = 'https://example.com/site/notes/intro.html'

test('isPagePath takes folders, .html and extensionless names, and no other file', () => {
  assert.equal(isPagePath('/site/'), true)
  assert.equal(isPagePath('/site/page.html'), true)
  assert.equal(isPagePath('/site/page.HTM'), true)
  assert.equal(isPagePath('/site/page'), true)
  assert.equal(isPagePath('/site/v1.2/'), true)
  assert.equal(isPagePath('/site/notes.pdf'), false)
  assert.equal(isPagePath('/site/figure.png'), false)
  assert.equal(isPagePath('/site/data.tar.gz'), false)
})

test('previewTarget resolves a relative link to the page to fetch', () => {
  assert.deepEqual(previewTarget('other.html', here_), { page: 'https://example.com/site/notes/other.html', fragment: '', samePage: false })
  assert.deepEqual(previewTarget('../apps/', here_), { page: 'https://example.com/site/apps/', fragment: '', samePage: false })
})

test('previewTarget splits off the fragment, decoded, and keeps the query', () => {
  assert.deepEqual(previewTarget('other.html?x=1#sec-a', here_), { page: 'https://example.com/site/notes/other.html?x=1', fragment: 'sec-a', samePage: false })
  assert.equal(previewTarget('other.html#th%C3%A9or%C3%A8me', here_).fragment, 'théorème')
  // A malformed escape is kept as written.
  assert.equal(previewTarget('other.html#100%', here_).fragment, '100%')
})

test('previewTarget is null for a link to this same page with no fragment', () => {
  assert.equal(previewTarget('intro.html', here_), null)
  assert.equal(previewTarget('intro.html?embed=1', here_), null)
  assert.equal(previewTarget('#', here_), null)
  // A folder and its index.html are one page.
  assert.equal(previewTarget('./', 'https://example.com/site/index.html'), null)
})

test('previewTarget marks a link to a place on this same page', () => {
  assert.deepEqual(previewTarget('#section', here_), { page: here_, fragment: 'section', samePage: true })
  // Without this page's query: the same HTML, fetched once whatever the inputs.
  assert.deepEqual(previewTarget('intro.html?embed=1#x', here_), { page: here_, fragment: 'x', samePage: true })
  assert.equal(previewTarget('#b', 'https://example.com/site/page.html?x=1#a').page, 'https://example.com/site/page.html')
  // A folder and its index.html are one page.
  assert.equal(previewTarget('index.html#top', 'https://example.com/site/').samePage, true)
  // The page's own fragment and query don't make it another page.
  assert.equal(previewTarget('#b', 'https://example.com/site/page.html?x=1#a').samePage, true)
})

test('previewTarget is null for another origin, another scheme, a file and a malformed address', () => {
  assert.equal(previewTarget('https://other.example/page.html', here_), null)
  assert.equal(previewTarget('http://example.com/site/page.html', here_), null)
  assert.equal(previewTarget('mailto:someone@example.com', here_), null)
  assert.equal(previewTarget('javascript:void(0)', here_), null)
  assert.equal(previewTarget('notes.pdf', here_), null)
  assert.equal(previewTarget('https://exa mple.com/', here_), null)
})

// The filter loads it only for `link-preview`, as a script and a stylesheet.
test('mathviz.lua loads the link preview only when link-preview is on', () => {
  const lua = fs.readFileSync(path.join(here, '..', '..', '_extensions', 'mathviz', 'mathviz.lua'), 'utf8')
  const block = lua.match(/if enabled\(opts, "link-preview"\) then([\s\S]*?)\n  end/)
  assert.ok(block, 'no `if enabled(opts, "link-preview")` block in mathviz.lua')
  assert.match(block[1], /chrome\("link-preview"\)/)
  assert.equal(lua.split('chrome("link-preview")').length - 1, 1, 'the link preview is loaded from one place')
})

// A site may load the extension without mathviz.css (css: false) and so
// without the tokens: every color in the card needs a fallback.
test('every --vm-* color in link-preview.css has a fallback', () => {
  const css = fs.readFileSync(path.join(here, 'link-preview.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')
  const bare = css.match(/var\(--vm-[a-z-]+\)/g) || []
  assert.deepEqual(bare, [])
})
