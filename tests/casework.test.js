/** Փաստաթղթերի էջեր. ձեռքով նշման հետկանչ, ճշգրտումներ և դրանց պատմություն, հարակից տարիներ, բանաձևեր, համացանցային որոնում */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { evaluateAll } from '../src/engine/evaluator.js';
import { autoEvaluations, snapshotOf, withStored } from '../src/engine/evaluations.js';
import { correctionList, historyOf, setCorrection } from '../src/engine/corrections.js';
import { resultChanged, resultSummary } from '../src/engine/conclusions.js';
import { crossYear } from '../src/engine/crossYear.js';
import { DEFAULT_FORMULAS, formulaText } from '../src/engine/annualExpense.js';
import { personMentions, searchMaterials, searchQueries } from '../src/engine/candidateSearch.js';
import { demoCorrections } from '../src/data/demoCorrections.js';
import { KEYS, detailRows } from '../src/data/epd/repository.js';
import { RULE_SEEDS } from '../src/rules/catalog.js';

const base = { variables: {}, ruleConfig: {}, customRules: RULE_SEEDS, corrections: {}, manualFlags: [], outages: {} };
const unit = (R, code) => R.declarations.find((u) => u.code === code);

test('manual flag: a revoked flag does not count and the declaration is evaluated again', () => {
  const id = KEYS.declaration['D-104-2025'].instanceid;
  const flag = { id: 'MF-1', direction: 'declarations', unitId: id, weight: 5, note: 'x', at: '2026-12-01T10:00:00Z' };
  const on = unit(evaluateAll({ ...base, manualFlags: [flag] }), 'D-104-2025');
  const off = unit(evaluateAll({ ...base, manualFlags: [{ ...flag, revokedAt: '2026-12-02T10:00:00Z', revokedBy: 'y' }] }), 'D-104-2025');
  assert.equal(on.score, off.score + 5);
  assert.deepEqual(off.manual, []);
  const ctx = { at: '2026-12-02T10:00:00Z', by: 't' };
  assert.deepEqual(Object.keys(autoEvaluations([off], { [id]: snapshotOf(on, ctx) }, ctx)), [String(id)]);
});

test('corrections: set, comment only, unchanged, removed; every change is in the history', () => {
  const d = KEYS.declaration['D-108-2025'];
  const row = detailRows(d, 'de_financialmeanscash')[0];
  const field = 'amountatendofyear_amount';
  const other = 'amountatbeginningofyear_amount';
  let s = { corrections: {}, correctionHistory: [] };
  const set = (value, comment, at, f = field) => { const p = setCorrection(s, { unitId: d.instanceid, declaration: d.instanceid, code: d.code, table: 'de_financialmeanscash', rowId: row.entityid, field: f, original: row[f], value, comment, by: 'Ա', at }); s = { ...s, ...p }; return p; };
  set(2500000, ' վրիպում ', '2026-12-01T10:00:00Z');
  assert.deepEqual(set(2500000, 'վրիպում', '2026-12-01T11:00:00Z'), {}); // նույն արժեքը և մեկնաբանությունը
  set(2500000, 'ճշտված', '2026-12-01T12:00:00Z');
  set(1, '', '2026-12-01T12:30:00Z', other);
  assert.deepEqual(correctionList(s.corrections, [d]).map((c) => [c.field, c.value, c.comment, c.at, c.applied]), [[field, 2500000, 'ճշտված', '2026-12-01T12:00:00Z', true], [other, 1, null, '2026-12-01T12:30:00Z', true]]);
  // ճշգրտումը մասնակցում է հաշվարկին. լրացուցիչ տվյալները (մեկնաբանություն, հեղինակ) չեն խանգարում
  assert.equal(unit(evaluateAll({ ...base, corrections: s.corrections }), 'D-108-2025').scopes[0].exp.rows('de_financialmeanscash')[0][field], 2500000);
  set(row[field], 'հետ', '2026-12-01T13:00:00Z'); // սկզբնական արժեքը՝ ճշգրտումը հեռացվում է
  set(null, '', '2026-12-01T14:00:00Z', other);
  assert.deepEqual(s.corrections, {});
  assert.deepEqual(set(null, '', '2026-12-01T15:00:00Z'), {});
  assert.deepEqual(historyOf(s, d.instanceid).map((h) => [h.previous, h.value, h.comment]), [[1, null, null], [2500000, null, 'հետ'], [null, 1, null], [2500000, 2500000, 'ճշտված'], [null, 2500000, 'վրիպում']]);
});

test('corrections saved by an earlier version keep their author and time', () => {
  const d = KEYS.declaration['D-108-2025'];
  const row = detailRows(d, 'de_financialmeanscash')[0];
  const old = { [row.entityid]: { _declaration: d.instanceid, _table: 'de_financialmeanscash', amountatendofyear_amount: 5, _by: 'Հին', _at: '2026-11-01T00:00:00Z' } };
  const p = setCorrection({ corrections: old }, { unitId: d.instanceid, declaration: d.instanceid, code: d.code, table: 'de_financialmeanscash', rowId: row.entityid, field: 'amountatbeginningofyear_amount', original: row.amountatbeginningofyear_amount, value: 7, by: 'Նոր', at: '2026-12-01T00:00:00Z' });
  assert.deepEqual(correctionList(p.corrections, [d]).map((c) => [c.value, c.by]).sort((a, b) => a[0] - b[0]), [[5, 'Հին'], [7, 'Նոր']]);
});

test('demo correction of a row missing in the current version: listed as not applied, results unchanged', async () => {
  const demo = demoCorrections();
  const d = KEYS.declaration['D-104-2025'];
  const u = unit(evaluateAll({ ...base, corrections: demo.corrections }), 'D-104-2025');
  assert.deepEqual(correctionList(u.corrections, [d]).map((c) => [c.applied, c.original, c.value]), [[false, 50000, 5000]]);
  assert.equal(u.score, u.original.score);
  assert.equal(u.scopes[0].exp.annual, u.original.scopes[0].exp.annual);
  // նախորդ տարբերակում պահված վիճակին ավելացվում է մեկ անգամ
  globalThis.localStorage = globalThis.localStorage || { getItem: () => null, setItem() {} };
  const { migrateState } = await import('../src/engine/store.js');
  assert.deepEqual(Object.keys(migrateState({ corrections: {} }).corrections), Object.keys(demo.corrections));
  assert.deepEqual(migrateState({ corrections: {}, correctionsSeeded: true }).corrections, {});
});

test('conclusion: a notice when the stored result differs from the one at the time of the record', () => {
  const row = detailRows(KEYS.declaration['D-108-2025'], 'de_financialmeanscash')[0];
  const before = unit(evaluateAll(base), 'D-108-2025');
  const after = unit(evaluateAll({ ...base, corrections: { [row.entityid]: { _declaration: before.id, _table: 'de_financialmeanscash', amountatendofyear_amount: 2500000 } } }), 'D-108-2025');
  const ctx = { at: '2026-12-01T10:00:00Z', by: 't' };
  const saved = { status: 'done', text: '', result: resultSummary(withStored(before, snapshotOf(before, ctx))) };
  assert.equal(resultChanged(saved, withStored(before, snapshotOf(before, ctx))), false);
  assert.equal(resultChanged(saved, withStored(after, snapshotOf(before, ctx))), false); // դեռ չի վերագնահատվել
  assert.equal(resultChanged(saved, withStored(after, snapshotOf(after, ctx))), true);
  assert.equal(resultChanged({ status: 'done', text: '' }, after), false); // նախորդ տարբերակի գրառում
  // առանց քաշի ուղղություններ. ձեռքով նշումը փոխում է ռիսկային նշումների կազմը
  assert.equal(resultChanged({ result: resultSummary({ results: {}, manual: [] }) }, { results: {}, manual: [{ id: 1 }] }), true);
});

test('adjacent years: only consecutive years, each declaration with each, differences of at least one dram', () => {
  const row = (id, year, Ds, Dv, Ps = 0, Pv = 0) => ({ id, code: `D-${id}`, year, e: { Ds, Dv, Ps, Pv } });
  assert.deepEqual(crossYear([row(1, 2021, 0, 5), row(2, 2023, 9, 9)]), { pairs: 0, mismatches: [] });
  const r = crossYear([row(1, 2021, 0, 100.2, 0, 50), row(2, 2022, 100, 10, 40), row(3, 2022, 90, 10, 50)]);
  assert.equal(r.pairs, 2);
  assert.deepEqual(r.mismatches.map((m) => [m.label, m.from.id, m.to.id, m.end, m.start]), [['Փոխառություններ և ավանդներ', 1, 2, 50, 40], ['Դրամական միջոցներ', 1, 3, 100.2, 90]]);
});

test('readable formulas of the annual expense', () => {
  const name = (n) => ({ incomes_amount: 'Եկամուտների գումար', manual_alienations: 'Ավելացված օտարումներ' })[n.name] || n.raw;
  assert.equal(formulaText(DEFAULT_FORMULAS.expense_annual, name), 'Դս + Ե − Գ − Դվ + Փս − Փվ − Հծ');
  assert.equal(formulaText(DEFAULT_FORMULAS.expense_monthly, name), 'ԸՏԾ ÷ 12');
  assert.equal(formulaText(DEFAULT_FORMULAS.income, name), 'գումար(«Եկամուտների գումար») + «Ավելացված օտարումներ»');
  assert.equal(formulaText('doc.a +', name), 'doc.a +');
});

test('web search: the name in any order, case form and letter case; initials and other persons are not recognized', () => {
  const p = personMentions('Գևորգ', 'Աբրահամյան');
  for (const t of ['Գևորգ Աբրահամյանը', 'ԳԵՎՈՐԳ ԱԲՐԱՀԱՄՅԱՆ', 'Աբրահամյան Գեւորգ', 'Գևորգի և Վաչեի Աբրահամյանին']) assert.ok(p.in(t), t);
  for (const t of ['Գ. Աբրահամյան', 'Gevorg Abrahamyan', 'Գևորգ Պետրոսյան, Աննա Մարիա Կարեն Աբրահամյան', 'Գևորգյան Աբրահամյան', '', null]) assert.ok(!p.in(t), String(t));
  assert.ok(personMentions('Լևոն', 'Տեր-Պետրոսյան').in('Լևոն Տեր-Պետրոսյանի'));
  const long = `${'բառ '.repeat(100)}Գևորգ Աբրահամյան${' վերջ'.repeat(100)}`;
  assert.match(p.snippet(long), /^….*Գևորգ Աբրահամյան.*…$/);
});

test('web search: queries carry only name, position and workplace; materials are unique, the most relevant first', () => {
  const profile = { firstname: 'Ա', lastname: 'Բ', middlename: 'Գ', ssn: '0000000000', positionatwork: 'Պետ' };
  const rows = [{ position: 'Հին', institutionname: 'Ա1', endyear: 2019 }, { position: '', institutionname: '«Բ1» "ՍՊԸ"' }];
  assert.deepEqual(searchQueries({ profile, positions: rows }, false), [{ text: 'Ա Բ Պետ «Բ1» ՍՊԸ', exact: false }]);
  assert.deepEqual(searchQueries({ profile, positions: [rows[0]] }, true), [{ text: 'Ա Բ Հին Ա1', exact: false }, { text: '"Ա Բ"', exact: true }]);
  assert.equal(searchQueries({ profile: { firstname: 'Ա' }, positions: [] }, false), null);
  const page = (url, score, title = 'Ա Բ') => ({ url, score, title, content: '' });
  const m = searchMaterials([page('https://www.x.am/a/', 0.1), page('https://x.am/a', 0.5), page('ftp://x.am/b', 0.9), page('https://x.am/c', 0.8), page('https://x.am/d', 1, 'Այլ')], personMentions('Ա', 'Բ'));
  assert.deepEqual(m.map((x) => [x.url, x.source]), [['https://x.am/c', 'x.am'], ['https://x.am/a', 'x.am']]);
});

test('years summary uses the sums of the stored evaluation, not the live ones', () => {
  const id = KEYS.declaration['D-104-2025'].instanceid;
  const live = unit(evaluateAll(base), 'D-104-2025');
  const ctx = { at: '2026-12-02T10:00:00Z', by: 't' };
  const stored = JSON.parse(JSON.stringify(snapshotOf(live, ctx)));
  stored.scopes[0].exp.E = 1;
  assert.equal(withStored(live, stored).scopes[0].savedExp.E, 1);
  assert.deepEqual(Object.keys(stored.scopes[0].exp), ['Ds', 'Dv', 'Ps', 'Pv', 'E', 'annual', 'monthly']);
  assert.equal(live.id, id);
});

test('gift of a recipient without a position type: no compared gifts in the explanation', async () => {
  const { peerDetail } = await import('../src/rules/gifts.js');
  const g = evaluateAll(base).gifts.find((u) => u.agg.peerCount > 0);
  const count = (d) => d.values.find((x) => x.label.includes('արժեքով)')).value;
  assert.equal(count(peerDetail(g)), g.agg.peerCount);
  const none = peerDetail({ ...g, positiontype: null });
  assert.equal(count(none), 0);
  assert.ok(none.values.length < peerDetail(g).values.length);
});

test('gift: the AI price evaluation is kept beside the stored evaluation of the rules', async () => {
  const { giftSnapshotOf, giftWithStored } = await import('../src/engine/evaluations.js');
  const g = evaluateAll(base).gifts.find((u) => u.priceEvaluation?.estimatedvalue_amd);
  const stored = giftWithStored(g, giftSnapshotOf(g, { at: '2026-12-02T10:00:00Z', by: 't', rulesVersion: 1 }));
  assert.equal(stored.priceEvaluation.estimatedvalue_amd, g.priceEvaluation.estimatedvalue_amd);
  assert.equal(stored.evaluation.by, 't');
});
