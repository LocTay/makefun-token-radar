import { fitAllModels, fitPreprocessor, MODEL_IDS, predictAll, vectorFor, weightedRidge } from '../src/models.mjs';
import { mean, median, medianAbsoluteDeviation } from '../src/math.mjs';

export const MODEL_B = 'robust_log_linear_ridge';
export const METHODS = {
  tvl_median_ratio: 'Global median log(MCAP/TVL) plus log TVL.',
  kit_starter: 'Frozen Kit growth and age-adjusted TVL multiple.',
  category_robust_multiple: 'Model A: category median log multiple partially pooled toward global with n/(n+8).',
  robust_nearest_comparable: 'Seven inverse-distance peers with weighted-median target and category preference.',
  [MODEL_B]: 'Model B: V2 Huber IRLS with ridge penalty 8 on shared fold-fitted features.',
  shrunk_ensemble: '50/50 log-space average of Model A and Model B.',
  ridge_squared: 'Squared-loss ridge with penalty 8 using the same features as Model B.',
  elastic_net: 'Squared loss divided by 2n plus 0.06 × (0.5 L1 + 0.25 squared L2); intercept unpenalized.',
  huber_tvl_offset: 'Huber IRLS for log(MCAP/TVL), with fixed unit TVL elasticity and the other shared numeric features only.',
  category_median_multiple: 'Unpooled category median log multiple when there are at least 5 training rows; global median otherwise.',
};

export const IDS = [...MODEL_IDS, 'ridge_squared', 'elastic_net', 'huber_tvl_offset', 'category_median_multiple'];

function dot(a, b) {
  return a.reduce((total, value, i) => total + value * b[i], 0);
}

function elasticNet(x, y) {
  const residuals = y.slice();
  const beta = Array(x[0].length).fill(0);
  const penalty = 0.03 * y.length;
  const norms = beta.map((_, j) => x.reduce((sum, v) => sum + v[j] ** 2, 0));
  for (let step = 0; step < 1000; step++) {
    let maxChange = 0;
    for (let j = 0; j < beta.length; j++) {
      const partial = x.reduce((sum, v, i) => sum + v[j] * residuals[i], 0) + norms[j] * beta[j];
      const updated = j === 0 ? partial / norms[j]
        : Math.sign(partial) * Math.max(0, Math.abs(partial) - penalty) / (norms[j] + penalty);
      const change = updated - beta[j];
      beta[j] = updated;
      maxChange = Math.max(maxChange, Math.abs(change));
      for (let i = 0; i < residuals.length; i++) residuals[i] -= x[i][j] * change;
    }
    if (maxChange < 1e-8) return beta;
  }
  throw new Error('Elastic Net did not converge');
}

function fitHuberOffset(x, y) {
  const columns = x[0].map((_, j) => j).filter((j) => j === 0 || x.some((row) => row[j] !== x[0][j]));
  const active = x.map((row) => columns.map((j) => row[j]));
  let beta = weightedRidge(active, y, y.map(() => 1), 0);
  for (let i = 0; i < 8; i++) {
    const residuals = y.map((value, j) => value - dot(active[j], beta));
    const center = median(residuals);
    const threshold = 1.345 * Math.max(1e-6, 1.4826 * medianAbsoluteDeviation(residuals));
    const weights = residuals.map((value) => Math.min(1, threshold / Math.abs(value - center)));
    beta = weightedRidge(active, y, weights, 0);
  }
  return (vector) => dot(columns.map((j) => vector[j]), beta);
}

export function fitPanel(train, asOf) {
  const legacy = fitAllModels(train, asOf);
  const prep = fitPreprocessor(train, asOf);
  const vector = (p) => vectorFor(p, asOf, prep).vector;
  const x = train.map(vector);
  const y = train.map((p) => Math.log(p.mcap_usd));
  const ridge = weightedRidge(x, y, y.map(() => 1), 8);
  const elastic = elasticNet(x, y);
  const offsetVector = (v) => [1, ...v.slice(2, 7)];
  const ratios = train.map((p, i) => y[i] - Math.log(p.tvl_usd));
  const offset = fitHuberOffset(x.map(offsetVector), ratios);
  const global = median(ratios);
  const byCategory = Map.groupBy(train.map((p, i) => ({ category: p.category, ratio: ratios[i] })), (row) => row.category);
  const multiples = new Map([...byCategory].filter(([, peers]) => peers.length >= 5)
    .map(([category, peers]) => [category, median(peers.map((r) => r.ratio))]));
  return (p) => {
    const legacyPrediction = predictAll(legacy, p);
    const v = vector(p);
    const logTvl = Math.log(p.tvl_usd);
    return {
      ...Object.fromEntries(MODEL_IDS.map((id) => [id, legacyPrediction[id].log_value])),
      ridge_squared: dot(v, ridge),
      elastic_net: dot(v, elastic),
      huber_tvl_offset: logTvl + offset(offsetVector(v)),
      category_median_multiple: logTvl + (multiples.get(p.category) ?? global),
    };
  };
}
