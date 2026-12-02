import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { bootDashboard } from '../test-support/dashboard-harness.mjs';

const repoRoot = dirname(dirname(fileURLToPath(import.meta.url)));
const mainPath = join(repoRoot, 'main.ts');
const networkGuardPath = pathToFileURL(join(repoRoot, 'scripts', 'offline-network-guard.mjs')).href;

test('official board is schema-shaped, complete, sorted, offline and byte-reproducible', (t) => {
  const snapshotPath = process.env.MAKEFUN_SNAPSHOT;
  if (!snapshotPath) {
    t.skip('Set MAKEFUN_SNAPSHOT to the Kit snapshot path for the full-data integration test.');
    return;
  }
  const tempRoot = mkdtempSync(join(tmpdir(), 'tokenscope-stage3a-'));
  const outputDirs = [join(tempRoot, 'first'), join(tempRoot, 'second')];
  for (const outputDir of outputDirs) {
    execFileSync(process.execPath, [
      '--import', networkGuardPath,
      mainPath, '--input', snapshotPath, '--output', outputDir,
    ], {
      cwd: repoRoot,
      stdio: 'pipe',
      env: { ...process.env, MAKEFUN_OFFLINE: '1' },
      timeout: 120_000,
    });
  }
  const files = [
    'board.json', 'dashboard-data.json', 'candidate-selection.json', 'intelligence.json', 'model-validation.json', 'candidate-review.json',
    'data.js', 'dashboard/index.html', 'dashboard/app.js', 'dashboard/app.css', 'dashboard/research.js', 'dashboard/z-data.js', 'dossier.json',
    'screenshots/01-board.png', 'screenshots/02-detail.png', 'screenshots/03-filtered.png',
  ];
  for (const file of files) assert.deepEqual(readFileSync(join(outputDirs[0], file)), readFileSync(join(outputDirs[1], file)), `${file} must be byte-identical`);

  const boardText = readFileSync(join(outputDirs[0], 'board.json'), 'utf8');
  const board = JSON.parse(boardText).rows;
  const sidecar = JSON.parse(readFileSync(join(outputDirs[0], 'dashboard-data.json'), 'utf8'));
  const dossier = JSON.parse(readFileSync(join(outputDirs[0], 'dossier.json'), 'utf8'));
  const selection = JSON.parse(readFileSync(join(outputDirs[0], 'candidate-selection.json'), 'utf8'));
  const policy = JSON.parse(readFileSync(join(repoRoot, 'data', 'selection-policy.json'), 'utf8'));
  const exclusionEvidence = JSON.parse(readFileSync(join(repoRoot, 'data', 'exclusion-evidence.json'), 'utf8')).protocols;
  const snapshot = JSON.parse(readFileSync(snapshotPath, 'utf8'));
  const candidates = new Map(JSON.parse(readFileSync(join(outputDirs[0], 'intelligence.json'), 'utf8')).candidates.map((row) => [row.slug, row]));
  const expectedFields = ['rank', 'slug', 'name', 'category', 'chains', 'tvl_usd', 'change_7d', 'mcap_usd', 'listed_at', 'gecko_id', 'symbol', 'token_status', 'age_days', 'implied_value_usd', 'model', 'farm_steps'];

  assert.equal(board.length, 100);
  assert.equal(new Set(board.map((row) => row.slug)).size, 100);
  assert.deepEqual(board.map((row) => row.rank), Array.from({ length: 100 }, (_, index) => index + 1));
  assert.equal(board.filter((row) => snapshot.watchlist.includes(row.slug)).length, 40);
  assert.equal(board.filter((row) => !snapshot.watchlist.includes(row.slug)).length, 60);
  assert.deepEqual(board[0] && Object.keys(board[0]), expectedFields);
  for (const row of board) {
    assert(snapshot.protocols.some((protocol) => protocol.slug === row.slug), `${row.slug} must be in the snapshot`);
    assert(Number.isSafeInteger(row.implied_value_usd) && row.implied_value_usd > 0 && row.implied_value_usd <= 100_000_000_000_000);
    assert.equal(row.token_status, 'pre-token');
    assert.equal(row.farm_steps.length, 3);
    for (const step of row.farm_steps) assert(step.trim().length >= 20 && step.trim().length <= 600, `${row.slug} farm step length`);
  }
  for (let index = 1; index < board.length; index++) assert(board[index - 1].implied_value_usd >= board[index].implied_value_usd);
  assert(board[0].implied_value_usd > board.at(-1).implied_value_usd);
  assert.equal(selection.outsider_core_reviewed, 100);
  assert.equal(selection.outsider_selected, 60);
  assert.equal(selection.outsider_excluded_by_policy, 42);
  assert.equal(selection.outsider_eligible_after_policy, 60);
  assert.equal(selection.ambiguous_stage2_rows_held, 25);
  assert.deepEqual(selection.promoted_ambiguous_outsiders.map((row) => row.slug), ['exponent-yield-exchange', 'felix-cdp']);
  assert.equal(selection.outsider_decisions.find((row) => row.slug === 'monarq').decision, 'excluded_after_evidence_review');
  assert.equal(policy.exclusions.length, 42);
  assert.deepEqual(Object.keys(exclusionEvidence).sort(), policy.exclusions.map((row) => row.slug).sort());
  assert.equal(Object.values(exclusionEvidence).filter((row) => row.status === 'unverified').length, 7);
  assert.equal(Object.values(exclusionEvidence).every((row) => ['verified', 'partial', 'unverified'].includes(row.status)), true);
  assert.equal(selection.mandatory_watchlist_count, 40);
  assert.equal(sidecar.valuation.model, 'robust_log_linear_ridge');
  assert.equal(sidecar.rows.length, board.length);
  assert.equal(dossier.schema, 'makefun/dossier/v1');
  assert.deepEqual(dossier.images.map((image) => image.name), ['01-board.png', '02-detail.png', '03-filtered.png']);
  for (const file of ['index.html', 'app.js', 'app.css', 'research.js']) {
    assert.deepEqual(readFileSync(join(outputDirs[0], 'dashboard', file)), readFileSync(join(repoRoot, 'dashboard', file)));
  }
  const generatedDataJs = Buffer.from(`window.TOKENSCOPE_DATA=${JSON.stringify(sidecar)};\n`);
  assert.deepEqual(readFileSync(join(outputDirs[0], 'data.js')), generatedDataJs);
  assert.deepEqual(readFileSync(join(outputDirs[0], 'dashboard', 'z-data.js')), generatedDataJs);
  for (const file of ['app.css', 'app.js', 'index.html', 'research.js']) {
    assert(dossier.text.includes(readFileSync(join(repoRoot, 'dashboard', file), 'utf8')), `${file} must fit whole in the dossier text`);
  }
  for (const image of dossier.images) {
    const bytes = Buffer.from(image.base64, 'base64');
    assert.deepEqual(bytes, readFileSync(join(repoRoot, 'screenshots', image.name)));
    assert(bytes.length <= 512 * 1024);
    assert.equal(bytes.subarray(1, 4).toString(), 'PNG');
    const dimensions = [bytes.readUInt32BE(16), bytes.readUInt32BE(20)];
    assert(Math.max(...dimensions) <= 1440 && Math.min(...dimensions) >= 800);
  }
  assert(statSync(join(outputDirs[0], 'dossier.json')).size <= 1.5 * 1024 * 1024);
  const dashboard = bootDashboard(sidecar);
  assert.equal(dashboard.total.textContent, '100');
  assert.equal(dashboard.rows.children.length, 100);
  assert.equal(dashboard['top-chart'].children.length, 10);
  assert.equal(dashboard['top-name'].textContent, board[0].name);
  dashboard.watch.value = 'mandatory_watchlist'; dashboard.watch.dispatch('change');
  assert.equal(dashboard.rows.children.length, 40);
  dashboard.watch.value = 'screened_outsider'; dashboard.watch.dispatch('change');
  assert.equal(dashboard.rows.children.length, 60);
  dashboard.reset.click();
  dashboard.search.value = sidecar.rows[0].slug; dashboard.search.dispatch('input');
  assert.equal(dashboard.rows.children.length, 1);
  dashboard.rows.children[0].children.at(-1).children[0].click();
  assert.equal(dashboard.detail.hidden, false);
  assert.match(dashboard.detail.textContent, new RegExp(sidecar.rows[0].name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
  assert.equal(sidecar.rows.every((row) => row.token_issuance_probability === null && row.airdrop_profit_estimate_usd === null), true);
  assert.equal(new Set(board.map((row) => JSON.stringify(row.farm_steps))).size, board.length);
  for (const row of sidecar.rows) {
    assert.equal(Array.isArray(row.evidence.sources), true);
    assert.equal(Array.isArray(row.evidence.risks), true);
    assert.equal(typeof row.evidence.protocol_identity, 'string');
    assert.equal(typeof row.evidence.token_metadata_status, 'string');
    assert.equal(row.evidence.post_snapshot_facts_used_in_valuation, false);
    const candidate = candidates.get(row.slug);
    assert.deepEqual(row.valuation_range_usd, candidate.valuation_range_usd);
    assert.deepEqual(row.valuation_drivers, candidate.valuation_drivers);
    assert.deepEqual(row.comparable_protocols.slugs, candidate.comparable_protocols.slugs);
    for (const peer of row.comparable_protocols.details) {
      const original = snapshot.protocols.find((protocol) => protocol.slug === peer.slug);
      assert.equal(peer.category, row.category);
      assert.equal(peer.tvl_usd, original.tvl_usd);
      assert.equal(peer.mcap_usd, original.mcap_usd);
      assert(peer.mcap_usd > 0);
    }
  }
  assert.equal(sidecar.rows.find((row) => row.slug === 'nonce-capital').evidence.quality, 'C');
  assert(statSync(join(outputDirs[0], 'board.json')).size <= 8 * 1024 * 1024);
});
