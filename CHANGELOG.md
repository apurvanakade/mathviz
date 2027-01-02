<!--
Copyright (c) 2026 Apurva Nakade. All rights reserved.
Released under Apache 2.0 license as described in the file LICENSE.
Authors: Apurva Nakade
-->

# Changelog

All notable changes to mathviz. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/); versions follow [Semantic Versioning](https://semver.org/) and are the tags consumers pin (`quarto add apurvanakade/mathviz@vX.Y.Z`, `…/mathviz@vX.Y.Z/dist/…`).

## [Unreleased]

## [1.27.2] - 2027-01-02

### Fixed

- In a browser without WebGL (graphics acceleration off, a broken GPU driver, some machines with no GPU), a `scattergl` or `scatterpolargl` chart showed "WebGL is not supported by your browser" instead of its points. The Plotly patch now draws those traces as `scatter` and `scatterpolar` there. Other WebGL traces (3-D, `splom`, `parcoords`) still need it.

## [1.27.1] - 2027-01-01

### Fixed

- `sidebar-rail: true` on a site with breadcrumbs off (`bread-crumbs: false`): a page below 992px showed no title. Quarto moves the title into its phone bar there, in a link the rail hides. The bar is now hidden and the title block shows the title.
- `sidebar-rail: true`: on a narrow screen the rail no longer covers the start of the page's title. The title block is indented by as much as it takes to clear the rail.

## [1.27.0] - 2026-12-28

### Added

- The Quarto theme ends every `::: {.proof}` block with a □ at the right of its last line, as LaTeX does in a PDF. A proof that ends in a list or another block has it on a line of its own. Remarks and solutions, which Quarto also gives the `proof` class, have none. A proof that already ends in a hand-typed `$\square$` now shows two: delete the typed one. The starter's `prose.qmd` shows it.

## [1.26.1] - 2026-12-28

### Changed

- `category-cloud: true` now styles the cloud it moves: a wrapping row of plain grey words, the hovered and selected ones in the accent color, sized by page count in a narrow range (0.85–1.3em, where Quarto goes up to about 2.5em). It was left unstyled for each site to style, and Visual Math Lab, apurvanakade.github.io and the starter each carried their own copy. A site's own rules for the cloud still apply over it when their selectors are stronger, or as strong and loaded later; rules compiled into the site's theme load earlier. The reference describes the new `category-cloud.css`.

## [1.26.0] - 2026-12-24

### Added

- `VM.plotting.convergencePlot(Plot, {series, references, x, y, title})`: the error-against-n plot on log axes as one call, returning a `VM.ui.staticFigure` with the title above and a key below. A series is a `"curve"` (line and dots), a `"band"` (the same over a shaded `lo`-`hi` band), a `"scatter"` (dots, with a fitted line) or a `"dashed"` formula line; `references` are labelled slopes to compare with. A series' `fit` is the `fit` that `VM.numerical.orderFromErrorsVsN`, `orderFromSuccessiveErrors` or `linearRegression` returns, drawn solid over the range it was fitted on and dashed where it is extended to the other points; `logPoints` takes the order functions' `points` as they are. The x axis can be linear (an iteration count), the axes fit the points when no `domain` is given, and an axis too short to label every power of ten ticks every second or third. Points a log axis can't show are left out, dots are drawn whole at the frame, and a band is held at the y axis's floor.
- `VM.numerical.orderFromErrorsVsN(rows, reference, errorKey, {from})`: `from` fits the points with n ≥ `from` in place of the second half of the run, for a noisy (Monte Carlo) error sampled at log-spaced n, whose second half holds only a few points.

  Both replace code that Monte Carlo Methods' chapters and Visual Math Lab's apps each carried a copy of. The reference documents them and the starter's `readouts.qmd` shows the plot.

## [1.25.1] - 2026-12-24

### Fixed

- Chart blocks side by side in a `layout-ncol` block no longer vanish on a phone. Below 768px Quarto stacks the cells in a column where each takes its content's width, and an `.ojs-chart-block` has none, so each chart was 0px wide, or only as wide as its caption in a row of captioned subfigures. A layout cell that is a chart block, or holds one, now has `width: 100%`.

## [1.25.0] - 2026-12-23

### Added

- `VM.ui.staticFigure(chart, {title, key})`: wraps an Observable Plot chart with a title above and a `VM.ui.staticKey` below, as wide as the chart and centered in its column. An array of charts goes side by side under one title and one key, wrapping on a narrow screen. Its classes are `vm-static-figure`, `vm-static-figure-title` and `vm-static-figure-row`. The title is a div: Plot's own `title` option renders an `<h2>`, which takes a page's section-heading style.
- `VM.plotting.logAxis(lo, hi, options?)`: an Observable Plot log scale with a tick at each power of ten inside the domain and none outside, labelled like `10⁻³`. `every: 2` ticks every second decade; `pad` widens the domain; every other option is a Plot scale option laid over the result.
- `VM.plotting.powerOfTen(value)`: the tick format `logAxis` uses, `0.001` → `"10⁻³"`.

  All three are the helpers Monte Carlo Methods' chapters each carried a copy of. The reference documents them, the guide's "Plotly or Observable Plot" section uses them, and the starter's `readouts.qmd` shows them.

## [1.24.0] - 2026-12-17

### Added

- Link previews: a link to a place on the same page (`#section`) gets a card too, with that section's heading and text and no cover, while the place is off screen. Quarto's own cross-references (a figure, a theorem, an exercise) keep Quarto's popup. Until now only links to another page had a card, so on a long page a link to a section or an app showed nothing.

### Changed

- Link previews: a link to a place with no text of its own, such as an app (`page.qmd#my-app`), an equation or a table, shows the section it sits in. It used to show the page's opening instead.

### Fixed

- Link previews: a link whose `href` a script changes after it was first hovered previews the new target, not the old one.

## [1.23.1] - 2026-12-17

### Fixed

- Link previews: a grid listing's cards no longer get a hover card, as documented. Quarto puts the link around the card (`a.quarto-grid-link`), and only links inside one were left out, so every card of a grid showed a preview of the page it already pictures. Links in a dialog or banner (`dialog`, `role="dialog"`, `role="alertdialog"`: a site's consent notice) are left out too.

## [1.23.0] - 2026-12-17

### Added

- `link-preview: true`: resting the pointer on a link to another page of the site shows a card with that page's cover image, title and opening text. The card is read from the target page on first hover, so a site writes nothing for it. It covers links in a page's text and in list and table listings; not navigation (navbar, sidebar, table of contents, footer, breadcrumbs, previous/next, category chips, search results), grid listing cards, links to other sites or files, or Quarto's cross-references, footnotes and citations. A link to a place in a page (`page.qmd#section`) shows that section's heading and text. The cover is the page's `og:image` (a page's `image:` with `website: open-graph: true`). Math in a card is typeset with the site's MathJax or KaTeX. Class `vm-no-preview` on a link or anything around it leaves it out; `mathviz-page: {link-preview: false}` turns previews off on that page (links to it from other pages still get one). Nothing shows on a touch screen; a link reached with Tab shows its card, and Escape closes it. The guide's "Site extras" page documents it, and the starter's `prose.qmd` shows it.

## [1.22.1] - 2026-12-17

### Fixed

- Sidebar rail: below 992px, a page with a single breadcrumb (a homepage, a section's own page) no longer shows Quarto's breadcrumb bar under the navbar. The lone crumb was the page's own title (unlinked, or a link to the page itself), repeated just above the title. A trail of two or more crumbs still shows.

## [1.22.0] - 2026-12-16

### Added

- `vm-figure-row`: a div that puts two or more SVG figures side by side, one child per figure (the figure, or a div with a caption above it). The figures share the row and wrap under each other below 280px each. In a chart block, fullscreen keeps them side by side; without the class, the second figure of a hand-rolled flex row was laid out off the right edge of the screen. The guide's "Markup" page documents it, and the starter's `readouts.qmd` shows it.

## [1.21.0] - 2026-12-16

### Added

- `vm-flow`: a flowchart written as nested divs, so its boxes hold prose and math. A column of `vm-flow-step` rows of `vm-flow-box` boxes joined by down arrows, with optional boxes feeding a step from the right (`vm-flow-in`) or read out of it to the left (`vm-flow-out`), a labelled loop up the left edge (`vm-flow-loop-to`, `vm-flow-loop-from`, `vm-flow-loop-label`) and named phases (`vm-flow-phase`, `vm-flow-phase-label`). The stylesheet draws every arrow and line in `--vm-*` colors; at 760px or less the boxes stack in markup order. With the theme, a flowchart directly in the article gets `$vm-block-gap` above and below, like a callout or an app. It is part of `mathviz.css`, so every page with the filter has it, with no option. The classes and their behaviour are the ones Visual Math Lab has carried in its own `_chrome/flow.css`, so its pages work unchanged (on a themed site, with the theme's block spacing). The guide's "Markup" page documents it, and the starter's `flowcharts.qmd` shows every class.

## [1.20.1] - 2026-12-16

### Changed

- Embed mode: the app fills the frame's width. On an article or book page a frame wider than the page's reading column (from 992px) showed the app at that column's width with blank bands beside it; the app now spans the frame but for Quarto's gutter, as it already did on a full-width app page and in a narrow frame. A host can give an app with many controls more room by widening its frame. A page with margin content (a margin note, a `column-*` block) still keeps the column's width.

## [1.20.0] - 2026-12-13

### Added

- Embed mode: the framing page chooses the app's color scheme. `theme=dark` or `theme=light` in the frame's URL sets it from the first paint, and a message `{mathviz: {theme: "dark"}}` posted to the frame changes it afterwards, so an embedded app can follow its host's light/dark toggle. A frame posts `{mathviz: {embed: "ready"}}` to its parent once it has loaded. The scheme is never stored as the reader's preference on the app's site. The guide's "Site extras" page has the script for the framing page.

## [1.19.1] - 2026-12-07

### Fixed

- Theme: a fenced code block was unreadable in the dark theme. Its box kept Bootstrap's pale grey behind the dark highlighting's light text, and a block with no language had black text on the dark page. The box now takes the theme's surface color (`$vm-surface`) and plain code its text color (`$vm-text`), in both themes.

## [1.19.0] - 2026-12-05

### Added

- Slider playback: `data-vm-play="auto"` on a slider or any ancestor starts its sweep by itself while its chart block is in view, and stops it when the chart scrolls away. It stays stopped once the reader pauses it, takes the slider or presses play on another slider (even after the slider is redrawn by an upstream input), never interrupts a sweep the reader started, and never starts by itself under reduced motion.
- Slider playback: `data-vm-play-mode="loop"` (or `bounce`, `once`) on a slider or any ancestor is that slider's mode until the reader picks one in the playback menu. `VM.ui.playbackMode` is the rule as a function.
- `VM.ui.playbackSettings` reads the stored playback preferences, including those earlier versions stored.

### Changed

- Slider playback: `localStorage["vm-playback"]` is now `{v: 2, speed}`, plus `mode` only once the reader picks one, so changing the speed alone no longer saves `once` over every slider's `data-vm-play-mode`. A stored speed from earlier versions still applies, and so does a stored `loop` or `bounce`; their stored `once`, which they saved whether or not the reader picked it, is ignored.

## [1.18.0] - 2026-12-05

### Added

- Slider playback: `data-vm-play-duration="<ms>"` on a slider or any ancestor sets how long its play sweep lasts at 1× speed, in place of the 350 ms per stop (2–10 s) rule. For a slider of time: a fine step no longer means a 10 s sweep, so the motion can play at a chosen pace with a new value on every frame. `VM.ui.playbackDuration` takes the same length as `sweepMs`.

## [1.17.0] - 2026-11-26

### Added

- `VM.ui.scrollIntoView(element, {behavior})`: scrolls the window so an element ends just below the fixed navbar, the place a same-page link to it ends, with smooth scroll on or off and with or without reduced motion. A site script that scrolls to an element itself (Visual Math Lab's scroll to its Gallery on a `#category=` link) calls it instead of `element.scrollIntoView()` and gives the element no `scroll-margin-top` for the navbar.

### Fixed

- Category cloud: the scroll back to the cloud after a pick stops just below the navbar in every scroll mode, with no CSS from the site. Since 1.15.0 a `scroll-margin-top` a site gave `.vm-category-cloud` for the navbar (as `site.qmd` used to advise) added to smooth scroll's own room, leaving the cloud a navbar's height too low; drop that margin. A margin set on the cloud for other reasons still adds to the room.

## [1.16.2] - 2026-11-23

### Fixed

- Smooth scroll: a link into a page (`page.html#section`, from another page or the address bar) now ends at its target. On a page with apps above the target, the animated scroll was aimed before they rendered and stopped short, by thousands of pixels on a long page. The page now jumps to the target and keeps it just below the navbar while the page renders, until the reader scrolls, presses a key or clicks, or the page has stopped growing. With reduced motion the target no longer ends under a fixed navbar. A reload and the back button restore the position you left, as before.

## [1.16.1] - 2026-11-23

### Changed

- Theme: a reference list in a hanging-indent citation style (Quarto's default Chicago author-date, APA) is set as in a paper: 0.9rem text at a 1.5 line height, flush with its heading, a 1.5em hanging indent, a small gap between entries, and each entry's DOI or URL in the accent colour with its underline only on hover or focus. A `::: {#refs}` div in the page body had only Pandoc's styles (the whole list indented 1.5em, each entry 2em more with a 2em hang); the list Quarto appends by itself was already flush with a 1em hang. Both were at the text's size with no gap between entries; both now get the new layout. A numbered style is unchanged, links included. The starter shows it on `prose.qmd`.

## [1.16.0] - 2026-11-22

### Added

- `quiet-toc: true`, an opt-in look for Quarto's table of contents on prose-first sites: no "On this page" heading or rule, small soft text, the list faded until the pointer or keyboard focus is on it, and set at the middle of the window's height, where the navbar sliding away doesn't move it and the footer doesn't push it off the screen. Only a stylesheet: a page without a table of contents in the right margin is unchanged. The starter shows it on `quiet-toc.qmd`.

### Changed

- Sidebar rail: on a page with a table of contents the body column stays where a page without one has it, centred in the window, wherever the window has room for the list beside it, and the list hangs to the column's right at `grid: margin-width`. The column and the list used to be centred as a pair, which put the text half a margin left of its place on a page without a list. In a narrower window the column moves left only as far as the list needs; beside a pinned sidebar the column narrows and the list keeps its width, as before (the column is one gutter narrower there than it was: the list now stands two gutters off the text, not one). A page with a list embedded in a frame (`?embed=`) takes the grid of a page without one, so its app is centred in the frame.

## [1.15.1] - 2026-11-22

### Changed

- A slider grid (`ojs-chart-controls ojs-grid`, and with `quiet-apps` a panel grid holding a slider) lays out at most two sliders per row at every width. Its 320px column floor allowed three or four across on a wide chart, and only one per row on a 680px page column, where two fit. Two now sit side by side whenever each gets 280px, about a 600px bar; a narrower bar stacks them.

## [1.15.0] - 2026-11-22

### Added

- Smooth scroll, on by default: a same-page link (a cross-reference, the table of contents, a footnote) scrolls to its target instead of jumping, and stops below a fixed navbar. The browser's back button returns to the line you left, as before. Off when the OS asks for reduced motion, and on a page that sets Quarto's own `smooth-scroll: true`. `mathviz: {smooth-scroll: false}` turns it off.

## [1.14.0] - 2026-11-17

### Added

- `VM.plotting.draggablePoints({visible})` and a `visible` accessor on the view: hide the points with the trace a legend hides (they aren't Plotly traces, so the legend can't). Hidden points can't be focused, dragged or read by a screen reader, `jump`/`add` stop, and their positions are kept.

## [1.13.0] - 2026-11-17

### Added

- `sidebar-rail` takes a map, `{pin-key, default}`. `default: closed` starts the sidebar closed at every width, instead of pinned from 992px up, until the reader pins it; for a site whose pages need the whole window. `true` and a storage-key string work as before.

## [1.12.0] - 2026-11-17

### Added

- `VM.plotting.draggablePoints({pan})`: with `jump` or `add`, a mouse drag on the plot area pans the chart (its axes that aren't `fixedrange`) and a click jumps or adds on its release, so a chart that places points can still be panned. Off by default; without it a press still jumps or adds at once and keeps dragging the point.
- `VM.plotting.draggablePoints({remove})`: a right-click (or Mac ctrl-click) and a long press on a touch screen remove a point too, beside the double-click and Delete. A right-click on a point no longer opens the browser's menu.

## [1.11.0] - 2026-11-17

### Added

- `VM.plotting.persistentPlot({aspectRatio, maxHeight})` (and `persistentPlot3d`): an aspect-ratio chart's height stops at `maxHeight`, a CSS length, `72vh` (the main chart box's height) by default, or `"none"`. Past it the chart keeps its full width and Plotly letterboxes an equal-scale chart inside the box, so a tall ratio in a wide column no longer runs off the screen. Fullscreen and embed mode ignore the cap.

## [1.10.0] - 2026-11-17

### Removed

- The `report-bug` site option (a "Report bug" popup on text selection) and its `chrome/report-bug.js`/`.css`. A site that still sets `report-bug:` builds as before, without the popup; delete the key.

## [1.9.0] - 2026-11-17

### Added

- `VM.plotting.persistentPlot({aspectRatio})` (and `persistentPlot3d`): a full-width chart whose height follows a width / height ratio, e.g. `1` for a square, instead of the main chart box's 72vh or a fixed `height`. Fullscreen and embed mode size it as before. The starter's draggable-points triangle uses it.

## [1.8.0] - 2026-11-16

### Added

- `quiet-apps: true`, an opt-in look for prose-first sites: every `.vm-app` is drawn without panel boxes or a legend frame, its readouts as inline label/value pairs split by hairlines, the slider bar's labels above their controls and a panel grid of sliders in the bar's columns, so every control lines up down the app, and the Share button shows on hover.

- The starter shows every feature: new pages for panel layouts and every input (`panels.qmd`), static keys, stat rows, a top-right legend and SVG modebars (`readouts.qmd`), color words and the theme's prose (`prose.qmd`), the `quiet-apps` look on one page (`quiet-apps.qmd`), and a listing of every page with a category cloud (`gallery.qmd`). Its `_quarto.yml` now uses the mathviz theme and turns on every site option (fonts, sidebar rail and search, embed, Share, Report bug), with sidebar navigation for the rail; set `share: site-url` and `report-bug: repo` to your own when you copy it.

### Changed

- `VM.ui.statRow` belongs under its chart: inside an `.ojs-chart-block` the row is always drawn after the chart, whatever order the cells come in, with a gap above it under an Observable Plot chart as well as a Plotly one. The reference no longer suggests putting it between the controls panel and the chart. A row outside a chart block is unchanged; move it into the block to get it under the chart and into fullscreen.

### Fixed

- Theme: a page's title breadcrumbs sit on one line again. The prose list spacing (v1.5.0) also applied to the breadcrumb list, dropping every crumb after the first by 0.35rem.

## [1.7.0] - 2026-11-16

### Added

- `VM.ui.legendOverlay(items, {corner: "top-right"})` (and `plotWithLegend`'s new `opts.corner`) starts the legend in the chart's top-right corner, below the Plotly modebar, by the new `--vm-modebar-clearance` token. A legend moved there with a page's own `right:` rule sat under the modebar, which covered its top rows whenever the reader hovered the chart.

### Fixed

- Draggable legend: a legend dragged onto the modebar, or restored there from a saved position, is moved just clear of it instead of sitting underneath it.

## [1.6.0] - 2026-11-16

### Added

- SVG modebar: every Observable Plot chart gets a modebar with a fullscreen button, with no markup. It is pinned to the figure's top-right corner and shows on hover, like a Plotly chart's. Fullscreen enlarges the chart's `.ojs-chart-block`, or, without one, its cell's output, so a title, key or stat row comes along. A button added to it later reaches every SVG chart. `data-vm-modebar="off"` on a chart or an ancestor leaves it out. A chart in a bare cell keeps its on-page layout.

### Changed

- `ojs-svg-block` is needed only for a hand-built `<svg>`; an Observable Plot chart no longer needs it, and keeps working with it. A Plot chart in an `.ojs-chart-block` without the class is now centered in the block, as with it.
- The SVG fullscreen button's markup is `<div class="vm-svg-modebar">` holding `<button class="vm-svg-modebar-button" data-vm-button="fullscreen">`, on a host tagged `vm-svg-host`; `vm-fullscreen-toggle` is gone. A site that styled that class restyles the new ones.

## [1.5.2] - 2026-11-16

### Fixed

- Sidebar rail: a docked (pinned) sidebar no longer pushes the page right when it fits beside it. The body column stays centred in the window and moves right only as far as it must to clear the sidebar and its rail. It used to re-centre in the space beside the sidebar, about 140px right of centre, even in a window wide enough that nothing overlapped.

## [1.5.1] - 2026-11-15

### Fixed

- Dark/light toggle: the chart in view switches theme sooner (about 225ms after the click instead of about 380ms on Monte Carlo Methods' estimating-pi page, with six charts). Charts on screen are re-themed first, the rest one at a time while the browser is idle, and a chart its own cell has redrawn since is skipped. Every chart used to be re-themed in one long task, so the visible one stayed light-coloured on the dark page until the last off-screen one was done.

## [1.5.0] - 2026-11-14

### Added

- Theme: `$vm-block-gap` (default 1.75rem), the space above and below a block set apart from the prose (callout, theorem, proof, figure, table, app).

### Changed

- Theme: one spacing rhythm for pages that mix prose, math, callouts, exercises and apps. Every callout, theorem, definition, exercise, proof, figure, table and app directly in the article gets `$vm-block-gap` above and below, and none after a heading; a proof follows its theorem at 1rem. Theorems and apps used to run into the next paragraph at 1rem, and tables had 0.5rem. An app shown alone in an embed frame keeps no margin, so the frame doesn't scroll.
- Theme: section headings are semibold (`$vm-font-weight-heading` 500 → 600) and larger (`$vm-h2-font-size` 1.35 → 1.6rem, `$vm-h3-font-size` 1.1 → 1.3rem, h4 1 → 1.1rem). At 1.1rem and medium weight an h3 read as body text on a page dense with math and callouts.
- Theme: inline math (MathJax CHTML) no longer pushes its line away from the next: lines with a formula in them were 28–35px apart where plain prose keeps 28px.
- Theme: MathJax math is set at 110% of the text instead of the 122.4% MathJax picks to match Inter's tall x-height, at which its capitals and symbols looked larger than the words around them.
- Theme: items of a prose list are 0.35rem apart, and tables are set at 0.9em with a 1.4 line height, so a phrase in a narrow column doesn't wrap over five tall lines.

### Fixed

- Theme: a page's first `##` heading keeps its top margin when prose, a list or a chart comes before it. Quarto zeroes that margin on the assumption that the first section starts right under the title, so the heading sat on the text above it (17px under a list where later headings get 51px). Right under the title a heading now gets 3rem (it merges with the title block's 2.5rem, which a paragraph there still gets), with or without a hidden setup cell in between.

## [1.4.1] - 2026-11-14

### Changed

- Sidebar rail: on a screen 992px or wider the sidebar starts pinned open until the reader unpins it (the stored choice still wins), so readers who never found the pin see the navigation. Pinned there, it docks: the page makes room for it instead of the panel covering the start of each line. Phones still start closed. The open and pinned classes moved from `<body>` to `<html>` and are set in `<head>`, so a pinned page is laid out docked at first paint instead of shifting after load.

## [1.4.0] - 2026-11-13

### Added

- `sidebar-rail` chrome is back (`mathviz: {sidebar-rail: true}`, or a string naming the pin's `localStorage` key): Quarto's sidebar off-canvas at every width, behind a slim rail at the left edge with open and pin buttons. Visual Math Lab and Monte Carlo Methods both carried their own copy. Unlike the copy dropped in 0.12, it fits any site: the body column takes the site's own `grid:` widths (it used to assume a 1000px body), it works with a docked sidebar as well as a floating one, and every rule is scoped under `html.vm-sidebar-rail`, a class its script sets only on a page it drives, so nothing of it reaches a site or page without it (`mathviz-page: {sidebar-rail: false}` turns it off for one page). `embed.css` hides the rail in a frame.

## [1.3.2] - 2026-11-13

### Changed

- The category cloud also moves above a custom-template listing when that is the page's only kind of listing (a blog index of plain rows, say). It used to skip custom templates and leave the cloud in the margin.

### Fixed

- A page's `mathviz-page:` options take effect on a site that sets no project `mathviz:`. They were all ignored there, since the filter stopped reading at the missing project map.

## [1.3.1] - 2026-11-10

### Fixed

- Fullscreen on a block with two or more Plotly charts (side by side, say) letterboxes them as one figure, keeping the page's layout of them, and sizes the slider bar, stat row and legend to that figure. It used to size everything from the first chart alone, so a bar of three sliders wrapped, the legend sat mid-chart and the charts came out different sizes.
- Clicking a modebar button over a `VM.plotting.draggablePoints` chart with `add` (or `jump`) uses the button instead of adding (or moving) a point: the modebar now sits above the points' layer.

## [1.3.0] - 2026-11-10

### Added

- `VM.plotting.draggablePoints` options `add` and `remove` (with `minPoints`/`maxPoints`): a press on the plot area adds a point, a double-click or Delete removes one.
- `VM.plotting.draggablePoints` fires a `"change"` event once each edit is finished (a drag released, an arrow-key move, a point added or removed), like a native range.

### Fixed

- `VM.ui.renderTable` returns one `<div>` again instead of a `DocumentFragment`, which Observable's inspector doesn't display as a node: since v1.0 a table returned from a named OJS cell was hidden by Quarto and never shown.
- The category cloud follows Back and Forward to "All": Quarto re-applies only a non-empty `#category=`, so going back to an unfiltered page kept the last filter and its highlight.
- A tag clicked on a card far down a listing with a category cloud no longer leaves the reader at the bottom of the shortened page: when a pick leaves the cloud above the window, it scrolls back into view.

## [1.2.0] - 2026-11-09

### Added

- `VM.distributions.regularizedBeta(a, b, x)`: the regularized incomplete beta function, as `{lower, upper}` like `regularizedGamma`.
- `VM.distributions.studentTCdf(t, k)` and `studentTQuantile(p, k)`: Student's t CDF and critical values.
- `VM.distributions.fCdf(x, d1, d2)` and `fQuantile(p, d1, d2)`: the F CDF and critical values.
- `VM.distributions.hypothesisTest(dist, observed, {alternative, alpha})`: a test's critical values, rejection region, p-value and the tail intervals the p-value covers, for any continuous null distribution given its CDF and quantile.

## [1.1.1] - 2026-11-08

### Changed

- A `VM.ui.statRow` placed inside an `.ojs-chart-block`, after a Plotly chart, now sits under the chart with a gap above it, and in fullscreen keeps its height and lines up with the letterboxed chart instead of the screen's left edge, with or without a slider bar in the block (the fullscreen button now measures the chart's width for either).

## [1.1.0] - 2026-11-08

### Added

- `VM.ui.staticKey(items, options?)`: a key for an Observable Plot figure whose swatches show each series' line style (dash, width, a shaded band, a dot), not just its color. The guide's Observable Plot examples use it in place of `Plot.legend`.

### Fixed

- A `draggablePoints` point could stay stuck to the mouse after the button was released, following it over the plot area (all of it, with `jump`). A drag now also ends when the browser drops the pointer capture or a move arrives with no pointer button held.

## [1.0.0] - 2026-11-07

### Added

- `VM.plotting.subplotKeys(layout)`: a layout's subplot keys grouped by kind (`cartesian`, `scene`, `polar`, `ternary`).
- `VM.plotting.keepListening(gd, handlers)`: Plotly event listeners that survive `Plotly.newPlot` (which drops every listener on the div); the patch re-attaches them after each call.
- `VM.plotting.persistentPlot()`'s returned function (and `persistentPlot3d()`'s) has a read-only `div` property, `null` until the first draw.
- `VM.plotting.fullscreenButton.available()` and `.toggle(target)`.
- `VM.distributions.logChoose(n, k)`: ln C(n, k) through `logGamma`; the binomial, negative binomial and hypergeometric PMFs now share it.
- `VM.numerical.linearRegression(points, {weights})`: weighted least squares.
- `VM.plotting.legendItems(data, colorway?)`: the colorway for traces that set no color.
- `VM.ui.whenAdded(selector, enhance, opts?)`: the one shared watcher for elements OJS adds after load, now behind every self-installing module.
- `VM.ui.sliderBounds(input)` and `VM.ui.overlayChartId(...)`.
- `dist/mathviz.min.js`, `dist/mathviz.min.css` and `dist/mathviz.min.js.map`: the bundle minified (64 kB instead of 289 kB; CSS 19 kB instead of 74 kB), with a source map back to the readable `dist/mathviz.js`. esbuild is now a build dependency.
- `?embed=<n>` shows the page's n-th `.vm-app`; the Share dialog uses it for an app without an `id`.

### Changed

- The extension loads `mathviz.min.js`/`.min.css` instead of the readable files, and loads every script `defer`red, so none of them blocks the first paint. A page script that uses `VM` or `Plotly` as the page is parsed must now run from a `DOMContentLoaded` listener.
- `plotly` and `mathjs` default to `"auto"`: the extension adds Plotly and math.js only to pages with `{ojs}` cells. A page that draws from its own `<script>` sets `plotly: true` (or `mathjs: true`). Prose pages no longer download ~4 MB they never use.
- `kit/update-mathviz.sh` updates only within the installed major version (within the minor before 1.0). It says when a newer major is out; `MATHVIZ_UPGRADE=1` takes it.
- `VM.sampling.gaussianRandom` uses both halves of each Box–Muller pair (one uniform per sample instead of two) and no longer clamps the far tail. **Every seeded Gaussian sequence changes**, and so does every seeded Gaussian `randomWalkMetropolis` chain, which now draws its steps from it.
- `VM.numerical.simpsonEstimate` returns `NaN` for an odd, fractional or non-positive `n`, instead of a silently wrong estimate.
- `VM.distributions.logGamma` returns ln |Γ(x)|, finite for negative non-integers and `Infinity` at the poles.
- `VM.distributions.gammaPdf`, `betaPdf` and `weibullPdf` return the density's limit at the boundary (e.g. `betaPdf(0, 1, 1)` is `1`, `gammaPdf(0, 1, rate)` is `rate`, `Infinity` for a pole) instead of `0`.
- `VM.distributions.histogramBins` drops non-finite samples, so the bars' area stays 1.
- `VM.distributions.sampleCurve` with `n = 1` samples `lo` alone instead of returning `NaN`.
- `VM.expressions.makeRational` reduces long literals exactly (in BigInt) and returns `null` when the reduced fraction can't be represented exactly.
- `VM.ui.renderTable` builds the table with DOM calls instead of an `html` template per cell, which is much faster for long tables; its `html` argument is no longer needed.
- `VM.ui.syncUrlParams` writes at most every 250 ms (first change at once, last change always), skips an unchanged query and keeps `history.state`.
- `VM.plotting.themePatch` takes `{layout}` and patches every subplot that layout names; with no layout it patches the same `xaxis`/`yaxis` colors as before, plus `modebar.bgcolor`.
- `VM.ui.overlayStorageKey`'s last argument is a chart id from `overlayChartId` (the block's `id`, else its legend's labels) instead of the block's index on the page, so a stored legend position no longer moves to another chart. Positions stored under the old keys are not carried over.
- The draggable legend's grip moves 50 px with Shift+arrow (it was 1 px), matching every other keyboard-movable control.
- `VM` and its namespaces are extended in place instead of being replaced by each file.
- The SVG fullscreen button re-measures at most once per frame and ignores mutations in the controls bar and legend; the self-installing modules share one observer that re-queries once per frame instead of per added node.
- `VM.plotting.layout()` and `themePatch()` read every token from one computed style per call instead of one per token.
- The five math.js-backed `VM.expressions` members share one file, `expressions/compile.js`; `autocorrelation` and `effectiveSampleSize` share `mcmc/autocorrelation.js`.

### Fixed

- `VM.numerical.linearRegression` (and `l1Regression`) returned `null` for data whose x-values sit far from 0 (x = 1e9 + i); the sums are now centered.
- `VM.numerical.polynomialFit` lost most of its digits at high degree or for data far from x = 0. It now scales x to [−1, 1] and solves by QR instead of the normal equations, and returns `null` for fewer distinct x-values than coefficients or a non-finite coordinate.
- `VM.numerical.orderFromSuccessiveErrors` fitted across a non-finite error that should have broken the run; `orderFromErrorsVsN` skips rows whose `n` isn't positive.
- `VM.plotting.paddedRange` threw "Maximum call stack size exceeded" for arrays past ~100 000 values.
- `VM.distributions.normalQuantile` returned `NaN` for `p` below about 1e-300.
- `VM.mcmc.effectiveSampleSize` computed all `maxLag` autocorrelations up front (~90 ms on a 100 000-step chain); it now stops at the first non-positive one.
- The Plotly patch ignored the one-argument figure form (`Plotly.newPlot(gd, {data, layout, config, frames})`), which then got no theme, modebar or hover labels; overwrote a page's own `config.modeBarButtons`; and dropped `modeBarButtonsToRemove`/`ToAdd`. It also resolves a graph div given by id.
- Second and further axes (`yaxis2`, ...), polar and ternary plots and every scene now follow the theme, on first draw and on a toggle; they kept Plotly's `#444` lines, nearly invisible in dark mode.
- After a second `Plotly.newPlot` on the same div, a locked-axes chart stopped tracking the reader's zoom and `draggablePoints` handles stopped following the chart. A double-click with `doubleClick: false` no longer makes the next zoom count as a reset.
- `VM.plotting.draggablePoints(plotFunction)` redrew an already-drawn chart empty, resetting the reader's zoom until the draw cell ran again.
- `VM.plotting.plotWithLegend` re-colored every later uncolored trace when a row was clicked, and showed no swatch for uncolored traces.
- `VM.plotting.alpha` returned `hsl()`, `oklch()`, named colors and 8-digit hex unchanged and fully opaque, so a "translucent" fill hid the traces under it; it also mistook `"constructor"` and other `Object.prototype` names for palette roles.
- The fullscreen buttons threw on iPhone Safari (no element fullscreen) and in iframes without `allow="fullscreen"`; they are now left out there, and a refused request is logged instead of an unhandled rejection.
- Slider playback in Bounce mode turned back up when the speed was changed on the way down.
- `VM.ui.legendOverlay` showed the checked state on only one of two rows sharing a label.
- `VM.ui.renderTable`'s CSV download: revoking the object URL synchronously could cancel the download, node cells were written as `[object HTMLElement]`, and a cell with `\r` wasn't quoted.
- Report bug: a very long selection made a GitHub URL too long to open (the quote is now capped at 1500 characters), and selecting text inside a form field or dialog offered the popup.
- The extension's `referrer` and vendor URLs are HTML-escaped.
- `scripts/release.mjs` cut the last character of the CHANGELOG when `[Unreleased]` had no version heading below it.
- The slider thumb's grow-on-grab respects `prefers-reduced-motion`.

## [0.13.0] - 2026-11-07

### Added

- `VM.plotting.draggablePoints`: points on a Plotly chart that the reader drags, as an OJS view (`value` is `{x, y}` for one point or `[{x, y}, ...]` for several, the shape it was given, with an `input` event on every move). Mouse, touch and keyboard (arrow keys), each point a `role="slider"` with an accessible name and announced value. Points stay inside `xBounds`/`yBounds` when the pointer leaves the chart, `constrain` keeps them inside any region (a triangle, a curve), and `jump` lets a press anywhere move the nearest point. A touch beside a point still scrolls the page. Points keep their value through a theme toggle and a resize. New token `--vm-drag-point-size`. (#75)

## [0.12.1] - 2026-11-02

### Fixed

- Theme: a numbered display equation (`$$ ... $$ {#eq-...}`) wider than the column now scrolls inside its own box, like an unnumbered one. MathJax gives a numbered equation an inline `min-width`, which beat the theme's `max-width: 100%`, so on a phone the whole page scrolled sideways.

## [0.12.0] - 2026-11-02

### Removed

- `sidebar-rail` chrome (`chrome/sidebar-rail.{js,css}`, the `#vm-sidebar-rail` line in `embed.css`, the `mathviz:sidebar-pin-key` meta). Visual Math Lab, the only site still using it, now carries it itself; a site still setting `sidebar-rail:` gets nothing from it, and its sidebar goes back to Quarto's own. `sidebar-search` works without it.

## [0.11.0] - 2026-11-02

### Added

- `mathviz-page:` in a page's front matter sets options for that page alone, laid over the project's `mathviz:` one key at a time. Use it instead of a page-level `mathviz:`, which Quarto lets replace the project's whole map, so that page silently lost every option `_quarto.yml` set (its referrer meta, fonts, sidebar rail and the rest). The docs used to say a page could set `mathviz:` itself; they now say to use `mathviz-page:`, and explain why.

## [0.10.0] - 2026-11-01

### Added

- Theme: `$vm-card-width` (default `18rem`, emitted as `--vm-card-width`) caps a grid listing's cards, so the number per row follows the page's width; a listing's `grid-columns` no longer sets it. One card per row on a phone. `$vm-card-lift-pad` (default `0.75rem`) sets how far the hover panel reaches past a card.
- `category-cloud: true` (opt-in chrome, script only): moves a listing's `categories: cloud` out of the margin and above the cards, and adds an "All" entry that clears the filter. Hooks for a site's own styles: `.vm-category-cloud` (the wrapper) and `.category--all`; "All" is `.active` while nothing is filtered. Every entry is reachable with Tab and picked with Enter or Space.

### Changed

- Theme: grid listing cards have no border or background at rest (a rounded image with the text under it), and on hover rise 3px with a soft-shadowed panel around them and an accent title, in place of the bordered tile with a tinted hover. The `!important` on the old border is gone. Reduced motion keeps the panel and drops the rise.
- Theme: in dark mode, a hovered card's category chips step up to `--vm-surface-hover`, so they stay visible on the panel.

### Removed

- Theme: `$vm-prose-width` and `--vm-prose-width`, with its centring; prose takes Quarto's body column. This also fixes short card titles centred in their card since v0.9.2 (the centring's `margin-inline: auto` applied even with the cap off).
- `split` and `mobile-warning` chrome (`chrome/split.{js,css}`, `chrome/mobile-warning.{js,css}`, `VM.chrome.split`, the `.vm-split` rules in `embed.css`) and the `vm-flow` diagram classes (`flow.css`). Visual Math Lab, the only site using them, now carries them itself; a site still setting `split:` or `mobile-warning:` gets nothing from them.
- The site kit's mathviz-local overlay (`kit/_mathviz/`, `kit/_extensions/mathviz-local/`) and `scripts/port.mjs`; no site used them. `kit/update-mathviz.sh` stays. A function a site writes for itself now lives in that site's own code until a second site wants it.

## [0.9.2] - 2026-11-01

### Changed

- Theme: `$vm-prose-width` centres the capped prose in the column, so prose and the full-width apps, figures and tables share one centre line instead of the apps overhanging the prose's right edge only.

## [0.9.1] - 2026-11-01

### Fixed

- Theme: the footer's text is the soft text colour, as intended; Quarto's own `.nav-footer` grey was winning over `.footer`'s.
- Theme: `$vm-prose-width` no longer narrows a callout that holds a chart, a figure or a table; the callout keeps the column and only its prose is capped.
- Sidebar rail: the sidebar and rail follow the navbar's height as it changes (a `ResizeObserver`), so opening and closing the collapsed navbar menu no longer leaves a stale gap.

## [0.9.0] - 2026-11-01

### Added

- Theme: `$vm-font-size-root` (default 17px) and `$vm-prose-width`, which caps a line of prose (and the comment thread) while apps, figures and tables keep the full column. Off (`none`) by default.

### Changed

- Theme: a quieter look. Section headings are medium weight and smaller (500, h2 1.35rem, h3 1.1rem) with no rule under h2 and more space above; the root size is 17px; the title block has room under it; the navbar is taller, with no rule under it and grey links; the footer is one small grey line with no rule.

### Fixed

- Sidebar rail: the sidebar and rail start under the navbar's measured height (`--vm-header-height`) instead of a fixed 66px, which a taller navbar overlapped.

## [0.8.0] - 2026-11-01

### Added

- Theme: `$vm-font-weight-heading`, `$vm-h2-font-size` and `$vm-h3-font-size`, so a site can set its section headings. Bootstrap's heading variables are derived from them; before, a site's own `$headings-font-weight` silently lost.
- `--vm-shadow-color` (and `$vm-shadow-color` in the theme): the bare shadow colour, for a page's own larger shadows.
- Theme: a tinted header row on content tables (smaller type and padding on a phone), quiet lowercase category chips, a token-coloured blockquote, task-list items with a hanging indent, centred captions under `fig-align="center"` figures, and a lighter link underline.

### Fixed

- Theme: a listing's sort and filter boxes (`.input-group-text`) were a light grey block in dark mode.
- Theme: in dark mode, SVG, PNG and GIF figures drawn for a white page get a near-white backing instead of vanishing into the background. Listing thumbnails are left alone.

## [0.7.0] - 2026-10-18

### Added

- `sidebar-search: true`: a search box at the top of Quarto's sidebar that narrows the menu to the entries whose title matches as the reader types. Titles only; Enter opens the first match, Escape clears. See [Sidebar search](https://apurvanakade.github.io/mathviz/docs/site.html#sidebar-search).

## [0.6.0] - 2026-10-18

### Added

- `VM.numerical.orderFromSuccessiveErrors(rows, errorKey, scaleKey?)`: the observed order of convergence of one run of an iterative method (Newton, secant, ...), as the slope of log e_{k+1} against log e_k. It drops errors at rounding level and fits only the trailing run where the error shrinks, so a run that diverges or cycles reports no order.

### Changed

- **Breaking:** `VM.numerical.convergenceFit` is renamed `VM.numerical.orderFromErrorsVsN`, a name that says what it fits. Arguments and return value are unchanged. It shipped in 0.5.0; replace the name at each call.

## [0.5.0] - 2026-10-18

### Added

- `VM.numerical.convergenceFit(rows, reference, errorKey)`: the observed order of convergence from an error-vs-n run. It drops errors at rounding level, fits only n ≥ max/2, and reports a method exact on the problem as exact (`exact`, `exactFromN`) instead of fitting it.

## [0.4.3] - 2026-10-17

### Fixed

- On a split page, `?embed=<id>` for a second app kept in the text column (a `vm-app` inside a plain `<div>`) fills the frame. In a frame 992px or wider it was held to the text column's centred 36rem.

## [0.4.2] - 2026-10-15

### Fixed

- Embed mode (`?embed=1`) hides a page's Giscus comments (`.giscus`) along with the rest of the site chrome; they showed under the app in the frame.

## [0.4.1] - 2026-10-15

### Fixed

- Grid listing thumbnails follow the listing's `image-height` again. The theme's `height: 160px` was `!important` and beat the inline height Quarto writes for that option, so every grid listing on a site using the theme had 160px thumbnails whatever it asked for. A listing that sets no `image-height` now gets Quarto's default, 150px.

## [0.4.0] - 2026-10-15

### Changed

- New chrome palette, shared with apurvanakade.github.io so a post looks the same on every mathviz site: warm neutrals with a deep teal accent (`--vm-accent` `#10606b` light, `#63c3cf` dark) on a near-white page and a charcoal dark theme (`--vm-bg` `#16181b`) in place of the navy one. The chart palette (`--vm-color-*`) is unchanged except `halo` on dark, which follows the new background; on light, every chart color's contrast against the page and panel surfaces is unchanged to within 0.01; on dark, every one gains. A site that set its own `--vm-*` tokens is unaffected.

## [0.3.3] - 2026-10-15

### Fixed

- A `VM.ui.statRow` with fewer tiles than fit on one line no longer stretches them across the row: a single tile filled the whole chart width. The row is now at most 14rem per tile wide; a phone still fits two tiles to a row.

## [0.3.2] - 2026-10-14

### Fixed

- An Observable Plot chart wrapped in a `<div>` (say, with a `Plot.legend` appended under it) no longer keeps a white background on the dark theme. Quarto clears Plot's `background: white` only on an SVG that is a cell's direct output; the stylesheet now clears it everywhere.

## [0.3.1] - 2026-10-13

### Fixed

- A fullscreen chart on a split page fills the screen again. The pane's chart-height rule also matched the chart in fullscreen and, loading later at the same specificity, held it at the pane's height.
- The split divider keeps the reader's width through a window resize. A window too narrow for it clamped the pane and saved the clamped width as the preference, so widening the window again didn't bring it back.

## [0.3.0] - 2026-10-13

### Added

- A split layout, opt-in with `mathviz: {split: true}` (or a storage key). A page that wraps its content in `::: {.vm-split}` shows its `vm-app` as a fixed pane on the right, under the navbar and down to the bottom of the window, while the text scrolls beside it. The pane's charts take the height its controls leave, and the divider can be dragged or moved with the arrow keys; its width is remembered in `localStorage`. Below 992px, and in an embed, the page is one column as before. See [Site extras](https://apurvanakade.github.io/mathviz/docs/site.html#split).
- `VM.plotting.trackView`, `fitView` and `rangeFromRelayout`, which the patch and `autoResize` use to keep a reader's view on a chart with a `scaleanchor` axis.

### Fixed

- A chart with locked axes (`scaleanchor`) no longer zooms further out every time it is resized, and `uirevision` now keeps a reader's zoom on it across a redraw. Plotly widens one axis to honour the lock and writes the widened range back, so each resize fitted from an already-widened range, and the page's range never matched the stored one. The view the page asked for, or the reader's own zoom, is now remembered and refitted after each resize.
- A slider in a narrow chart-controls bar has a usable track again. The label, play button and number readout sat on one line with the track, which got whatever was left: 0px on a phone for a long label like "Number of subdivisions". Below 30rem of bar the label now takes a line of its own, as it already did in a multi-slider `.ojs-grid` bar.

## [0.2.1] - 2026-10-13

### Fixed

- On a phone, a page with a sidebar no longer runs its author/date line straight into the page text. Quarto removes the title block's bottom margin below 992px when there is a sidebar; the theme puts back the 1rem it has at wider widths.

## [0.2.0] - 2026-10-09

### Removed

- `VM.discreteMath.pairColor`. Coloring each mixed edge of a Sperner triangulation by its pair of endpoint colors (amber, teal, purple) added three more hues to a diagram that already has three vertex colors and a rainbow fill, and the purple clashed with the rainbow fill. Draw the triangulation's edges in `chartColors.muted` and let the vertex dots carry the coloring, as the reference example now does.

## [0.1.16] - 2026-10-07

### Fixed

- `VM.filters.kalman1DFilter` no longer uses the first measurement twice when no `x0` is given. It used to start from `zs[0]` and then also update on `zs[0]`, which halved the starting variance and made the filter overconfident early on. Now the first measurement is the first estimate (`xs[0] = zs[0]`, `Ps[0] = P0`, `Ks[0] = 1`) and the updates start at `zs[1]`. With an `x0`, nothing changes.

## [0.1.15] - 2026-10-07

### Added

- `vm-flow-phase` and `vm-flow-phase-label`, to group a flowchart's consecutive steps into named phases (a Kalman filter's predict and update halves). A phase is a dashed outline around its steps' boxes, with its name on the top edge; on a narrow screen, a rule down its left edge. See [Markup](https://apurvanakade.github.io/mathviz/docs/markup.html#vm-flow).

## [0.1.14] - 2026-10-06

### Added

- `vm-flow`, a flowchart written as nested divs: a column of boxes joined by arrows, with optional input boxes on the right, output boxes on the left and a labelled loop back to an earlier step. The boxes hold ordinary prose and math, and the diagram stacks into one column on a narrow screen. See [Markup](https://apurvanakade.github.io/mathviz/docs/markup.html#vm-flow).

## [0.1.13] - 2026-09-29

### Added

- `VM.plotting.persistentPlot3d`, `persistentPlot` for 3-D charts (`surface`, `scatter3d`, ...). Dragging rotates the scene the way Plotly's own 3-D charts do (turntable), and the modebar has the 3-D tools.

### Fixed

- 3-D charts now rotate on drag. The patch's default `dragmode: "pan"` also reached a 3-D scene, so a drag slid the chart instead of turning it. A chart with a `scene` now gets `scene.dragmode: "turntable"` (unless it set one), Plotly's 3-D modebar instead of the 2-D one, and scene axes that follow the theme. `VM.plotting.themePatch({scene: true})` re-themes those axes on a dark-mode toggle.

## [0.1.12] - 2026-09-29

### Added

- CDFs and quantiles in `VM.distributions`: `normalCdf`, `normalQuantile`, `chiSquaredCdf` and `chiSquaredQuantile`, with the incomplete gamma function they are built on as `regularizedGamma`. They give exact answers and critical values to compare a Monte Carlo estimate against.
- `VM.distributions.sampleStats`, the mean, variance (`n − 1` or, with `ddof: 0`, `n`) and standard deviation of an array of draws.
- `VM.sampling.exponentialRandom`, an Exponential(rate) generator from a seeded uniform one.
- `VM.filters.systematicResample`, the resampling step of a particle filter.
- `VM.plotting.plotWithLegend`, a chart with mathviz's overlay legend in one cell, for figures with no controls of their own. Hiding a trace keeps the axes and grid where they were. `VM.plotting.legendItems` and `VM.plotting.lockedAxes` are the legend rows and pinned axis ranges it builds.
- A site kit (`kit/`) for sites that use mathviz: `update-mathviz.sh`, a pre-render hook that keeps the extension on the latest release, and a `mathviz-local` overlay template for a site's own functions, laid out like `src/` so they can move upstream as a pull request (`scripts/port.mjs` does the copy).

### Changed

- mathviz is now where its library code is authored. Changes arrive as pull requests here, not by mirroring from Visual Math Lab. Releases are cut with the new `Release` workflow, and the tag follows automatically when the release PR merges.

### Fixed

- Charts in a `layout-ncol` block no longer overflow a phone screen. Quarto stacks the cells there and each sized itself to the chart's initial 700px, so the chart never shrank to fit; `.quarto-layout-cell` now has `max-width: 100%`.
- `VM.plotting.persistentPlot({height})` now takes effect below 500px. The `plotly-box-large` class's `min-height: 500px` overrode the inline height, so a `"320px"` secondary chart rendered 500px tall.

## [0.1.11] - 2026-09-28

### Added

- `VM.mcmc`, a new namespace for Markov chain Monte Carlo pages: `randomWalkMetropolis` (uniform or Gaussian steps, reproducible from a seeded generator), `gibbsBivariateNormal`, `evolveDistribution` and `totalVariation` for finite chains, and the diagnostics `runningMean`, `autocorrelation` and `effectiveSampleSize`.
- `VM.numerical.symmetricEigenvalues`, the eigenvalues of a symmetric matrix by the Jacobi method.
- `VM.discreteMath.randomWalkMatrix` (the simple or lazy random walk on a graph, with its stationary distribution) and `VM.discreteMath.springLayout` (a seeded force-directed layout for drawing the graph).
- `VM.plotting.persistentPlot`, the draw-once, redraw-in-place Plotly chart that keeps the reader's zoom while a slider moves, so a page no longer writes that closure by hand.
- `VM.ui.statRow`, a row of label-over-value readout tiles, styled by the new `vm-stat-*` classes.
- `VM.ui.urlParam` and `VM.ui.syncUrlParams`, for inputs whose values live in the page's URL so the address bar is always a shareable link. A value at its default is left out of the URL.

## [0.1.10] - 2026-09-28

0.1.8 and 0.1.9 were never tagged; their changes are part of this release.

### Added

- Opt-in site extras for a Quarto website or book, each one key under `mathviz:` and off by default (see the new [Site extras](https://apurvanakade.github.io/mathviz/docs/site.html) page):
  - `fonts: true` self-hosts Inter and JetBrains Mono, so no page contacts Google Fonts.
  - An optional Quarto theme, `theme/mathviz-light.scss` and `theme/mathviz-dark.scss`, that colors Bootstrap's navbar, links, cards, callouts and footer from the same tokens as the panels. Override a color with a `$vm-*` variable.
  - `sidebar-rail` hides Quarto's sidebar behind a slim rail with open and pin buttons.
  - `embed` shows a page's `.vm-app` block alone at `?embed=1` (or `?embed=<id>`), for another site's `<iframe>`.
  - `share` adds a Share button to every `.vm-app`, with page links and a ready-made `<iframe>` snippet. Implies `embed`.
  - `report-bug` opens a prefilled GitHub issue from a text selection, linking the page's `.qmd` source.
  - `mobile-warning` shows a one-time "built for a bigger screen" notice on phones.
- `scripts/css-coverage.test.js`: `npm test` now fails if a token in `tokens.css` is missing from the Theming page's table (or the table lists one that doesn't exist), or if a `--vm-*` property or `ojs-*`/`vm-*` class the CSS uses is mentioned nowhere in the docs. CI also fails a pull request that changes `src/` without a `CHANGELOG.md` entry, unless it carries the `no-changelog` label.

## [0.1.7] - 2026-09-24

### Added

- `VM.ui.syncExampleSelect` keeps a "Try an example" dropdown pointing at whichever example the page's fields currently hold, so it never names an example the chart isn't showing. `VM.ui.findMatchingExample` is the matcher behind it, exported on its own.

## [0.1.6] - 2026-09-24

0.1.5 was never tagged; its changes are part of this release.

### Added

- Four CSS tokens for control chrome, all listed on the Theming page: `--vm-on-accent` (text and icons drawn *on* `--vm-accent`), `--vm-control-h` (the one height every control in a panel or controls bar takes), `--vm-label-size` (the size a control's label is set in) and `--vm-select-chevron` (the `<select>` dropdown arrow, declared per theme as a whole `url()` because `var()` does not resolve inside a `data:` URI).
- A disabled field in a panel is drawn in token terms -- the panel's surface, `--vm-text-soft`, a dashed border and a not-allowed cursor -- instead of looking like any other field (the panel skin had hidden the browser's greyed-out default).
- `Inputs.radio()` and `Inputs.checkbox()` groups in a panel are skinned: options sit level with the fields beside them, a gap is restored between options, the text-field box around each button is gone, buttons take `--vm-accent`, and keyboard focus draws an outline.
- `<select>` inside `.ojs-panel`, and the number readout beside a slider in `.ojs-chart-controls`, are now skinned like every other field. Both previously rendered as bare browser defaults -- a square-cornered, full-width box and a stock spinner -- next to rounded, bordered inputs.

### Changed

- Panels and controls bars are more compact. Every control shares `--vm-control-h`; labels are set at `--vm-label-size` in `--vm-text-soft` with Observable Inputs' own label padding reset, which takes a field from roughly 70 px to 48 px (the label used to be taller than the control it labels). `.ojs-grid`'s auto-fit floor drops from 250 px to 200 px with slightly wider gaps, so four controls fit one row at normal page width where three did before, and `.ojs-panel` now spaces its own top-level rows with a margin rather than relying on each label's height.
- An `ojs-fill` text field sharing an `ojs-row` with other controls takes the width they leave instead of a fixed 20 em, so a long expression field and its Plot button fill the row as one unit. On a row of its own it still starts at 20 em.
- Filled buttons in a panel take `--vm-on-accent` rather than `#fff`, and lose their inset highlight. White on the dark theme's pale accent measured 2.09:1 -- below even the 3:1 large-text floor -- which made every button hard to read in dark mode.
- `.ojs-chart-controls` no longer carries a box shadow. It sits directly under the panel above it, and a second shadowed card read as two stacked slabs rather than one control strip.
- `.vm-invalid` reads `--vm-color-alt` with no hardcoded `#dc2626` fallback, so a page that redefines the palette gets its own red.
- `npm run build` mirrors the extension into `starter/_extensions/mathviz` only when a `starter/` directory is present, so the same script also runs in VisualMathLab, which mirrors out only the code. No change here, where `starter/` always exists.

### Fixed

- A `<select>` in a panel gets the same accent focus ring as a text field.
- Slider playback: changing the speed on one slider now repaints the pressed state on every other slider's panel, and an open playback popover closes when Observable replaces its slider. Sliders were never registered with the shared list both features walk.

## [0.1.4] - 2026-09-21

### Fixed

- The floating legend (`VM.ui.legendOverlay`) is hidden for a narrow **chart** (under 600px wide) rather than a narrow **viewport** (under 992px). The viewport breakpoint read every `<iframe>` of ordinary column width as a phone, so a chart embedded in another site lost its legend on a desktop with room to spare. `.ojs-chart-block` is now a named inline-size query container (`vm-chart`) and the rule is a `@container` query on it. On a page this also means a tablet-width chart (roughly 600-990px) now shows the legend; a phone's does not, and fullscreen is unchanged.

## [0.1.3] - 2026-09-21

### Added

- Prose swatch modifiers for every palette color: `vm-swatch-fn`, `-muted`, `-ink` and `-accent3` join `-alt`, `-ok`, `-warn`, `-accent2` (and `-accent`). Blue Sperner vertices should now be described with `-fn`, which reads the same token `vertexColor('blue')` does; `-accent` reads the UI accent, which only equals it in the default palette.
- `starter/`: a complete, clone-and-go Quarto website -- a first page plus one page per pattern (function explorer, step slider with playback, ODE with a convergence plot, distribution explorer, "try an example" dropdown, Observable Plot) -- with the extension mirrored in by `npm run build` and rendered by CI.

### Changed

- The documentation is restructured around getting a page built: the guide (landing page with a quick start, Building a page, Theming, Markup, Installing, Troubleshooting) says only what to write; every mechanism it used to explain in passing is now under Reference › Internals. The recipe pages moved into `starter/` as app pages, and `example.qmd` is replaced by `starter/index.qmd`.

## [0.1.2] - 2026-09-21

### Added

- A documentation site (`docs/`, rendered with Quarto and published to GitHub Pages): guides for installing, a first chart, theming, the markup contract and troubleshooting; an API reference page per `VM.*` namespace with live examples; six complete recipe pages.
- JSDoc on every public function in `src/js`, so signatures, defaults and edge behaviour are visible in an editor and travel with `dist/mathviz.js`.
- `src/docs-coverage.test.js`: `npm test` now fails if any `VM.*` member lacks a reference entry, or a reference heading names something that doesn't exist.
- `CHANGELOG.md`.

### Changed

- CI renders the whole docs site (`quarto render`) rather than only `example.qmd`, so every documented snippet is compiled through the extension on each push.
- `README.md` is now a front door that links into the docs; `CLAUDE.md` keeps the invariants and gotchas and no longer duplicates the function catalog.
- `dist/mathviz.js` grew from ~143 kB to ~173 kB, all documentation comments.

### Removed

- The CSS tokens `--vm-font-weight-body` and `--vm-font-weight-display`. They were declared with defaults but read by nothing -- no stylesheet, no script -- so overriding them never had an effect. A site that set them can delete the declarations.

### Fixed

- Documentation that had drifted from the code: `VM.numerical.polynomialFit` returns `{coeffs, evaluate, totalSquaredError}` (not a bare coefficient array); `VM.expressions.makeRational(expr)` takes no math.js instance and parses literals only; `VM.numerical.l1Regression` also returns `iterations`; `VM.ui.renderTable` accepts `csvHeaders` and `filename`; the table classes are `ojs-table-toolbar`/`ojs-table-container` (there is no `ojs-table`); `VM.plotting.themeName()` exists.
- `src/js/ui/slider-play.js` now ends in `})(window)` like every other module (it ended in `})(globalThis);`; behaviour unchanged).
- `.github/workflows/ci.yml` was not valid YAML (an unquoted `run:` containing `: `), so CI had never run; and `npm ci` had no `package-lock.json` to install from. Both fixed, and CI is green.
- Two dead statements in `chart-theme.js` (an unused `surface` read in `layout()`, a no-op in `plotOptions()`) and a stale comment in `gamma-pdf.js` referring to a function that isn't in this library.

## [0.1.1] - 2026-09-20

### Fixed

- The dark-mode selector is root-scoped -- `html[data-bs-theme="dark"]`, `body[data-bs-theme="dark"]`, `html.vm-dark`, `body.vm-dark` -- instead of a bare `[data-bs-theme="dark"]` / `.vm-dark`. Quarto sets `data-bs-theme="dark"` directly on its `<nav>` to force a dark navbar, and since custom properties inherit, the unscoped match leaked the whole dark palette into the navbar on a light page. Changed in both places the list lives (`src/css/tokens.css` and `settings.darkSelector` in `src/js/plotting/chart-theme.js`). A site that relied on `.vm-dark` on some element other than `<html>`/`<body>` must move it.

## [0.1.0] - 2026-09-20

### Added

- Initial release, extracted from [Visual Math Lab](https://github.com/apurvanakade/VisualMathLab)'s `js/` and stylesheet into a standalone library shipped as a Quarto extension (`_extensions/mathviz/`) and a script bundle (`dist/`).
- `VM.expressions`, `VM.numerical`, `VM.sampling`, `VM.filters`, `VM.distributions`, `VM.plotting`, `VM.ui`, `VM.discreteMath`.
- The `--vm-*` token contract, the `ojs-*` panel and chart-block classes, the Plotly modebar patch, slider playback, the draggable legend overlay, the SVG fullscreen button.
- The Lua filter with `plotly`, `mathjs`, `css` and `referrer` options.

[Unreleased]: https://github.com/apurvanakade/mathviz/compare/v1.27.2...HEAD
[1.27.2]: https://github.com/apurvanakade/mathviz/compare/v1.27.1...v1.27.2
[1.27.1]: https://github.com/apurvanakade/mathviz/compare/v1.27.0...v1.27.1
[1.27.0]: https://github.com/apurvanakade/mathviz/compare/v1.26.1...v1.27.0
[1.26.1]: https://github.com/apurvanakade/mathviz/compare/v1.26.0...v1.26.1
[1.26.0]: https://github.com/apurvanakade/mathviz/compare/v1.25.1...v1.26.0
[1.25.1]: https://github.com/apurvanakade/mathviz/compare/v1.25.0...v1.25.1
[1.25.0]: https://github.com/apurvanakade/mathviz/compare/v1.24.0...v1.25.0
[1.24.0]: https://github.com/apurvanakade/mathviz/compare/v1.23.1...v1.24.0
[1.23.1]: https://github.com/apurvanakade/mathviz/compare/v1.23.0...v1.23.1
[1.23.0]: https://github.com/apurvanakade/mathviz/compare/v1.22.1...v1.23.0
[1.22.1]: https://github.com/apurvanakade/mathviz/compare/v1.22.0...v1.22.1
[1.22.0]: https://github.com/apurvanakade/mathviz/compare/v1.21.0...v1.22.0
[1.21.0]: https://github.com/apurvanakade/mathviz/compare/v1.20.1...v1.21.0
[1.20.1]: https://github.com/apurvanakade/mathviz/compare/v1.20.0...v1.20.1
[1.20.0]: https://github.com/apurvanakade/mathviz/compare/v1.19.1...v1.20.0
[1.19.1]: https://github.com/apurvanakade/mathviz/compare/v1.19.0...v1.19.1
[1.19.0]: https://github.com/apurvanakade/mathviz/compare/v1.18.0...v1.19.0
[1.18.0]: https://github.com/apurvanakade/mathviz/compare/v1.17.0...v1.18.0
[1.17.0]: https://github.com/apurvanakade/mathviz/compare/v1.16.2...v1.17.0
[1.16.2]: https://github.com/apurvanakade/mathviz/compare/v1.16.1...v1.16.2
[1.16.1]: https://github.com/apurvanakade/mathviz/compare/v1.16.0...v1.16.1
[1.16.0]: https://github.com/apurvanakade/mathviz/compare/v1.15.1...v1.16.0
[1.15.1]: https://github.com/apurvanakade/mathviz/compare/v1.15.0...v1.15.1
[1.15.0]: https://github.com/apurvanakade/mathviz/compare/v1.14.0...v1.15.0
[1.14.0]: https://github.com/apurvanakade/mathviz/compare/v1.13.0...v1.14.0
[1.13.0]: https://github.com/apurvanakade/mathviz/compare/v1.12.0...v1.13.0
[1.12.0]: https://github.com/apurvanakade/mathviz/compare/v1.11.0...v1.12.0
[1.11.0]: https://github.com/apurvanakade/mathviz/compare/v1.10.0...v1.11.0
[1.10.0]: https://github.com/apurvanakade/mathviz/compare/v1.9.0...v1.10.0
[1.9.0]: https://github.com/apurvanakade/mathviz/compare/v1.8.0...v1.9.0
[1.8.0]: https://github.com/apurvanakade/mathviz/compare/v1.7.0...v1.8.0
[1.7.0]: https://github.com/apurvanakade/mathviz/compare/v1.6.0...v1.7.0
[1.6.0]: https://github.com/apurvanakade/mathviz/compare/v1.5.2...v1.6.0
[1.5.2]: https://github.com/apurvanakade/mathviz/compare/v1.5.1...v1.5.2
[1.5.1]: https://github.com/apurvanakade/mathviz/compare/v1.5.0...v1.5.1
[1.5.0]: https://github.com/apurvanakade/mathviz/compare/v1.4.1...v1.5.0
[1.4.1]: https://github.com/apurvanakade/mathviz/compare/v1.4.0...v1.4.1
[1.4.0]: https://github.com/apurvanakade/mathviz/compare/v1.3.2...v1.4.0
[1.3.2]: https://github.com/apurvanakade/mathviz/compare/v1.3.1...v1.3.2
[1.3.1]: https://github.com/apurvanakade/mathviz/compare/v1.3.0...v1.3.1
[1.3.0]: https://github.com/apurvanakade/mathviz/compare/v1.2.0...v1.3.0
[1.2.0]: https://github.com/apurvanakade/mathviz/compare/v1.1.1...v1.2.0
[1.1.1]: https://github.com/apurvanakade/mathviz/compare/v1.1.0...v1.1.1
[1.1.0]: https://github.com/apurvanakade/mathviz/compare/v1.0.0...v1.1.0
[1.0.0]: https://github.com/apurvanakade/mathviz/compare/v0.13.0...v1.0.0
[0.13.0]: https://github.com/apurvanakade/mathviz/compare/v0.12.1...v0.13.0
[0.12.1]: https://github.com/apurvanakade/mathviz/compare/v0.12.0...v0.12.1
[0.12.0]: https://github.com/apurvanakade/mathviz/compare/v0.11.0...v0.12.0
[0.11.0]: https://github.com/apurvanakade/mathviz/compare/v0.10.0...v0.11.0
[0.10.0]: https://github.com/apurvanakade/mathviz/compare/v0.9.2...v0.10.0
[0.9.2]: https://github.com/apurvanakade/mathviz/compare/v0.9.1...v0.9.2
[0.9.1]: https://github.com/apurvanakade/mathviz/compare/v0.9.0...v0.9.1
[0.9.0]: https://github.com/apurvanakade/mathviz/compare/v0.8.0...v0.9.0
[0.8.0]: https://github.com/apurvanakade/mathviz/compare/v0.7.0...v0.8.0
[0.7.0]: https://github.com/apurvanakade/mathviz/compare/v0.6.0...v0.7.0
[0.6.0]: https://github.com/apurvanakade/mathviz/compare/v0.5.0...v0.6.0
[0.5.0]: https://github.com/apurvanakade/mathviz/compare/v0.4.3...v0.5.0
[0.4.3]: https://github.com/apurvanakade/mathviz/compare/v0.4.2...v0.4.3
[0.4.2]: https://github.com/apurvanakade/mathviz/compare/v0.4.1...v0.4.2
[0.4.1]: https://github.com/apurvanakade/mathviz/compare/v0.4.0...v0.4.1
[0.4.0]: https://github.com/apurvanakade/mathviz/compare/v0.3.3...v0.4.0
[0.3.3]: https://github.com/apurvanakade/mathviz/compare/v0.3.2...v0.3.3
[0.3.2]: https://github.com/apurvanakade/mathviz/compare/v0.3.1...v0.3.2
[0.3.1]: https://github.com/apurvanakade/mathviz/compare/v0.3.0...v0.3.1
[0.3.0]: https://github.com/apurvanakade/mathviz/compare/v0.2.1...v0.3.0
[0.2.1]: https://github.com/apurvanakade/mathviz/compare/v0.2.0...v0.2.1
[0.2.0]: https://github.com/apurvanakade/mathviz/compare/v0.1.16...v0.2.0
[0.1.16]: https://github.com/apurvanakade/mathviz/compare/v0.1.15...v0.1.16
[0.1.15]: https://github.com/apurvanakade/mathviz/compare/v0.1.14...v0.1.15
[0.1.14]: https://github.com/apurvanakade/mathviz/compare/v0.1.13...v0.1.14
[0.1.13]: https://github.com/apurvanakade/mathviz/compare/v0.1.12...v0.1.13
[0.1.12]: https://github.com/apurvanakade/mathviz/compare/v0.1.11...v0.1.12
[0.1.11]: https://github.com/apurvanakade/mathviz/compare/v0.1.10...v0.1.11
[0.1.10]: https://github.com/apurvanakade/mathviz/compare/v0.1.7...v0.1.10
[0.1.7]: https://github.com/apurvanakade/mathviz/compare/v0.1.6...v0.1.7
[0.1.6]: https://github.com/apurvanakade/mathviz/compare/v0.1.4...v0.1.6
[0.1.4]: https://github.com/apurvanakade/mathviz/compare/v0.1.3...v0.1.4
[0.1.3]: https://github.com/apurvanakade/mathviz/compare/v0.1.2...v0.1.3
[0.1.2]: https://github.com/apurvanakade/mathviz/compare/v0.1.1...v0.1.2
[0.1.1]: https://github.com/apurvanakade/mathviz/compare/v0.1.0...v0.1.1
[0.1.0]: https://github.com/apurvanakade/mathviz/releases/tag/v0.1.0
