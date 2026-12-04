import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { bootDashboard } from '../test-support/dashboard-harness.mjs';
import { snapshotTokenStatus } from '../src/snapshot-audit.mjs';
import { fitModelB } from '../src/models.mjs';
import { discoveryEntries } from '../src/discovery.mjs';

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
    'data.js', 'snapshot-audit.json', 'dashboard/index.html', 'dashboard/app.js', 'dashboard/app.css', 'dashboard/research.js', 'dashboard/audit.js', 'dashboard/simulator.js', 'dashboard/z-data.js', 'dossier.json',
    'screenshots/01-board.png', 'screenshots/02-detail.png', 'screenshots/03-filtered.png',
    'farm-evidence.json', 'farm-coverage.json', 'farm-cost-audit.json',
    'candidate-screening.json', 'accepted-candidates.json', 'excluded-candidates.json', 'token-status-audit.json', 'ranking-changes.json',
  ];
  for (const file of files) assert.deepEqual(readFileSync(join(outputDirs[0], file)), readFileSync(join(outputDirs[1], file)), `${file} must be byte-identical`);

  const boardText = readFileSync(join(outputDirs[0], 'board.json'), 'utf8');
  const board = JSON.parse(boardText).rows;
  const sidecar = JSON.parse(readFileSync(join(outputDirs[0], 'dashboard-data.json'), 'utf8'));
  const dossier = JSON.parse(readFileSync(join(outputDirs[0], 'dossier.json'), 'utf8'));
  const selection = JSON.parse(readFileSync(join(outputDirs[0], 'candidate-selection.json'), 'utf8'));
  const farmEvidence = JSON.parse(readFileSync(join(outputDirs[0], 'farm-evidence.json'), 'utf8'));
  const farmCoverage = JSON.parse(readFileSync(join(outputDirs[0], 'farm-coverage.json'), 'utf8'));
  const farmCosts = JSON.parse(readFileSync(join(outputDirs[0], 'farm-cost-audit.json'), 'utf8'));
  const readDiscovery = (name) => JSON.parse(readFileSync(join(outputDirs[0], name + '.json'), 'utf8'));
  const accepted = readDiscovery('accepted-candidates').rows;
  const screened = readDiscovery('candidate-screening');
  const excluded = readDiscovery('excluded-candidates').rows;
  const currentStatus = readDiscovery('token-status-audit');
  const rankings = readDiscovery('ranking-changes');
  const discovered = new Set(accepted.map((row) => row.slug));
  const total = 100 + discovered.size;
  const policy = JSON.parse(readFileSync(join(repoRoot, 'data', 'selection-policy.json'), 'utf8'));
  const exclusionEvidence = JSON.parse(readFileSync(join(repoRoot, 'data', 'exclusion-evidence.json'), 'utf8')).protocols;
  const snapshot = JSON.parse(readFileSync(snapshotPath, 'utf8'));
  const candidates = new Map(JSON.parse(readFileSync(join(outputDirs[0], 'intelligence.json'), 'utf8')).candidates.map((row) => [row.slug, row]));
  const expectedFields = ['rank', 'slug', 'name', 'category', 'chains', 'tvl_usd', 'change_7d', 'mcap_usd', 'listed_at', 'gecko_id', 'symbol', 'token_status', 'age_days', 'implied_value_usd', 'model', 'farm_steps'];

  assert.equal(discovered.size, 6);
  assert.equal(board.length, total);
  assert.equal(new Set(board.map((row) => row.slug)).size, total);
  assert.deepEqual(board.map((row) => row.rank), Array.from({ length: total }, (_, index) => index + 1));
  assert.equal(board.filter((row) => snapshot.watchlist.includes(row.slug)).length, 40);
  assert.equal(board.filter((row) => !snapshot.watchlist.includes(row.slug)).length, 60 + discovered.size);
  assert.deepEqual(board[0] && Object.keys(board[0]), expectedFields);
  for (const row of board) {
    assert(snapshot.protocols.some((protocol) => protocol.slug === row.slug), `${row.slug} must be in the snapshot`);
    assert(Number.isSafeInteger(row.implied_value_usd) && row.implied_value_usd > 0 && row.implied_value_usd <= 100_000_000_000_000);
    assert.equal(row.token_status, 'pre-token');
    assert(row.farm_steps.length >= 3 && row.farm_steps.length <= 12);
    for (const step of row.farm_steps) assert(step.trim().length >= 20 && step.trim().length <= 600, `${row.slug} farm step length`);
  }
  for (let index = 1; index < board.length; index++) assert(board[index - 1].implied_value_usd >= board[index].implied_value_usd);
  assert(board[0].implied_value_usd > board.at(-1).implied_value_usd);
  assert.equal(selection.outsider_core_reviewed, 100);
  assert.equal(selection.outsider_selected, 60 + discovered.size);
  assert.equal(selection.outsider_excluded_by_policy, 40);
  assert.equal(selection.outsider_eligible_after_policy, 60 + discovered.size);
  assert.equal(selection.ambiguous_stage2_rows_held, 23);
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
  for (const file of ['index.html', 'app.js', 'app.css', 'research.js', 'audit.js', 'simulator.js']) {
    assert.deepEqual(readFileSync(join(outputDirs[0], 'dashboard', file)), readFileSync(join(repoRoot, 'dashboard', file)));
  }
  const generatedDataJs = Buffer.from(`window.TOKENSCOPE_DATA=${JSON.stringify(sidecar)};\n`);
  assert.deepEqual(readFileSync(join(outputDirs[0], 'data.js')), generatedDataJs);
  assert.deepEqual(readFileSync(join(outputDirs[0], 'dashboard', 'z-data.js')), generatedDataJs);
  assert(Buffer.byteLength(dossier.text, 'utf8') <= 65_536);
  for (const file of ['app.css', 'app.js', 'audit.js', 'index.html', 'research.js', 'simulator.js']) {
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
  const audit = JSON.parse(readFileSync(join(outputDirs[0], 'snapshot-audit.json'), 'utf8'));
  assert.deepEqual(audit, sidecar.audit);
  assert.equal(audit.total, 758);
  assert.equal(new Set(audit.rows.map((row) => row.slug)).size, 758);
  assert.equal(Object.values(audit.group_counts).reduce((sum, n) => sum + n, 0), 758);
  assert.deepEqual(audit.watchlist.map((row) => row.slug), snapshot.watchlist);
  assert.deepEqual(audit.missing_watchlist, []);
  const ranks = new Map(board.map((row) => [row.slug, row.rank]));
  const protocols = new Map(snapshot.protocols.map((row) => [row.slug, row]));
  for (const row of audit.rows) {
    assert.equal(row.rank, ranks.get(row.slug) ?? null);
    assert.equal(row.status, snapshotTokenStatus(protocols.get(row.slug)));
    if (row.rank !== null) assert.equal(row.status, 'no_token_recorded');
  }
  for (const { slug, board_rank } of audit.watchlist) assert.equal(board_rank, ranks.get(slug));
  assert.match(dashboard['kit-coverage'].textContent, /40\/40.*0 missing/);
  assert.equal(dashboard['kit-watchlist'].children.length, 40);
  const counts = audit.token_counts;
  assert(dashboard['token-summary'].textContent.includes(`${counts.recorded_market_cap} priced · ${counts.recorded_no_market_cap} unpriced · ${counts.uncertain_token_evidence} uncertain`));
  const study = dossier.text.match(/<ul id="study-results">([\s\S]+?)<\/ul>/)?.[1];
  const { loo, category_holdout: holdout } = sidecar.valuation.metrics;
  for (const value of [loo.mae_log, loo.spearman, holdout.unweighted_category_mean_mae_log]) {
    assert(study?.includes(value.toFixed(4)));
  }
  assert(dashboard['replay-metrics'].textContent.includes(`${total}/${total} browser recalculations`));
  assert.match(dashboard['replay-result'].textContent, /Exact match/);
  dashboard['audit-status'].value = 'all'; dashboard['audit-status'].dispatch('change');
  assert.equal(dashboard['audit-rows'].children.length, 758);
  const rankedValues = new Map(board.map((row) => [row.slug, row.implied_value_usd]));
  const model = dashboard.$model;
  for (const [slug, expected] of rankedValues) {
    assert.equal(model.calculate(protocols.get(slug), snapshot.as_of, sidecar.valuation.parameters).value, expected, slug);
  }
  const fitted = fitModelB(snapshot.protocols.filter((row) => row.mcap_usd > 0 && (row.gecko_id !== null || row.symbol !== null)), snapshot.as_of);
  const sparse = { ...protocols.get(board[0].slug), listed_at: null, change_7d: null, category: 'Unseen category', chains: [] };
  assert.equal(model.calculate(sparse, snapshot.as_of, sidecar.valuation.parameters).log, fitted.predict(sparse).log_value);
  assert.equal(dashboard.total.textContent, String(total));
  assert.equal(dashboard.rows.children.length, total);
  assert.equal(dashboard['top-chart'].children.length, 10);
  assert.equal(dashboard['top-name'].textContent, board[0].name);
  dashboard.watch.value = 'mandatory_watchlist'; dashboard.watch.dispatch('change');
  assert.equal(dashboard.rows.children.length, 40);
  dashboard.watch.value = 'screened_outsider'; dashboard.watch.dispatch('change');
  assert.equal(dashboard.rows.children.length, 60 + discovered.size);
  dashboard.reset.click();
  dashboard.search.value = sidecar.rows[0].slug; dashboard.search.dispatch('input');
  assert.equal(dashboard.rows.children.length, 1);
  dashboard.rows.children[0].children.at(-1).children[0].click();
  assert.equal(dashboard.detail.hidden, false);
  assert.match(dashboard.detail.textContent, new RegExp(sidecar.rows[0].name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
  assert.equal(sidecar.rows.every((row) => row.token_issuance_probability === null && row.airdrop_profit_estimate_usd === null), true);
  assert.equal(new Set(board.map((row) => JSON.stringify(row.farm_steps))).size, board.length);
  assert(new Set(board.map((row) => row.farm_steps.length)).size > 1);
  const digest = (value) => createHash('sha256').update(JSON.stringify(value)).digest('hex');
  const unchanged = board.filter((r) => !discovered.has(r.slug)).map(({ rank, farm_steps, ...row }) => row);
  assert.equal(digest(unchanged), '347183eb749bae0081d06e8f457ee323164476360e1ccb78c78af5c16243c759');
  const valuation = sidecar.rows.filter((row) => !discovered.has(row.slug))
    .map(({ slug, implied_value_usd, valuation_range_usd, valuation_drivers, model_confidence }) =>
      ({ slug, implied_value_usd, valuation_range_usd, valuation_drivers, model_confidence }));
  assert.equal(digest(valuation), 'f4c5b3a08119a3b33ea83f0ba6622eb5260e08019865fef653aeef8be8619b8c');
  assert.equal(digest(sidecar.valuation.parameters), 'c03526083040cbc66c6525097906ad1cb53d47fd01f4e12450b4909221614de4');
  assert.equal(digest(sidecar.valuation.validation), '91d4cea13b34ced25103d6b4cce29dc6d0dafabe26de12daa11c70baedc7f9ac');
  for (const row of sidecar.rows) {
    const plan = row.farm_plan;
    assert.equal(plan.hands_on_minutes, plan.steps.reduce((sum, step) => sum + step.minutes, 0));
    assert.deepEqual(row.farm_steps, plan.steps.map(({ title, text }) => `${title}: ${text}`));
    assert(plan.eligibility && plan.exit_conditions && plan.stop_conditions && plan.time_basis);
    assert.deepEqual(plan.source_references.slice(0, row.evidence.sources.length), row.evidence.sources);
    if (plan.readiness !== 'documented_path') {
      assert.equal(plan.capital_at_risk.amount, 0);
      assert.equal(plan.total_fees.amount, 0);
      assert(plan.steps.every((step) => step.phase === 'check'));
    } else {
      assert.equal(plan.total_fees.amount, null);
      assert(plan.steps.some((step) => step.phase === 'conditional'));
    }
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
  assert.equal(sidecar.rows.find((row) => row.slug === 'nonce-capital').evidence.quality, 'B');
  assert.deepEqual(farmEvidence.rows.map((row) => row.slug), board.map((row) => row.slug));
  assert.deepEqual(farmCosts.rows.map((row) => row.slug), board.map((row) => row.slug));
  assert.equal(farmCoverage.all.protocols, total);
  assert.equal(farmCoverage.watchlist.protocols, 40);
  assert.equal(farmCoverage.top_twenty.protocols, 20);
  assert.equal(farmCoverage.all.rechecked_directly, farmEvidence.rows.filter((row) => row.checked_at).length);
  assert(farmCoverage.watchlist.rechecked_directly >= 35);
  assert(farmEvidence.rows.every((row) => row.checked_sources.every((url) =>
    row.source_references.includes(url) && new URL(url).protocol === 'https:')));
  for (const row of sidecar.rows) {
    const plan = row.farm_plan;
    assert.equal(plan.steps[0].stage, 'prepare');
    assert.equal(plan.steps.at(-1).stage, 'exit');
    for (const step of plan.steps) {
      assert(step.product && step.prerequisites && step.risk && step.exit_condition);
      assert(step.capital_scenario && step.capital_at_risk && step.gas.status && step.other_fees.status);
      assert.equal(step.evidence_status, plan.evidence_status);
      assert(step.evidence_references.every((url) => plan.source_references.includes(url)));
    }
  }
  assert(farmCosts.counts.steps_with_verified_cost > 0);
  assert(farmCosts.counts.steps_with_estimated_cost > 0);
  assert.equal(screened.screened, 658);
  assert.equal(screened.rows.length, accepted.length + excluded.length);
  assert.equal(new Set(screened.rows.map((row) => row.slug)).size, screened.screened);
  assert.equal(currentStatus.rows.length, 758);
  assert.equal(rankings.rows.filter((row) => row.prior_rank !== null).length, 100);
  assert.deepEqual(rankings.top_10.entered, ['sentora-curator']);
  assert.deepEqual(rankings.top_20.entered, ['sentora-curator']);
  for (const row of accepted) {
    assert.equal(row.snapshot_token_status, 'no_token_recorded');
    assert.equal(row.rank, ranks.get(row.slug));
    assert(row.sources.length > 1 && row.reviewed_at);
    const plan = sidecar.rows.find((r) => r.slug === row.slug).farm_plan;
    assert.equal(plan.evidence_status, 'workflow_rechecked');
    assert.equal(plan.total_fees.amount, null);
    assert(row.held_family_slugs.every((slug) => !ranks.has(slug)));
  }
  assert(excluded.every((row) => !ranks.has(row.slug)));
  assert.equal(currentStatus.rows.find((row) => row.slug === 'decibel').current_status, 'named_dcbl_in_official_terms_issuance_unconfirmed');
  assert(statSync(join(outputDirs[0], 'board.json')).size <= 8 * 1024 * 1024);
});

test('documented fee examples separate principal, gas, fees and unknowns', async () => {
  const { buildFarmPlan } = await import('../src/farm-plan.mjs');
  const research = JSON.parse(readFileSync(join(repoRoot, 'data', 'protocol-research.json'), 'utf8')).protocols;
  const make = (slug) => buildFarmPlan({ slug, name: slug, category: 'Dexs', chains: ['Solana'] }, research[slug] ?? {});
  const byreal = make('byreal');
  assert.equal(byreal.capital.amount, 100);
  assert.equal(byreal.capital_at_risk.amount, 100);
  assert.deepEqual([byreal.gas.min, byreal.gas.max, byreal.gas.unit], [0.00002, 0.00004, 'SOL']);
  assert.match(byreal.other_fees.basis, /refundable/);
  assert.equal(byreal.total_fees.amount, null);
  assert.equal(byreal.minimum.status, 'unknown');
  assert.equal(byreal.gas.status, 'estimated');
  assert(byreal.cost_evidence.some((fee) => fee.status === 'verified' && fee.label.includes('Tick')));
  assert.equal(byreal.steps.filter((step) => step.cost_evidence.length).length, 1);
  assert.equal(byreal.steps.at(-1).gas.status, 'unknown');
  const symbiotic = make('symbiotic');
  assert.match(symbiotic.steps.at(-1).holding_or_lock, /vault epochs/);
  assert.equal(symbiotic.capital.amount, null);
  const axis = make('axis');
  assert.equal(axis.evidence_status, 'scope_rechecked');
  assert.equal(axis.readiness, 'conditional_review');
  assert.match(axis.holding_period, /seven-day/);
  const nuva = make('nuva');
  assert.deepEqual([nuva.minimum.amount, nuva.minimum.unit, nuva.minimum.status], [1, 'USDC', 'verified']);
  assert(nuva.source_review.checked_sources.includes(nuva.minimum.source));
  assert.equal(nuva.recoverable_capital.amount, null);
  const unpublished = make('unknown-project');
  assert.equal(unpublished.readiness, 'research_required');
  assert.deepEqual(unpublished.source_references, []);
  assert.equal(unpublished.capital.amount, 0);
  assert.match(unpublished.holding_period, /read-only/);
});

test('discovery rejects a positively identified token and two promotions from one family', () => {
  const { reviews } = JSON.parse(readFileSync(join(repoRoot, 'data', 'protocol-discovery.json'), 'utf8'));
  const slugs = ['sentora-curator', 'pangolins'];
  const prototypes = slugs.map((slug) => ({ slug, mcap_usd: null, gecko_id: null, symbol: null }));
  const candidateReview = { rows: slugs.map((slug) => ({ slug, official_rule_signals: [] })) };
  const run = (protocols, direct) => discoveryEntries({ protocols }, { reviewed_at: '2026-12-04', reviews: direct }, [], candidateReview);
  const original = Object.fromEntries(slugs.map((slug) => [slug, reviews[slug]]));
  assert.equal(run(prototypes, original).length, 2);
  assert.throws(() => run([{ ...prototypes[0], gecko_id: 'token' }, prototypes[1]], original), /eligibility/);
  assert.throws(() => run(prototypes, {
    ...original, 'pangolins': { ...original.pangolins, family: original['sentora-curator'].family },
  }), /eligibility/);
});

test('token status separates priced, identified without price, absent and conflicting records', () => {
  const classify = (mcap_usd, gecko_id, symbol) => snapshotTokenStatus({ mcap_usd, gecko_id, symbol });
  assert.equal(classify(10, null, 'ABC'), 'recorded_market_cap');
  assert.equal(classify(null, 'example', null), 'recorded_no_market_cap');
  assert.equal(classify(null, null, null), 'no_token_recorded');
  for (const fields of [[10, null, null], [null, null, 'ABC'], [0, 'example', 'ABC'], [-1, 'example', 'ABC']]) {
    assert.equal(classify(...fields), 'uncertain_token_evidence');
  }
});
