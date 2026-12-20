/** Կանոնների տարբերակներ, գրադարան, կրկնօրինակ, ֆայլ (ներմուծում և արտահանում) և նախադիտում */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { RULE_SEEDS } from '../src/rules/catalog.js';
import { evaluateAll } from '../src/engine/evaluator.js';
import { withVersions, rulesVersion, libraryRules, copyOf, newRuleId } from '../src/engine/ruleVersions.js';
import { writeRulesFile, readRulesFile, previewImport, importNotice } from '../src/engine/ruleFile.js';
import { ruleUsage } from '../src/engine/validate.js';
import { findDocuments, previewRule } from '../src/engine/rulePreview.js';
import { snapshotOf, withStored, giftSnapshotOf, giftWithStored } from '../src/engine/evaluations.js';
import { GOLDEN_STATE } from '../tools/spec/build.mjs';

const start = () => withVersions({ ...GOLDEN_STATE(), derivedVars: [] });
const change = (s, patch) => withVersions({ ...s, ...patch }, s);
const without = (s, id) => s.customRules.filter((r) => r.id !== id);
const edit = (s, id, patch) => s.customRules.map((r) => (r.id === id ? { ...r, ...patch } : r));
const file = (direction, rules, extra = {}) => JSON.stringify({ format: 'cpc-rules/1', direction, rules, ...extra });

test('rules version grows per direction with each change of its rules, weights or variables', () => {
  let s = start();
  assert.deepEqual(['declarations', 'parties', 'gifts', 'integrity'].map((d) => rulesVersion(s, d)), [1, 1, 1, 1]);
  s = change(s, { customRules: edit(s, 'GIF-R1', { title: 'Այլ' }) });
  s = change(s, { ruleConfig: { 'DEC-R7': { weight: 10 } } });
  s = change(s, { variables: { gift_large_threshold: [{ value: 1, effectiveFrom: '2020-01-01' }] } });
  assert.deepEqual([rulesVersion(s, 'declarations'), rulesVersion(s, 'gifts'), rulesVersion(s, 'parties')], [2, 3, 1]);
  const same = change(s, { customRules: [...s.customRules], changeNotice: null }); // բովանդակությունը նույնն է
  assert.equal(same.ruleVersions, s.ruleVersions);
});

test('library keeps the rules of all versions; a copy of a deleted rule takes its own ID', () => {
  let s = start();
  const old = s.customRules.find((r) => r.id === 'GIF-R2');
  s = change(s, { customRules: edit(s, 'GIF-R2', { expression: 'doc.count_year > 100' }) });
  s = change(s, { customRules: without(s, 'GIF-R2') });
  const rows = libraryRules(s, 'gifts').filter((r) => r.id === 'GIF-R2');
  assert.deepEqual(rows.map((r) => [r.expression, r.inForce]), [['doc.count_year > 100', false], [old.expression, false]]); // նորից հին
  assert.ok(libraryRules(s, 'gifts').find((r) => r.id === 'GIF-R1').inForce);
  assert.deepEqual([copyOf(rows[0], s.customRules).id, copyOf(rows[0], s.customRules).title], ['GIF-R2', old.title]);
  // գործող կանոն
  const r1 = s.customRules.find((r) => r.id === 'GIF-R1');
  const first = copyOf(r1, s.customRules);
  assert.deepEqual([first.id, first.title, first.source], ['GIF-R1-K1', `${r1.title} (կրկնօրինակ 1)`, 'GIF-R1']);
  assert.equal(copyOf(r1, [...s.customRules, { id: 'GIF-R1-K1' }]).id, 'GIF-R1-K2');
  assert.equal(newRuleId('gifts', s.customRules), 'GIF-C01');
  assert.equal(newRuleId('gifts', [{ id: 'GIF-C02' }]), 'GIF-C03');
});

test('a rule read by another rule: the exact ID only', () => {
  const rules = [{ id: 'DEC-R6' }, { id: 'DEC-R6-2' }, { id: 'DEC-C01', expression: 'rule.DEC-R6-2 == 1' }].map((r) => ({ direction: 'declarations', expression: '1 > 0', ...r }));
  assert.deepEqual(ruleUsage(rules, rules[0]), []);
  assert.deepEqual(ruleUsage(rules, rules[1]), ['DEC-C01']);
});

test('rules file: an exported file brings no change', () => {
  const s = start();
  for (const d of ['declarations', 'parties', 'gifts', 'integrity']) {
    const json = writeRulesFile(d, s.customRules);
    const p = previewImport(s, d, json);
    assert.equal(p.error, undefined);
    assert.deepEqual([p.added.length, p.replaced.length, p.unchanged.length], [0, 0, RULE_SEEDS.filter((r) => r.direction === d).length]);
    const rule = JSON.parse(json).rules[0];
    assert.deepEqual(['weight' in rule, 'level' in rule], [d === 'declarations', d === 'parties']);
  }
  assert.equal(previewImport(s, 'declarations', writeRulesFile('declarations', s.customRules)).weightTotal, 100);
});

test('rules file: a file that is not one of this direction', () => {
  const error = (json) => readRulesFile(json, 'gifts').error;
  assert.equal(error('{'), 'Ֆայլը JSON ֆայլ չէ։');
  assert.match(error('{"format":"x"}'), /^Ֆայլը կանոնների ֆայլ չէ/);
  assert.equal(error(file('other', [])), 'Ֆայլը այս ուղղության կանոնների ֆայլ չէ։');
  assert.match(error(file('integrity', [])), /\(Բարեվարքության հարցաթերթիկներ\)։ Ներմուծեք այն այդ ուղղության ներդիրում։$/);
  assert.equal(error(file('gifts', [])), 'Ֆայլում կանոններ չկան։');
});

test('rules file: one wrong rule stops the import, each problem is listed', () => {
  const s = start();
  const ok = { id: 'DEC-C01', title: 'Ա', expression: 'doc.year > 2020' };
  const problems = (rules, direction = 'declarations') => previewImport(s, direction, file(direction, rules)).problems;
  assert.deepEqual(problems([ok, { ...ok, id: 'DEC C' }, { ...ok }, { ...ok, id: 'DEC-C02', title: '' }, { ...ok, id: 'DEC-C03', weight: 101 }, { ...ok, id: 'DEC-C04', enabled: 1 }, 5]), [
    'Կանոն 2 (DEC C)՝ ID-ն պետք է լինի լատինատառեր և թվանշաններ՝ խմբերով, «-»-ով միացված, սկսվի տառով, առավելագույնը 40 նիշ',
    'Կանոն 3 (DEC-C01)՝ ID-ն ֆայլում կրկնվում է',
    'Կանոն 4 (DEC-C02)՝ անվանումը բացակայում է կամ 300 նիշից երկար է',
    'Կանոն 5 (DEC-C03)՝ քաշը պետք է լինի թիվ՝ 0-ից 100',
    'Կանոն 6 (DEC-C04)՝ «enabled»-ը պետք է լինի true կամ false',
    'Կանոն 7՝ կանոն չէ',
  ]);
  assert.deepEqual(problems([{ ...ok, id: 'GIF-R1' }]), ['Կանոն 1 (GIF-R1)՝ այս ID-ով կանոն կա «Նվերների ձևաթղթեր» ուղղությունում']);
  assert.deepEqual(problems([{ ...ok, expression: 'doc.nothing > 0' }]), ['DEC-C01. Անծանոթ՝ doc.nothing']);
  assert.deepEqual(problems([{ id: 'PAR-R1', title: 'Ա', expression: 'doc.total_payments > 0', level: 'report' }], 'parties'), ['Կանոն 1 (PAR-R1)՝ կանոնի մակարդակը չի փոխվում']);
});

test('rules file: added and replaced rules, weights and the notice', () => {
  const s = start();
  const r1 = s.customRules.find((r) => r.id === 'DEC-R1');
  const p = previewImport(s, 'declarations', file('declarations', [
    { id: 'DEC-R1', title: 'Նոր անվանում', description: r1.description, expression: r1.expression }, // քաշը՝ իր նախկինը
    { id: 'DEC-C01', title: 'Ա', expression: 'rule.DEC-R1 == 1', weight: 5 },
    { id: 'DEC-C02', title: 'Բ', expression: 'doc.year > 2020', enabled: false, weight: 7 },
  ]));
  assert.deepEqual(p.replaced.map((r) => [r.id, r.weight, r.fields]), [['DEC-R1', r1.weight, ['անվանումը']]]);
  assert.deepEqual(p.added.map((r) => r.id), ['DEC-C01', 'DEC-C02']);
  assert.equal(p.weightTotal, 105); // անջատվածը գումարում չի մտնում
  assert.deepEqual(p.weights.filter((w) => w.isNew).map((w) => w.id), ['DEC-C01']);
  assert.equal(p.customRules.length, s.customRules.length + 2);
  assert.ok(p.customRules.includes(s.customRules.find((r) => r.id === 'DEC-R2'))); // ֆայլում չնշվածը՝ անփոփոխ
  assert.match(importNotice(s.customRules, p.customRules, 'declarations'), /\(Հայտարարագրեր՝ DEC-R1, DEC-C01\)/);
  const offOnly = previewImport(s, 'declarations', file('declarations', [{ id: 'DEC-C02', title: 'Բ', expression: 'doc.year > 2020', enabled: false }]));
  assert.equal(importNotice(s.customRules, offOnly.customRules, 'declarations'), null);
});

test('the evaluation keeps the rules version it was made with', () => {
  const R = evaluateAll(GOLDEN_STATE());
  const ctx = { at: '2026-12-20T10:00:00Z', by: 'Ա', rulesVersion: 3 };
  assert.equal(withStored(R.declarations[0], snapshotOf(R.declarations[0], ctx)).evaluation.rulesVersion, 3);
  assert.equal(giftWithStored(R.gifts[0], giftSnapshotOf(R.gifts[0], ctx)).evaluation.rulesVersion, 3);
});

test('rule preview: documents are found by text, the draft is evaluated without saving', () => {
  const s = start();
  const R = evaluateAll(s);
  const find = (direction, level, q) => findDocuments(R, direction, level, q);
  assert.deepEqual(find('declarations', null, 'Տ'), []);
  const decl = R.declarations.find((u) => !u.statusOnly);
  const [doc] = find('declarations', null, decl.code);
  assert.equal(doc.label, `${decl.code} · ${decl.profile.firstname} ${decl.profile.lastname} · ${decl.year}`);
  assert.ok(R.declarations.filter((u) => u.statusOnly).every((u) => !find('declarations', null, u.profile.ssn).some((d) => d.id === u.id)));
  assert.ok(find('integrity', null, R.integrity[0].profile.lastname).length && find('gifts', null, R.gifts[0].gift.description).length);
  const draft = { direction: 'declarations', level: null, id: 'DEC-R1', title: 'Ա', expression: 'doc.year > 0', unitId: doc.id };
  const scopes = previewRule(s, draft);
  assert.deepEqual(scopes.map((x) => [x.label, x.result.status]), decl.scopes.map((x) => [x.label, 'fired']));
  assert.notEqual(s.customRules.find((r) => r.id === 'DEC-R1').expression, draft.expression);
  assert.equal(previewRule(s, { ...draft, expression: 'doc.year < 0' })[0].result.status, 'not_fired');
  const report = R.parties.reports[0];
  const [p] = previewRule(s, { direction: 'parties', level: 'report', id: 'PAR-C01', title: '', expression: 'doc.incomes_total >= 0', unitId: report.id });
  assert.deepEqual([p.label, p.result.ruleId], ['Կուսակցության հաշվետվություն', 'PAR-C01']);
  assert.equal(previewRule(s, { direction: 'gifts', level: null, id: 'GIF-C01', title: 'Ա', expression: 'doc.amount_amd > 0', unitId: R.gifts[0].id })[0].label, 'Նվերի ձևաթուղթ');
});
