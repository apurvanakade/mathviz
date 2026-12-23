/**
 * Copyright (c) 2026 Apurva Nakade. All rights reserved.
 * Released under Apache 2.0 license as described in the file LICENSE.
 * Authors: Apurva Nakade
 */

(function attachVM(globalThis) {
  // A static figure: an Observable Plot chart (or a row of them) with an
  // optional title above and an optional key below. Every page that drew
  // such figures carried its own copy of this wrapper and its two CSS
  // rules, renamed with the page's prefix; this is the one copy.
  //
  // The title is a div, not Plot's own `title` option: Plot renders that as
  // an <h2>, which takes the page's section-heading style.
  //
  // The wrapper is as wide as its chart and centered (static-figure.css),
  // so the title is centered over the chart and the key starts at the
  // chart's left edge, whatever the width of the column around them. A key
  // wider than the chart widens the wrapper; the chart is then centered
  // in it, under the title.

  /**
   * Wraps an Observable Plot chart, or several side by side, with an
   * optional title above and an optional {@link staticKey} below.
   *
   * @param {Node|Node[]} chart - The chart (the SVG or figure `Plot.plot`
   *   returns, or any node). An array puts its charts side by side in one
   *   row, which wraps when the column is too narrow for them.
   * @param {Object} [options]
   * @param {string} [options.title] - Shown centered above the chart, as
   *   text (not parsed as HTML). Omitted or empty: no title.
   * @param {Array<Object>} [options.key] - Items for `VM.ui.staticKey`,
   *   which is appended under the chart. Omitted or empty: no key.
   * @param {number} [options.swatchWidth] - Passed to `VM.ui.staticKey`.
   * @returns {HTMLDivElement} `<div class="vm-static-figure">` holding, in
   *   order: a `<div class="vm-static-figure-title">` if there is a title;
   *   the chart, or a `<div class="vm-static-figure-row">` holding the
   *   charts if `chart` is an array; the key if there is one. The charts
   *   are moved into it, not copied.
   */
  const staticFigure = (chart, options = {}) => {
    const figure = document.createElement("div")
    figure.className = "vm-static-figure"
    if (options.title) {
      const heading = document.createElement("div")
      heading.className = "vm-static-figure-title"
      heading.textContent = options.title
      figure.append(heading)
    }
    if (Array.isArray(chart)) {
      const row = document.createElement("div")
      row.className = "vm-static-figure-row"
      for (const one of chart) row.append(one)
      figure.append(row)
    } else {
      figure.append(chart)
    }
    if (options.key && options.key.length > 0) {
      const keyOptions = options.swatchWidth === undefined ? {} : {swatchWidth: options.swatchWidth}
      figure.append(globalThis.VM.ui.staticKey(options.key, keyOptions))
    }
    return figure
  }

  Object.assign((globalThis.VM ??= {}).ui ??= {}, {staticFigure})
})(window)
