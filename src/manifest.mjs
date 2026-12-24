/**
 * Copyright (c) 2026 Apurva Nakade. All rights reserved.
 * Released under Apache 2.0 license as described in the file LICENSE.
 * Authors: Apurva Nakade
 */

// The single source of load order for the library. scripts/build.mjs
// concatenates these files, in this order, into dist/mathviz.js and
// dist/mathviz.css; scripts/load-vm.mjs evaluates the same list, in the same
// order, for the unit tests. Every file under src/js/ (tests excepted) must
// appear here exactly once -- src/manifest.test.js enforces that, along with
// the ordering constraints in `mustPrecede` below.

export const js = [
  'expressions/compile.js',
  'expressions/make-rational.js',
  'ui/when-added.js',
  'plotting/padded-range.js',
  'plotting/chart-theme.js',
  'plotting/keep-listening.js',
  'plotting/anchored-view.js',
  'plotting/plotly-fullscreen-button.js',
  'plotting/svg-modebar.js',
  'plotting/persistent-plot.js',
  'plotting/persistent-plot-3d.js',
  'plotting/plot-with-legend.js',
  'plotting/draggable-points.js',
  'plotting/log-axis.js',
  'plotting/convergence-plot.js',
  'numerical/linear-regression.js',
  'numerical/l1-regression.js',
  'numerical/order-from-errors-vs-n.js',
  'numerical/order-from-successive-errors.js',
  'numerical/polynomial-fit.js',
  'numerical/euler-solve.js',
  'numerical/rk4-solve.js',
  'numerical/simpson-estimate.js',
  'numerical/lagrange-quadratic.js',
  'numerical/symmetric-eigenvalues.js',
  'sampling/seeded-random.js',
  'sampling/gaussian-random.js',
  'sampling/exponential-random.js',
  'distributions/log-gamma.js',
  'distributions/sample-curve.js',
  'distributions/histogram-bins.js',
  'distributions/sample-stats.js',
  'distributions/regularized-gamma.js',
  'distributions/normal-cdf.js',
  'distributions/normal-quantile.js',
  'distributions/chi-squared-cdf.js',
  'distributions/chi-squared-quantile.js',
  'distributions/regularized-beta.js',
  'distributions/student-t-cdf.js',
  'distributions/student-t-quantile.js',
  'distributions/f-cdf.js',
  'distributions/f-quantile.js',
  'distributions/hypothesis-testing.js',
  'distributions/bernoulli-pmf.js',
  'distributions/binomial-pmf.js',
  'distributions/poisson-pmf.js',
  'distributions/geometric-pmf.js',
  'distributions/exponential-pdf.js',
  'distributions/normal-pdf.js',
  'distributions/gamma-pdf.js',
  'distributions/chi-squared-pdf.js',
  'distributions/beta-pdf.js',
  'distributions/student-t-pdf.js',
  'distributions/f-pdf.js',
  'distributions/negative-binomial-pmf.js',
  'distributions/hypergeometric-pmf.js',
  'distributions/lognormal-pdf.js',
  'distributions/cauchy-pdf.js',
  'distributions/weibull-pdf.js',
  'filters/moving-average-filter.js',
  'filters/ema-filter.js',
  'filters/kalman-1d-filter.js',
  'filters/systematic-resample.js',
  'mcmc/autocorrelation.js',
  'mcmc/running-mean.js',
  'mcmc/random-walk-metropolis.js',
  'mcmc/gibbs-bivariate-normal.js',
  'mcmc/evolve-distribution.js',
  'mcmc/total-variation.js',
  'ui/render-table.js',
  'ui/range-progress.js',
  'ui/slider-play.js',
  'ui/apply-example.js',
  'ui/legend-overlay.js',
  'ui/static-key.js',
  'ui/static-figure.js',
  'ui/draggable-overlay.js',
  'ui/stat-row.js',
  'ui/url-params.js',
  'ui/scroll-into-view.js',
  'discrete-math/barycentric-triples.js',
  'discrete-math/sub-triangles.js',
  'discrete-math/triangulation-edges.js',
  'discrete-math/sperner-color.js',
  'discrete-math/random-color.js',
  'discrete-math/vertex-color.js',
  'discrete-math/triangle-fill-color.js',
  'discrete-math/random-walk-matrix.js',
  'discrete-math/spring-layout.js',
]

// tokens.css first: it declares the --vm-* defaults everything after it reads.
export const css = [
  'tokens.css',
  'panel.css',
  'chart-block.css',
  'swatch.css',
  'legend-controls.css',
  'static-key.css',
  'static-figure.css',
  'draggable-points.css',
  'modebar.css',
  'sliders.css',
  'table.css',
  'stat-row.css',
  'flow.css',
]

// [before, after] pairs -- `after` may be a string or a RegExp matched against
// every entry. These are the real load-time dependencies between files (one
// file reads a VM.* function another one defines while it is still loading, or
// at call time from a module that must already exist).
export const mustPrecede = [
  // Every factorial/Beta normalizing constant goes through logGamma.
  ['distributions/log-gamma.js', /^distributions\/.*-(pmf|pdf)\.js$/],
  ['distributions/gamma-pdf.js', 'distributions/chi-squared-pdf.js'],
  // plotly-fullscreen-button reads VM.plotting.layout/config/themePatch;
  // the discrete-math color helpers read VM.plotting.colors/alpha.
  ['plotting/chart-theme.js', 'plotting/plotly-fullscreen-button.js'],
  ['plotting/chart-theme.js', /^discrete-math\/(vertex|triangle-fill)-color\.js$/],
  // anchored-view and draggable-points register their Plotly listeners
  // through keepListening, which the patch re-attaches after each redraw.
  ['plotting/keep-listening.js', /^plotting\/(anchored-view|draggable-points|plotly-fullscreen-button)\.js$/],
  // svg-modebar reuses VM.plotting.fullscreenButton (icon, available, toggle).
  ['plotting/plotly-fullscreen-button.js', 'plotting/svg-modebar.js'],
  ['discrete-math/sub-triangles.js', 'discrete-math/triangulation-edges.js'],
  ['numerical/linear-regression.js', 'numerical/l1-regression.js'],
  ['numerical/linear-regression.js', 'numerical/order-from-errors-vs-n.js'],
  ['numerical/linear-regression.js', 'numerical/order-from-successive-errors.js'],
  // The self-installing modules watch for new elements through whenAdded,
  // at load time; slider-play paces its sweeps with range-progress's
  // sliderBounds.
  ['ui/when-added.js', /^(ui\/(range-progress|slider-play|draggable-overlay)|plotting\/svg-modebar)\.js$/],
  ['ui/range-progress.js', 'ui/slider-play.js'],
  // persistentPlot calls VM.plotting.config/autoResize; springLayout seeds
  // its start positions with VM.sampling.seededRandom.
  ['plotting/chart-theme.js', 'plotting/persistent-plot.js'],
  ['sampling/seeded-random.js', 'discrete-math/spring-layout.js'],
  // randomWalkMetropolis draws its Gaussian steps from gaussianRandom.
  ['sampling/gaussian-random.js', 'mcmc/random-walk-metropolis.js'],
  // The CDFs and quantiles are built on the incomplete gamma function, which
  // is built on logGamma; each quantile inverts its CDF.
  ['distributions/log-gamma.js', 'distributions/regularized-gamma.js'],
  ['distributions/regularized-gamma.js', /^distributions\/(normal|chi-squared)-(cdf|quantile)\.js$/],
  ['distributions/normal-cdf.js', 'distributions/normal-quantile.js'],
  ['distributions/chi-squared-cdf.js', 'distributions/chi-squared-quantile.js'],
  ['distributions/log-gamma.js', 'distributions/regularized-beta.js'],
  ['distributions/regularized-beta.js', /^distributions\/(student-t|f)-(cdf|quantile)\.js$/],
  ['distributions/student-t-cdf.js', 'distributions/student-t-quantile.js'],
  ['distributions/f-cdf.js', 'distributions/f-quantile.js'],
]
