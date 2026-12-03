function countBy(rows, key) {
  const counts = {};
  for (const row of rows) counts[row[key]] = (counts[row[key]] ?? 0) + 1;
  return counts;
}

export function farmAudits(board, snapshot, snapshotSha256) {
  const official = new Set(snapshot.watchlist);
  const context = { snapshot_as_of: snapshot.as_of, snapshot_sha256: snapshotSha256 };
  const plans = board.rows.map(({ slug, rank }) => {
    const plan = board.farmPlans.get(slug);
    return { slug, rank, watchlist: official.has(slug), ...plan };
  });
  const evidenceRows = plans.map((p) => ({
    slug: p.slug, rank: p.rank, watchlist: p.watchlist,
    product: p.product, readiness: p.readiness, evidence_status: p.evidence_status,
    ...p.source_review, source_references: p.source_references,
    steps: p.steps.map(({ stage, title, evidence_status, evidence_references }) =>
      ({ stage, title, evidence_status, evidence_references })),
  }));
  function coverage(rows) {
    return {
      protocols: rows.length,
      rechecked_directly: rows.filter((p) => p.source_review.checked_at).length,
      by_evidence_status: countBy(rows, 'evidence_status'),
      by_readiness: countBy(rows, 'readiness'),
      by_steps: Object.fromEntries([...Map.groupBy(rows, (p) => p.steps.length)].map(([n, group]) => [n, group.length])),
    };
  }
  const costs = plans.map((p) => ({
    slug: p.slug, readiness: p.readiness, capital_scenario: p.capital, capital_scenarios: p.capital_scenarios,
    minimum: p.minimum, capital_at_risk: p.capital_at_risk,
    recoverable_capital: p.recoverable_capital, refundable_reserve: p.refundable_reserve,
    gas: p.gas, other_fees: p.other_fees, total_fees: p.total_fees,
    holding_period: p.holding_period, hands_on_minutes: p.hands_on_minutes,
    time_basis: p.time_basis,
    steps: p.steps.map(({ stage, title, phase, minutes, gas, other_fees, cost_evidence }) =>
      ({ stage, title, phase, minutes, gas, other_fees, cost_evidence })),
  }));
  const steps = costs.flatMap((p) => p.steps);
  const hasCost = (step, status) => step.cost_evidence.some((fee) => fee.status === status);
  return {
    'farm-evidence': { schema: 'tokenscope/farm-evidence/v1', ...context, rows: evidenceRows },
    'farm-coverage': {
      schema: 'tokenscope/farm-coverage/v1', ...context,
      all: coverage(plans),
      watchlist: coverage(plans.filter((p) => p.watchlist)),
      top_twenty: coverage(plans.filter((p) => p.rank <= 20)),
    },
    'farm-cost-audit': {
      schema: 'tokenscope/farm-cost-audit/v1', ...context,
      counts: {
        steps: steps.length,
        steps_with_verified_cost: steps.filter((step) => hasCost(step, 'verified')).length,
        steps_with_estimated_cost: steps.filter((step) => hasCost(step, 'estimated')).length,
        steps_with_verified_or_estimated_cost: steps.filter((step) => step.cost_evidence.length).length,
        conditional_paths_without_total: plans.filter((p) => p.readiness === 'documented_path' && p.total_fees.amount === null).length,
        planning_estimate_steps: steps.filter((step) => Number.isFinite(step.minutes)).length,
      },
      rows: costs,
    },
  };
}
