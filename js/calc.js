// Marginal and average tax from a bracket table. Pure functions, unit-tested in Node.
import { bracketTax, clamp, round } from './fin.js';

/**
 * Government figures, as marginal rates in percent by starting income. Verify for the current year.
 * The example preset merges these two tables into one combined table (see combinedBrackets).
 */
export const RATES = {
  asOf: 2026,
  federal: [
    { from: 0, rate: 14 }, { from: 58523, rate: 20.5 }, { from: 117045, rate: 26 },
    { from: 181440, rate: 29 }, { from: 258482, rate: 33 },
  ],
  ontario: [
    { from: 0, rate: 5.05 }, { from: 53891, rate: 9.15 }, { from: 107785, rate: 11.16 },
    { from: 150000, rate: 12.16 }, { from: 220000, rate: 13.16 },
  ],
};

/** Rate (percent) in force at income x: the last bracket whose start is at or below x. */
function rateAt(brackets, x) {
  let r = 0;
  for (const b of brackets) if (b.from <= x) r = b.rate;
  return r;
}

/** Sorted copy with numbers cleaned up. Negative thresholds and rates become 0. */
function sorted(list) {
  return (list || [])
    .map((b) => ({ from: Math.max(0, Number(b.from) || 0), rate: Math.max(0, Number(b.rate) || 0) }))
    .sort((a, b) => a.from - b.from);
}

/**
 * One table from several sets of brackets: every threshold from any set starts a new bracket,
 * and its rate is the sum of the rates in force in each set (percent).
 */
export function combinedBrackets(sets = [RATES.federal, RATES.ontario]) {
  const froms = [...new Set(sets.flatMap((s) => s.map((b) => b.from)))].sort((a, b) => a - b);
  return froms.map((from) => ({ from, rate: round(sets.reduce((t, s) => t + rateAt(sorted(s), from), 0), 4) }));
}

/**
 * Full result for one income.
 * inputs: income, brackets [{from, rate%}], bpa (basic personal amount, $), bpaRate (credit rate %), raise ($).
 */
export function analyze(inputs) {
  const i = inputs || {};
  const income = Math.max(0, Number(i.income) || 0);
  const brackets = sorted(i.brackets);
  const credit = (Math.max(0, Number(i.bpa) || 0) * clamp(Number(i.bpaRate) || 0, 0, 100)) / 100;
  const fracs = brackets.map((b) => ({ from: b.from, rate: b.rate / 100 }));
  const tax = (x) => Math.max(0, bracketTax(x, fracs) - credit);

  const segments = brackets.map((b, k) => {
    const to = k + 1 < brackets.length ? brackets[k + 1].from : Infinity;
    return { from: b.from, to, rate: b.rate, amount: Math.max(0, Math.min(income, to) - b.from) };
  });

  const raise = Math.max(0, Number(i.raise) || 0);
  const total = tax(income);
  const extraTax = tax(income + raise) - total;
  return {
    total,
    marginal: rateAt(brackets, income) / 100,
    average: income > 0 ? total / income : 0,
    segments,
    raise: { amount: raise, extraTax, takeHome: raise - extraTax, rate: raise > 0 ? extraTax / raise : 0 },
  };
}
