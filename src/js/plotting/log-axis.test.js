/**
 * Copyright (c) 2026 Apurva Nakade. All rights reserved.
 * Released under Apache 2.0 license as described in the file LICENSE.
 * Authors: Apurva Nakade
 */

import test from 'node:test'
import assert from 'node:assert/strict'
import { loadVM } from '../../../scripts/load-vm.mjs'

const VM = loadVM()
const { logAxis, powerOfTen } = VM.plotting

test('powerOfTen writes the exponent in superscript digits', () => {
  assert.equal(powerOfTen(0.001), '10⁻³')
  assert.equal(powerOfTen(1), '10⁰')
  assert.equal(powerOfTen(1e12), '10¹²')
  assert.equal(powerOfTen(1e-10), '10⁻¹⁰')
  // Not a power of ten: the nearest one.
  assert.equal(powerOfTen(3000), '10³')
})

test('logAxis ticks every power of ten in the domain, bounds included', () => {
  const axis = logAxis(1, 1000)
  assert.equal(axis.type, 'log')
  assert.deepEqual(axis.domain, [1, 1000])
  // 10 ** k is exact for these k; the slack keeps the tick at each bound.
  assert.deepEqual(axis.ticks, [1, 10, 100, 1000])
  assert.equal(axis.tickFormat, powerOfTen)
})

test('logAxis leaves out powers of ten outside the domain', () => {
  assert.deepEqual(logAxis(3, 5000).ticks, [10, 100, 1000])
  assert.deepEqual(logAxis(2, 9).ticks, [])
})

test('negative exponents come out in order', () => {
  const ticks = logAxis(1e-3, 1).ticks
  assert.equal(ticks.length, 4)
  const expected = [1e-3, 1e-2, 1e-1, 1]
  for (let i = 0; i < 4; i++) assert.ok(Math.abs(ticks[i] / expected[i] - 1) < 1e-12)
})

test('every ticks only the exponents that are its multiples', () => {
  // -8, -6, -4, -2, 0: a negative exponent's remainder is -0, which counts.
  const exponents = logAxis(1e-8, 1, {every: 2}).ticks.map(t => Math.round(Math.log10(t)))
  assert.deepEqual(exponents, [-8, -6, -4, -2, 0])
  // The multiples of 4 in [1, 24], not every fourth from the low end.
  assert.deepEqual(logAxis(10, 1e24, {every: 4}).ticks.map(t => Math.round(Math.log10(t))), [4, 8, 12, 16, 20, 24])
})

test('pad widens the domain and ticks the widened one', () => {
  const axis = logAxis(1, 80, {pad: 1.25})
  assert.deepEqual(axis.domain, [0.8, 100])
  assert.deepEqual(axis.ticks, [1, 10, 100])
})

test('scale options are laid over the result; every and pad are not passed on', () => {
  const axis = logAxis(1, 100, {label: 'n', tickFormat: '~s', every: 2, pad: 1})
  assert.equal(axis.label, 'n')
  assert.equal(axis.tickFormat, '~s')
  assert.equal('every' in axis, false)
  assert.equal('pad' in axis, false)
})

test('a non-positive bound gives no ticks rather than a runaway loop', () => {
  assert.deepEqual(logAxis(0, 100).ticks, [])
  assert.deepEqual(logAxis(-1, 100).ticks, [])
})
