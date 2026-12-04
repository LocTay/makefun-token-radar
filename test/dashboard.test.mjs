import test from 'node:test';
import assert from 'node:assert/strict';
import { buildFarmPlan } from '../src/farm-plan.mjs';
import { bootDashboard, bootResearch } from '../test-support/dashboard-harness.mjs';

function find(root, predicate) {
  if (predicate(root)) return root;
  return root.children.map((child) => find(child, predicate)).find(Boolean);
}

function protocol(rank, slug, name, category, chains, tvl, value, watchlist = false) {
  return {
    rank, slug, name, category, chains, tvl_usd: tvl, implied_value_usd: value,
    change_7d: 2.5, watchlist_status: watchlist ? 'mandatory_watchlist' : 'screened_outsider',
    valuation_range_usd: { lower: Math.floor(value / 2), upper: value * 2 },
    valuation_drivers: [{ driver: 'log_TVL', log_contribution: 1.2 }],
    comparable_protocols: { slugs: ['peer-one'] },
    farm_steps: ['Read official docs and confirm the deployment.', 'Review fees, eligibility and contract risks.', 'Check the withdrawal path before any use.'],
    evidence: {
      quality: 'A', protocol_identity: `${name} official product`, verification_date: '2026-11-14',
      token_metadata_status: 'No token metadata in snapshot.', data_limitations: ['Snapshot only.'],
      risks: ['Contract risk'], sources: ['https://example.invalid/docs'],
    },
  };
}

const fixture = {
  filters: { categories: ['Lending', 'DEXs'], chains: ['Ethereum', 'Base', 'Solana'] },
  rows: [
    protocol(1, 'alpha', 'Alpha', 'Lending', ['Ethereum'], 100, 1000, true),
    protocol(2, 'beta', 'Beta', 'DEXs', ['Base', 'Solana'], 300, 600),
    protocol(3, 'gamma', 'Gamma', 'DEXs', ['Ethereum'], 500, 200),
    protocol(4, 'unsafe-name', '<img src=x onerror=alert(1)>', 'Lending', ['Base'], 50, 100),
  ],
};

test('dashboard loads, filters, sorts, and resets rendered protocol rows', () => {
  const ui = bootDashboard(fixture);
  assert.equal(ui.total.textContent, '4');
  assert.equal(ui['top-name'].textContent, 'Alpha');
  assert.equal(ui.rows.children.length, 4);
  assert.equal(ui['top-chart'].children.length, 4);
  assert.deepEqual(ui.category.children.map((option) => option.textContent), ['Lending', 'DEXs']);

  ui.search.value = 'solana'; ui.search.dispatch('input');
  assert.deepEqual(ui.rows.children.map((row) => row.children[1].children[0].textContent), ['Beta']);
  ui.category.value = 'Lending'; ui.category.dispatch('change');
  assert.equal(ui.rows.children.length, 0);
  assert.equal(ui.empty.hidden, false);
  assert.equal(ui.shown.textContent, '0 protocols');

  ui.reset.click();
  assert.equal(ui.rows.children.length, 4);
  assert.equal(ui.empty.hidden, true);
  assert.equal(ui.sort.value, 'rank');

  ui.sort.value = 'name'; ui.sort.dispatch('change');
  assert.deepEqual(ui.rows.children.map((row) => row.children[1].children[0].textContent), ['<img src=x onerror=alert(1)>', 'Alpha', 'Beta', 'Gamma']);
  ui.sort.value = 'tvl'; ui.sort.dispatch('change');
  assert.deepEqual(ui.rows.children.map((row) => row.children[1].children[0].textContent), ['Gamma', 'Beta', 'Alpha', '<img src=x onerror=alert(1)>']);
});

test('dashboard renders a protocol dossier and closes it when filters exclude the row', () => {
  const ui = bootDashboard(fixture);
  const beta = ui.rows.children.find((row) => row.children[1].children[0].textContent === 'Beta');
  beta.children.at(-1).children[0].click();

  assert.equal(ui.detail.hidden, false);
  assert.match(ui.detail.textContent, /Beta/);
  assert.match(ui.detail.textContent, /600/);
  assert.match(ui.detail.textContent, /Contract risk/);
  assert.match(ui.detail.textContent, /example\.invalid\/docs/);
  assert.match(ui.detail.textContent, /withdrawal path/);

  ui.category.value = 'Lending'; ui.category.dispatch('change');
  assert.equal(ui.detail.hidden, true);
  assert.equal(ui.rows.children.length, 2);
});

test('numeric filters are inclusive, intersect with evidence and reject inverted or invalid bounds', () => {
  const core = bootResearch();
  const data = structuredClone(fixture);
  data.rows[1].evidence.quality = 'B';
  const before = structuredClone(data);
  const match = core.explore(data.rows, { valueMin: '200', valueMax: '600', tvlMin: '300', tvlMax: '500', evidence: 'partial' });
  assert.deepEqual(Array.from(match.rows, (row) => row.slug), ['beta']);
  for (const filters of [{ valueMin: '601', valueMax: '600' }, { tvlMin: '-1' }, { tvlMax: 'Infinity' }, { valueMax: 'garbage' }]) {
    const result = core.explore(data.rows, filters);
    assert(result.error.length > 0);
    assert.equal(result.rows.length, 0);
  }
  assert.equal(core.explore(data.rows, { valueMin: '0' }).rows.length, 4);
  assert.deepEqual(data, before);
});

test('growth sorting retains missing values at the end and statistics count each chain once per protocol', () => {
  const core = bootResearch();
  const data = structuredClone(fixture);
  data.rows[0].change_7d = null;
  data.rows[1].change_7d = -7;
  data.rows[2].change_7d = 0;
  data.rows[1].chains.push('Base');
  assert.deepEqual(Array.from(core.explore(data.rows, { sort: 'growth' }).rows, (row) => row.slug), ['unsafe-name', 'gamma', 'beta', 'alpha']);
  const stats = core.summarize(data.rows);
  assert.equal(stats.medianValue, 400);
  assert.equal(stats.categories.find((group) => group.name === 'DEXs').count, 2);
  assert.equal(stats.chains.find((group) => group.name === 'Base').count, 2);
  assert.equal(stats.chains.reduce((sum, group) => sum + group.count, 0), 5);
  assert.equal(core.summarize([]).medianValue, null);
});

test('comparison caps selection at three, persists through filtering and renders the selected values', () => {
  const ui = bootDashboard(fixture);
  const choose = (index, checked) => {
    const checkbox = ui.rows.children[index].children[6].children[0];
    checkbox.checked = checked; checkbox.dispatch('change');
  };
  choose(0, true); choose(1, true); choose(2, true);
  assert.equal(ui.$document.activeElement, ui.rows.children[2].children[6].children[0]);
  assert.equal(ui['compare-count'].textContent, '3 / 3 selected');
  assert.equal(ui.rows.children[3].children[6].children[0].disabled, true);
  choose(3, true);
  assert.equal(ui['compare-count'].textContent, '3 / 3 selected');
  assert.match(ui['selection-status'].textContent, /up to 3/);
  ui['compare-open'].click();
  assert.equal(ui.comparison.hidden, false);
  assert.match(ui['comparison-content'].textContent, /Alpha/);
  assert.match(ui['comparison-content'].textContent, /\$1,000/);
  assert.match(ui['comparison-content'].textContent, /Contract risk/);
  assert.match(ui['comparison-content'].textContent, /peer-one/);
  ui.search.value = 'no match'; ui.search.dispatch('input');
  assert.equal(ui['compare-count'].textContent, '3 / 3 selected');
  assert.match(ui['selection-status'].textContent, /3 selected protocol/);
  ui['selection-chips'].children[0].click();
  assert.equal(ui['compare-count'].textContent, '2 / 3 selected');
  assert.doesNotMatch(ui['comparison-content'].textContent, /Alpha/);
  ui['compare-clear'].click();
  assert.equal(ui['compare-open'].disabled, true);
  assert.match(ui['comparison-content'].textContent, /at least two/);
});

test('shared log scale preserves endpoints and includes missingness contributions without changing source data', () => {
  const core = bootResearch();
  const rows = structuredClone(fixture.rows);
  const before = structuredClone(rows);
  const axis = core.rangeAxis(rows);
  assert.equal(core.rangePosition(10 ** axis.min, axis), 0);
  assert.equal(core.rangePosition(10 ** axis.max, axis), 100);
  assert.equal(core.rangePosition(10 ** ((axis.min + axis.max) / 2), axis), 50);
  assert.equal(core.rangePosition(null, axis), null);
  assert(rows.every((row) => core.rangePosition(row.valuation_range_usd.lower, axis) < core.rangePosition(row.valuation_range_usd.upper, axis)));
  const drivers = core.driverRows({ valuation_drivers: [
    { driver: 'protocol_age', log_contribution: -0.2, missing_indicator_effect: 0.04 },
    { driver: 'model_intercept', log_contribution: 12 },
  ] });
  assert.equal(drivers.length, 2);
  assert.equal(drivers[1].value, 0.04);
  assert.deepEqual(rows, before);
});

test('CSV exports the current filtered set with exact raw values, escaped cells and safe spreadsheet text', async () => {
  const data = structuredClone(fixture);
  data.rows[1].name = ' =HYPERLINK("unsafe")\nquoted, name';
  const core = bootResearch();
  const csv = core.csv([data.rows[1]], '2026-11-14');
  assert.match(csv, /"' =HYPERLINK\(""unsafe""\)/);
  assert.match(csv, /"300","2.5","600","300","1200"/);
  const ui = bootDashboard(data);
  ui.chain.value = 'Solana'; ui.chain.dispatch('change');
  ui.export.click();
  assert.equal(ui.$downloads.length, 1);
  const downloaded = await ui.$downloads[0].text();
  assert.match(downloaded, /"beta"/);
  assert.doesNotMatch(downloaded, /"alpha"/);
  ui['value-min'].value = '900'; ui['value-max'].value = '800'; ui['value-max'].dispatch('input');
  assert.equal(ui.export.disabled, true);
  assert.equal(ui['filter-error'].hidden, false);
  ui.export.click();
  assert.equal(ui.$downloads.length, 1);
});

test('roadmaps distinguish reviewed sources from live verification and Escape returns to the opener', () => {
  const data = structuredClone(fixture);
  const evidence = { verification_status: 'verified', farm_plan_status: 'plan_from_official_docs', sources: ['https://example.invalid/docs'] };
  data.rows[0].farm_plan = buildFarmPlan(data.rows[0], evidence);
  data.rows[1].farm_plan = buildFarmPlan(data.rows[1], {});
  const ui = bootDashboard(data);
  const opener = ui.rows.children[0].children.at(-1).children[0];
  opener.click();
  assert.match(ui.detail.textContent, /Documented path/);
  assert.match(ui.detail.textContent, /Estimated gasUnknown/);
  assert.match(ui.detail.textContent, /Conditional preview/);
  assert.match(ui.detail.textContent, /Keep principal, fees and any refundable reserve separate/);
  const timeline = find(ui.detail, (element) => element.className === 'timeline');
  const sourceLink = timeline.children[0].querySelector('a');
  const reference = find(ui.detail, (element) => '#' + element.id === sourceLink.href);
  assert.equal(reference.textContent, evidence.sources[0]);
  assert.match(ui.detail.textContent, /Implied MCAP \$1,000.*range \$500–\$2,000.*TVL scale 1\.200/);
  assert.match(ui.detail.textContent, /not causal impacts/);
  ui.$document.dispatch('keydown', { key: 'Escape' });
  assert.equal(ui.detail.hidden, true);
  assert.equal(ui.$document.activeElement, opener);
  ui.rows.children[1].children.at(-1).children[0].click();
  assert.match(ui.detail.textContent, /Research required/);
  assert.match(ui.detail.textContent, /Read-only fees0 USD/);
  ui.farm.value = 'documented_path'; ui.farm.dispatch('change');
  assert.equal(ui.detail.hidden, true);
  assert.equal(ui.rows.children.length, 1);
  assert.match(ui.rows.textContent, /Alpha/);
});

test('farm simulator reconciles net, break-even, no-airdrop and marginal changes', () => {
  const { calculate, variants, sensitivity, parse, assess } = bootDashboard(fixture).$sim;
  const input = { capital: 100, days: 365, gas: 2, bridge: 3, trade: 5, minutes: 30, rate: 10, reward: 40, loss: 5 };
  const result = calculate(input);
  assert.deepEqual({ ...result }, { costs: 10, opportunity: 10, lost: 5, breakEven: 25, net: 15, noAirdrop: -25, hourly: 30, onCapital: 15 });
  assert.equal(calculate({ ...input, reward: 0 }).net, result.noAirdrop);
  assert.equal(calculate({ ...input, reward: result.breakEven }).net, 0);
  const cases = variants(input);
  assert.deepEqual(Array.from(cases, ([label, row]) => [label, row.net]), [['Conservative', -10], ['Base', 15], ['Optimistic', 40]]);
  assert.equal(variants({ ...input, loss: 90 })[0][1].lost, 100);
  assert.deepEqual(Array.from(sensitivity(input), (row) => Array.from(row)), [
    ['Capital', 18.75, 15, 11.25], ['Direct fees', 17.5, 15, 12.5], ['Reward', 5, 15, 25],
  ]);
  assert.equal(calculate({ ...input, minutes: 0 }).hourly, null);
  assert.equal(calculate({ ...input, capital: 0 }).onCapital, null);
  assert.deepEqual(Array.from(parse({ ...input, gas: '', loss: 101, days: -1 }).missing), ['Holding (days)', 'Gas (USD)', 'Principal loss (%)']);
  assert.equal(parse({ ...input, gas: '0' }).valid.gas, 0);
  assert.equal(assess('documented_path'), 'Insufficient evidence');
  assert.equal(assess('conditional_review', result), 'Insufficient evidence');
  assert.equal(assess('research_required', result), 'Research required');
  assert.equal(assess('documented_path', result), 'Positive scenario');
  assert.equal(assess('documented_path', calculate({ ...input, reward: 0 })), 'Below break-even');
});

test('simulator preserves protocol inputs, updates live and resets unknown fees to blank', () => {
  const data = structuredClone(fixture);
  for (const row of data.rows.slice(0, 2)) row.farm_plan = buildFarmPlan(row, { evidence_quality: 'A', farm_plan_status: 'plan_from_official_docs', sources: ['https://example.invalid/docs'] });
  data.rows[0].slug = 'byreal';
  data.rows[0].farm_plan = buildFarmPlan(data.rows[0], {});
  const ui = bootDashboard(data);
  const byId = (id) => find(ui.detail, (el) => el.id === id);
  const byText = (term) => find(ui.detail, (el) => el.tagName === 'BUTTON' && el.textContent === term);
  const open = (index) => ui.rows.children[index].children.at(-1).children[0].click();
  open(0);
  assert.equal(byId('sim-gas').value, '');
  assert.match(byId('sim-output').textContent, /Insufficient evidence/);
  const capitalChoice = find(ui.detail, (el) => el.attributes['aria-label'] === 'Farm Plan capital scenario');
  capitalChoice.value = '1';
  byText('Use Farm Plan').click();
  assert.equal(byId('sim-capital').value, 500);
  assert.equal(byId('sim-minutes').value, data.rows[0].farm_plan.hands_on_minutes);
  for (const key of ['gas', 'bridge', 'trade', 'reward', 'days']) assert.equal(byId('sim-' + key).value, '');
  byId('sim-gas').value = '7';
  byText('Use Farm Plan').click();
  assert.equal(byId('sim-gas').value, '7');
  byText('Load illustration').click();
  assert.match(byId('sim-output').textContent, /Positive scenario/);
  const reward = byId('sim-reward'); reward.value = '0'; reward.dispatch('input');
  assert.match(byId('sim-output').textContent, /Below break-even/);
  open(1); assert.equal(byId('sim-reward').value, '');
  open(0); assert.equal(byId('sim-reward').value, '0');
  byText('Reset Scenario').click();
  assert.equal(byId('sim-gas').value, '');
  assert.doesNotMatch(byId('sim-output').textContent, /\$0\.00/);
});
