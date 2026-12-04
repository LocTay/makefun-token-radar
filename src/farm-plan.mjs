import routeReview from '../data/farm-routes.json' with { type: 'json' };

const noSpend = { amount: 0, unit: 'USD', status: 'read_only', basis: 'Read-only check uses no on-chain assets or transactions.' };
const noGas = { min: 0, max: 0, unit: 'USD', status: 'read_only', basis: noSpend.basis };
const unknownGas = { min: null, max: null, unit: null, status: 'unknown', basis: 'Obtain an entry and exit quote on the verified deployment.' };
const unknownMoney = { amount: null, unit: null, status: 'unknown' };
const unknownFees = { ...unknownMoney, basis: 'Verify platform, swap, bridge and exit costs for the selected deployment.' };
const scenarios = [
  { label: 'Small', amount: 100 },
  { label: 'Medium', amount: 500 },
  { label: 'Large', amount: 1500 },
].map((scenario) => ({
  ...scenario, unit: 'USD equivalent', status: 'user_scenario',
  basis: 'Hypothetical comparison size. Confirm the minimum and compare principal, fees and the loss limit.',
}));

function quote({ label, min, max, unit }) {
  return `${label}: ${min === max ? min : `${min}–${max}`} ${unit}`;
}

export function buildFarmPlan(protocol, evidence) {
  const route = evidence.farm_route ?? routeReview.routes[protocol.slug];
  const quality = evidence.evidence_quality ?? evidence.verification_status;
  const fresh = Boolean(route && !route.unconfirmed);
  const routeSources = route ? [...new Set([route.source, ...(route.sources ?? [])])] : [];
  const sources = [...new Set([...(evidence.sources ?? []), ...routeSources])];
  const level = route?.unconfirmed ? 'unconfirmed'
    : !sources.length || ['C', 'unverified'].includes(quality) ? 'research_required'
      : fresh ? route.scope_only ? 'scope_rechecked' : 'workflow_rechecked' : 'prior_source_review';
  const documented = ['A', 'verified'].includes(quality) && evidence.farm_plan_status === 'plan_from_official_docs';
  const readiness = level === 'research_required' ? 'research_required'
    : (!route?.scope_only && (fresh || documented)) ? 'documented_path' : 'conditional_review';
  const readOnly = readiness !== 'documented_path';
  const scope = protocol.chains.slice(0, 3).join(', ') || 'chain not recorded';
  const product = route?.product ?? evidence.product ?? `${protocol.name} · exact product unverified`;
  const prerequisites = route?.access ?? `Match the official product, permissions, underlying asset and deployment. Snapshot chain context: ${scope}.`;
  const entry = route?.entry ?? evidence.activity ?? 'Find first-party documentation that identifies the deployed product and permitted users.';
  const exit = route?.exit ?? evidence.withdrawal ?? 'Require the exact exit documentation before any deposit or signature.';
  const risk = route?.risk ?? ((evidence.risks ?? []).slice(0, 3).map((item) => item.replaceAll('_', ' ')).join(' · ') ||
    'Product access, loss exposure and exit conditions need independent confirmation.');
  const stop = `Stop if the exact contract, eligibility, fees or usable exit remain unclear. Recheck if the documented risk or terms change.`;
  const holding = route?.holding ?? (readOnly ? 'Not applicable to the read-only review.' : 'Unknown. Confirm the selected product’s lock or settlement duration.');
  const capitalScenarios = route?.scenario && !readOnly ? scenarios : [];
  const capital = readOnly ? noSpend : {
    ...(capitalScenarios[0] ?? unknownMoney),
    basis: capitalScenarios.length ? 'Optional USD-equivalent illustration. Product minimum unverified.' : 'Unknown. Verify the selected route’s asset, minimum and size constraint.',
  };
  const capitalAtRisk = readOnly ? noSpend : {
    amount: capital.amount, unit: capital.unit, basis: 'The deployed principal can be lost. Gas, fees and refundable reserves are separate.',
  };
  const recoverable = readOnly ? noSpend : {
    ...unknownMoney, basis: 'Estimate from the exit quote and available liquidity. Refundable reserves are tracked separately.',
  };
  const minimum = route?.minimum ?? unknownMoney;
  const gas = readOnly ? noGas : route?.gas ? { ...route.gas, status: 'estimated' } : unknownGas;
  const charges = (route?.fees ?? []).map((fee) => ({ ...fee, source: fee.source ?? route.source }));
  const otherFees = readOnly ? noSpend : { ...unknownFees,
    basis: [charges.map((fee) => `${quote(fee)} (${fee.status})`).join(' · '), route?.reserve, unknownFees.basis].filter(Boolean).join(' '),
  };
  const costEvidence = [
    ...(!readOnly && route?.gas ? [{ ...route.gas, label: 'Network gas example', status: 'estimated', source: route.source }] : []),
    ...charges,
  ];
  const steps = [];
  function add(stage, title, action, minutes, phase = 'check') {
    const position = !readOnly && ['activity', 'monitor', 'exit'].includes(stage);
    const costStep = stage === 'activity';
    const text = action.replace(/\s+/g, ' ').trim();
    steps.push({
      stage, title, text, phase, minutes, product, prerequisites,
      capital_scenario: position ? capital : noSpend, capital_at_risk: position ? capitalAtRisk : noSpend,
      gas: costStep && position ? gas : stage === 'exit' && position ? unknownGas : noGas,
      other_fees: costStep && position ? otherFees : stage === 'exit' && position ? unknownFees : noSpend,
      cost_evidence: costStep ? costEvidence : [],
      holding_or_lock: stage === 'exit' ? holding : null, risk, exit_condition: exit,
      evidence_references: routeSources.length ? routeSources : sources.slice(0, 1),
      evidence_status: level,
    });
  }

  const primary = route?.source ?? sources[0];
  add('prepare', readOnly ? 'Identify the exact product' : 'Verify product and access',
    `${product}. ${prerequisites}${primary ? ` Source: ${primary}.` : ''}`, route?.access ? 7 : 8);
  if (!readOnly) {
    const known = costEvidence.map(quote).join(' · ');
    add('budget', 'Budget the assets and full exit',
      `Keep principal, fees and any refundable reserve separate. ${known ? `${known}. ` : ''}Verify the minimum and obtain current quotes for all remaining costs before selecting a size.`, known ? 8 : 6);
  }
  add('activity', readOnly ? 'Check the product-specific route' : 'Preview the initial position', entry,
    route?.entry ? 10 : 8, readOnly ? 'check' : 'conditional');
  if (!readOnly || route?.monitor) {
    add('monitor', 'Monitor the position and keep a record',
      route?.monitor ?? `Record the asset, quote, date and position or request receipt. Monitor which terms or liquidity changes affect this exit: ${exit}`, 5);
  }
  add('exit', readOnly ? 'Close the evidence gap' : 'Verify withdrawal and stop conditions',
    `${exit} ${stop}`, route?.holding ? 9 : 7);

  return {
    readiness, product, capital, capital_scenarios: capitalScenarios, minimum, gas,
    other_fees: otherFees, total_fees: readOnly ? noSpend : unknownMoney, cost_evidence: costEvidence,
    refundable_reserve: route?.reserve ?? null,
    hands_on_minutes: steps.reduce((total, step) => total + step.minutes, 0),
    time_basis: 'Analyst planning estimate. Excludes confirmations, queues, onboarding and ongoing monitoring.',
    holding_period: holding, capital_at_risk: capitalAtRisk, recoverable_capital: recoverable,
    eligibility: prerequisites, exit_conditions: exit, stop_conditions: stop, risk,
    evidence_status: level, source_references: sources,
    source_review: {
      attempted_at: route ? route.reviewed_at ?? routeReview.reviewed_at : null,
      checked_at: fresh ? route.reviewed_at ?? routeReview.reviewed_at : null,
      prior_checked_at: sources.length ? evidence.verification_date ?? null : null,
      checked_sources: fresh ? routeSources : [],
      claim: route?.claim ?? null,
    },
    steps,
  };
}
