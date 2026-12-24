/**
 * Copyright (c) 2026 Apurva Nakade. All rights reserved.
 * Released under Apache 2.0 license as described in the file LICENSE.
 * Authors: Apurva Nakade
 */

import test from 'node:test'
import assert from 'node:assert/strict'
import { loadVM } from '../../../scripts/load-vm.mjs'

const VM = loadVM()
const { convergencePlot, powerOfTen } = VM.plotting

// Just enough DOM for the staticFigure and staticKey it calls.
const make = (tag, ns) => {
  const el = {tag, ns, className: '', textContent: '', attrs: {}, children: []}
  el.setAttribute = (name, value) => { el.attrs[name] = value }
  el.append = (...nodes) => el.children.push(...nodes)
  return el
}
globalThis.document.createElement = tag => make(tag)
globalThis.document.createElementNS = (ns, tag) => make(tag, ns)

// Observable Plot, recording what it is asked to draw: each mark is
// {mark, data, options}, and Plot.plot returns an <svg> stand-in carrying
// the options it got.
const mark = name => (data, options) => ({mark: name, data, options})
const Plot = {
  line: mark('line'), dot: mark('dot'), areaY: mark('areaY'), text: mark('text'),
  plot: options => Object.assign(make('svg'), {options})
}

const chartOf = figure => figure.children.find(child => child.tag === 'svg').options
const marksOf = (figure, name) => chartOf(figure).marks.filter(m => m.mark === name)
const keyOf = figure => figure.children.find(child => child.className === 'vm-static-key')
const close = (a, b, message) => assert.ok(Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(b)), `${message ?? ''} ${a} vs ${b}`)

const powerLaw = (order, counts = [10, 100, 1000, 10000]) => counts.map(n => ({n, error: n ** -order}))

test('a curve is a line with dots, on log axes ticked at the powers of ten', () => {
  const figure = convergencePlot(Plot, {
    series: [{label: 'Midpoint', color: 'red', points: powerLaw(2)}],
    x: {domain: [10, 1e4], label: 'Points (N)'}, y: {domain: [1e-9, 1], label: 'error'}
  })
  assert.equal(figure.className, 'vm-static-figure')
  const {x, y, marks, height, marginLeft, marginRight, marginBottom} = chartOf(figure)
  assert.deepEqual([height, marginLeft, marginRight, marginBottom], [300, 50, 44, 40])
  assert.equal(x.type, 'log')
  assert.deepEqual(x.domain, [10, 1e4])
  assert.deepEqual(x.ticks, [10, 100, 1000, 1e4])
  assert.equal(x.tickFormat, powerOfTen)
  assert.equal(x.label, 'Points (N)')
  assert.equal(x.labelAnchor, 'center')
  assert.equal(y.type, 'log')
  assert.deepEqual(y.domain, [1e-9, 1])
  assert.equal(y.ticks.length, 10)
  assert.equal(y.label, 'error')

  assert.deepEqual(marks.map(m => m.mark), ['line', 'dot'])
  const [line, dots] = marks
  assert.deepEqual(line.data, [{x: 10, y: 0.01, lo: undefined, hi: undefined}, {x: 100, y: 1e-4, lo: undefined, hi: undefined},
    {x: 1000, y: 1e-6, lo: undefined, hi: undefined}, {x: 1e4, y: 1e-8, lo: undefined, hi: undefined}])
  assert.deepEqual(line.options, {x: 'x', y: 'y', stroke: 'red', strokeWidth: 2, clip: true})
  // Dots aren't clipped: the ones at n = 10 and 10⁴, on the domain's
  // bounds, are drawn whole.
  assert.deepEqual(dots.options, {x: 'x', y: 'y', fill: 'red', r: 2.5})
  assert.deepEqual(dots.data, line.data)
})

test('a point outside the y domain keeps its line but gets no dot', () => {
  const figure = convergencePlot(Plot, {
    series: [{color: 'red', points: powerLaw(2)}],
    x: {domain: [10, 1e4]}, y: {domain: [1e-6, 1e-2]}
  })
  // 1e-2 and 1e-6 sit on the bounds and are kept; 1e-8 is below the floor.
  assert.equal(marksOf(figure, 'line')[0].data.length, 4)
  assert.deepEqual(marksOf(figure, 'dot')[0].data.map(r => r.x), [10, 100, 1000])
  // A pad widens the domain the dots are kept in.
  const padded = convergencePlot(Plot, {
    series: [{color: 'red', points: powerLaw(2)}],
    x: {domain: [10, 1e4]}, y: {domain: [1e-6, 1e-2], pad: 100}
  })
  assert.deepEqual(marksOf(padded, 'dot')[0].data.map(r => r.x), [10, 100, 1000, 1e4])
})

test('points a log axis cannot show, or outside the given x domain, are left out', () => {
  const points = [
    {n: 5, error: 1}, {n: 10, error: 0.5}, {n: 20, error: 0}, {n: 40, error: NaN},
    {n: 80, error: -0.1}, {n: 0, error: 1}, {n: NaN, error: 1}, {n: 2000, error: 0.01}
  ]
  const given = convergencePlot(Plot, {series: [{color: 'red', points}], x: {domain: [10, 1000]}})
  // n = 10 and n = 80 (a signed error counts by its size) are all that is left.
  assert.deepEqual(marksOf(given, 'dot')[0].data.map(r => [r.x, r.y]), [[10, 0.5], [80, 0.1]])
  // With no domain given, only what has no logarithm goes.
  const auto = convergencePlot(Plot, {series: [{color: 'red', points}]})
  assert.deepEqual(marksOf(auto, 'dot')[0].data.map(r => r.x), [5, 10, 80, 2000])
  // On a linear x axis n = 0 has a place.
  const linear = convergencePlot(Plot, {series: [{color: 'red', points}], x: {type: 'linear'}})
  assert.deepEqual(marksOf(linear, 'dot')[0].data.map(r => r.x), [5, 10, 80, 0, 2000])
})

test('xKey and yKey name the row fields', () => {
  const rows = [{i: 1, residual: -0.5}, {i: 2, residual: 0.25}]
  const figure = convergencePlot(Plot, {series: [{color: 'red', points: rows, xKey: 'i', yKey: 'residual'}], x: {type: 'linear'}})
  assert.deepEqual(marksOf(figure, 'dot')[0].data.map(r => [r.x, r.y]), [[1, 0.5], [2, 0.25]])
})

test('a band is shaded between lo and hi, both held at the y floor', () => {
  const points = [
    {n: 10, error: 0.1, lo: 0, hi: 0},        // a discrete estimator: both quantiles zero
    {n: 100, error: 0.03, lo: 0, hi: 0.05},
    {n: 1000, error: 0.01, lo: 0.004, hi: 0.02},
    {n: 10000, error: 0.003, lo: NaN, hi: 0.005}
  ]
  const figure = convergencePlot(Plot, {
    series: [{label: 'RMS error', color: 'rgb(0, 0, 255)', kind: 'band', points}],
    x: {domain: [10, 1e4]}, y: {domain: [1e-3, 1]}
  })
  assert.deepEqual(chartOf(figure).marks.map(m => m.mark), ['areaY', 'line', 'dot'])
  const [area] = marksOf(figure, 'areaY')
  assert.deepEqual(area.data, [
    {x: 10, lo: 1e-3, hi: 1e-3},
    {x: 100, lo: 1e-3, hi: 0.05},
    {x: 1000, lo: 0.004, hi: 0.02}
  ])
  assert.equal(area.options.fill, VM.plotting.alpha('rgb(0, 0, 255)', 0.15))
  assert.equal(area.options.clip, true)
  // The line and dots keep the fourth point; only its band is missing.
  assert.equal(marksOf(figure, 'line')[0].data.length, 4)
})

test('a dashed series is a thinner dashed line with no dots', () => {
  const figure = convergencePlot(Plot, {series: [{label: 'σ / √N', color: 'black', kind: 'dashed', points: powerLaw(0.5)}]})
  const {marks} = chartOf(figure)
  assert.deepEqual(marks.map(m => m.mark), ['line'])
  assert.deepEqual(marks[0].options, {x: 'x', y: 'y', stroke: 'black', strokeWidth: 1.5, clip: true, strokeDasharray: '6,4'})
})

test('a fit is solid over its fitted range and dashed where it is extended', () => {
  const points = [{n: 10, error: 0.3}, {n: 30, error: 0.02}, {n: 100, error: 1e-4}, {n: 1000, error: 1e-6}, {n: 10000, error: 1e-8}]
  const {fit, order} = VM.numerical.orderFromErrorsVsN(points, 0, 'error', {from: 100})
  close(order, 2)
  const figure = convergencePlot(Plot, {series: [{label: 'Midpoint', color: 'red', kind: 'scatter', points, fit}]})
  const {marks} = chartOf(figure)
  assert.deepEqual(marks.map(m => m.mark), ['dot', 'line', 'line'])
  const [, solid, dashed] = marks
  assert.equal(solid.options.strokeDasharray, undefined)
  assert.deepEqual([solid.options.stroke, solid.options.strokeWidth, solid.options.clip], ['red', 2, true])
  close(solid.data[0].x, 100)
  close(solid.data[0].y, 1e-4)
  close(solid.data[1].x, 10000)
  close(solid.data[1].y, 1e-8)
  // Extended back to the first point, on the fitted law, not through the point.
  assert.equal(dashed.options.strokeDasharray, '6,4')
  close(dashed.data[0].x, 10)
  close(dashed.data[0].y, 1e-2)
  close(dashed.data[1].x, 100)
})

test('a fit that covers every point has no dashed part; fitColor recolors it', () => {
  const points = powerLaw(1)
  const {fit} = VM.numerical.orderFromErrorsVsN(points, 0, 'error', {from: 0})
  const figure = convergencePlot(Plot, {series: [{color: 'red', fitColor: 'gray', kind: 'scatter', points, fit}]})
  const lines = marksOf(figure, 'line')
  assert.equal(lines.length, 1)
  assert.equal(lines[0].options.stroke, 'gray')
})

test('a fit without xlo and xhi is drawn solid across the points; no fit, no line', () => {
  const points = powerLaw(1)
  const across = convergencePlot(Plot, {series: [{color: 'red', kind: 'scatter', points, fit: {slope: -1, intercept: 0}}]})
  const lines = marksOf(across, 'line')
  assert.equal(lines.length, 1)
  close(lines[0].data[0].x, 10)
  close(lines[0].data[1].x, 10000)
  for (const fit of [null, undefined, {slope: NaN, intercept: 0, xlo: 1, xhi: 2}]) {
    assert.equal(marksOf(convergencePlot(Plot, {series: [{color: 'red', kind: 'scatter', points, fit}]}), 'line').length, 0)
  }
  // Nothing to span: no line either.
  assert.equal(marksOf(convergencePlot(Plot, {series: [{color: 'red', kind: 'scatter', points: [], fit: {slope: -1, intercept: 0, xlo: 1, xhi: 2}}]}), 'line').length, 0)
})

test('logPoints takes an order function\'s points, and its fit, as they are', () => {
  // Newton's method on x^2 - 2: the successive errors, order 2.
  const rows = []
  let x = 1
  for (let k = 0; k < 6; k++) {
    const xNext = x - (x * x - 2) / (2 * x)
    rows.push({error: Math.abs(xNext - Math.SQRT2), xNext})
    x = xNext
  }
  const {points, fit} = VM.numerical.orderFromSuccessiveErrors(rows, 'error', 'xNext')
  assert.ok(points.length >= 3 && fit)
  const figure = convergencePlot(Plot, {series: [{color: 'red', kind: 'scatter', logPoints: points, fit}]})
  const dots = marksOf(figure, 'dot')[0].data
  assert.equal(dots.length, points.length)
  for (let k = 0; k < points.length; k++) {
    close(Math.log10(dots[k].x), points[k].x)
    close(Math.log10(dots[k].y), points[k].y)
  }
  // The errors shrink, so xlo is the larger end: the solid part still spans it.
  const solid = marksOf(figure, 'line')[0]
  close(Math.log10(solid.data[0].x), Math.min(fit.xlo, fit.xhi))
  close(Math.log10(solid.data[1].x), Math.max(fit.xlo, fit.xhi))
  close(Math.log10(solid.data[0].y), fit.slope * Math.min(fit.xlo, fit.xhi) + fit.intercept)
})

test('on a linear x axis the fit is in (n, log10 error)', () => {
  // Bisection: the error halves each step.
  const points = []
  for (let n = 0; n <= 20; n++) points.push({n, error: 0.5 ** n})
  const logged = points.map(p => ({x: p.n, y: Math.log10(p.error)}))
  const fit = VM.numerical.linearRegression(logged)
  const figure = convergencePlot(Plot, {series: [{color: 'red', kind: 'scatter', points, fit}], x: {type: 'linear', label: 'n'}})
  const {x, marks} = chartOf(figure)
  assert.equal(x.type, undefined)
  assert.equal(x.domain, undefined)
  assert.equal(x.ticks, undefined)
  assert.equal(x.label, 'n')
  assert.deepEqual(marks.map(m => m.mark), ['dot', 'line'])
  const line = marks[1].data
  assert.deepEqual([line[0].x, line[1].x], [0, 20])
  close(line[0].y, 1)
  close(line[1].y, 0.5 ** 20)
  // The same points given as logPoints: x is n itself there.
  const fromLog = convergencePlot(Plot, {series: [{color: 'red', kind: 'scatter', logPoints: logged, fit}], x: {type: 'linear', domain: [0, 25]}})
  assert.deepEqual(marksOf(fromLog, 'dot')[0].data.map(r => r.x), points.map(p => p.n))
  assert.deepEqual(chartOf(fromLog).x.domain, [0, 25])
})

test('references are drawn first, in the muted color, labelled at the right end', () => {
  const figure = convergencePlot(Plot, {
    series: [{color: 'red', points: powerLaw(0.5)}],
    references: [{label: 'N⁻¹ᐟ²', order: 0.5, at: 3}, {order: 1, at: 1}],
    x: {domain: [10, 1e4]}, y: {domain: [1e-3, 10]}
  })
  const {marks} = chartOf(figure)
  assert.deepEqual(marks.map(m => m.mark), ['line', 'text', 'line', 'line', 'dot'])
  const muted = VM.plotting.colors().muted
  const [guide, label, unlabelled] = marks
  assert.deepEqual(guide.options, {x: 'x', y: 'y', stroke: muted, strokeWidth: 1, strokeDasharray: '2,3', clip: true})
  assert.deepEqual(guide.data[0], {x: 10, y: 3})
  assert.equal(guide.data[1].x, 1e4)
  close(guide.data[1].y, 3 * 1000 ** -0.5)
  assert.deepEqual(label.data, [guide.data[1]])
  assert.equal(label.options.text(), 'N⁻¹ᐟ²')
  assert.deepEqual([label.options.textAnchor, label.options.dx, label.options.fill, label.options.lineAnchor], ['start', 4, muted, undefined])
  close(unlabelled.data[1].y, 1e-3)
})

test('a reference that leaves through the floor or ceiling is labelled where it leaves', () => {
  const figure = convergencePlot(Plot, {
    series: [],
    references: [{label: 'N⁻²', order: 2, at: 1}, {label: 'N', order: -1, at: 1}],
    x: {domain: [10, 1e4]}, y: {domain: [1e-2, 10]}
  })
  const [falling, rising] = marksOf(figure, 'text')
  // 1 * (x / 10)^-2 = 1e-2 at x = 100.
  close(falling.data[0].x, 100)
  assert.equal(falling.data[0].y, 1e-2)
  assert.deepEqual([falling.options.lineAnchor, falling.options.dy], ['bottom', -4])
  // 1 * (x / 10) = 10 at x = 100.
  close(rising.data[0].x, 100)
  assert.equal(rising.data[0].y, 10)
  assert.deepEqual([rising.options.lineAnchor, rising.options.dy], ['top', 4])
})

test('references, their labels and the band floor follow a padded domain', () => {
  const figure = convergencePlot(Plot, {
    series: [{color: 'red', kind: 'band', points: [{n: 10, error: 0.1, lo: 0, hi: 0.2}, {n: 100, error: 0.03, lo: 0.01, hi: 0.05}]}],
    references: [{label: 'N⁻²', order: 2, at: 1}],
    x: {domain: [10, 1e4], pad: 2}, y: {domain: [1e-2, 10], pad: 10}
  })
  const [guide] = marksOf(figure, 'line')
  // It starts at the left end of the drawn x domain, 10 / 2.
  assert.deepEqual(guide.data[0], {x: 5, y: 1})
  assert.equal(guide.data[1].x, 2e4)
  // It leaves through the drawn floor, 1e-3: 1 * (x / 5)^-2 = 1e-3 at x = 5 √1000.
  const [label] = marksOf(figure, 'text')
  close(label.data[0].x, 5 * Math.sqrt(1000))
  close(label.data[0].y, 1e-3)
  // The band is held at that floor too.
  const [area] = marksOf(figure, 'areaY')
  close(area.data[0].lo, 1e-3)
})

test('without domains the axes fit the points, and always show two powers of ten', () => {
  const wide = convergencePlot(Plot, {series: [{color: 'red', points: [{n: 1, error: 0.5}, {n: 200, error: 2e-5}]}]})
  const {x, y} = chartOf(wide)
  assert.ok(x.domain[0] < 1 && x.domain[0] > 0.5 && x.domain[1] > 200 && x.domain[1] < 400, `x ${x.domain}`)
  assert.deepEqual(x.ticks, [1, 10, 100])
  assert.ok(y.domain[0] < 2e-5 && y.domain[1] > 0.5, `y ${y.domain}`)
  // n from 20 to 80 holds no power of ten: the decades around it.
  const narrow = convergencePlot(Plot, {series: [{color: 'red', points: [{n: 20, error: 0.2}, {n: 80, error: 0.1}]}]})
  assert.deepEqual(chartOf(narrow).x.domain, [10, 100])
  assert.deepEqual(chartOf(narrow).y.domain, [0.1, 1])
  // One point on a power of ten.
  const single = convergencePlot(Plot, {series: [{color: 'red', points: [{n: 100, error: 1}]}]})
  assert.deepEqual(chartOf(single).x.domain, [10, 1000])
  assert.deepEqual(chartOf(single).y.domain, [0.1, 10])
  // Nothing to show: an empty frame, not an error.
  const empty = convergencePlot(Plot, {series: [{color: 'red', points: []}]})
  assert.deepEqual(chartOf(empty).y.domain, [0.1, 1])
  assert.deepEqual(chartOf(empty).y.ticks, [0.1, 1])
})

test('the automatic y domain covers a band\'s upper edge but not its lower one', () => {
  const points = [{n: 10, error: 0.1, lo: 1e-30, hi: 5}, {n: 100, error: 0.01, lo: 1e-30, hi: 0.5}]
  const {y} = chartOf(convergencePlot(Plot, {series: [{color: 'red', kind: 'band', points}]}))
  assert.ok(y.domain[1] > 5, `top ${y.domain[1]}`)
  assert.ok(y.domain[0] > 1e-3, `floor ${y.domain[0]}`)
})

test('an axis too short to label every power of ten ticks every second or third', () => {
  const points = [{n: 1, error: 1}, {n: 1e16, error: 1e-16}]
  const domains = {x: {domain: [1, 1e16]}, y: {domain: [1e-16, 1]}}
  // 640 - 50 - 44 = 546px for 17 ticks at 40px each: every second one.
  // 300 - 20 - 40 = 240px for 17 ticks at 18px each: every second one.
  const standard = chartOf(convergencePlot(Plot, {series: [{color: 'red', points}], ...domains}))
  assert.deepEqual(standard.x.ticks.map(t => Math.round(Math.log10(t))), [0, 2, 4, 6, 8, 10, 12, 14, 16])
  assert.deepEqual(standard.y.ticks.map(t => Math.round(Math.log10(t))), [-16, -14, -12, -10, -8, -6, -4, -2, 0])
  // A narrow chart: 340 - 94 = 246px, room for 6.
  const narrow = chartOf(convergencePlot(Plot, {series: [{color: 'red', points}], ...domains, width: 340}))
  assert.deepEqual(narrow.x.ticks.map(t => Math.round(Math.log10(t))), [0, 3, 6, 9, 12, 15])
  // The page's own `every` or `ticks` is kept.
  const own = chartOf(convergencePlot(Plot, {series: [{color: 'red', points}], x: {domain: [1, 1e16], every: 1}, y: {domain: [1e-16, 1], ticks: [1e-8, 1]}}))
  assert.equal(own.x.ticks.length, 17)
  assert.deepEqual(own.y.ticks, [1e-8, 1])
  // Eleven decades in 240px fit: the Monte Carlo pages' tallest axis keeps every tick.
  const eleven = chartOf(convergencePlot(Plot, {series: [{color: 'red', points}], x: {domain: [10, 1e6]}, y: {domain: [1e-9, 10]}, width: 680}))
  assert.equal(eleven.y.ticks.length, 11)
  assert.equal(eleven.x.ticks.length, 6)
})

test('axis options pass through to logAxis and Plot options to Plot.plot', () => {
  const extra = {mark: 'rule'}
  const figure = convergencePlot(Plot, {
    series: [{color: 'red', points: powerLaw(1)}],
    x: {domain: [10, 1e4], tickFormat: '~s', labelAnchor: 'right', pad: 1.1},
    y: {domain: [1e-5, 1], every: 2},
    width: 680, height: 320, marginLeft: 60, marks: [extra]
  })
  const chart = chartOf(figure)
  assert.equal(chart.x.tickFormat, '~s')
  assert.equal(chart.x.labelAnchor, 'right')
  close(chart.x.domain[0], 10 / 1.1)
  assert.deepEqual(chart.y.ticks.map(t => Math.round(Math.log10(t))), [-4, -2, 0])
  assert.deepEqual([chart.width, chart.height, chart.marginLeft, chart.marginRight], [680, 320, 60, 44])
  assert.equal(chart.marks[chart.marks.length - 1], extra)
  // plotOptions' theme is under it all.
  assert.equal(chart.grid, true)
  assert.ok(chart.x.stroke && chart.y.stroke)
})

test('the key has one entry per labelled series, drawn as the series is', () => {
  const points = powerLaw(1)
  const fit = {slope: -1, intercept: 0, xlo: 1, xhi: 4}
  const figure = convergencePlot(Plot, {
    title: 'Error against N',
    series: [
      {label: 'curve', color: 'c1', points},
      {label: 'band', color: 'rgb(1, 2, 3)', kind: 'band', points},
      {label: 'scatter with a fit', color: 'c3', kind: 'scatter', points, fit, fitColor: 'f3'},
      {label: 'scatter', color: 'c4', kind: 'scatter', points},
      {label: 'dashed', color: 'c5', kind: 'dashed', points},
      {color: 'c6', points}
    ]
  })
  assert.equal(figure.children[0].className, 'vm-static-figure-title')
  assert.equal(figure.children[0].textContent, 'Error against N')
  const key = keyOf(figure)
  assert.deepEqual(key.children.map(row => row.children[1].textContent), ['curve', 'band', 'scatter with a fit', 'scatter', 'dashed'])
  const swatch = i => key.children[i].children[0].children.map(el => el.tag)
  assert.deepEqual(swatch(0), ['line', 'circle'])
  assert.deepEqual(swatch(1), ['rect', 'line', 'circle'])
  assert.deepEqual(swatch(2), ['line', 'circle'])
  assert.deepEqual(swatch(3), ['circle'])
  assert.deepEqual(swatch(4), ['line'])
  // The fitted line's swatch takes the fit's color; the dashed one its dashes.
  assert.equal(key.children[2].children[0].children[0].attrs.stroke, 'f3')
  assert.equal(key.children[4].children[0].children[0].attrs['stroke-dasharray'], '6,4')
})

test('no labelled series, no key; no title, no title', () => {
  const figure = convergencePlot(Plot, {series: [{color: 'red', points: powerLaw(1)}]})
  // Nor an axis label: Plot would otherwise name the axes "x" and "y".
  assert.equal(chartOf(figure).x.label, null)
  assert.equal(chartOf(figure).y.label, null)
  assert.equal(chartOf(convergencePlot(Plot, {series: [], x: {type: 'linear'}})).x.label, null)
  assert.equal(figure.children.length, 1)
  assert.equal(figure.children[0].tag, 'svg')
})

test('what it cannot draw throws a TypeError that says why', () => {
  const series = [{color: 'red', points: powerLaw(1)}]
  assert.throws(() => convergencePlot({series}), {name: 'TypeError', message: /Observable Plot as the first argument/})
  assert.throws(() => convergencePlot(Plot, {series: [{color: 'red', kind: 'line', points: []}]}), {name: 'TypeError', message: /unknown kind "line"/})
  assert.throws(() => convergencePlot(Plot, {series, x: {type: 'sqrt'}}), {name: 'TypeError', message: /unknown x.type "sqrt"/})
  assert.throws(() => convergencePlot(Plot, {series, y: {type: 'linear'}}), {name: 'TypeError', message: /y axis is a log axis/})
  assert.throws(() => convergencePlot(Plot, {series, x: {type: 'linear'}, references: [{order: 1, at: 1}]}), {name: 'TypeError', message: /references need a log x axis/})
  // No options at all is an empty frame.
  assert.equal(convergencePlot(Plot).className, 'vm-static-figure')
})
