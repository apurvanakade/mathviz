/**
 * Copyright (c) 2026 Apurva Nakade. All rights reserved.
 * Released under Apache 2.0 license as described in the file LICENSE.
 * Authors: Apurva Nakade
 */

import test from 'node:test'
import assert from 'node:assert/strict'
import { loadVM } from '../../../scripts/load-vm.mjs'

const VM = loadVM()
const { staticFigure } = VM.ui

// Just enough DOM for staticFigure and the staticKey it calls.
const make = (tag, ns) => {
  const el = {tag, ns, className: '', textContent: '', attrs: {}, children: []}
  el.setAttribute = (name, value) => { el.attrs[name] = value }
  el.append = (...nodes) => el.children.push(...nodes)
  return el
}
globalThis.document.createElement = tag => make(tag)
globalThis.document.createElementNS = (ns, tag) => make(tag, ns)

const chart = () => make('svg')

test('a chart alone is wrapped with nothing around it', () => {
  const c = chart()
  const figure = staticFigure(c)
  assert.equal(figure.tag, 'div')
  assert.equal(figure.className, 'vm-static-figure')
  assert.deepEqual(figure.children, [c])
})

test('title above, chart, key below, in that order', () => {
  const c = chart()
  const figure = staticFigure(c, {title: 'Error against n', key: [{label: 'estimate', stroke: 'red'}]})
  assert.equal(figure.children.length, 3)
  const [title, middle, key] = figure.children
  assert.equal(title.className, 'vm-static-figure-title')
  assert.equal(title.textContent, 'Error against n')
  assert.equal(middle, c)
  assert.equal(key.className, 'vm-static-key')
  assert.equal(key.children.length, 1)
})

test('an empty title or key adds nothing', () => {
  const c = chart()
  assert.deepEqual(staticFigure(c, {title: '', key: []}).children, [c])
  assert.deepEqual(staticFigure(c, {title: undefined, key: undefined}).children, [c])
})

test('an array of charts goes in one row, in order', () => {
  const a = chart(), b = chart()
  const figure = staticFigure([a, b], {key: [{label: 'x'}]})
  const [row, key] = figure.children
  assert.equal(row.className, 'vm-static-figure-row')
  assert.deepEqual(row.children, [a, b])
  assert.equal(key.className, 'vm-static-key')
})

test('swatchWidth reaches the key', () => {
  const figure = staticFigure(chart(), {key: [{label: 'x'}], swatchWidth: 40})
  const swatch = figure.children[1].children[0].children[0]
  assert.equal(swatch.attrs.width, '40')
})
