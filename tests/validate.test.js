import { test } from 'node:test';
import assert from 'node:assert/strict';
import { builderGroups, ruleDefinitionError } from '../src/engine/validate.js';
import { evaluateAll } from '../src/engine/evaluator.js';
import { RULE_SEEDS as SEEDS } from '../src/rules/catalog.js';

const state = { variables: {}, derivedVars: [], customVariableDefs: [], variableDefOverrides: {}, formulaOverrides: {} };
const rules = [
  { id: 'INT-C01', direction: 'integrity', expression: 'rule.INT-C02' },
  { id: 'INT-C02', direction: 'integrity', expression: 'rule.INT-C01' },
  { id: 'INT-C03', direction: 'integrity', expression: 'doc.has_party_membership == 1' },
];
const groups = builderGroups({ direction: 'integrity', state, rules });
const check = (expression, ruleId = 'INT-C09') => ruleDefinitionError(expression, { groups, ruleId, rules });

test('definition errors are caught at save: syntax, malformed number, unknown reference', () => {
  assert.match(check('doc.has_party_membership > 1.2.3'), /Թվի սխալ գրառում «1\.2\.3»/);
  assert.ok(check('(doc.has_party_membership > 1'));
  assert.match(check('doc.no_such_field > 1'), /Անծանոթ՝ doc\.no_such_field/);
  assert.match(check('var.no_such_var > 1'), /Անծանոթ՝ var\.no_such_var/);
  assert.match(check('rule.INT-C77 == 1'), /Անծանոթ՝ rule\.INT-C77/);
  assert.equal(check('doc.has_party_membership == 1'), null);
});

test('definition errors at save: list outside a function, text list in arithmetic', () => {
  assert.match(check('doc.disciplinary_basis > 0'), /Ցուցակը/);
  assert.match(check('sum(doc.disciplinary_basis) > 0'), /Տեքստը թվաբանության մեջ՝ sum\(doc\.disciplinary_basis\)/);
  assert.match(check('avg(decl.positions) > 0'), /Տեքստը թվաբանության մեջ/);
  assert.equal(check('count(doc.disciplinary_basis) > 0'), null);
  assert.equal(check("keywords(var.kw_disciplinary, doc.disciplinary_basis) > 0"), null);
});

test('definition errors at save: rule cycles through rule.X', () => {
  // կանոնը հղվում է կանոնի, որը (անուղղակիորեն) հղվում է իրեն
  const withSelf = [...rules, { id: 'INT-C04', direction: 'integrity', expression: 'rule.INT-C05' }];
  assert.match(ruleDefinitionError('rule.INT-C04 == 1', { groups: builderGroups({ direction: 'integrity', state, rules: [...withSelf, { id: 'INT-C05' }] }), ruleId: 'INT-C05', rules: withSelf }), /Կանոնների ցիկլ՝ INT-C05 → INT-C04 → INT-C05/);
  assert.equal(check('rule.INT-C03 == 1'), null);
});

test('a definition error met at evaluation is an evaluation error, not «not evaluated»', () => {
  const bad = [
    { id: 'INT-C01', kind: 'expression', direction: 'integrity', title: 'ա', enabled: true, expression: 'rule.INT-C02 == 1' },
    { id: 'INT-C02', kind: 'expression', direction: 'integrity', title: 'բ', enabled: true, expression: 'rule.INT-C01 == 1' },
    { id: 'INT-C03', kind: 'expression', direction: 'integrity', title: 'գ', enabled: true, expression: 'doc.no_such_field > 0' },
    { id: 'INT-C04', kind: 'expression', direction: 'integrity', title: 'դ', enabled: true, expression: 'doc.has_party_membership > 1.2.3' },
    { id: 'INT-C05', kind: 'expression', direction: 'integrity', title: 'ե', enabled: true, expression: 'rule.INT-C03 == 1' },
  ];
  const errors = console.error;
  const logged = [];
  console.error = (...a) => logged.push(a.join(' '));
  try {
    const R = evaluateAll({ variables: {}, ruleConfig: {}, customRules: [...SEEDS, ...bad], corrections: {}, manualFlags: [], outages: {} });
    const res = R.integrity[0].results;
    for (const id of ['INT-C01', 'INT-C02', 'INT-C03', 'INT-C04', 'INT-C05']) assert.equal(res[id].status, 'error', id);
    assert.ok(logged.length > 0, 'the error is logged');
  } finally { console.error = errors; }
});
