import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fmtNumber, fmtAmd, fmtPercent, fmtRange, fmtDate, fmtDateTime, fmtList, fmtValue } from '../src/format.js';
import { evaluateAll } from '../src/engine/evaluator.js';
import { RULE_SEEDS as SEEDS } from '../src/rules/catalog.js';
import { demoPenalties } from '../src/data/penalties.js';

const NB = ' ';

test('numbers: NBSP thousands from 5 digits, decimal comma, U+2212 minus, half away from zero, up to 3 decimals', () => {
  const cases = [
    [0, '0'], [1234, '1234'], [12345, `12${NB}345`], [1234567.891, `1${NB}234${NB}567,891`],
    [-5000.5, '−5000,5'], [-12345, `−12${NB}345`], [2.5, '2,5'], [1.0005, '1,001'], [0.3333, '0,333'], [1.5, '1,5'], [-0.0004, '0'],
    [null, '—'], [undefined, '—'], [NaN, '—'],
  ];
  for (const [n, s] of cases) assert.equal(fmtNumber(n), s, `fmtNumber(${n})`);
  assert.equal(fmtNumber(1.23456, 6), '1,23456');
});

test('amounts are integers with ֏; percent, range, dates, lists', () => {
  assert.equal(fmtAmd(1234567.5), `1${NB}234${NB}568 ֏`);
  assert.equal(fmtAmd(-2.5), '−3 ֏');
  assert.equal(fmtAmd(null), '—');
  assert.equal(fmtPercent(12.345), '12,345%');
  assert.equal(fmtRange(1, 50, 40181), `1–50 / 40${NB}181`);
  assert.equal(fmtDate('2025-03-14'), '14.03.2025');
  assert.equal(fmtDate('2025-03-14T22:10:00Z'), '14.03.2025');
  assert.equal(fmtDate(null), '—');
  assert.equal(fmtDateTime('2026-12-04T09:05:00'), '04.12.2026 09:05');
  assert.equal(fmtList(['ա', 3, null]), 'ա\n3\n—');
  assert.equal(fmtList([]), '—');
  assert.equal(fmtValue(true), 'Այո');
  assert.equal(fmtValue(''), '—');
});

test('rule explanations never show null, undefined or NaN (missing values are «—» or a note)', () => {
  const R = evaluateAll({ variables: {}, ruleConfig: {}, customRules: SEEDS, corrections: {}, manualFlags: [], outages: {}, penalties: { records: demoPenalties() } });
  const bad = /\b(null|undefined|NaN)\b|\[object Object\]/;
  const hits = [];
  const scan = (where, x) => {
    if (typeof x === 'string') { if (bad.test(x)) hits.push(`${where}: ${x}`); return; }
    if (Array.isArray(x)) { x.forEach((y, i) => scan(`${where}[${i}]`, y)); return; }
    if (typeof x === 'number' && Number.isNaN(x)) hits.push(`${where}: NaN`);
  };
  const scanResult = (id, r) => {
    scan(`${id} ${r.ruleId} explanation`, r.explanation);
    for (const it of r.values || []) { scan(`${id} ${r.ruleId} label`, it.label); scan(`${id} ${r.ruleId} value`, it.value); }
    for (const d of r.details || []) for (const it of d.values || []) { scan(`${id} ${r.ruleId} detail label`, it.label); scan(`${id} ${r.ruleId} detail`, it.value); }
    for (const c of r.conditions || []) { scan(`${id} ${r.ruleId} condition`, c.textHy); scan(`${id} ${r.ruleId} numbers`, c.numHy); }
  };
  for (const u of R.declarations) for (const s of u.scopes || []) for (const r of Object.values(s.results || {})) scanResult(u.id, r);
  for (const u of [...R.gifts, ...R.integrity, ...R.parties.persons, ...R.parties.reports]) for (const r of Object.values(u.results || {})) scanResult(u.id, r);
  assert.deepEqual(hits, []);
});

test('EPD dates outside years 1–9999 or unrecognised are empty in date operations, shown as filled', async () => {
  const { epdDate } = await import('../src/data/epd/repository.js');
  assert.equal(epdDate('2025-03-14'), '2025-03-14');
  assert.equal(epdDate('2025-03-14T10:20:30.5+04:00'), '2025-03-14');
  assert.equal(epdDate('2025-03-14 10:20:30'), '2025-03-14');
  for (const bad of ['0001-11-30 BC', '-0001-11-30', '0000-01-01', '10000-01-01', '2025-13-01', '30.11.2025', '', null, undefined]) assert.equal(epdDate(bad), null, String(bad));
  assert.equal(fmtDate('0001-11-30 BC'), '0001-11-30 BC');
  assert.equal(fmtDate('2025-03-14T10:20:30Z'), '14.03.2025');
});
