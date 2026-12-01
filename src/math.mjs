export function mean(values) {
  if (!values.length) return null;
  return values.reduce((a, b) => a + b, 0) / values.length;
}

export function median(values) {
  if (!values.length) return null;
  const s = values.slice().sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

export function quantile(values, p) {
  if (!values.length) return null;
  if (!(p >= 0 && p <= 1)) throw new RangeError('p must be in [0, 1]');
  const s = values.slice().sort((a, b) => a - b);
  const h = (s.length - 1) * p;
  const lo = Math.floor(h);
  const hi = Math.ceil(h);
  return s[lo] + (s[hi] - s[lo]) * (h - lo);
}

export function nearestRankQuantile(values, p) {
  if (!values.length) return null;
  const s = values.slice().sort((a, b) => a - b);
  return s[Math.max(0, Math.min(s.length - 1, Math.ceil(p * s.length) - 1))];
}

export function medianAbsoluteDeviation(values) {
  const m = median(values);
  if (m === null) return null;
  return median(values.map((v) => Math.abs(v - m)));
}

function ranks(values) {
  const indexed = values.map((value, index) => ({ value, index }));
  indexed.sort((a, b) => a.value - b.value || a.index - b.index);
  const out = new Array(values.length);
  let start = 0;
  while (start < indexed.length) {
    let end = start + 1;
    while (end < indexed.length && indexed[end].value === indexed[start].value) end++;
    const rank = ((start + 1) + end) / 2;
    for (let i = start; i < end; i++) out[indexed[i].index] = rank;
    start = end;
  }
  return out;
}

function pearson(a, b) {
  const am = mean(a);
  const bm = mean(b);
  if (am === null || bm === null) return null;
  let cross = 0;
  let aa = 0;
  let bb = 0;
  for (let i = 0; i < a.length; i++) {
    const x = a[i] - am;
    const y = b[i] - bm;
    cross += x * y;
    aa += x * x;
    bb += y * y;
  }
  if (aa === 0 || bb === 0) return 0;
  return cross / Math.sqrt(aa * bb);
}

export function spearman(actual, predicted) {
  if (actual.length !== predicted.length || actual.length < 2) return null;
  return pearson(ranks(actual), ranks(predicted));
}

export function regressionMetrics(actual, predicted) {
  if (actual.length !== predicted.length || !actual.length) throw new Error('metric vectors must have equal non-zero lengths');
  const errors = predicted.map((p, i) => p - actual[i]);
  const absolute = errors.map(Math.abs);
  return {
    n: actual.length,
    mae_log: mean(absolute),
    median_absolute_log_error: median(absolute),
    rmse_log: Math.sqrt(mean(errors.map((e) => e * e))),
    spearman: spearman(actual, predicted),
    median_multiplicative_error: Math.exp(median(absolute)),
    within_2x: absolute.filter((e) => e <= Math.log(2)).length / absolute.length,
    within_5x: absolute.filter((e) => e <= Math.log(5)).length / absolute.length,
  };
}

export function solveLinear(matrix, vector) {
  const n = vector.length;
  const a = matrix.map((row, i) => row.slice().concat([vector[i]]));
  for (let col = 0; col < n; col++) {
    let pivot = col;
    for (let row = col + 1; row < n; row++) {
      if (Math.abs(a[row][col]) > Math.abs(a[pivot][col])) pivot = row;
    }
    if (pivot !== col) {
      [a[pivot], a[col]] = [a[col], a[pivot]];
    }
    if (Math.abs(a[col][col]) < 1e-12) a[col][col] = 1e-8;
    const div = a[col][col];
    if (Math.abs(div) < 1e-14) throw new Error('singular normal equation');
    for (let j = col; j <= n; j++) a[col][j] /= div;
    for (let row = 0; row < n; row++) {
      if (row === col) continue;
      const factor = a[row][col];
      if (factor === 0) continue;
      for (let j = col; j <= n; j++) a[row][j] -= factor * a[col][j];
    }
  }
  return a.map((row) => row[n]);
}

export function deterministicHash(text, seed) {
  let h = (2166136261 ^ seed) >>> 0;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h >>> 0;
}

export function round(value, digits = 6) {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}
