/**
 * Copyright (c) 2026 Apurva Nakade. All rights reserved.
 * Released under Apache 2.0 license as described in the file LICENSE.
 * Authors: Apurva Nakade
 */

// Browser layout test: renders the fixture site in fixtures/layout/ through this
// checkout's extension and asserts, in a real Chromium, what the unit tests'
// stubbed DOM cannot see -- the page renders wrong without anything throwing:
//
//   - slider tracks squeezed by a cascade fight (Observable Inputs injects its
//     `.oi-<hash>` rules at runtime, after mathviz.css, and wins every tie;
//     tracks once measured 0px), at desktop and phone width;
//   - the playback popover clipped by an ancestor's overflow (it is visible
//     only because it is a top-layer [popover]);
//   - a slider below the chart it drives, or a stat row above it;
//   - a page that scrolls sideways on a phone;
//   - chart blocks in a layout-ncol row not side by side on a desktop, or
//     not stacked at full width on a phone (each once measured 0px there);
//   - ?embed=1 / ?embed=<id> showing anything but the chosen .vm-app, or
//     showing it narrower than the content column;
//   - a framed app ignoring the color scheme its host asks for (theme=dark,
//     or a posted message), or storing it as the reader's own;
//   - the Share dialog's links and <iframe> snippet.
//   - a same-page link jumping instead of scrolling, Back not returning to
//     the line the reader left, or a link up the page leaving its target
//     under the navbar; and any of it on a page with smooth-scroll: false;
//   - a link into a page (page.html#target) leaving its target out of place
//     once content above it has rendered, or holding it there after the
//     reader scrolls;
//   - the sidebar search box not narrowing the menu;
//   - grid listing cards wider than --vm-card-width, more than one to a
//     row on a phone, or with a title pushed off the card's left edge (the
//     auto margins of a prose-width rule once centred every short one);
//   - the category cloud not moved above the grid, or without "All" first,
//     not cleared by Back to "All", or left above the window after a
//     card's tag filters the grid; a word in it not at its count step's
//     size (0.85em to 1.3em), or the selected entry in the others' color;
//   - on a page whose only listing has a custom template, the cloud not
//     moved above that listing, or not filtering its rows;
//   - on a site with no project mathviz:, a page's mathviz-page: options
//     ignored (fixtures/page-options/);
//   - a page that sets an option with mathviz-page: losing the options
//     _quarto.yml sets (the referrer meta, fonts, sidebar rail and search);
//   - the sidebar rail not hiding the sidebar, not opening, pinning and
//     closing, showing Quarto's phone breadcrumb bar with a lone crumb or
//     hiding a two-crumb trail, starting the sidebar or itself anywhere
//     but under whichever of the navbar and that bar is lowest, not centring the body column at the grid: width (in a frame
//     too), squeezing a TOC, or drawing a rail in a frame -- or anything of
//     it reaching a page that turns it off (no-rail.qmd); a page with a
//     TOC not keeping its body column centred where the window has room
//     for the TOC beside it;
//   - quiet-toc not hiding the TOC's heading, not fading the list, not
//     holding it at the middle of the window (at the top of the page and
//     at its foot), showing the list on a phone or in a frame, or reaching
//     a page that doesn't turn it on; a framed page with a TOC keeping
//     a track for the hidden list, which holds its app off centre;
//   - a draggable point drawn away from the data point it stands for
//     (after a drag, a theme toggle or a resize), escaping its bounds,
//     losing its value on a theme toggle, showing a focus ring after a
//     mouse drag, or trapping a touch scroll that starts beside it.
//   - an Observable Plot chart without the SVG modebar, or with two; the
//     bar on the wrong host, not at the figure's corner, rebuilt by a
//     re-run, shown on a chart that opted out, a Plotly block or a color
//     legend; a bare Plot cell moved by it; fullscreen enlarging anything
//     but the host, or not letterboxing the figure; two figures in a
//     .vm-figure-row not side by side on a desktop, not stacked on a
//     phone, or not both on screen side by side in fullscreen; a
//     VM.ui.staticFigure not centered in its column, its title or chart
//     off the figure's centre (a key wider than the chart included), or
//     its row of charts not side by side on a desktop, not stacked on a
//     phone, or not both on screen side by side in fullscreen;
//   - an overlay legend under the Plotly modebar while the chart is
//     hovered (a top-right one at rest, or any one dragged there), or a
//     legend row the modebar keeps from being clicked.
//   - a link preview without the target page's cover, title or opening
//     text, with a section link showing the page instead of the section,
//     with untypeset math, outside the window or over its own link, left
//     open after the pointer goes or Escape is pressed; an app's link not
//     showing its section, an off-screen section of the same page without
//     a card; or a card on a link that should have none (a place on this
//     page that is on screen, another site, the navbar, inside
//     .vm-no-preview, an SVG <a>), on a device that can't hover, or in
//     embed mode.
//
// The checks came from Visual Math Lab's crawl, which ran them on every one
// of its pages and was cut back because a heavy page on a busy runner made
// them flaky. Here they run on small fixture pages, one at a time.
//
// Usage: npm run test:layout              (render, then check)
//        node scripts/check-layout.mjs --no-render   (reuse each fixture's _site)

import fs from 'node:fs'
import http from 'node:http'
import path from 'node:path'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { chromium } from './playwright.mjs'

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
// The first two fixture sites: layout/ sets project mathviz: options, as Visual Math
// Lab does; page-options/ sets none, so its page's mathviz-page: options
// are the only ones.
const siteDir = path.join(repoRoot, 'fixtures', 'layout')
const pageOptionsDir = path.join(repoRoot, 'fixtures', 'page-options')
// The rail with `website: bread-crumbs: false`, a project-level setting.
const noCrumbsDir = path.join(repoRoot, 'fixtures', 'no-crumbs')
// Ceilings, not delays: a settled page costs one poll. Generous because the
// first load on a cold CI runner fetches Plotly, math.js and MathJax from
// their CDNs; every later load is served from the shared context's cache.
const navigationTimeoutMs = 60000
const settleTimeoutMs = 30000
const pages = ['index.html', 'sliders.html', 'multi.html', 'quiet.html']
const listingPages = ['cards.html']
const pageOptionsPages = ['posts.html']
const dragPages = ['drag.html']
// Overlay legends in both top corners, against the Plotly modebar.
const legendPages = ['legend.html']
// Prose pages for the sidebar rail: one with a TOC under it, one inside a
// sidebar section (two breadcrumbs, where every other page has one), one
// that turns it off with mathviz-page:.
const railPages = ['rail-toc.html', 'crumbs.html', 'no-rail.html']
// The rail on the site with breadcrumbs off: a default title block, and
// title-block-style: none.
const noCrumbsPages = ['index.html', 'plain-title.html']
// A long prose page with a TOC and quiet-toc, under the rail.
const quietTocPages = ['quiet-toc.html']
// Lecture-notes prose: inline math, theorems, an exercise, a callout.
const prosePages = ['prose.html']
// The SVG modebar in each situation it has to tell apart.
const modebarPages = ['modebar.html']
// Links to other pages, with link-preview on.
const previewPages = ['preview.html']

// The fixture site is its own Quarto project, which only finds an extension
// in its own _extensions/ -- so copy this checkout's in (gitignored), the
// way `npm run build` mirrors it into starter/.
function render(dir) {
  const target = path.join(dir, '_extensions', 'mathviz')
  fs.rmSync(target, { recursive: true, force: true })
  fs.cpSync(path.join(repoRoot, '_extensions', 'mathviz'), target, { recursive: true })
  const result = spawnSync('quarto', ['render', dir], { stdio: 'inherit' })
  if (result.status !== 0) throw new Error(`quarto render ${path.relative(repoRoot, dir)} failed`)
}

// Module scripts don't load from file://, so serve _site/ over HTTP.
const contentTypes = {
  '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css',
  '.json': 'application/json', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.png': 'image/png'
}

function serve(outDir) {
  const server = http.createServer((req, res) => {
    const urlPath = decodeURIComponent(new URL(req.url, 'http://x').pathname)
    let file = path.join(outDir, urlPath)
    if (!file.startsWith(outDir)) { res.writeHead(403); res.end(); return }
    if (fs.existsSync(file) && fs.statSync(file).isDirectory()) file = path.join(file, 'index.html')
    if (!fs.existsSync(file)) { res.writeHead(404); res.end(); return }
    res.writeHead(200, { 'Content-Type': contentTypes[path.extname(file)] || 'application/octet-stream' })
    fs.createReadStream(file).pipe(res)
  })
  return new Promise(resolve => {
    server.listen(0, '127.0.0.1', () => resolve(server))
  })
}

// The functions below run in the page (page.evaluate), so they can't use
// anything from this module.

function sliderTrackProblems() {
  // Both thresholds are derived from a measurement of all 24 sliders on
  // Visual Math Lab at the desktop pass's viewport, not picked by feel:
  //   narrowest legitimate track: 147px, at 49% of its form
  //     (apps/positive-predictive-value, three sliders sharing a panel grid row)
  //   widest: 706px at 80% (the root-finding step sliders)
  //   the regressions being guarded against measured 0px, and 35px in a
  //     ~250px form -- i.e. 14% of it
  // So each floor sits roughly a third below the narrowest real value and
  // far above both failures. Re-measure rather than lower a threshold if a
  // legitimately narrower control is ever added. At a phone's 390px the
  // narrowest is 157px at 50% (the Sperner pages' subdivision slider, whose
  // label takes a line of its own in a bar that narrow), inside both floors.
  //
  // The ratio matters as much as the pixel count: it is what catches a
  // track squeezed by a label or readout that took the row, and unlike an
  // absolute width it does not move when the viewport does.
  const MIN_TRACK_PX = 100
  const MIN_TRACK_RATIO = 0.35
  const bad = []
  for (const input of document.querySelectorAll('.ojs-panel input[type="range"], .ojs-chart-controls input[type="range"]')) {
    const form = input.closest('form') || input
    // Skip anything not actually laid out: a collapsed callout, or a panel
    // hidden at this viewport. offsetParent is null for display:none
    // subtrees, which is exactly those cases.
    if (form.offsetParent === null) continue
    if (form.getBoundingClientRect().width === 0) continue
    const formWidth = form.getBoundingClientRect().width
    const width = Math.round(input.getBoundingClientRect().width)
    const ratio = width / formWidth
    const label = (form.querySelector('label')?.textContent || '?').trim()
    if (width < MIN_TRACK_PX) {
      bad.push(`slider "${label}" track is ${width}px wide (expected >= ${MIN_TRACK_PX}px)`)
    } else if (ratio < MIN_TRACK_RATIO) {
      bad.push(`slider "${label}" track is only ${Math.round(ratio * 100)}% of its control ` +
               `(${width}px of ${Math.round(formWidth)}px, expected >= ${Math.round(MIN_TRACK_RATIO * 100)}%)`)
    }
  }
  return bad
}
// Chart blocks in a layout-ncol row (multi.qmd has two such rows): each is
// the cell itself, or sits inside it, as in a captioned subfigure. On a
// desktop they share the row; on a phone Quarto stacks them, and each once
// measured 0px wide there: a chart block has no content width, and the
// stacked column sizes its cells to their content. `expectedRows` is how many
// such rows the page should have at least, so the check can't pass by finding
// nothing.
function layoutRowChartProblems({ phone, expectedRows }) {
  const bad = []
  let rows = 0
  for (const row of document.querySelectorAll('.quarto-layout-row')) {
    const blocks = []
    for (const cell of row.querySelectorAll(':scope > .quarto-layout-cell')) {
      const block = cell.matches('.ojs-chart-block') ? cell : cell.querySelector('.ojs-chart-block')
      if (block) blocks.push(block)
    }
    if (blocks.length < 2) continue
    rows++
    const rowWidth = row.getBoundingClientRect().width
    // A stacked cell takes the whole row; a side-by-side one its share,
    // less the gap between cells (hence 80%).
    const expected = phone ? rowWidth : rowWidth / blocks.length
    const boxes = []
    for (const block of blocks) boxes.push(block.getBoundingClientRect())
    for (let i = 0; i < boxes.length; i++) {
      const width = Math.round(boxes[i].width)
      if (width < 0.8 * expected) {
        bad.push(`chart block ${i + 1} of a layout-ncol row is ${width}px wide (expected about ${Math.round(expected)}px)`)
      }
      const chart = blocks[i].querySelector('.js-plotly-plot')
      if (!chart) {
        bad.push(`chart block ${i + 1} of a layout-ncol row has no chart`)
      } else if (chart.getBoundingClientRect().width < 0.8 * expected) {
        bad.push(`the chart in block ${i + 1} of a layout-ncol row is ${Math.round(chart.getBoundingClientRect().width)}px wide (expected about ${Math.round(expected)}px)`)
      }
      if (i === 0) continue
      if (phone && boxes[i].top < boxes[i - 1].bottom - 1) {
        bad.push(`chart blocks ${i} and ${i + 1} of a layout-ncol row are not stacked on a phone`)
      }
      if (!phone && Math.abs(boxes[i].top - boxes[i - 1].top) > 1) {
        bad.push(`chart blocks ${i} and ${i + 1} of a layout-ncol row are not side by side on a desktop`)
      }
    }
  }
  if (rows < expectedRows) bad.push(`${rows} layout-ncol rows of chart blocks on the page (expected ${expectedRows})`)
  return bad
}
function slidersBelowChart() {
  const bad = []
  for (const block of document.querySelectorAll('.ojs-chart-block')) {
    const chart = block.querySelector('.js-plotly-plot')
    if (!chart || chart.offsetParent === null) continue
    const chartTop = chart.getBoundingClientRect().top
    for (const input of block.querySelectorAll('input[type="range"]')) {
      if (input.offsetParent === null) continue
      if (input.getBoundingClientRect().top >= chartTop) {
        const label = (input.closest('form')?.querySelector('label')?.textContent || '?').trim()
        bad.push(`slider "${label}" sits below the chart it drives`)
      }
    }
  }
  return bad
}
// A VM.ui.statRow in a chart block belongs under the chart, whatever order
// its cell comes in (stat-row.css orders it last); sliders.qmd writes one
// before its chart cell to prove it.
function statRowsAboveChart() {
  const bad = []
  for (const block of document.querySelectorAll('.ojs-chart-block')) {
    const chart = block.querySelector('.js-plotly-plot, svg[class^="plot-"]')
    if (!chart || chart.offsetParent === null) continue
    const chartBottom = chart.getBoundingClientRect().bottom
    for (const row of block.querySelectorAll('.vm-stat-row')) {
      if (row.offsetParent === null) continue
      if (row.getBoundingClientRect().top < chartBottom) {
        const first = (row.querySelector('.vm-stat-label')?.textContent || '?').trim()
        bad.push(`the stat row starting "${first}" is not below its chart`)
      }
    }
  }
  return bad
}
function embedProblems(expectedId) {
  const main = document.getElementById('quarto-document-content')
  if (!main) return ['no #quarto-document-content']
  const problems = []
  const apps = main.querySelectorAll('.vm-app')
  if (apps.length === 0) problems.push('no .vm-app block on the page (wrap the app in <div class="vm-app">)')
  let active = null
  for (const app of apps) {
    if (app.classList.contains('vm-app-active')) active = app
  }
  if (active === null) {
    problems.push('no .vm-app-active block')
    return problems
  }
  if (expectedId !== null && active.id !== expectedId) {
    problems.push(`active .vm-app is #${active.id || '(no id)'}, expected #${expectedId}`)
  }
  const activeBox = active.getBoundingClientRect()
  if (activeBox.height === 0) problems.push('the active .vm-app has zero height')
  // Nothing inside the content column (a wrapper with a max-width, say)
  // may hold the app narrower than the column itself. A Plotly chart
  // is fitted to its box, so this shows.
  const columnWidth = main.getBoundingClientRect().width
  if (activeBox.width < 0.9 * columnWidth) {
    problems.push(`the active .vm-app is ${Math.round(activeBox.width)}px wide in a ${Math.round(columnWidth)}px content column`)
  }
  for (const el of main.querySelectorAll('*')) {
    if (el === active || active.contains(el) || el.contains(active)) continue
    if (el.getBoundingClientRect().height > 0) {
      const label = el.tagName.toLowerCase() + (el.id ? '#' + el.id : '') + (el.className ? '.' + String(el.className).split(' ').join('.') : '')
      problems.push(`non-app content visible in embed mode: ${label}`)
    }
  }
  return problems
}
// The grid listing on cards.html. `phone` adds the one-column check. The
// card's own box is measured, not its hover panel (a ::before), which
// overhangs it on purpose.
function cardProblems(phone) {
  const problems = []
  const cards = Array.from(document.querySelectorAll('.quarto-grid-item')).filter((card) => card.offsetParent !== null)
  if (cards.length < 3) return [`expected the fixture's 4 cards, found ${cards.length} visible`]
  const cap = parseFloat(getComputedStyle(document.body).getPropertyValue('--vm-card-width')) *
    parseFloat(getComputedStyle(document.documentElement).fontSize)
  if (!(cap > 0)) problems.push('--vm-card-width is not set (theme not loaded?)')
  for (const card of cards) {
    const box = card.getBoundingClientRect()
    const title = card.querySelector('.card-title')
    const name = (title?.textContent || '?').trim()
    if (!phone && cap > 0 && box.width > cap + 1) {
      problems.push(`card "${name}" is ${Math.round(box.width)}px wide, past --vm-card-width (${Math.round(cap)}px)`)
    }
    if (title) {
      const offset = title.getBoundingClientRect().left - box.left
      if (Math.abs(offset) > 1) problems.push(`card "${name}"'s title starts ${Math.round(offset)}px from the card's left edge`)
    }
  }
  if (phone) {
    const lefts = new Set(cards.map((card) => Math.round(card.getBoundingClientRect().left)))
    if (lefts.size !== 1) problems.push(`cards sit in ${lefts.size} columns on a phone, expected 1`)
  }
  const cloud = document.querySelector('.vm-category-cloud')
  const grid = document.querySelector('.quarto-listing-container-grid')
  if (!cloud) {
    problems.push('no .vm-category-cloud (category-cloud.js did not move the cloud)')
  } else {
    if (!grid || !(cloud.compareDocumentPosition(grid) & Node.DOCUMENT_POSITION_FOLLOWING)) problems.push('the category cloud is not above the grid')
    const first = cloud.querySelector('.category')
    if (!first || !first.classList.contains('category--all') || first.textContent.trim() !== 'All') {
      problems.push(`the cloud's first entry is ${JSON.stringify(first?.textContent.trim() ?? null)}, expected "All"`)
    }
    if (document.getElementById('quarto-margin-sidebar')) problems.push('the emptied margin sidebar is still on the page')
    // category-cloud.css: each word at its step's size, 0.85em to 1.3em of
    // its entry (Quarto's own rules, which tie on specificity, go to 2.5em),
    // and the selected entry in a color of its own.
    for (const word of cloud.querySelectorAll('.quarto-category-count')) {
      const step = Number(/category-cloud-(\d+)/.exec(word.className)?.[1])
      const ratio = parseFloat(getComputedStyle(word).fontSize) / parseFloat(getComputedStyle(word.parentElement).fontSize)
      if (Math.abs(ratio - (0.8 + 0.05 * step)) > 0.01) problems.push(`"${word.textContent.trim()}" (step ${step}) is ${ratio.toFixed(2)}em in the cloud, expected ${(0.8 + 0.05 * step).toFixed(2)}em`)
    }
    const other = cloud.querySelector('.category:not(.active)')
    if (first && other && getComputedStyle(first).color === getComputedStyle(other).color) problems.push('the selected "All" has the same color as the other entries')
  }
  return problems
}

// cards.qmd turns the cloud on with mathviz-page:; the options _quarto.yml
// sets must reach it too. A page-level mathviz: would have replaced them,
// and nothing would throw -- the page would just lack them.
function projectOptionProblems() {
  const problems = []
  if (document.querySelector('meta[name="referrer"]')?.content !== 'same-origin') problems.push('no <meta name="referrer" content="same-origin"> (referrer)')
  if (!document.querySelector('link[href*="mathviz-fonts-"]')) problems.push('no mathviz-fonts stylesheet (fonts)')
  if (!document.querySelector('.vm-sidebar-search')) problems.push('no .vm-sidebar-search (sidebar-search)')
  if (!document.getElementById('vm-sidebar-rail')) problems.push('no #vm-sidebar-rail (sidebar-rail)')
  return problems
}

// The sidebar rail at rest, on a page it drives: the class on <html>, the
// rail, the sidebar off-canvas, and the body column centred in the window
// at the width the fixture's grid: asks for (body-width 1000px less two
// 1.5em gutters), which reaches the stylesheet only through the custom
// properties the filter writes.
function railAtRestProblems(bodyWidth) {
  const problems = []
  const root = document.documentElement
  if (!root.classList.contains('vm-sidebar-rail')) problems.push('html.vm-sidebar-rail not set')
  const rail = document.getElementById('vm-sidebar-rail')
  if (!rail) return [...problems, 'no #vm-sidebar-rail']
  const sidebar = document.getElementById('quarto-sidebar')
  if (!sidebar) return [...problems, 'no #quarto-sidebar']
  const sb = sidebar.getBoundingClientRect()
  if (sb.right > 1) problems.push(`the closed sidebar is on screen (right edge at ${Math.round(sb.right)}px)`)
  const toggle = rail.querySelector('button[data-vm-toggle]').getBoundingClientRect()
  if (toggle.width < 20 || toggle.left < 0 || toggle.left > 20) problems.push(`the rail's toggle is not at the left edge (${Math.round(toggle.left)}px, ${Math.round(toggle.width)}px wide)`)
  const header = document.getElementById('quarto-header')
  if (header && toggle.top < header.getBoundingClientRect().bottom - 1) problems.push('the rail sits under the navbar')
  if (bodyWidth) {
    const em = parseFloat(getComputedStyle(document.querySelector('.page-columns')).fontSize)
    const expectWidth = Math.round(bodyWidth - 3 * em)
    const col = document.querySelector('#quarto-document-content').getBoundingClientRect()
    const width = Math.round(col.width)
    if (Math.abs(width - expectWidth) > 2) problems.push(`body column ${width}px wide, expected ${expectWidth}px from grid: body-width`)
    // Within half a gutter: the grid has one more 1.5em track right of the
    // column (the collapsed margin) than left of it.
    const offCentre = Math.round(col.left + col.width / 2 - root.clientWidth / 2)
    if (Math.abs(offCentre) > 14) problems.push(`body column ${offCentre}px off the window's centre`)
  }
  return problems
}

// A first visit from 992px up: the sidebar pinned and docked -- on screen
// at the left edge, the rail riding its right edge, and the body column
// clear of it (the grid gives up the panel's width rather than the panel
// covering the start of every line).
function railDockedProblems() {
  const problems = []
  const root = document.documentElement
  if (!root.classList.contains('vm-sidebar-pinned')) problems.push('a first visit is not pinned at desktop width')
  const sidebar = document.getElementById('quarto-sidebar')
  const rail = document.getElementById('vm-sidebar-rail')
  if (!sidebar || !rail) return [...problems, 'no #quarto-sidebar or #vm-sidebar-rail']
  const sb = sidebar.getBoundingClientRect()
  if (Math.abs(sb.left) > 1) problems.push(`the docked sidebar's left edge is at ${Math.round(sb.left)}px, not 0`)
  if (Math.abs(rail.getBoundingClientRect().left - sb.right) > 1) problems.push('the rail does not ride the docked sidebar\'s edge')
  if (rail.querySelector('[data-vm-pin]').getAttribute('aria-pressed') !== 'true') problems.push('aria-pressed not true on the pin of a docked sidebar')
  const col = document.querySelector('#quarto-document-content').getBoundingClientRect()
  const railRight = rail.getBoundingClientRect().right
  if (col.left < railRight - 1) problems.push(`the docked sidebar and rail (right edge ${Math.round(railRight)}px) cover the body column (left edge ${Math.round(col.left)}px)`)
  if (root.scrollWidth > root.clientWidth) problems.push(`the docked page scrolls sideways (${root.scrollWidth}px in ${root.clientWidth}px)`)
  return problems
}

// A first visit in a window wide enough for the column to sit clear of the
// docked sidebar where it is: docking doesn't move it. The column used to
// re-centre in the space beside the panel, half the panel's width right of
// where it sat with the sidebar closed, when nothing overlapped it.
async function railWideProblems(context, url) {
  const page = await context.newPage()
  await page.setViewportSize({ width: 1920, height: 1080 })
  const problems = await load(page, url)
  const left = () => page.evaluate(() => document.querySelector('#quarto-document-content').getBoundingClientRect().left)
  const docked = await left()
  for (const problem of await page.evaluate(railDockedProblems)) problems.push(problem)
  for (const problem of await railUndockProblems(page)) problems.push(problem)
  const undocked = await left()
  if (Math.abs(docked - undocked) > 1) problems.push(`docking moved the body column ${Math.round(docked - undocked)}px in a 1920px window, where it clears the sidebar where it is`)
  // Undocked, the column is centred at the grid's width -- on a page with
  // a TOC too (this window has room for one beside the column), which
  // hangs to the column's right.
  for (const problem of await page.evaluate(railAtRestProblems, 1000)) problems.push(`undocked: ${problem}`)
  if (await page.evaluate(() => !!document.querySelector('nav#TOC'))) {
    for (const problem of await page.evaluate(tocBesideColumnProblems, 200)) problems.push(problem)
  }
  await page.close()
  return problems
}

// The hamburger on a docked sidebar closes and unpins it, giving the column
// back its full width.
async function railUndockProblems(page) {
  await page.locator('#vm-sidebar-rail button[data-vm-toggle]').click()
  await page.waitForTimeout(350)
  const problems = []
  if (await page.evaluate(() => document.documentElement.classList.contains('vm-sidebar-pinned'))) problems.push('the hamburger did not unpin a docked sidebar')
  return problems
}

// Opening, pinning and closing, from closed: the hamburger opens the panel
// with the rail riding its right edge, Escape closes it, the pin keeps it
// open through a click outside, and the hamburger closes and unpins it.
async function railInteractionProblems(page) {
  const problems = []
  const sidebarLeft = () => page.evaluate(() => Math.round(document.getElementById('quarto-sidebar').getBoundingClientRect().left))
  const isOpen = () => page.evaluate(() => document.documentElement.classList.contains('vm-sidebar-open'))
  const settle = () => page.waitForTimeout(350)
  const toggle = page.locator('#vm-sidebar-rail button[data-vm-toggle]')
  const pin = page.locator('#vm-sidebar-rail button[data-vm-pin]')
  for (const problem of await railUndockProblems(page)) problems.push(problem)
  await toggle.click()
  await settle()
  if (!(await isOpen())) problems.push('the hamburger did not open the sidebar')
  if (Math.abs(await sidebarLeft()) > 1) problems.push(`the open sidebar's left edge is at ${await sidebarLeft()}px, not 0`)
  const railLeft = await page.evaluate(() => Math.round(document.getElementById('vm-sidebar-rail').getBoundingClientRect().left))
  const sidebarRight = await page.evaluate(() => Math.round(document.getElementById('quarto-sidebar').getBoundingClientRect().right))
  if (Math.abs(railLeft - sidebarRight) > 1) problems.push(`the rail (${railLeft}px) does not ride the open sidebar's edge (${sidebarRight}px)`)
  if ((await toggle.getAttribute('aria-expanded')) !== 'true') problems.push('aria-expanded not true on the open sidebar')
  await page.keyboard.press('Escape')
  await settle()
  if (await isOpen()) problems.push('Escape did not close the sidebar')
  await pin.click()
  await settle()
  if (!(await isOpen())) problems.push('the pin did not open the sidebar')
  if ((await pin.getAttribute('aria-pressed')) !== 'true') problems.push('aria-pressed not true on the pin')
  await page.mouse.click(900, 400)
  await settle()
  if (!(await isOpen())) problems.push('a click outside closed a pinned sidebar')
  await toggle.click()
  await settle()
  if (await isOpen()) problems.push('the hamburger did not close a pinned sidebar')
  if ((await pin.getAttribute('aria-pressed')) !== 'false') problems.push('closing with the hamburger did not unpin')
  await toggle.click()
  await settle()
  await page.mouse.click(900, 400)
  await settle()
  if (await isOpen()) problems.push('a click outside did not close the sidebar')
  return problems
}

// Below 992px Quarto's breadcrumb bar sits under the navbar. The rail hides
// it when it holds a single crumb (the page's own title, right above that
// title) and keeps a longer trail; either way the sidebar and the rail
// start at the bottom of what shows -- the bar if it does, else the navbar.
function breadcrumbBarProblems(expectShown) {
  const problems = []
  const bar = document.querySelector('.quarto-secondary-nav')
  if (!bar) return ['no .quarto-secondary-nav']
  const crumbs = bar.querySelectorAll('.breadcrumb-item').length
  if (expectShown ? crumbs < 2 : crumbs !== 1) problems.push(`the fixture page has ${crumbs} breadcrumbs, expected ${expectShown ? 'two or more' : 'one'}`)
  const box = bar.getBoundingClientRect()
  const shown = getComputedStyle(bar).display !== 'none' && box.height > 0
  if (shown !== expectShown) problems.push(`the breadcrumb bar with ${crumbs} crumb(s) is ${shown ? 'shown' : 'hidden'}`)
  const header = document.getElementById('quarto-header')
  if (!header) return [...problems, 'no #quarto-header']
  const expectTop = Math.round(shown ? Math.max(box.bottom, header.getBoundingClientRect().bottom) : header.getBoundingClientRect().bottom)
  for (const id of ['quarto-sidebar', 'vm-sidebar-rail']) {
    const el = document.getElementById(id)
    if (!el) { problems.push(`no #${id}`); continue }
    const top = Math.round(el.getBoundingClientRect().top)
    if (Math.abs(top - expectTop) > 1) problems.push(`#${id} starts at ${top}px, not under the ${shown ? 'breadcrumb bar' : 'navbar'} (${expectTop}px)`)
  }
  return problems
}

// On a phone the page shows its title once, in the title block, clear of the
// rail. With bread-crumbs: false (fixtures/no-crumbs/) Quarto hides the title
// block's h1 below 992px and puts a copy in the bar the rail empties.
function phoneTitleProblems() {
  const shown = Array.from(document.querySelectorAll('h1.title, h1.quarto-secondary-nav-title')).filter(el => el.getClientRects().length > 0)
  if (shown.length !== 1) return [`${shown.length} page titles on screen, expected one`]
  const range = document.createRange()
  range.selectNodeContents(shown[0])
  const text = range.getBoundingClientRect()
  const rail = document.querySelector('.vm-rail-cluster').getBoundingClientRect()
  if (text.left < rail.right && text.top < rail.bottom && text.bottom > rail.top) return [`the rail (right edge ${Math.round(rail.right)}px) covers the title (left edge ${Math.round(text.left)}px)`]
  return []
}

// On fixtures/no-crumbs/ the bar holds only the title's copy, in the link
// the rail hides, so it is hidden.
function titleBarProblems() {
  const bar = document.querySelector('.quarto-secondary-nav')
  if (!bar || !bar.querySelector('[data-bs-toggle="collapse"] .quarto-secondary-nav-title')) return ['the fixture page has no title in the link of Quarto\'s phone bar']
  return getComputedStyle(bar).display === 'none' ? [] : ['the phone bar holding only the title is shown']
}

// With the rail on, a page with a TOC gets Quarto's own right-hand margin
// back (the rail's grid collapses it otherwise, to a 26px-wide TOC).
function railTocProblems() {
  const toc = document.querySelector('#quarto-margin-sidebar')
  if (!toc) return ['no TOC (#quarto-margin-sidebar)']
  const width = Math.round(toc.getBoundingClientRect().width)
  return width < 100 ? [`the TOC is ${width}px wide`] : []
}

// A page with the rail switched off gets nothing of it: no script, no
// stylesheet, no grid variables, no class, no rail -- and Quarto's own
// sidebar, in its grid track and on screen.
function noRailProblems() {
  const problems = []
  if (document.querySelector('script[src*="sidebar-rail"], link[href*="sidebar-rail"]')) problems.push('a sidebar-rail script or stylesheet is on the page')
  if (Array.from(document.querySelectorAll('style')).some(s => s.textContent.includes('--vm-rail-'))) problems.push('the rail\'s grid variables are on the page')
  if (document.querySelector('meta[name="mathviz:sidebar-pin-key"]')) problems.push('the rail\'s pin-key meta is on the page')
  if (document.documentElement.classList.contains('vm-sidebar-rail')) problems.push('html.vm-sidebar-rail is set')
  if (document.getElementById('vm-sidebar-rail')) problems.push('#vm-sidebar-rail is on the page')
  const sidebar = document.getElementById('quarto-sidebar')
  if (!sidebar) return [...problems, 'no #quarto-sidebar']
  const style = getComputedStyle(sidebar)
  if (style.position === 'fixed') problems.push('the sidebar is position: fixed')
  if (style.transform !== 'none') problems.push(`the sidebar has a transform (${style.transform})`)
  const sb = sidebar.getBoundingClientRect()
  if (sb.left < 0 || sb.width < 150) problems.push(`Quarto's sidebar is not in its own track (left ${Math.round(sb.left)}px, ${Math.round(sb.width)}px wide)`)
  const col = document.querySelector('#quarto-document-content').getBoundingClientRect()
  if (col.left < sb.right - 1) problems.push('the body column overlaps the sidebar')
  return problems
}

// A page with a TOC, in a window with room for it beside a centred column:
// the TOC is right of the body column, inside the window, and at the
// margin's width (the fixture's grid: margin-width, 200px), not the length
// of the side track. The width is the margin sidebar's box, which the rail
// sizes: Quarto 1.11 pads its right edge for the links' focus ring, so the
// list inside is that much narrower than the margin.
function tocBesideColumnProblems(marginWidth) {
  const problems = []
  const toc = document.querySelector('#quarto-margin-sidebar nav#TOC')
  if (!toc) return ['no TOC (#quarto-margin-sidebar nav#TOC)']
  const box = toc.getBoundingClientRect()
  const col = document.querySelector('#quarto-document-content').getBoundingClientRect()
  if (box.left < col.right) problems.push(`the TOC (left edge ${Math.round(box.left)}px) overlaps the body column (right edge ${Math.round(col.right)}px)`)
  if (box.right > document.documentElement.clientWidth) problems.push(`the TOC runs off the window (right edge ${Math.round(box.right)}px)`)
  const margin = document.getElementById('quarto-margin-sidebar').getBoundingClientRect()
  if (marginWidth && Math.abs(margin.width - marginWidth) > 2) problems.push(`the TOC's margin sidebar is ${Math.round(margin.width)}px wide, expected ${marginWidth}px from grid: margin-width`)
  return problems
}

// quiet-toc on a page with a TOC: its stylesheet, no heading, a faded list
// (the browser here has a pointer, so `hover: hover` holds), and the list
// at the middle of the window's height -- within the navbar's height of
// it, since at the top of the page the margin sidebar still starts under
// the navbar -- and wholly on screen.
function quietTocProblems() {
  const problems = []
  if (!document.querySelector('link[rel="stylesheet"][href*="quiet-toc"]')) problems.push('no quiet-toc stylesheet on the page')
  const toc = document.querySelector('#quarto-margin-sidebar nav#TOC')
  if (!toc) return [...problems, 'no TOC (#quarto-margin-sidebar nav#TOC)']
  const title = toc.querySelector('#toc-title')
  if (title && getComputedStyle(title).display !== 'none') problems.push('the TOC heading is shown')
  const opacity = parseFloat(getComputedStyle(toc).opacity)
  if (!(opacity < 0.6)) problems.push(`the TOC is not faded at rest (opacity ${opacity})`)
  const link = toc.querySelector('ul > li > a')
  if (link && parseFloat(getComputedStyle(link).borderLeftWidth) > 0) problems.push('a TOC entry has a rule on its left')
  const box = toc.getBoundingClientRect()
  const header = document.getElementById('quarto-header')
  const slack = (header ? header.getBoundingClientRect().height : 0) + 20
  const offCentre = Math.round(box.top + box.height / 2 - window.innerHeight / 2)
  if (Math.abs(offCentre) > slack) problems.push(`the TOC is ${offCentre}px off the middle of the window's height (scrollY ${Math.round(window.scrollY)})`)
  if (box.top < 0 || box.bottom > window.innerHeight) problems.push(`the TOC is partly off screen (${Math.round(box.top)}..${Math.round(box.bottom)}px in a ${window.innerHeight}px window, scrollY ${Math.round(window.scrollY)})`)
  return problems
}

// Where Quarto or embed mode hides the margin sidebar (a phone, a frame),
// quiet-toc doesn't bring it back: its `display: flex` outranks both.
function hiddenTocProblems() {
  const margin = document.getElementById('quarto-margin-sidebar')
  if (!margin) return []
  const display = getComputedStyle(margin).display
  return display === 'none' ? [] : [`the margin sidebar is shown (display: ${display})`]
}

// A page that doesn't turn quiet-toc on gets nothing of it: no stylesheet,
// and Quarto's own TOC -- its heading shown, full strength, the margin
// sidebar a plain block.
function noQuietTocProblems() {
  const problems = []
  if (document.querySelector('link[rel="stylesheet"][href*="quiet-toc"]')) problems.push('a quiet-toc stylesheet is on a page without the option')
  const margin = document.getElementById('quarto-margin-sidebar')
  if (margin && getComputedStyle(margin).display === 'flex') problems.push('the margin sidebar is a flex box on a page without quiet-toc')
  const toc = document.querySelector('#quarto-margin-sidebar nav#TOC')
  if (!toc) return problems
  const title = toc.querySelector('#toc-title')
  if (title && getComputedStyle(title).display === 'none') problems.push('the TOC heading is hidden on a page without quiet-toc')
  const opacity = parseFloat(getComputedStyle(toc).opacity)
  if (opacity !== 1) problems.push(`the TOC is faded (opacity ${opacity}) on a page without quiet-toc`)
  return problems
}

// Clicking a category filters the grid, and "All" brings every card back;
// so do Enter and Space on a focused entry.
async function cloudFilterProblems(page) {
  const shown = () => page.evaluate(() => Array.from(document.querySelectorAll('.quarto-grid-item'))
    .filter((card) => card.offsetParent !== null).length)
  const all = await shown()
  const problems = []
  await page.locator('.vm-category-cloud .category', { hasText: 'Probability' }).click({ timeout: 2000 }).catch(() => {})
  await page.waitForTimeout(150)
  if ((await shown()) !== 1) problems.push(`"Probability" left ${await shown()} cards, expected 1`)
  await page.locator('.vm-category-cloud .category--all').click({ timeout: 2000 }).catch(() => {})
  await page.waitForTimeout(150)
  if ((await shown()) !== all) problems.push(`"All" left ${await shown()} of ${all} cards`)
  await page.locator('.vm-category-cloud .category', { hasText: 'Probability' }).focus().catch(() => {})
  await page.keyboard.press('Enter')
  await page.waitForTimeout(150)
  if ((await shown()) !== 1) problems.push(`Enter on a focused "Probability" left ${await shown()} cards, expected 1`)
  await page.locator('.vm-category-cloud .category--all').focus().catch(() => {})
  await page.keyboard.press(' ')
  await page.waitForTimeout(150)
  if ((await shown()) !== all) problems.push(`Space on a focused "All" left ${await shown()} of ${all} cards`)
  const allActive = await page.evaluate(() => document.querySelector('.vm-category-cloud .category--all')?.classList.contains('active'))
  if (!allActive) problems.push('"All" is not .active after clearing the filter')
  // Back to the "#category=" All left: Quarto re-applies only a non-empty
  // category, so the cloud has to clear the filter itself. An in-page
  // anchor (a footnote, a heading) changes the hash too, and must not.
  await page.locator('.vm-category-cloud .category', { hasText: 'Probability' }).click({ timeout: 2000 }).catch(() => {})
  await page.waitForTimeout(150)
  await page.evaluate(() => { location.hash = '#fn1' })
  await page.waitForTimeout(150)
  if ((await shown()) !== 1) problems.push(`an in-page anchor (#fn1) under "Probability" left ${await shown()} cards, expected 1`)
  await page.goBack()
  await page.waitForTimeout(150)
  await page.locator('.vm-category-cloud .category--all').click({ timeout: 2000 }).catch(() => {})
  await page.waitForTimeout(150)
  await page.locator('.vm-category-cloud .category', { hasText: 'Probability' }).click({ timeout: 2000 }).catch(() => {})
  await page.waitForTimeout(150)
  await page.goBack()
  await page.waitForTimeout(150)
  if ((await shown()) !== all) problems.push(`Back from "Probability" to "All" left ${await shown()} of ${all} cards`)
  const activeAfterBack = await page.evaluate(() => Array.from(document.querySelectorAll('.vm-category-cloud .category.active'), (e) => e.textContent.trim()))
  if (activeAfterBack.join() !== 'All') problems.push(`after Back to "All" the active entries are ${JSON.stringify(activeAfterBack)}`)
  return problems
}

// A tag on the last card, scrolled to, filters the grid in place; the
// shorter page must not leave the reader past the cards, below the cloud.
// The scroll back stops the cloud just below the navbar, as a link up the
// page does (samePageLinkProblems), in every scroll mode: run once with
// motion allowed (smooth scroll's scroll-padding-top on the root) and once
// with reduced motion (no padding), where a plain scrollIntoView left the
// cloud under the navbar. `mode` names the run in the messages.
async function cardTagScrollProblems(page, mode) {
  await page.evaluate(() => window.scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' }))
  await page.waitForTimeout(150)
  const tag = page.locator('.quarto-grid-item .listing-category', { hasText: 'Probability' })
  await tag.click({ timeout: 2000 }).catch(() => {})
  // Long enough for headroom to bring the navbar back after the scroll up.
  await page.waitForTimeout(500)
  const [top, navbarBottom] = await page.evaluate(() => [
    document.querySelector('.vm-category-cloud')?.getBoundingClientRect().top ?? null,
    document.querySelector('header.fixed-top')?.getBoundingClientRect().bottom ?? null
  ])
  const after = `after a card's "Probability" tag (${mode})`
  if (top === null) return [`${after} the cloud is missing`]
  if (top < -1) return [`${after} the cloud is ${Math.round(-top)}px above the window`]
  if (navbarBottom === null || navbarBottom < 20) return [`${after} no navbar is in view (bottom edge ${navbarBottom}): the fixture needs a fixed one`]
  if (top < navbarBottom - 2) return [`${after} the cloud is at ${Math.round(top)}px, under the navbar (which ends at ${Math.round(navbarBottom)}px)`]
  if (top > navbarBottom + 8) return [`${after} the cloud is at ${Math.round(top)}px, ${Math.round(top - navbarBottom)}px below the navbar`]
  return []
}

function isSettled(isApp) {
  for (const el of document.querySelectorAll('.observablehq--running')) {
    const cell = el.closest('[data-nodetype]')
    if (cell && cell.dataset.nodetype === 'declaration') continue
    return false
  }
  if (isApp) {
    const app = document.querySelector('.vm-app')
    // A figure, not any <svg>: every slider's play button carries an icon
    // one, which exists long before (or without) the chart.
    if (app && !app.querySelector('.js-plotly-plot, svg:not(button svg)')) return false
  }
  // Untypeset math is raw TeX, which a nowrap span can stretch far past a
  // phone's width (a 789px line once, on Visual Math Lab), so a layout check
  // run before MathJax finishes measures a page no reader sees.
  for (const el of document.querySelectorAll('span.math')) {
    if (!el.querySelector('mjx-container')) return false
  }
  return true
}

// Returns the problems found while loading: a page that never settles, or a
// failed OJS cell, would otherwise pass every check below by having nothing
// to measure.
//
// Waits for `load`, not `networkidle`: the latter needs 500ms with no request
// in flight, which a page still pulling MathJax's lazy pieces from a CDN on a
// busy runner may not reach -- Visual Math Lab's crawl timed out that way.
// isSettled is the real readiness test, and it doesn't care about the network.
async function load(page, url) {
  const problems = []
  try {
    await page.goto(url, { waitUntil: 'load', timeout: navigationTimeoutMs })
  } catch (err) {
    // Report it against this page rather than abort the whole run, and still
    // run the settle wait and checks below: they say whether anything came.
    // Not every failure is a timeout (a refused connection, an aborted
    // navigation), so name the timeout only when it was one.
    if (err.name === 'TimeoutError') {
      problems.push(`page did not load within ${navigationTimeoutMs}ms: ${err.message.split('\n')[0]}`)
    } else {
      problems.push(`page.goto failed: ${err.message.split('\n')[0]}`)
    }
  }
  try {
    await page.waitForFunction(isSettled, true, { timeout: settleTimeoutMs, polling: 50 })
  } catch {
    problems.push(`page did not settle within ${settleTimeoutMs}ms (cells running, no chart, or untypeset math)`)
  }
  const failedCells = await page.evaluate(() => document.querySelectorAll('.observablehq--error').length)
  if (failedCells > 0) problems.push(`${failedCells} OJS cell(s) failed (.observablehq--error)`)
  return problems
}

// Opens each playback popover and asserts it paints where it says it is --
// getBoundingClientRect alone would not notice, since a clipped element
// still reports a full-size box.
async function popoverProblems(page) {
  const problems = []
  const carets = page.locator('.vm-play-more')
  const caretCount = await carets.count()
  if (caretCount === 0) problems.push('no playback button on any slider')
  for (let i = 0; i < caretCount; i++) {
    const caret = carets.nth(i)
    if (!(await caret.isVisible())) continue
    await caret.click({ timeout: 2000 }).catch(() => {})
    await page.waitForTimeout(150)
    const problem = await page.evaluate(() => {
      const panel = document.querySelector('.vm-play-panel:popover-open')
      if (!panel) return 'playback popover did not open'
      const r = panel.getBoundingClientRect()
      if (r.width === 0 || r.height === 0) return 'playback popover opened with a zero-size box'
      // The panel's top-left region is the part that leaves an ancestor's box
      // first, so it is where clipping shows up.
      const hit = document.elementFromPoint(r.left + Math.min(20, r.width / 2), r.top + 6)
      if (hit && (hit === panel || panel.contains(hit))) return null
      let what = 'nothing'
      if (hit) what = hit.id || (hit.className || '').toString().trim().split(/\s+/)[0] || hit.tagName
      return `playback popover is not visible at its own coordinates (covered/clipped by: ${what})`
    })
    if (problem) problems.push(problem)
    await page.keyboard.press('Escape').catch(() => {})
    await page.waitForTimeout(100)
  }
  return problems
}

async function shareProblems(page) {
  const button = page.locator('.vm-share-button').first()
  if ((await button.count()) === 0) return ['no Share button on the .vm-app']
  await button.click({ timeout: 2000 }).catch(() => {})
  await page.waitForTimeout(150)
  const problem = await page.evaluate(() => {
    const dialog = document.querySelector('dialog.vm-share-dialog')
    if (!dialog || !dialog.open) return 'share button did not open the dialog'
    const labelledBy = dialog.getAttribute('aria-labelledby')
    const label = labelledBy ? document.getElementById(labelledBy) : null
    if (!label || !label.textContent.trim()) return 'share dialog has no accessible name (aria-labelledby)'
    const code = dialog.querySelector('.vm-share-code')
    if (!code) return 'share dialog has no snippet textarea'
    const snippet = code.value
    if (!snippet.includes('<iframe')) return `share snippet is missing <iframe: ${snippet}`
    if (!snippet.includes('embed=')) return `share snippet is missing embed=: ${snippet}`
    if (!snippet.includes('https://example.com')) return `share snippet does not point at share.site-url: ${snippet}`
    const withInputs = dialog.querySelector('.vm-share-link-inputs')
    const plain = dialog.querySelector('.vm-share-link-plain')
    if (!withInputs || !plain) return 'share dialog is missing a page link'
    for (const link of [withInputs, plain]) {
      if (!link.href.startsWith('https://example.com/')) return `share link does not point at share.site-url: ${link.href}`
      if (link.href.includes('embed=')) return `share link carries embed=: ${link.href}`
    }
    if (plain.href.includes('?')) return `share link without inputs still has a query string: ${plain.href}`
    return null
  })
  await page.evaluate(() => {
    for (const dialog of document.querySelectorAll('dialog[open]')) dialog.close()
  })
  if (problem) return [problem]
  return []
}

// The sidebar search box narrows the menu as the reader types. Driven
// through events rather than Playwright's fill(), so it works the same
// whether or not a site keeps the sidebar off-canvas.
function sidebarSearchProblems() {
  const input = document.querySelector('#quarto-sidebar .vm-sidebar-search input')
  if (!input) return ['no sidebar search box (.vm-sidebar-search)']
  const visible = () => Array.from(document.querySelectorAll('#quarto-sidebar li.sidebar-item'))
    .filter((li) => getComputedStyle(li).display !== 'none')
    .map((li) => li.querySelector('.menu-text')?.textContent.trim())
  const type = (text) => {
    input.value = text
    input.dispatchEvent(new Event('input', { bubbles: true }))
  }
  const empty = document.querySelector('#quarto-sidebar .vm-sidebar-search-empty')
  const shows = (el) => el && getComputedStyle(el).display !== 'none'
  const problems = []
  const all = visible().length
  if (all < 3) problems.push(`expected the fixture's 3 sidebar entries, found ${all}`)
  type('several')
  const hits = visible()
  if (hits.length !== 1 || hits[0] !== 'Several sliders') problems.push(`"several" left ${JSON.stringify(hits)}, expected ["Several sliders"]`)
  if (shows(empty)) problems.push('"No matching pages" shows while there is a match')
  type('zzzz')
  if (visible().length !== 0) problems.push('"zzzz" left entries visible')
  if (!shows(empty)) problems.push('"No matching pages" does not show for a query with no match')
  input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
  if (input.value !== '') problems.push('Escape did not clear the search box')
  if (visible().length !== all) problems.push(`clearing the search left ${visible().length} of ${all} entries visible`)
  return problems
}

// Quarto zeroes the top margin of the first section's h2, assuming that
// section opens the page; with prose or an app above it, the heading sat on
// them with no room. The theme gives it the same margin as any later h2
// (read off a probe section appended to the page) unless the section is
// main's very first child.
function firstHeadingProblems() {
  const main = document.querySelector('main.content')
  const first = main && main.querySelector(':scope > section')
  const h2 = first && first.querySelector(':scope > h2:first-child')
  if (!h2) return []
  const prev = first.previousElementSibling
  if (!prev) return []
  const probe = document.createElement('section')
  probe.className = 'level2'
  probe.innerHTML = '<h2>probe</h2>'
  main.append(probe)
  const want = getComputedStyle(probe.firstChild).marginTop
  probe.remove()
  const got = getComputedStyle(h2).marginTop
  return got === want ? [] : [`the first section's h2 ("${h2.textContent.trim()}") has margin-top ${got} after other content; later h2s have ${want}`]
}

// The theme's reading rhythm on prose.html (theme.scss, "Block spacing" and
// "Inline math"). Every one of these rendered wrong without throwing:
// MathJax's inline boxes pushed their lines 28-35px apart where plain prose
// keeps 28px, theorems ran into the next paragraph, math drew at 122% of the
// text, and an h3 read as body text.
function proseRhythmProblems() {
  const problems = []
  const main = document.querySelector('main.content')
  const bodySize = parseFloat(getComputedStyle(main.querySelector(':scope > section > p')).fontSize)

  // Lines with inline math as far apart as the paragraph's line height.
  for (const p of main.querySelectorAll('section > p')) {
    if (!p.querySelector('mjx-container') || p.querySelector('mjx-container[display="true"]')) continue
    const lineHeight = parseFloat(getComputedStyle(p).lineHeight)
    const bottoms = []
    const walker = document.createTreeWalker(p, NodeFilter.SHOW_TEXT, {
      acceptNode: n => n.parentElement.closest('mjx-container') ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT
    })
    for (let n; (n = walker.nextNode());) {
      const range = document.createRange()
      range.selectNodeContents(n)
      for (const r of range.getClientRects()) if (r.height > 0) bottoms.push(Math.round(r.bottom))
    }
    const lines = [...new Set(bottoms)].sort((a, b) => a - b).filter((v, i, a) => i === 0 || v - a[i - 1] > 4)
    for (let i = 1; i < lines.length; i++) {
      const pitch = lines[i] - lines[i - 1]
      if (Math.abs(pitch - lineHeight) > 2.5) {
        problems.push(`a line of a paragraph with inline math is ${pitch}px below the one above; the line height is ${lineHeight.toFixed(1)}px ("${p.textContent.slice(0, 30)}")`)
        break
      }
    }
  }

  // Math at 110% of the text.
  const math = main.querySelector('p mjx-container')
  if (math) {
    const ratio = parseFloat(getComputedStyle(math).fontSize) / parseFloat(getComputedStyle(math.parentElement).fontSize)
    if (Math.abs(ratio - 1.1) > 0.02) problems.push(`inline math is ${(ratio * 100).toFixed(1)}% of the text, not 110%`)
  }

  // Headings a clear step above the text.
  const h3 = main.querySelector('h3')
  if (h3 && parseFloat(getComputedStyle(h3).fontSize) < bodySize * 1.2) {
    problems.push(`an h3 is ${getComputedStyle(h3).fontSize}, under 1.2x the ${bodySize}px text`)
  }

  // One gap around every set-apart block; none under a heading; a proof a
  // paragraph's distance under its theorem.
  const gap = (a, b) => Math.round(b.getBoundingClientRect().top - a.getBoundingClientRect().bottom)
  const paragraphGap = Math.round(parseFloat(getComputedStyle(main.querySelector('section > p')).marginBottom))
  const blockSel = '.callout, .theorem, .proof, .quarto-float, table.table'
  const gaps = new Set()
  for (const block of main.querySelectorAll(`section > :is(${blockSel})`)) {
    const name = block.className.split(' ').slice(0, 2).join('.') || block.tagName
    const prev = block.previousElementSibling
    const next = block.nextElementSibling
    if (prev && /^H\d$/.test(prev.tagName)) {
      const want = Math.round(parseFloat(getComputedStyle(prev).marginBottom))
      if (Math.abs(gap(prev, block) - want) > 1) problems.push(`${name} is ${gap(prev, block)}px under its heading, not the heading's ${want}px margin`)
    } else if (prev && block.matches('.proof') && prev.matches('.theorem')) {
      if (Math.abs(gap(prev, block) - bodySize) > 2) problems.push(`a proof is ${gap(prev, block)}px under its theorem, not 1rem`)
    } else if (prev) {
      gaps.add(gap(prev, block))
    }
    if (next && !(block.matches('.theorem') && next.matches('.proof'))) gaps.add(gap(block, next))
  }
  if (gaps.size > 1) problems.push(`the gaps around set-apart blocks differ: ${[...gaps].join(', ')}px`)
  const blockGap = [...gaps][0]
  if (blockGap !== undefined && paragraphGap !== undefined && blockGap <= paragraphGap) {
    problems.push(`set-apart blocks are ${blockGap}px from the prose, no more than paragraphs' ${paragraphGap}px`)
  }

  // The end-of-proof mark: one visible mark per proof, at its right edge;
  // none on a remark or a solution.
  const marked = el => {
    const style = getComputedStyle(el, '::after')
    return style.content.includes('\u25A1') && style.visibility === 'visible'
  }
  for (const proof of main.querySelectorAll('.proof')) {
    const holders = [proof, ...proof.querySelectorAll('*')].filter(marked)
    const want = proof.matches('.remark, .solution') ? 0 : 1
    const name = `"${proof.textContent.trim().slice(0, 30)}"`
    if (holders.length !== want) problems.push(`${name} has ${holders.length} end-of-proof marks, not ${want}`)
    if (want === 0 || holders.length !== 1) continue
    const style = getComputedStyle(holders[0], '::after')
    const atRight = style.float === 'right' || (style.display === 'block' && style.textAlign === 'right')
    if (!atRight) problems.push(`the end-of-proof mark of ${name} is not at the right`)
    if (style.float === 'right' && getComputedStyle(proof, '::after').clear !== 'both') {
      problems.push(`the end-of-proof mark of ${name} can hang out of the proof`)
    }

    // Making room for the mark leaves display math that is the proof's whole
    // last paragraph where it was: one collapsed margin under the text above.
    const last = proof.lastElementChild
    const math = last.querySelector('mjx-container[display="true"]')
    if (!math || !last.previousElementSibling || !last.firstChild.contains(math)) continue
    const margin = (el, side) => parseFloat(getComputedStyle(el)[side])
    const above = Math.max(margin(last.previousElementSibling, 'marginBottom'), margin(math, 'marginTop'))
    const got = math.getBoundingClientRect().top - last.previousElementSibling.getBoundingClientRect().bottom
    if (Math.abs(got - above) > 2) problems.push(`the display math ending ${name} is ${got.toFixed(1)}px under the text, not ${above.toFixed(1)}px`)
  }

  // Items of a prose list apart.
  const second = main.querySelector('section > ul > li + li')
  if (second && gap(second.previousElementSibling, second) < 3) problems.push('the items of a prose list touch')
  return problems
}

// A same-page link (src/chrome/smooth-scroll.*, on by default): the
// click scrolls to the target rather than jumping, Back returns to the line
// the reader left, and a link up the page stops its target below the navbar. Clicked from script, so Playwright doesn't scroll
// the link into view first and move the line being left.
async function samePageLinkProblems(page) {
  const problems = []
  const settledY = () => page.evaluate(() => new Promise((resolve) => {
    let last = window.scrollY
    let still = 0
    const tick = () => {
      still = window.scrollY === last ? still + 1 : 0
      last = window.scrollY
      if (still >= 10) resolve(last)
      else requestAnimationFrame(tick)
    }
    requestAnimationFrame(tick)
  }))
  await page.evaluate(() => window.scrollTo({ top: 200, behavior: 'instant' }))
  const left = await settledY()
  // Two frames after the click: a jump is already at the target, a scroll
  // is still on its way. The href is matched by its end: Quarto rewrites a
  // cross-reference's to the page's full address at load.
  const early = await page.evaluate(() => new Promise((resolve) => {
    document.querySelector('main a[href$="#exr-ci"]').click()
    requestAnimationFrame(() => requestAnimationFrame(() => resolve(window.scrollY)))
  }))
  const arrived = await settledY()
  // In the window, not at its top: the fixture's target ends the page.
  const [top, height] = await page.evaluate(() => [document.querySelector('#exr-ci').getBoundingClientRect().top, window.innerHeight])
  if (arrived < left + 300) problems.push(`a same-page link moved the page from ${left}px to ${arrived}px: the fixture needs its target further down`)
  else if (early >= arrived) problems.push(`a same-page link jumped to its target (at ${early}px of ${arrived}px two frames after the click) instead of scrolling`)
  if (top < 0 || top > height) problems.push(`a same-page link left its target ${Math.round(top)}px from the top of a ${height}px window`)
  if (!page.url().endsWith('#exr-ci')) problems.push(`a same-page link left the address at ${page.url()}`)
  await page.goBack()
  const back = await settledY()
  if (Math.abs(back - left) > 2) problems.push(`Back after a same-page link returned to ${back}px, not the ${left}px the reader left`)
  if (page.url().includes('#')) problems.push(`Back after a same-page link left the address at ${page.url()}`)

  // A link back up the page, from its end. Scrolling up brings Quarto's
  // navbar back (headroom), and Quarto doesn't make room for it once the
  // scroll is smooth: the target landed underneath, at the window's top.
  await page.evaluate(() => window.scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' }))
  const end = await settledY()
  await page.evaluate(() => document.querySelector('main a[href$="#thm-clt"]').click())
  const up = await settledY()
  const [targetTop, navbarBottom] = await page.evaluate(() => [
    document.querySelector('#thm-clt').getBoundingClientRect().top,
    document.querySelector('header.fixed-top')?.getBoundingClientRect().bottom ?? null
  ])
  if (navbarBottom === null || navbarBottom < 20) problems.push(`no navbar in view after a link up the page (bottom edge ${navbarBottom}): the fixture needs a fixed one`)
  else if (up > end - 100) problems.push(`a link up the page moved it from ${end}px to ${up}px: the fixture needs its target further up`)
  else if (targetTop < navbarBottom - 2) problems.push(`a link up the page left its target at ${Math.round(targetTop)}px, under the navbar (which ends at ${Math.round(navbarBottom)}px)`)
  else if (targetTop > navbarBottom + 8) problems.push(`a link up the page left its target at ${Math.round(targetTop)}px, ${Math.round(targetTop - navbarBottom)}px below the navbar`)
  return problems
}

// A link into the page (page.html#exr-ci, from another page): the target
// sits just below the navbar once the page has rendered, although content
// above it arrives after the browser has aimed its scroll -- here two
// blocks put above the first section, one while the page loads and one
// after, standing in for the OJS cells and charts of a page of apps. A
// third block below the target lets it reach the top of the window (the
// fixture's target ends the page). Then the reader scrolls, and a later
// block must not pull the page back.
async function arrivalProblems(context, url, width) {
  const problems = []
  const page = await context.newPage()
  await page.setViewportSize({ width, height: 844 })
  await page.addInitScript(() => {
    const block = (where) => {
      const el = document.createElement('div')
      el.className = 'late-block'
      el.style.height = '1500px'
      const main = document.querySelector('main')
      if (where === 'above') main.insertBefore(el, main.querySelector('section'))
      else main.appendChild(el)
    }
    window.addLateBlock = () => block('above')
    document.addEventListener('DOMContentLoaded', () => {
      block('below')
      setTimeout(() => block('above'), 50)
    })
    window.addEventListener('load', () => setTimeout(() => block('above'), 300))
  })
  const place = () => page.evaluate(() => {
    const header = document.querySelector('header.fixed-top')
    return {
      top: document.querySelector('#exr-ci').getBoundingClientRect().top,
      navbar: header ? header.clientHeight : 0,
      blocks: document.querySelectorAll('.late-block').length
    }
  })
  try {
    await page.goto(url + '#exr-ci', { waitUntil: 'load', timeout: navigationTimeoutMs })
    await page.waitForFunction(() => document.querySelectorAll('.late-block').length === 3, null, { timeout: 5000 })
    await page.waitForTimeout(500)
    const arrived = await place()
    if (Math.abs(arrived.top - arrived.navbar) > 2) problems.push(`a link into the page left its target ${Math.round(arrived.top)}px from the top of the window, not just below the ${arrived.navbar}px navbar, after content above it rendered`)
    // The reader takes over; whatever renders later no longer moves the page.
    await page.mouse.move(width / 2, 400)
    await page.mouse.wheel(0, 300)
    await page.waitForTimeout(300)
    await page.evaluate(() => window.addLateBlock())
    await page.waitForTimeout(500)
    const after = await place()
    if (Math.abs(after.top - after.navbar) < 100) problems.push(`a link into the page pulled its target back to ${Math.round(after.top)}px after the reader scrolled 300px away`)
  } catch (err) {
    problems.push(`the link-into-the-page check failed: ${err.message.split('\n')[0]}`)
  }
  await page.close()
  return problems
}

async function checkProsePage(context, base, relPath) {
  const errors = []
  for (const [label, width] of [['desktop', 1280], ['phone', 390]]) {
    const page = await context.newPage()
    await page.setViewportSize({ width, height: 844 })
    page.on('pageerror', err => errors.push(`${label} pageerror: ${err.message}`))
    for (const problem of await load(page, base + relPath)) errors.push(`${label}: ${problem}`)
    for (const problem of await page.evaluate(proseRhythmProblems)) errors.push(`${label}: ${problem}`)
    for (const problem of await page.evaluate(firstHeadingProblems)) errors.push(`${label}: ${problem}`)
    for (const problem of await samePageLinkProblems(page)) errors.push(`${label}: ${problem}`)
    await page.close()
    for (const problem of await arrivalProblems(context, base + relPath, width)) errors.push(`${label}: ${problem}`)
  }
  return errors
}

async function checkPage(context, base, relPath) {
  const errors = []
  const watch = (page, prefix) => {
    page.on('pageerror', err => errors.push(`${prefix}pageerror: ${err.message}`))
    page.on('console', msg => {
      if (msg.type() === 'error') errors.push(`${prefix}console.error: ${msg.text()}`)
    })
  }

  // Desktop, at Playwright's default 1280x720.
  const page = await context.newPage()
  watch(page, '')
  for (const problem of await load(page, base + relPath)) errors.push(`desktop: ${problem}`)
  // First, before anything below presses Escape (which closes and unpins
  // it): the first visit's docked sidebar, then undocked for the rest, laid
  // out as it was before pinned became the default.
  for (const problem of await page.evaluate(railDockedProblems)) errors.push(`sidebar rail: ${problem}`)
  for (const problem of await railUndockProblems(page)) errors.push(`sidebar rail: ${problem}`)
  for (const problem of await page.evaluate(sliderTrackProblems)) errors.push(`desktop: ${problem}`)
  for (const problem of await page.evaluate(layoutRowChartProblems, { phone: false, expectedRows: relPath === 'multi.html' ? 2 : 0 })) errors.push(`desktop: ${problem}`)
  for (const problem of await page.evaluate(slidersBelowChart)) errors.push(`desktop: ${problem}`)
  for (const problem of await page.evaluate(statRowsAboveChart)) errors.push(`desktop: ${problem}`)
  for (const problem of await popoverProblems(page)) errors.push(`desktop: ${problem}`)
  for (const problem of await shareProblems(page)) errors.push(`share: ${problem}`)
  for (const problem of await page.evaluate(sidebarSearchProblems)) errors.push(`sidebar search: ${problem}`)
  for (const problem of await page.evaluate(firstHeadingProblems)) errors.push(`desktop: ${problem}`)
  for (const problem of await page.evaluate(railAtRestProblems, 1000)) errors.push(`sidebar rail: ${problem}`)
  if (relPath === 'index.html') {
    await page.reload({ waitUntil: 'load' })
    for (const problem of await railInteractionProblems(page)) errors.push(`sidebar rail: ${problem}`)
    for (const problem of await railWideProblems(context, base + relPath)) errors.push(`wide: sidebar rail: ${problem}`)
  }
  await page.close()

  // A phone (390x844, an iPhone 14).
  const phone = await context.newPage()
  await phone.setViewportSize({ width: 390, height: 844 })
  watch(phone, 'phone ')
  for (const problem of await load(phone, base + relPath)) errors.push(`phone: ${problem}`)
  for (const problem of await phone.evaluate(sliderTrackProblems)) errors.push(`phone: ${problem}`)
  for (const problem of await phone.evaluate(layoutRowChartProblems, { phone: true, expectedRows: relPath === 'multi.html' ? 2 : 0 })) errors.push(`phone: ${problem}`)
  const scrollWidth = await phone.evaluate(() => document.documentElement.scrollWidth)
  if (scrollWidth > 390) errors.push(`phone: the page scrolls sideways (${scrollWidth}px wide in a 390px window)`)
  for (const problem of await phone.evaluate(railAtRestProblems, null)) errors.push(`phone sidebar rail: ${problem}`)
  await phone.close()

  // Embed mode: ?embed=1, then ?embed=<id> for every id-tagged block.
  const embed = await context.newPage()
  watch(embed, 'embed ')
  for (const problem of await load(embed, `${base}${relPath}?embed=1`)) errors.push(`embed=1: ${problem}`)
  if (!(await embed.evaluate(() => document.documentElement.classList.contains('vm-embed')))) {
    errors.push('embed: html.vm-embed not set')
  }
  if (await embed.evaluate(() => !!document.getElementById('vm-sidebar-rail'))) {
    errors.push('embed: the sidebar rail is on an embedded page')
  }
  // The frame hides the sidebar and the margin; the app must sit centred
  // between them (embed.css spans the content across the screen insets).
  const offCentre = await embed.evaluate(() => {
    const app = document.querySelector('.vm-app-active')
    if (!app) return 0
    const r = app.getBoundingClientRect()
    return Math.round(r.left + r.width / 2 - document.documentElement.clientWidth / 2)
  })
  if (Math.abs(offCentre) > 14) errors.push(`embed: the app is ${offCentre}px off the frame's centre`)
  // The frame's width is the host's to choose: the app spans it but for
  // Quarto's gutter, rather than keeping the page's reading column.
  const sideBand = await embed.evaluate(() => {
    const app = document.querySelector('.vm-app-active')
    if (!app) return 0
    const r = app.getBoundingClientRect()
    return Math.round(Math.max(r.left, document.documentElement.clientWidth - r.right))
  })
  if (sideBand > 40) errors.push(`embed: the app leaves a ${sideBand}px band beside it instead of filling the frame's width`)
  // embed=1 shows the page's first .vm-app; when that has an id, insist on it.
  const firstId = await embed.evaluate(() => {
    const first = document.querySelector('.vm-app')
    if (first && first.id) return first.id
    return null
  })
  for (const problem of await embed.evaluate(embedProblems, firstId)) errors.push(`embed=1: ${problem}`)
  // The frame is sized to the app (height: calc(100vh - 1rem)); anything
  // that adds to it, such as a margin from the theme, makes the frame scroll.
  const frameOverflow = await embed.evaluate(() => document.documentElement.scrollHeight - window.innerHeight)
  if (frameOverflow > 1) errors.push(`embed=1: the frame scrolls (${frameOverflow}px taller than the window)`)
  const ids = await embed.evaluate(() => {
    const found = []
    for (const app of document.querySelectorAll('#quarto-document-content .vm-app[id]')) found.push(app.id)
    return found
  })
  for (const id of ids) {
    for (const problem of await load(embed, `${base}${relPath}?embed=${encodeURIComponent(id)}`)) errors.push(`embed=${id}: ${problem}`)
    for (const problem of await embed.evaluate(embedProblems, id)) errors.push(`embed=${id}: ${problem}`)
  }
  // The host picks the frame's color scheme: theme=dark in the URL, then a
  // posted message. Both halves must follow: mathviz's tokens (html.vm-dark)
  // and Quarto's stylesheet swap (body.quarto-dark, the alternate sheet on).
  const scheme = () => ({
    tokens: document.documentElement.classList.contains('vm-dark'),
    quarto: document.body.classList.contains('quarto-dark'),
    sheet: document.querySelector('link#quarto-bootstrap.quarto-color-alternate')?.rel === 'stylesheet',
    stored: localStorage.getItem('quarto-color-scheme')
  })
  const schemeProblems = (label, got, dark) => {
    const found = []
    for (const key of ['tokens', 'quarto', 'sheet']) {
      if (got[key] !== dark) found.push(`${label}: ${key} is ${got[key]}, expected ${dark}`)
    }
    if (got.stored !== null) found.push(`${label}: the frame stored a color scheme (${got.stored}) as the reader's`)
    return found
  }
  for (const problem of await load(embed, `${base}${relPath}?embed=1&theme=dark`)) errors.push(`embed theme=dark: ${problem}`)
  errors.push(...schemeProblems('embed theme=dark', await embed.evaluate(scheme), true))
  await embed.evaluate(() => window.postMessage({ mathviz: { theme: 'light' } }, '*'))
  await embed
    .waitForFunction(() => !document.documentElement.classList.contains('vm-dark'), null, { timeout: 5000 })
    .catch(() => {})
  errors.push(...schemeProblems('embed theme message', await embed.evaluate(scheme), false))
  await embed.close()
  return errors
}

// cards.html is a listing, not an app page: no sliders, no .vm-app, so only
// the card, cloud and project-option checks and the phone's sideways scroll
// apply.
async function checkCardsPage(context, base, relPath) {
  const errors = []
  const watch = (page, prefix) => {
    page.on('pageerror', err => errors.push(`${prefix}pageerror: ${err.message}`))
    page.on('console', msg => {
      if (msg.type() === 'error') errors.push(`${prefix}console.error: ${msg.text()}`)
    })
  }
  const page = await context.newPage()
  watch(page, '')
  for (const problem of await load(page, base + relPath)) errors.push(`desktop: ${problem}`)
  for (const problem of await page.evaluate(cardProblems, false)) errors.push(`desktop: ${problem}`)
  for (const problem of await page.evaluate(projectOptionProblems)) errors.push(`desktop: ${problem}`)
  for (const problem of await cloudFilterProblems(page)) errors.push(`desktop: ${problem}`)
  await page.close()

  const phone = await context.newPage()
  await phone.setViewportSize({ width: 390, height: 844 })
  watch(phone, 'phone ')
  for (const problem of await load(phone, base + relPath)) errors.push(`phone: ${problem}`)
  for (const problem of await phone.evaluate(cardProblems, true)) errors.push(`phone: ${problem}`)
  for (const problem of await cardTagScrollProblems(phone, 'motion allowed')) errors.push(`phone: ${problem}`)
  await phone.evaluate(() => window.scrollTo(0, 0))
  // The hover panel overhangs a card by $vm-card-lift-pad; hovered, it must
  // still fit the window.
  await phone.locator('.quarto-grid-item').first().hover({ timeout: 2000 }).catch(() => {})
  const scrollWidth = await phone.evaluate(() => document.documentElement.scrollWidth)
  if (scrollWidth > 390) errors.push(`phone: the page scrolls sideways (${scrollWidth}px wide in a 390px window)`)
  await phone.close()

  // The same scroll back with reduced motion, set before the load so the
  // smooth-scroll chrome's stylesheet and script see it from the start.
  const reduced = await context.newPage()
  await reduced.setViewportSize({ width: 390, height: 844 })
  await reduced.emulateMedia({ reducedMotion: 'reduce' })
  watch(reduced, 'phone reduced-motion ')
  for (const problem of await load(reduced, base + relPath)) errors.push(`phone reduced-motion: ${problem}`)
  for (const problem of await cardTagScrollProblems(reduced, 'reduced motion')) errors.push(`phone: ${problem}`)
  await reduced.close()
  return errors
}

// no-rail.html also sets `smooth-scroll: false`: none of it loads, and the
// page keeps Quarto's jump. On every other page it is on with no option.
function noSmoothScrollProblems() {
  const problems = []
  const root = document.documentElement
  if (root.classList.contains('vm-smooth-scroll')) problems.push('html.vm-smooth-scroll on a page with smooth-scroll: false')
  if (document.querySelector('script[src*="smooth-scroll"], link[href*="smooth-scroll"]')) problems.push('smooth-scroll files loaded on a page with smooth-scroll: false')
  const behavior = getComputedStyle(root).scrollBehavior
  if (behavior !== 'auto') problems.push(`scroll-behavior is ${behavior} on a page with smooth-scroll: false`)
  return problems
}

// The rail's prose pages: rail-toc.html (rail on, with a TOC, one
// breadcrumb), crumbs.html (the same, in a sidebar section: two
// breadcrumbs) and no-rail.html (rail off), each at desktop width and on a
// phone; and, through checkNoCrumbsPage, the pages of fixtures/no-crumbs/.
async function checkRailPage(context, base, relPath, { crumbs = true } = {}) {
  const errors = []
  const watch = (page, prefix) => {
    page.on('pageerror', err => errors.push(`${prefix}pageerror: ${err.message}`))
    page.on('console', msg => {
      if (msg.type() === 'error') errors.push(`${prefix}console.error: ${msg.text()}`)
    })
  }
  const off = relPath === 'no-rail.html'
  const page = await context.newPage()
  watch(page, '')
  for (const problem of await load(page, base + relPath)) errors.push(`desktop: ${problem}`)
  if (off) {
    for (const problem of await page.evaluate(noRailProblems)) errors.push(`desktop: ${problem}`)
    for (const problem of await page.evaluate(noSmoothScrollProblems)) errors.push(`desktop: ${problem}`)
    for (const problem of await page.evaluate(noQuietTocProblems)) errors.push(`desktop: ${problem}`)
  } else {
    for (const problem of await page.evaluate(noQuietTocProblems)) errors.push(`desktop: ${problem}`)
    for (const problem of await page.evaluate(railDockedProblems)) errors.push(`desktop: ${problem}`)
    for (const problem of await page.evaluate(railTocProblems)) errors.push(`desktop docked: ${problem}`)
    for (const problem of await railUndockProblems(page)) errors.push(`desktop: ${problem}`)
    for (const problem of await page.evaluate(railAtRestProblems, null)) errors.push(`desktop: ${problem}`)
    for (const problem of await page.evaluate(railTocProblems)) errors.push(`desktop: ${problem}`)
  }
  await page.close()
  if (!off) for (const problem of await railWideProblems(context, base + relPath)) errors.push(`wide: ${problem}`)

  const phone = await context.newPage()
  await phone.setViewportSize({ width: 390, height: 844 })
  watch(phone, 'phone ')
  for (const problem of await load(phone, base + relPath)) errors.push(`phone: ${problem}`)
  if (!off) {
    for (const problem of await phone.evaluate(railAtRestProblems, null)) errors.push(`phone: ${problem}`)
    if (!crumbs) {
      for (const problem of await phone.evaluate(titleBarProblems)) errors.push(`phone: ${problem}`)
    } else {
      for (const problem of await phone.evaluate(breadcrumbBarProblems, relPath === 'crumbs.html')) errors.push(`phone: ${problem}`)
    }
    for (const problem of await phone.evaluate(phoneTitleProblems)) errors.push(`phone: ${problem}`)
  }
  const scrollWidth = await phone.evaluate(() => document.documentElement.scrollWidth)
  if (scrollWidth > 390) errors.push(`phone: the page scrolls sideways (${scrollWidth}px wide in a 390px window)`)
  await phone.close()
  return errors
}

const checkNoCrumbsPage = (context, base, relPath) => checkRailPage(context, base, relPath, { crumbs: false })

// quiet-toc.html (rail on, a TOC, quiet-toc): in a window with room for the
// TOC beside a centred column, in one without, and on a phone.
async function checkQuietTocPage(context, base, relPath) {
  const errors = []
  const watch = (page, prefix) => {
    page.on('pageerror', err => errors.push(`${prefix}pageerror: ${err.message}`))
    page.on('console', msg => {
      if (msg.type() === 'error') errors.push(`${prefix}console.error: ${msg.text()}`)
    })
  }
  // Instant, whatever smooth scroll would do, then time for sticky
  // positioning and Quarto's navbar to settle.
  const scrollTo = async (page, top) => {
    await page.evaluate(y => window.scrollTo({ top: y === 'foot' ? document.documentElement.scrollHeight : y, behavior: 'instant' }), top)
    await page.waitForTimeout(300)
  }
  for (const [label, width, height, roomy] of [['wide', 1920, 1000, true], ['desktop', 1280, 800, false]]) {
    const page = await context.newPage()
    await page.setViewportSize({ width, height })
    // Away from the TOC: the list is at full strength under the pointer.
    await page.mouse.move(5, height - 5)
    watch(page, `${label} `)
    for (const problem of await load(page, base + relPath)) errors.push(`${label}: ${problem}`)
    for (const problem of await page.evaluate(railDockedProblems)) errors.push(`${label}: ${problem}`)
    for (const problem of await page.evaluate(railTocProblems)) errors.push(`${label} docked: ${problem}`)
    for (const problem of await railUndockProblems(page)) errors.push(`${label}: ${problem}`)
    for (const problem of await page.evaluate(railAtRestProblems, roomy ? 1000 : null)) errors.push(`${label}: ${problem}`)
    for (const problem of await page.evaluate(tocBesideColumnProblems, 200)) errors.push(`${label}: ${problem}`)
    for (const problem of await page.evaluate(quietTocProblems)) errors.push(`${label}, top of page: ${problem}`)
    await scrollTo(page, 600)
    for (const problem of await page.evaluate(quietTocProblems)) errors.push(`${label}, scrolled: ${problem}`)
    await scrollTo(page, 'foot')
    for (const problem of await page.evaluate(quietTocProblems)) errors.push(`${label}, foot of page: ${problem}`)
    const scrollWidth = await page.evaluate(() => document.documentElement.scrollWidth)
    if (scrollWidth > width) errors.push(`${label}: the page scrolls sideways (${scrollWidth}px wide in a ${width}px window)`)
    await page.close()
  }

  const phone = await context.newPage()
  await phone.setViewportSize({ width: 390, height: 844 })
  watch(phone, 'phone ')
  for (const problem of await load(phone, base + relPath)) errors.push(`phone: ${problem}`)
  for (const problem of await phone.evaluate(railAtRestProblems, null)) errors.push(`phone: ${problem}`)
  for (const problem of await phone.evaluate(hiddenTocProblems)) errors.push(`phone: ${problem}`)
  const scrollWidth = await phone.evaluate(() => document.documentElement.scrollWidth)
  if (scrollWidth > 390) errors.push(`phone: the page scrolls sideways (${scrollWidth}px wide in a 390px window)`)
  await phone.close()

  // In a frame wide enough for the rail's grid (992px up): the list hidden,
  // and the body column centred, with no track kept for the list beside
  // it (an app on a page with a TOC sat left of the frame's centre).
  const embed = await context.newPage()
  await embed.setViewportSize({ width: 1100, height: 600 })
  watch(embed, 'embed ')
  for (const problem of await load(embed, `${base}${relPath}?embed=1`)) errors.push(`embed: ${problem}`)
  if (!(await embed.evaluate(() => document.documentElement.classList.contains('vm-embed')))) errors.push('embed: html.vm-embed not set')
  for (const problem of await embed.evaluate(hiddenTocProblems)) errors.push(`embed: ${problem}`)
  const offCentre = await embed.evaluate(() => {
    const r = document.querySelector('main').getBoundingClientRect()
    return r.width > 0 ? Math.round(r.left + r.width / 2 - document.documentElement.clientWidth / 2) : null
  })
  if (offCentre === null) errors.push('embed: <main> has no width')
  else if (Math.abs(offCentre) > 14) errors.push(`embed: the body column is ${offCentre}px off the frame's centre`)
  await embed.close()
  return errors
}

// fixtures/page-options/posts.html's only listing has a custom template
// (plain rows, as a blog index has): with no grid, default or table listing
// to prefer, the cloud goes above it, "All" first, and filters its rows. Its
// site sets no project mathviz:, so the cloud is there only if the page's
// mathviz-page: was read.
async function checkPostsPage(context, base, relPath) {
  const errors = []
  const page = await context.newPage()
  page.on('pageerror', err => errors.push(`pageerror: ${err.message}`))
  page.on('console', msg => {
    if (msg.type() === 'error') errors.push(`console.error: ${msg.text()}`)
  })
  errors.push(...await load(page, base + relPath))
  errors.push(...await page.evaluate(() => {
    const problems = []
    const cloud = document.querySelector('.vm-category-cloud')
    const listing = document.querySelector('.quarto-listing-container-custom')
    if (!cloud) return ['no .vm-category-cloud (category-cloud.js did not move the cloud)']
    if (!listing || !(cloud.compareDocumentPosition(listing) & Node.DOCUMENT_POSITION_FOLLOWING)) problems.push('the category cloud is not above the custom listing')
    const first = cloud.querySelector('.category')
    if (!first || !first.classList.contains('category--all')) problems.push(`the cloud's first entry is ${JSON.stringify(first?.textContent.trim() ?? null)}, expected "All"`)
    if (document.getElementById('quarto-margin-sidebar')) problems.push('the emptied margin sidebar is still on the page')
    return problems
  }))
  const shown = () => page.evaluate(() => Array.from(document.querySelectorAll('.post-row'))
    .filter((row) => row.offsetParent !== null).length)
  const all = await shown()
  await page.locator('.vm-category-cloud .category', { hasText: 'Probability' }).click({ timeout: 2000 }).catch(() => {})
  await page.waitForTimeout(150)
  if ((await shown()) !== 1) errors.push(`"Probability" left ${await shown()} rows, expected 1`)
  await page.locator('.vm-category-cloud .category--all').click({ timeout: 2000 }).catch(() => {})
  await page.waitForTimeout(150)
  if ((await shown()) !== all) errors.push(`"All" left ${await shown()} of ${all} rows`)
  await page.close()
  return errors
}

// drag.html's first chart draws a small Plotly marker (the trace named
// "probe") at the draggable point's value, so the handle can be measured
// against where Plotly itself puts that data point.
function dropState() {
  const gd = document.querySelector('#drop .vm-drag-host')
  if (!gd) return null
  const handle = gd.querySelector('.vm-drag-point')
  const probe = gd.querySelector('.scatterlayer .trace:last-child .point')
  if (!handle || !probe) return null
  const center = (el) => {
    const r = el.getBoundingClientRect()
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 }
  }
  const active = document.activeElement
  return {
    value: gd.value,
    handle: center(handle),
    probe: center(probe),
    color: getComputedStyle(handle).color,
    readout: document.querySelector('#drop-readout')?.textContent ?? '',
    focused: active === handle,
    focusRing: active === handle && handle.matches(':focus-visible')
  }
}

function handleMarkupProblems() {
  const problems = []
  const handles = document.querySelectorAll('.vm-drag-point')
  if (handles.length !== 4) problems.push(`expected 4 draggable points (1 + 3), found ${handles.length}`)
  for (const handle of handles) {
    const name = handle.getAttribute('aria-label')
    if (handle.getAttribute('role') !== 'slider') problems.push(`point ${name} has no role="slider"`)
    if (!name) problems.push('a point has no aria-label')
    if (!handle.getAttribute('aria-valuetext')) problems.push(`point ${name} has no aria-valuetext`)
    if (handle.tabIndex !== 0) problems.push(`point ${name} is not in the tab order`)
    if (getComputedStyle(handle).touchAction !== 'none') problems.push(`point ${name} lets a touch scroll instead of drag`)
  }
  return problems
}

async function dragProblems(page) {
  const problems = []
  // Plotly redraws through the paint cell after each move; give it a moment.
  const settle = () => page.waitForTimeout(250)
  const aligned = async (when) => {
    const state = await page.evaluate(dropState)
    if (!state) {
      problems.push(`${when}: no point or probe marker on the first chart`)
      return null
    }
    const off = Math.hypot(state.handle.x - state.probe.x, state.handle.y - state.probe.y)
    if (off > 1) problems.push(`${when}: the point is drawn ${off.toFixed(1)}px from its data point`)
    return state
  }
  // The chart can still be settling into its box after load (autoResize,
  // late fonts): wait until the point stops moving before pressing on it.
  let last = null
  for (let i = 0; i < 40; i++) {
    const state = await page.evaluate(dropState)
    if (state && last && state.handle.x === last.handle.x && state.handle.y === last.handle.y) break
    last = state
    await page.waitForTimeout(100)
  }
  const start = await aligned('on load')
  if (!start) return problems

  await page.mouse.move(start.handle.x + 4, start.handle.y + 4)
  await page.mouse.down()
  await page.mouse.move(start.handle.x + 64, start.handle.y - 26, { steps: 5 })
  await page.mouse.up()
  await settle()
  const dragged = await aligned('after a drag')
  if (dragged) {
    if (dragged.value.x <= start.value.x || dragged.value.y <= start.value.y) {
      problems.push(`a drag right and up moved the point from ${JSON.stringify(start.value)} to ${JSON.stringify(dragged.value)}`)
    }
    if (dragged.readout === start.readout) problems.push('a drag did not reach the cell that reads the point (no input event)')
    if (!dragged.focused) problems.push('a dragged point did not take the keyboard focus')
    if (dragged.focusRing) problems.push('a mouse drag left a keyboard focus ring on the point')
  }

  if (!dragged) return problems

  // Off the chart, past its top-left corner: the point stops at its bounds.
  await page.mouse.move(dragged.handle.x, dragged.handle.y)
  await page.mouse.down()
  await page.mouse.move(2, 2, { steps: 5 })
  await page.mouse.up()
  await settle()
  const clamped = await aligned('after a drag off the chart')
  if (clamped && (clamped.value.x !== 0 || clamped.value.y !== 0.5)) {
    problems.push(`a drag off the chart's top-left left the point at ${JSON.stringify(clamped.value)}, not its bounds' corner {x: 0, y: 0.5}`)
  }

  await page.keyboard.press('ArrowRight')
  await settle()
  const keyed = await aligned('after an arrow key')
  if (keyed && Math.abs(keyed.value.x - 0.05) > 1e-9) problems.push(`ArrowRight moved x from 0 to ${keyed.value.x}, not by its step 0.05`)

  // jump: a click on the plot area brings the point there.
  const pad = await page.locator('#drop .vm-drag-pad').boundingBox()
  if (!pad) {
    problems.push('no jump pad on the first chart')
  } else {
    await page.mouse.click(pad.x + pad.width * 0.75, pad.y + pad.height * 0.75)
    await settle()
    const jumped = await aligned('after a click on the plot area')
    if (jumped) {
      const off = Math.hypot(jumped.handle.x - (pad.x + pad.width * 0.75), jumped.handle.y - (pad.y + pad.height * 0.75))
      if (off > 1) problems.push(`a click on the plot area left the point ${off.toFixed(1)}px from the click`)
    }
  }

  const before = await page.evaluate(dropState)
  await page.evaluate(() => window.quartoToggleColorScheme())
  await page.waitForTimeout(600)
  const toggled = await aligned('after a theme toggle')
  if (toggled && before) {
    if (JSON.stringify(toggled.value) !== JSON.stringify(before.value)) {
      problems.push(`a theme toggle moved the point from ${JSON.stringify(before.value)} to ${JSON.stringify(toggled.value)}`)
    }
    if (toggled.color === before.color) problems.push(`a theme toggle left the point's color at ${before.color}`)
  }
  await page.evaluate(() => window.quartoToggleColorScheme())

  await page.setViewportSize({ width: 800, height: 720 })
  await page.waitForTimeout(600)
  await aligned('after a resize')
  return problems
}

// A touch that starts on the chart but not on a point must still scroll the
// page: nothing between the plot area and the page may set touch-action:
// none.
function touchScrollProblems() {
  const gd = document.querySelector('#corners .vm-drag-host')
  if (!gd) return ['no second chart']
  const r = gd.querySelector('.nsewdrag')?.getBoundingClientRect() ?? gd.getBoundingClientRect()
  // Low in the plot area, under the triangle's base and clear of its points.
  let el = document.elementFromPoint(r.left + r.width / 2, r.top + r.height * 0.85)
  if (!gd.contains(el)) return [`the second chart's plot area is covered by ${el?.className || el?.tagName}`]
  if (!el) return ['nothing under the second chart\'s plot area']
  for (; el; el = el.parentElement) {
    if (getComputedStyle(el).touchAction === 'none') {
      return [`a touch on the plot area beside the points can't scroll the page (touch-action: none on ${el.className || el.tagName})`]
    }
  }
  return []
}

async function checkDragPage(context, base, relPath) {
  const errors = []
  const watch = (page, prefix) => {
    page.on('pageerror', err => errors.push(`${prefix}pageerror: ${err.message}`))
    page.on('console', msg => {
      if (msg.type() === 'error') errors.push(`${prefix}console.error: ${msg.text()}`)
    })
  }
  const page = await context.newPage()
  watch(page, '')
  for (const problem of await load(page, base + relPath)) errors.push(`desktop: ${problem}`)
  for (const problem of await page.evaluate(handleMarkupProblems)) errors.push(`desktop: ${problem}`)
  for (const problem of await dragProblems(page)) errors.push(`desktop: ${problem}`)
  await page.close()

  const phone = await context.newPage()
  await phone.setViewportSize({ width: 390, height: 844 })
  watch(phone, 'phone ')
  for (const problem of await load(phone, base + relPath)) errors.push(`phone: ${problem}`)
  // Drawn detached, the chart starts at Plotly's 700px default and is
  // resized to the column after it lands; measure the phone-width one.
  await phone.waitForFunction(() => {
    const area = document.querySelector('#corners .nsewdrag')
    return area && area.getBoundingClientRect().right <= window.innerWidth
  }, null, { timeout: settleTimeoutMs, polling: 50 }).catch(() => errors.push('phone: the second chart never fitted the window'))
  await phone.locator('#corners').scrollIntoViewIfNeeded()
  for (const problem of await phone.evaluate(touchScrollProblems)) errors.push(`phone: ${problem}`)
  const scrollWidth = await phone.evaluate(() => document.documentElement.scrollWidth)
  if (scrollWidth > 390) errors.push(`phone: the page scrolls sideways (${scrollWidth}px wide in a 390px window)`)
  await phone.close()
  return errors
}

// Each fixture case is a div with an id (see modebar.qmd): its expected bar
// count, and the host the bar must sit on.
function modebarLayoutProblems() {
  const problems = []
  const visibleBars = (root) => {
    const bars = []
    for (const bar of root.querySelectorAll('.vm-svg-modebar')) {
      if (!bar.hidden) bars.push(bar)
    }
    return bars
  }
  const expect = [
    ['in-block', 1, '.ojs-chart-block'],
    ['bare', 1, '.cell-output-display'],
    ['off', 0, null],
    ['hand-built', 1, '.ojs-chart-block'],
    ['plotly', 0, null],
    ['ramp', 0, null]
  ]
  for (const [id, count, hostSelector] of expect) {
    const root = document.getElementById(id)
    if (!root) { problems.push(`#${id}: case missing from the fixture`); continue }
    const bars = visibleBars(root)
    if (bars.length !== count) { problems.push(`#${id}: ${bars.length} SVG modebar(s) showing, expected ${count}`); continue }
    if (count === 0) continue
    const bar = bars[0]
    const host = bar.parentElement
    if (!host.matches(hostSelector) || !host.classList.contains('vm-svg-host')) {
      problems.push(`#${id}: the bar's parent is ${host.className || host.tagName}, expected ${hostSelector}.vm-svg-host`)
    }
    if (!bar.querySelector('.vm-svg-modebar-button[data-vm-button="fullscreen"]')) problems.push(`#${id}: no fullscreen button in the bar`)
    // Pinned inside the figure's top-right corner.
    const figure = host.querySelector('svg.vm-fs-figure')
    if (!figure) { problems.push(`#${id}: no figure SVG tagged vm-fs-figure`); continue }
    const f = figure.getBoundingClientRect()
    const b = bar.getBoundingClientRect()
    if (Math.abs(f.right - b.right) > 12 || Math.abs(b.top - f.top) > 12) {
      problems.push(`#${id}: the bar is not at the figure's top-right corner (figure right/top ${Math.round(f.right)}/${Math.round(f.top)}, bar ${Math.round(b.right)}/${Math.round(b.top)})`)
    }
  }
  // A chart in a block is centered; a bare cell's chart keeps its place.
  const centred = (id) => {
    const svg = document.querySelector(`#${id} svg.vm-fs-figure`)
    const cell = svg && svg.closest('.cell-output-display')
    if (!svg || !cell) return null
    const s = svg.getBoundingClientRect()
    const c = cell.getBoundingClientRect()
    return {offset: Math.round(s.left + s.width / 2 - (c.left + c.width / 2)), left: Math.round(s.left - c.left)}
  }
  const inBlock = centred('in-block')
  if (inBlock && Math.abs(inBlock.offset) > 2) problems.push(`#in-block: the figure is ${inBlock.offset}px off the block's centre`)
  const bare = centred('bare')
  if (bare && bare.left > 2) problems.push(`#bare: the bare cell's figure was moved ${bare.left}px from the cell's left edge`)
  return problems
}

async function modebarProblems(page) {
  const problems = [...await page.evaluate(modebarLayoutProblems)]
  // The interactions below need the bars the layout check looks for.
  if (problems.length > 0) return problems
  // A re-run keeps the same bar.
  const before = await page.evaluateHandle(() => document.querySelector('#in-block .vm-svg-modebar'))
  await page.locator('#in-block input[type=range]').fill('35')
  await page.waitForTimeout(300)
  const kept = await page.evaluate((old) => {
    const bars = document.querySelectorAll('#in-block .vm-svg-modebar')
    return bars.length === 1 && bars[0] === old
  }, before)
  if (!kept) problems.push('#in-block: a re-run rebuilt the bar or added a second one')
  // Hidden at rest, shown on hover.
  await page.mouse.move(0, 0)
  await page.waitForTimeout(300)
  const rest = await page.evaluate(() => getComputedStyle(document.querySelector('#bare .vm-svg-modebar')).opacity)
  if (rest !== '0') problems.push(`#bare: the bar shows at rest (opacity ${rest})`)
  await page.locator('#bare svg.vm-fs-figure').hover()
  await page.waitForTimeout(300)
  const hovered = await page.evaluate(() => getComputedStyle(document.querySelector('#bare .vm-svg-modebar')).opacity)
  if (hovered !== '1') problems.push(`#bare: the bar does not show on hover (opacity ${hovered})`)
  // Fullscreen enlarges the host and letterboxes the figure.
  for (const id of ['in-block', 'bare']) {
    await page.locator(`#${id} svg.vm-fs-figure`).hover()
    await page.locator(`#${id} .vm-svg-modebar-button[data-vm-button="fullscreen"]`).click({ timeout: 2000 }).catch(() => {})
    await page.waitForTimeout(500)
    const problem = await page.evaluate((caseId) => {
      const host = document.querySelector(`#${caseId} .vm-svg-host`) ?? document.querySelector(`#${caseId}.vm-svg-host`)
      if (!document.fullscreenElement) return 'fullscreen did not open'
      if (document.fullscreenElement !== host) return `fullscreen enlarged ${document.fullscreenElement.className}, not the host`
      const f = host.querySelector('svg.vm-fs-figure').getBoundingClientRect()
      const fillsWidth = f.width > window.innerWidth * 0.9
      const fillsHeight = f.height > window.innerHeight * 0.75
      if (!fillsWidth && !fillsHeight) return `the figure is ${Math.round(f.width)}x${Math.round(f.height)} in a ${window.innerWidth}x${window.innerHeight} fullscreen`
      return null
    }, id)
    if (problem) problems.push(`#${id}: ${problem}`)
    await page.evaluate(() => document.fullscreenElement && document.exitFullscreen())
    await page.waitForTimeout(300)
  }
  // A Plotly block that also holds a Plot chart is fullscreened by Plotly's
  // own button and laid out by the Plotly chain alone. With the SVG chain
  // also applying, the two fought and the Plot figure collapsed to 0x0 below
  // the screen.
  await page.locator('#plotly .js-plotly-plot').hover()
  await page.locator('#plotly .modebar-btn[data-title="Toggle fullscreen"]').click({ timeout: 2000 }).catch(() => {})
  await page.waitForTimeout(500)
  const plotlyProblem = await page.evaluate(() => {
    const block = document.querySelector('#plotly .ojs-chart-block')
    if (document.fullscreenElement !== block) return 'Plotly\'s fullscreen button did not fullscreen its block'
    const figure = block.querySelector('svg.vm-fs-figure').getBoundingClientRect()
    if (figure.width < 1 || figure.height < 1 || figure.bottom > window.innerHeight + 1) {
      return `the Plot figure is not on screen in fullscreen (${Math.round(figure.width)}x${Math.round(figure.height)} at top ${Math.round(figure.top)})`
    }
    return null
  })
  if (plotlyProblem) problems.push(`#plotly: ${plotlyProblem}`)
  await page.evaluate(() => document.fullscreenElement && document.exitFullscreen())
  await page.waitForTimeout(300)
  return problems
}

// The two figures of the #figure-row case (see modebar.qmd): their boxes,
// and the window's size.
function figureRowBoxes() {
  const figures = [...document.querySelectorAll('#figure-row .vm-figure-row > * svg')]
  return {
    figures: figures.map((svg) => {
      const r = svg.getBoundingClientRect()
      return { left: r.left, right: r.right, top: r.top, bottom: r.bottom, width: r.width, height: r.height }
    }),
    width: window.innerWidth,
    height: window.innerHeight
  }
}

// Side by side: same top, the second to the right of the first. Stacked:
// the second below the first.
function figureRowArrangement(figures) {
  const [a, b] = figures
  if (Math.abs(a.top - b.top) < 2 && b.left >= a.right - 1) return 'side by side'
  if (b.top >= a.bottom - 1) return 'stacked'
  return 'overlapping'
}

async function figureRowProblems(page, label) {
  const problems = []
  const page0 = await page.evaluate(figureRowBoxes)
  if (page0.figures.length !== 2) return [`${label}: #figure-row: ${page0.figures.length} figure(s), expected 2`]
  const expected = label === 'phone' ? 'stacked' : 'side by side'
  const arrangement = figureRowArrangement(page0.figures)
  if (arrangement !== expected) problems.push(`${label}: #figure-row: the figures are ${arrangement} on the page, expected ${expected}`)
  if (label === 'phone') return problems
  // Fullscreen keeps them side by side, both inside the screen: as a
  // wrapping column (the letterbox chain's) the row put its second figure
  // off the right edge.
  await page.locator('#figure-row svg.vm-fs-figure').first().hover()
  await page.locator('#figure-row .vm-svg-modebar-button[data-vm-button="fullscreen"]').click({ timeout: 2000 }).catch(() => {})
  await page.waitForTimeout(500)
  const opened = await page.evaluate(() => document.fullscreenElement === document.querySelector('#figure-row .ojs-chart-block'))
  if (!opened) {
    problems.push(`${label}: #figure-row: fullscreen did not enlarge the block`)
  } else {
    const fs = await page.evaluate(figureRowBoxes)
    const fsArrangement = figureRowArrangement(fs.figures)
    if (fsArrangement !== 'side by side') problems.push(`${label}: #figure-row: the figures are ${fsArrangement} in fullscreen, expected side by side`)
    fs.figures.forEach((f, i) => {
      if (f.width < 1 || f.height < 1 || f.left < -1 || f.top < -1 || f.right > fs.width + 1 || f.bottom > fs.height + 1) {
        problems.push(`${label}: #figure-row: figure ${i + 1} is not on screen in fullscreen (${Math.round(f.width)}x${Math.round(f.height)} at ${Math.round(f.left)},${Math.round(f.top)} in ${fs.width}x${fs.height})`)
      }
    })
  }
  await page.evaluate(() => document.fullscreenElement && document.exitFullscreen())
  await page.waitForTimeout(300)
  return problems
}

// The #static-figure and #static-figure-wide cases (see modebar.qmd): the
// column (the case's div), each figure's wrapper, the centre of its title's
// text, and its charts' boxes; the window's size.
function staticFigureBoxes() {
  const box = (el) => {
    const r = el.getBoundingClientRect()
    return { left: r.left, right: r.right, top: r.top, bottom: r.bottom, width: r.width, height: r.height }
  }
  const measure = (id) => {
    const column = document.getElementById(id)
    const figure = column && column.querySelector('.vm-static-figure')
    if (!figure) return null
    const title = figure.querySelector('.vm-static-figure-title')
    let titleCentre = null
    if (title) {
      const range = document.createRange()
      range.selectNodeContents(title)
      const r = range.getBoundingClientRect()
      titleCentre = r.left + r.width / 2
    }
    const key = figure.querySelector('.vm-static-key')
    const charts = [...figure.querySelectorAll(':scope > svg, :scope > .vm-static-figure-row > svg')]
    return { column: box(column), figure: box(figure), titleCentre, key: key ? box(key) : null, charts: charts.map(box) }
  }
  return { row: measure('static-figure'), wide: measure('static-figure-wide'), width: window.innerWidth, height: window.innerHeight }
}

async function staticFigureProblems(page, label) {
  const problems = []
  const boxes = await page.evaluate(staticFigureBoxes)
  const centre = (b) => b.left + b.width / 2
  const off = (a, b) => Math.round(a - b)
  for (const [id, m] of [['static-figure', boxes.row], ['static-figure-wide', boxes.wide]]) {
    if (!m) { problems.push(`${label}: #${id}: case missing from the fixture`); continue }
    const gap = off(m.figure.left - m.column.left, m.column.right - m.figure.right)
    if (Math.abs(gap) > 2) problems.push(`${label}: #${id}: the figure is ${gap / 2}px off the column's centre`)
    if (m.titleCentre === null) problems.push(`${label}: #${id}: no title`)
    else if (Math.abs(m.titleCentre - centre(m.figure)) > 2) problems.push(`${label}: #${id}: the title is ${off(m.titleCentre, centre(m.figure))}px off the figure's centre`)
  }
  const wide = boxes.wide
  if (wide && wide.charts.length === 1) {
    if (!wide.key || wide.key.width <= wide.charts[0].width) problems.push(`${label}: #static-figure-wide: the key is not wider than the chart, so the case tests nothing`)
    const chartOff = off(centre(wide.charts[0]), centre(wide.figure))
    if (Math.abs(chartOff) > 2) problems.push(`${label}: #static-figure-wide: the chart is ${chartOff}px off the figure's centre`)
  } else if (wide) {
    problems.push(`${label}: #static-figure-wide: ${wide.charts.length} chart(s), expected 1`)
  }
  const row = boxes.row
  if (!row) return problems
  if (row.charts.length !== 2) return [...problems, `${label}: #static-figure: ${row.charts.length} chart(s), expected 2`]
  const expected = label === 'phone' ? 'stacked' : 'side by side'
  const arrangement = figureRowArrangement(row.charts)
  if (arrangement !== expected) problems.push(`${label}: #static-figure: the charts are ${arrangement} on the page, expected ${expected}`)
  if (label === 'phone') return problems
  // Fullscreen keeps them side by side, both inside the screen: the
  // letterbox chain alone would turn the row into a column.
  await page.locator('#static-figure svg.vm-fs-figure').first().hover()
  await page.locator('#static-figure .vm-svg-modebar-button[data-vm-button="fullscreen"]').click({ timeout: 2000 }).catch(() => {})
  await page.waitForTimeout(500)
  const opened = await page.evaluate(() => {
    const row = document.querySelector('#static-figure .vm-static-figure-row')
    return document.fullscreenElement !== null && row !== null && document.fullscreenElement.contains(row)
  })
  if (!opened) {
    problems.push(`${label}: #static-figure: fullscreen did not enlarge the figure`)
  } else {
    const fs = await page.evaluate(staticFigureBoxes)
    const fsArrangement = figureRowArrangement(fs.row.charts)
    if (fsArrangement !== 'side by side') problems.push(`${label}: #static-figure: the charts are ${fsArrangement} in fullscreen, expected side by side`)
    fs.row.charts.forEach((f, i) => {
      if (f.width < 1 || f.height < 1 || f.left < -1 || f.top < -1 || f.right > fs.width + 1 || f.bottom > fs.height + 1) {
        problems.push(`${label}: #static-figure: chart ${i + 1} is not on screen in fullscreen (${Math.round(f.width)}x${Math.round(f.height)} at ${Math.round(f.left)},${Math.round(f.top)} in ${fs.width}x${fs.height})`)
      }
    })
  }
  await page.evaluate(() => document.fullscreenElement && document.exitFullscreen())
  await page.waitForTimeout(300)
  return problems
}

async function checkModebarPage(context, base, relPath) {
  const errors = []
  const page = await context.newPage()
  page.on('pageerror', err => errors.push(`pageerror: ${err.message}`))
  page.on('console', msg => {
    if (msg.type() === 'error') errors.push(`console.error: ${msg.text()}`)
  })
  for (const problem of await load(page, base + relPath)) errors.push(`desktop: ${problem}`)
  // whenAdded runs a frame after the last cell lands.
  await page.waitForTimeout(300)
  for (const problem of await modebarProblems(page)) errors.push(`desktop: ${problem}`)
  for (const problem of await figureRowProblems(page, 'desktop')) errors.push(problem)
  for (const problem of await staticFigureProblems(page, 'desktop')) errors.push(problem)
  await page.close()
  // A phone (390x844): the figure row and the static figure's row stack.
  const phone = await context.newPage()
  await phone.setViewportSize({ width: 390, height: 844 })
  phone.on('pageerror', err => errors.push(`phone: pageerror: ${err.message}`))
  for (const problem of await load(phone, base + relPath)) errors.push(`phone: ${problem}`)
  await phone.waitForTimeout(300)
  for (const problem of await figureRowProblems(phone, 'phone')) errors.push(problem)
  for (const problem of await staticFigureProblems(phone, 'phone')) errors.push(problem)
  await phone.close()
  return errors
}

// The modebar and a legend's box, measured with the chart hovered (which is
// when the modebar shows), plus whether each legend row is what a click on
// its centre would hit -- a row under the modebar is not.
async function legendBoxes(page, blockId) {
  await page.locator(`#${blockId} .js-plotly-plot`).hover({ position: { x: 40, y: 200 } })
  await page.waitForTimeout(300)
  return page.evaluate((id) => {
    const block = document.getElementById(id)
    const legend = block.querySelector('.ojs-legend-overlay')
    const modebar = block.querySelector('.modebar')
    const box = (el) => {
      const r = el.getBoundingClientRect()
      return { left: r.left, top: r.top, right: r.right, bottom: r.bottom }
    }
    const blocked = []
    for (const row of legend?.querySelectorAll('.ojs-legend-item') ?? []) {
      const r = row.getBoundingClientRect()
      const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)
      if (!row.contains(hit)) blocked.push(row.textContent.trim())
    }
    return {
      legend: legend ? box(legend) : null,
      modebar: modebar ? box(modebar) : null,
      modebarOpacity: modebar ? getComputedStyle(modebar).opacity : null,
      blocked
    }
  }, blockId)
}

const overlap = (a, b) => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top

async function legendProblems(page, blockId, label) {
  const problems = []
  const boxes = await legendBoxes(page, blockId)
  if (!boxes.legend) return [`${label}: no legend`]
  if (!boxes.modebar) return [`${label}: no modebar`]
  if (boxes.modebarOpacity !== '1') problems.push(`${label}: hovering the chart did not show the modebar (opacity ${boxes.modebarOpacity})`)
  if (overlap(boxes.legend, boxes.modebar)) {
    problems.push(`${label}: the legend ${JSON.stringify(boxes.legend)} overlaps the modebar ${JSON.stringify(boxes.modebar)}`)
  }
  if (boxes.blocked.length > 0) problems.push(`${label}: legend rows ${boxes.blocked.join(', ')} can't be clicked with the chart hovered`)
  return problems
}

async function checkLegendPage(context, base, relPath) {
  const errors = []
  const page = await context.newPage()
  page.on('pageerror', err => errors.push(`pageerror: ${err.message}`))
  page.on('console', msg => {
    if (msg.type() === 'error') errors.push(`console.error: ${msg.text()}`)
  })
  for (const problem of await load(page, base + relPath)) errors.push(problem)
  const ready = await page.waitForFunction(() => document.querySelectorAll('.ojs-chart-block .js-plotly-plot').length === 2 &&
      document.querySelectorAll('.ojs-legend-overlay[data-vm-draggable="1"]').length === 2,
    null, { timeout: settleTimeoutMs, polling: 50 }).then(() => true, () => false)
  if (!ready) {
    errors.push('the two charts and their draggable legends never appeared')
    await page.close()
    return errors
  }

  // At rest: a top-left legend is left, a top-right one starts below the modebar.
  for (const [id, label] of [['legend-left', 'top-left legend'], ['legend-right', 'top-right legend']]) {
    for (const problem of await legendProblems(page, id, label)) errors.push(problem)
  }
  const left = await legendBoxes(page, 'legend-left')
  const right = await legendBoxes(page, 'legend-right')
  // --vm-modebar-clearance is a measured value; a modebar restyled taller
  // or shorter has to take it along, or the legend sits under the bar or
  // floats far below it.
  if (right.legend && right.modebar) {
    const gap = right.legend.top - right.modebar.bottom
    if (gap > 16) errors.push(`the top-right legend starts ${Math.round(gap)}px below the modebar; --vm-modebar-clearance is out of date`)
  }
  if (left.legend && right.legend && right.legend.left <= left.legend.right) {
    errors.push(`the top-right legend (left edge ${right.legend.left}) is not on the right of the chart`)
  }

  // Dragged onto the modebar: moved clear of it, and kept clear on reload.
  const grip = page.locator('#legend-left .vm-overlay-grip')
  await page.locator('#legend-left .ojs-legend-overlay').hover()
  const gripBox = await grip.boundingBox()
  if (!gripBox || !left.modebar) {
    errors.push('no grip or modebar to drag the top-left legend onto')
  } else {
    await page.mouse.move(gripBox.x + gripBox.width / 2, gripBox.y + gripBox.height / 2)
    await page.mouse.down()
    await page.mouse.move(left.modebar.right + 400, left.modebar.top, { steps: 8 })
    await page.mouse.up()
    for (const problem of await legendProblems(page, 'legend-left', 'top-left legend dragged onto the modebar')) errors.push(problem)
  }
  await page.close()
  return errors
}

// The open link-preview card, as a reader sees it, or null.
function previewCard() {
  const card = document.querySelector('.vm-link-preview')
  if (!card || !card.matches(':popover-open')) return null
  const box = card.getBoundingClientRect()
  const text = (selector) => {
    const el = card.querySelector(selector)
    return el ? el.textContent.replace(/\s+/g, ' ').trim() : null
  }
  const img = card.querySelector('.vm-link-preview-image')
  return {
    left: box.left,
    top: box.top,
    right: box.right,
    bottom: box.bottom,
    windowWidth: document.documentElement.clientWidth,
    windowHeight: document.documentElement.clientHeight,
    title: text('.vm-link-preview-title'),
    text: text('.vm-link-preview-text'),
    image: img ? { src: img.getAttribute('src'), loaded: img.complete && img.naturalWidth > 0, height: img.getBoundingClientRect().height } : null,
    links: card.querySelectorAll('a').length,
    ids: card.querySelectorAll('[id]').length,
    typeset: card.querySelectorAll('mjx-container').length,
    untypeset: Array.from(card.querySelectorAll('span.math')).filter(el => !el.querySelector('mjx-container')).length
  }
}

const previewOpen = () => document.querySelector('.vm-link-preview:popover-open') !== null

// Hovers the link with this id and returns its card once `ready` (a
// function of the page, run there) holds, or null if none opened.
async function hoverForCard(page, id, ready = previewOpen) {
  await page.locator(`#${id}`).hover()
  try {
    await page.waitForFunction(ready, null, { timeout: settleTimeoutMs, polling: 50 })
  } catch {
    return null
  }
  return page.evaluate(previewCard)
}

// Moves the pointer off every link and waits for the card to go.
async function leaveCard(page) {
  await page.locator('h1.title').hover()
  try {
    await page.waitForFunction(() => document.querySelector('.vm-link-preview:popover-open') === null, null, { timeout: 5000, polling: 50 })
  } catch {
    return ['the card is still open 5s after the pointer left its link']
  }
  return []
}

async function linkBox(page, id) {
  return page.locator(`#${id}`).evaluate((el) => {
    const box = el.getBoundingClientRect()
    return { left: box.left, top: box.top, right: box.right, bottom: box.bottom }
  })
}

function cardPlacementProblems(card, link, side, label) {
  const problems = []
  if (card.left < 0 || card.top < 0 || card.right > card.windowWidth || card.bottom > card.windowHeight) {
    problems.push(`${label}: the card (${Math.round(card.left)},${Math.round(card.top)} to ${Math.round(card.right)},${Math.round(card.bottom)}) leaves the ${card.windowWidth}x${card.windowHeight} window`)
  }
  if (side === 'below' && card.top < link.bottom) problems.push(`${label}: the card's top (${Math.round(card.top)}) is above its link's bottom (${Math.round(link.bottom)})`)
  if (side === 'above' && card.bottom > link.top) problems.push(`${label}: the card's bottom (${Math.round(card.bottom)}) is below its link's top (${Math.round(link.top)})`)
  return problems
}

// preview.html: what each link's card holds, where it sits, and which
// links have none.
async function previewProblems(page) {
  const problems = []

  // A page: its cover, its title, its opening paragraphs and nothing else.
  let card = await hoverForCard(page, 'to-page', () => {
    const img = document.querySelector('.vm-link-preview:popover-open .vm-link-preview-image')
    return img !== null && img.complete
  })
  if (!card) return ['no card (with a cover) on a link to another page']
  if (card.title !== 'The page a link previews') problems.push(`page link: the card's title is ${JSON.stringify(card.title)}`)
  if (!card.text || !card.text.startsWith('The opening paragraph')) problems.push(`page link: the card's text starts ${JSON.stringify((card.text || '').slice(0, 40))}, not with the page's first long paragraph`)
  if (card.text && !card.text.includes('A second paragraph')) problems.push('page link: the card stops before the excerpt length is reached')
  if (card.text && card.text.includes('A third paragraph')) problems.push('page link: the card reads past the excerpt length')
  if (card.text && /byline|callout/.test(card.text)) problems.push('page link: the card shows a byline or a callout as prose')
  if (card.links > 0) problems.push(`page link: ${card.links} link(s) inside the card`)
  if (card.ids > 0) problems.push(`page link: ${card.ids} id(s) copied into the card`)
  if (!card.image || !card.image.src.endsWith('preview-cover.svg') || !card.image.loaded) problems.push(`page link: the cover is ${JSON.stringify(card.image)}, not the page's image`)
  else if (card.image.height < 100) problems.push(`page link: the cover is ${card.image.height}px tall`)
  problems.push(...cardPlacementProblems(card, await linkBox(page, 'to-page'), 'below', 'page link'))
  // The card stays while the pointer is on it.
  await page.mouse.move((card.left + card.right) / 2, (card.top + card.bottom) / 2, { steps: 4 })
  await page.waitForTimeout(600)
  if (!(await page.evaluate(previewOpen))) problems.push('page link: the card closed with the pointer on it')
  problems.push(...await leaveCard(page))

  // A section: its heading and its text, however short.
  card = await hoverForCard(page, 'to-section')
  if (!card) problems.push('no card on a link to a section of another page')
  else {
    if (card.title !== 'Second section') problems.push(`section link: the card's title is ${JSON.stringify(card.title)}`)
    if (card.text !== 'Section text.') problems.push(`section link: the card's text is ${JSON.stringify(card.text)}`)
  }
  problems.push(...await leaveCard(page))

  // An app has no text of its own: its card is the section it sits in.
  card = await hoverForCard(page, 'to-app')
  if (!card) problems.push('no card on a link to an app on another page')
  else if (card.title !== 'Second section' || card.text !== 'Section text.') {
    problems.push(`app link: the card is ${JSON.stringify(card.title)} / ${JSON.stringify(card.text)}, not the app's section`)
  }
  problems.push(...await leaveCard(page))

  // A section of this page that is off screen: its heading and text, with
  // no cover (the page's own would say nothing).
  card = await hoverForCard(page, 'to-self')
  if (!card) problems.push('no card on a link to an off-screen section of this page')
  else {
    if (card.title !== 'The foot') problems.push(`same-page link: the card's title is ${JSON.stringify(card.title)}`)
    if (!card.text || !card.text.startsWith('A link at the foot')) problems.push(`same-page link: the card's text is ${JSON.stringify(card.text)}`)
    if (card.image) problems.push('same-page link: the card has a cover')
  }
  problems.push(...await leaveCard(page))

  // Math, on a page that has none of its own.
  card = await hoverForCard(page, 'to-math', () => {
    const open = document.querySelector('.vm-link-preview:popover-open')
    if (!open) return false
    const math = Array.from(open.querySelectorAll('span.math'))
    return math.length > 0 && math.every(el => el.querySelector('mjx-container'))
  })
  if (!card) problems.push('math link: no card with every formula typeset')
  else {
    if (card.title !== 'Prose with math') problems.push(`math link: the card's title is ${JSON.stringify(card.title)}`)
    if (card.typeset === 0 || card.untypeset > 0) problems.push(`math link: ${card.typeset} formula(s) typeset, ${card.untypeset} left as TeX`)
    // Typesetting changed the card's height after it was placed.
    problems.push(...cardPlacementProblems(card, await linkBox(page, 'to-math'), 'below', 'math link'))
  }
  problems.push(...await leaveCard(page))

  // Links with no card. Long enough for a fetch and the opening delay.
  const quiet = [
    ['#to-this-page', 'to this page itself'],
    ['#to-external', 'another site'],
    ['#to-opted-out', 'inside .vm-no-preview'],
    ['#to-svg text', 'inside an SVG <a>'],
    ['#to-dialog', 'inside a role="dialog" banner'],
    ['.navbar-nav a.nav-link', 'in the navbar']
  ]
  for (const [selector, what] of quiet) {
    await page.locator(selector).first().hover()
    await page.waitForTimeout(1200)
    if (await page.evaluate(previewOpen)) problems.push(`a card opened on a link ${what}`)
    problems.push(...await leaveCard(page))
  }

  // The keyboard: Tab to the link shows its card, Escape closes it.
  await page.locator('#to-page-text').click()
  let reached = false
  for (let i = 0; i < 80 && !reached; i++) {
    await page.keyboard.press('Tab')
    reached = await page.evaluate(() => document.activeElement !== null && document.activeElement.id === 'to-page')
  }
  if (!reached) problems.push('Tab never reached the first link')
  else {
    try {
      await page.waitForFunction(previewOpen, null, { timeout: 5000, polling: 50 })
      await page.keyboard.press('Escape')
      if (await page.evaluate(previewOpen)) problems.push('Escape left the card open')
    } catch {
      problems.push('no card on a link focused with Tab')
    }
  }

  // A link at the foot of the window: the card opens above it.
  await page.evaluate(() => window.scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' }))
  await page.waitForTimeout(300)
  // The foot's own section is on screen now, so a link to it has no card.
  await page.locator('#to-foot-self').hover()
  await page.waitForTimeout(1200)
  if (await page.evaluate(previewOpen)) problems.push('a card opened on a link to a section that is on screen')
  await page.locator('h2').last().hover()
  await page.waitForTimeout(300)
  card = await hoverForCard(page, 'to-page-low')
  if (!card) problems.push('no card on a link at the foot of the window')
  else problems.push(...cardPlacementProblems(card, await linkBox(page, 'to-page-low'), 'above', 'foot link'))
  // And goes when the page scrolls under it.
  await page.mouse.wheel(0, -400)
  try {
    await page.waitForFunction(() => document.querySelector('.vm-link-preview:popover-open') === null, null, { timeout: 5000, polling: 50 })
  } catch {
    problems.push('the card stayed open while the page scrolled')
  }
  return problems
}

async function checkPreviewPage(context, base, relPath) {
  const errors = []
  const page = await context.newPage()
  await page.setViewportSize({ width: 1280, height: 844 })
  page.on('pageerror', err => errors.push(`desktop pageerror: ${err.message}`))
  // The script warns on a fetch that fails: every link here names a page
  // that exists, so any warning is a link it misread (an SVG <a>'s href).
  page.on('console', msg => {
    if (msg.type() === 'warning' && msg.text().startsWith('link preview:')) errors.push(`desktop: ${msg.text()}`)
  })
  for (const problem of await load(page, base + relPath)) errors.push(`desktop: ${problem}`)
  for (const problem of await previewProblems(page)) errors.push(`desktop: ${problem}`)
  await page.close()

  // A grid listing's card already shows its page: no card on top of it.
  // (Quarto puts the link around the card, not inside it.)
  const cards = await context.newPage()
  await cards.setViewportSize({ width: 1280, height: 844 })
  for (const problem of await load(cards, base + 'cards.html')) errors.push(`cards.html: ${problem}`)
  const gridLink = cards.locator('a.quarto-grid-link').first()
  if (await gridLink.count() === 0) errors.push('cards.html: no a.quarto-grid-link, so the grid-card check tests nothing')
  else {
    await gridLink.hover()
    await cards.waitForTimeout(1200)
    if (await cards.evaluate(previewOpen)) errors.push('cards.html: a card opened on a grid listing card')
  }
  await cards.close()

  // Embed mode: a framed app binds nothing, so a pointer over a link
  // fetches nothing. embed.css hides the links (the page has no .vm-app),
  // so the event is dispatched rather than hovered.
  const framed = await context.newPage()
  await framed.setViewportSize({ width: 1280, height: 844 })
  framed.on('pageerror', err => errors.push(`embed pageerror: ${err.message}`))
  for (const problem of await load(framed, `${base}${relPath}?embed=1`)) errors.push(`embed: ${problem}`)
  if (!(await framed.evaluate(() => document.documentElement.classList.contains('vm-embed')))) errors.push('embed: html.vm-embed not set')
  const fetched = []
  framed.on('request', req => { if (req.url().includes('preview-target')) fetched.push(req.url()) })
  await framed.dispatchEvent('#to-page', 'pointerover', { pointerType: 'mouse' })
  await framed.waitForTimeout(1200)
  if (fetched.length > 0) errors.push(`embed: a pointer over a link fetched ${fetched[0]} (link preview is on in a frame)`)
  if (await framed.evaluate(() => document.querySelector('.vm-link-preview') !== null)) errors.push('embed: a card was built in a frame')
  await framed.close()

  // A device that can't hover: the script binds nothing and builds no card.
  const touch = await context.browser().newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })
  try {
    const phone = await touch.newPage()
    phone.on('pageerror', err => errors.push(`touch pageerror: ${err.message}`))
    for (const problem of await load(phone, base + relPath)) errors.push(`touch: ${problem}`)
    if (await phone.evaluate(() => matchMedia('(hover: hover)').matches)) errors.push('touch: the touch context reports hover, so this check tests nothing')
    await phone.locator('#to-page').hover()
    await phone.waitForTimeout(1200)
    if (await phone.evaluate(() => document.querySelector('.vm-link-preview') !== null)) errors.push('touch: a card was built on a device that cannot hover')
  } finally {
    await touch.close()
  }
  return errors
}

async function main() {
  if (!process.argv.includes('--no-render')) {
    render(siteDir)
    render(pageOptionsDir)
    render(noCrumbsDir)
  }
  const server = await serve(path.join(siteDir, '_site'))
  const pageOptionsServer = await serve(path.join(pageOptionsDir, '_site'))
  const noCrumbsServer = await serve(path.join(noCrumbsDir, '_site'))
  const base = `http://127.0.0.1:${server.address().port}/`
  const noCrumbsBase = `http://127.0.0.1:${noCrumbsServer.address().port}/`
  const pageOptionsBase = `http://127.0.0.1:${pageOptionsServer.address().port}/`
  const browser = await chromium.launch()
  // One context for every load, so its HTTP cache keeps the CDN scripts
  // (browser.newPage() would open a fresh, empty-cached context each time).
  // Storage is cleared before each navigation instead: the chrome remembers
  // state there (the sidebar pin, the draggable legend's offset, the playback speed), and every
  // load should see a first visit.
  const context = await browser.newContext()
  await context.addInitScript(() => {
    try { localStorage.clear(); sessionStorage.clear() } catch (e) { /* storage unavailable */ }
  })
  let failed = false
  try {
    const runs = [
      ...[...pages, ...listingPages, ...dragPages, ...railPages, ...quietTocPages, ...prosePages, ...modebarPages, ...legendPages, ...previewPages].map((relPath) => [base, relPath, 'fixtures/layout/']),
      ...pageOptionsPages.map((relPath) => [pageOptionsBase, relPath, 'fixtures/page-options/']),
      ...noCrumbsPages.map((relPath) => [noCrumbsBase, relPath, 'fixtures/no-crumbs/'])
    ]
    for (const [siteBase, relPath, label] of runs) {
      let check = checkPage
      if (railPages.includes(relPath)) check = checkRailPage
      if (quietTocPages.includes(relPath)) check = checkQuietTocPage
      if (prosePages.includes(relPath)) check = checkProsePage
      if (listingPages.includes(relPath)) check = checkCardsPage
      if (dragPages.includes(relPath)) check = checkDragPage
      if (modebarPages.includes(relPath)) check = checkModebarPage
      if (legendPages.includes(relPath)) check = checkLegendPage
      if (previewPages.includes(relPath)) check = checkPreviewPage
      if (siteBase === pageOptionsBase) check = checkPostsPage
      if (siteBase === noCrumbsBase) check = checkNoCrumbsPage
      const errors = await check(context, siteBase, relPath)
      if (errors.length === 0) {
        console.log(`OK    ${label}${relPath}`)
      } else {
        failed = true
        console.log(`FAIL  ${label}${relPath}`)
        for (const e of errors) console.log(`      ${e}`)
      }
    }
  } finally {
    await browser.close()
    server.close()
    pageOptionsServer.close()
    noCrumbsServer.close()
  }
  console.log(failed ? '\nLayout test failed.' : '\nAll layout checks passed.')
  process.exit(failed ? 1 : 0)
}

main().catch(err => {
  console.error(err)
  process.exit(1)
})
