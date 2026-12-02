const documentedRoutes = {
  'steakhouse-financial': {
    source: 'https://app.steakhouse.financial/earn/1/0xbEEf0c18715ACDdC14a3123a608F491319F1C28C/safe-x-smokehouse-usdt',
    route: 'Ethereum · Safe x Smokehouse USDT · Morpho V1',
    action: 'For ordinary vault use, preview the USDT supply. Compare the quoted shares with the underlying, confirm only the exact USDT allowance needed, and preview a withdrawal before any supply.',
    eligibility: 'Ethereum-compatible wallet with canonical Ethereum USDT and ETH for gas; verify access terms, available capacity and the exact vault address shown on the official page.',
    illustrative: true,
    asset: 'USDT', fees: 'Official vault page lists 11.50% performance fee and 0% management fee for this vault. Recheck the current fee and basis before use.',
  },
  byreal: {
    source: 'https://docs.byreal.io/resources/knowledge/fees',
    route: 'Solana · existing Byreal concentrated-liquidity pool',
    action: 'For a genuine liquidity position, choose a range and preview both deposit assets, share exposure and withdrawal composition. Check whether required token accounts and tick arrays already exist.',
    eligibility: 'Solana-compatible wallet, SOL for network fees and the two verified pool mints for the chosen range. Check pool access and the official program ID.',
    illustrative: true,
    asset: 'USD-equivalent across both pool assets', fees: 'Official docs list no platform fee for liquidity provision in an existing pool. Account rent can be refundable; tick initialization and swaps may add nonrefundable costs.',
    gas: { min: 0.00002, max: 0.00004, unit: 'SOL', basis: 'Example assumes two network transactions at the documented 0.00001–0.00002 SOL each. Excludes priority, extra transactions, account rent, and ticks.' },
  },
  't3tris-finance': {
    source: 'https://docs.t3tris.finance/depositors/redeem/',
    route: 'T3tris · selected curator vault', asset: 'the vault’s underlying asset',
    action: 'Preview deposit and redeem for the same vault. Record the share conversion and verify that the curator settles requests before assets can be claimed.',
    eligibility: 'Confirm the vault-specific chain, supported wallet, underlying asset and public or whitelist status. Verify that both deposits and redemptions are enabled.',
    fees: 'An exit fee, if set, applies at settlement. Check the selected vault’s quote and fee schedule.',
  },
  'felix-cdp': {
    source: 'https://usefelix.gitbook.io/docs/lending-products/quickstart/earning-feusd-yield',
    route: 'HyperEVM · Felix feUSD Stability Pool', asset: 'canonical feUSD',
    action: 'Inspect the selected Stability Pool and preview how a deposit would change exposure. A liquidation can burn deposited feUSD and return volatile collateral. Do not size the position as a cash equivalent.',
    eligibility: 'Verify the HyperEVM deployment and pool branch, compatible wallet, canonical feUSD and native gas. Check current access and market notices.',
  },
};

function productChecks(category = '') {
  if (/curator|allocator/i.test(category)) return ['Check asset, curator, allocations, caps and any role or timelock.', 'Monitor available liquidity, NAV/share price and pending curator changes.'];
  if (/lending|CDP|collateral/i.test(category)) return ['Check asset, oracle, utilization, rates and liquidation threshold before sizing any position.', 'Monitor borrow health, oracle changes and available withdrawal liquidity.'];
  if (/dex|liquidity manager/i.test(category)) return ['Match program/pool, exact token addresses, fee tier, depth and range exposure.', 'Monitor price range, inventory change and withdrawal composition.'];
  if (/RWA/i.test(category)) return ['Confirm issuer, asset backing, access restrictions and settlement rules.', 'Monitor NAV, issuer notices and the redemption queue.'];
  if (/staking/i.test(category)) return ['Match the staking asset and operator. Check lock, slashing and unbonding.', 'Monitor operator changes, slashing exposure and the withdrawal queue.'];
  if (/yield|basis/i.test(category)) return ['Trace yield to its underlying venue, asset, maturity and any leverage.', 'Monitor backing assets, liquidity, maturity and strategy changes.'];
  return ['Confirm the actual user-facing product, permitted access and who controls the contracts.', 'Monitor product status, terms and permissions before any change in exposure.'];
}

const quotePending = 'Research required: obtain a current quote for entry and exit on the exact chain.';
const zeroGas = { min: 0, max: 0, unit: 'USD', basis: 'Read-only path uses no transactions.' };

export function buildFarmPlan(protocol, evidence) {
  const quality = evidence.evidence_quality ?? evidence.verification_status;
  const route = documentedRoutes[protocol.slug];
  const sources = [...new Set([...(evidence.sources ?? []), ...(route ? [route.source] : [])])];
  const documented = sources.length && ['A', 'verified'].includes(quality) && evidence.farm_plan_status === 'plan_from_official_docs';
  const readiness = !sources.length || ['C', 'unverified'].includes(quality) ? 'research_required'
    : route || documented ? 'documented_path' : 'conditional_review';
  const readOnly = readiness !== 'documented_path';
  const scope = protocol.chains.slice(0, 3).join(', ') || 'chain mapping pending';
  const [preflight, monitoring] = productChecks(protocol.category ?? '');
  const activity = route?.action ?? evidence.activity ?? 'Match the exact slug to first-party documentation before considering any user action.';
  const withdrawal = evidence.withdrawal ?? 'Research required: locate first-party withdrawal terms for the exact deployment.';
  const eligibility = route?.eligibility ?? `Research required: confirm the product’s supported chain and wallet, current access, jurisdiction and any KYC or whitelist. Snapshot chains: ${scope}.`;
  const stop = `Stop if the official contract, eligibility, total costs or usable exit cannot be verified. Reassess if ${evidence.risks?.slice(0, 2).map((risk) => risk.replaceAll('_', ' ')).join(' or ') || 'the deployment or terms'} changes.`;
  const steps = [];
  function add(title, text, minutes, phase = 'check') {
    steps.push({ title, text: text.replace(/\s+/g, ' ').trim(), minutes, phase });
  }
  const primary = route?.source ?? sources[0];
  add('Verify product and contracts', `${protocol.name}: ${evidence.product ?? 'Confirm the product and exact protocol identity.'} Match the official website and contract or program ID to the exact chain.${primary ? ` Source: ${primary}.` : ''}`, 8);
  add('Check access and deployment', `${eligibility} ${preflight}`, 8);
  if (!readOnly) add('Prepare the asset and cost estimate', route
    ? `For ${route.route}, note ${route.asset} separately from gas. Preview entry and exit fees and confirm the loss limit.${route.gas ? ` ${route.gas.min}–${route.gas.max} ${route.gas.unit}: ${route.gas.basis}` : ''}${route.fees ? ` ${route.fees}` : ''}`
    : 'Use the documented deployment to identify the input asset, fee currency, minimum and exact entry and exit costs. Keep principal separate from fees.', 6);
  add(readOnly ? 'Review the documented activity' : 'Preview the core workflow', activity, 10, readOnly ? 'check' : 'conditional');
  if (readiness !== 'research_required') add('Monitor and keep a record', `${monitoring} Record the selected market, quotes and source date. For any genuine future position, keep its receipt and exit terms.`, 5);
  add('Verify exit and stop conditions', `${withdrawal} ${stop}`, 8);

  const capital = route?.illustrative ? { amount: 100, unit: route.asset === 'USDT' ? 'USDT' : 'USD equivalent', basis: `Illustrative position only on ${route.route}. Assumes the minimum, fee budget and eligibility are verified. This is neither a minimum nor a recommendation.` }
    : readOnly ? { amount: 0, unit: 'USD', basis: 'Read-only preflight. No on-chain position assumed.' }
      : { amount: null, unit: null, basis: 'Research required: choose an exact product, asset, minimum and personal loss limit first.' };
  return {
    readiness, capital, gas: readOnly ? zeroGas : route?.gas ?? { min: null, max: null, unit: null, basis: quotePending },
    other_fees: readOnly ? { amount: 0, unit: 'USD', basis: 'No protocol fees during read-only review. Any later route needs a new quote.' }
      : { amount: null, unit: null, basis: route?.fees ?? 'Research required: verify protocol, swap, bridge and exit fees for the selected deployment.' },
    total_fees: readOnly ? { amount: 0, unit: 'USD' } : { amount: null, unit: null },
    hands_on_minutes: steps.reduce((total, step) => total + step.minutes, 0),
    time_basis: 'Analyst preflight estimate, summed from steps. Excludes confirmations, settlement, KYC and monitoring after entry.',
    holding_period: readOnly ? 'Not applicable to read-only review.' : 'Research required: use the product terms, available liquidity and your exit constraints. No reward-related duration assumed.',
    capital_at_risk: { amount: capital.amount, unit: capital.unit, basis: readOnly ? 'No on-chain exposure.' : 'The full deployed principal may be lost. Fees are separate.' },
    eligibility, exit_conditions: withdrawal, stop_conditions: stop,
    evidence_status: evidence.farm_plan_status ?? 'research_only_unverified', source_references: sources, steps,
  };
}
