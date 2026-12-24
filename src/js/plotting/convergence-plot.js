/**
 * Copyright (c) 2026 Apurva Nakade. All rights reserved.
 * Released under Apache 2.0 license as described in the file LICENSE.
 * Authors: Apurva Nakade
 */

(function attachVM(globalThis) {
  // The convergence plot: error against n (or against the step size, or the
  // next error against the previous one) on log axes, with the fitted line
  // whose slope is the order. Every page that showed one built it from
  // Plot marks by hand, and the copies drifted: dots of three sizes, a
  // band that broke where its lower quantile was zero, a fitted line dashed
  // below a threshold written into the page, a legend of plain squares.
  // This is the one copy, on logAxis, staticKey and staticFigure.
  //
  // What the copies disagreed on is settled here, not left as options:
  //   - A point that a log axis can't show (an error of exactly zero, a
  //     non-finite one) is left out, and so is one outside a given x domain:
  //     kept, it would draw a line running off to the frame.
  //   - Both edges of a band are held at the y axis's floor. A discrete
  //     estimator's lower quantile is often exactly zero, and at small n so
  //     is its upper one; log(0) would break the band there.
  //   - The fitted line is solid over the range it was fitted on, which the
  //     fit itself says (xlo, xhi), and dashed where it is extended to the
  //     series' other points. No page writes that threshold a second time.
  //   - The reference slopes are drawn first, under the data.
  //   - Dots aren't clipped, so one on a bound of the domain is drawn
  //     whole; a dot outside the y domain is left out instead.
  //   - Reference lines, their labels and the band floor go by the axes'
  //     drawn domains, which a `pad` widens.
  //
  // Observable Plot is passed in: Quarto's OJS runtime gives `Plot` to a
  // cell, not to `window`, so the library can't reach it on its own.

  const KINDS = ["curve", "band", "scatter", "dashed"]
  const DOT_RADIUS = 2.5
  const LINE_WIDTH = 2
  const DASH = "6,4"
  const BAND_OPACITY = 0.15
  // Room one tick label needs along each axis ("10⁻¹⁶" set at 12px), in px.
  const X_TICK_ROOM = 40
  const Y_TICK_ROOM = 18
  // Float noise from a log10 round trip, in axis coordinates.
  const SLACK = 1e-9

  const toAxis = (value, isLog) => (isLog ? Math.log10(value) : value)
  const fromAxis = (u, isLog) => (isLog ? 10 ** u : u)

  // A series' points as {x, y, lo, hi} in data coordinates, without the
  // ones the axes can't show.
  const seriesRows = (s, xLog, xDomain) => {
    const rows = []
    if (s.logPoints) {
      for (const p of s.logPoints) rows.push({x: fromAxis(p.x, xLog), y: 10 ** p.y})
    } else {
      const xKey = s.xKey ?? "n"
      const yKey = s.yKey ?? "error"
      for (const p of s.points ?? []) rows.push({x: p[xKey], y: Math.abs(p[yKey]), lo: p.lo, hi: p.hi})
    }
    const kept = []
    for (const row of rows) {
      if (!Number.isFinite(row.x) || !Number.isFinite(row.y) || !(row.y > 0)) continue
      if (xLog && !(row.x > 0)) continue
      if (xDomain && (row.x < xDomain[0] || row.x > xDomain[1])) continue
      kept.push(row)
    }
    return kept
  }

  // A log domain for the values: a little wider than they are, so the
  // extreme points don't sit on the frame. logAxis ticks only powers of
  // ten, so a range holding fewer than two of them (n from 20 to 80) is
  // widened to the decades around it; an axis with one tick or none shows
  // no scale.
  const autoLogDomain = (values) => {
    let lo = Infinity
    let hi = -Infinity
    for (const value of values) {
      if (!Number.isFinite(value) || !(value > 0)) continue
      if (value < lo) lo = value
      if (value > hi) hi = value
    }
    if (lo === Infinity) return [0.1, 1]
    const pad = (hi / lo) ** 0.04
    const domain = [lo / pad, hi * pad]
    const first = Math.ceil(Math.log10(domain[0]) - SLACK)
    const last = Math.floor(Math.log10(domain[1]) + SLACK)
    if (last - first >= 1) return domain
    let below = Math.floor(Math.log10(lo) + SLACK)
    let above = Math.ceil(Math.log10(hi) - SLACK)
    if (below === above) {
      below--
      above++
    }
    return [10 ** below, 10 ** above]
  }

  // logAxis's `every` for a domain with more decades than the axis has
  // room to label: Plot draws every tick it is given, overlapping or not.
  const tickStride = (domain, pad, length, room) => {
    const first = Math.ceil(Math.log10(domain[0] / pad) - SLACK)
    const last = Math.floor(Math.log10(domain[1] * pad) + SLACK)
    const count = last - first + 1
    const fits = Math.max(2, Math.floor(length / room))
    if (!(count > fits)) return 1
    return Math.ceil(count / fits)
  }

  const logScale = (domain, scale, length, room) => {
    const options = {...scale}
    if (options.every === undefined && options.ticks === undefined) {
      options.every = tickStride(domain, options.pad ?? 1, length, room)
    }
    return globalThis.VM.plotting.logAxis(domain[0], domain[1], options)
  }

  // The fitted line, in the fit's own coordinates (the axis's: log10 on a
  // log axis), so it is straight on the chart and two points draw it.
  const fitMarks = (Plot, fit, rows, xLog, stroke) => {
    if (!fit || !Number.isFinite(fit.slope) || !Number.isFinite(fit.intercept) || rows.length === 0) return []
    let first = Infinity
    let last = -Infinity
    for (const row of rows) {
      const u = toAxis(row.x, xLog)
      if (u < first) first = u
      if (u > last) last = u
    }
    let from = first
    let to = last
    if (Number.isFinite(fit.xlo) && Number.isFinite(fit.xhi)) {
      from = Math.min(fit.xlo, fit.xhi)
      to = Math.max(fit.xlo, fit.xhi)
    }
    const at = (u) => ({x: fromAxis(u, xLog), y: 10 ** (fit.slope * u + fit.intercept)})
    const line = {x: "x", y: "y", stroke, strokeWidth: LINE_WIDTH, clip: true}
    const marks = [Plot.line([at(from), at(to)], line)]
    if (first < from - SLACK) marks.push(Plot.line([at(first), at(from)], {...line, strokeDasharray: DASH}))
    if (last > to + SLACK) marks.push(Plot.line([at(to), at(last)], {...line, strokeDasharray: DASH}))
    return marks
  }

  // A reference slope and its label. The label sits past the line's right
  // end; a line that leaves through the floor or the ceiling first is
  // labelled where it leaves, inside the frame, or its label would hang
  // below the axis.
  const referenceMarks = (Plot, ref, xDomain, yDomain, color) => {
    const [x0, x1] = xDomain
    const valueAt = (x) => ref.at * (x / x0) ** -ref.order
    const end = {x: x1, y: valueAt(x1)}
    const marks = [Plot.line([{x: x0, y: ref.at}, end], {x: "x", y: "y", stroke: color, strokeWidth: 1, strokeDasharray: "2,3", clip: true})]
    if (!ref.label) return marks

    let anchor = end
    let placement = {}
    let bound = null
    if (end.y < yDomain[0]) bound = yDomain[0]
    if (end.y > yDomain[1]) bound = yDomain[1]
    if (bound !== null) {
      const crossing = x0 * (ref.at / bound) ** (1 / ref.order)
      if (Number.isFinite(crossing) && crossing >= x0 && crossing <= x1) {
        anchor = {x: crossing, y: bound}
        if (bound === yDomain[0]) placement = {lineAnchor: "bottom", dy: -4}
        else placement = {lineAnchor: "top", dy: 4}
      }
    }
    marks.push(Plot.text([anchor], {x: "x", y: "y", text: () => ref.label, textAnchor: "start", dx: 4, fill: color, ...placement}))
    return marks
  }

  /**
   * A convergence plot: each series' error against n as an Observable Plot
   * chart on log axes ({@link logAxis}), with fitted lines and reference
   * slopes, wrapped by `VM.ui.staticFigure` with its title above and a
   * `VM.ui.staticKey` naming the series below. The x axis can be linear
   * (an iteration count), and it need not be n: the step size h, or the
   * previous error for a plot of successive errors.
   *
   * @param {Object} Plot - Observable Plot, the `Plot` an OJS cell has.
   * @param {Object} [options] - Every key not listed here is a `Plot.plot`
   *   option (`width`, `height`, `marginLeft`, ...) laid over the defaults:
   *   `height: 300`, `marginLeft: 50`, `marginRight: 44` (room for the
   *   reference labels), `marginBottom: 40`. In a Quarto page pass
   *   `width` (the cell's reactive `width`), or the chart is Plot's 640px.
   * @param {Array<Object>} [options.series=[]] - The curves, drawn in
   *   order, each from `points` or `logPoints`.
   * @param {string} options.series[].color - Its color, any CSS color
   *   (a page passes `chartColors.fn`). Used as given.
   * @param {string} [options.series[].label] - Its name in the key. A
   *   series without one has no key entry.
   * @param {("curve"|"band"|"scatter"|"dashed")} [options.series[].kind="curve"] -
   *   `"curve"`: a line with a dot at each point. `"band"`: the same over a
   *   shaded band between each point's `lo` and `hi` (the spread of a
   *   random method's runs). `"scatter"`: dots only, for an error that
   *   swings from one n to the next; give it a `fit`. `"dashed"`: a dashed
   *   line without dots, for a formula to compare with.
   * @param {Object[]} [options.series[].points] - One row per point, in
   *   the order to join them. The x value is `row[xKey]` and the error
   *   `Math.abs(row[yKey])`; a band also reads `row.lo` and `row.hi`. Left
   *   out: a row whose x or error isn't finite, whose error is zero, whose
   *   x isn't positive (on a log x axis) or lies outside `x.domain` when
   *   that is given. A dot is drawn whole, not clipped at the frame, so
   *   one on a bound of the domain shows in full; a point whose error lies
   *   outside the y domain gets no dot (its line is clipped at the frame).
   *   A band skips a row whose `lo` or `hi` isn't finite, and holds both
   *   at the y axis's floor.
   * @param {string} [options.series[].xKey="n"] - The row field on the x axis.
   * @param {string} [options.series[].yKey="error"] - The row field holding
   *   the error.
   * @param {{x: number, y: number}[]} [options.series[].logPoints] - The
   *   points in the fit's coordinates instead: `y` is log10 of the error
   *   and `x` is log10 of the x value (the x value itself on a linear x
   *   axis). This is the `points` that `VM.numerical.orderFromErrorsVsN`
   *   and `orderFromSuccessiveErrors` return, which have errors at
   *   rounding level already removed. Used in place of `points` when both
   *   are given; it carries no band.
   * @param {{slope: number, intercept: number, xlo: number, xhi: number}} [options.series[].fit] -
   *   A least-squares line to draw, in those same coordinates:
   *   `log10 error = slope * x + intercept`. This is the `fit` of
   *   `orderFromErrorsVsN` and `orderFromSuccessiveErrors`, or a
   *   `VM.numerical.linearRegression` over such points. Drawn solid from
   *   `xlo` to `xhi`, the range it was fitted on, and dashed where it is
   *   extended to the rest of the series' points; without finite
   *   `xlo`/`xhi`, solid across all of them. `null`, a non-finite slope or
   *   intercept, or a series with no points to show: no line.
   * @param {string} [options.series[].fitColor] - The fitted line's color.
   *   Default: the series' `color`.
   * @param {Array<Object>} [options.references=[]] - Slopes to compare
   *   with, each `{order, at, label}`: a dotted line in the theme's muted
   *   color (`VM.plotting.colors().muted`) from height `at` at the left
   *   end of the x domain, falling as `x ** -order`, with `label` (if any)
   *   past its right end, or where it leaves the y domain if that comes
   *   first. The domains here are the axes' as drawn, widened by any
   *   `pad`; so is the y floor a band is held at. Needs a log x axis.
   * @param {Object} [options.x] - The x axis: `type` and `domain` are read
   *   here, and every other key is passed on, to `logAxis` (`label`,
   *   `every`, `pad`, `tickFormat`, ...) or, on a linear axis, to Plot's
   *   scale. `labelAnchor` defaults to `"center"`; without a `label`
   *   the axis has none (and so for y).
   * @param {("log"|"linear")} [options.x.type="log"]
   * @param {number[]} [options.x.domain] - `[lo, hi]`. Default on a log
   *   axis: the points' range, a little wider, or the decades around them
   *   when that holds fewer than two powers of ten; on a linear one,
   *   Plot's own.
   * @param {Object} [options.y] - The y axis, always a log axis: `domain`
   *   (default as for x, over the errors and the bands' upper edges), and
   *   `logAxis` options. On either log axis, without `every` or `ticks`,
   *   every second (third, ...) power of ten is ticked when the axis is
   *   too short to label each one.
   * @param {string} [options.title] - Shown above the chart, by
   *   `staticFigure`.
   * @param {Array} [options.marks=[]] - More Plot marks, drawn over the
   *   series, in data coordinates.
   * @returns {HTMLDivElement} `VM.ui.staticFigure`'s
   *   `<div class="vm-static-figure">`: the title if there is one, the
   *   chart (an `<svg>`), and a key with one entry per series that has a
   *   `label`, its swatch drawn as the series is (no labelled series: no
   *   key). Throws a `TypeError` when `Plot` isn't Observable Plot, on an
   *   unknown `kind` or `x.type`, on a `y.type` other than `"log"`, and on
   *   `references` with a linear x axis. With no points to show, the chart
   *   is an empty frame from 10⁻¹ to 10⁰.
   */
  const convergencePlot = (Plot, options = {}) => {
    if (!Plot || typeof Plot.plot !== "function") {
      throw new TypeError("convergencePlot: pass Observable Plot as the first argument")
    }
    const {series = [], references = [], x = {}, y = {}, title, marks: extraMarks = [], ...plot} = options
    const {type: xType = "log", domain: xGiven, ...xScale} = x
    const {type: yType = "log", domain: yGiven, ...yScale} = y
    if (xType !== "log" && xType !== "linear") {
      throw new TypeError(`convergencePlot: unknown x.type "${xType}" (use "log" or "linear")`)
    }
    if (yType !== "log") throw new TypeError(`convergencePlot: the y axis is a log axis, got y.type "${yType}"`)
    const xLog = xType === "log"
    if (references.length > 0 && !xLog) {
      throw new TypeError("convergencePlot: references need a log x axis")
    }
    for (const s of series) {
      const kind = s.kind ?? "curve"
      if (!KINDS.includes(kind)) {
        throw new TypeError(`convergencePlot: unknown kind "${kind}" (use "curve", "band", "scatter" or "dashed")`)
      }
    }

    const {alpha, colors, plotOptions} = globalThis.VM.plotting

    const rowsOf = []
    const xValues = []
    const yValues = []
    for (const s of series) {
      const rows = seriesRows(s, xLog, xGiven)
      rowsOf.push(rows)
      for (const row of rows) {
        xValues.push(row.x)
        yValues.push(row.y)
        if (s.kind === "band") yValues.push(row.hi)
      }
    }
    let xDomain = xGiven
    if (xLog && !xDomain) xDomain = autoLogDomain(xValues)
    const yDomain = yGiven ?? autoLogDomain(yValues)

    const layout = {height: 300, marginLeft: 50, marginRight: 44, marginBottom: 40, ...plot}
    const marginTop = layout.marginTop ?? 20
    const xLength = (layout.width ?? 640) - layout.marginLeft - layout.marginRight
    const yLength = layout.height - marginTop - layout.marginBottom

    // `label: null`: left to itself, Plot labels an axis with the name of
    // the field the marks read, which here is this file's "x" and "y".
    let xAxis = {label: null, labelAnchor: "center", ...xScale}
    if (xLog) xAxis = logScale(xDomain, xAxis, xLength, X_TICK_ROOM)
    else if (xDomain) xAxis.domain = xDomain
    const yAxis = logScale(yDomain, {label: null, ...yScale}, yLength, Y_TICK_ROOM)
    // The domains as drawn: a `pad` has widened them.
    const [yFloor, yCeiling] = yAxis.domain

    const marks = []
    if (references.length > 0) {
      const muted = colors().muted
      for (const ref of references) marks.push(...referenceMarks(Plot, ref, xAxis.domain, yAxis.domain, muted))
    }

    const key = []
    for (let i = 0; i < series.length; i++) {
      const s = series[i]
      const rows = rowsOf[i]
      const kind = s.kind ?? "curve"
      const color = s.color
      const line = {x: "x", y: "y", stroke: color, strokeWidth: LINE_WIDTH, clip: true}
      // Not clipped: a dot on a bound of the domain would be cut in half.
      const dot = {x: "x", y: "y", fill: color, r: DOT_RADIUS}
      const swatch = []

      if (kind === "dashed") {
        marks.push(Plot.line(rows, {...line, strokeWidth: 1.5, strokeDasharray: DASH}))
        swatch.push({mark: "line", stroke: color, strokeWidth: 1.5, strokeDasharray: DASH})
      } else {
        if (kind === "band") {
          const floor = yFloor
          const band = []
          for (const row of rows) {
            if (!Number.isFinite(row.lo) || !Number.isFinite(row.hi)) continue
            band.push({x: row.x, lo: Math.max(row.lo, floor), hi: Math.max(row.hi, floor)})
          }
          const fill = alpha(color, BAND_OPACITY)
          marks.push(Plot.areaY(band, {x: "x", y1: "lo", y2: "hi", fill, clip: true}))
          swatch.push({mark: "area", fill})
        }
        if (kind !== "scatter") {
          marks.push(Plot.line(rows, line))
          swatch.push({mark: "line", stroke: color, strokeWidth: LINE_WIDTH})
        }
        const shown = []
        for (const row of rows) {
          const u = Math.log10(row.y)
          if (u >= Math.log10(yFloor) - SLACK && u <= Math.log10(yCeiling) + SLACK) shown.push(row)
        }
        marks.push(Plot.dot(shown, dot))
      }

      const fitColor = s.fitColor ?? color
      const fitted = fitMarks(Plot, s.fit, rows, xLog, fitColor)
      marks.push(...fitted)
      // A scatter's fitted line is the series' line in the key. A curve
      // already has one there.
      if (kind === "scatter" && fitted.length > 0) swatch.push({mark: "line", stroke: fitColor, strokeWidth: LINE_WIDTH})
      if (kind !== "dashed") swatch.push({mark: "dot", fill: color, r: DOT_RADIUS})

      if (s.label) key.push({label: s.label, marks: swatch})
    }
    marks.push(...extraMarks)

    const chart = Plot.plot(plotOptions({...layout, x: xAxis, y: yAxis, marks}))
    return globalThis.VM.ui.staticFigure(chart, {title, key})
  }

  Object.assign((globalThis.VM ??= {}).plotting ??= {}, {convergencePlot})
})(window)
