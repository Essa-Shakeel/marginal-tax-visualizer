import { test } from 'node:test';
import assert from 'node:assert/strict';
import { RATES, combinedBrackets, analyze } from '../js/calc.js';

const near = (a, b, tol = 0.01) => assert.ok(Math.abs(a - b) <= tol, `expected ${b}, got ${a}`);
const simple = [{ from: 0, rate: 20 }, { from: 50000, rate: 30 }];

test('20% to 50000, then 30%: income 60000 pays 13000 (10000 + 3000)', () => {
  const r = analyze({ income: 60000, brackets: simple });
  near(r.total, 13000);
  near(r.average * 100, 21.67, 0.005); // 13000 / 60000 = 21.67%
  near(r.marginal, 0.3);
});

test('combined federal + Ontario table merges nine thresholds with summed rates', () => {
  const t = combinedBrackets();
  assert.deepEqual(t.map((b) => b.from), [0, 53891, 58523, 107785, 117045, 150000, 181440, 220000, 258482]);
  // federal 14 + Ontario 5.05 = 19.05, and so on up the table
  near(t[0].rate, 19.05, 1e-9);
  near(t[2].rate, 29.65, 1e-9); // federal 20.5 + Ontario 9.15
  near(t[8].rate, 46.16, 1e-9); // federal 33 + Ontario 13.16
  assert.equal(RATES.asOf, 2026);
});

test('income 100000 on the combined table: 53891 at 19.05%, 4632 at 23.15%, 41477 at 29.65%', () => {
  const r = analyze({ income: 100000, brackets: combinedBrackets() });
  // 10266.2355 + 1072.308 + 12297.9305
  near(r.total, 23636.474, 0.001);
  near(r.segments[0].amount, 53891, 1e-9);
  near(r.segments[2].amount, 41477, 1e-9);
  near(r.segments[3].amount, 0, 1e-9);
  near(r.marginal, 0.2965, 1e-9);
});

test('a $5000 raise at 100000 costs 1482.50 in tax, so take-home rises 3517.50', () => {
  const r = analyze({ income: 100000, brackets: combinedBrackets(), raise: 5000 });
  near(r.raise.extraTax, 1482.5, 1e-6); // 5000 x 29.65%
  near(r.raise.takeHome, 3517.5, 1e-6);
  near(r.raise.rate, 0.2965, 1e-9);
});

test('basic personal amount credit: 1000 at 10% cuts 60000 tax from 13000 to 12900', () => {
  const r = analyze({ income: 60000, brackets: simple, bpa: 1000, bpaRate: 10 });
  near(r.total, 12900);
});

test('zero income and empty table give zeros and no NaN', () => {
  const z = analyze({ income: 0, brackets: combinedBrackets(), raise: 0 });
  assert.equal(z.total, 0);
  assert.equal(z.average, 0);
  near(z.marginal, 0.1905, 1e-9);
  const e = analyze({ income: 50000, brackets: [] });
  assert.equal(e.total, 0);
  assert.ok(Number.isFinite(e.raise.rate));
});
