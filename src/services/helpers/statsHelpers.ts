import "server-only";

export function roundTo(value: number, decimals: number): number {
  const factor = 10 ** decimals;
  return Math.round((value + Number.EPSILON) * factor) / factor;
}

export function mean(values: number[]): number {
  if (values.length === 0) {
    return 0;
  }
  const sum = values.reduce((acc, v) => acc + v, 0);
  return sum / values.length;
}

/**
 * Computes Ordinary Least Squares (OLS) slope over 0-indexed positions.
 */
export function olsSlope(series: number[]): number {
  const n = series.length;
  if (n < 2) {
    return 0;
  }
  let sumX = 0;
  let sumY = 0;
  let sumXY = 0;
  let sumXX = 0;
  for (let i = 0; i < n; i += 1) {
    sumX += i;
    sumY += series[i];
    sumXY += i * series[i];
    sumXX += i * i;
  }
  const denominator = n * sumXX - sumX * sumX;
  if (denominator === 0) {
    return 0;
  }
  return roundTo((n * sumXY - sumX * sumY) / denominator, 2);
}

/**
 * Counts the trailing run of strict increases in a numeric series.
 */
export function trailingStrictIncreases(series: number[]): number {
  if (series.length < 2) {
    return 0;
  }
  let count = 0;
  for (let i = series.length - 1; i >= 1; i -= 1) {
    if (series[i] > series[i - 1]) {
      count += 1;
    } else {
      break;
    }
  }
  return count;
}
