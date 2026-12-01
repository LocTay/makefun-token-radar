import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { runResearch } from '../src/engine.mjs';

const snapshotPath = process.env.TOKENSCOPE_SNAPSHOT;
const outputRoot = resolve('output', 'stage2-test');
const firstDir = join(outputRoot, 'first');
const secondDir = join(outputRoot, 'second');

test('actual snapshot selection, validation, and repeatability', { timeout: 120_000 }, () => {
  assert.ok(snapshotPath, 'set TOKENSCOPE_SNAPSHOT to the official kit snapshot path');
  const first = runResearch(snapshotPath, firstDir);
  const second = runResearch(snapshotPath, secondDir);
  const snapshot = JSON.parse(readFileSync(snapshotPath, 'utf8'));

  assert.equal(first.intelligence.snapshot.protocol_count, 758);
  assert.equal(first.intelligence.snapshot.watchlist_count, 40);
  assert.ok(first.intelligence.candidate_selection.qualified_candidate_count >= 100);
  assert.equal(first.candidateReview.rows.length, 758);
  assert.equal(first.intelligence.candidates.length, first.intelligence.candidate_selection.qualified_candidate_count);
  assert.equal(first.validation.leave_one_out.n, 128);
  assert.equal(first.validation.leave_category_out.n, 128);
  assert.equal(first.intelligence.candidate_selection.stage1_outsiders_reviewed, 158);
  assert.equal(first.intelligence.candidate_selection.core_outsider_candidates, 100);
  assert.equal(first.candidateReview.summary.reason_counts.UNIQUE_NON_GENERIC_NAME_PREFIX, 91);
  assert.equal(first.candidateReview.summary.reason_counts.CORE_NO_NON_GENERIC_FAMILY_SIGNAL, 9);
  assert.equal(first.intelligence.candidate_selection.ambiguous_parent_or_house_screen_rows, 14);
  assert.equal(first.intelligence.candidate_selection.ambiguous_name_family_rows, 13);
  assert.equal(first.validation.repeated_name_family_holdout.groups, 0);
  assert.ok(first.validation.leave_one_out.metrics.robust_nearest_comparable);
  assert.ok(first.validation.model_selection.exploratory_models_not_eligible_for_selection.includes('robust_nearest_comparable'));

  const slugs = new Set(first.intelligence.candidates.map((row) => row.slug));
  assert.equal(first.intelligence.candidates.filter((r) => r.watchlist_status === 'mandatory_official_watchlist').length, 40);
  for (const slug of snapshot.watchlist) assert.ok(slugs.has(slug), 'missing required watchlist slug ' + slug);
  for (let i = 0; i < first.intelligence.candidates.length; i++) {
    const row = first.intelligence.candidates[i];
    assert.ok(Number.isSafeInteger(row.estimated_token_valuation_usd) && row.estimated_token_valuation_usd > 0);
    assert.ok(row.estimated_token_valuation_usd <= 100_000_000_000_000);
    assert.ok(Number.isSafeInteger(row.valuation_range_usd.lower) && row.valuation_range_usd.lower > 0);
    assert.ok(Number.isSafeInteger(row.valuation_range_usd.upper) && row.valuation_range_usd.upper >= row.estimated_token_valuation_usd);
    assert.ok(row.valuation_range_usd.upper <= 100_000_000_000_000);
    if (i > 0) assert.ok(first.intelligence.candidates[i - 1].estimated_token_valuation_usd >= row.estimated_token_valuation_usd);
    if (i > 0 && first.intelligence.candidates[i - 1].estimated_token_valuation_usd === row.estimated_token_valuation_usd) {
      assert.ok(first.intelligence.candidates[i - 1].slug < row.slug, 'ties use ascending slug');
    }
    assert.equal(row.token_issuance_probability, null);
    assert.equal(row.airdrop_profit_estimate_usd, null);
    assert.equal(row.data_completeness.predictive_feature_fields, 5);
  }
  assert.ok(first.intelligence.candidates.some((r) => r.confidence_indicator.missing_core_features.length > 0));
  assert.ok(first.intelligence.candidates.every((r) => r.watchlist_status === 'mandatory_official_watchlist' || (r.token_evidence.mcap_usd === null && r.token_evidence.gecko_id === null && r.token_evidence.symbol === null)));

  for (const model of Object.values(first.validation.leave_one_out.metrics)) {
    for (const key of ['mae_log', 'median_absolute_log_error', 'rmse_log', 'spearman']) assert.ok(Number.isFinite(model[key]), key);
  }
  assert.ok(first.validation.repeated_grouped.repeats.length === 5);
  assert.equal(first.validation.leave_one_out.error_by_tvl_quintile.length, 5);
  assert.equal(first.validation.leave_one_out.error_by_target_mcap_tvl_quintile.length, 5);
  assert.ok(first.intelligence.candidates.some((r) => r.risk_indicators.includes('CHANGE_7D_EXTREME_GT_100_PERCENT')));

  for (const name of ['intelligence.json', 'model-validation.json', 'candidate-review.json', 'candidate-review.csv']) {
    assert.deepEqual(readFileSync(join(firstDir, name)), readFileSync(join(secondDir, name)), name + ' must be byte-identical across runs');
  }
});
