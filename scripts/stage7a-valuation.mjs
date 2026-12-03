import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { fitModelB } from '../src/models.mjs';
import { mean, nearestRankQuantile, quantile, round, spearman } from '../src/math.mjs';
import { ageDays, validateSnapshot } from '../src/selection.mjs';
import { fitPanel, IDS, METHODS, MODEL_B } from './stage7a-models.mjs';
import { categoryOf, features, summarize, tvlBand, validatePanel } from './stage7a-validation.mjs';

const SHA = '42a71213519479f3a180cc5010cbbf6bd18a2447fa0ad29e4c5122b6c9184393';
const BOARD_SHA = '6f53d2920d797c9ae6cc38b6db756bba413eb0439daf1362aa6d22fbcee84c4f';
const DOSSIER_SHA = 'd83170c858f644498638710d1a333646ed7d1a4227c16224db208153ec7fc228';
const hash = (bytes) => createHash('sha256').update(bytes).digest('hex');
const readJson = (path) => JSON.parse(readFileSync(path, 'utf8'));
const report = (name, data) => writeFileSync(join(output, name + '.json'), JSON.stringify(data, null, 2) + '\n');
const repo = fileURLToPath(new URL('../', import.meta.url));
const [snapshotArg, outputArg = 'output/stage7a'] = process.argv.slice(2);
if (!snapshotArg || process.argv.length > 4) throw new Error('Usage: node scripts/stage7a-valuation.mjs <official snapshot.json> [output directory]');
const snapshotPath = resolve(snapshotArg);
const output = resolve(outputArg);
assert.equal(hash(readFileSync(snapshotPath)), SHA, 'Unexpected official snapshot checksum');
const snapshot = readJson(snapshotPath);
validateSnapshot(snapshot);
const { protocols, as_of: asOf } = snapshot;
const comparables = protocols.filter((p) => p.mcap_usd > 0 && (p.gecko_id !== null || p.symbol !== null));
const baselineDirectory = join(output, 'v2-replay');
execFileSync(process.execPath, ['--import', new URL('./offline-network-guard.mjs', import.meta.url).href,
  join(repo, 'main.ts'), '--input', snapshotPath, '--output', baselineDirectory], { cwd: repo });
assert.equal(hash(readFileSync(join(baselineDirectory, 'board.json'))), BOARD_SHA);
assert.equal(hash(readFileSync(join(baselineDirectory, 'dossier.json'))), DOSSIER_SHA);
const board = readJson(join(baselineDirectory, 'board.json')).rows;
const dossier = readJson(join(baselineDirectory, 'dossier.json'));
const dashboard = readJson(join(baselineDirectory, 'dashboard-data.json')).rows;
const snapshotBySlug = new Map(protocols.map((p) => [p.slug, p]));
assert.equal(board.length, 100);
assert.equal(snapshot.watchlist.length, 40);
assert(snapshot.watchlist.every((slug) => board.some((p) => p.slug === slug)));
assert.equal(comparables.length, 128);
const candidates = board.map(({ slug }) => snapshotBySlug.get(slug));
const study = validatePanel(comparables, candidates, asOf);
const v2 = readJson(join(baselineDirectory, 'model-validation.json'));
function verifyV2Residuals(rows, reference) {
  assert.equal(rows.length, reference.length);
  const bySlug = new Map(reference.map((row) => [row.slug, row]));
  for (const row of rows) {
    const log = row.predicted_log_mcap[MODEL_B];
    assert.deepEqual({
      slug: row.slug, category: categoryOf(row), actual_log_mcap: round(row.actual_log_mcap),
      predicted_log_mcap: round(log), absolute_log_error: round(Math.abs(log - row.actual_log_mcap)),
    }, bySlug.get(row.slug));
  }
}
verifyV2Residuals(study.loo, v2.leave_one_out.residuals[MODEL_B]);
verifyV2Residuals(study.loco, v2.leave_category_out.residuals[MODEL_B]);
const allFits = fitPanel(comparables, asOf);
const allBoard = candidates.map((p) => ({ slug: p.slug, predicted_log_mcap: allFits(features(p)) }));
const dollars = (log) => Math.round(Math.exp(Math.min(Math.log(1e14), Math.max(0, log))));
assert(board.every((r, i) => r.implied_value_usd === dollars(allBoard[i].predicted_log_mcap[MODEL_B])));
const mae = study.comparison[MODEL_B].loo.mae_log;
const locoMacro = study.comparison[MODEL_B].loco.category_macro_mae_log;
assert.equal(round(mae), v2.leave_one_out.metrics[MODEL_B].mae_log);
assert.equal(round(locoMacro), v2.leave_category_out.group_metrics[MODEL_B].unweighted_category_mean_mae_log);
const looErrors = study.loo.map((r) => Math.abs(r.actual_log_mcap - r.predicted_log_mcap[MODEL_B]));
const q90 = nearestRankQuantile(looErrors, 0.9);
assert.equal(round(q90), v2.calibration.loo_abs_log_error_q90);

function describe(values) {
  const available = values.filter((value) => value !== null);
  return { n: available.length, missing: values.length - available.length,
    quantiles: Object.fromEntries([0, 0.05, 0.25, 0.5, 0.75, 0.95, 1].map((p) => [p, quantile(available, p)])) };
}

function profile(rows) {
  return {
    n: rows.length,
    tvl_usd: describe(rows.map((r) => r.tvl_usd)),
    positive_mcap_usd: describe(rows.map((r) => r.mcap_usd > 0 ? r.mcap_usd : null)),
    positive_mcap_to_tvl: describe(rows.map((r) => r.mcap_usd > 0 ? r.mcap_usd / r.tvl_usd : null)),
    growth_percent: describe(rows.map((r) => r.change_7d)),
    age_days: describe(rows.map((r) => ageDays(asOf, r.listed_at))),
    missing_category: rows.filter((r) => r.category === null).length,
    empty_chains: rows.filter((r) => !r.chains.length).length,
    extreme_abs_growth_over_100: rows.filter((r) => Math.abs(r.change_7d) > 100).length,
  };
}

function profilesByGroup(groups) {
  return Object.fromEntries([...groups].map(([key, rows]) => [key, profile(rows)]));
}

function chainGroups(rows) {
  return Map.groupBy(rows.flatMap((r) => [...new Set(r.chains)].map((chain) => ({ ...r, chain }))), (row) => row.chain);
}

function cohortErrors(groups) {
  return Object.fromEntries([...groups].map(([key, rows]) => [key, summarize(rows, MODEL_B)]));
}

const modelB = fitModelB(comparables, asOf);
const terms = modelB.parameters.feature_names.map((feature, i) => ({
  feature, coefficient: modelB.parameters.coefficients[i],
  board_contribution: describe(candidates.map((p) => modelB.predict(features(p)).details.contributions[i].log_contribution)),
}));
const ratioCutoffs = [0.2, 0.4, 0.6, 0.8].map((p) => quantile(comparables.map((r) => r.mcap_usd / r.tvl_usd), p));
const looByRatio = Map.groupBy(study.loo, (r) => {
  const ratio = snapshotBySlug.get(r.slug).mcap_usd / r.tvl_usd;
  return 1 + ratioCutoffs.filter((v) => v < ratio).length;
});
const largestErrors = study.loo.map((r) => ({
  slug: r.slug, category: r.category, signed_log_error: r.predicted_log_mcap[MODEL_B] - r.actual_log_mcap,
})).sort((a, b) => Math.abs(b.signed_log_error) - Math.abs(a.signed_log_error)).slice(0, 10);

const rank = (rows, id) => rows.slice().sort((a, b) =>
  dollars(b.predicted_log_mcap[id]) - dollars(a.predicted_log_mcap[id]) ||
  (a.slug < b.slug ? -1 : a.slug > b.slug ? 1 : 0)).map((r) => r.slug);
function overlap(a, b, k) {
  const top = new Set(a.slice(0, k));
  return b.slice(0, k).filter((slug) => top.has(slug)).length;
}
function ranksCompared(base, challenger) {
  const challengerRanks = new Map(challenger.map((slug, i) => [slug, i + 1]));
  const positions = base.map((slug, i) => ({ slug, baseline: i + 1, comparison: challengerRanks.get(slug) }));
  return {
    spearman: spearman(positions.map((r) => r.baseline), positions.map((r) => r.comparison)),
    overlap_top_10: overlap(base, challenger, 10), overlap_top_20: overlap(base, challenger, 20),
    largest_shift: Math.max(...positions.map((r) => Math.abs(r.baseline - r.comparison))),
  };
}
const baseRank = rank(allBoard, MODEL_B);
assert.deepEqual(baseRank, board.map((r) => r.slug));
const rankings = Object.fromEntries(IDS.map((id) => [id, rank(allBoard, id)]));
const rankSensitivity = Object.fromEntries(IDS.map((id) => [id, {
  vs_model_b: ranksCompared(baseRank, rankings[id]),
  refit_vs_own_full_fit: study.grouped.flatMap((folds, repeat) => folds.map((f) =>
    ({ repeat, fold: f.fold, ...ranksCompared(rankings[id], rank(f.board, id)) }))),
  ranks: rankings[id],
}]));
const refitBRanks = study.grouped.flatMap((folds) => folds.map((f) => new Map(rank(f.board, MODEL_B).map((slug, i) => [slug, i + 1]))));

const baseline = study.comparison[MODEL_B];
const groupedCoverage = (id) => study.intervals[id].pooled.find((r) => r.nominal === 0.9).symmetric;
const researchScore = (id) => {
  const m = study.comparison[id];
  return mean([m.loo.mae_log, m.loco.category_macro_mae_log, m.grouped_mean.mae_log]);
};
const observedOrder = IDS.filter((id) => id !== MODEL_B).sort((a, b) => researchScore(a) - researchScore(b));
const checks = Object.fromEntries(observedOrder.map((id) => {
  const m = study.comparison[id];
  return [id, {
    improves_three_error_views: m.loo.mae_log <= baseline.loo.mae_log - 0.05 &&
      m.loco.category_macro_mae_log <= baseline.loco.category_macro_mae_log - 0.05 &&
      m.grouped_mean.mae_log <= baseline.grouped_mean.mae_log - 0.05,
    preserves_ranking: m.loo.spearman >= baseline.loo.spearman - 0.02 &&
      m.grouped_mean.spearman >= baseline.grouped_mean.spearman - 0.02,
    stable_in_repeats: m.grouped_repeats.every((r, i) => r.mae_log <= baseline.grouped_repeats[i].mae_log),
    preserves_calibration: groupedCoverage(id).coverage >= Math.max(0.875, groupedCoverage(MODEL_B).coverage - 0.025) &&
      groupedCoverage(id).median_log_width <= groupedCoverage(MODEL_B).median_log_width,
  }];
}));
const eligible = observedOrder.filter((id) => Object.values(checks[id]).every(Boolean));
const nested = study.comparison.nested_selector.grouped_mean;
const nestedImproves = nested.mae_log <= baseline.grouped_mean.mae_log - 0.05 &&
  nested.spearman >= baseline.grouped_mean.spearman - 0.02;
const selected = eligible.length && nestedImproves ? eligible[0] : MODEL_B;

mkdirSync(output, { recursive: true });
report('model-comparison', {
  snapshot_sha256: SHA, target: 'natural log of snapshot market cap in USD', samples: comparables.length,
  candidate_models: METHODS, metrics: study.comparison,
  decision: { selected, best_observed_challenger: observedOrder[0], challenger_score_definition: 'Mean of LOO MAE, LOCO category-macro MAE and repeated grouped pooled MAE. Descriptive only.',
    challenger_scores: Object.fromEntries(observedOrder.map((id) => [id, researchScore(id)])),
    baseline_score: researchScore(MODEL_B), promotion_checks: checks, nested_improves: nestedImproves, eligible },
  replay: { board_sha256: BOARD_SHA, dossier_sha256: DOSSIER_SHA, matching_points: board.length,
    matching_loo_residuals: study.loo.length, matching_loco_residuals: study.loco.length,
    watchlist: snapshot.watchlist.length, source_text_utf8_bytes: Buffer.byteLength(dossier.text),
    v2_loo_mae_log: mae, v2_loco_category_macro_mae_log: locoMacro, v2_q90_log: q90 },
});
report('oof-predictions', {
  snapshot_sha256: SHA, loo: study.loo, leave_category_out: study.loco,
  grouped_repeats: study.grouped.map((folds, repeat) => ({
    seed: study.schemes[repeat],
    folds: folds.map(({ fold, train_slugs, chosen, rows }) => ({ fold, train_slugs, selected_in_inner_folds: chosen, rows })),
  })),
});
report('validation-metrics', {
  snapshot_sha256: SHA, sample_profiles: {
    snapshot: profile(protocols), comparables: profile(comparables), board: profile(candidates),
    comparable_categories: profilesByGroup(Map.groupBy(comparables, categoryOf)),
    board_categories: profilesByGroup(Map.groupBy(candidates, categoryOf)),
    comparable_chains: profilesByGroup(chainGroups(comparables)), board_chains: profilesByGroup(chainGroups(candidates)),
    duplicate_non_null_gecko_ids: [...Map.groupBy(comparables.filter((r) => r.gecko_id !== null), (r) => r.gecko_id).values()]
      .filter((group) => group.length > 1).map((group) => group.map((r) => r.slug)),
  },
  metrics: study.comparison, baseline_parameters: modelB.parameters, baseline_feature_contributions: terms,
  baseline_loo_errors: { by_category: cohortErrors(Map.groupBy(study.loo, categoryOf)),
    by_chain: cohortErrors(chainGroups(study.loo)), by_tvl_band: cohortErrors(Map.groupBy(study.loo, tvlBand)),
    by_realized_mcap_to_tvl_quintile: cohortErrors(looByRatio), largest_absolute_cases: largestErrors },
});
report('uncertainty-analysis', {
  snapshot_sha256: SHA, empirical_v2_log_radius: q90, empirical_v2_each_side_factor: Math.exp(q90),
  empirical_v2_category_holdout_radius: v2.calibration.category_holdout_abs_log_error_q90,
  evaluation: 'First category-grouped 5-fold repeat only: each outer fold calibrated on its training fold’s inner grouped out-of-fold residuals. Transfer stress test, not guaranteed coverage.',
  v2_policy_on_same_outer_folds: study.v2IntervalPolicy,
  v2_policy_description: '90% V2 rule replayed with leave-one-out and leave-category-out calibration inside each outer training fold.',
  results: study.intervals,
});
report('ranking-stability', {
  snapshot_sha256: SHA, model_ranks: rankSensitivity,
  rows: dashboard.map((r) => {
    const shifts = IDS.map((id) => rankings[id].indexOf(r.slug) + 1);
    const refits = refitBRanks.map((ranks) => ranks.get(r.slug));
    return {
      slug: r.slug, valuation_rank: r.rank, evidence_grade: r.evidence.quality,
      same_category_peer_count: r.comparable_protocols.category_peer_count,
      peer_slugs: r.comparable_protocols.slugs,
      across_models_rank_min: Math.min(...shifts), across_models_rank_max: Math.max(...shifts),
      model_b_refits_rank_min: Math.min(...refits), model_b_refits_rank_max: Math.max(...refits),
    };
  }),
});
console.log(JSON.stringify({ selected, best_observed_challenger: observedOrder[0], eligible, matching_v2_points: board.length,
  dossier_source_bytes: Buffer.byteLength(dossier.text), output }, null, 2));
