/* Shared, deterministic presentation logic. No network, storage or model fitting. */
window.TokenScope = (() => {
  const finite = (value) => typeof value === 'number' && Number.isFinite(value);
  const usd = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });
  const compact = new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 });
  const money = (value) => finite(value) ? usd.format(value) : 'Not reported';
  const shortMoney = (value) => finite(value) ? '$' + compact.format(value) : 'Not reported';
  const percent = (value) => finite(value) ? `${value > 0 ? '+' : ''}${value.toFixed(2)}%` : 'Not reported';
  const words = (value) => String(value ?? '').replaceAll('_', ' ');

  function evidenceStatus(row) {
    const quality = row.evidence?.quality;
    if (quality === 'A' || quality === 'verified') return 'verified';
    if (quality === 'B' || quality === 'partial') return 'partial';
    return 'unverified';
  }

  function readBounds(filters) {
    const bounds = {};
    for (const key of ['valueMin', 'valueMax', 'tvlMin', 'tvlMax']) {
      const raw = String(filters[key] ?? '').trim();
      bounds[key] = raw === '' ? null : Number(raw);
      if (raw !== '' && (!Number.isFinite(bounds[key]) || bounds[key] < 0)) {
        return { error: 'Enter a non-negative USD amount in each numeric filter.' };
      }
    }
    for (const [min, max, label] of [['valueMin', 'valueMax', 'Implied market cap'], ['tvlMin', 'tvlMax', 'TVL']]) {
      if (bounds[min] !== null && bounds[max] !== null && bounds[min] > bounds[max]) {
        return { error: `${label}: minimum must not exceed maximum.` };
      }
    }
    return { bounds, error: '' };
  }

  function explore(rows, filters = {}) {
    const { bounds, error } = readBounds(filters);
    if (error) return { rows: [], error };
    const query = String(filters.search ?? '').trim().toLowerCase();
    const result = rows.filter((row) => {
      const searchable = [row.name, row.slug, row.category, ...row.chains].join(' ').toLowerCase();
      return (!query || searchable.includes(query))
        && (!filters.category || row.category === filters.category)
        && (!filters.chain || row.chains.includes(filters.chain))
        && (!filters.watch || row.watchlist_status === filters.watch)
        && (!filters.evidence || evidenceStatus(row) === filters.evidence)
        && (!filters.farm || row.farm_plan?.readiness === filters.farm)
        && (bounds.valueMin === null || row.implied_value_usd >= bounds.valueMin)
        && (bounds.valueMax === null || row.implied_value_usd <= bounds.valueMax)
        && (bounds.tvlMin === null || row.tvl_usd >= bounds.tvlMin)
        && (bounds.tvlMax === null || row.tvl_usd <= bounds.tvlMax);
    });
    const tie = (a, b) => a.rank - b.rank || a.slug.localeCompare(b.slug);
    result.sort((a, b) => {
      if (filters.sort === 'name') return a.name.localeCompare(b.name) || tie(a, b);
      if (filters.sort === 'tvl') return b.tvl_usd - a.tvl_usd || tie(a, b);
      if (filters.sort === 'growth') {
        if (!finite(a.change_7d)) return finite(b.change_7d) ? 1 : tie(a, b);
        if (!finite(b.change_7d)) return -1;
        return b.change_7d - a.change_7d || tie(a, b);
      }
      if (filters.sort === 'value-low') return a.implied_value_usd - b.implied_value_usd || tie(a, b);
      return tie(a, b);
    });
    return { rows: result, error: '' };
  }

  function median(values) {
    const sorted = values.filter(finite).sort((a, b) => a - b);
    if (!sorted.length) return null;
    const middle = Math.floor(sorted.length / 2);
    return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
  }

  function summarize(rows) {
    const groups = (getKeys) => {
      const counts = new Map();
      for (const row of rows) {
        for (const key of new Set(getKeys(row))) counts.set(key, (counts.get(key) ?? 0) + 1);
      }
      return [...counts].map(([name, count]) => ({ name, count }))
        .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
    };
    return {
      count: rows.length,
      watchlist: rows.filter((row) => row.watchlist_status === 'mandatory_watchlist').length,
      verified: rows.filter((row) => evidenceStatus(row) === 'verified').length,
      medianValue: median(rows.map((row) => row.implied_value_usd)),
      categories: groups((row) => [row.category || 'Uncategorized']),
      chains: groups((row) => row.chains.length ? row.chains : ['Not reported']),
    };
  }

  function comparisonSelection(current, slug, checked) {
    if (!checked) return { slugs: current.filter((id) => id !== slug), error: '' };
    if (current.includes(slug)) return { slugs: [...current], error: '' };
    if (current.length >= 3) return { slugs: [...current], error: 'Compare up to 3 protocols. Remove one to add another.' };
    return { slugs: [...current, slug], error: '' };
  }

  function rangeAxis(rows) {
    const values = rows.flatMap((row) => [row.valuation_range_usd?.lower, row.implied_value_usd, row.valuation_range_usd?.upper])
      .filter((value) => finite(value) && value > 0);
    const min = values.length ? Math.floor(Math.log10(Math.min(...values))) : 0;
    const max = values.length ? Math.max(min + 1, Math.ceil(Math.log10(Math.max(...values)))) : 1;
    return { min, max };
  }

  function rangePosition(value, axis) {
    if (!finite(value) || value <= 0) return null;
    return Math.max(0, Math.min(100, 100 * (Math.log10(value) - axis.min) / (axis.max - axis.min)));
  }

  function driverRows(row) {
    const result = [];
    for (const driver of row.valuation_drivers ?? []) {
      if (driver.driver !== 'model_intercept') result.push({ name: driver.driver, value: driver.log_contribution });
      if (finite(driver.missing_indicator_effect) && driver.missing_indicator_effect !== 0) {
        result.push({ name: `${driver.driver}_missing_indicator`, value: driver.missing_indicator_effect });
      }
    }
    return result;
  }

  function csv(rows, snapshotDate = '') {
    // Quote every cell and neutralize formula prefixes in text, including after whitespace.
    const cell = (value) => {
      let text = value == null ? '' : String(value);
      if (typeof value === 'string' && /^[\s]*[=+@-]/.test(text)) text = "'" + text;
      return '"' + text.replaceAll('"', '""') + '"';
    };
    const header = ['snapshot_date', 'rank', 'slug', 'name', 'category', 'chains', 'tvl_usd', 'tvl_change_7d_pct',
      'hypothetical_mcap_usd', 'oof_lower_usd', 'oof_upper_usd', 'source_verification', 'coverage', 'risk_notes'];
    return [header, ...rows.map((row) => [snapshotDate, row.rank, row.slug, row.name, row.category,
      row.chains.join('; '), row.tvl_usd, row.change_7d, row.implied_value_usd,
      row.valuation_range_usd?.lower, row.valuation_range_usd?.upper, evidenceStatus(row),
      row.watchlist_status, (row.evidence?.risks ?? []).join('; ')])]
      .map((line) => line.map(cell).join(',')).join('\r\n') + '\r\n';
  }

  return Object.freeze({ money, shortMoney, percent, words, evidenceStatus, explore, summarize,
    comparisonSelection, rangeAxis, rangePosition, driverRows, csv });
})();
