import test from 'node:test';
import assert from 'node:assert/strict';
import { fitModelB } from '../src/models.mjs';
import { fitPanel, IDS, MODEL_B } from '../scripts/stage7a-models.mjs';
import { calibrate, features, validatePanel } from '../scripts/stage7a-validation.mjs';

const asOf = '2026-11-14';
const protocols = Array.from({ length: 60 }, (_, i) => ({
  slug: `protocol-${i}`, category: `category-${i % 10}`, chains: i % 5 ? ['a'] : ['a', 'b'],
  tvl_usd: 5_000_000 + i * 2_000_000, mcap_usd: 1_000_000 + i * 1_000_000 + (i % 8) * 700_000,
  change_7d: i % 7 ? i / 10 : null, listed_at: i % 9 ? '2024-05-01' : null,
}));

test('research models score a label-free observation and preserve exact Model B output', () => {
  const [held, ...train] = protocols;
  const input = features(held);
  assert(!Object.hasOwn(input, 'mcap_usd'));
  const predict = fitPanel(train, asOf);
  const scored = predict(input);
  assert.deepEqual(Object.keys(scored), IDS);
  assert(Object.values(scored).every(Number.isFinite));
  assert.equal(scored[MODEL_B], fitModelB(train, asOf).predict(input).log_value);
  assert.deepEqual(predict({ ...input, mcap_usd: 1e14 }), scored);
});

test('nested research folds hold categories out, preserve every label and calibrate on training only', () => {
  const groups = new Map(protocols.map(({ slug, category }) => [slug, category]));
  const result = validatePanel(protocols, protocols.slice(0, 3), asOf);
  const checkCoverage = (rows) => assert.deepEqual(rows.map((r) => r.slug).sort(), [...groups.keys()].sort());
  checkCoverage(result.loo);
  checkCoverage(result.loco);
  assert(result.loco.every((r) => r.training_category_count === 0));
  for (const repeat of result.grouped) {
    checkCoverage(repeat.flatMap((f) => f.rows));
    for (const { train_slugs, rows } of repeat) {
      const seen = new Set(train_slugs.map((slug) => groups.get(slug)));
      assert(rows.every((r) => !seen.has(r.category) && r.training_category_count === 0));
    }
  }
  const changedHoldout = new Set(result.grouped[0][0].rows.map((r) => r.slug));
  const changed = protocols.map((r) => changedHoldout.has(r.slug) ? { ...r, mcap_usd: r.mcap_usd * 100 } : r);
  const repeat = validatePanel(changed, protocols.slice(0, 3), asOf);
  for (const [i, updated] of repeat.grouped[0][0].rows.entries()) {
    const original = result.grouped[0][0].rows[i];
    assert.notEqual(original.actual_log_mcap, updated.actual_log_mcap);
    assert.deepEqual(original.calibration, updated.calibration);
    assert.deepEqual(original.predicted_log_mcap, updated.predicted_log_mcap);
  }
  assert.equal(repeat.grouped[0][0].chosen, result.grouped[0][0].chosen);
});

test('signed calibration shifts toward underestimation while symmetric calibration uses absolute errors', () => {
  const rows = [1, 2, 3, 4, 5].map((error) => ({
    tvl_usd: 6_000_000, actual_log_mcap: 10 + error, predicted_log_mcap: { [MODEL_B]: 10 },
  }));
  const calibration = calibrate(rows, MODEL_B);
  const middle = calibration(rows[0])[0];
  assert.equal(middle.level, 0.5);
  assert.deepEqual(middle.symmetric, [-3, 3]);
  assert.deepEqual(middle.signed_equal_tail, [2, 4]);
  assert.deepEqual(middle.tvl_banded, [-3, 3]);
});
