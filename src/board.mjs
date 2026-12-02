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

function planFor(protocol, research) {
  const chains = protocol.chains.length === 0
    ? 'the chain is not recorded in the snapshot'
    : protocol.chains.length <= 2
      ? protocol.chains.join(', ')
      : `${protocol.chains.slice(0, 2).join(', ')} and other snapshot chains`;
  const source = research.sources?.[0];
  if (!source || !research.product || !research.activity || !research.withdrawal) {
    return [
      `Research only for ${protocol.name} (${protocol.slug}): reconcile the snapshot label ${protocol.category ?? 'unknown category'} and chain mapping (${chains}) with a first-party project page. Cost: $0 read-only; 15 min.`,
      `No farm action is verified. Locate official product docs and match the exact deployment, parent/version relationship, token disclosures, user eligibility, and contract addresses before writing a transaction plan. Cost: $0; 20 min.`,
      `Keep this row research-only until official fees, security review, and the product-specific exit path are documented; null snapshot token fields do not prove no token exists. Cost: $0; 15 min.`,
    ];
  }
  const product = research.product;
  const activity = research.activity.replace(/^(research only|research-only|review|inspect|verify|read)\s*:?\s*/i, '');
  const withdrawal = research.withdrawal;
  const first = `Read ${source} for ${protocol.name} on ${chains}: ${product} Verify the exact deployment and access terms. Cost: $0 read-only; 15 min.`;
  const second = `Protocol-specific review: ${activity} Check eligibility, liquidity, fees and contract risk before deciding whether any later use fits your own purpose. No artificial volume or Sybil activity. Cost: $0 research; 15-20 min.`;
  const third = `Plan the exit before entry: ${withdrawal} Network fees vary; no token, airdrop or profit is promised. Cost: $0 research; 10-15 min plus any documented queue.`;
  const category = (protocol.category ?? '').toLowerCase();
  if (category.includes('risk curator') || category.includes('capital allocator')) {
    return [
      `Identify one curator vault in ${chains}; compare its market, collateral, caps, fees and current deposit status with ${source}. Cost: $0 read-only; 15 min.`,
      second,
      `Check curator changes, timelock and immediately available liquidity, then document the vault-specific redemption route: ${withdrawal} No fixed exit time is assumed. Cost: $0 research; 15 min.`,
    ];
  }
  if (category === 'lending' || category === 'cdp' || category.includes('collateral market')) {
    return [
      `Map one ${protocol.name} market on ${chains}: collateral, debt asset, oracle, LTV/liquidation threshold and current utilization, using ${source}. Cost: $0 read-only; 15 min.`,
      second,
      `Model repayment and liquidation before considering supply or borrowing; verify the exact collateral release or lender withdrawal path: ${withdrawal} Cost: $0 research; 15 min.`,
    ];
  }
  if (category === 'dexs' || category.includes('liquidity manager')) {
    return [
      `Inspect a specific ${protocol.name} pool on ${chains}: pair, contract, fee tier, depth and supported position type in ${source}. Cost: $0 read-only; 15 min.`,
      `${activity} Do not trade or add liquidity to manufacture volume or qualify for an unverified reward. Cost: $0 research; 15-20 min.`,
      `Check impermanent-loss and price-range exposure, then confirm the exact remove-liquidity or position-close procedure: ${withdrawal} Cost: $0 research; 10-15 min.`,
    ];
  }
  if (category === 'rwa') {
    return [
      `Read ${source} and identify the exact issuer, legal asset, claim structure, eligibility and chain for ${protocol.name} on ${chains}. Cost: $0 read-only; 15 min.`,
      `Compare tenor, custody, valuation, fees and settlement with the underlying issuer documents; ${activity} Cost: $0 research; 15-20 min.`,
      `Before any allocation, verify maturity, issuer redemption window and asset-transfer route: ${withdrawal} No liquidity or yield is guaranteed. Cost: $0 research; 15 min.`,
    ];
  }
  if (category.includes('yield') || category.includes('basis trading')) {
    return [
      `Trace the yield source for ${product} on ${chains} in ${source}; note the asset, strategy, maturity and any third-party venue. Cost: $0 read-only; 15 min.`,
      `${activity} Treat points, APY and projections only as documented program/product facts, never as a guaranteed token or return. Cost: $0 research; 15-20 min.`,
      `Check the maturity, cooldown, redemption asset and secondary liquidity before entry: ${withdrawal} No fixed withdrawal time or profit is assumed. Cost: $0 research; 15 min.`,
    ];
  }
  if (category.includes('staking') || category.includes('restaking')) {
    return [
      `Verify the ${protocol.name} staking asset, validator/operator, chain and official slashing rules at ${source}. Cost: $0 read-only; 15 min.`,
      `${activity} Check delegation limits, reward source, lock period and any separate points terms; do not infer an airdrop. Cost: $0 research; 15-20 min.`,
      `Document the unbonding or withdrawal queue and bridge route before considering a stake: ${withdrawal} Cost: $0 research; 15 min plus any stated unbonding period.`,
    ];
  }
  if (category === 'prediction market') {
    return [
      `Read ${source} for ${protocol.name}; check market rules, collateral, settlement oracle, fees and jurisdiction restrictions before opening an account. Cost: $0 read-only; 15 min.`,
      `${activity} Do not make trades, self-deal or create artificial volume as a farming strategy; only assess the product and rules. Cost: $0 research; 15 min.`,
      `Verify collateral withdrawal and unresolved-market settlement rules: ${withdrawal} No points, token or profit is promised. Cost: $0 research; 15 min.`,
    ];
  }
  if (category === 'chain' || category === 'payments' || category === 'insurance' || category === 'governance incentives') {
    return [
      `Use ${source} to identify the actual ${protocol.name} product on ${chains} and separate protocol infrastructure from any third-party application. Cost: $0 read-only; 15 min.`,
      `${activity} No protocol-specific retail farm action is assumed unless the official docs identify one. Cost: $0 research; 15-20 min.`,
      `Record eligibility, security, fees and any product-specific exit route before considering use: ${withdrawal} No reward or token is promised. Cost: $0 research; 15 min.`,
    ];
  }
  return [first, second, third];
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

export function buildBoard(snapshot, intelligence, candidateReview, policy, researchData) {
  const chosen = selectCandidates(snapshot, intelligence, candidateReview, policy);
  const researchBySlug = researchData.protocols;
  const rows = chosen.selected.map(({ protocol, candidate }) => {
    const research = researchBySlug[protocol.slug] ?? fallbackResearch(protocol);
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
      farm_steps: planFor(protocol, research),
    };
  });
  rows.sort((a, b) => b.implied_value_usd - a.implied_value_usd || cmpSlug(a.slug, b.slug));
  rows.forEach((row, index) => { row.rank = index + 1; });
  const issue = validateBoard(snapshot, rows);
  if (issue) throw new Error(`official board validation failed: ${issue}`);
  return { rows, selection: chosen };
}

export function buildDashboardData(snapshot, intelligence, board, researchData, policy = {}) {
  const bySlug = new Map(intelligence.candidates.map((row) => [row.slug, row]));
  const snapshotBySlug = new Map(snapshot.protocols.map((row) => [row.slug, row]));
  const promotedBySlug = new Map((policy.promoted_ambiguous_outsiders ?? []).map((row) => [row.slug, row]));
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
      const research = researchData.protocols[row.slug] ?? fallbackResearch({ slug: row.slug, name: row.name, category: row.category, chains: row.chains });
      const promotion = promotedBySlug.get(row.slug);
      return {
        ...row,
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
        } : model.candidate_evidence,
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
