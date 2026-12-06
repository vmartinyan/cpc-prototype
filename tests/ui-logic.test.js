import { test } from 'node:test';
import assert from 'node:assert/strict';
import { splitLabel, withAggregates } from '../src/components/explanation.js';
import { filtersToQuery, queryToFilters, withRemembered, paginate, latestYear } from '../src/pages/listFilters.js';
import { demoPenalties, splitRepeated } from '../src/data/penalties.js';

test('explanation: variable label is split into the Armenian title and the name', () => {
  assert.deepEqual(splitLabel('var.expense — Ծախս — տարեկան'), { title: 'Ծախս — տարեկան', name: 'var.expense' });
  assert.deepEqual(splitLabel('doc.x'), { name: 'doc.x' });
  assert.deepEqual(splitLabel('ՎԻՎ Ա 41/25 — Տարեկան'), { text: 'ՎԻՎ Ա 41/25 — Տարեկան' });
  assert.deepEqual(splitLabel('sum(doc.x)'), { text: 'sum(doc.x)' });
});

test('explanation: list function values move to the row of the list', () => {
  const values = [
    { label: 'doc.a — Ա', value: [1, 2], kind: 'list' },
    { label: 'sum(doc.a)', value: 3, kind: 'num' },
    { label: 'count(doc.a)', value: 2, kind: 'num' },
    { label: 'sum(doc.b)', value: 5, kind: 'num' }, // ցուցակը տող չունի
    { label: 'missing(doc.a, doc.b)', value: 1, kind: 'num' },
  ];
  const rows = withAggregates(values);
  assert.deepEqual(rows.map((r) => r.label), ['doc.a — Ա', 'sum(doc.b)', 'missing(doc.a, doc.b)']);
  assert.deepEqual(rows[0].aggregates.map((a) => [a.label, a.item.value]), [['գումար', 3], ['քանակ', 2]]);
  assert.equal(values[0].aggregates, undefined); // պահված տվյալները չեն փոխվում
});

test('list filters: round-trip through the address, remembered only for the same view', () => {
  const defaults = { q: '', year: '2025', risk: '', rule: [] };
  const f = { q: 'Մկրտչյան & 1/2?', year: 2024, risk: 'risky', rule: ['DEC-R1', 'DEC-R3'] };
  assert.deepEqual(queryToFilters(filtersToQuery(f, defaults), defaults), { ...f, year: '2024' });
  assert.equal(filtersToQuery({ ...defaults, year: 2025 }, defaults), '');
  assert.deepEqual(queryToFilters(undefined, defaults), defaults);
  assert.equal(withRemembered('/gifts', 'year=2024'), '/gifts?year=2024');
  assert.equal(withRemembered('/gifts', null), '/gifts');
  assert.equal(withRemembered('/parties?view=persons', 'reportYear=2024'), '/parties?view=persons');
  assert.equal(withRemembered('/parties?view=persons', 'q=a&view=persons'), '/parties?q=a&view=persons');
  assert.equal(withRemembered('/parties', 'q=a&view=persons'), '/parties');
});

test('lists: 10 rows per page, latest year by default, «all years» survives the address', () => {
  const rows = Array.from({ length: 23 }, (_, i) => i);
  assert.deepEqual(paginate(rows, 0), { items: rows.slice(0, 10), page: 0, total: 23 });
  assert.deepEqual(paginate(rows, '2').items, [20, 21, 22]);
  assert.equal(paginate(rows.slice(0, 5), 2).page, 0); // տողերը պակասել են
  assert.deepEqual(paginate([], 0), { items: [], page: 0, total: 0 });
  const defaults = { year: latestYear([{ year: 2024 }, { year: 2025 }]), page: 0 };
  assert.equal(defaults.year, '2025');
  assert.equal(queryToFilters(filtersToQuery({ year: '', page: 0 }, defaults), defaults).year, '');
});

test('penalties import: a record repeated in the file is kept once (first row)', () => {
  const [a, b] = demoPenalties();
  const { unique, repeated } = splitRepeated([a, b, { ...a, row: 16 }, { ...a, row: 17, vivNumber: '99/25' }]);
  assert.deepEqual(unique.map((r) => r.row), [a.row, b.row, 17]); // նույն հայտարարագրի այլ ՎԻՎ Ա-ն կրկնություն չէ
  assert.deepEqual(repeated.map((x) => [x.record.row, x.first.row]), [[16, a.row]]);
});
