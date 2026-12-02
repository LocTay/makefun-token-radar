const data = window.TOKENSCOPE_DATA;
const R = window.TokenScope;
const $ = (id) => document.getElementById(id);
const rows = data.rows.map((row) => ({ ...row, watchlist_status: row.watchlist_status || 'screened_outsider' }));
const bySlug = new Map(rows.map((row) => [row.slug, row]));
const filterIds = ['search', 'category', 'chain', 'watch', 'sort', 'evidence', 'value-min', 'value-max', 'tvl-min', 'tvl-max'];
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

function list(values) {
  const ul = node('ul');
  for (const value of values) ul.append(node('li', value));
  return ul;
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

function renderGroups(id, groups, total) {
  const content = document.createDocumentFragment();
  for (const group of groups) {
    const line = node('div', undefined, 'group-row');
    const track = node('span', undefined, 'group-track');
    const fill = node('span', undefined, 'group-fill');
    fill.style.width = `${total ? group.count / total * 100 : 0}%`;
    track.append(fill);
    line.append(node('span', group.name), track, node('b', group.count));
    content.append(line);
  }
  $(id).replaceChildren(content);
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
    value.append(node('span', 'Hypothetical token MCAP', 'sub'));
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
    const open = button('Details', () => { detailTrigger = open; showDetail(row); });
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
    const open = button(row.name, () => { detailTrigger = open; showDetail(row); });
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
  $('selection-status').textContent = message || (hidden ? `${hidden} selected protocol(s) are outside these filters. Your comparison is preserved.` : 'Choose 2–3 protocols using the Compare column.');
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
    $('comparison-content').replaceChildren(node('p', 'Choose at least two protocols in the explorer to compare their valuations, evidence and risk.', 'empty'));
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
  scroll.setAttribute('aria-label', 'Protocol comparison; horizontal scrolling available');
  scroll.append(table);
  $('comparison-content').replaceChildren(scroll, node('p', 'Ranges share one log USD axis. Risk notes are qualitative; no safety score or reward ranking is inferred.', 'note'));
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
  content.append(node('p', 'Full empirical OOF envelope · logarithmic scale. This is not a guaranteed 90% future interval.', 'note'));
  const confidence = row.model_confidence ?? {};
  const facts = node('dl', undefined, 'facts');
  for (const [label, value] of [
    ['Same-category peers', confidence.same_category_comparable_count ?? row.comparable_protocols?.category_peer_count ?? 'Not reported'],
    ['Training comparables', confidence.total_valid_comparables ?? 'Not reported'],
    ['Missing core fields', (confidence.missing_core_features ?? []).join(', ') || 'None recorded'],
    ['Model A/B log gap', Number.isFinite(confidence.model_disagreement_abs_log) ? confidence.model_disagreement_abs_log.toFixed(3) : 'Not reported'],
  ]) { const fact = node('div'); fact.append(node('dt', label), node('dd', value)); facts.append(fact); }
  content.append(facts, node('p', 'Few same-category peers and model disagreement limit comparability. No revenue, supply or tokenomics is modeled.', 'note'));
  return card('Valuation & uncertainty', content);
}

function driversCard(row) {
  const content = node('div');
  const labels = { log_TVL: 'TVL scale', '7d_growth_transform': '7d growth', protocol_age: 'Protocol age', chain_breadth: 'Chain breadth', category_effect: 'Category effect', '7d_growth_transform_missing_indicator': 'Growth missingness', protocol_age_missing_indicator: 'Age missingness' };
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
    line.append(node('span', labels[item.name] || R.words(item.name)), track, node('b', `${item.value > 0 ? '+' : ''}${item.value.toFixed(3)}`));
    drivers.append(line);
  }
  const intercept = row.valuation_drivers?.find((item) => item.driver === 'model_intercept');
  content.append(node('p', 'Signed contributions to log(MCAP), relative to the fitted baseline. Zero is centered; bar lengths share a scale within this protocol.', 'note'), drivers);
  if (intercept) content.append(node('p', `Model baseline: ${intercept.log_contribution.toFixed(3)} log USD.`, 'note'));
  content.append(node('p', 'Missingness terms are shown separately, including centered effects. Contributions explain this fitted prediction; they are not causal impacts or percentage returns.', 'note'));
  return card('Valuation drivers', content);
}

function peersCard(row) {
  const peers = row.comparable_protocols ?? {};
  const content = node('div');
  content.append(node('p', peers.selection_method || 'Same-category snapshot peers selected by the existing feature-distance ordering.', 'note'));
  if (!peers.slugs?.length) {
    content.append(node('p', 'No same-category training comparable. Model B uses its pooled fit; treat category transfer as an additional limitation.'));
  } else if (!peers.details?.length) {
    content.append(node('p', peers.slugs.join(', ')), node('p', 'Peer metrics are not included in this data export.', 'note'));
  } else {
    const table = node('table', undefined, 'peer-table');
    const head = node('thead'); const titles = node('tr');
    for (const label of ['Comparable', 'Category', 'TVL', 'Token MCAP', '7d TVL']) { const th = node('th', label); th.scope = 'col'; titles.append(th); }
    head.append(titles); const body = node('tbody');
    for (const peer of peers.details) {
      const tr = node('tr');
      const identity = node('td', peer.name);
      identity.append(node('span', peer.slug, 'sub'));
      tr.append(identity, node('td', peer.category), node('td', R.money(peer.tvl_usd)), node('td', R.money(peer.mcap_usd)), node('td', R.percent(peer.change_7d)));
      body.append(tr);
    }
    table.append(head, body);
    const scroll = node('div', undefined, 'table-wrap'); scroll.tabIndex = 0; scroll.append(table); content.append(scroll);
  }
  content.append(node('p', 'Distance prioritizes log TVL, then chain breadth, transformed growth and log age. Shared category is a screening rule, not proof of identical token economics.', 'note'));
  return card('Comparable context · snapshot facts', content, true);
}

function roadmapCard(row) {
  const content = node('div');
  const evidence = row.evidence ?? {};
  const documented = evidence.farm_plan_status === 'plan_from_official_docs' && R.evidenceStatus(row) === 'verified';
  content.append(node('span', documented ? 'Source-backed research plan' : 'Further research required', `pill ${documented ? 'verified' : 'partial'}`));
  content.append(node('p', `Recorded plan status: ${R.words(evidence.farm_plan_status || 'research_only_unverified')}.`, 'note'));
  content.append(node('p', 'The steps below are research tasks. Time and $0 read-only costs are planning estimates, not verified transaction costs or withdrawal durations.', 'note'));
  const timeline = node('ol', undefined, 'timeline');
  const titles = ['Map the product & access', 'Review the activity & exposure', 'Document the exit path'];
  row.farm_steps.forEach((step, index) => {
    const item = node('li');
    item.append(node('span', index + 1, 'step-number'), node('h4', titles[index] || `Research step ${index + 1}`), node('p', step));
    const meta = node('div', undefined, 'step-meta');
    const cost = step.match(/Cost:\s*([^;.]*)/i)?.[1];
    const time = step.match(/\b\d+(?:[-–]\d+)?\s*min\b/i)?.[0];
    if (cost) meta.append(node('span', `Research cost estimate: ${cost}`));
    if (time) meta.append(node('span', `Planning time: ${time}`));
    meta.append(node('span', index === 0 && R.evidenceStatus(row) === 'verified' ? 'Sources reviewed; confirm exact deployment' : 'Live terms require verification'));
    item.append(meta); timeline.append(item);
  });
  content.append(timeline);
  if (evidence.withdrawal) content.append(node('p', `Recorded exit guidance: ${evidence.withdrawal}`, 'note'));
  content.append(node('p', `Risk review: ${(evidence.risks ?? ['Not assessed']).map(R.words).join(' · ')}.`, 'note'));
  return card('Farm roadmap · research before action', content, true);
}

function evidenceCard(row) {
  const content = node('div');
  const evidence = row.evidence ?? {};
  content.append(badge(row), node('p', `${R.words(evidence.protocol_identity)} · reviewed ${evidence.verification_date || 'date not reported'}`, 'note'));
  if (evidence.product) content.append(node('p', evidence.product));
  content.append(node('p', evidence.token_metadata_status || 'Current token status not established.'));
  content.append(list((evidence.data_limitations ?? []).map(R.words)));
  content.append(node('p', 'Source review dates may be later than the snapshot. None of those later facts changes valuation or ranking.', 'note'));
  return card('Evidence & data limits', content);
}

function sourcesCard(row) {
  const content = node('div');
  content.append(list((row.evidence?.risks ?? ['Not assessed']).map(R.words)));
  const sources = list(row.evidence?.sources ?? []);
  sources.className = 'source-list';
  content.append(sources, node('p', 'References are shown as text for offline use. Recheck current contracts, access and eligibility before interacting.', 'note'));
  return card('Risk notes & source references', content);
}

function showDetail(row, focus = true) {
  selectedSlug = row.slug;
  const head = node('div', undefined, 'detail-top');
  const identity = node('div');
  const title = node('h2', row.name); title.tabIndex = -1;
  identity.append(node('p', `PROTOCOL DOSSIER / RANK ${row.rank}`, 'eyebrow'), title, node('p', `${row.category || 'Uncategorized'} · ${row.chains.join(', ')}`, 'note'));
  const actions = node('div', undefined, 'actions');
  const chosen = comparisonSlugs.includes(row.slug);
  const compare = button(chosen ? 'Remove from comparison' : 'Add to comparison', () => {
    changeSelection(row.slug, !chosen);
    $('detail').querySelector('h2').focus({ preventScroll: true });
  });
  compare.disabled = !chosen && comparisonSlugs.length >= 3;
  actions.append(compare, button('Close dossier', () => closeDetail(true)));
  head.append(identity, actions);
  const grid = node('div', undefined, 'detail-grid');
  grid.append(valuationCard(row), driversCard(row), peersCard(row), roadmapCard(row), evidenceCard(row), sourcesCard(row));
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
  renderGroups('category-stats', stats.categories, stats.count);
  renderGroups('chain-stats', stats.chains, stats.count);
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
if (Number.isFinite(q90)) $('error-factor').textContent = `≈ ${Math.exp(q90).toFixed(1)}× each side`;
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
