/**
 * Copyright (c) 2026 Apurva Nakade. All rights reserved.
 * Released under Apache 2.0 license as described in the file LICENSE.
 * Authors: Apurva Nakade
 */

(function attachVM(globalThis) {
  // In fullscreen the chart is letterboxed to its on-page aspect ratio (see
  // src/css/chart-block.css), so it no longer spans the screen — but the controls bar
  // above it is a plain block that does, leaving a control strip visibly wider
  // than the chart it drives. Matching the two can't be written in CSS: the bar's
  // width follows the chart's, the chart's width follows the height left over
  // once the bar has taken its share, and the bar's height follows its own
  // width again (an .ojs-grid bar rewraps into more rows as it narrows).
  // Measuring the chart the browser has already laid out cuts that cycle.
  //
  // Narrowing the bar can still change its height and so the chart's width,
  // which is what the ResizeObserver below is for: it re-measures until the
  // two agree. That settles in one pass for a bar that doesn't rewrap and two
  // for one that does. MAX_SETTLE_PASSES is a backstop in case some layout
  // oscillates between two widths rather than converging — giving up leaves
  // the bar at a measured chart width, which is never wider than the screen,
  // so the failure mode is a few pixels of mismatch rather than an overflow
  // or a spin.
  const BAR_WIDTH_PROP = "--vm-fs-plot-width"
  const GROUP_CLASS = "vm-fs-plot-group"
  const MAX_SETTLE_PASSES = 6
  let barWidthObserver = null
  let settlePasses = 0

  // What follows the chart's width in fullscreen: the slider bar, and the
  // cell holding a VM.ui.statRow (src/css/stat-row.css). The row's cell, not
  // the row, because the row is a new node on every re-render while its cell
  // stays put. A row that wraps onto another line as it narrows feeds back
  // into the chart's height the same way a rewrapping bar does.
  const fullscreenStrips = (target) => {
    const strips = []
    const bar = target.querySelector(".ojs-chart-controls")
    if (bar) strips.push(bar)
    for (const cell of target.querySelectorAll(":scope > div:has(.vm-stat-row)")) strips.push(cell)
    return strips
  }

  const clearBarWidth = () => {
    for (const el of document.querySelectorAll(".ojs-chart-block")) {
      el.style.removeProperty(BAR_WIDTH_PROP)
    }
    for (const group of document.querySelectorAll("." + GROUP_CLASS)) {
      group.classList.remove(GROUP_CLASS)
      for (const prop of ["width", "height", "--vm-plot-aspect-ratio"]) group.style.removeProperty(prop)
    }
  }

  // A block with two or more charts (side by side, say) is letterboxed as
  // one figure: the innermost element holding all of them, at its on-page
  // aspect ratio, with the page's own layout of the charts kept inside it.
  // Null when the charts have no common wrapper short of the block itself,
  // which then falls back to the first chart, as a one-chart block does.
  const chartGroup = (target) => {
    const charts = target.querySelectorAll(".js-plotly-plot")
    if (charts.length < 2) return null
    let group = charts[0].parentElement
    while (group && group !== target && ![...charts].every((gd) => group.contains(gd))) group = group.parentElement
    if (!group || group === target) return null
    return group
  }

  // The group's size can't be written in CSS when it is itself the block's
  // flex item (no size container above it to measure), so it is computed
  // here: the block's box less the strips and anything else beside the
  // group's branch, then contain-fit at the recorded ratio. Returns
  // whether the size changed.
  const sizeGroup = (target, group) => {
    const ratio = parseFloat(group.style.getPropertyValue("--vm-plot-aspect-ratio"))
    if (!(ratio > 0)) return false
    let branch = group
    while (branch.parentElement !== target) branch = branch.parentElement
    const style = getComputedStyle(target)
    let height = target.clientHeight - parseFloat(style.paddingTop) - parseFloat(style.paddingBottom)
    const width = target.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight)
    for (const child of target.children) {
      if (child === branch) continue
      const childStyle = getComputedStyle(child)
      if (childStyle.position === "absolute" || childStyle.position === "fixed") continue
      height -= child.getBoundingClientRect().height + parseFloat(childStyle.marginTop) + parseFloat(childStyle.marginBottom)
    }
    let w = Math.min(width, height * ratio)
    w = Math.max(0, Math.floor(w))
    const h = Math.floor(w / ratio)
    const current = group.getBoundingClientRect()
    if (Math.abs(current.width - w) < 1 && Math.abs(current.height - h) < 1) return false
    group.style.setProperty("width", w + "px")
    group.style.setProperty("height", h + "px")
    return true
  }

  const resizeCharts = (target) => {
    if (!globalThis.Plotly) return
    for (const gd of target.querySelectorAll(".js-plotly-plot")) globalThis.Plotly.Plots.resize(gd)
  }

  const syncBarWidth = () => {
    const target = document.fullscreenElement
    if (!target || typeof target.querySelector !== "function") return
    const gd = target.querySelector(".js-plotly-plot")
    if (!gd) return
    const group = target.querySelector("." + GROUP_CLASS)
    if (group && settlePasses < MAX_SETTLE_PASSES && sizeGroup(target, group)) resizeCharts(target)
    if (fullscreenStrips(target).length === 0) return
    const width = Math.round((group ?? gd).getBoundingClientRect().width)
    if (width <= 0) return
    // Sub-pixel churn is the observer chasing its own rounding, not a real
    // change; NaN on the first pass compares false and falls through to set.
    const applied = parseFloat(target.style.getPropertyValue(BAR_WIDTH_PROP))
    if (Math.abs(applied - width) < 1) return
    if (settlePasses >= MAX_SETTLE_PASSES) return
    settlePasses += 1
    target.style.setProperty(BAR_WIDTH_PROP, width + "px")
  }

  // Resize the plot once the browser finishes entering/leaving fullscreen —
  // Plotly doesn't know the div's size changed on its own. When the
  // fullscreened element is a .ojs-chart-block wrapper (see below) rather
  // than the Plotly graph div itself, Plotly.Plots.resize needs the actual
  // graph div (Plotly tags it "js-plotly-plot"), not the wrapper.
  document.addEventListener("fullscreenchange", () => {
    if (barWidthObserver) {
      barWidthObserver.disconnect()
      barWidthObserver = null
    }
    settlePasses = 0

    const target = document.fullscreenElement
    if (!target) {
      // Back on the page the bar spans its column again, same as any other
      // chart, so the override has to go rather than linger at a stale width.
      clearBarWidth()
      return
    }

    // A block with no Plotly chart in it -- a page that draws its own SVG
    // and fullscreens the same .ojs-chart-block wrapper (e.g.
    // apps/positive-predictive-value/index.qmd) -- has nothing to resize.
    let gd = target
    if (!gd.classList.contains("js-plotly-plot")) gd = target.querySelector(".js-plotly-plot")
    if (globalThis.Plotly && gd) {
      if (target.classList.contains("js-plotly-plot")) globalThis.Plotly.Plots.resize(gd)
      else resizeCharts(target)
    }

    syncBarWidth()

    if (typeof ResizeObserver === "undefined") return
    const strips = fullscreenStrips(target)
    const group = target.querySelector("." + GROUP_CLASS)
    if (!gd || (strips.length === 0 && !group)) return
    // The chart for a width to copy, the bar and stat row because their own
    // heights are the other half of the loop.
    // A group is sized from the block's own box, so the block is watched too
    // (a window resize while fullscreen).
    barWidthObserver = new ResizeObserver(syncBarWidth)
    barWidthObserver.observe(group ?? gd)
    if (group) barWidthObserver.observe(target)
    for (const strip of strips) barWidthObserver.observe(strip)
  })

  // A genuine viewport change (rotating a tablet, resizing the window while
  // fullscreen) is a fresh layout, not another settle pass, so it gets its
  // own budget.
  //
  // Feature-detected because scripts/load-vm.mjs runs every file listed in
  // src/manifest.mjs against a minimal stub so the unit tests can exercise
  // the real functions, and that stub's `window` is Node's globalThis, which
  // has no addEventListener — the same reason ui/draggable-overlay.js
  // checks before touching the DOM. `document.addEventListener` above is
  // safe: the stub does provide that one.
  if (typeof window !== "undefined" && typeof window.addEventListener === "function") {
    window.addEventListener("resize", () => {
      settlePasses = 0
    })
  }

  // Element fullscreen isn't everywhere: iPhone Safari has no
  // Element.requestFullscreen at all (only <video> can go fullscreen there),
  // and an iframe without allow="fullscreen" reports fullscreenEnabled
  // false. A button that can only throw shouldn't be offered, so both
  // fullscreen buttons check this first.
  const fullscreenAvailable = () =>
    typeof document !== "undefined" && document.fullscreenEnabled === true &&
    typeof Element !== "undefined" && typeof Element.prototype.requestFullscreen === "function"

  // Enters or leaves fullscreen on `target`. The request can still be
  // refused (no user activation, a permissions policy); that is reported on
  // the console rather than left as an unhandled rejection.
  const toggleFullscreen = (target) => {
    const request = document.fullscreenElement === target
      ? document.exitFullscreen()
      : target.requestFullscreen()
    if (request && typeof request.catch === "function") {
      request.catch((error) => console.warn("mathviz: fullscreen was refused:", error))
    }
  }

  // Icon path is Bootstrap Icons' "arrows-fullscreen" (MIT), matching the
  // rest of the site's iconography.
  /**
   * The fullscreen modebar button, in Plotly's custom-button shape. The
   * patch adds it to every chart; a page only touches this to reuse its
   * glyph (`VM.plotting.fullscreenButton.icon`, as the SVG modebar's
   * fullscreen button does) or to add it to a chart built outside the
   * patch.
   *
   * Clicking fullscreens the nearest `.ojs-chart-block` (so the controls
   * bar and legend come along) or, without one, the graph div itself, and
   * exits when that element is already fullscreen. The patch leaves the
   * button out where `available()` is false (iPhone Safari, an iframe
   * without `allow="fullscreen"`).
   *
   * @type {{name: "fullscreen", title: string,
   *   icon: {width: number, height: number, path: string},
   *   click: (gd: HTMLElement) => void,
   *   available: () => boolean,
   *   toggle: (target: Element) => void}}
   *   `available()` says whether element fullscreen works on this page;
   *   `toggle(target)` enters or leaves it on `target`, reporting a refused
   *   request on the console instead of as an unhandled rejection.
   */
  const fullscreenButton = {
    name: "fullscreen",
    title: "Toggle fullscreen",
    icon: {
      width: 16,
      height: 16,
      path: "M5.828 10.172a.5.5 0 0 0-.707 0l-4.096 4.096V11.5a.5.5 0 0 0-1 0v3.975a.5.5 0 0 0 .5.5H4.5a.5.5 0 0 0 0-1H1.732l4.096-4.096a.5.5 0 0 0 0-.707zm4.344 0a.5.5 0 0 1 .707 0l4.096 4.096V11.5a.5.5 0 1 1 1 0v3.975a.5.5 0 0 1-.5.5H11.5a.5.5 0 0 1 0-1h2.768l-4.096-4.096a.5.5 0 0 1 0-.707zm0-4.344a.5.5 0 0 0 .707 0l4.096-4.096V4.5a.5.5 0 1 0 1 0V.525a.5.5 0 0 0-.5-.5H11.5a.5.5 0 0 0 0 1h2.768l-4.096 4.096a.5.5 0 0 0 0 .707zm-4.344 0a.5.5 0 0 1-.707 0L1.025 1.732V4.5a.5.5 0 0 1-1 0V.525a.5.5 0 0 1 .5-.5H4.5a.5.5 0 0 1 0 1H1.732l4.096 4.096a.5.5 0 0 1 0 .707z"
    },
    click: (gd) => {
      // Fullscreen the .ojs-chart-block wrapper when present, not just the
      // graph div gd itself -- pages with a VM.ui.legendOverlay checkbox
      // legend (js/ui/legend-overlay.js) position it as a sibling of gd
      // inside that wrapper, and the Fullscreen API only keeps descendants
      // of the fullscreened element visible, so fullscreening gd alone
      // would hide the legend. Pages without that wrapper fall back to
      // fullscreening gd, same as before.
      const target = gd.closest(".ojs-chart-block") || gd
      if (document.fullscreenElement !== target) {
        // Record the on-page aspect ratio before entering fullscreen so
        // chart-block.css can letterbox at that ratio instead of stretching
        // to fill the screen: the block's first chart's, or the group's
        // when the block holds several.
        const group = target === gd ? null : chartGroup(target)
        const box = group ?? target.querySelector(".js-plotly-plot") ?? gd
        const rect = box.getBoundingClientRect()
        if (rect.height > 0) {
          box.style.setProperty("--vm-plot-aspect-ratio", String(rect.width / rect.height))
          if (group) group.classList.add(GROUP_CLASS)
        }
      }
      toggleFullscreen(target)
    },
    available: fullscreenAvailable,
    toggle: toggleFullscreen
  }

  // Plotly's own zoom in/out buttons step by a factor of 2 -- one click
  // halves or doubles the visible span, which overshoots badly when you're
  // trying to frame a curve. These replace them with a gentler step; this
  // one constant is the whole knob.
  const ZOOM_STEP = 1.25

  const zoomBy = (gd, factor) => {
    const Plotly = globalThis.Plotly
    const update = {}
    // _fullLayout rather than gd.layout: an axis left to autorange has no
    // range in the supplied layout at all, only a computed one here.
    for (const key of globalThis.VM.plotting.subplotKeys(gd._fullLayout).cartesian) {
      const axis = gd._fullLayout[key]
      if (!axis.range || axis.fixedrange) continue
      // r2l/l2r so a log or date axis zooms about its own linearized
      // midpoint, instead of having raw range values scaled arithmetically.
      const lo = axis.r2l(axis.range[0])
      const hi = axis.r2l(axis.range[1])
      const middle = (lo + hi) / 2
      const half = (hi - lo) / 2 * factor
      update[key + ".range"] = [axis.l2r(middle - half), axis.l2r(middle + half)]
    }
    Plotly.relayout(gd, update)
  }

  const zoomInButton = (Plotly) => ({
    name: "zoomIn",
    title: "Zoom in",
    icon: Plotly.Icons.zoom_plus,
    click: (gd) => zoomBy(gd, 1 / ZOOM_STEP)
  })

  const zoomOutButton = (Plotly) => ({
    name: "zoomOut",
    title: "Zoom out",
    icon: Plotly.Icons.zoom_minus,
    click: (gd) => zoomBy(gd, ZOOM_STEP)
  })

  // Patch Plotly.newPlot/react so every chart gets the button automatically,
  // and box/lasso select are dropped from the modebar (these charts
  // use selection-free zoom/pan, not point selection) with pan as the
  // default drag tool instead of Plotly's own default of box zoom —
  // pages call Plotly.newPlot(gd, data, layout, config) as plain imperative
  // code, so no per-page wiring is needed or expected.
  // Spelled out as an explicit modeBarButtons list rather than the
  // ToAdd/ToRemove pair, because swapping the two zoom buttons for the
  // gentler ones above via ToRemove+ToAdd would also relocate them to the
  // end of the bar (added buttons always append), shuffling an otherwise
  // familiar modebar. This keeps Plotly's own cartesian order intact, minus
  // box/lasso select. A 3-D chart (one with a `scene`, which is what
  // VM.plotting.persistentPlot3d guarantees) gets Plotly's own 3-D buttons
  // instead: the 2-D ones, and the zoom steps above, act on cartesian axes
  // it doesn't have.
  const sceneKeys = (layout) => globalThis.VM.plotting.subplotKeys(layout).scene
  const is3d = (layout) => sceneKeys(layout).length > 0

  // The modebar, as an explicit modeBarButtons list. A page that passes its
  // own `modeBarButtons` keeps it untouched; one that passes the
  // ToRemove/ToAdd pair has those applied to the shared list (Plotly
  // ignores both once modeBarButtons is set, so this used to drop them
  // silently). The custom zoom steps answer to Plotly's own names,
  // "zoomIn2d"/"zoomOut2d", in a ToRemove list.
  const modebarConfig = (Plotly, config, threeD) => {
    const page = config ?? {}
    if (Array.isArray(page.modeBarButtons)) return page
    const groups = threeD
      ? [
          ["toImage"],
          ["tableRotation", "orbitRotation", "pan3d", "zoom3d"],
          ["resetCameraDefault3d"],
          [fullscreenButton]
        ]
      : [
          ["toImage"],
          ["zoom2d", "pan2d"],
          [zoomInButton(Plotly), zoomOutButton(Plotly), "autoScale2d", "resetScale2d"],
          [fullscreenButton]
        ]
    const remove = new Set(Array.isArray(page.modeBarButtonsToRemove) ? page.modeBarButtonsToRemove : [])
    if (!fullscreenAvailable()) remove.add("fullscreen")
    const nameOf = (button) => {
      if (typeof button === "string") return button
      if (button.name === "zoomIn") return "zoomIn2d"
      if (button.name === "zoomOut") return "zoomOut2d"
      return button.name
    }
    const kept = []
    for (const group of groups) {
      const left = group.filter((button) => !remove.has(nameOf(button)))
      if (left.length > 0) kept.push(left)
    }
    if (Array.isArray(page.modeBarButtonsToAdd) && page.modeBarButtonsToAdd.length > 0) {
      kept.push([...page.modeBarButtonsToAdd])
    }
    return {...page, modeBarButtons: kept}
  }
  // A scene with no dragmode of its own falls back to layout.dragmode, so
  // the "pan" default would make dragging a 3-D chart slide it instead of
  // rotating it. Give each scene Plotly's own 3-D default, turntable
  // (rotation about a fixed vertical z-axis), unless the page chose one.
  const withDefaultDragmode = (layout) => {
    let out = layout
    if (!out || out.dragmode === undefined) out = {...out, dragmode: "pan"}
    for (const key of sceneKeys(out)) {
      if (out[key] === null || out[key].dragmode === undefined) {
        out = {...out, [key]: {...out[key], dragmode: "turntable"}}
      }
    }
    return out
  }
  // Layers the shared theme (chart-theme.js) UNDER whatever
  // layout a page passes, so every existing mainPlot cell picks up
  // themed axes/fonts/background with no page-level edit -- a page's own
  // layout keys (margin, xaxis.range, ...) still win where they overlap,
  // since VM.plotting.layout deep-merges the page's object on top of its
  // own defaults.
  const withTheme = (layout) => {
    if (!globalThis.VM?.plotting?.layout) return layout
    return globalThis.VM.plotting.layout(layout)
  }
  // layout.hoverlabel is not enough on its own: Plotly derives each trace's
  // hover-label background from that *trace's* own color unless the trace
  // sets hoverlabel itself, so the shared layout default never applies and
  // every tooltip renders as a light box regardless of theme. Injecting the
  // themed hoverlabel per trace here keeps that fix in one place instead of
  // on every trace on every page.
  const withTraceDefaults = (data) => {
    if (!Array.isArray(data) || !globalThis.VM?.plotting?.hoverLabel) return data
    const hoverlabel = globalThis.VM.plotting.hoverLabel()
    const out = []
    for (const trace of data) {
      if (!trace || typeof trace !== "object" || trace.hoverlabel !== undefined) {
        out.push(trace)
        continue
      }
      out.push({ ...trace, hoverlabel })
    }
    return out
  }

  // Whether this browser can draw with WebGL. It can't with graphics
  // acceleration turned off, a broken or blocklisted GPU driver, or (in
  // some browsers) a machine with no GPU. Asked once per page, and only
  // when a chart has a WebGL trace; the probe's context is released at
  // once, since browsers allow a page only a few.
  let webgl = null
  const webglAvailable = () => {
    if (webgl === null) {
      const gl = document.createElement("canvas").getContext("webgl")
      webgl = gl !== null
      gl?.getExtension("WEBGL_lose_context")?.loseContext()
    }
    return webgl
  }

  // Without WebGL, Plotly draws a "WebGL is not supported by your browser"
  // message in place of a scattergl trace. Its SVG twin takes the same
  // attributes and draws the same points, only slower (about 110 ms against
  // 35 ms for 5,000 markers), so draw that instead. The page's own trace
  // objects are left as they are. 3-D traces have no SVG twin.
  const svgTwins = {scattergl: "scatter", scatterpolargl: "scatterpolar"}
  const withSvgFallback = (data) => {
    if (!Array.isArray(data)) return data
    const needsWebgl = (trace) => Object.hasOwn(svgTwins, trace?.type ?? "")
    if (!data.some(needsWebgl) || webglAvailable()) return data
    return data.map((trace) => (needsWebgl(trace) ? {...trace, type: svgTwins[trace.type]} : trace))
  }

  // A chart with a scaleanchor axis keeps the reader's view across resizes
  // and same-uirevision redraws (anchored-view.js). Applied to the page's
  // own layout, before the theme is layered under it, so it sees only the
  // ranges the page asked for.
  const withView = (gd, layout) => {
    if (!gd || typeof gd !== "object" || !globalThis.VM?.plotting?.trackView) return layout
    return globalThis.VM.plotting.trackView(gd, layout)
  }

  // Plotly accepts a graph div or its id; everything here that keeps state
  // on the div needs the element.
  const graphDiv = (gd) => {
    if (typeof gd === "string" && typeof document !== "undefined" && document.getElementById) {
      return document.getElementById(gd) ?? gd
    }
    return gd
  }

  // Plotly.newPlot/react take either (gd, data, layout, config) or one
  // figure object, (gd, {data, layout, config, frames}). Plotly re-reads
  // the figure's own layout and config when it is given one, so a patch
  // that only themed the positional arguments was silently undone there.
  const isFigure = (data, layout, config) =>
    data !== null && typeof data === "object" && !Array.isArray(data) &&
    layout === undefined && config === undefined

  // When a chart was last drawn, so the toggle's deferred repaint
  // (watchThemeToggle below) can skip a chart its own cell has redrawn
  // since. A time, not the theme's name: a draw inside the toggle's
  // two-frame wait sees the new class but the old stylesheet.
  const now = () => (globalThis.performance?.now ? globalThis.performance.now() : Date.now())
  const stampDrawn = (div) => { div.__vmDrawnAt = now() }

  const themedCall = (original, Plotly) => (gd, data, layout, config) => {
    let figure = null
    if (isFigure(data, layout, config)) {
      figure = data
      data = figure.data
      layout = figure.layout
      config = figure.config
    }
    const div = graphDiv(gd)
    const plotConfig = globalThis.VM?.plotting?.config ? globalThis.VM.plotting.config(config) : config
    const parts = {
      data: withTraceDefaults(withSvgFallback(data)),
      layout: withDefaultDragmode(withTheme(withView(div, layout))),
      config: modebarConfig(Plotly, plotConfig, is3d(layout))
    }
    const result = figure
      ? original(gd, {...figure, ...parts})
      : original(gd, parts.data, parts.layout, parts.config)
    // newPlot (and a react that redraws from scratch) has just thrown away
    // every listener on the div; put back the ones mathviz keeps.
    if (div && typeof div === "object") {
      globalThis.VM?.plotting?.keepListening?.(div)
      stampDrawn(div)
    }
    return result
  }

  // Installs the newPlot/react patch onto whatever Plotly is on the page.
  // Idempotent, and a no-op (returning false) when Plotly isn't loaded --
  // this library is also used on pages that draw with D3 or a canvas and
  // never load Plotly at all, and a load-time `globalThis.Plotly.newPlot`
  // there would throw and take the rest of the bundle down with it. Runs
  // once at load and once more on DOMContentLoaded, so a Plotly tag placed
  // after this one is still picked up; a page that loads Plotly later than
  // that (dynamic import) calls VM.plotting.installPlotlyPatch() itself.
  /**
   * Patches `Plotly.newPlot` and `Plotly.react` -- both call forms,
   * positional and one figure object -- so every chart gets the themed
   * layout, per-trace hover labels, `dragmode: "pan"` (unless the page set
   * one) and the shared modebar. A page's own `config.modeBarButtons` is
   * kept as it is; `modeBarButtonsToRemove`/`ToAdd` are applied to the
   * shared list. A chart whose layout has a `scene` gets
   * `scene.dragmode: "turntable"` (unless set) and the 3-D modebar instead.
   * A chart with a `scaleanchor` axis keeps the reader's view (see
   * `trackView`). In a browser without WebGL, `scattergl` and
   * `scatterpolargl` traces are drawn as `scatter` and `scatterpolar`.
   * Listeners registered with `keepListening` are put back
   * after each call. Runs by itself at load and on `DOMContentLoaded`;
   * call it only when Plotly arrives later than that.
   *
   * @returns {boolean} `true` once patched (also when already patched);
   *   `false` when `Plotly` isn't on the page.
   */
  const installPlotlyPatch = () => {
    const Plotly = globalThis.Plotly
    if (!Plotly || typeof Plotly.newPlot !== "function") return false
    if (Plotly.__vmPatched) return true
    for (const name of ["newPlot", "react"]) Plotly[name] = themedCall(Plotly[name], Plotly)
    Plotly.__vmPatched = true
    return true
  }

  // A page's chart is normally re-themed the next time it reactively
  // rebuilds (Plotly.react runs VM.plotting.layout() fresh every call, per
  // withTheme above) -- but toggling dark mode alone doesn't touch any
  // OJS input, so nothing would otherwise trigger that rebuild. Subscribe to
  // the shared theme watcher (chart-theme.js's onThemeChange, which already
  // knows which selector means "dark", defers two frames for the stylesheet
  // swap, and ignores unrelated <body> class churn) and relayout every live
  // chart on the page, without needing a per-page listener.
  //
  // Registration is deferred to DOMContentLoaded. This file is loaded from
  // <head> -- at which point document.body is still null, so guarding on
  // `document.body` and registering inline (which this did) silently
  // skipped the observer on every page and the toggle re-themed nothing.
  //
  // Charts on screen are re-themed at once, the rest one per idle period.
  // A relayout costs up to ~65 ms, so re-theming every chart in one task
  // (six on Monte Carlo Methods' estimating-pi page: a 247 ms block) left
  // the chart in view light-coloured on the dark page until the last
  // off-screen one was done. A deferred chart is skipped when it is gone
  // or was drawn after the toggle settled -- its cell, reactive on
  // vmTheme, usually redraws it first.
  const watchThemeToggle = () => {
    if (typeof document === "undefined" || !document.body) return
    if (!globalThis.VM?.plotting?.onThemeChange) return
    const retheme = (gd) => {
      globalThis.Plotly.relayout(gd, globalThis.VM.plotting.themePatch({layout: gd._fullLayout ?? gd.layout}))
    }
    const onScreen = (gd) => {
      const r = gd.getBoundingClientRect()
      return r.width > 0 && r.height > 0 && r.bottom > 0 && r.right > 0 &&
        r.top < window.innerHeight && r.left < window.innerWidth
    }
    const whenIdle = globalThis.requestIdleCallback
      ? (fn) => globalThis.requestIdleCallback(fn, {timeout: 1000})
      : (fn) => setTimeout(fn, 0)
    let pending = []
    let settledAt = 0
    const drain = () => {
      const gd = pending.shift()
      if (!gd) return
      if (gd.isConnected && !(gd.__vmDrawnAt > settledAt)) retheme(gd)
      if (pending.length) whenIdle(drain)
    }
    const repaint = () => {
      if (!globalThis.Plotly?.relayout || !globalThis.VM?.plotting?.themePatch) return
      settledAt = now()
      const charts = [...document.querySelectorAll(".js-plotly-plot")]
      const later = charts.filter((gd) => !onScreen(gd))
      for (const gd of charts) if (!later.includes(gd)) retheme(gd)
      const idle = pending.length === 0
      pending = later
      if (idle && pending.length) whenIdle(drain)
    }
    // onThemeChange calls back once immediately with the current theme;
    // there is nothing to repaint yet at that point, only on a later flip.
    let first = true
    globalThis.VM.plotting.onThemeChange(() => {
      if (first) {
        first = false
        return
      }
      repaint()
    })
  }

  const onReady = () => {
    installPlotlyPatch()
    watchThemeToggle()
  }

  installPlotlyPatch()
  if (typeof document !== "undefined" && document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", onReady)
  } else {
    onReady()
  }

  Object.assign((globalThis.VM ??= {}).plotting ??= {}, {fullscreenButton, installPlotlyPatch})
})(window)
