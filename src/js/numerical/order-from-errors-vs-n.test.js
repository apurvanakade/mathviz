/**
 * Copyright (c) 2026 Apurva Nakade. All rights reserved.
 * Released under Apache 2.0 license as described in the file LICENSE.
 * Authors: Apurva Nakade
 */

import test from 'node:test'
import assert from 'node:assert/strict'
import { loadVM } from '../../../scripts/load-vm.mjs'

const VM = loadVM()
const { orderFromErrorsVsN } = VM.numerical

function rowsOf(maxN, errorAt) {
  const rows = []
  for (let n = 1; n <= maxN; n++) rows.push({ n, error: errorAt(n) })
  return rows
}

test('orderFromErrorsVsN recovers the order of an error that falls like n^-p', () => {
  const { order, exact, exactFromN, points } = orderFromErrorsVsN(rowsOf(40, n => 3 / n ** 2), 1, 'error')
  assert.ok(Math.abs(order - 2) < 1e-10, `order ${order}`)
  assert.equal(exact, false)
  assert.equal(exactFromN, null)
  assert.equal(points.length, 40)
})

test('orderFromErrorsVsN fits only the second half of the run', () => {
  // Pre-asymptotic for n < 20, order 1 after: a fit over every n would be off.
  const { order, fit } = orderFromErrorsVsN(rowsOf(40, n => (n < 20 ? 1 / n ** 5 : 1e-6 / n)), 1, 'error')
  assert.ok(Math.abs(order - 1) < 1e-10, `order ${order}`)
  assert.equal(fit.xlo, Math.log10(20))
})

test('orderFromErrorsVsN reports a method exact on the problem as exact, with no fit', () => {
  const { exact, exactFromN, fit, order, points } = orderFromErrorsVsN(rowsOf(10, () => 1e-16), 1, 'error')
  assert.equal(exact, true)
  assert.equal(exactFromN, 1)
  assert.equal(fit, null)
  assert.ok(Number.isNaN(order))
  assert.equal(points.length, 0)
})

test('orderFromErrorsVsN scales the rounding floor with the reference and reports exact from n', () => {
  // 1e-9 is above the floor for reference 1 but below it for reference 1e4.
  const errorAt = n => (n < 5 ? 1 / n : 1e-9)
  assert.equal(orderFromErrorsVsN(rowsOf(10, errorAt), 1, 'error').exactFromN, null)
  const { exact, exactFromN, points } = orderFromErrorsVsN(rowsOf(10, errorAt), 1e4, 'error')
  assert.equal(exact, false)
  assert.equal(exactFromN, 5)
  assert.equal(points.length, 4)
})

test('orderFromErrorsVsN skips non-finite errors and reads the error under errorKey', () => {
  const rows = []
  for (let n = 1; n <= 20; n++) rows.push({ n, other: n === 3 ? NaN : 1 / n })
  const { points, order } = orderFromErrorsVsN(rows, 1, 'other')
  assert.equal(points.length, 19)
  assert.ok(Math.abs(order - 1) < 1e-10, `order ${order}`)
  assert.equal(orderFromErrorsVsN(rowsOf(5, () => Infinity), 1, 'error').exact, false)
})

test('orderFromErrorsVsN takes the absolute value of a signed error', () => {
  const { order, exact } = orderFromErrorsVsN(rowsOf(40, n => -2 / n ** 3), 1, 'error')
  assert.equal(exact, false)
  assert.ok(Math.abs(order - 3) < 1e-10, `order ${order}`)
})

test('orderFromErrorsVsN skips rows whose n is not positive', () => {
  const rows = [{ n: 0, e: 1 }, { n: -1, e: 1 }, { n: 1, e: 1 }, { n: 2, e: 0.25 }, { n: 4, e: 0.0625 }]
  const result = VM.numerical.orderFromErrorsVsN(rows, 0, 'e')
  assert.equal(result.points.length, 3)
  for (const p of result.points) assert.ok(Number.isFinite(p.x))
})

test('orderFromErrorsVsN with opts.from fits every n from there on', () => {
  // Order 1 from n = 10 on, something else before. The default tail starts
  // at n = 20; from: 10 starts at 10, and from: 0 takes every point.
  const rows = rowsOf(40, n => (n < 10 ? 1 / n ** 3 : 1e-3 / n))
  const from10 = orderFromErrorsVsN(rows, 0, 'error', { from: 10 })
  assert.ok(Math.abs(from10.order - 1) < 1e-10, `order ${from10.order}`)
  assert.equal(from10.fit.xlo, Math.log10(10))
  assert.equal(from10.fit.xhi, Math.log10(40))
  assert.equal(orderFromErrorsVsN(rows, 0, 'error').fit.xlo, Math.log10(20))
  const all = orderFromErrorsVsN(rows, 0, 'error', { from: 0 })
  assert.equal(all.fit.xlo, 0)
  assert.ok(all.order > 1.1, `order ${all.order}`)
  // The points returned don't depend on it.
  assert.equal(from10.points.length, 40)
})
