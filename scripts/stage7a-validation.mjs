import { mean, median, nearestRankQuantile, quantile, regressionMetrics, deterministicHash } from '../src/math.mjs';
import { fitModelB } from '../src/models.mjs';
import { fitPanel, IDS, MODEL_B } from './stage7a-models.mjs';

export const categoryOf = (row) => row.category ?? '__UNKNOWN__';
export const tvlBand = (row) => row.tvl_usd < 50_000_000 ? 'under_50m' : 'at_least_50m';

export function features({ slug, category, chains, tvl_usd, change_7d, listed_at }) {
  return { slug, category, chains, tvl_usd, change_7d, listed_at };
}

export function groupedFolds(rows, count, seed) {
  const groups = [...Map.groupBy(rows, categoryOf)].sort(([a, x], [b, y]) =>
    y.length - x.length || deterministicHash(a, seed) - deterministicHash(b, seed) || a.localeCompare(b, 'en'));
  const folds = Array.from({ length: count }, () => []);
  for (const [, group] of groups) {
    const smallest = folds.reduce((first, fold) => fold.length < first.length ? fold : first);
    smallest.push(...group);
  }
  return folds;
}

function fitFold(rows, test, asOf) {
  const held = new Set(test.map((p) => p.slug));
  if (held.size !== test.length) throw new Error('Duplicated test slug');
  const train = rows.filter((p) => !held.has(p.slug));
  const predict = fitPanel(train, asOf);
  const categoryCounts = Map.groupBy(train, categoryOf);
  return {
    train,
    predict,
    results: test.map((p) => ({
      ...features(p),
      actual_log_mcap: Math.log(p.mcap_usd),
      training_category_count: categoryCounts.get(categoryOf(p))?.length ?? 0,
      predicted_log_mcap: predict(features(p)),
    })),
  };
}

function crossfit(rows, foldList, asOf) {
  return foldList.flatMap((test, fold) => fitFold(rows, test, asOf).results.map((r) => ({ ...r, fold })));
}

function error(row, model) {
  return row.actual_log_mcap - row.predicted_log_mcap[model];
}

export function summarize(rows, model) {
  const metrics = regressionMetrics(rows.map((r) => r.actual_log_mcap), rows.map((r) => r.predicted_log_mcap[model]));
  const macro = [...Map.groupBy(rows, categoryOf).values()].map((group) =>
    mean(group.map((r) => Math.abs(error(r, model)))));
  return { ...metrics, category_macro_mae_log: mean(macro), category_worst_mae_log: Math.max(...macro) };
}

const COVERAGES = [0.5, 0.8, 0.9];
const INTERVAL_METHODS = ['symmetric', 'signed_equal_tail', 'tvl_banded'];

export function calibrate(rows, model) {
  const residuals = rows.map((row) => error(row, model));
  const absolute = residuals.map(Math.abs);
  const global = Math.max(median(absolute), 1e-8);
  const byBand = Map.groupBy(rows, tvlBand);
  const scales = new Map([...byBand].map(([band, group]) => {
    const local = median(group.map((r) => Math.abs(error(r, model))));
    const weight = group.length / (group.length + 25);
    return [band, (1 - weight) * global + weight * local];
  }));
  const scale = (row) => scales.get(tvlBand(row)) ?? global;
  const normalized = rows.map((r) => Math.abs(error(r, model)) / scale(r));
  const cutoffs = COVERAGES.map((level) => ({
    level,
    symmetric: nearestRankQuantile(absolute, level),
    signed: [quantile(residuals, (1 - level) / 2), quantile(residuals, (1 + level) / 2)],
    normalized: nearestRankQuantile(normalized, level),
  }));
  return (row) => cutoffs.map(({ level, symmetric, signed, normalized: radius }) => {
    const local = radius * scale(row);
    return { level, symmetric: [-symmetric, symmetric], signed_equal_tail: signed, tvl_banded: [-local, local] };
  });
}

function intervalSummary(rows, method, level) {
  const results = rows.map(({ interval, residual }) => {
    const [lower, upper] = interval[method];
    return { covered: residual >= lower && residual <= upper, width: upper - lower, below: residual < lower,
      score: upper - lower + 2 / (1 - level) * Math.max(0, lower - residual, residual - upper) };
  });
  return {
    n: results.length,
    coverage: mean(results.map((r) => Number(r.covered))),
    lower_miss_rate: mean(results.map((r) => Number(r.below))),
    median_log_width: median(results.map((r) => r.width)),
    mean_log_width: mean(results.map((r) => r.width)),
    mean_interval_score: mean(results.map((r) => r.score)),
  };
}

function assessIntervals(results, model) {
  const cohorts = Map.groupBy(results, tvlBand);
  const summarizeLevels = (rows) => COVERAGES.map((level, i) => {
    const selected = rows.map((r) => ({ interval: r.calibration[model][i], residual: error(r, model) }));
    return { nominal: level, ...Object.fromEntries(INTERVAL_METHODS.map((method) => [method, intervalSummary(selected, method, level)])) };
  });
  return {
    pooled: summarizeLevels(results),
    by_tvl_band: Object.fromEntries([...cohorts].map(([band, rows]) => [band, summarizeLevels(rows)])),
  };
}

function replayV2Policy(folds, asOf) {
  const rows = folds.flatMap(({ train, rows }) => {
    const residuals = (testGroups) => testGroups.flatMap((test) => {
      const held = new Set(test.map((p) => p.slug));
      const model = fitModelB(train.filter((p) => !held.has(p.slug)), asOf);
      return test.map((p) => Math.abs(Math.log(p.mcap_usd) - model.predict(features(p)).log_value));
    });
    const loo = nearestRankQuantile(residuals(train.map((p) => [p])), 0.9);
    const loco = nearestRankQuantile(residuals([...Map.groupBy(train, categoryOf).values()]), 0.9);
    return rows.map((row) => {
      const radius = row.training_category_count >= 8 ? loo : Math.max(loo, loco);
      return { interval: { v2: [-radius, radius] }, residual: error(row, MODEL_B) };
    });
  });
  return intervalSummary(rows, 'v2', 0.9);
}

function chooseInTraining(rows) {
  const score = (m) => (m.mae_log + m.category_macro_mae_log) / 2;
  const metrics = Object.fromEntries(IDS.map((id) => [id, summarize(rows, id)]));
  const base = metrics[MODEL_B];
  const ordered = IDS.filter((id) => metrics[id].spearman >= base.spearman - 0.02)
    .sort((a, b) => score(metrics[a]) - score(metrics[b]));
  const best = ordered[0];
  return score(metrics[best]) <= score(base) - 0.03 ? best : MODEL_B;
}

export function validatePanel(comparables, boardProtocols, asOf) {
  const categories = [...Map.groupBy(comparables, categoryOf).values()];
  const loo = crossfit(comparables, comparables.map((p) => [p]), asOf);
  const loco = crossfit(comparables, categories, asOf);
  const schemes = [771, 2203, 6047];
  const grouped = schemes.map((seed) => groupedFolds(comparables, 5, seed).map((test, fold) => {
    const { train, predict, results } = fitFold(comparables, test, asOf);
    const inner = crossfit(train, groupedFolds(train, 4, 1709 + fold), asOf);
    const chosen = chooseInTraining(inner);
    const calibrators = IDS.map((id) => [id, calibrate(inner, id)]);
    return {
      fold,
      train,
      train_slugs: train.map((r) => r.slug),
      chosen,
      board: boardProtocols.map((p) => ({ slug: p.slug, predicted_log_mcap: predict(features(p)) })),
      rows: results.map((r) => ({
        ...r,
        fold,
        predicted_log_mcap: { ...r.predicted_log_mcap, nested_selector: r.predicted_log_mcap[chosen] },
        calibration: Object.fromEntries(calibrators.map(([id, fn]) => [id, fn(r)])),
      })),
    };
  }));
  const groupedRows = grouped.map((folds) => folds.flatMap((f) => f.rows));
  const ids = [...IDS, 'nested_selector'];
  const comparison = Object.fromEntries(ids.map((id) => {
    const repeats = groupedRows.map((rows) => summarize(rows, id));
    const groupedMean = Object.fromEntries(Object.keys(repeats[0]).map((key) =>
      [key, mean(repeats.map((m) => m[key]))]));
    return [id, {
      loo: id === 'nested_selector' ? null : summarize(loo, id),
      loco: id === 'nested_selector' ? null : summarize(loco, id),
      grouped_mean: groupedMean,
      grouped_repeats: repeats,
    }];
  }));
  return {
    loo, loco, grouped, schemes, comparison,
    intervals: Object.fromEntries(IDS.map((id) => [id, assessIntervals(groupedRows[0], id)])),
    v2IntervalPolicy: replayV2Policy(grouped[0], asOf),
  };
}
