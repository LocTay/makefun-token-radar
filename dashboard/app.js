const data = window.TOKENSCOPE_DATA;
const R = window.TokenScope;
const $ = (id) => document.getElementById(id);
const rows = data.rows.map((row) => ({ ...row, watchlist_status: row.watchlist_status || 'screened_outsider' }));
const bySlug = new Map(rows.map((row) => [row.slug, row]));
const filterIds = ['search', 'category', 'chain', 'watch', 'sort', 'evidence', 'farm', 'value-min', 'value-max', 'tvl-min', 'tvl-max'];
const readiness = { documented_path: 'Documented path', conditional_review: 'Conditional review', research_required: 'Research required' };
const driverLabels = { log_TVL: 'TVL scale', '7d_growth_transform': '7d growth', protocol_age: 'Protocol age', chain_breadth: 'Chain breadth', category_effect: 'Category effect', '7d_growth_transform_missing_indicator': 'Growth missingness', protocol_age_missing_indicator: 'Age missingness' };
let filteredRows = rows;
let comparisonSlugs = [];
let selectedSlug = null;
let detailTrigger = null;
let compareTrigger = null;
let compareInputs = new Map();

function node(tag, text, className) {
  const element = document.createElement(tag);
  if (text !== undefined && text !== null) element.textContent = String(text);
  if (className) element.className = className;
  return element;
}

function button(text, action, className) {
  const element = node('button', text, className);
  element.type = 'button';
  element.addEventListener('click', action);
  return element;
}

function jump(label, id) {
  const link = node('a', label);
  link.href = '#' + id;
  return link;
}

function list(values, className) {
  const items = node(className ? 'ol' : 'ul', undefined, className);
  items.append(...values.map((value) => node('li', value)));
  return items;
}

function card(title, content, wide = false) {
  const article = node('article', undefined, `detail-card${wide ? ' wide' : ''}`);
  article.append(node('h3', title), content);
  return article;
}

function badge(row) {
  const status = R.evidenceStatus(row);
  const labels = { verified: 'Verified sources', partial: 'Partial evidence', unverified: 'Unverified' };
  return node('span', labels[status], `pill ${status}`);
}

function focusSection(section, heading) {
  section.scrollIntoView({ behavior: 'auto', block: 'start' });
  heading.focus({ preventScroll: true });
}

function detailButton(label, row) {
  const open = button(label, () => { detailTrigger = open; showDetail(row); });
  return open;
}

function rangeGraphic(row, axis, labels = false) {
  const wrapper = node('div');
  const range = row.valuation_range_usd;
  if (!range || !(range.lower > 0) || !(range.upper >= range.lower)) {
    wrapper.append(node('p', 'Range not reported', 'note'));
    return wrapper;
  }
  const track = node('div', undefined, 'range-track');
  track.setAttribute('role', 'img');
  track.setAttribute('aria-label', `${row.name}: lower ${R.money(range.lower)}, estimate ${R.money(row.implied_value_usd)}, upper ${R.money(range.upper)}. Logarithmic USD scale.`);
  const lower = R.rangePosition(range.lower, axis);
  const upper = R.rangePosition(range.upper, axis);
  const band = node('span', undefined, 'range-band');
  band.style.left = `${lower}%`;
  band.style.width = `${upper - lower}%`;
  const point = node('span', undefined, 'range-point');
  point.style.left = `${R.rangePosition(row.implied_value_usd, axis)}%`;
  track.append(band, point);
  wrapper.append(track);
  if (labels) {
    const text = node('div', undefined, 'range-labels');
    text.append(node('span', `Low ${R.money(range.lower)}`), node('span', `High ${R.money(range.upper)}`));
    wrapper.append(text);
  }
  return wrapper;
}

function axisLabels(axis) {
  const element = node('div', undefined, 'axis-labels');
  element.append(node('span', R.shortMoney(10 ** axis.min)), node('span', R.shortMoney(10 ** axis.max)));
  return element;
}

function readFilters() {
  const filters = Object.fromEntries(filterIds.map((id) => [id, $(id).value]));
  return { ...filters, valueMin: filters['value-min'], valueMax: filters['value-max'],
    tvlMin: filters['tvl-min'], tvlMax: filters['tvl-max'] };
}

function barRow(label, value, total, text = value) {
  const line = node('div', undefined, 'group-row');
  const track = node('span', undefined, 'group-track');
  const fill = node('span', undefined, 'group-fill');
  fill.style.width = `${total ? value / total * 100 : 0}%`;
  track.append(fill); line.append(node('span', label), track, node('b', text));
  return line;
}

function dataTable(headers, rows, className) {
  const table = node('table', undefined, className);
  const head = node('thead'), heading = node('tr'), body = node('tbody');
  for (const label of headers) { const th = node('th', label); th.scope = 'col'; heading.append(th); }
  head.append(heading);
  for (const values of rows) {
    const row = node('tr'); row.append(...values.map((value) => node('td', value))); body.append(row);
  }
  table.append(head, body);
  const wrap = node('div', undefined, 'table-wrap'); wrap.tabIndex = 0; wrap.append(table);
  return wrap;
}

function renderTable() {
  const content = document.createDocumentFragment();
  compareInputs = new Map();
  for (const row of filteredRows) {
    const tr = node('tr');
    const identity = node('td', undefined, 'protocol');
    identity.append(node('span', row.name), node('span', row.slug, 'sub'));
    const category = node('td', row.category || 'Uncategorized');
    const chains = row.chains.slice(0, 2).join(', ') + (row.chains.length > 2 ? ` +${row.chains.length - 2}` : '');
    const chainText = node('span', chains || 'Chain not reported', 'sub');
    chainText.title = row.chains.join(', ');
    category.append(chainText);
    const tvl = node('td', R.money(row.tvl_usd), 'money');
    tvl.append(node('span', `${R.percent(row.change_7d)} · 7d`, `sub ${row.change_7d < 0 ? 'negative' : row.change_7d > 0 ? 'positive' : ''}`));
    const value = node('td', R.money(row.implied_value_usd), 'value');
    const evidence = node('td');
    evidence.append(badge(row));
    if (row.watchlist_status === 'mandatory_watchlist') evidence.append(node('span', 'WATCHLIST', 'sub'));
    const compare = node('td');
    const checkbox = node('input');
    checkbox.type = 'checkbox';
    checkbox.checked = comparisonSlugs.includes(row.slug);
    checkbox.disabled = !checkbox.checked && comparisonSlugs.length === 3;
    checkbox.setAttribute('aria-label', `Compare ${row.name}`);
    checkbox.addEventListener('change', () => {
      changeSelection(row.slug, checkbox.checked);
      compareInputs.get(row.slug)?.focus({ preventScroll: true });
    });
    compareInputs.set(row.slug, checkbox);
    compare.append(checkbox);
    const action = node('td');
    const open = detailButton('Details', row);
    open.setAttribute('aria-label', `View details for ${row.name}`);
    action.append(open);
    tr.append(node('td', String(row.rank).padStart(2, '0'), 'rank'), identity, category, tvl, value, evidence, compare, action);
    content.append(tr);
  }
  $('rows').replaceChildren(content);
}

function renderChart() {
  const top = [...filteredRows].sort((a, b) => a.rank - b.rank).slice(0, 10);
  const axis = R.rangeAxis(top);
  $('chart-axis').replaceChildren(...(top.length ? [axisLabels(axis)] : []));
  const content = document.createDocumentFragment();
  for (const row of top) {
    const line = node('div', undefined, 'chart-row');
    const open = detailButton(row.name, row);
    line.append(open, rangeGraphic(row, axis), node('b', R.shortMoney(row.implied_value_usd)));
    content.append(line);
  }
  $('top-chart').replaceChildren(content);
}

function renderSelection(message = '') {
  $('compare-count').textContent = `${comparisonSlugs.length} / 3 selected`;
  $('compare-open').disabled = comparisonSlugs.length < 2;
  $('compare-clear').disabled = comparisonSlugs.length === 0;
  const chips = comparisonSlugs.map((slug) => {
    const chip = button(`${bySlug.get(slug).name} ×`, () => {
      changeSelection(slug, false);
      (comparisonSlugs.length >= 2 ? $('compare-open') : $('search')).focus({ preventScroll: true });
    });
    chip.setAttribute('aria-label', `Remove ${bySlug.get(slug).name} from comparison`);
    return chip;
  });
  $('selection-chips').replaceChildren(...chips);
  const hidden = comparisonSlugs.filter((slug) => !filteredRows.some((row) => row.slug === slug)).length;
  $('selection-status').textContent = message || (hidden ? `${hidden} selected protocols outside these filters.` : 'Compare 2–3 protocols.');
}

function changeSelection(slug, checked) {
  const result = R.comparisonSelection(comparisonSlugs, slug, checked);
  comparisonSlugs = result.slugs;
  renderTable();
  renderSelection(result.error);
  if (!$('comparison').hidden) renderComparison();
  if (selectedSlug) showDetail(bySlug.get(selectedSlug), false);
}

function renderComparison() {
  const selected = comparisonSlugs.map((slug) => bySlug.get(slug));
  if (selected.length < 2) {
    $('comparison-content').replaceChildren(node('p', 'Select at least two protocols.', 'empty'));
    return;
  }
  const table = node('table', undefined, 'compare-table');
  const head = node('thead');
  const headRow = node('tr');
  headRow.append(node('th', 'Snapshot metric'));
  for (const row of selected) {
    const th = node('th', row.name);
    th.scope = 'col';
    th.append(node('span', `Rank ${row.rank} · ${row.slug}`, 'sub'));
    headRow.append(th);
  }
  head.append(headRow);
  const body = node('tbody');
  const axis = R.rangeAxis(selected);
  const metrics = [
    ['Implied market cap', (row) => node('b', R.money(row.implied_value_usd), 'value')],
    ['OOF error envelope', (row) => { const block = rangeGraphic(row, axis, true); block.append(axisLabels(axis)); return block; }],
    ['TVL', (row) => node('span', R.money(row.tvl_usd))],
    ['TVL growth · 7d', (row) => node('span', R.percent(row.change_7d), row.change_7d < 0 ? 'negative' : '')],
    ['Category', (row) => node('span', row.category || 'Not reported')],
    ['Blockchains', (row) => node('span', row.chains.join(', ') || 'Not reported')],
    ['Source verification', (row) => badge(row)],
    ['Risk notes', (row) => list((row.evidence?.risks?.length ? row.evidence.risks : ['Not assessed']).map(R.words))],
    ['Context comparables', (row) => node('span', row.comparable_protocols?.slugs?.join(', ') || 'No same-category comparable')],
    ['Research plan', (row) => node('span', R.words(row.evidence?.farm_plan_status || 'research_only_unverified'))],
  ];
  for (const [label, content] of metrics) {
    const tr = node('tr');
    const th = node('th', label, 'metric-label'); th.scope = 'row'; tr.append(th);
    for (const row of selected) { const td = node('td'); td.append(content(row)); tr.append(td); }
    body.append(tr);
  }
  table.append(head, body);
  const scroll = node('div', undefined, 'table-wrap');
  scroll.tabIndex = 0;
  scroll.setAttribute('role', 'region');
  scroll.setAttribute('aria-label', 'Protocol comparison');
  scroll.append(table);
  $('comparison-content').replaceChildren(scroll, node('p', 'Ranges share a log USD axis. Risk notes are qualitative.', 'note'));
}

function openComparison(trigger) {
  compareTrigger = trigger;
  $('comparison').hidden = false;
  renderComparison();
  focusSection($('comparison'), $('comparison-title'));
}

function closeDetail(restoreFocus = false) {
  selectedSlug = null;
  $('detail').hidden = true;
  $('detail').replaceChildren();
  if (restoreFocus) (detailTrigger?.isConnected ? detailTrigger : $('search')).focus();
}

function valuationCard(row) {
  const content = node('div');
  content.append(node('p', R.money(row.implied_value_usd), 'detail-value'), node('p', `TVL ${R.money(row.tvl_usd)} · 7d ${R.percent(row.change_7d)}`, 'note'));
  content.append(rangeGraphic(row, R.rangeAxis([row]), true));
  content.append(node('p', 'Empirical holdout envelope · log USD.', 'note'));
  const confidence = row.model_confidence ?? {};
  const facts = node('dl', undefined, 'facts');
  for (const [label, value] of [
    ['Same-category peers', confidence.same_category_comparable_count ?? row.comparable_protocols?.category_peer_count ?? 'Not reported'],
    ['Training comparables', confidence.total_valid_comparables ?? 'Not reported'],
    ['Missing core fields', (confidence.missing_core_features ?? []).join(', ') || 'None recorded'],
    ['Model A/B log gap', Number.isFinite(confidence.model_disagreement_abs_log) ? confidence.model_disagreement_abs_log.toFixed(3) : 'Not reported'],
  ]) { const fact = node('div'); fact.append(node('dt', label), node('dd', value)); facts.append(fact); }
  content.append(facts);
  return card('Valuation & uncertainty', content);
}

function driversCard(row) {
  const content = node('div');
  const contributions = R.driverRows(row);
  const magnitude = Math.max(.01, ...contributions.map((item) => Math.abs(item.value)));
  const drivers = node('div', undefined, 'drivers');
  for (const item of contributions) {
    const line = node('div', undefined, 'driver-row');
    const track = node('div', undefined, 'driver-track');
    const bar = node('span', undefined, `driver-bar${item.value < 0 ? ' negative' : ''}`);
    const width = Math.abs(item.value) / magnitude * 50;
    bar.style.left = `${item.value < 0 ? 50 - width : 50}%`;
    bar.style.width = `${width}%`;
    track.append(bar);
    line.append(node('span', driverLabels[item.name] || R.words(item.name)), track, node('b', `${item.value > 0 ? '+' : ''}${item.value.toFixed(3)}`));
    drivers.append(line);
  }
  const intercept = row.valuation_drivers?.find((item) => item.driver === 'model_intercept');
  content.append(node('p', 'Signed log(MCAP) contributions, not causal impacts.', 'note'), drivers);
  if (intercept) content.append(node('p', `Model baseline: ${intercept.log_contribution.toFixed(3)} log USD.`, 'note'));
  return card('Valuation drivers', content);
}

function peersCard(row) {
  const peers = row.comparable_protocols ?? {};
  const content = node('div');
  content.append(node('p', peers.selection_method || 'Same-category peers ordered by feature distance.', 'note'));
  if (!peers.slugs?.length) {
    content.append(node('p', 'No same-category peer. Model B pools categories.'));
  } else if (!peers.details?.length) {
    content.append(node('p', peers.slugs.join(', ')));
  } else {
    content.append(dataTable(['Comparable', 'Category', 'TVL', 'Token MCAP', '7d TVL'], peers.details.map((p) => [
      `${p.name} · ${p.slug}`, p.category, R.money(p.tvl_usd), R.money(p.mcap_usd), R.percent(p.change_7d),
    ]), 'peer-table'));
  }
  return card('Comparable context · snapshot facts', content, true);
}

function roadmapCard(row) {
  const content = node('div');
  const plan = row.farm_plan;
  if (!plan) return card('Farm roadmap', list(row.farm_steps), true);
  const { gas, other_fees: fees, total_fees: total } = plan;
  const amount = ({ amount, unit }) => amount === null ? 'Unknown' : `${amount} ${unit}`;
  const status = plan.readiness === 'documented_path' ? 'verified' : plan.readiness === 'conditional_review' ? 'partial' : 'unverified';
  content.append(node('span', readiness[plan.readiness], `pill ${status}`), node('p', plan.product), jump('Open Farm Simulator', 'farm-simulator'));
  const layout = node('div', undefined, 'detail-grid');
  const facts = node('dl', undefined, 'facts');
  for (const [label, value, note] of [
    ['Capital scenario', plan.capital_scenarios.map(({ amount }) => amount).join(' / ') || amount(plan.capital), plan.capital.basis],
    ['Product minimum', amount(plan.minimum), plan.minimum.basis],
    ['Capital at risk', plan.capital_scenarios.length ? 'Up to the chosen principal' : amount(plan.capital_at_risk), plan.capital_at_risk.basis],
    ['Recoverable principal', amount(plan.recoverable_capital), plan.recoverable_capital.basis],
    ['Estimated gas', gas.min === null ? 'Unknown' : `${gas.min}–${gas.max} ${gas.unit}`, gas.basis],
    ['Other fees', amount(fees), fees.basis],
    [total.status === 'read_only' ? 'Read-only fees' : 'Total fees', amount(total)],
    ['Hands-on time', `${plan.hands_on_minutes} min`, plan.time_basis],
    ['Holding period', plan.holding_period], ['Position risk', plan.risk],
    ['Evidence', R.words(plan.evidence_status), plan.source_review?.checked_at || plan.source_review?.prior_checked_at],
  ]) {
    const fact = node('div');
    fact.append(node('dt', label), node('dd', value));
    if (note) fact.append(node('small', note));
    facts.append(fact);
  }
  const flow = node('div');
  const timeline = node('ol', undefined, 'timeline');
  const sources = plan.source_references;
  const budgetSources = [plan.minimum.source, ...plan.cost_evidence.map(({ source }) => source)];
  for (const { title, text, minutes, phase, stage, evidence_references: refs } of plan.steps) {
    const item = node('li');
    const primary = refs.find((url) => text.endsWith(` Source: ${url}.`));
    const cited = primary ? [primary] : stage === 'budget' ? budgetSources : refs;
    const meta = node('small', `${minutes} min · ${phase === 'conditional' ? 'Conditional preview' : 'Read-only check'}`);
    for (const url of new Set(cited)) {
      const i = sources.indexOf(url) + 1;
      if (i) meta.append(jump(` [${i}]`, `farm-source-${i}`));
    }
    item.append(node('h4', title), node('p', primary ? text.replace(` Source: ${primary}.`, '') : text), meta);
    timeline.append(item);
  }
  flow.append(timeline, node('h4', 'Source references'));
  if (plan.source_review?.claim) flow.append(node('p', plan.source_review.claim, 'note'));
  const references = list(sources, 'note source-list');
  Array.from(references.children).forEach((item, i) => { item.id = `farm-source-${i + 1}`; });
  flow.append(sources.length ? references : node('p', 'First-party source required', 'note'));
  layout.append(flow, facts); content.append(layout);
  const panel = card(`Farm roadmap · ${row.name}`, content, true);
  panel.id = 'farm-roadmap';
  return panel;
}

function evidenceCard(row) {
  const content = node('div');
  const evidence = row.evidence ?? {};
  content.append(badge(row), node('p', `${R.words(evidence.protocol_identity)} · reviewed ${evidence.verification_date || 'date not reported'}`, 'note'));
  if (!row.farm_plan && evidence.product) content.append(node('p', evidence.product));
  content.append(node('p', evidence.token_metadata_status || 'Current token status not established.'));
  content.append(list((evidence.data_limitations ?? []).map(R.words)));
  content.append(list((evidence.risks ?? []).map(R.words)));
  if (!row.farm_plan) content.append(list(evidence.sources ?? []));
  return card('Evidence & data limits', content);
}

function showDetail(row, focus = true) {
  selectedSlug = row.slug;
  const head = node('div', undefined, 'detail-top');
  const identity = node('div');
  const title = node('h2', row.name); title.tabIndex = -1;
  identity.append(title, node('p', `Rank ${row.rank} · ${row.category || 'Uncategorized'} · ${row.chains.join(', ')}`, 'note'));
  const range = row.valuation_range_usd;
  const drivers = R.driverRows(row).sort((a, b) => Math.abs(b.value) - Math.abs(a.value)).slice(0, 2);
  identity.append(node('p', `Implied MCAP ${R.money(row.implied_value_usd)} · ${range ? `range ${R.money(range.lower)}–${R.money(range.upper)}` : 'range unknown'}`, 'value'));
  if (drivers.length) identity.append(node('small', 'Leading drivers (log USD) · ' +
    drivers.map(({ name, value }) => `${driverLabels[name] || R.words(name)} ${value.toFixed(3)}`).join(' · ')));
  const actions = node('div', undefined, 'actions');
  const chosen = comparisonSlugs.includes(row.slug);
  const compare = button(chosen ? 'Remove from comparison' : 'Add to comparison', () => {
    changeSelection(row.slug, !chosen);
    $('detail').querySelector('h2').focus({ preventScroll: true });
  });
  compare.disabled = !chosen && comparisonSlugs.length >= 3;
  if (row.farm_plan) {
    actions.append(jump('Farm roadmap', 'farm-roadmap'), jump('Farm Simulator', 'farm-simulator'));
  }
  actions.append(compare, button('Close dossier', () => closeDetail(true)));
  head.append(identity, actions);
  const grid = node('div', undefined, 'detail-grid');
  grid.append(roadmapCard(row), valuationCard(row), driversCard(row), peersCard(row), evidenceCard(row));
  if (row.farm_plan) grid.append(window.FarmSimulator.render(row));
  $('detail').replaceChildren(head, grid);
  $('detail').hidden = false;
  if (focus) focusSection($('detail'), title);
}

function render() {
  const result = R.explore(rows, readFilters());
  filteredRows = result.rows;
  $('filter-error').textContent = result.error;
  $('filter-error').hidden = !result.error;
  $('shown').textContent = `${filteredRows.length} protocols`;
  $('empty').hidden = filteredRows.length !== 0 || !!result.error;
  $('export').disabled = !filteredRows.length || !!result.error;
  const stats = R.summarize(filteredRows);
  $('filter-summary').textContent = `${stats.watchlist} watchlist · ${stats.verified} verified sources · Median implied MCAP ${R.shortMoney(stats.medianValue)}`;
  $('category-stats').replaceChildren(...stats.categories.map(({ name, count }) => barRow(name, count, stats.count)));
  $('chain-stats').replaceChildren(...stats.chains.map(({ name, count }) => barRow(name, count, stats.count)));
  if (selectedSlug && !filteredRows.some((row) => row.slug === selectedSlug)) closeDetail();
  renderTable();
  renderSelection();
  renderChart();
}

for (const [id, values] of [['category', data.filters.categories], ['chain', data.filters.chains]]) {
  for (const value of values) { const option = node('option', value); option.value = value; $(id).append(option); }
}
const allStats = R.summarize(rows);
const highest = [...rows].sort((a, b) => b.implied_value_usd - a.implied_value_usd)[0];
$('total').textContent = rows.length;
$('top-value').textContent = R.money(highest?.implied_value_usd);
$('top-name').textContent = highest?.name || 'No protocols';
$('coverage-label').textContent = `${allStats.watchlist} watchlist · ${rows.length - allStats.watchlist} screened outsiders`;
$('snapshot-label').textContent = `OFFLINE SNAPSHOT · ${data.snapshot?.as_of || 'DATE NOT REPORTED'}`;
$('sample-count').textContent = data.valuation?.validation?.loo_residual_count ?? 'Not reported';
const q90 = data.valuation?.validation?.loo_abs_log_error_q90;
if (Number.isFinite(q90)) $('error-factor').textContent = `≈ ${Math.exp(q90).toFixed(2)}× each side`;
for (const id of filterIds) $(id).addEventListener(id === 'search' || id.includes('-') ? 'input' : 'change', render);
$('reset').addEventListener('click', () => {
  for (const id of filterIds) $(id).value = id === 'sort' ? 'rank' : '';
  closeDetail(); render();
});
$('compare-open').addEventListener('click', () => openComparison($('compare-open')));
$('compare-nav').addEventListener('click', () => openComparison($('compare-nav')));
$('compare-close').addEventListener('click', () => { $('comparison').hidden = true; compareTrigger?.focus(); });
$('compare-clear').addEventListener('click', () => { comparisonSlugs = []; renderTable(); renderSelection(); if (!$('comparison').hidden) renderComparison(); if (selectedSlug) showDetail(bySlug.get(selectedSlug), false); });
$('export').addEventListener('click', () => {
  if (!filteredRows.length) return;
  const blob = new Blob(['\uFEFF', R.csv(filteredRows, data.snapshot?.as_of)], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = node('a'); link.href = url; link.download = `tokenscope-${data.snapshot?.as_of || 'snapshot'}-filtered.csv`;
  document.body.append(link); link.click(); link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
});
document.addEventListener('keydown', (event) => {
  if (event.key !== 'Escape') return;
  if (!$('detail').hidden) closeDetail(true);
  else if (!$('comparison').hidden) { $('comparison').hidden = true; compareTrigger?.focus(); }
});
render();
