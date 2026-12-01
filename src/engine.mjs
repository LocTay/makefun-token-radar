import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { ageDays, nonGenericFamilyPrefix, reviewCandidates, validateSnapshot } from './selection.mjs';
import { fitAllModels, predictAll, MODEL_CONFIG, MODEL_IDS } from './models.mjs';
import { empiricalRangeCalibration, familyHoldoutValidation, leaveCategoryOutValidation, leaveOneOutValidation, repeatedGroupedValidation, roundedValidation, selectModel } from './validation.mjs';
import { median, round } from './math.mjs';

function jsonBytes(value) {
  return Buffer.from(JSON.stringify(value, null, 2) + '\n', 'utf8');
}

function roundMoney(logValue) {
  const maxLog = Math.log(100_000_000_000_000);
  const safeLog = Math.max(Math.log(1), Math.min(maxLog, logValue));
  return Math.max(1, Math.min(100_000_000_000_000, Math.round(Math.exp(safeLog))));
}

function candidateFeatureValues(p, asOf) {
  const age = ageDays(asOf, p.listed_at);
  return {
    log_tvl: Math.log(p.tvl_usd),
    growth_asinh: p.change_7d === null ? null : Math.asinh(p.change_7d / 10),
    age_days: age,
    log_age: age === null ? null : Math.log1p(age),
    chain_count: p.chains.length,
    log_chain_count: Math.log1p(p.chains.length),
  };
}

function comparableDistance(candidate, peer, asOf) {
  const a = candidateFeatureValues(candidate, asOf);
  const b = candidateFeatureValues(peer, asOf);
  const growthGap = a.growth_asinh === null || b.growth_asinh === null ? 0 : Math.abs(a.growth_asinh - b.growth_asinh);
  const ageGap = a.log_age === null || b.log_age === null ? 0 : Math.abs(a.log_age - b.log_age) / 4;
  return Math.abs(a.log_tvl - b.log_tvl) + 0.25 * Math.abs(a.log_chain_count - b.log_chain_count) + 0.15 * growthGap + 0.1 * ageGap;
}

function modelComponents(predictions, selectedModel, protocol) {
  const prediction = predictions[selectedModel];
  const details = prediction.details || {};
  if (selectedModel === 'category_robust_multiple') {
    return [
      { driver: 'log_TVL_scale', log_contribution: Math.log(protocol.tvl_usd) },
      { driver: 'same_category_MCAPP_TVL_anchor', log_contribution: details.shrunk_category_log_ratio, category_peer_count: details.category_peer_count, peer_multiple: Math.exp(details.shrunk_category_log_ratio) },
    ];
  }
  if (selectedModel === 'tvl_median_ratio') {
    return [
      { driver: 'log_TVL_scale', log_contribution: Math.log(protocol.tvl_usd) },
      { driver: 'global_median_MCAP_TVL_anchor', log_contribution: details.ratio_log, peer_multiple: Math.exp(details.ratio_log) },
    ];
  }
  if (selectedModel === 'kit_starter') {
    return [
      { driver: 'log_TVL_scale', log_contribution: Math.log(protocol.tvl_usd) },
      { driver: 'starter_base_multiple', log_contribution: Math.log(0.25) },
      { driver: 'starter_growth_multiplier', log_contribution: Math.log(details.growth_multiplier), clipped_growth_pct: details.growth_pct },
      { driver: 'starter_maturity_multiplier', log_contribution: Math.log(details.maturity_multiplier), age_days: details.age_days },
    ];
  }
  if (selectedModel === 'robust_nearest_comparable') {
    return [
      {
        driver: 'nearest_comparable_weighted_median',
        predicted_log_mcap: prediction.log_value,
        pool: details.pool,
        comparable_count: details.neighbor_count,
        effective_neighbor_count: details.effective_neighbor_count,
        neighbors: details.neighbors.map((neighbor) => ({
          slug: neighbor.slug,
          category: neighbor.category,
          distance: neighbor.distance,
          weight: neighbor.weight,
          market_cap_usd: Math.round(Math.exp(neighbor.log_mcap)),
        })),
      },
      { driver: 'query_log_TVL', value: Math.log(protocol.tvl_usd), tvl_usd: protocol.tvl_usd },
      { driver: 'query_category', value: protocol.category },
    ];
  }
  if (selectedModel === 'robust_log_linear_ridge') {
    const rows = details.contributions || [];
    const parts = {
      log_tvl: 0,
      growth_asinh: 0,
      log_age: 0,
      log_chain_count: 0,
      growth_missing: 0,
      age_missing: 0,
      category: 0,
      intercept: 0,
    };
    for (const row of rows) {
      if (row.feature.startsWith('cat:')) parts.category += row.log_contribution;
      else if (Object.hasOwn(parts, row.feature)) parts[row.feature] += row.log_contribution;
    }
    return [
      { driver: 'log_TVL', log_contribution: parts.log_tvl },
      { driver: '7d_growth_transform', log_contribution: parts.growth_asinh, transformed_value: details.raw_features.growth_asinh, missing_indicator_effect: parts.growth_missing },
      { driver: 'protocol_age', log_contribution: parts.log_age, age_days: details.age_days, missing_indicator_effect: parts.age_missing },
      { driver: 'chain_breadth', log_contribution: parts.log_chain_count },
      { driver: 'category_effect', log_contribution: parts.category, category: details.category },
      { driver: 'model_intercept', log_contribution: parts.intercept },
    ];
  }
  if (selectedModel === 'shrunk_ensemble') {
    const a = modelComponents(predictions, 'category_robust_multiple', protocol);
    const b = modelComponents(predictions, 'robust_log_linear_ridge', protocol);
    const aLog = predictions.category_robust_multiple.log_value;
    const bLog = predictions.robust_log_linear_ridge.log_value;
    return [
      ...a.map((row) => ({ ...row, source_model: 'A', log_contribution: 0.5 * row.log_contribution })),
      ...b.map((row) => ({ ...row, source_model: 'B', log_contribution: 0.5 * row.log_contribution })),
      { driver: 'model_disagreement_log', log_contribution: 0, absolute_log_gap: Math.abs(aLog - bLog) },
    ];
  }
  return [];
}

function makeComparableList(p, comparables, asOf) {
  const peers = comparables.filter((q) => q.category === p.category);
  peers.sort((a, b) => comparableDistance(p, a, asOf) - comparableDistance(p, b, asOf) || (a.slug < b.slug ? -1 : a.slug > b.slug ? 1 : 0));
  return {
    category_peer_count: peers.length,
    slugs: peers.slice(0, 5).map((q) => q.slug),
  };
}

function riskFlags(p, selectionRow, sameCategoryPeers, looAbsQ90, categoryAbsQ90, predictions) {
  const flags = [];
  if (p.change_7d === null) flags.push('CHANGE_7D_MISSING');
  else if (Math.abs(p.change_7d) > 100) flags.push('CHANGE_7D_EXTREME_GT_100_PERCENT');
  if (p.listed_at === null) flags.push('AGE_MISSING');
  if (p.category === null) flags.push('CATEGORY_MISSING');
  if (p.chains.length === 0) flags.push('CHAIN_LIST_EMPTY');
  if (sameCategoryPeers < 5) flags.push('SPARSE_CATEGORY_COMPS');
  if (selectionRow.risk_flags.length) flags.push(...selectionRow.risk_flags);
  if (categoryAbsQ90 > looAbsQ90) flags.push('CATEGORY_TRANSFER_ERROR_WIDER_THAN_LOO');
  if (predictions.category_robust_multiple && predictions.robust_log_linear_ridge) {
    flags.push('MODEL_DISAGREEMENT_LOG_' + round(Math.abs(predictions.category_robust_multiple.log_value - predictions.robust_log_linear_ridge.log_value), 3));
  }
  return [...new Set(flags)];
}

function buildIntelligence(snapshot, snapshotHash, selection, comparables, validation, groupedValidation, familyValidation, selectionDecision, calibration, additionalPredictionSlugs = []) {
  const trainModels = fitAllModels(comparables, snapshot.as_of);
  const chosenModel = selectionDecision.selected;
  const modelMap = new Map(trainModels.map((m) => [m.id, m]));
  const bySlugReview = new Map(selection.review.map((r) => [r.slug, r]));
  const alreadyPredicted = new Set(selection.candidates.map((p) => p.slug));
  const additionalPredictions = snapshot.protocols.filter((p) => additionalPredictionSlugs.includes(p.slug) && !alreadyPredicted.has(p.slug));
  const looQ90 = calibration.loo_abs_log_error_q90;
  const categoryQ90 = calibration.category_holdout_abs_log_error_q90;
  const records = [...selection.candidates, ...additionalPredictions].map((p) => {
    const review = bySlugReview.get(p.slug);
    const all = predictAll(trainModels, p);
    if (chosenModel === 'shrunk_ensemble') {
      all.shrunk_ensemble.details = {
        fixed_weight_model_a: 0.5,
        fixed_weight_model_b: 0.5,
        model_a_log_value: all.category_robust_multiple.log_value,
        model_b_log_value: all.robust_log_linear_ridge.log_value,
      };
    }
    const selectedPrediction = all[chosenModel];
    const peerList = makeComparableList(p, comparables, snapshot.as_of);
    const useError = peerList.category_peer_count >= 8 ? looQ90 : Math.max(looQ90, categoryQ90);
    const pointLog = selectedPrediction.log_value;
    const lower = roundMoney(pointLog - useError);
    const upper = roundMoney(pointLog + useError);
    const missing = [];
    if (p.change_7d === null) missing.push('change_7d');
    if (p.listed_at === null) missing.push('listed_at');
    if (p.category === null) missing.push('category');
    if (!p.chains.length) missing.push('chains');
    const baseModel = all.category_robust_multiple.log_value;
    const linearModel = all.robust_log_linear_ridge.log_value;
    return {
      rank_by_value: 0,
      slug: p.slug,
      name: p.name,
      category: p.category,
      chains: p.chains,
      tvl_usd: p.tvl_usd,
      change_7d: p.change_7d,
      listed_at: p.listed_at,
      age_days: ageDays(snapshot.as_of, p.listed_at),
      token_evidence: { mcap_usd: p.mcap_usd, gecko_id: p.gecko_id, symbol: p.symbol },
      watchlist_status: review.watchlist ? 'mandatory_official_watchlist' : 'outside_watchlist_screened',
      candidate_evidence: {
        decision: review.decision,
        reason_codes: review.reason_codes,
        statement: review.watchlist
          ? 'The house watchlist includes this slug.'
          : review.decision === 'core_candidate'
            ? 'Snapshot records all three token fields as null and the observable snapshot exclusion rules passed. This is not proof that no token or parent product exists.'
            : 'This row remains ambiguous in the snapshot screen; its prediction is included only under the documented Stage 3A family-representative review policy.',
      },
      estimated_token_valuation_usd: roundMoney(pointLog),
      valuation_range_usd: { lower: lower, upper: upper, method: 'selected-model OOF absolute log-error envelope; no issuance probability implied' },
      confidence_indicator: {
        kind: 'evidence_and_empirical_error_profile',
        same_category_comparable_count: peerList.category_peer_count,
        total_valid_comparables: comparables.length,
        oof_loo_q90_abs_log_error: round(looQ90, 6),
        oof_category_holdout_q90_abs_log_error: round(categoryQ90, 6),
        interval_calibration_used: peerList.category_peer_count >= 8 ? 'leave-one-out' : 'wider_of_loo_and_category_holdout',
        missing_core_features: missing,
        model_disagreement_abs_log: round(Math.abs(baseModel - linearModel), 6),
        not_a_probability: true,
      },
      valuation_drivers: modelComponents(all, chosenModel, p),
      comparable_protocols: peerList,
      risk_indicators: riskFlags(p, review, peerList.category_peer_count, looQ90, categoryQ90, all),
      data_completeness: {
        snapshot_schema_fields_present: 10,
        predictive_feature_fields: 5,
        predictive_feature_fields_observed: 5 - missing.length,
        predictive_feature_completeness_fraction: round((5 - missing.length) / 5, 3),
        missing_core_features: missing,
        candidate_token_fields_all_null: p.mcap_usd === null && p.gecko_id === null && p.symbol === null,
      },
      token_issuance_probability: null,
      airdrop_profit_estimate_usd: null,
      model_predictions_usd: Object.fromEntries(MODEL_IDS.map((id) => [id, roundMoney(all[id].log_value)])),
    };
  });
  records.sort((a, b) => b.estimated_token_valuation_usd - a.estimated_token_valuation_usd || (a.slug < b.slug ? -1 : a.slug > b.slug ? 1 : 0));
  records.forEach((r, i) => { r.rank_by_value = i + 1; });

  return {
    schema: 'tokenscope/intelligence/v1',
    snapshot: { as_of: snapshot.as_of, sha256: snapshotHash, protocol_count: snapshot.protocols.length, watchlist_count: snapshot.watchlist.length, source: snapshot.source },
    model: {
      selected_model: chosenModel,
      selection: selectionDecision,
      valuation_target: 'cross-sectional implied token market capitalization, conditional on a hypothetical token launch',
      excluded_claims: { issuance_probability: null, airdrop_profit: null },
      calibration,
      parameters: chosenModel === 'shrunk_ensemble'
        ? { ensemble_weights_log_space: { category_robust_multiple: 0.5, robust_log_linear_ridge: 0.5 }, model_a: modelMap.get('category_robust_multiple').parameters, model_b: modelMap.get('robust_log_linear_ridge').parameters }
        : modelMap.get(chosenModel).parameters,
      training_comparables: comparables.length,
    },
    candidate_selection: selection.summary,
    validation_summary: {
      leave_one_out: validation.metrics,
      leave_category_out: groupedValidation.group_metrics,
      repeated_grouped_stability: selectionDecision.repeated_grouped_stability || null,
      related_family_holdout: familyValidation.metrics,
    },
    candidates: records,
    top10: records.slice(0, 10).map((r) => ({ rank: r.rank_by_value, slug: r.slug, name: r.name, category: r.category, estimated_token_valuation_usd: r.estimated_token_valuation_usd, range: r.valuation_range_usd, watchlist: r.watchlist_status === 'mandatory_official_watchlist' })),
  };
}

function csvCell(value) {
  const s = String(value ?? '');
  return '"' + s.replace(/"/g, '""') + '"';
}

export function runResearch(snapshotPath, outDir, additionalPredictionSlugs = []) {
  const raw = readFileSync(snapshotPath);
  const snapshotHash = createHash('sha256').update(raw).digest('hex').toUpperCase();
  const snapshot = JSON.parse(raw.toString('utf8'));
  const audit = validateSnapshot(snapshot);
  const selection = reviewCandidates(snapshot);
  const comparables = snapshot.protocols.filter((p) => p.mcap_usd > 0 && (p.gecko_id !== null || p.symbol !== null));
  if (comparables.length < 20) throw new Error('too few valid tokenized comparables for statistical model comparison');

  const loo = leaveOneOutValidation(comparables, snapshot.as_of);
  const categoryOut = leaveCategoryOutValidation(comparables, snapshot.as_of);
  const repeated = repeatedGroupedValidation(comparables, snapshot.as_of, 5, 5);
  const firstTokenCounts = new Map();
  for (const p of snapshot.protocols) {
    const key = nonGenericFamilyPrefix(p.name);
    if (!key) continue;
    firstTokenCounts.set(key, (firstTokenCounts.get(key) || 0) + 1);
  }
  const familyMap = new Map();
  for (const p of snapshot.protocols) {
    const key = nonGenericFamilyPrefix(p.name);
    if (key && firstTokenCounts.get(key) > 1) familyMap.set(p.slug, key);
  }
  const familyVal = familyHoldoutValidation(comparables, familyMap, snapshot.as_of);
  const decision = selectModel(loo, categoryOut);
  const calibration = empiricalRangeCalibration(loo, decision.selected, categoryOut);
  const perRepeat = repeated.repeats.map((r) => r.metrics[decision.selected].mae_log);
  decision.repeated_grouped_stability = {
    repeats: perRepeat.length,
    mean_mae_log: perRepeat.reduce((a, b) => a + b, 0) / perRepeat.length,
    min_mae_log: Math.min(...perRepeat),
    max_mae_log: Math.max(...perRepeat),
  };
  const intelligence = buildIntelligence(snapshot, snapshotHash, selection, comparables, loo, categoryOut, familyVal, decision, calibration, additionalPredictionSlugs);
  const validation = roundedValidation({
    schema: 'tokenscope/model-validation/v1',
    snapshot: { as_of: snapshot.as_of, sha256: snapshotHash, protocols: audit.protocolCount, comparable_count: comparables.length },
    models: {
      tvl_median_ratio: { description: 'TVL times training-fold global median MCAP/TVL ratio; robust TVL-only baseline.' },
      kit_starter: { description: 'Unmodified starter heuristic: 0.25x TVL, clipped 7d-growth multiplier, age maturity multiplier.' },
      category_robust_multiple: { description: 'Category median log-MCAP/TVL ratio shrunk toward global median with k=8.' },
      robust_nearest_comparable: { description: 'Exploratory challenger: same-category pool when it has at least 3 training rows, otherwise all comparables; robust-scaled feature distance and inverse-distance weighted median, k=7. Excluded from production model selection because it was added after the primary model set was established.' },
      robust_log_linear_ridge: { description: 'Huber IRLS log-linear ridge, alpha=8, asinh growth, log age/chain breadth, missing indicators, rare category pooling.' },
      shrunk_ensemble: { description: 'Fixed 50/50 average of Model A and B log-values; no weights fitted on validation.' },
    },
    model_config: MODEL_CONFIG,
    model_selection: decision,
    leave_one_out: loo,
    leave_category_out: categoryOut,
    repeated_grouped: repeated,
    repeated_name_family_holdout: familyVal,
    calibration,
    worst_loo_cases: Object.fromEntries(MODEL_IDS.map((id) => [id, loo.residuals[id].slice().sort((a, b) => b.absolute_log_error - a.absolute_log_error).slice(0, 10)])),
    cautions: [
      'Cross-sectional snapshot validation is not a temporal backtest.',
      'Category holdout is a transfer stress test; category peer effects are unavailable for held-out categories.',
      'The snapshot has no parentProtocol, so direct protocol-family leakage can only be grouped when repeated non-generic name prefixes are observable.',
      'Out-of-fold residual intervals describe this sample and do not guarantee future coverage.',
    ],
  });

  const output = {
    intelligence: intelligence,
    validation: validation,
    candidate_review: {
      schema: 'tokenscope/candidate-review/v1',
      snapshot: validation.snapshot,
      summary: selection.summary,
      rows: selection.review,
    },
  };
  mkdirSync(outDir, { recursive: true });
  writeFileSync(join(outDir, 'intelligence.json'), jsonBytes(output.intelligence));
  writeFileSync(join(outDir, 'model-validation.json'), jsonBytes(output.validation));
  writeFileSync(join(outDir, 'candidate-review.json'), jsonBytes(output.candidate_review));
  const header = ['slug', 'name', 'category', 'tvl_usd', 'watchlist', 'token_evidence', 'decision', 'reason_codes', 'risk_flags'];
  const csv = [header.map(csvCell).join(',')].concat(selection.review.map((r) => [
    r.slug, r.name, r.category, r.tvl_usd, r.watchlist, JSON.stringify(r.token_evidence), r.decision, r.reason_codes.join('|'), r.risk_flags.join('|'),
  ].map(csvCell).join(','))).join('\n') + '\n';
  writeFileSync(join(outDir, 'candidate-review.csv'), csvBytes(csv));
  return { intelligence: output.intelligence, validation: output.validation, candidateReview: output.candidate_review };
}

function csvBytes(text) {
  return Buffer.from(text, 'utf8');
}
