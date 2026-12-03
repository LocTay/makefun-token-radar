import { mean, median, medianAbsoluteDeviation, solveLinear } from './math.mjs';
import { ageDays } from './selection.mjs';

const RIDGE_ALPHA = 8;
const HUBER_K = 1.345;
const HUBER_STEPS = 8;
const RARE_CATEGORY_MIN = 5;
const CATEGORY_SHRINK_K = 8;
const NEIGHBOR_K = 7;
const NEIGHBOR_CATEGORY_PENALTY = 1.25;

function logRatio(p) {
  return Math.log(p.mcap_usd) - Math.log(p.tvl_usd);
}

function globalLogRatio(train) {
  return median(train.map(logRatio));
}

export function fitTvlBaseline(train) {
  const ratio = globalLogRatio(train);
  return {
    id: 'tvl_median_ratio',
    parameters: { global_median_log_mcap_tvl: ratio },
    predict(p) {
      return { log_value: Math.log(p.tvl_usd) + ratio, details: { ratio_log: ratio } };
    },
  };
}

export function fitKitStarter(train, asOf) {
  const baseMultiple = 0.25;
  const growthWeight = 0.5;
  const growthFloor = -60;
  const growthCap = 120;
  const maturityFloor = 0.6;
  const maturityRange = 0.4;
  const maturityDays = 1095;
  const unknownAgeDays = 365;
  return {
    id: 'kit_starter',
    parameters: { baseMultiple, growthWeight, growthFloor, growthCap, maturityFloor, maturityRange, maturityDays, unknownAgeDays },
    predict(p) {
      const age = ageDays(asOf, p.listed_at);
      const growth = p.change_7d === null ? 0 : Math.max(growthFloor, Math.min(growthCap, p.change_7d));
      const growthMultiplier = 1 + growth / 100 * growthWeight;
      const ageUsed = age === null ? unknownAgeDays : age;
      const maturityMultiplier = maturityFloor + Math.min(maturityDays, Math.max(0, ageUsed)) / maturityDays * maturityRange;
      const logValue = Math.log(p.tvl_usd * baseMultiple * growthMultiplier * maturityMultiplier);
      return { log_value: logValue, details: { growth_pct: growth, growth_multiplier: growthMultiplier, maturity_multiplier: maturityMultiplier, age_days: age } };
    },
  };
}

export function fitModelA(train) {
  const global = globalLogRatio(train);
  const byCategory = new Map();
  for (const p of train) {
    const category = p.category || '__UNKNOWN__';
    if (!byCategory.has(category)) byCategory.set(category, []);
    byCategory.get(category).push(logRatio(p));
  }
  const summaries = new Map();
  for (const [category, ratios] of byCategory) {
    const n = ratios.length;
    const weight = n / (n + CATEGORY_SHRINK_K);
    const rawMedian = median(ratios);
    summaries.set(category, {
      n,
      raw_median_log_ratio: rawMedian,
      shrink_weight: weight,
      shrunk_log_ratio: weight * rawMedian + (1 - weight) * global,
    });
  }
  return {
    id: 'category_robust_multiple',
    parameters: { global_median_log_ratio: global, category_shrink_k: CATEGORY_SHRINK_K },
    predict(p) {
      const category = p.category || '__UNKNOWN__';
      const peer = summaries.get(category);
      const categoryLogRatio = peer ? peer.shrunk_log_ratio : global;
      return {
        log_value: Math.log(p.tvl_usd) + categoryLogRatio,
        details: {
          category,
          category_peer_count: peer ? peer.n : 0,
          raw_category_median_log_ratio: peer ? peer.raw_median_log_ratio : null,
          shrink_weight: peer ? peer.shrink_weight : 0,
          shrunk_category_log_ratio: categoryLogRatio,
          global_log_ratio: global,
        },
      };
    },
  };
}

function rawFeatures(p, asOf) {
  const age = ageDays(asOf, p.listed_at);
  const growth = p.change_7d === null ? null : Math.asinh(p.change_7d / 10);
  return {
    log_tvl: Math.log(p.tvl_usd),
    growth_asinh: growth,
    log_age: age === null ? null : Math.log1p(age),
    log_chain_count: Math.log1p(p.chains.length),
    growth_missing: p.change_7d === null ? 1 : 0,
    age_missing: age === null ? 1 : 0,
    category: p.category || '__UNKNOWN__',
  };
}

function fitPreprocessor(train, asOf) {
  const ages = train.map((p) => ageDays(asOf, p.listed_at)).filter((x) => x !== null).map(Math.log1p);
  const ageMedian = median(ages) ?? 0;
  const raw = train.map((p) => rawFeatures(p, asOf));
  const numericKeys = ['log_tvl', 'growth_asinh', 'log_age', 'log_chain_count', 'growth_missing', 'age_missing'];
  const numeric = {};
  for (const key of numericKeys) {
    const values = raw.map((r) => r[key]).filter((x) => x !== null);
    numeric[key] = { mean: mean(values) ?? 0, scale: Math.sqrt(mean(values.map((x) => (x - (mean(values) ?? 0)) ** 2)) || 0) || 1 };
  }
  const categoryCounts = new Map();
  for (const r of raw) categoryCounts.set(r.category, (categoryCounts.get(r.category) || 0) + 1);
  const frequent = [...categoryCounts].filter(([, n]) => n >= RARE_CATEGORY_MIN).map(([c]) => c).sort();
  const baseline = frequent[0] || null;
  const categories = frequent.slice(baseline === null ? 0 : 1).map((c) => 'cat:' + c);
  categories.push('cat:__RARE_OR_UNSEEN__');
  return { ageMedian, numeric, frequent: new Set(frequent), baseline, numericKeys, categoryFeatures: categories };
}

function vectorFor(p, asOf, prep) {
  const age = ageDays(asOf, p.listed_at);
  const raw = rawFeatures(p, asOf);
  const vector = [1];
  const names = ['intercept'];
  for (const key of prep.numericKeys) {
    const value = raw[key] === null
      ? (key === 'growth_asinh' ? prep.numeric.growth_asinh.mean : prep.ageMedian)
      : raw[key];
    vector.push((value - prep.numeric[key].mean) / prep.numeric[key].scale);
    names.push(key);
  }
  const category = raw.category;
  const isRare = !prep.frequent.has(category);
  for (const feature of prep.categoryFeatures) {
    if (feature === 'cat:__RARE_OR_UNSEEN__') vector.push(isRare ? 1 : 0);
    else vector.push(category === feature.slice(4) ? 1 : 0);
    names.push(feature);
  }
  return { vector, names, raw: { ...raw, log_age: raw.log_age === null ? prep.numeric.log_age.mean : raw.log_age }, age };
}

function dot(a, b) {
  let total = 0;
  for (let i = 0; i < a.length; i++) total += a[i] * b[i];
  return total;
}

function weightedRidge(x, y, weights, alpha) {
  const cols = x[0].length;
  const a = Array.from({ length: cols }, () => new Array(cols).fill(0));
  const b = new Array(cols).fill(0);
  for (let i = 0; i < x.length; i++) {
    const wi = weights[i];
    for (let j = 0; j < cols; j++) {
      b[j] += wi * x[i][j] * y[i];
      for (let k = 0; k < cols; k++) a[j][k] += wi * x[i][j] * x[i][k];
    }
  }
  for (let j = 1; j < cols; j++) a[j][j] += alpha;
  a[0][0] += 1e-8;
  return solveLinear(a, b);
}

export function fitModelB(train, asOf) {
  if (train.length < 8) throw new Error('Model B needs at least 8 training comparables');
  const prep = fitPreprocessor(train, asOf);
  const rows = train.map((p) => vectorFor(p, asOf, prep));
  const x = rows.map((r) => r.vector);
  const y = train.map((p) => Math.log(p.mcap_usd));
  let weights = new Array(train.length).fill(1);
  let beta = weightedRidge(x, y, weights, RIDGE_ALPHA);
  for (let step = 0; step < HUBER_STEPS; step++) {
    const residuals = y.map((value, i) => value - dot(x[i], beta));
    const center = median(residuals) ?? 0;
    const scale = Math.max(1e-6, 1.4826 * (medianAbsoluteDeviation(residuals) ?? 0));
    const threshold = HUBER_K * scale;
    const next = residuals.map((r) => Math.abs(r - center) <= threshold ? 1 : threshold / Math.abs(r - center));
    beta = weightedRidge(x, y, next, RIDGE_ALPHA);
    weights = next;
  }
  return {
    id: 'robust_log_linear_ridge',
    parameters: {
      ridge_alpha: RIDGE_ALPHA,
      huber_k: HUBER_K,
      huber_steps: HUBER_STEPS,
      rare_category_minimum: RARE_CATEGORY_MIN,
      feature_names: rows[0].names,
      coefficients: beta,
      category_baseline: prep.baseline,
      frequent_categories: [...prep.frequent].sort(),
      standardization: prep.numeric,
      age_imputation_log_median: prep.ageMedian,
      transformations: {
        tvl: 'log(tvl_usd), standardized on training fold',
        growth: 'asinh(change_7d / 10); null imputed from training mean with missing indicator',
        age: 'log1p(age_days); null imputed from training median with missing indicator',
        chains: 'log1p(chains.length), standardized on training fold',
        category: 'one-hot categories with training count >= 5; other/unseen pooled; ridge shrinkage',
        loss: 'Huber IRLS on log market cap plus ridge penalty',
      },
    },
    predict(p) {
      const f = vectorFor(p, asOf, prep);
      const contributions = f.vector.map((value, i) => ({ feature: f.names[i], value, coefficient: beta[i], log_contribution: value * beta[i] }));
      return { log_value: dot(f.vector, beta), details: { contributions, raw_features: f.raw, category: f.raw.category, age_days: f.age } };
    },
  };
}

function weightedMedian(values, weights) {
  const rows = values.map((value, index) => ({ value, weight: weights[index] })).sort((a, b) => a.value - b.value);
  const total = rows.reduce((sum, row) => sum + row.weight, 0);
  let sum = 0;
  for (const row of rows) {
    sum += row.weight;
    if (sum >= total / 2) return row.value;
  }
  return rows[rows.length - 1].value;
}

export function fitNearestComparable(train, asOf) {
  const keys = ['log_tvl', 'growth_asinh', 'log_age', 'log_chain_count'];
  const rawRows = train.map((p) => ({
    p,
    log_tvl: Math.log(p.tvl_usd),
    growth_asinh: p.change_7d === null ? null : Math.asinh(p.change_7d / 10),
    log_age: ageDays(asOf, p.listed_at) === null ? null : Math.log1p(ageDays(asOf, p.listed_at)),
    log_chain_count: Math.log1p(p.chains.length),
    target: Math.log(p.mcap_usd),
  }));
  const centers = {};
  const scales = {};
  for (const key of keys) {
    const values = rawRows.map((r) => r[key]).filter((x) => x !== null);
    const center = median(values) ?? 0;
    const mad = medianAbsoluteDeviation(values) ?? 0;
    const robust = mad * 1.4826;
    const spread = Math.sqrt(mean(values.map((x) => (x - center) ** 2)) || 0);
    centers[key] = center;
    scales[key] = robust > 1e-8 ? robust : spread > 1e-8 ? spread : 1;
  }
  function distance(candidate, row) {
    const values = {
      log_tvl: Math.log(candidate.tvl_usd),
      growth_asinh: candidate.change_7d === null ? null : Math.asinh(candidate.change_7d / 10),
      log_age: ageDays(asOf, candidate.listed_at) === null ? null : Math.log1p(ageDays(asOf, candidate.listed_at)),
      log_chain_count: Math.log1p(candidate.chains.length),
    };
    let squares = 0;
    let n = 0;
    for (const key of keys) {
      if (values[key] === null || row[key] === null) continue;
      const delta = (values[key] - row[key]) / scales[key];
      squares += delta * delta;
      n++;
    }
    const numeric = n ? Math.sqrt(squares / n) : 0;
    return numeric + (candidate.category === row.p.category ? 0 : NEIGHBOR_CATEGORY_PENALTY);
  }
  return {
    id: 'robust_nearest_comparable',
    parameters: { k: NEIGHBOR_K, category_mismatch_penalty: NEIGHBOR_CATEGORY_PENALTY, feature_scales: scales, distance: 'RMS of train-only median/MAD standardized log TVL, asinh growth, log age and log chain count; null features omitted', aggregation: 'inverse-distance weighted median of log market cap' },
    predict(p) {
      const categoryPeers = rawRows.filter((r) => r.p.category === p.category);
      const pool = categoryPeers.length >= 3 ? categoryPeers : rawRows;
      const nearest = pool.map((r) => ({ row: r, distance: distance(p, r) }))
        .sort((a, b) => a.distance - b.distance || (a.row.p.slug < b.row.p.slug ? -1 : a.row.p.slug > b.row.p.slug ? 1 : 0))
        .slice(0, Math.min(NEIGHBOR_K, pool.length));
      const weights = nearest.map((x) => 1 / (0.25 + x.distance));
      const estimate = weightedMedian(nearest.map((x) => x.row.target), weights);
      const weightSum = weights.reduce((a, b) => a + b, 0);
      const effectiveN = weightSum * weightSum / weights.reduce((a, b) => a + b * b, 0);
      return {
        log_value: estimate,
        details: {
          category_peer_count: categoryPeers.length,
          pool: categoryPeers.length >= 3 ? 'same_category' : 'all_categories',
          neighbor_count: nearest.length,
          effective_neighbor_count: effectiveN,
          neighbors: nearest.map((x, i) => ({ slug: x.row.p.slug, category: x.row.p.category, distance: x.distance, weight: weights[i], log_mcap: x.row.target })),
        },
      };
    },
  };
}

export function fitAllModels(train, asOf) {
  return [
    fitTvlBaseline(train),
    fitKitStarter(train, asOf),
    fitModelA(train),
    fitNearestComparable(train, asOf),
    fitModelB(train, asOf),
  ];
}

export function predictAll(models, protocol) {
  const predictions = {};
  for (const model of models) predictions[model.id] = model.predict(protocol);
  const modelA = predictions.category_robust_multiple.log_value;
  const modelB = predictions.robust_log_linear_ridge.log_value;
  predictions.shrunk_ensemble = {
    log_value: 0.5 * modelA + 0.5 * modelB,
    details: {
      fixed_weight_model_a: 0.5,
      fixed_weight_model_b: 0.5,
      model_a_log_value: modelA,
      model_b_log_value: modelB,
    },
  };
  return predictions;
}

export const MODEL_IDS = ['tvl_median_ratio', 'kit_starter', 'category_robust_multiple', 'robust_nearest_comparable', 'robust_log_linear_ridge', 'shrunk_ensemble'];
export const SELECTION_MODEL_IDS = ['tvl_median_ratio', 'kit_starter', 'category_robust_multiple', 'robust_log_linear_ridge', 'shrunk_ensemble'];
export const MODEL_CONFIG = { RIDGE_ALPHA, HUBER_K, HUBER_STEPS, RARE_CATEGORY_MIN, CATEGORY_SHRINK_K, NEIGHBOR_K, NEIGHBOR_CATEGORY_PENALTY };

export { fitPreprocessor, vectorFor, weightedRidge };
