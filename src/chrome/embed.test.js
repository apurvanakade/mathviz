/**
 * Copyright (c) 2026 Apurva Nakade. All rights reserved.
 * Released under Apache 2.0 license as described in the file LICENSE.
 * Authors: Apurva Nakade
 */

import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import vm from 'node:vm'
import { fileURLToPath } from 'node:url'

// embed.js is a synchronous <head> script: an IIFE that reads location and
// writes to document and window. Each test runs the real file in a fresh
// context holding stubs of just what it touches, then fires the events a
// browser would. `quarto` stands in for a site with Quarto's light/dark
// theme pair: the alternate stylesheet (with the scheme it carries) and
// toggleColorMode, which records what it was called with.
const source = fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), 'embed.js'), 'utf8')

function load(search, { quarto = 'dark', framed = true } = {}) {
  const classes = new Set()
  const listeners = { document: {}, window: {} }
  const calls = { toggle: [], posted: [], resized: 0 }
  const document = {
    readyState: 'loading',
    documentElement: {
      classList: {
        add: name => classes.add(name),
        toggle: (name, on) => (on ? classes.add(name) : classes.delete(name))
      }
    },
    addEventListener: (type, fn) => (listeners.document[type] ??= []).push(fn),
    getElementById: () => null,
    querySelectorAll: () => [],
    querySelector: selector =>
      quarto && selector === 'link#quarto-bootstrap.quarto-color-alternate'
        ? { getAttribute: () => quarto }
        : null
  }
  const window = {
    addEventListener: (type, fn) => (listeners.window[type] ??= []).push(fn),
    dispatchEvent: () => { calls.resized += 1 }
  }
  window.parent = framed ? { postMessage: (data, origin) => calls.posted.push({ data, origin }) } : window
  const context = {
    window, document, URLSearchParams, URL, Event: class {},
    location: { search, href: 'https://example.com/apps/a/' + search, origin: 'https://example.com' },
    history: { replaceState: () => {} }
  }
  if (quarto) context.toggleColorMode = alternate => calls.toggle.push(alternate)
  vm.runInNewContext(source, context)
  const fire = (target, type, event) => { for (const fn of listeners[target][type] ?? []) fn(event) }
  return {
    classes, calls,
    ready: () => { document.readyState = 'interactive'; fire('document', 'DOMContentLoaded') },
    message: data => fire('window', 'message', { data })
  }
}

test('without embed in the URL the script does nothing, theme or not', () => {
  const page = load('?theme=dark')
  page.ready()
  assert.equal(page.classes.size, 0)
  assert.deepEqual(page.calls, { toggle: [], posted: [], resized: 0 })
})

test('theme=dark sets html.vm-dark before the DOM exists, and Quarto\'s switch once it does', () => {
  const page = load('?embed=1&theme=dark')
  assert.ok(page.classes.has('vm-embed'))
  assert.ok(page.classes.has('vm-dark'))
  assert.deepEqual(page.calls.toggle, [])
  page.ready()
  assert.deepEqual(page.calls.toggle, [true])
})

test('theme=light switches Quarto to its primary sheet when the alternate one is dark', () => {
  const page = load('?embed=1&theme=light')
  page.ready()
  assert.ok(!page.classes.has('vm-dark'))
  assert.deepEqual(page.calls.toggle, [false])
})

test('on a site that lists its dark theme first, dark is the primary sheet', () => {
  const page = load('?embed=1&theme=dark', { quarto: 'light' })
  page.ready()
  assert.deepEqual(page.calls.toggle, [false])
})

test('with no theme, the site\'s own scheme is left alone', () => {
  const page = load('?embed=1')
  page.ready()
  assert.ok(!page.classes.has('vm-dark'))
  assert.deepEqual(page.calls.toggle, [])
})

test('an unknown theme is ignored', () => {
  const page = load('?embed=1&theme=sepia')
  page.ready()
  page.message({ mathviz: { theme: 'blue' } })
  page.message({ mathviz: {} })
  page.message('not an object')
  page.message(null)
  assert.ok(!page.classes.has('vm-dark'))
  assert.deepEqual(page.calls.toggle, [])
})

test('a message switches the scheme, and back', () => {
  const page = load('?embed=1')
  page.ready()
  page.message({ mathviz: { theme: 'dark' } })
  assert.ok(page.classes.has('vm-dark'))
  page.message({ mathviz: { theme: 'light' } })
  assert.ok(!page.classes.has('vm-dark'))
  assert.deepEqual(page.calls.toggle, [true, false])
  assert.equal(page.calls.resized, 2)
})

test('a message that arrives before the DOM exists is applied once it does', () => {
  const page = load('?embed=1&theme=light')
  page.message({ mathviz: { theme: 'dark' } })
  assert.ok(page.classes.has('vm-dark'))
  assert.deepEqual(page.calls.toggle, [])
  page.ready()
  assert.deepEqual(page.calls.toggle, [true])
})

test('a site with one theme gets html.vm-dark alone', () => {
  const page = load('?embed=1&theme=dark', { quarto: null })
  page.ready()
  assert.ok(page.classes.has('vm-dark'))
  assert.deepEqual(page.calls.toggle, [])
})

test('a framed page tells its parent it is ready; a page opened directly tells no one', () => {
  const framed = load('?embed=1')
  assert.deepEqual(framed.calls.posted, [])
  framed.ready()
  assert.deepEqual(JSON.parse(JSON.stringify(framed.calls.posted)), [{ data: { mathviz: { embed: 'ready' } }, origin: '*' }])
  const direct = load('?embed=1', { framed: false })
  direct.ready()
  assert.deepEqual(direct.calls.posted, [])
})
