const OFFICIAL_CATEGORIES = new Set(['Bridge', 'Canonical Bridge', 'Liquid Staking', 'Liquid Restaking', 'Restaked BTC', 'CEX']);
const OFFICIAL_PRODUCT_WORD = /\b(wrapped|staked|staking)\b/i;
const OFFICIAL_VERSION = /\s(V\d+(\.\d+)?|v\d+(\.\d+)?|\d+\.\d+)$/;
const EXCHANGE_PREFIX = /^(Binance|Coinbase|Bybit|Kraken|Bitget|OKX|Bitfinex|Gemini)\b/i;

const EXTENDED_PRODUCT_CATEGORY = /\b(bridge|staking|restaking|restaked btc|wrapper|derivatives?|perpetuals?|options?|cex|basis trading|leveraged farming|anchor btc)\b/i;
const EXTENDED_PRODUCT_NAME = /\b(wrapped|staked|staking|restaking|bridged|bridge|perps?|perpetuals?|derivatives?)\b/i;
const ATTACHED_VERSION = /(?:\s|[-_])(?:V\d+(?:\.\d+)?|v\d+(?:\.\d+)?|\d+\.\d+)$|v\d+(?:\.\d+)?$/i;
const AMBIGUOUS_VERSION = /(?:\s|[-_])V$/i;
const GENERIC_FAMILY_PREFIXES = new Set(['project', 'protocol', 'finance', 'capital', 'defi', 'crypto', 'the', 'new', 'yield']);

export function ageDays(asOf, listedAt) {
  if (listedAt === null) return null;
  const start = Date.parse(asOf + 'T00:00:00Z');
  const listed = Date.parse(listedAt + 'T00:00:00Z');
  if (!Number.isFinite(start) || !Number.isFinite(listed) || listed > start) return null;
  return Math.floor((start - listed) / 86_400_000);
}

export function validateSnapshot(snapshot) {
  const requiredTop = ['as_of', 'source', 'floor_usd', 'protocols', 'watchlist'];
  if (!snapshot || typeof snapshot !== 'object' || Array.isArray(snapshot)) throw new Error('snapshot must be a JSON object');
  if (requiredTop.some((k) => !(k in snapshot))) throw new Error('snapshot is missing a required top-level field');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(snapshot.as_of)) throw new Error('invalid as_of date');
  if (!Number.isSafeInteger(snapshot.floor_usd) || snapshot.floor_usd <= 0) throw new Error('floor_usd must be a positive safe integer');
  if (!Array.isArray(snapshot.protocols) || !Array.isArray(snapshot.watchlist)) throw new Error('protocols and watchlist must be arrays');
  const expected = ['slug', 'name', 'category', 'chains', 'tvl_usd', 'change_7d', 'mcap_usd', 'listed_at', 'gecko_id', 'symbol'].sort().join('|');
  const slugs = new Set();
  const names = new Set();
  for (const [i, p] of snapshot.protocols.entries()) {
    if (!p || typeof p !== 'object' || Array.isArray(p)) throw new Error('protocol row ' + i + ' is not an object');
    if (Object.keys(p).sort().join('|') !== expected) throw new Error('protocol row ' + i + ' does not match the ten-field schema');
    if (typeof p.slug !== 'string' || !p.slug || typeof p.name !== 'string' || !p.name) throw new Error('protocol row ' + i + ' has an empty slug or name');
    if (slugs.has(p.slug)) throw new Error('duplicate protocol slug: ' + p.slug);
    slugs.add(p.slug);
    const normalizedName = p.name.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
    if (names.has(normalizedName)) throw new Error('duplicate normalized protocol name: ' + p.name);
    names.add(normalizedName);
    if (p.category !== null && typeof p.category !== 'string') throw new Error('invalid category for ' + p.slug);
    if (!Array.isArray(p.chains) || p.chains.some((c) => typeof c !== 'string')) throw new Error('invalid chains for ' + p.slug);
    if (!Number.isSafeInteger(p.tvl_usd) || p.tvl_usd <= 0) throw new Error('invalid tvl_usd for ' + p.slug);
    if (p.change_7d !== null && (typeof p.change_7d !== 'number' || !Number.isFinite(p.change_7d))) throw new Error('invalid change_7d for ' + p.slug);
    if (p.mcap_usd !== null && !Number.isSafeInteger(p.mcap_usd)) throw new Error('invalid mcap_usd for ' + p.slug);
    if (p.listed_at !== null && !/^\d{4}-\d{2}-\d{2}$/.test(p.listed_at)) throw new Error('invalid listed_at for ' + p.slug);
    if (p.gecko_id !== null && typeof p.gecko_id !== 'string') throw new Error('invalid gecko_id for ' + p.slug);
    if (p.symbol !== null && typeof p.symbol !== 'string') throw new Error('invalid symbol for ' + p.slug);
    if (ageDays(snapshot.as_of, p.listed_at) === null && p.listed_at !== null) throw new Error('listed_at after as_of or invalid for ' + p.slug);
  }
  const watch = new Set(snapshot.watchlist);
  if (watch.size !== snapshot.watchlist.length) throw new Error('duplicate watchlist slug');
  for (const slug of watch) if (!slugs.has(slug)) throw new Error('watchlist slug missing from protocols: ' + slug);
  return { protocolCount: slugs.size, watchlistCount: watch.size };
}

function tokenEvidence(p) {
  return {
    mcap_present: p.mcap_usd !== null,
    gecko_id_present: p.gecko_id !== null,
    symbol_present: p.symbol !== null,
  };
}

export function nonGenericFamilyPrefix(name) {
  const key = name.toLowerCase().replace(/[^a-z0-9 ]/g, ' ').trim().split(/\s+/)[0] || '';
  return key.length >= 4 && !GENERIC_FAMILY_PREFIXES.has(key) ? key : null;
}

function officialScreenReasons(p) {
  const out = [];
  if (OFFICIAL_CATEGORIES.has(p.category)) out.push('OFFICIAL_PRODUCT_CATEGORY');
  if (OFFICIAL_PRODUCT_WORD.test(p.name)) out.push('OFFICIAL_PRODUCT_NAME_MARKER');
  if (OFFICIAL_VERSION.test(p.name)) out.push('OFFICIAL_VERSION_SUFFIX');
  if (EXCHANGE_PREFIX.test(p.name)) out.push('EXCHANGE_PREFIX');
  return out;
}

function strictScreenReasons(p, floor) {
  const out = [];
  if (EXTENDED_PRODUCT_CATEGORY.test(p.category || '')) out.push('EXTENDED_PRODUCT_OR_DERIVATIVE_CATEGORY');
  if (EXTENDED_PRODUCT_NAME.test(p.name)) out.push('EXTENDED_PRODUCT_NAME_MARKER');
  if (ATTACHED_VERSION.test(p.name)) out.push('ATTACHED_VERSION_SUFFIX');
  if (AMBIGUOUS_VERSION.test(p.name)) out.push('AMBIGUOUS_VERSION_SUFFIX');
  if (p.tvl_usd >= floor) out.push('ABOVE_FLOOR_OMITTED_FROM_OFFICIAL_WATCHLIST');
  return out;
}

export function reviewCandidates(snapshot) {
  const watch = new Set(snapshot.watchlist);
  const baseRows = [];
  for (const p of snapshot.protocols) {
    const evidence = tokenEvidence(p);
    const hasTokenEvidence = evidence.mcap_present || evidence.gecko_id_present || evidence.symbol_present;
    const official = officialScreenReasons(p);
    const row = {
      slug: p.slug,
      name: p.name,
      category: p.category,
      tvl_usd: p.tvl_usd,
      watchlist: watch.has(p.slug),
      token_evidence: evidence,
      official_rule_signals: official,
      strict_rule_signals: [],
      family_prefix: null,
      decision: 'excluded',
      reason_codes: [],
      risk_flags: [],
    };
    if (watch.has(p.slug)) {
      row.decision = 'mandatory_watchlist';
      row.reason_codes.push('WATCHLIST_REQUIRED');
      if (hasTokenEvidence) row.risk_flags.push('WATCHLIST_TOKEN_METADATA_CONFLICT');
      if (official.length || EXTENDED_PRODUCT_CATEGORY.test(p.category || '') || EXTENDED_PRODUCT_NAME.test(p.name)) {
        row.risk_flags.push('MANDATORY_WATCHLIST_PRODUCT_SIGNAL_OVERRIDE');
      }
      baseRows.push(row);
      continue;
    }
    if (hasTokenEvidence) {
      row.reason_codes.push('TOKEN_METADATA_PRESENT');
      if (evidence.symbol_present && !evidence.gecko_id_present) row.reason_codes.push('SYMBOL_ONLY_AMBIGUOUS_TOKEN_SIGNAL');
      if (evidence.gecko_id_present && !evidence.symbol_present) row.reason_codes.push('GECKO_ONLY_TOKEN_SIGNAL');
      if (p.mcap_usd !== null && p.mcap_usd <= 0) row.reason_codes.push('NONPOSITIVE_MCAP_STILL_COUNTS_AS_TOKEN_SIGNAL');
      baseRows.push(row);
      continue;
    }
    if (official.length) {
      row.reason_codes.push(...official);
      baseRows.push(row);
      continue;
    }
    row.strict_rule_signals = strictScreenReasons(p, snapshot.floor_usd);
    const productOrVersionSignals = row.strict_rule_signals.filter((signal) => signal !== 'ABOVE_FLOOR_OMITTED_FROM_OFFICIAL_WATCHLIST');
    if (productOrVersionSignals.length) {
      row.reason_codes.push(...productOrVersionSignals);
      baseRows.push(row);
      continue;
    }
    if (row.strict_rule_signals.includes('ABOVE_FLOOR_OMITTED_FROM_OFFICIAL_WATCHLIST')) {
      row.decision = 'ambiguous_watchlist_omission';
      row.reason_codes.push('ABOVE_FLOOR_OMITTED_FROM_OFFICIAL_WATCHLIST', 'WATCHLIST_OMISSION_PARENT_OR_HOUSE_SCREEN_UNVERIFIABLE');
      row.risk_flags.push('PARENT_RELATION_NOT_IN_SNAPSHOT');
      baseRows.push(row);
      continue;
    }
    row.decision = 'provisional_singleton';
    row.reason_codes.push('ALL_TOKEN_FIELDS_NULL', 'BELOW_WATCHLIST_FLOOR', 'NO_OBSERVED_PRODUCT_MARKER');
    row.family_prefix = nonGenericFamilyPrefix(p.name);
    baseRows.push(row);
  }

  const familyRows = new Map();
  for (const row of baseRows) {
    if (row.decision !== 'provisional_singleton') continue;
    const key = row.family_prefix;
    if (!key) continue;
    if (!familyRows.has(key)) familyRows.set(key, []);
    familyRows.get(key).push(row);
  }
  const ambiguous = baseRows.filter((row) => row.decision === 'ambiguous_watchlist_omission');
  const ambiguousFamilies = [];
  const candidates = [];
  for (const row of baseRows) {
    if (row.decision !== 'provisional_singleton') continue;
    const family = familyRows.get(row.family_prefix);
    if (family && family.length > 1) {
      row.decision = 'ambiguous_name_family';
      row.reason_codes.push('SHARED_NON_GENERIC_NAME_PREFIX');
      row.risk_flags.push('POSSIBLE_PRODUCT_FAMILY_OR_OVERLAP');
      ambiguous.push(row);
      ambiguousFamilies.push(row);
    } else {
      row.decision = 'core_candidate';
      if (row.family_prefix) {
        row.reason_codes.push('UNIQUE_NON_GENERIC_NAME_PREFIX');
      } else {
        row.reason_codes.push('CORE_NO_NON_GENERIC_FAMILY_SIGNAL');
        row.risk_flags.push('NAME_FAMILY_SIGNAL_UNINFORMATIVE');
      }
      candidates.push(row);
    }
  }

  const candidateRows = snapshot.protocols.filter((p) => candidates.some((r) => r.slug === p.slug) || watch.has(p.slug));
  const preToken = snapshot.protocols.filter((p) => p.mcap_usd === null && p.gecko_id === null && p.symbol === null);
  const officialSurvivors = preToken.filter((p) => {
    const s = officialScreenReasons(p);
    return s.length === 0;
  });
  const oldOutsiders = officialSurvivors.filter((p) => !watch.has(p.slug));
  const reasonCounts = {};
  for (const row of baseRows) for (const reason of row.reason_codes) reasonCounts[reason] = (reasonCounts[reason] || 0) + 1;
  const decisionCounts = {};
  for (const row of baseRows) decisionCounts[row.decision] = (decisionCounts[row.decision] || 0) + 1;

  return {
    candidates: candidateRows,
    coreCandidateSlugs: new Set(candidateRows.map((p) => p.slug)),
    review: baseRows,
    ambiguous,
    summary: {
      snapshot_protocols: snapshot.protocols.length,
      required_watchlist: snapshot.watchlist.length,
      exact_pre_token_rows: preToken.length,
      official_screen_survivors_including_watchlist: officialSurvivors.length,
      stage1_outsiders_reviewed: oldOutsiders.length,
      strict_outsider_product_version_exclusions: baseRows.filter((r) => !r.watchlist && r.reason_codes.some((x) => x === 'EXTENDED_PRODUCT_OR_DERIVATIVE_CATEGORY' || x === 'EXTENDED_PRODUCT_NAME_MARKER' || x === 'ATTACHED_VERSION_SUFFIX' || x === 'AMBIGUOUS_VERSION_SUFFIX')).length,
      outsiders_above_floor_not_on_watchlist: baseRows.filter((r) => !r.watchlist && r.strict_rule_signals.includes('ABOVE_FLOOR_OMITTED_FROM_OFFICIAL_WATCHLIST')).length,
      above_floor_product_or_version_overlap_rows: baseRows.filter((r) => !r.watchlist && r.decision === 'excluded' && r.strict_rule_signals.includes('ABOVE_FLOOR_OMITTED_FROM_OFFICIAL_WATCHLIST')).length,
      ambiguous_parent_or_house_screen_rows: baseRows.filter((r) => r.decision === 'ambiguous_watchlist_omission').length,
      ambiguous_name_family_rows: ambiguousFamilies.length,
      ambiguous_total_rows_held_out_of_core: ambiguous.length,
      core_outsider_candidates: candidates.length,
      mandatory_watchlist_candidates: snapshot.watchlist.length,
      qualified_candidate_count: candidateRows.length,
      decision_counts: decisionCounts,
      reason_counts: reasonCounts,
      family_groups: [...familyRows.entries()].filter(([, rows]) => rows.length > 1).map(([prefix, rows]) => ({ prefix, slugs: rows.map((r) => r.slug).sort() })).sort((a, b) => a.prefix < b.prefix ? -1 : a.prefix > b.prefix ? 1 : 0),
    },
  };
}
