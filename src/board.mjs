import { buildFarmPlan } from './farm-plan.mjs';
import { discoveryEntries } from './discovery.mjs';

const MAX_USD = 100_000_000_000_000;
const OUTSIDER_ROWS = 60;

function cmpSlug(a, b) {
  return a < b ? -1 : a > b ? 1 : 0;
}

function jsonBytes(value) {
  return Buffer.from(JSON.stringify(value, null, 2) + '\n', 'utf8');
}

function modelParts(candidate) {
  const drivers = new Map(candidate.valuation_drivers.map((row) => [row.driver, row]));
  const growth = drivers.get('7d_growth_transform');
  const age = drivers.get('protocol_age');
  const growthMultiplier = Math.exp((growth?.log_contribution ?? 0) + (growth?.missing_indicator_effect ?? 0));
  const maturityMultiplier = Math.exp((age?.log_contribution ?? 0) + (age?.missing_indicator_effect ?? 0));
  const estimate = candidate.estimated_token_valuation_usd;
  const effectiveBase = estimate / candidate.tvl_usd / growthMultiplier / maturityMultiplier;
  return {
    base_multiple: effectiveBase,
    growth_pct: candidate.change_7d ?? 0,
    growth_multiplier: growthMultiplier,
    maturity_multiplier: maturityMultiplier,
    age_days: candidate.age_days,
  };
}

function fallbackResearch(protocol) {
  return {
    verification_status: 'unverified',
    identity_status: 'unverified_slug_mapping',
    token_status: 'snapshot_fields_null; no current token conclusion',
    farm_plan_status: 'research_only_unverified',
    product: `Snapshot category: ${protocol.category ?? 'unknown'}. A first-party product page was not verified for this exact slug.`,
    activity: 'do not connect or transact; first verify the exact project identity and its official deployment',
    withdrawal: 'not verified; do not deposit until official withdrawal terms and contract addresses are confirmed',
    risks: ['identity_unverified', 'product_and_access_unverified', 'withdrawal_terms_unverified'],
    sources: [],
    limitations: ['No first-party source was confirmed for the exact snapshot slug during this review.'],
  };
}

export function selectCandidates(snapshot, intelligence, candidateReview, policy) {
  if (intelligence.model.selected_model !== 'robust_log_linear_ridge') {
    throw new Error('Stage 3A policy requires the validated Model B: robust_log_linear_ridge');
  }
  const ranked = new Map(intelligence.candidates.map((row) => [row.slug, row]));
  const snapshotBySlug = new Map(snapshot.protocols.map((row) => [row.slug, row]));
  const reviewBySlug = new Map(candidateReview.rows.map((row) => [row.slug, row]));
  const exclusions = new Map(policy.exclusions.map((row) => [row.slug, row.reason]));
  const watchlist = snapshot.watchlist.map((slug) => {
    const protocol = snapshotBySlug.get(slug);
    const candidate = ranked.get(slug);
    if (!protocol || !candidate) throw new Error(`mandatory watchlist protocol is missing from research output: ${slug}`);
    return { protocol, candidate, watchlist: true, review: reviewBySlug.get(slug) };
  });
  const outsiderCore = candidateReview.rows.filter((row) => row.decision === 'core_candidate');
  const coreCandidates = outsiderCore
    .filter((row) => !exclusions.has(row.slug))
    .map((review) => {
      const protocol = snapshotBySlug.get(review.slug);
      const candidate = ranked.get(review.slug);
      if (!protocol || !candidate) throw new Error(`core outsider missing from research output: ${review.slug}`);
      return { protocol, candidate, watchlist: false, review };
    });
  const promotedAmbiguous = (policy.promoted_ambiguous_outsiders ?? []).map((promotion) => {
    const review = reviewBySlug.get(promotion.slug);
    const protocol = snapshotBySlug.get(promotion.slug);
    const candidate = ranked.get(promotion.slug);
    if (!review || !protocol || !candidate || !review.decision.startsWith('ambiguous_')) {
      throw new Error(`promoted ambiguous outsider is not a reviewed snapshot protocol: ${promotion.slug}`);
    }
    return { protocol, candidate, watchlist: false, review, promotion };
  });
  const outsiderCandidates = [...coreCandidates, ...promotedAmbiguous]
    .sort((a, b) => b.candidate.estimated_token_valuation_usd - a.candidate.estimated_token_valuation_usd || cmpSlug(a.protocol.slug, b.protocol.slug));
  if (outsiderCandidates.length < OUTSIDER_ROWS) throw new Error(`only ${outsiderCandidates.length} eligible outsider candidates remain; ${OUTSIDER_ROWS} required`);
  const selectedOutsiders = outsiderCandidates.slice(0, OUTSIDER_ROWS);
  const selected = [...watchlist, ...selectedOutsiders];
  const selectionRows = outsiderCore.map((review) => {
    const value = ranked.get(review.slug)?.estimated_token_valuation_usd ?? null;
    const exclusionReason = exclusions.get(review.slug) ?? null;
    const selectedFlag = !exclusionReason && selectedOutsiders.some((entry) => entry.protocol.slug === review.slug);
    return {
      slug: review.slug,
      name: review.name,
      decision: exclusionReason ? 'excluded_after_evidence_review' : selectedFlag ? 'selected_board_outsider' : 'eligible_reserve_by_value_cutoff',
      reason: exclusionReason ?? (selectedFlag ? 'Passed snapshot screen and not in evidence-based exclusions; selected among the 60 highest Model B estimates.' : 'Passed snapshot screen; held as reserve below the 60 outsider board cutoff.'),
      model_b_estimate_usd: value,
      token_fields_null_in_snapshot: review.token_evidence?.mcap_usd === null && review.token_evidence?.gecko_id === null && review.token_evidence?.symbol === null,
    };
  });
  const promotedRows = promotedAmbiguous.map(({ protocol, candidate, promotion }) => ({
    slug: protocol.slug,
    name: protocol.name,
    decision: 'promoted_ambiguous_family_representative',
    reason: promotion.reason,
    held_out_family_slugs: promotion.held_out_family_slugs ?? [],
    model_b_estimate_usd: candidate.estimated_token_valuation_usd,
    token_fields_null_in_snapshot: protocol.mcap_usd === null && protocol.gecko_id === null && protocol.symbol === null,
  }));
  const allOutsiderSelection = [
    ...selectionRows.filter((row) => row.decision === 'selected_board_outsider').map((row) => row.slug),
    ...promotedRows.map((row) => row.slug),
  ];
  if (new Set(allOutsiderSelection).size !== allOutsiderSelection.length) throw new Error('outsider selection contains duplicate core/promoted slug');
  return { selected, selectionRows, promotedRows, outsiderCoreCount: outsiderCore.length, eligibleOutsiderCount: outsiderCandidates.length };
}

export function buildBoard(snapshot, intelligence, candidateReview, policy, researchData, discovery = { reviews: {} }) {
  const chosen = selectCandidates(snapshot, intelligence, candidateReview, policy);
  chosen.baselineRanks = chosen.selected.slice().sort((a, b) =>
    b.candidate.estimated_token_valuation_usd - a.candidate.estimated_token_valuation_usd ||
    cmpSlug(a.protocol.slug, b.protocol.slug)).map(({ protocol }) => protocol.slug);
  const additions = discoveryEntries(snapshot, discovery, chosen.selected, candidateReview);
  chosen.discoveredRows = additions.map(({ slug, family, reason, held_out_family_slugs }) => ({
    slug, family, reason, held_out_family_slugs, decision: 'accepted_after_stage7c_evidence_review',
  }));
  const discoveryResearch = new Map(additions.map(({ slug, research }) => [slug, research]));
  const predicted = new Map(intelligence.candidates.map((row) => [row.slug, row]));
  const protocols = new Map(snapshot.protocols.map((protocol) => [protocol.slug, protocol]));
  const discovered = additions.map(({ slug }) => {
    const candidate = predicted.get(slug);
    if (!candidate) throw new Error(`missing discovery valuation: ${slug}`);
    return { protocol: protocols.get(slug), candidate };
  });
  const farmPlans = new Map();
  const rows = [...chosen.selected, ...discovered].map(({ protocol, candidate }) => {
    const research = discoveryResearch.get(protocol.slug) ?? researchData.protocols[protocol.slug] ?? fallbackResearch(protocol);
    const plan = buildFarmPlan(protocol, { ...research, verification_date: research.verification_date ?? researchData.verification_date });
    farmPlans.set(protocol.slug, plan);
    return {
      rank: 0,
      slug: protocol.slug,
      name: protocol.name,
      category: protocol.category,
      chains: protocol.chains,
      tvl_usd: protocol.tvl_usd,
      change_7d: protocol.change_7d,
      mcap_usd: protocol.mcap_usd,
      listed_at: protocol.listed_at,
      gecko_id: protocol.gecko_id,
      symbol: protocol.symbol,
      token_status: 'pre-token',
      age_days: candidate.age_days,
      implied_value_usd: candidate.estimated_token_valuation_usd,
      model: modelParts(candidate),
      farm_steps: plan.steps.map(({ title, text }) => `${title}: ${text}`),
    };
  });
  rows.sort((a, b) => b.implied_value_usd - a.implied_value_usd || cmpSlug(a.slug, b.slug));
  rows.forEach((row, index) => { row.rank = index + 1; });
  const issue = validateBoard(snapshot, rows);
  if (issue) throw new Error(`official board validation failed: ${issue}`);
  return { rows, selection: chosen, farmPlans, discoveryResearch };
}

export function buildDashboardData(snapshot, intelligence, board, researchData, policy = {}) {
  const bySlug = new Map(intelligence.candidates.map((row) => [row.slug, row]));
  const snapshotBySlug = new Map(snapshot.protocols.map((row) => [row.slug, row]));
  const promotedBySlug = new Map((policy.promoted_ambiguous_outsiders ?? []).map((row) => [row.slug, row]));
  const discoveries = new Map(board.selection.discoveredRows.map((row) => [row.slug, row]));
  return {
    schema: 'tokenscope/dashboard-data/v1',
    snapshot: { ...intelligence.snapshot, floor_usd: snapshot.floor_usd },
    valuation: {
      model: intelligence.model.selected_model,
      target: intelligence.model.valuation_target,
      interval_method: 'Model B leave-one-out absolute log-error 90th percentile; range is deliberately not narrowed; not an issuance probability.',
      validation: intelligence.model.calibration,
      constraints: ['Cross-sectional validation is not a temporal backtest.', 'A valuation is hypothetical token market capitalization, not a probability of launch, an airdrop value, or profit.'],
    },
    filters: { categories: [...new Set(board.rows.map((row) => row.category).filter(Boolean))].sort(), chains: [...new Set(board.rows.flatMap((row) => row.chains))].sort() },
    rows: board.rows.map((row) => {
      const model = bySlug.get(row.slug);
      const research = board.discoveryResearch.get(row.slug) ?? researchData.protocols[row.slug] ?? fallbackResearch(row);
      const promotion = promotedBySlug.get(row.slug);
      return {
        ...row,
        farm_plan: board.farmPlans.get(row.slug),
        watchlist_status: snapshot.watchlist.includes(row.slug) ? 'mandatory_watchlist' : 'screened_outsider',
        valuation_range_usd: model.valuation_range_usd,
        valuation_drivers: model.valuation_drivers,
        comparable_protocols: {
          ...model.comparable_protocols,
          selection_method: 'Up to five same-category token-bearing training comparables, ordered by snapshot feature distance: log TVL, chain breadth, transformed growth and log age. These are context peers, not weights used to calculate Model B.',
          details: model.comparable_protocols.slugs.map((slug) => {
            const peer = snapshotBySlug.get(slug);
            if (!peer || !(peer.mcap_usd > 0)) throw new Error(`invalid snapshot comparable: ${slug}`);
            return { slug, name: peer.name, category: peer.category, chains: peer.chains,
              tvl_usd: peer.tvl_usd, mcap_usd: peer.mcap_usd, change_7d: peer.change_7d,
              reason: 'Same snapshot category; selected by the existing feature-distance ordering.' };
          }),
        },
        model_confidence: model.confidence_indicator,
        snapshot_candidate_evidence: promotion ? {
          decision: 'promoted_ambiguous_family_representative',
          reason: promotion.reason,
          held_out_family_slugs: promotion.held_out_family_slugs ?? [],
        } : discoveries.get(row.slug) ?? model.candidate_evidence,
        data_completeness: model.data_completeness,
        evidence: {
          quality: research.evidence_quality ?? research.verification_status ?? 'unverified',
          protocol_identity: research.identity_status ?? 'unverified_slug_mapping',
          token_metadata_status: research.token_status ?? 'snapshot_fields_null; no current token conclusion',
          sources: research.sources ?? [],
          verification_date: research.verification_date ?? researchData.verification_date ?? null,
          farm_plan_status: research.farm_plan_status ?? 'research_only_unverified',
          product: research.product ?? null,
          activity: research.activity ?? null,
          withdrawal: research.withdrawal ?? null,
          risks: research.risks ?? ['research_not_completed'],
          data_limitations: research.limitations ?? [],
          snapshot_as_of: snapshot.as_of,
          post_snapshot_facts_used_in_valuation: false,
        },
        token_issuance_probability: null,
        airdrop_profit_estimate_usd: null,
      };
    }),
    ranking_tie_break: 'implied_value_usd descending, then slug ascending (Unicode code point order); ranks are continuous 1..N.',
  };
}

export function validateBoard(snapshot, rows) {
  if (!Array.isArray(rows) || rows.length < 100 || rows.length > 4000) return 'row count must be 100..4000';
  const bySlug = new Set(snapshot.protocols.map((row) => row.slug));
  const seen = new Set();
  for (let index = 0; index < rows.length; index++) {
    const row = rows[index];
    if (!bySlug.has(row.slug)) return `${row.slug}: not in snapshot`;
    if (seen.has(row.slug)) return `${row.slug}: duplicate slug`;
    seen.add(row.slug);
    if (row.rank !== index + 1) return `${row.slug}: rank is not continuous at row ${index + 1}`;
    if (!Number.isSafeInteger(row.implied_value_usd) || row.implied_value_usd <= 0 || row.implied_value_usd > MAX_USD) return `${row.slug}: implied_value_usd outside positive USD integer bounds`;
    if (index && rows[index - 1].implied_value_usd < row.implied_value_usd) return `${row.slug}: implied value increases down the board`;
    if (!Array.isArray(row.farm_steps) || row.farm_steps.length < 3 || row.farm_steps.length > 12) return `${row.slug}: farm_steps count outside 3..12`;
    for (const [stepIndex, text] of row.farm_steps.entries()) {
      if (typeof text !== 'string' || text.trim().length < 20 || text.trim().length > 600) return `${row.slug}: farm step ${stepIndex + 1} has ${typeof text === 'string' ? text.trim().length : 'non-text'} characters (limit 20..600)`;
    }
    if (row.token_status !== 'pre-token') return `${row.slug}: token_status does not match Kit BoardRow schema`;
  }
  const missing = snapshot.watchlist.filter((slug) => !seen.has(slug));
  if (missing.length) return `missing mandatory watchlist: ${missing.join(', ')}`;
  if (rows[0].implied_value_usd === rows.at(-1).implied_value_usd) return 'all values are equal';
  return null;
}

export function boardBytes(rows) {
  return jsonBytes({ rows });
}

export function dashboardBytes(data) {
  return jsonBytes(data);
}
