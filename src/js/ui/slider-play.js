/**
 * Copyright (c) 2026 Apurva Nakade. All rights reserved.
 * Released under Apache 2.0 license as described in the file LICENSE.
 * Authors: Apurva Nakade
 */

(function attachVM(globalThis) {
  // Gives every slider a play/pause button that sweeps it end to end, so the
  // animation a page is really about -- Newton's iterates, an ODE solution
  // refining as n grows, a point tracing a parametric curve, a filter's alpha
  // sliding from "trust the model" to "trust the measurement" -- is one click
  // rather than a manual drag.
  //
  // Playback is *rate*-based, not step-based: a sweep lasts a wall-clock
  // duration and each animation frame asks where the thumb should be by now.
  // The older design ticked a fixed setInterval and advanced a fixed number of
  // slider steps, which meant every page had to hand-tune that number to its
  // own step grid (a t slider divided into 500 steps needed "5" where an
  // n slider of 20 needed "1"), and exposed the tuning as a text box the
  // reader had to type into. Duration-based pacing derives all of that from
  // the slider's own min/max/step, so there is nothing per-page left to say
  // and the speed control can be a plain set of presets on the button itself.
  //
  // Delegated and self-installing: these sliders are created at runtime by
  // Observable Inputs and are destroyed and rebuilt whenever an upstream field
  // changes (see the viewof-recreation note in js/ui/apply-example.js), so
  // there is no one moment at which they all exist to be wired up.

  // ── Pure playback arithmetic ──────────────────────────────────────
  // Exported so it can be unit-tested without a DOM.

  const MIN_SWEEP_MS = 2000
  const MAX_SWEEP_MS = 10000
  // Roughly how long one distinct value should be on screen at x1, before the
  // clamp above takes over. Chosen to land a typical ~20-stop iteration slider
  // near the 250ms/step the fixed-interval version used, so a familiar page
  // keeps its familiar pace.
  const MS_PER_STOP = 350

  // How many distinct values the slider can take. Used both for the sweep
  // duration and for the chart tween below.
  const stopCount = ({min, max, step}) => {
    if (!Number.isFinite(min) || !Number.isFinite(max)) return 0
    const span = max - min
    if (!(span > 0)) return 0
    let increment = step
    // A slider with step="any" (or none) has no grid of its own; a hundred
    // stops is smooth enough to read as continuous at any sweep length.
    if (!Number.isFinite(increment) || increment <= 0) increment = span / 100
    const stops = Math.round(span / increment)
    if (!Number.isFinite(stops) || stops < 1) return 0
    return stops
  }

  // Total time for one end-to-end sweep, in ms. Zero means "this slider can't
  // be swept" (a degenerate range -- e.g. a "Max" of 1 leaves a [0, 0]
  // slider), and the caller stops rather than spinning a timer that can never
  // move.
  /**
   * Total length of one end-to-end sweep of a slider, in ms: 350 ms per
   * stop, clamped to 2–10 s, divided by `speed`. A page that knows how long
   * its sweep should last (a time slider replaying a second of motion) gives
   * `sweepMs`, which replaces the stop-count rule and its clamp.
   *
   * @param {Object} args
   * @param {number} args.min
   * @param {number} args.max
   * @param {number} args.step - Non-finite or `<= 0` means `step="any"`;
   *   the sweep then uses 100 stops.
   * @param {number} args.speed - A multiplier; non-finite or `<= 0` is treated as `1`.
   * @param {number} [args.sweepMs] - The sweep's length at speed 1, in ms,
   *   in place of the stop-count rule; it is not clamped. Omitted,
   *   non-finite or `<= 0`: the stop-count rule applies.
   * @returns {number} `0` when the slider can't be swept (`max <= min`, or
   *   a non-finite bound).
   */
  const playbackDuration = ({min, max, step, speed, sweepMs}) => {
    const stops = stopCount({min, max, step})
    if (stops === 0) return 0
    let rate = speed
    if (!Number.isFinite(rate) || rate <= 0) rate = 1
    if (Number.isFinite(sweepMs) && sweepMs > 0) return sweepMs / rate
    let duration = stops * MS_PER_STOP
    if (duration < MIN_SWEEP_MS) duration = MIN_SWEEP_MS
    if (duration > MAX_SWEEP_MS) duration = MAX_SWEEP_MS
    return duration / rate
  }

  // Where the thumb should be after `elapsed` ms of a sweep that began at
  // fraction `start` of the track. Returns the value snapped to the slider's
  // own step grid, the direction it is currently travelling (for a bounce),
  // and whether the sweep is finished.
  /**
   * Where a sweep's thumb should be after `elapsed` ms.
   *
   * @param {Object} args
   * @param {number} args.min
   * @param {number} args.max
   * @param {number} args.step - As in {@link playbackDuration}.
   * @param {number} args.elapsed - Milliseconds since the sweep started.
   * @param {number} args.duration - From {@link playbackDuration}.
   * @param {"once"|"loop"|"bounce"} args.mode - Anything else behaves as `"once"`.
   * @param {number} args.start - Where the sweep began, as progress along
   *   the track: `0`..`1` going up; for a bounce, `1`..`2` is the return
   *   leg (`2 - f` is fraction `f` on the way down).
   * @returns {{value: number, direction: 1|-1, done: boolean}} `value` is
   *   snapped to the step grid and clamped into `[min, max]`; `direction`
   *   is `-1` only on a bounce's return leg; `done` is `true` once a
   *   `"once"` sweep reaches the end, and for any degenerate input.
   */
  const playbackFrame = ({min, max, step, elapsed, duration, mode, start}) => {
    if (!Number.isFinite(min) || !Number.isFinite(max)) {
      return {value: min, direction: 1, done: true}
    }
    const span = max - min
    if (!(span > 0) || !Number.isFinite(duration) || duration <= 0) {
      return {value: min, direction: 1, done: true}
    }
    let increment = step
    if (!Number.isFinite(increment) || increment <= 0) increment = span / 100

    let from = start
    if (!Number.isFinite(from)) from = 0
    let progress = from + (Number.isFinite(elapsed) ? elapsed : 0) / duration

    let position
    let direction = 1
    let done = false
    if (mode === "loop") {
      position = progress - Math.floor(progress)
    } else if (mode === "bounce") {
      // A triangle wave: the first unit of progress runs up the track, the
      // next runs back down, and so on forever.
      const cycle = progress - 2 * Math.floor(progress / 2)
      if (cycle <= 1) {
        position = cycle
      } else {
        position = 2 - cycle
        direction = -1
      }
    } else {
      position = progress
      if (position >= 1) {
        position = 1
        done = true
      }
    }
    if (position < 0) position = 0

    // Snapped by counting whole steps from `min` rather than by accumulating:
    // repeatedly adding 0.01 drifts off the grid the slider's own number
    // readout snaps to, and the drift compounds over a long sweep.
    const index = Math.round((min + position * span - min) / increment)
    let value = min + index * increment
    // 0.1 + 0.2 lands on 0.30000000000000004, which the readout would show in
    // full. Twelve digits is far more precision than any slider on the site
    // has, so this only ever trims float noise.
    value = Number(value.toPrecision(12))
    if (value > max) value = max
    if (value < min) value = min
    return {value, direction, done}
  }

  const MODE_NAMES = ["once", "loop", "bounce"]
  const SPEEDS = [0.25, 0.5, 1, 2, 4]
  // The version of what localStorage["vm-playback"] holds. Version 2 stores
  // `mode` only when the reader picked it; earlier versions stored no `v` and
  // always stored `mode`, so an unmarked "once" may be nothing but the
  // built-in default.
  const STORAGE_VERSION = 2

  /**
   * Which mode a slider's sweep runs in: the reader's own choice when they
   * have made one, otherwise the page's default for that slider, otherwise
   * `"once"`.
   *
   * @param {Object} args
   * @param {string} [args.chosen] - The mode the reader picked in the
   *   playback menu, on any page of the site; `undefined` when they never
   *   picked one.
   * @param {string} [args.fallback] - The slider's `data-vm-play-mode`.
   * @returns {"once"|"loop"|"bounce"} `chosen` when it is one of the three
   *   modes, else `fallback` when it is, else `"once"`.
   */
  const playbackMode = ({chosen, fallback}) => {
    if (MODE_NAMES.includes(chosen)) return chosen
    if (MODE_NAMES.includes(fallback)) return fallback
    return "once"
  }

  /**
   * The reader's playback preferences, read from what
   * `localStorage["vm-playback"]` holds. That is `{v: 2, speed}`, plus
   * `mode` once the reader has picked one. Earlier versions stored
   * `{speed, mode}` with no `v`, and stored `mode` even when it was only the
   * built-in `"once"`: their `speed` is kept, and so is a `"loop"` or
   * `"bounce"` (which they saved only when the reader picked it), but their
   * `"once"` is not a pick and is dropped.
   *
   * @param {string|null} raw - The stored string; `null` when nothing is stored.
   * @returns {{speed?: number, mode?: "once"|"loop"|"bounce"}} `speed` when
   *   one of the menu's speeds (0.25, 0.5, 1, 2, 4) is stored; `mode` when
   *   the reader picked one. `{}` for anything unreadable.
   */
  const playbackSettings = (raw) => {
    const out = {}
    if (typeof raw !== "string" || raw === "") return out
    let stored = null
    try {
      stored = JSON.parse(raw)
    } catch (err) {
      return out
    }
    if (!stored || typeof stored !== "object") return out
    if (SPEEDS.includes(stored.speed)) out.speed = stored.speed
    if (!MODE_NAMES.includes(stored.mode)) return out
    if (stored.v === STORAGE_VERSION || stored.mode !== "once") out.mode = stored.mode
    return out
  }

  /**
   * `VM.ui.playbackTweenMs` -- the chart transition length, in ms, that
   * {@link VM.plotting.layout} should use right now: `0` while no sweep is
   * running, otherwise 90% of the gap between consecutive slider values,
   * capped at 300. Read it; don't set it.
   *
   * @type {number}
   */
  Object.assign((globalThis.VM ??= {}).ui ??= {}, {playbackDuration, playbackFrame, playbackMode, playbackSettings, playbackTweenMs: 0})

  // Everything below is DOM side effects. scripts/load-vm.mjs runs every file
  // listed in src/manifest.mjs against a minimal `document` stub so the unit
  // tests can exercise the real functions above, so bail out before touching
  // anything that stub doesn't have.
  if (typeof document === "undefined") return
  if (typeof document.querySelectorAll !== "function") return
  if (typeof document.createElement !== "function") return

  // ── Chrome ────────────────────────────────────────────────────────

  // Every slider that lives in a controls panel or a chart-overlay bar, which
  // between them is every slider on the site. An individual one opts out with
  // data-vm-play="off" on itself or any ancestor. data-vm-play-duration="<ms>",
  // also on itself or any ancestor, sets how long its sweep lasts at 1x: the
  // stop-count pacing suits a slider of iterations, but a time slider should
  // replay its motion at a pace the page chooses, however fine its step.
  // data-vm-play="auto" starts the sweep by itself whenever the slider's
  // chart comes into view, and data-vm-play-mode="loop" (or "bounce",
  // "once") is that slider's mode until the reader picks one: together they
  // make an animation that is simply running when the reader reaches it.
  // The speed/mode popover needs the native popover API, and degrades to
  // "no popover at all" without it rather than to something broken. Without
  // support the [popover] attribute is inert, so the panel would have no UA
  // `display: none` to hide it while closed and would sit on the page
  // permanently -- and `matches(":popover-open")` throws a DOMException on a
  // pseudo-class the browser doesn't know, rather than returning false. The
  // play button itself needs none of this and still works; the reader just
  // gets the stored (or default) speed and mode.
  const SUPPORTS_POPOVER = typeof HTMLElement !== "undefined" &&
    Object.prototype.hasOwnProperty.call(HTMLElement.prototype, "popover")

  const SLIDER_SELECTOR = '.ojs-panel input[type="range"], .ojs-chart-controls input[type="range"]'
  const OPT_OUT_SELECTOR = '[data-vm-play="off"]'
  const DURATION_ATTRIBUTE = "data-vm-play-duration"
  const MODE_ATTRIBUTE = "data-vm-play-mode"

  // Bootstrap Icons (MIT) -- same source as the grip in
  // js/ui/draggable-overlay.js and the fullscreen button.
  const PLAY_PATHS = ["M11.596 8.697l-6.363 3.692c-.54.313-1.233-.066-1.233-.697V4.308c0-.63.692-1.01 1.233-.696l6.363 3.692a.802.802 0 0 1 0 1.393z"]
  const PAUSE_PATHS = ["M5.5 3.5A1.5 1.5 0 0 1 7 5v6a1.5 1.5 0 0 1-3 0V5a1.5 1.5 0 0 1 1.5-1.5zm5 0A1.5 1.5 0 0 1 12 5v6a1.5 1.5 0 0 1-3 0V5a1.5 1.5 0 0 1 1.5-1.5z"]
  const REPLAY_PATHS = [
    "M8 3a5 5 0 1 0 4.546 2.914.5.5 0 0 1 .908-.417A6 6 0 1 1 8 2v1z",
    "M8 4.466V.534a.25.25 0 0 1 .41-.192l2.36 1.966c.12.1.12.284 0 .384L8.41 4.658A.25.25 0 0 1 8 4.466z"
  ]
  const CARET_PATHS = ["M7.247 4.86l-4.796 5.481c-.566.647-.106 1.659.753 1.659h9.592a1 1 0 0 0 .753-1.659l-4.796-5.48a1 1 0 0 0-1.506 0z"]

  const icon = (paths, size) => {
    let out = `<svg viewBox="0 0 16 16" width="${size}" height="${size}" aria-hidden="true" focusable="false">`
    for (const path of paths) out += `<path fill="currentColor" d="${path}"></path>`
    return `${out}</svg>`
  }

  const SPEED_LABELS = {0.25: "¼×", 0.5: "½×", 1: "1×", 2: "2×", 4: "4×"}
  const MODES = [["once", "Once"], ["loop", "Loop"], ["bounce", "Bounce"]]

  // How the reader likes to watch a sweep is a viewing preference, not part of
  // the computation a shared link reproduces -- so it lives in localStorage
  // site-wide (like the sidebar's pin state) rather than in the URL, which is
  // where every input that *does* affect the math goes.
  const STORAGE_KEY = "vm-playback"

  const settings = {speed: 1, mode: "once"}
  // Whether `settings.mode` is the reader's own pick (now or on an earlier
  // visit) rather than the built-in "once". Only a pick overrides a slider's
  // data-vm-play-mode, and only a pick is stored: a reader who changes the
  // speed alone has not asked for "once" everywhere.
  let modeChosen = false

  const readSettings = () => {
    let raw = null
    // Private windows and "block site data" make localStorage itself throw.
    try {
      raw = window.localStorage.getItem(STORAGE_KEY)
    } catch (err) {
      return
    }
    const stored = playbackSettings(raw)
    if (stored.speed !== undefined) settings.speed = stored.speed
    if (stored.mode !== undefined) {
      settings.mode = stored.mode
      modeChosen = true
    }
  }

  const writeSettings = () => {
    try {
      const stored = {v: STORAGE_VERSION, speed: settings.speed}
      if (modeChosen) stored.mode = settings.mode
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(stored))
    } catch (err) {
      // Nothing to do -- the setting still applies for this page view.
    }
  }

  readSettings()

  let panelSeq = 0

  // One entry per enhanced slider: {anchor, close, refresh}. Observable Inputs
  // recreates these views wholesale on every upstream change, so entries have
  // to be dropped as their sliders are replaced -- otherwise this grows for
  // the life of the page, and (since a popover is mounted on <body>, not
  // inside the control) an open panel whose slider just vanished would be
  // left floating with nothing behind it.
  const controls = new Set()

  const prune = () => {
    for (const entry of controls) {
      if (entry.anchor.isConnected) continue
      entry.close()
      controls.delete(entry)
    }
  }

  // Every panel on the page repaints its pressed states from the shared
  // settings, so changing the speed on one slider is visibly the same choice
  // on the next one the reader opens.
  const refreshPanels = () => {
    for (const entry of controls) entry.refresh()
  }

  // ── Playback ──────────────────────────────────────────────────────

  // At most one sweep runs per page: two at once would interleave their
  // updates through the same reactive graph, and on a chart page each update
  // costs a full Plotly react.
  let active = null
  // Whether the running sweep is one the reader started with a play button,
  // which an autoplaying slider coming into view must not take over.
  let activeByReader = false

  // `reason` says why the running sweep stops: "reader" (the reader pressed
  // play on another slider), "auto" (another slider autoplayed) or "hidden"
  // (the tab was hidden). Only "reader" holds an autoplaying slider; after
  // "hidden" it resumes when the tab comes back.
  const stopActive = (reason) => {
    if (active) active.stop(reason)
  }

  // Autoplaying sliders the reader has paused, keyed by the panel or controls
  // bar around them (the markup's own div). Observable Inputs recreates a
  // slider, and its form, whenever an upstream input changes, so a hold kept
  // on either would be forgotten and the new slider would start again.
  const heldHolders = new WeakSet()
  const holderOf = (input) => input.closest(".ojs-panel, .ojs-chart-controls") ?? input.closest("form")

  // Charts are tweened by Plotly using VM.plotting.layout()'s `transition`,
  // which is a flat 300ms. During a sweep that is longer than the gap between
  // two values, so every tween is cut off by the next one and the chart reads
  // as lagging rather than animating. Publishing the gap here lets the shared
  // layout tween for exactly as long as it has -- read at call time, so the
  // load order of these two files doesn't matter.
  const setTween = (durationMs, stops) => {
    let tween = 0
    if (durationMs > 0 && stops > 0) {
      // Slightly short of the real gap, so each tween settles just before the
      // next value arrives instead of being interrupted by it.
      tween = (durationMs / stops) * 0.9
      if (tween > 300) tween = 300
    }
    globalThis.VM.ui.playbackTweenMs = tween
  }

  const bounds = (input) => globalThis.VM.ui.sliderBounds(input)
  // The page's sweep length for this slider, or undefined to pace it by its
  // stop count. Read at every start and speed change, not once, so a page may
  // change the attribute. An unusable value (NaN, 0) falls back in
  // playbackDuration.
  const sweepMsOf = (input) => {
    const holder = input.closest(`[${DURATION_ATTRIBUTE}]`)
    if (!holder) return undefined
    return Number(holder.getAttribute(DURATION_ATTRIBUTE))
  }
  // The mode this slider sweeps in right now (see playbackMode).
  const modeOf = (input) => {
    const holder = input.closest(`[${MODE_ATTRIBUTE}]`)
    let fallback
    if (holder) fallback = holder.getAttribute(MODE_ATTRIBUTE)
    let chosen
    if (modeChosen) chosen = settings.mode
    return playbackMode({chosen, fallback})
  }
  // data-vm-play on the slider or its nearest ancestor that has one: "off"
  // anywhere above opts out (OPT_OUT_SELECTOR), "auto" on the nearest starts
  // the sweep by itself.
  const autoplays = (input) => {
    const holder = input.closest("[data-vm-play]")
    if (!holder) return false
    return holder.getAttribute("data-vm-play") === "auto"
  }
  const prefersReducedMotion = () => {
    if (typeof window.matchMedia !== "function") return false
    return window.matchMedia("(prefers-reduced-motion: reduce)").matches
  }

  const enhance = (input) => {
    if (input.dataset.vmPlayReady === "1") return
    if (input.closest(OPT_OUT_SELECTOR)) return
    const form = input.closest("form")
    if (!form) return
    input.dataset.vmPlayReady = "1"

    const wrap = document.createElement("span")
    wrap.className = "vm-play"

    const button = document.createElement("button")
    button.type = "button"
    button.className = "vm-play-button"

    const more = document.createElement("button")
    more.type = "button"
    more.className = "vm-play-more"
    more.innerHTML = icon(CARET_PATHS, 9)
    more.setAttribute("aria-haspopup", "true")
    more.setAttribute("aria-expanded", "false")
    more.setAttribute("aria-label", "Playback speed and mode")
    more.title = "Playback speed and mode"

    const panel = document.createElement("div")
    panel.className = "vm-play-panel"
    // The native popover API, for one specific reason: a top-layer element is
    // not clipped by ANY ancestor. Quarto wraps every OJS cell output in
    // `.cell-output-display`, which it gives `overflow: auto` so wide output
    // scrolls -- that makes it a scroll container, and a scroll container
    // clips descendants that escape its box. This panel opens well above its
    // own ~37px-tall cell, so nested-and-absolutely-positioned it was clipped
    // away almost entirely (what showed was the sliver still inside the
    // cell's box). Nothing about z-index or stacking order fixes that; only
    // leaving the clip behind does. The top layer also makes it immune to the
    // same trap from `overflow`, `transform`, `filter` or `contain` on any
    // future wrapper, which is why this is preferred over re-parenting the
    // panel to <body> by hand.
    if (SUPPORTS_POPOVER) {
      panel.setAttribute("popover", "auto")
      panelSeq += 1
      panel.id = `vm-play-panel-${panelSeq}`
      // Letting the button drive the popover declaratively hands the browser
      // toggling AND light dismiss (click-outside, Escape, closing whichever
      // other popover was open) -- all of which this file used to hand-roll.
      more.setAttribute("popovertarget", panel.id)
    }

    // Deliberately NOT appended to `wrap`: the popover is mounted at the top
    // level when opened (see openPanel). A .ojs-chart-controls bar carries
    // backdrop-filter, and a backdrop-filtered element becomes its own render
    // surface that CLIPS descendants to its own bounds -- an absolutely
    // positioned child extending above the bar is simply not painted, so the
    // popover was invisible apart from the sliver overlapping the bar itself.
    if (SUPPORTS_POPOVER) wrap.append(button, more, panel)
    else wrap.append(button)

    // "idle" | "playing" | "done" -- `done` is a finished once-mode sweep,
    // which shows a replay glyph so a stopped animation says why it stopped
    // rather than looking indistinguishable from one never started.
    let state = "idle"
    let frame = null
    let startedAt = 0
    let startFraction = 0
    let duration = 0
    let stops = 0
    // Which way a bounce is heading, so a re-anchor mid-sweep (a speed
    // change) keeps going that way instead of turning back up.
    let direction = 1

    const setButtonState = () => {
      let paths = PLAY_PATHS
      let label = "Play"
      if (state === "playing") {
        paths = PAUSE_PATHS
        label = "Pause"
      } else if (state === "done") {
        paths = REPLAY_PATHS
        label = "Replay"
      }
      button.innerHTML = icon(paths, 14)
      button.setAttribute("aria-pressed", state === "playing" ? "true" : "false")
      button.setAttribute("aria-label", label)
      button.title = label
      button.classList.toggle("vm-playing", state === "playing")
    }

    const stop = (nextState) => {
      if (frame !== null) {
        cancelAnimationFrame(frame)
        frame = null
      }
      if (active === controller) {
        active = null
        activeByReader = false
        setTween(0, 0)
      }
      state = nextState || "idle"
      setButtonState()
    }

    // An autoplaying slider stays stopped once the reader stops it, by its
    // button, by taking hold of it, or by pressing play on another slider,
    // until they press play on it again.
    // A slider that doesn't autoplay has nothing to hold, and must not clear
    // the hold of an autoplaying one beside it in the same bar.
    const autoplay = autoplays(input)
    const holder = holderOf(input)
    const setHeld = (on) => {
      if (!autoplay) return
      if (on) heldHolders.add(holder)
      else heldHolders.delete(holder)
    }

    const controller = {
      stop: (reason) => {
        if (reason === "reader") setHeld(true)
        stop("idle")
      }
    }

    // Setting the value and dispatching a real "input" event on the range
    // input is what a drag does: Observable Inputs' own handler updates the
    // form's value and re-dispatches on the form, so OJS reacts identically,
    // and js/ui/range-progress.js repaints the track fill off the same event.
    const setValue = (value) => {
      if (Number(input.value) === value) return
      input.value = String(value)
      input.dispatchEvent(new Event("input", {bubbles: true}))
    }

    // Re-anchors an in-flight sweep to wherever the thumb is now, so a speed
    // change mid-sweep changes the pace without teleporting the thumb.
    const rebase = () => {
      const {min, max, step} = bounds(input)
      duration = playbackDuration({min, max, step, speed: settings.speed, sweepMs: sweepMsOf(input)})
      stops = stopCount({min, max, step})
      const span = max - min
      startFraction = 0
      if (span > 0) startFraction = (Number(input.value) - min) / span
      if (!Number.isFinite(startFraction) || startFraction < 0) startFraction = 0
      if (modeOf(input) === "bounce") {
        if (startFraction > 1) startFraction = 1
        if (direction === -1) startFraction = 2 - startFraction
      } else if (startFraction >= 1) {
        startFraction = 0
      }
      startedAt = performance.now()
      setTween(duration, stops)
    }

    const tick = () => {
      frame = null
      // A cell re-run replaces this slider wholesale; the detached node would
      // still animate happily, driving nothing. Same self-teardown idiom as
      // VM.plotting.autoResize and the drag observers.
      if (!input.isConnected) {
        stop("idle")
        return
      }
      const {min, max, step} = bounds(input)
      const result = playbackFrame({
        min,
        max,
        step,
        elapsed: performance.now() - startedAt,
        duration,
        mode: modeOf(input),
        start: startFraction
      })
      direction = result.direction
      setValue(result.value)
      if (result.done) {
        stop("done")
        return
      }
      frame = requestAnimationFrame(tick)
    }

    // `byReader`: the reader pressed this slider's play button, rather than
    // it starting by itself.
    const start = (byReader) => {
      stopActive(byReader ? "reader" : "auto")
      const {min, max, step} = bounds(input)
      if (playbackDuration({min, max, step, speed: settings.speed, sweepMs: sweepMsOf(input)}) === 0) return
      // A finished once-mode sweep restarts from the beginning, so pressing
      // replay means what it says.
      if (state === "done" || (modeOf(input) !== "bounce" && Number(input.value) >= max)) setValue(min)
      direction = 1
      active = controller
      activeByReader = byReader === true
      rebase()
      state = "playing"
      setButtonState()
      frame = requestAnimationFrame(tick)
    }

    button.addEventListener("click", () => {
      if (state === "playing") {
        setHeld(true)
        stop("idle")
      } else {
        setHeld(false)
        start(true)
      }
    })

    // ── Speed / mode popover ──
    const pills = []

    const addGroup = (title, entries, isCurrent, onPick) => {
      const heading = document.createElement("div")
      heading.className = "vm-play-group"
      heading.textContent = title
      const row = document.createElement("div")
      row.className = "vm-play-pills"
      for (const [value, label] of entries) {
        const pill = document.createElement("button")
        pill.type = "button"
        pill.className = "vm-play-pill"
        pill.textContent = label
        pill.addEventListener("click", () => {
          onPick(value)
          writeSettings()
          refreshPanels()
          if (state === "playing") rebase()
        })
        pills.push({pill, isCurrent: () => isCurrent(value)})
        row.append(pill)
      }
      panel.append(heading, row)
    }

    const speedEntries = []
    for (const speed of SPEEDS) speedEntries.push([speed, SPEED_LABELS[speed]])
    addGroup("Speed", speedEntries, (value) => settings.speed === value, (value) => {
      settings.speed = value
    })
    addGroup("Mode", MODES, (value) => modeOf(input) === value, (value) => {
      settings.mode = value
      modeChosen = true
      // Leaving a finished once-sweep on "replay" after switching to Loop
      // would misdescribe what the button now does.
      if (state === "done") {
        state = "idle"
        setButtonState()
      }
    })

    const refresh = () => {
      for (const {pill, isCurrent} of pills) {
        const on = isCurrent()
        pill.classList.toggle("vm-play-pill-on", on)
        pill.setAttribute("aria-pressed", on ? "true" : "false")
      }
    }
    refresh()

    let reposition = null

    // The lowest y the popover may occupy. Quarto's navbar is fixed, so a
    // panel that merely clears the viewport's top edge can still open
    // underneath it -- which looks exactly like being cut in half.
    const topLimit = () => {
      let limit = 8
      const header = document.querySelector("#quarto-header, .navbar.fixed-top, header.fixed-top")
      if (!header) return limit
      const style = getComputedStyle(header)
      if (style.position !== "fixed" && style.position !== "sticky") return limit
      const box = header.getBoundingClientRect()
      if (box.bottom > limit) limit = box.bottom + 4
      return limit
    }

    // Positioned from script because CSS anchor positioning
    // (anchor-name/position-anchor, which is what this would otherwise be) is
    // not available across browsers yet. Coordinates come from the caret's
    // own viewport rect, which is what a top-layer `position: fixed` element
    // is placed against -- inside a fullscreened chart too.
    const place = () => {
      if (!more.isConnected) return
      const anchor = more.getBoundingClientRect()
      const box = panel.getBoundingClientRect()
      const gap = 6
      // Prefer opening upward -- these bars sit at a chart's bottom edge, so
      // that is usually where the room is -- and flip below when it isn't.
      let top = anchor.top - box.height - gap
      if (top < topLimit()) top = anchor.bottom + gap
      let left = anchor.left
      const maxLeft = window.innerWidth - box.width - 8
      if (left > maxLeft) left = maxLeft
      if (left < 8) left = 8
      panel.style.top = `${top}px`
      panel.style.left = `${left}px`
    }

    // Guarded on support, not just wrapped in try/catch: matches() throws a
    // DOMException for a pseudo-class the browser doesn't recognise.
    const closePanel = () => {
      if (!SUPPORTS_POPOVER) return
      if (panel.matches(":popover-open")) panel.hidePopover()
    }

    // Everything the popover needs is driven off this one event, which fires
    // for a browser-initiated light dismiss exactly as it does for a click on
    // the button -- so there is no path that opens or closes the panel
    // without this running.
    panel.addEventListener("toggle", (event) => {
      const open = event.newState === "open"
      more.setAttribute("aria-expanded", open ? "true" : "false")
      if (open) {
        refresh()
        place()
        reposition = () => place()
        // Capture phase, so this also sees scrolling inside any scrollable
        // ancestor rather than only the document.
        window.addEventListener("scroll", reposition, true)
        window.addEventListener("resize", reposition)
        return
      }
      if (!reposition) return
      window.removeEventListener("scroll", reposition, true)
      window.removeEventListener("resize", reposition)
      reposition = null
    })

    // Taking hold of the slider is a clear "I'll drive" -- keep sweeping and
    // the two would fight over the value. Our own updates go through
    // dispatchEvent and trigger neither of these.
    const hold = () => {
      setHeld(true)
      stop("idle")
    }
    input.addEventListener("pointerdown", hold)
    input.addEventListener("keydown", hold)

    controls.add({anchor: wrap, close: closePanel, refresh})

    setButtonState()
    // Inserted before whichever form-level element holds the range input, so
    // this works whether Observable Inputs puts the range and its number
    // readout directly in the form or inside a wrapper div. sliders.css turns
    // .vm-has-play into a wrapping flex row and lets the element after the
    // button grow, rather than depending on that structure either.
    let anchor = input
    while (anchor.parentElement !== form && anchor.parentElement) anchor = anchor.parentElement
    form.insertBefore(wrap, anchor)
    form.classList.add("vm-has-play")

    // ── Autoplay ──
    // Plays while the chart is in view and stops when it leaves, so a page
    // of several animations runs only the one being looked at and a looping
    // sweep doesn't redraw a chart far up the page. Never under reduced
    // motion: the reader presses play there, like on any other slider.
    if (!autoplay) return
    if (prefersReducedMotion()) return
    if (typeof IntersectionObserver !== "function") return
    // The chart block when there is one: a controls bar can be on screen
    // while the chart under it is still below the fold.
    const watched = input.closest(".ojs-chart-block") ?? form
    let inView = false
    const resume = () => {
      if (!inView || heldHolders.has(holder) || state === "playing") return
      if (document.visibilityState === "hidden") return
      // Never take over a sweep the reader started on another slider.
      if (active && activeByReader) return
      start(false)
    }
    // Starts once a quarter of the block shows; stops only when none of it
    // does, so a block straddling the edge of the screen doesn't flicker
    // between the two.
    const observer = new IntersectionObserver((entries) => {
      if (!input.isConnected) {
        observer.disconnect()
        return
      }
      for (const entry of entries) {
        if (entry.intersectionRatio >= 0.25) {
          inView = true
          resume()
        } else if (!entry.isIntersecting) {
          inView = false
          if (state === "playing") stop("idle")
        }
      }
    }, {threshold: [0, 0.25]})
    observer.observe(watched)
    // The tab coming back: the visibilitychange handler below stopped the
    // sweep when it was hidden.
    const onVisible = () => {
      if (!input.isConnected) {
        document.removeEventListener("visibilitychange", onVisible)
        return
      }
      resume()
    }
    document.addEventListener("visibilitychange", onVisible)
  }

  // A sweep left running in a background tab keeps re-rendering a chart
  // nobody is looking at.
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") stopActive("hidden")
  })

  globalThis.VM.ui.whenAdded(SLIDER_SELECTOR, enhance, {beforeScan: prune})
})(window)
