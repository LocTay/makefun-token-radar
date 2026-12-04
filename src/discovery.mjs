import { snapshotTokenStatus } from './snapshot-audit.mjs';

export function discoveryEntries(snapshot, research, legacySelection, candidateReview) {
  const protocols = new Map(snapshot.protocols.map((row) => [row.slug, row]));
  const legacy = new Set(legacySelection.map(({ protocol }) => protocol.slug));
  const reviewed = new Map(candidateReview.rows.map((row) => [row.slug, row]));
  const families = new Set();
  const accepted = [];
  for (const [slug, evidence] of Object.entries(research.reviews)) {
    const protocol = protocols.get(slug);
    if (!protocol || legacy.has(slug)) throw new Error(`invalid discovery review slug: ${slug}`);
    if (!['accepted', 'held', 'excluded'].includes(evidence.decision) || !evidence.reason || !evidence.current_token_status) {
      throw new Error(`incomplete discovery decision: ${slug}`);
    }
    for (const url of evidence.sources) {
      const source = new URL(url);
      if (source.protocol !== 'https:' || source.username || source.password) throw new Error(`invalid discovery source: ${slug}`);
    }
    if (evidence.decision !== 'accepted') continue;
    const { farm, family, held_family_slugs: siblings = [], reason, current_token_status: tokenStatus } = evidence;
    const signals = reviewed.get(slug).official_rule_signals;
    if (signals.some((signal) => signal !== 'OFFICIAL_VERSION_SUFFIX') ||
        snapshotTokenStatus(protocol) !== 'no_token_recorded' ||
        tokenStatus !== 'independent_protocol_token_not_found_in_reviewed_sources' ||
        !family || families.has(family) || !farm ||
        siblings.some((sibling) => sibling === slug || legacy.has(sibling) ||
          !protocols.has(sibling) || research.reviews[sibling]?.decision === 'accepted') ||
        !evidence.sources.includes(farm.source) ||
        !['product', 'claim', 'access', 'entry', 'exit', 'risk'].every((key) => farm[key])) {
      throw new Error(`discovery acceptance fails eligibility or evidence checks: ${slug}`);
    }
    families.add(family);
    accepted.push({
      slug, family, reason, held_out_family_slugs: siblings,
      research: {
        verification_status: 'verified',
        evidence_quality: 'A',
        identity_status: 'first_party_product_and_snapshot_scope_matched',
        verification_date: research.reviewed_at,
        sources: evidence.sources,
        token_status: 'Snapshot token fields are null. No separate protocol token found in the reviewed sources. This review does not establish absence.',
        farm_plan_status: farm.scope_only ? 'review_only_documented_product' : 'plan_from_official_docs',
        product: farm.product, activity: farm.entry, withdrawal: farm.exit, risks: [farm.risk],
        limitations: [evidence.reason, 'Product evidence was reviewed after the snapshot. Verify live terms and availability before use.'],
        farm_route: { ...farm, sources: evidence.sources, reviewed_at: research.reviewed_at },
      },
    });
  }
  return accepted;
}

export function discoveryAudits(snapshot, snapshotAudit, selection, boardRows, discovery) {
  const legacy = new Map(selection.baselineRanks.map((slug, rank) => [slug, rank + 1]));
  const newBoard = new Map(boardRows.map((row) => [row.slug, row]));
  const audit = new Map(snapshotAudit.rows.map((row) => [row.slug, row]));
  const scope = { snapshot_as_of: snapshot.as_of, snapshot_sha256: snapshotAudit.snapshot_sha256, review_date: discovery.reviewed_at };
  const rows = snapshot.protocols.filter((p) => !legacy.has(p.slug)).map((p) => {
    const prior = audit.get(p.slug);
    const direct = discovery.reviews[p.slug];
    const rank = newBoard.get(p.slug)?.rank ?? null;
    return {
      slug: p.slug, name: p.name, category: p.category, chains: p.chains,
      tvl_usd: p.tvl_usd, change_7d: p.change_7d, listed_at: p.listed_at,
      snapshot_token_fields: { mcap_usd: p.mcap_usd, gecko_id: p.gecko_id, symbol: p.symbol },
      snapshot_token_status: prior.status,
      decision: direct?.decision ?? (prior.group === 'held_candidate_uncertain' ? 'held' : 'excluded'),
      reviewed_at: direct ? discovery.reviewed_at : null,
      current_token_status: direct?.current_token_status ?? 'not_rechecked_in_stage_7c',
      reason: direct?.reason ?? prior.evidence_reason ?? prior.reason_codes.join(', '),
      reasons: prior.reason_codes,
      sources: direct?.sources ?? [],
      family: direct?.family ?? null,
      held_family_slugs: direct?.held_family_slugs ?? [],
      rank,
    };
  });
  const bySlug = new Map(rows.map((row) => [row.slug, row]));
  const accepted = rows.filter((r) => r.decision === 'accepted')
    .map((row) => ({ ...row, implied_value_usd: newBoard.get(row.slug).implied_value_usd }));
  const excluded = rows.filter((r) => r.decision !== 'accepted');
  const researched = rows.filter((r) => r.reviewed_at);
  const ranks = boardRows.map((r) => ({
    slug: r.slug, prior_rank: legacy.get(r.slug) ?? null, rank: r.rank, implied_value_usd: r.implied_value_usd,
  }));
  const top = (n) => {
    const prior = selection.baselineRanks.slice(0, n);
    const current = ranks.slice(0, n);
    return {
      prior, current,
      entered: current.filter((r) => !prior.includes(r.slug)).map((r) => r.slug),
      left: prior.filter((slug) => !current.some((r) => r.slug === slug)),
    };
  };
  return {
    'candidate-screening': {
      ...scope, prior_board: legacy.size, screened: rows.length, researched: researched.length,
      by_review_decision: Object.fromEntries([...Map.groupBy(researched, (r) => r.decision)].map(([key, group]) => [key, group.length])),
      rows,
    },
    'accepted-candidates': { ...scope, rows: accepted },
    'excluded-candidates': { ...scope, rows: excluded },
    'token-status-audit': {
      ...scope, snapshot_counts: snapshotAudit.token_counts,
      rows: snapshotAudit.rows.map(({ slug, status, rank, watchlist }) => {
        const followup = watchlist ? discovery.watchlist_followups?.[slug] : null;
        const outside = bySlug.get(slug);
        return {
          slug, snapshot_status: status, rank, watchlist,
          current_status: followup?.current_token_status ?? outside?.current_token_status ?? 'outside_stage_7c_discovery_scope',
          reviewed_at: followup ? discovery.reviewed_at : outside?.reviewed_at ?? null,
          sources: followup?.sources ?? outside?.sources ?? [],
        };
      }),
    },
    'ranking-changes': { ...scope, top_10: top(10), top_20: top(20), rows: ranks },
  };
}
