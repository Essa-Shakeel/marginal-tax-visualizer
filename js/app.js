// UI wiring for Marginal vs Average Tax.
import { $, money, pct, readForm, onInput, kpis, table, rowEditor, seg, ready } from './ui.js';
import { barChart } from './chart.js';
import { analyze, combinedBrackets } from './calc.js';

const EXAMPLE = combinedBrackets().map((b) => ({ from: b.from, rate: b.rate }));
const CUSTOM = [{ from: 0, rate: 0 }];

const editor = rowEditor($('#brackets'), {
  columns: [
    { key: 'from', label: 'Income from ($)', type: 'number', min: 0 },
    { key: 'rate', label: 'Marginal rate (%)', type: 'number', min: 0 },
  ],
  rows: EXAMPLE,
  blank: { from: 0, rate: 0 },
  addLabel: '+ Add bracket',
  onChange: () => render(),
});

seg($('#preset'), [['example', 'Example: federal + Ontario'], ['custom', 'Custom']], 'example',
  (v) => editor.set(v === 'custom' ? CUSTOM : EXAMPLE));

function render() {
  const r = analyze({ ...readForm($('#inputs')), brackets: editor.get() });

  kpis($('#kpis'), [
    { label: 'Total tax', value: money(r.total, 0), tone: 'main' },
    { label: 'Marginal rate', value: pct(r.marginal, 2) },
    { label: 'Average rate', value: pct(r.average, 2) },
    { label: 'Tax on the raise', value: money(r.raise.extraTax, 2), tone: 'warn' },
    { label: 'Take-home from the raise', value: money(r.raise.takeHome, 2), tone: 'good' },
  ]);

  $('#verdict').textContent = `Each extra dollar of income is taxed at ${pct(r.marginal, 2)}, so a raise of ` +
    `${money(r.raise.amount, 0)} adds ${money(r.raise.takeHome, 2)} to take-home. ` +
    `The average rate on all income is ${pct(r.average, 2)}.`;

  table($('#table'), ['From', 'To', 'Marginal rate', 'Your income in bracket'],
    r.segments.map((s) => [money(s.from, 0), s.to === Infinity ? 'and up' : money(s.to, 0), pct(s.rate / 100, 2), money(s.amount, 0)]),
    { num: [0, 1, 2, 3], highlight: r.segments.map((s, i) => (s.amount > 0 ? i : -1)).filter((i) => i >= 0) });

  barChart($('#chart'), {
    labels: ['Your income'],
    series: r.segments.map((s) => ({ name: `${s.rate}% bracket`, data: [s.amount] })),
    y: (v) => money(v, 0),
    stacked: true,
  });
}

onInput($('#inputs'), render);
render();
ready();
