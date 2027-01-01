<!--
Copyright (c) 2026 Apurva Nakade. All rights reserved.
Released under Apache 2.0 license as described in the file LICENSE.
Authors: Apurva Nakade
-->

# CLAUDE.md

Notes for working on mathviz itself: the shared chart/control/numerics library behind [Visual Math Lab](https://github.com/apurvanakade/VisualMathLab), usable by other sites.

- **Two shipping forms, one source tree:**
  - a Quarto extension: `_extensions/mathviz/`, installed with `quarto add apurvanakade/mathviz`, enabled with `filters: [mathviz]`;
  - a plain script bundle: `dist/mathviz.js` + `dist/mathviz.css` and their `.min` twins, served from jsDelivr by tag.
- **Who reads what:**
  - `README.md`: the front door, with the quick start.
  - `starter/`: the clone-and-go site a newcomer copies, one page per pattern.
  - `docs/`: the consumer-facing guide and API reference, published to GitHub Pages. The guide says only what to write; the reference (including `reference/internals.qmd`) holds every mechanism. Keep technical detail out of the guide pages.

## Where this code is authored

- **Here.** Every site that uses mathviz (Visual Math Lab, Monte Carlo Methods, ...) is a consumer that installs a tagged release. Nothing is mirrored into this repository.
- A new function starts in a site's own page code and moves here when a second site wants it or it is plainly generic.
- Chrome only one site uses stays in that site (Visual Math Lab keeps its split layout and phone notice in its own `_chrome/`).
- A change to `src/` carries its code, its `docs/reference/` entry and its `CHANGELOG.md` line together (enforced: see the rules below).

## Commands

- **`npm test`**: `node --test` over every `*.test.js` (`src/**` and `scripts/`).
  - Tests load the real source files through `scripts/load-vm.mjs` (indirect `eval` into a stubbed `window`, in manifest order); nothing is re-implemented.
  - Needs `npm install` once: `mathjs` for the expression tests, `esbuild` for the build.
- **`npm run build`** (`scripts/build.mjs`): run it after any change that feeds the build. It
  - concatenates `src/js/**` and `src/css/**`, in `src/manifest.mjs` order, into `dist/mathviz.{js,css}` (readable, every comment) and syntax-checks the JS;
  - minifies both with esbuild (the one build dependency) into `dist/mathviz.min.{js,css}` + `mathviz.min.js.map`;
  - fills `src/theme/theme.scss` from `tokens.css` into `dist/theme/mathviz-{light,dark}.scss`;
  - copies the three minified files into `_extensions/mathviz/dist/` (the extension loads only those), and `dist/theme`, `src/fonts` and `src/chrome` into `_extensions/mathviz/{theme,fonts,chrome}/`;
  - mirrors the whole extension into `starter/_extensions/mathviz/` (what `quarto add` would install there).
  - All of that output is committed, and CI fails if any of it is stale. Never hand-edit it.
- **`npm run check`**: test + build + `git diff --exit-code` on the built files. CI runs it, plus the two renders and `test:layout`.
- **`quarto render`**: the docs site (`docs/**/*.qmd`) into `_site/` (gitignored); `quarto preview` for live reload.
  - The root `_quarto.yml` makes the repo the Quarto project, so `_extensions/` is found with no install step.
  - Every docs page uses the library, so this is the broadest smoke test.
  - OJS errors show only in a browser: serve `_site/` over HTTP (module scripts don't load from `file://`) and check the console. A failed cell renders with class `.observablehq--error`.
- **`quarto render starter`**: the starter is its own Quarto project (own `_quarto.yml`, outside the root render allowlist) using the mirrored extension, the way a consumer has it.
- **`npm run test:layout`** (`scripts/check-layout.mjs`): layout bugs throw nothing, so `npm test` can't see them; this checks them in headless Chromium.
  - It renders two fixture sites, after copying `_extensions/mathviz/` into each (gitignored):
    - `fixtures/layout/`: its own Quarto project with every layout-affecting chrome option on;
    - `fixtures/page-options/`: no project `mathviz:`; its one page turns the cloud on with `mathviz-page:` alone.
    - `fixtures/no-crumbs/`: the rail with `website: bread-crumbs: false`, which Quarto reads only from the project.
  - `--no-render` reuses the last render.
  - Needs Playwright installed globally once (`npm install -g playwright@1.64.0 && playwright install chromium`). It is not a dependency; `scripts/playwright.mjs` loads the global copy.
  - A new piece of chrome, or a layout rule a consumer depends on, gets a fixture page or a check here. To confirm a check still bites, break the rule in the rendered `_site/` CSS and run with `--no-render`.
  - What it checks:
    - sliders: tracks at least 100px and 35% of their control at desktop and phone width; every playback popover paints at its own coordinates; no slider below its chart;
    - no sideways scroll at 390px;
    - chart blocks in a `layout-ncol` row (`multi.qmd`), as the cells themselves and inside captioned subfigures: side by side on a desktop, stacked at full width on a phone;
    - rail: Quarto's phone breadcrumb bar hidden under the rail with one crumb, kept with two (`crumbs.qmd`, the one page in a sidebar section); the sidebar and rail start under whichever bar shows; on a phone the title shows once, clear of the rail, breadcrumbs on or off (`fixtures/no-crumbs/`);
    - listings: grid cards capped at `--vm-card-width`, titles flush left, one column on a phone; the category cloud above the grid, "All" first, filtering, each word at its count step's size and the selected entry in a color of its own; a card's tag scrolls back to just below the navbar, with and without reduced motion (and above a page's only listing when that one has a custom template);
    - embed: `?embed=1`/`?embed=<id>` shows only that `.vm-app`, filling the width of a frame that doesn't scroll; a framed app takes the color scheme its host asks for (`theme=dark`, then a posted message) without storing it;
    - the Share dialog's links and snippet;
    - the theme's reading rhythm on a math-heavy page (`prose.qmd`): lines with inline math at the paragraph's line height, math at 110%, one gap around every callout/theorem/table, none under a heading, one end-of-proof mark per proof and none on a remark or solution;
    - smooth scroll, on the same page: a same-page link scrolls rather than jumps; a link up the page stops its target below the navbar; a link into the page (`prose.html#exr-ci`) ends with its target below the navbar after content above it renders, and lets go once the reader scrolls; Back returns to the line left. On `no-rail.qmd` (`smooth-scroll: false`) links jump;
    - `vm-figure-row` (`modebar.qmd`'s `#figure-row`): two figures side by side on a desktop, stacked at 390px, both on screen side by side in fullscreen;
    - `VM.ui.staticFigure` (`modebar.qmd`'s `#static-figure`, `#static-figure-wide`): the figure centered in its column, its title and chart centered in it (a key wider than the chart included); a row of charts side by side on a desktop, stacked at 390px, both on screen side by side in fullscreen;
    - link previews (`preview.qmd`, whose links point at `preview-target.qmd` and `prose.qmd`): a hovered link's card shows the target's cover, title and opening text inside the window; a link to a section shows that section, a link to an app the section it sits in, and a link to an off-screen section of the same page that section, while one that is on screen gets none; math is typeset; links to this page, another site, the navbar, a `vm-no-preview` element, a `role="dialog"` banner, an SVG `<a>` and a grid listing's card (`cards.html`) get none; the card closes when the pointer leaves; with `?embed=1` a pointer over a link fetches nothing (the filter must add `link-preview` after `embed`, whose `html.vm-embed` it reads).
- **Trying the extension in another Quarto project**: `quarto add /path/to/mathviz --no-prompt` from that project. It copies `_extensions/mathviz/` in, so re-run it after each `npm run build`. A symlink at `_extensions/mathviz` is not discovered (Quarto checks `isDirectory()` on the raw dirent).

## Layout and the rules that hold it together

```
_extensions/mathviz/   the Quarto extension: _extension.yml, mathviz.lua; dist/, theme/, fonts/, chrome/ are copied in by the build
dist/                  generated bundle (readable + .min + map) and theme/, committed (jsDelivr target)
src/manifest.mjs       THE load order, for both the build and the tests
src/js/<category>/     one VM.<category>.<fn> per file (exceptions: API surface), IIFE extending window.VM; tests colocated
src/css/               tokens.css (all --vm-* defaults), then panel, chart-block, swatch, legend-controls, static-key, static-figure, draggable-points, modebar, sliders, table, stat-row, flow
src/chrome/            opt-in site chrome (sidebar-rail, sidebar-search, category-cloud, link-preview, embed, share, quiet-apps, quiet-toc + shared site.js) and smooth-scroll, on unless a site turns it off; each its own Lua-added dependency, not in the bundle
src/fonts/             opt-in self-hosted Inter/JetBrains Mono (fonts: true); fonts.test.js guards the url()s
src/theme/theme.scss   the optional Quarto theme's template
scripts/               load-vm.mjs, build.mjs, release.mjs, check-layout.mjs, playwright.mjs, {docs,css,starter}-coverage.test.js
fixtures/              the three sites npm run test:layout renders: layout/, page-options/, no-crumbs/
starter/               clone-and-go Quarto site and the example of every feature: README, _quarto.yml (every site option on), index.qmd + one page per pattern + panels/readouts/prose/gallery, _extensions/mathviz/ (build mirror)
_quarto.yml            the docs site project (output-dir _site, render allowlist)
docs/                  the site: guide pages at the top level, reference/<category>.qmd + reference/internals.qmd
kit/                   what a consumer site copies in: update-mathviz.sh (pre-render hook)
```

### Source files

- **Every `src/js` file is listed in `src/manifest.mjs`**, after anything it reads at load time. `src/manifest.test.js` enforces completeness and the `mustPrecede` constraints.
- **The build inserts a `;` between JS files.** Each is an IIFE ending in a call, `})(window)`, with no trailing semicolon; two in a row parse as `})(window)(function …)`, which is valid syntax, so `node --check` can't catch it.
- **Every file adds its members in place**: `Object.assign((globalThis.VM ??= {}).<category> ??= {}, {fn})`, never `globalThis.VM = {...}`. Replacing it leaves earlier references (a chrome script's `VM`, a page's `const plotting = VM.plotting`) pointing at a stale copy.
- **The version lives in three places**: `package.json`, `_extensions/mathviz/_extension.yml`, `VERSION` in `mathviz.lua`. The build refuses to run unless they agree. The version names the `site_libs/quarto-contrib/mathviz-<version>/` folder in a consumer's output, which is what busts their cache on upgrade.
- **Every new file starts with the license header for its type** (CONTRIBUTING.md).

### The Lua filter

- **Everything the filter loads is deferred.** math.js and Plotly (raw `head` tags with `defer`) and the bundle (`scripts = {{path = …, attribs = {defer = ""}}}`) run in document order, before Quarto's OJS runtime module below them. A synchronous bundle behind deferred Plotly would install the patch only at `DOMContentLoaded`, after an OJS cell may already have drawn.
- **The vendors load only on OJS pages.** `plotly`/`mathjs` default to `"auto"`; `true` or a URL forces them. The filter is a `Pandoc` function so it can look for the `<script type="ojs-module-contents">` raw block Quarto compiles `{ojs}` cells into.
- **One html dependency per vendor `<script>` tag** (`mathviz-mathjs`, `mathviz-plotly`, and `mathviz-referrer` for the optional meta), each before the `mathviz` dependency that carries the bundle. Quarto facts that force this shape (verified against Quarto 1.11.9's source):
  1. `quarto.doc.include_text("in-header", ...)` lands in `header-includes`, emitted below the whole dependency block. A Plotly tag added that way loads after `mathviz.js`, and `plotly-fullscreen-button.js` patches `Plotly.newPlot` the moment it runs.
  2. Within one dependency, `scripts` are emitted before `head`, so the tags can't share the bundle's dependency.
  3. `injectHtml` iterates a live `children` collection while moving nodes out of it, so a `head` string with several tags loses every second one.
  4. `scripts`/`stylesheets` entries must be local files (Quarto copies them), hence raw `<script>` tags in `head` for the CDN URLs.
  5. A head-only dependency creates no `site_libs` folder.
- **Options are `mathviz:` in `_quarto.yml` and `mathviz-page:` in a page's front matter, never `mathviz:` on a page.**
  - Quarto lets a page's value for a key it doesn't know replace the project's whole map, so a page-level `mathviz:` silently drops every project option on that page.
  - `mergedOptions` in `mathviz.lua` lays `mathviz-page:` over `mathviz:` key by key. Every option is read through it; a new one must be too.
  - Every doc or example of a per-page option shows `mathviz-page:`.
  - `test:layout` checks that the layout fixture's `cards.qmd`, which sets its cloud that way, keeps the project's options.

### CSS

- **Extension CSS loads before a project's `css:` files but after its compiled theme SCSS.** So every default in `src/css/tokens.css` is wrapped in `:where()` (zero specificity): a consumer's plain `:root { --vm-x: ... }` must win whatever the order. Don't unwrap them.
- **Dark mode is one selector list in two places**: `settings.darkSelector` in `src/js/plotting/chart-theme.js` and the `:where(...)` block in `src/css/tokens.css`. Change both or neither.
  - Default: `body.quarto-dark` (Quarto's toggle), `html[data-bs-theme="dark"]`/`body[data-bs-theme="dark"]` (Bootstrap 5.3), `html.vm-dark`/`body.vm-dark` (anyone else).
  - Root-scoped on purpose, never a bare `[data-bs-theme="dark"]`/`.vm-dark`: Quarto sets that attribute on its `<nav>` to force a dark navbar on a light page, and custom properties inherit, so an unscoped match would leak the dark palette into that navbar.
- **`src/css` targets Quarto OJS and Observable Inputs markup on purpose**: `.cell-output-display` (Quarto's per-cell output wrapper), `.quarto-layout-cell`, `form[class^="oi-"]` (Observable Inputs' generated forms). Quarto OJS is the primary host; the rules are harmless elsewhere.
- **Out-specify Observable Inputs.** It injects its `.oi-<hash>` rules into `<head>` at runtime, after any stylesheet, so a rule that ties on specificity loses silently, and only in the browser. Scope under `.ojs-panel`/`.ojs-chart-controls` plus `form[class^="oi-"]`, or use `!important`, as the existing rules do.

### Documentation that must keep up

- **Every public function has a JSDoc block** in the style of `src/js/plotting/padded-range.js`: summary, `@param` with types and `[opts.key=default]`, `@returns` with the exact shape, and the edge behaviour (what returns `null`, what isn't validated). The prose comments around it carry the why: don't fold them into the JSDoc or delete them. The build concatenates comments into `dist/`, so they reach consumers.
- **Every `VM.*` member has a `### VM.<category>.<name>(…) {#name}` heading in `docs/reference/<category>.qmd`** (`discreteMath` → `discrete-math.qmd`), added with the member. `scripts/docs-coverage.test.js` loads the bundle, walks `VM`, and fails on a member without a heading or a heading without a member.
- **Every token in `tokens.css` has a row in `docs/theming.qmd`'s live table; every other `--vm-*` property and every `ojs-*`/`vm-*` class the CSS uses is mentioned in `markup.qmd`, `theming.qmd` or `reference/internals.qmd`.** `scripts/css-coverage.test.js` enforces it (comments stripped first). It checks names, not prose: a changed value under an unchanged name still needs the diff read against the guide.
- **Every style feature is shown on a starter page** (`scripts/starter-coverage.test.js`), so `quarto preview starter` shows every feature, light and dark (the starter uses the theme).
  - Covered: every `ojs-*`/`vm-*` class and `data-vm-*` attribute `src/css` or `src/chrome` selects on, every name in `markup.qmd`'s "At a glance" table, every key in `site.qmd`'s "All the keys".
  - Each is written by a starter page or `starter/_quarto.yml`. A name the library writes is instead listed in `shownBy` in the test, with the call, markup or option that makes it, which a starter page then has.
  - A new class fails the test until a page shows it. A changed style needs no new page, but check the page that shows it.
  - `starter/index.qmd` stays the minimal page `docs/first-chart.qmd` walks through: new features go on other pages.
- **A PR that touches `src/` must touch `CHANGELOG.md`**: CI's `changelog` job, skipped by the `no-changelog` label.

## Releasing

1. The **`Release`** workflow (`release.yml`), given a version, runs `scripts/release.mjs`, rebuilds, tests and opens a `release/vX.Y.Z` PR. The script sets the three version files, moves `CHANGELOG.md`'s `[Unreleased]` under the version and bumps the `apurvanakade/mathviz@vX.Y.Z` install snippets.
2. Once that PR reaches `main`, `tag-release.yml` tags the version and `docs.yml` republishes the docs site.

Consumers running `kit/update-mathviz.sh` as a pre-render hook get the newest tag within their installed major version on their next render (a new major needs `MATHVIZ_UPGRADE=1`). Others run `quarto update extension apurvanakade/mathviz@vX.Y.Z`, or bump the tag in their jsDelivr URLs.

## API surface

- **`window.VM` has nine namespaces**, one per `src/js/<category>/` folder: `expressions`, `numerical`, `sampling`, `filters`, `distributions`, `plotting`, `ui`, `mcmc`, `discreteMath`.
- **A new category follows the same pattern**, never flat top-level functions: a new folder, a new `VM.<category>`, a new `docs/reference/<category>.qmd`, a new entry in the `pageFor` map in `scripts/docs-coverage.test.js`.
- **Signatures and behaviour live in each source file's JSDoc** and, with context and live examples, in `docs/reference/`. Don't duplicate them here: this file holds what an editor needs and a consumer doesn't.
- **A `VM.<category>` past ~15 functions gets sub-sections on its reference page** (as `plotting.qmd` and `distributions.qmd` have), not one long flat list.
- **Files that export more than one member, by design:**

  | File | Members |
  |---|---|
  | `plotting/chart-theme.js` | 15: the theme is one concern |
  | `expressions/compile.js` | the five math.js-backed members, which share one private compiler |
  | `distributions/log-gamma.js` | `logGamma`, `logChoose` |
  | `mcmc/autocorrelation.js` | `autocorrelation`, `effectiveSampleSize`, which share one private estimator |
  | `ui/slider-play.js` | `playbackDuration`, `playbackFrame`, `playbackMode`, `playbackSettings`, and the number `playbackTweenMs` |
  | `filters/kalman-1d-filter.js` | `kalman1DStep`, `kalman1DFilter` |
  | `ui/url-params.js` | `urlParam`, `syncUrlParams` |
  | `plotting/plotly-fullscreen-button.js` | the `fullscreenButton` object, `installPlotlyPatch` |
  | `plotting/plot-with-legend.js` | `plotWithLegend` and its two pure helpers |
  | `plotting/anchored-view.js` | `trackView`, `fitView`, `rangeFromRelayout` |
  | `plotting/svg-modebar.js` | two pure helpers, exported for tests |
  | `plotting/log-axis.js` | `logAxis` and `powerOfTen`, its tick format |
  | `ui/draggable-overlay.js` | three |

- `ui/range-progress.js` exports `sliderBounds` (not named after the file), which slider-play shares.

## Invariants and gotchas

Each guards against a failure that throws nothing. `docs/theming.qmd` and `docs/troubleshooting.qmd` explain the consumer-relevant ones; this is the editor's list.

### Chrome

- **Chrome that restyles Quarto's own layout is scoped to a class its script sets.** The sidebar rail rewrites the page grid and `#quarto-sidebar`.
  - Every rule in `sidebar-rail.css` starts with `html.vm-sidebar-rail` (all but the page grid add `:not(.vm-embed)`). `sidebar-rail.js` sets that class in `<head>` and removes it on a page without sidebar navigation.
  - Nothing outside that file styles the rail's markup or classes: not the bundle's CSS, and not the theme, which every site using it gets whether or not it turns the rail on.
  - `src/chrome/sidebar-rail.test.js` enforces both; `no-rail.qmd` in the layout fixture checks the off state in a browser.
  - Site-specific values (the grid widths) come from the page through the filter, never hard-coded.
- **Floating UI inside an OJS cell must be a native `[popover]` (top layer)**, the playback popover and anything added later. Quarto's `.cell-output-display` has `overflow: auto`, a scroll container that clips escaping descendants, and no `z-index` fixes a clip. Only the position is set from script (no cross-browser anchor positioning yet), which is also what clears Quarto's fixed navbar and the window's right edge.
- **Self-installing modules go through `VM.ui.whenAdded`, and mark what they've enhanced** (`data-vm-play-ready`, `data-vm-draggable`, `Plotly.__vmPatched`).
  - `whenAdded` is the one body `MutationObserver`. It re-queries each registered selector at most once per animation frame (before paint), so `enhance` sees the same element repeatedly and must be idempotent.
  - Don't add another body observer: a per-node `querySelectorAll` is too slow, since a Plotly redraw adds thousands of nodes.

### Theme and colors

- **Read `--vm-*` tokens from `document.body`, never `document.documentElement`.** The light tokens are on `:root` but the dark ones under selectors matching `<body>`, so `<html>` reports the light value in dark mode (hover labels render as white boxes). Everything reads through `cssVar()`; keep it that way.
- **Theme changes are notified two frames late, and only on a real change.**
  - Quarto flips the body class and swaps the stylesheet as separate steps, class first, so an inline callback reads the outgoing theme. `onThemeChange` defers via two `requestAnimationFrame`s.
  - It compares `themeName()` inside the deferral, not around it. The observed `<html>` and `<body>` class lists are shared (the sidebar rail writes `.vm-sidebar-open`/`.vm-sidebar-pinned` on `<html>`); without the comparison every such write would rebuild every chart on the page.
  - `plotly-fullscreen-button.js`'s relayout subscriber has the same guard in the same place. It subscribes to `onThemeChange` and owns no second observer.
- **Palette = `FALLBACK` in `chart-theme.js` + both CSS blocks in `tokens.css`.** Adding a color means all three. `FALLBACK` is only for when no stylesheet is loaded (a CDN user who skipped the CSS, the Node stub).
- **`colorway()` excludes `halo` on purpose**: cycling a trace onto the background color makes it invisible.
- **Colors are read at call time.** `colors()`, `alpha()`, `vertexColor()`, `triangleFillColor()` all read the live theme, so a page cell that stores their output in a data structure goes stale on a toggle unless it has a `chartColors;` dependency line. Their unit tests assert the light-theme values (the Node stub has no `<body>`, so `isDark()` is false).

### Plotly: theming and the patch

- **`hoverLabel()` must be applied per trace.** Plotly derives a trace's tooltip background from that trace's color unless the trace sets `hoverlabel`, so a layout-level default never shows. The patch's `withTraceDefaults` does it; a chart built outside the patch must do it itself.
- **`themePatch()` is flat on purpose: dotted keys only.** `Plotly.relayout` replaces whatever attribute a key names wholesale, so a nested `{xaxis: {...}}` would wipe a page's own `xaxis.title`/`range`.
- **Every subplot is themed, through `subplotKeys`.** `layout()` themes `xaxis`/`yaxis` plus every `[xy]axisN`, `sceneN`, `polarN`, `ternaryN` the overrides name. `themePatch` is derived from the same objects (every `*color` leaf as a dotted path), so the two can't cover different attributes. Iterate subplots with `subplotKeys`, not a local `/^[xy]axis\d*$/`.
- **`layout()` has small non-zero margins; never `margin: {l:0,r:0,t:0,b:0}` in a page layout.** It defeats `automargin` and jams the rotated y-title against the edge.
- **`autoResize` must self-disconnect.** Charts are built detached (Plotly measures 0×0), so every `mainPlot` needs a resize once the div lands. A bare `ResizeObserver` outlives its div and throws `"Resize must be passed a displayed plot div element."` when a re-run replaces it, so the observer checks `div.isConnected` and disconnects.
- **The modebar is an explicit `config.modeBarButtons` list, not `ToAdd`/`ToRemove`**: swapping the zoom buttons via the latter relocates them to the end of the bar.
  - Two lists, chosen by `is3d(layout)` (the layout has a `scene`): the 2-D one, and Plotly's 3-D tools.
  - A 3-D chart also needs `scene.dragmode: "turntable"`, or it inherits the patch's `dragmode: "pan"` and slides on drag instead of rotating.
  - `ZOOM_STEP = 1.25` is module-private.
  - A page's own `config.modeBarButtons` is kept untouched; its `ToRemove`/`ToAdd` are applied to the shared list.
- **The patch handles both call forms**, `(gd, data, layout, config)` and `(gd, {data, layout, config, frames})`, and `gd` as an element or an id. Plotly re-reads layout/config from a figure object, so theming only the positional arguments would be undone there.
- **Plotly listeners go through `VM.plotting.keepListening`, never a bare `gd.on` behind an "already listening" flag.** `Plotly.newPlot` (and a full-redraw `react`) starts with `Plots.purge`, which deletes the div's emitter and every listener; a flag outlives them, so listeners (anchored-view's zoom tracking) would stop after the next `newPlot`. The patch re-attaches every registered listener after each call (remove-then-add, so no Plotly internals needed).
- **`plotWithLegend` hides traces as `visible: "legendonly"`, never by removing them or `visible: false`.** Plotly assigns colorway colors by counting traces with `_input.visible !== false`, so either alternative re-colors every later uncolored trace on a click. `legendItems` replays that count to color swatches.

### The SVG modebar (`svg-modebar.js`)

- **Automatic for Observable Plot, with one code path.** It recognises Plot's SVG by its `plot-<hash>` class (not `-ramp`, Plot's color legend); `ojs-svg-block` only opts a hand-built SVG into the same path. A new button is an entry in its `BUTTONS` list, so it reaches every SVG chart: don't add a second mechanism.
- **Host**: the nearest `.ojs-chart-block`, else `.cell-output-display`, else the parent, tagged `vm-svg-host`, which every CSS rule keys on.
  - A host holding a Plotly chart hides the bar (Plotly's modebar has fullscreen). The `:fullscreen` SVG chain is scoped `:not(:has(.js-plotly-plot))` so it doesn't fight the Plotly chain there.
  - Centering applies only to a chart-block host, so a bare Plot cell's layout is unchanged.
- **It measures the figure, not the cell.** A fixed-width Plot SVG is narrower than its column, so the bar pins to the union of the host's figure SVGs: ≥ 64 px wide, excluding the controls bar, the legend, a static key's swatches, button icons and Plotly's layers. `chart-block.css` has a selector mirroring the same test for centering.
- **The `:fullscreen` wrappers are flex columns**, so a caption above a figure stays above it.

### Observable Plot figures

- **`convergencePlot` takes `Plot` as its first argument, and no `src/js` file reads a global `Plot`.** Quarto's OJS runtime hands `Plot` to cells; it is not on `window`.
- **A `fit` given to `convergencePlot` is in the axis's coordinates** (log10 on a log axis, the value itself on a linear x axis), the shape `orderFromErrorsVsN`, `orderFromSuccessiveErrors` and `linearRegression` return. It spans `min(xlo, xhi)` to `max(xlo, xhi)`: successive errors shrink, so their `xlo` is the larger end.

### Page inputs and playback

- **`applyExampleParams` takes selector strings, waits 100 ms after every field, and must be called from one plain DOM listener.**
  - Selector strings: direct `viewof` references make the calling cell reactive on views the function itself recreates, an endless loop (it hits Chrome's history-API throttling).
  - 100 ms: OJS's reactive cascade settles in ~40 ms (rAF-paced), so after a `setTimeout(0)` yield the next field's value is silently discarded.
  - One listener on a stable element: a native `<select>` fires `input` and `change` per pick, so a cell reactive on its value runs the function twice and the two cascades race.
  - Order `params` so upstream fields (a "max" that caps a slider) come first.
- **`syncUrlParams` is throttled (250 ms, leading + trailing) and skips unchanged queries.** The documented sync cell runs on every input event, and Safari throws past 100 `replaceState` calls in 10 s. It keeps `history.state`.
- **Slider playback's tween coupling goes one way.** `slider-play.js` publishes `VM.ui.playbackTweenMs` (90% of the value gap, capped at 300 ms, `0` when idle); `chart-theme.js`'s `layout()` reads it at call time. `chart-theme.js` must not know playback exists beyond that read, and `slider-play.js` must not touch Plotly.
- **The playback preference (`localStorage["vm-playback"]`) is deliberately not URL-synced**, unlike every page input: it isn't part of the computation a shared link reproduces.

### Numerics

- **`linearRegression`/`l1Regression` return `xlo`/`xhi` as the first and last point's x**, not min/max, for drawing the fitted segment over sorted data. Documented; don't "fix" it without checking the convergence plots that rely on it.
- **`linearRegression` uses centered (two-pass) sums**, and `l1Regression`'s reweighting passes go through it (`opts.weights`). The one-pass `n·Σx² − (Σx)²` form returns `null` for x = 1e9 + i.
- **`polynomialFit` scales x to [−1, 1] and solves by QR** (math.js `qr`), never the normal equations, which square the condition number. `evaluate` works in the scaled basis; `coeffs` are converted back for display.
- **`simpsonEstimate` skips non-finite samples, endpoints included, rather than propagating `NaN`**: documented behaviour for pages where a reader types the integrand. An odd, fractional or non-positive `n` returns `NaN`.
- **`gaussianRandom` uses both halves of each Box–Muller pair** (one uniform per sample on average) and `1 − u`, never a clamp; `randomWalkMetropolis` draws its Gaussian steps from it. Changing either changes every seeded chain on every consumer page: a breaking change.
