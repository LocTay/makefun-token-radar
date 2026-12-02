(() => {
  function calculate(row, asOf, parameters) {
    const age = row.listed_at === null ? null : Math.floor((Date.parse(`${asOf}T00:00:00Z`) - Date.parse(`${row.listed_at}T00:00:00Z`)) / 86400000);
    const growth = row.change_7d;
    const raw = {
      log_tvl: Math.log(row.tvl_usd),
      growth_asinh: growth === null ? parameters.standardization.growth_asinh.mean : Math.asinh(growth / 10),
      log_age: age === null ? parameters.age_imputation_log_median : Math.log1p(age),
      log_chain_count: Math.log1p(row.chains.length),
      growth_missing: Number(growth === null),
      age_missing: Number(age === null),
    };
    const category = row.category || '__UNKNOWN__';
    let log = 0;
    const terms = parameters.feature_names.map((feature, index) => {
      const stats = parameters.standardization[feature];
      let value = 1;
      if (stats) value = (raw[feature] - stats.mean) / stats.scale;
      else if (feature === 'cat:__RARE_OR_UNSEEN__') value = Number(!parameters.frequent_categories.includes(category));
      else if (feature.startsWith('cat:')) value = Number(feature.slice(4) === category);
      const coefficient = parameters.coefficients[index];
      const contribution = value * coefficient;
      log += contribution;
      return { feature, value, stats, coefficient, contribution };
    });
    const limit = 100_000_000_000_000;
    const value = Math.max(1, Math.min(limit, Math.round(Math.exp(Math.max(0, Math.min(Math.log(limit), log))))));
    return { value, log, terms, age };
  }

  window.TokenScopeModel = { calculate };
  const data = window.TOKENSCOPE_DATA;
  if (!data?.audit) return;
  const { audit, valuation, rows } = data;
  const { money } = window.TokenScope;
  const $ = (id) => document.getElementById(id);
  const node = (tag, text) => {
    const el = document.createElement(tag);
    if (text !== undefined) el.textContent = text;
    return el;
  };
  function addOption(select, value, label) {
    const option = node('option', label);
    option.value = value;
    select.append(option);
  }
  function tableRow(values) {
    const row = node('tr');
    row.append(...values.map((value) => node('td', value)));
    return row;
  }
  const statusLabels = {
    recorded_market_cap: 'Recorded and priced',
    recorded_no_market_cap: 'Recorded, market cap missing',
    uncertain_token_evidence: 'Uncertain token evidence',
    no_token_recorded: 'No token recorded',
  };
  const groupLabels = {
    ...statusLabels,
    ranked_watchlist: 'Ranked · official watchlist',
    ranked_screened_outsider: 'Ranked · screened outsider',
    held_candidate_uncertain: 'Held · candidate eligibility uncertain',
    eligible_reserve: 'Eligible reserve',
    excluded_screen_or_review: 'Excluded by screen or evidence review',
  };
  $('kit-coverage').textContent = `${audit.watchlist.length - audit.missing_watchlist.length}/${audit.watchlist.length} official Kit watchlist slugs ranked · ${audit.missing_watchlist.length} missing · ${audit.total} snapshot protocols audited`;
  $('kit-snapshot').textContent = `Frozen ${audit.snapshot_as_of} · SHA-256 ${audit.snapshot_sha256}`;
  $('kit-watchlist').append(...audit.watchlist.map((entry) => node('li', `${entry.slug} — rank ${entry.board_rank ?? 'missing'}`)));
  $('token-totals').textContent = Object.entries(statusLabels).map(([key, label]) => `${label}: ${audit.token_counts[key] ?? 0}`).join(' · ');
  $('audit-groups').append(...Object.entries(audit.group_counts).map(([key, count]) => node('li', `${groupLabels[key]}: ${count}`)));
  const status = $('audit-status');
  addOption(status, 'recorded', 'Recorded tokens');
  for (const [value, label] of Object.entries(statusLabels)) addOption(status, value, label);
  addOption(status, 'all', 'All snapshot protocols');
  status.value = 'recorded';
  function renderAudit() {
    const query = $('audit-query').value.trim().toLowerCase();
    const matches = audit.rows.filter((row) => {
      const matchesStatus = status.value === 'all' || row.status === status.value || (status.value === 'recorded' && row.status.startsWith('recorded_'));
      return matchesStatus && [row.slug, row.name, row.symbol].some((text) => text?.toLowerCase().includes(query));
    });
    $('audit-count').textContent = `${matches.length} of ${audit.total} snapshot protocols`;
    $('audit-rows').replaceChildren(...matches.map((row) => tableRow([
      `${row.name} · ${row.slug}`,
      [statusLabels[row.status], row.symbol, row.gecko_id].filter(Boolean).join(' · '),
      money(row.mcap_usd),
      [groupLabels[row.group], row.rank === null ? null : `rank ${row.rank}`, row.evidence_reason,
        ...row.reason_codes.map(window.TokenScope.words), ...row.risk_flags.map(window.TokenScope.words)].filter(Boolean).join(' · '),
    ])));
  }
  status.addEventListener('change', renderAudit);
  $('audit-query').addEventListener('input', renderAudit);
  renderAudit();

  const parameters = valuation.parameters;
  const replay = new Map(rows.map((row) => [row.slug, calculate(row, audit.snapshot_as_of, parameters)]));
  const matched = rows.filter((row) => replay.get(row.slug).value === row.implied_value_usd).length;
  const fmt = (n) => Number(n).toPrecision(12);
  const { loo, category_holdout: holdout } = valuation.metrics;
  $('replay-metrics').textContent = `${loo.n} training comparables · LOO log MAE ${loo.mae_log.toFixed(3)} · leave-category-out log MAE ${holdout.unweighted_category_mean_mae_log.toFixed(3)} (equal weight per category) · ${matched}/${rows.length} browser recalculations match the board`;
  const select = $('replay-protocol');
  for (const row of rows) addOption(select, row.slug, `${row.rank}. ${row.name}`);
  select.value = rows[0].slug;
  const bySlug = new Map(rows.map((row) => [row.slug, row]));
  function renderReplay() {
    const row = bySlug.get(select.value);
    const result = replay.get(row.slug);
    const match = result.value === row.implied_value_usd;
    $('replay-result').textContent = `Recomputed ${money(result.value)} · board ${money(row.implied_value_usd)} · ${match ? 'Exact match' : 'Mismatch'}`;
    $('replay-inputs').textContent = `TVL ${money(row.tvl_usd)} · growth ${window.TokenScope.percent(row.change_7d)} · age ${result.age ?? 'missing'} days · ${row.chains.length} chains · ${row.category ?? 'unknown category'} · log prediction ${fmt(result.log)}. Category baseline: ${parameters.category_baseline}. Imputed log age: ${fmt(parameters.age_imputation_log_median)}.`;
    $('replay-terms').replaceChildren(...result.terms.map(({ feature, stats, coefficient, value, contribution }) => tableRow([
      feature, stats ? `${fmt(stats.mean)} / ${fmt(stats.scale)}` : '—', fmt(coefficient), fmt(value), fmt(contribution),
    ])));
  }
  select.addEventListener('change', renderReplay);
  renderReplay();
})();
