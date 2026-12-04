export function snapshotTokenStatus({ mcap_usd: cap, gecko_id: gecko, symbol }) {
  if (cap > 0 && (gecko !== null || symbol !== null)) return 'recorded_market_cap';
  if (gecko !== null && cap === null) return 'recorded_no_market_cap';
  if (cap === null && gecko === null && symbol === null) return 'no_token_recorded';
  return 'uncertain_token_evidence';
}

export function auditSnapshotCoverage(snapshot, snapshotHash, board, candidateReview, discovery = { reviews: {} }) {
  const ranked = new Map(board.rows.map((row) => [row.slug, row.rank]));
  const reviewed = new Map(candidateReview.rows.map((row) => [row.slug, row]));
  const exclusions = new Map(board.selection.selectionRows.map((row) => [row.slug, row]));
  const promotions = new Map(board.selection.promotedRows.map((row) => [row.slug, row]));
  const required = new Set(snapshot.watchlist);
  const counts = {};
  const tokenCounts = {};
  const rows = snapshot.protocols.map((protocol) => {
    const { slug, name, category, symbol, gecko_id, mcap_usd } = protocol;
    const status = snapshotTokenStatus(protocol);
    const review = reviewed.get(slug);
    if (!review) throw new Error(`missing snapshot audit decision: ${slug}`);
    const watchlist = required.has(slug);
    const rank = ranked.get(slug) ?? null;
    if (rank !== null && status !== 'no_token_recorded') throw new Error(`token evidence on ranked board: ${slug}`);
    const direct = discovery.reviews[slug];
    const decision = direct ?? promotions.get(slug) ?? exclusions.get(slug);
    let group;
    if (rank !== null) group = watchlist ? 'ranked_watchlist' : 'ranked_screened_outsider';
    else if (status !== 'no_token_recorded') group = status;
    else if (direct?.decision === 'held' || (!direct && review.decision.startsWith('ambiguous_'))) group = 'held_candidate_uncertain';
    else if (decision?.decision === 'eligible_reserve_by_value_cutoff') group = 'eligible_reserve';
    else group = 'excluded_screen_or_review';
    counts[group] = (counts[group] ?? 0) + 1;
    tokenCounts[status] = (tokenCounts[status] ?? 0) + 1;
    return { slug, name, category, symbol, gecko_id, mcap_usd, status, group, watchlist, rank,
      reason_codes: review.reason_codes, risk_flags: review.risk_flags, evidence_reason: decision?.reason ?? null };
  });
  const watchlist = snapshot.watchlist.map((slug) => ({ slug, board_rank: ranked.get(slug) ?? null }));
  const missing = watchlist.filter((entry) => entry.board_rank === null).map((entry) => entry.slug);
  if (missing.length) throw new Error(`missing required Kit watchlist slugs: ${missing.join(', ')}`);
  return { schema: 'tokenscope/snapshot-audit/v1', snapshot_as_of: snapshot.as_of, snapshot_sha256: snapshotHash,
    total: rows.length, group_counts: counts, token_counts: tokenCounts, watchlist, missing_watchlist: missing, rows };
}
