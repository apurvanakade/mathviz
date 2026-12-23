/**
 * Copyright (c) 2026 Apurva Nakade. All rights reserved.
 * Released under Apache 2.0 license as described in the file LICENSE.
 * Authors: Apurva Nakade
 */

(function attachVM(globalThis) {
  // A log axis for an Observable Plot convergence or error plot. Plot's own
  // log scale ticks 2, 3, 5 between the powers of ten and labels them "1e-3"
  // or "0.001"; on an error plot spanning many decades that is a crowded
  // axis in a notation the prose around it doesn't use. Here only powers of
  // ten are ticked, and only those inside the domain (Plot would draw the
  // ones just outside it past the frame), each labelled "10⁻³".
  //
  // The 1e-9 slack keeps the tick at a bound that is a power of ten only up
  // to rounding: a bound a page computed (0.1 * 3 / 3), or a log10 that is
  // one ulp off, would otherwise lose its tick to the ceil or the floor.
  const SUPERSCRIPTS = {"-": "⁻", "0": "⁰", "1": "¹", "2": "²", "3": "³", "4": "⁴", "5": "⁵", "6": "⁶", "7": "⁷", "8": "⁸", "9": "⁹"}

  /**
   * A power of ten written with a superscript exponent: `0.001` → `"10⁻³"`.
   * Use it as a log scale's `tickFormat` when every tick is a power of ten
   * ({@link logAxis} does).
   *
   * @param {number} value - A positive number. The exponent is
   *   `Math.round(Math.log10(value))`, so a value that is not a power of
   *   ten is labelled as the nearest one (`3000` → `"10³"`).
   * @returns {string} `"10"` followed by the exponent in superscript
   *   digits (`1` → `"10⁰"`). Not validated: zero or a negative number
   *   gives an exponent of `-Infinity` or `NaN`, and a label that drops the
   *   characters with no superscript form.
   */
  const powerOfTen = (value) => {
    let exponent = ""
    for (const ch of String(Math.round(Math.log10(value)))) exponent += SUPERSCRIPTS[ch] ?? ""
    return `10${exponent}`
  }

  /**
   * An Observable Plot log scale over `[lo, hi]` with a tick at each power
   * of ten inside the domain and none outside, labelled by
   * {@link powerOfTen}. Pass it as a `Plot.plot` scale: `x: logAxis(1, 1e6)`.
   *
   * @param {number} lo - The low end of the domain, positive.
   * @param {number} hi - The high end of the domain, above `lo`.
   * @param {Object} [options] - `every` and `pad` are read here; every
   *   other key is a Plot scale option (`label`, `labelAnchor`,
   *   `tickFormat`, ...) laid over the result, so it can replace `ticks`,
   *   `tickFormat` or `domain` too.
   * @param {number} [options.every=1] - Tick only the exponents that are
   *   multiples of this: `2` ticks 10⁻², 10⁰, 10², ... For an axis spanning
   *   too many decades to label each one.
   * @param {number} [options.pad=1] - Widens the domain to
   *   `[lo / pad, hi * pad]`, so data at the bounds doesn't sit on the
   *   frame. Ticks are the powers of ten inside the widened domain.
   * @returns {{type: "log", domain: number[], ticks: number[], tickFormat: Function}}
   *   plus the scale options given. `ticks` is empty when the domain holds
   *   no power of ten (or no ticked one). Not validated: a non-positive
   *   bound gives `NaN` or infinite loop bounds and an empty `ticks`.
   */
  const logAxis = (lo, hi, options = {}) => {
    const {every = 1, pad = 1, ...scale} = options
    const domain = [lo / pad, hi * pad]
    const ticks = []
    const first = Math.ceil(Math.log10(domain[0]) - 1e-9)
    const last = Math.floor(Math.log10(domain[1]) + 1e-9)
    if (Number.isFinite(first) && Number.isFinite(last)) {
      for (let k = first; k <= last; k++) {
        if (k % every === 0) ticks.push(10 ** k)
      }
    }
    return {type: "log", domain, ticks, tickFormat: powerOfTen, ...scale}
  }

  Object.assign((globalThis.VM ??= {}).plotting ??= {}, {logAxis, powerOfTen})
})(window)
