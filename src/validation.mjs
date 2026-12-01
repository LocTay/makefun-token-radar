import { deterministicHash, mean, median, nearestRankQuantile, quantile, regressionMetrics, round } from './math.mjs';
import { fitAllModels, predictAll, MODEL_IDS, SELECTION_MODEL_IDS } from './models.mjs';

function label(p) {
  return Math.log(p.mcap_usd);
}

function predictionsFor(train, test, asOf) {
  const models = fitAllModels(train, asOf);
  return test.map((p) => ({
    slug: p.slug,
    category: p.category || '__UNKNOWN__',
    tvl_usd: p.tvl_usd,
    target_mcap_tvl: p.mcap_usd / p.tvl_usd,
    actual: label(p),
    predictions: predictAll(models, p),
  }));
}

function summarize(predictions, id) {
  return regressionMetrics(predictions.map((r) => r.actual), predictions.map((r) => r.predictions[id].log_value));
}

function errorByQuantileGroup(rows, feature, groupCount = 5) {
  const values = rows.map((row) => row[feature]);
  const cuts = Array.from({ length: groupCount - 1 }, (_, i) => quantile(values, (i + 1) / groupCount));
  const groups = Array.from({ length: groupCount }, (_, i) => ({
    group: 'Q' + (i + 1),
    lower_exclusive: i === 0 ? null : cuts[i - 1],
    upper_inclusive: i === groupCount - 1 ? null : cuts[i],
    rows: [],
  }));
  for (const row of rows) {
    const index = cuts.findIndex((cut) => row[feature] <= cut);
    groups[index < 0 ? groupCount - 1 : index].rows.push(row);
  }
  return groups.map((group) => ({
    group: group.group,
    lower_exclusive: group.lower_exclusive,
    upper_inclusive: group.upper_inclusive,
    n: group.rows.length,
    metrics: group.rows.length ? Object.fromEntries(MODEL_IDS.map((id) => [id, summarize(group.rows, id)])) : null,
  }));
}

export function leaveOneOutValidation(comparables, asOf) {
  const out = [];
  for (let i = 0; i < comparables.length; i++) {
    const test = comparables[i];
    const train = comparables.filter((_, j) => j !== i);
    const row = predictionsFor(train, [test], asOf)[0];
    out.push(row);
  }
  return {
    method: 'leave-one-protocol-out; all preprocessing and model fitting occur inside each training fold',
    n: comparables.length,
    metrics: Object.fromEntries(MODEL_IDS.map((id) => [id, summarize(out, id)])),
    error_by_tvl_quintile: errorByQuantileGroup(out, 'tvl_usd'),
    error_by_target_mcap_tvl_quintile: errorByQuantileGroup(out, 'target_mcap_tvl'),
    residuals: Object.fromEntries(MODEL_IDS.map((id) => [id, out.map((r) => ({ slug: r.slug, category: r.category, actual_log_mcap: r.actual, predicted_log_mcap: r.predictions[id].log_value, absolute_log_error: Math.abs(r.predictions[id].log_value - r.actual) }))])),
  };
}

function categoryGroups(rows) {
  const map = new Map();
  for (const p of rows) {
    const key = p.category || '__UNKNOWN__';
    if (!map.has(key)) map.set(key, []);
    map.get(key).push(p);
  }
  return [...map.entries()].sort((a, b) => a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0);
}

export function leaveCategoryOutValidation(comparables, asOf) {
  const groups = categoryGroups(comparables);
  const folds = [];
  const predictions = [];
  for (const [category, held] of groups) {
    const heldSlugs = new Set(held.map((p) => p.slug));
    const train = comparables.filter((p) => !heldSlugs.has(p.slug));
    const rows = predictionsFor(train, held, asOf);
    predictions.push(...rows);
    folds.push({
      held_out_category: category,
      n: held.length,
      metrics: Object.fromEntries(MODEL_IDS.map((id) => [id, summarize(rows, id)])),
    });
  }
  const groupMetricSummary = {};
  for (const id of MODEL_IDS) {
    const values = folds.map((f) => f.metrics[id].mae_log);
    const avg = mean(values);
    const se = values.length > 1
      ? Math.sqrt(mean(values.map((x) => (x - avg) ** 2)) * values.length / (values.length - 1) / values.length)
      : 0;
    groupMetricSummary[id] = {
      categories: folds.length,
      unweighted_category_mean_mae_log: avg,
      category_standard_error: se,
      worst_category_mae_log: Math.max(...values),
      pooled_row_metrics: summarize(predictions, id),
    };
  }
  return {
    method: 'leave-one-category-out; the held-out category is absent from training, an intentionally strict transfer test',
    n: comparables.length,
    category_count: folds.length,
    group_metrics: groupMetricSummary,
    folds,
    residuals: Object.fromEntries(MODEL_IDS.map((id) => [id, predictions.map((r) => ({ slug: r.slug, category: r.category, actual_log_mcap: r.actual, predicted_log_mcap: r.predictions[id].log_value, absolute_log_error: Math.abs(r.predictions[id].log_value - r.actual) }))])),
  };
}

function repeatedFoldMap(groups, repeat, foldCount) {
  const seed = [1907, 3119, 20117, 49157, 65521][repeat];
  return new Map(groups.map(([category]) => [category, deterministicHash(category, seed) % foldCount]));
}

export function repeatedGroupedValidation(comparables, asOf, repeatCount = 5, foldCount = 5) {
  const groups = categoryGroups(comparables);
  const repeats = [];
  for (let repeat = 0; repeat < repeatCount; repeat++) {
    const foldMap = repeatedFoldMap(groups, repeat, foldCount);
    const foldResults = [];
    const repeatPredictions = [];
    const predictedSlugs = new Set();
    for (let fold = 0; fold < foldCount; fold++) {
      const heldCategories = new Set(groups.map(([category]) => category).filter((category) => foldMap.get(category) === fold));
      if (!heldCategories.size) continue;
      const test = comparables.filter((p) => heldCategories.has(p.category || '__UNKNOWN__'));
      const testSlugs = new Set(test.map((p) => p.slug));
      const train = comparables.filter((p) => !testSlugs.has(p.slug));
      const rows = predictionsFor(train, test, asOf);
      for (const row of rows) {
        if (predictedSlugs.has(row.slug)) throw new Error('duplicate out-of-fold prediction in repeat ' + repeat);
        predictedSlugs.add(row.slug);
      }
      repeatPredictions.push(...rows);
      foldResults.push({
        fold,
        held_categories: [...heldCategories].sort(),
        n: test.length,
        metrics: Object.fromEntries(MODEL_IDS.map((id) => [id, summarize(rows, id)])),
      });
    }
    if (predictedSlugs.size !== comparables.length) throw new Error('grouped folds failed to hold out every comparable exactly once');
    repeats.push({
      repeat: repeat + 1,
      held_out_fold_count: foldResults.length,
      metrics: Object.fromEntries(MODEL_IDS.map((id) => [id, summarize(repeatPredictions, id)])),
      folds: foldResults,
    });
  }
  const repeatMetrics = {};
  for (const id of MODEL_IDS) {
    const vals = repeats.map((r) => r.metrics[id].mae_log);
    repeatMetrics[id] = {
      mean_grouped_mae_log: mean(vals),
      min_grouped_mae_log: Math.min(...vals),
      max_grouped_mae_log: Math.max(...vals),
      repeat_sd: Math.sqrt(mean(vals.map((x) => (x - mean(vals)) ** 2)) || 0),
    };
  }
  return {
    method: repeatCount + ' deterministic repetitions of ' + foldCount + '-fold category-group holdout; category hashing uses fixed published seeds',
    n: comparables.length,
    repeats,
    stability: repeatMetrics,
  };
}

export function familyHoldoutValidation(comparables, familyGroups, asOf) {
  const familyMap = new Map();
  for (const p of comparables) {
    const key = familyGroups.get(p.slug) || null;
    if (key === null) continue;
    if (!familyMap.has(key)) familyMap.set(key, []);
    familyMap.get(key).push(p);
  }
  const groups = [...familyMap.entries()].filter(([, rows]) => rows.length > 1);
  if (!groups.length) return { method: 'repeated first-token name family holdout', groups: 0, metrics: null, note: 'No repeated non-generic first-token comparable groups were found.' };
  const predictions = [];
  const folds = [];
  for (const [family, held] of groups) {
    const heldSlugs = new Set(held.map((p) => p.slug));
    const train = comparables.filter((p) => !heldSlugs.has(p.slug));
    const rows = predictionsFor(train, held, asOf);
    predictions.push(...rows);
    folds.push({ held_out_family: family, n: held.length, metrics: Object.fromEntries(MODEL_IDS.map((id) => [id, summarize(rows, id)])) });
  }
  return {
    method: 'leave-one-repeated-name-family-out; only snapshot-observable repeated non-generic first tokens are grouped, not treated as proven protocol ownership',
    groups: groups.length,
    n: predictions.length,
    metrics: Object.fromEntries(MODEL_IDS.map((id) => [id, summarize(predictions, id)])),
    folds,
  };
}

export function selectModel(loo, grouped) {
  const ids = SELECTION_MODEL_IDS;
  const scores = {};
  for (const id of ids) {
    const looMae = loo.metrics[id].mae_log;
    const categoryMae = grouped.group_metrics[id].unweighted_category_mean_mae_log;
    const groupSe = grouped.group_metrics[id].category_standard_error;
    scores[id] = {
      loo_mae_log: looMae,
      loo_median_abs_log: loo.metrics[id].median_absolute_log_error,
      category_mae_log: categoryMae,
      category_se: groupSe,
      selection_score: 0.5 * looMae + 0.5 * categoryMae,
    };
  }
  const best = ids.reduce((a, b) => scores[a].selection_score <= scores[b].selection_score ? a : b);
  const cutoff = scores[best].selection_score + scores[best].category_se;
  const simplicity = ['tvl_median_ratio', 'kit_starter', 'category_robust_multiple', 'robust_log_linear_ridge', 'shrunk_ensemble'];
  const selected = simplicity.find((id) => scores[id].selection_score <= cutoff) || best;
  const margin = scores[selected].selection_score - scores[best].selection_score;
  return {
    selected,
    decision_rule: 'Primary comparison: minimize the mean of LOO row-weighted MAE(log MCAP) and unweighted leave-category-out MAE(log MCAP); choose the simplest primary model within one category-level standard error of that minimum. Model C blend is fixed 50/50 in log space; no validation-tuned weights. The nearest-comparable model was added as an exploratory challenger after the primary candidate set was established and is not eligible to select the production model.',
    primary_model_set: ids,
    exploratory_models_not_eligible_for_selection: MODEL_IDS.filter((id) => !ids.includes(id)),
    best_score_model: best,
    one_standard_error_cutoff: cutoff,
    selected_score_margin: margin,
    scores,
  };
}

export function empiricalRangeCalibration(validation, modelId, groupedValidation) {
  const looErrors = validation.residuals[modelId].map((r) => r.absolute_log_error);
  const groupErrors = groupedValidation.residuals[modelId].map((r) => r.absolute_log_error);
  return {
    loo_abs_log_error_q90: nearestRankQuantile(looErrors, 0.9),
    category_holdout_abs_log_error_q90: nearestRankQuantile(groupErrors, 0.9),
    loo_median_abs_log_error: median(looErrors),
    loo_residual_count: looErrors.length,
    category_holdout_residual_count: groupErrors.length,
    interpretation: 'Empirical out-of-fold absolute log-error envelope; descriptive cross-sectional calibration, not a probability of issuance or a guaranteed 90% future coverage interval.',
  };
}

export function roundedValidation(value) {
  if (typeof value === 'number' && Number.isFinite(value)) return round(value, 6);
  if (Array.isArray(value)) return value.map(roundedValidation);
  if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, roundedValidation(v)]));
  return value;
}
