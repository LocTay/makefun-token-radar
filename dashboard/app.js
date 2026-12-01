const data = window.TOKENSCOPE_DATA;
const $ = (id) => document.getElementById(id);
const money = (n) => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(Number(n) || 0);
const node = (tag, text, className) => {
  const el = document.createElement(tag);
  if (text !== undefined && text !== null) el.textContent = String(text);
  if (className) el.className = className;
  return el;
};
const rows = data.rows.map((r) => ({ ...r, watchlist_status: r.watchlist_status || 'screened_outsider' }));
let selectedSlug = null;

for (const [id, values] of [['category', data.filters.categories], ['chain', data.filters.chains]]) {
  const select = $(id);
  for (const value of values) {
    const option = node('option', value);
    option.value = value;
    select.append(option);
  }
}
$('total').textContent = String(rows.length);
$('top-value').textContent = money(rows[0].implied_value_usd);
$('top-name').textContent = rows[0].name;

function render() {
  let filtered = rows.filter((r) => (!$('category').value || r.category === $('category').value)
    && (!$('chain').value || r.chains.includes($('chain').value))
    && (!$('watch').value || r.watchlist_status === $('watch').value));
  const query = $('search').value.trim().toLocaleLowerCase();
  if (query) filtered = filtered.filter((r) => [r.name, r.slug, r.category, ...r.chains].join(' ').toLocaleLowerCase().includes(query));
  if ($('sort').value === 'name') filtered.sort((a, b) => a.name.localeCompare(b.name));
  if ($('sort').value === 'tvl') filtered.sort((a, b) => b.tvl_usd - a.tvl_usd || a.rank - b.rank);
  if ($('sort').value === 'rank') filtered.sort((a, b) => a.rank - b.rank);
  if (selectedSlug && !filtered.some((r) => r.slug === selectedSlug)) closeDetail();
  $('shown').textContent = `${filtered.length} protocols`;
  $('empty').hidden = filtered.length !== 0;
  const fragment = document.createDocumentFragment();
  for (const r of filtered) {
    const quality = r.evidence?.quality || 'unverified';
    const status = quality === 'A' || quality === 'verified' ? 'verified' : quality === 'C' || quality === 'unverified' ? 'unverified' : 'partial';
    const tr = node('tr');
    const rank = node('td', String(r.rank).padStart(2, '0'), 'rank');
    const protocol = node('td', undefined, 'protocol');
    protocol.append(node('span', r.name), node('span', r.slug, 'sub'));
    tr.append(rank, protocol, node('td', r.category || 'Uncategorized'));
    tr.append(node('td', `${r.chains.slice(0, 2).join(', ')}${r.chains.length > 2 ? ` +${r.chains.length - 2}` : ''}`));
    tr.append(node('td', money(r.tvl_usd), 'money'), node('td', money(r.implied_value_usd), 'value'));
    const badge = node('span', `${r.watchlist_status === 'mandatory_watchlist' ? 'WATCHLIST · ' : ''}${status.toUpperCase()}`, `pill ${status}`);
    const evidence = node('td'); evidence.append(badge); tr.append(evidence);
    const action = node('td'); const button = node('button', 'Details ↗', 'open'); button.type = 'button'; button.addEventListener('click', () => showDetail(r)); action.append(button); tr.append(action);
    fragment.append(tr);
  }
  $('rows').replaceChildren(fragment);
}

function closeDetail() { selectedSlug = null; $('detail').hidden = true; $('detail').replaceChildren(); }
function renderTopChart() {
  const chart = $('top-chart');
  if (!chart) return;
  const top = [...rows].sort((a, b) => b.implied_value_usd - a.implied_value_usd || a.rank - b.rank).slice(0, 10);
  const max = Math.log10(Math.max(...top.map((r) => r.implied_value_usd)));
  for (const r of top) {
    const line = node('div', undefined, 'chart-row');
    line.append(node('span', `${String(r.rank).padStart(2, '0')}  ${r.name}`, 'chart-name'));
    const track = node('div', undefined, 'chart-track');
    const bar = node('span', undefined, 'chart-bar');
    bar.style.width = `${Math.max(8, Math.log10(r.implied_value_usd) / max * 100)}%`;
    track.append(bar); line.append(track, node('b', money(r.implied_value_usd), 'chart-value'));
    chart.append(line);
  }
}

function card(title, content) {
  const article = node('article', undefined, 'detail-card');
  article.append(node('h3', title));
  if (content) article.append(content);
  return article;
}
function addLines(list, values) {
  for (const value of values) list.append(node('li', value));
  return list;
}
function showDetail(r) {
  const box = $('detail');
  selectedSlug = r.slug;
  const head = node('div', undefined, 'detail-top');
  const identity = node('div'); identity.append(node('p', `PROTOCOL DOSSIER · RANK ${r.rank}`, 'eyebrow'), node('h2', r.name), node('span', `${r.category || 'Uncategorized'} · ${r.chains.join(', ')}`, 'sub'));
  const close = node('button', 'Close ×', 'open'); close.type = 'button'; close.addEventListener('click', () => { box.hidden = true; });
  head.append(identity, close);
  const grid = node('div', undefined, 'detail-grid');
  const valuation = node('div');
  valuation.append(node('p', money(r.implied_value_usd), 'detail-value'), node('p', `TVL ${money(r.tvl_usd)} · 7d ${r.change_7d == null ? 'unreported' : `${r.change_7d}%`}`));
  const range = node('div', undefined, 'range-track');
  const min = Math.log10(Math.max(1, r.valuation_range_usd.lower)), max = Math.log10(Math.max(r.valuation_range_usd.upper, r.implied_value_usd));
  const point = max === min ? 50 : (Math.log10(r.implied_value_usd) - min) / (max - min) * 100;
  const marker = node('i'); marker.style.left = `${Math.max(2, Math.min(98, point))}%`; range.append(marker);
  valuation.append(range, node('p', `${money(r.valuation_range_usd.lower)} — ${money(r.valuation_range_usd.upper)}`), node('small', 'Empirical OOF error envelope · log scale'));
  grid.append(card('Valuation', valuation));
  const drivers = node('div', undefined, 'drivers');
  const labels = { log_TVL: 'TVL scale', '7d_growth_transform': '7-day TVL growth', protocol_age: 'Protocol maturity', chain_breadth: 'Chain breadth', category_effect: 'Category adjustment', model_intercept: 'Model baseline' };
  for (const x of r.valuation_drivers) { const row = node('div', undefined, 'driver-row'); row.append(node('span', labels[x.driver] || x.driver)); const bar = node('i', undefined, Number(x.log_contribution) < 0 ? 'negative' : 'positive'); bar.style.setProperty('--magnitude', `${Math.min(100, Math.abs(Number(x.log_contribution)) * 22)}%`); row.append(bar, node('b', Number(x.log_contribution).toFixed(2))); drivers.append(row); }
  const peerText = node('p', r.comparable_protocols.slugs.length ? r.comparable_protocols.slugs.join(', ') : 'No named comparable');
  const driverBlock = node('div'); driverBlock.append(drivers, peerText); grid.append(card('Drivers & comparables', driverBlock));
  const evidence = node('div'); evidence.append(node('p', `${r.evidence.protocol_identity} · ${r.evidence.verification_date || 'date unavailable'}`), node('p', r.evidence.token_metadata_status), node('p', (r.evidence.data_limitations || []).join(' ')), node('p', 'Snapshot facts only determine valuation. No token probability or airdrop estimate.'));
  grid.append(card('Evidence & limits', evidence));
  const roadmap = node('ol', undefined, 'timeline'); addLines(roadmap, r.farm_steps); grid.append(card('Farm roadmap · research only', roadmap));
  const riskBlock = node('div'); const risks = node('ul'); addLines(risks, r.evidence.risks || []); riskBlock.append(risks);
  for (const source of r.evidence.sources || []) riskBlock.append(node('p', source));
  riskBlock.append(node('p', 'Verify current terms, contracts and eligibility before interacting.'));
  grid.append(card('Risks & source references', riskBlock));
  box.replaceChildren(head, grid); box.hidden = false; box.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

for (const id of ['search', 'category', 'chain', 'watch', 'sort']) $(id).addEventListener(id === 'search' ? 'input' : 'change', render);
if ($('reset')) $('reset').addEventListener('click', () => { $('search').value = ''; $('category').value = ''; $('chain').value = ''; $('watch').value = ''; $('sort').value = 'rank'; closeDetail(); render(); });
renderTopChart();
render();
