import test from 'node:test';
import assert from 'node:assert/strict';
import { bootDashboard } from '../test-support/dashboard-harness.mjs';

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
