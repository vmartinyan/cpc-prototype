/** Կանոնների, փոփոխականների, տույժերի և աղբյուրների փոփոխությունների ծանուցում (DEC-14, PAR-06, GIF-05, INT-08) */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { RULE_SEEDS } from '../src/rules/catalog.js';
import { changesBetween, withConfigChanges, closeConfigChanges } from '../src/engine/configChanges.js';
import { demoPenalties } from '../src/data/penalties.js';

const base = () => ({ variables: {}, ruleConfig: {}, customRules: RULE_SEEDS, formulaOverrides: {}, derivedVars: [], customVariableDefs: [], variableDefOverrides: {}, outages: {}, penalties: { records: demoPenalties(), imports: [] } });
const rule = (s, id, patch) => ({ ...s, customRules: s.customRules.map((r) => (r.id === id ? { ...r, ...patch } : r)) });
const short = (list) => list.map((c) => [c.direction, c.summary, c.rules.join(',')]);

test('rules: condition, state, new, deleted, weights and several at once', () => {
  const s = base();
  const r2 = s.customRules.find((r) => r.id === 'GIF-R2');
  assert.deepEqual(short(changesBetween(s, rule(s, 'GIF-R2', { expression: 'doc.count_year > 5' }))), [['gifts', 'GIF-R2. կանոնը փոխվել է', 'GIF-R2']]);
  assert.deepEqual(short(changesBetween(s, rule(s, 'GIF-R2', { enabled: false }))), [['gifts', 'GIF-R2. անջատվել է', 'GIF-R2']]);
  const without = { ...s, customRules: s.customRules.filter((r) => r.id !== 'GIF-R2') };
  assert.deepEqual(short(changesBetween(s, without)), [['gifts', 'GIF-R2. ջնջվել է', 'GIF-R2']]);
  assert.deepEqual(short(changesBetween(without, { ...without, customRules: [...without.customRules, r2] })), [['gifts', 'GIF-R2. նոր կանոն', 'GIF-R2']]);
  const two = rule(rule(s, 'GIF-R1', { enabled: false }), 'GIF-R2', { enabled: false });
  assert.deepEqual(short(changesBetween(s, two)), [['gifts', 'Կանոնների ներմուծում (2)', 'GIF-R1,GIF-R2']]);
  const dec = s.customRules.find((r) => r.direction === 'declarations');
  assert.deepEqual(short(changesBetween(s, rule(s, dec.id, { weight: Number(dec.weight) + 1 }))), [['declarations', 'Քաշերի բաշխում', dec.id]]);
});

test('changes that cannot affect results are not announced', () => {
  const s = base();
  assert.deepEqual(changesBetween(s, rule(s, 'GIF-R2', { title: 'Այլ', description: 'Այլ' })), []);
  const off = rule(s, 'GIF-R2', { enabled: false });
  assert.deepEqual(changesBetween(off, rule(off, 'GIF-R2', { expression: 'doc.count_year > 5' })), []);
  assert.deepEqual(changesBetween(s, { ...s, derivedVars: [{ key: 'unused', direction: 'gifts', label: 'x', expression: 'doc.count_year * 2' }] }), []);
  assert.deepEqual(changesBetween(s, { ...s, conclusions: { 'gifts:1': {} } }), []);
});

test('rules that use the changed rule or variable are listed too', () => {
  let s = base();
  s = { ...s, derivedVars: [{ key: 'twice', direction: 'gifts', label: 'x', expression: 'doc.count_year * 2' }], customRules: [...s.customRules,
    { id: 'GIF-R91', direction: 'gifts', title: 'x', expression: 'rule.GIF_R2 && doc.amount > 1', enabled: true },
    { id: 'GIF-R92', direction: 'gifts', title: 'y', expression: 'doc.twice > 10', enabled: true }] };
  assert.deepEqual(changesBetween(s, rule(s, 'GIF-R2', { expression: 'doc.count_year > 5' }))[0].rules, ['GIF-R2', 'GIF-R91']);
  assert.deepEqual(short(changesBetween(s, { ...s, derivedVars: [{ ...s.derivedVars[0], expression: 'doc.count_year * 3' }] })), [['gifts', 'doc.twice. բանաձևը փոխվել է', 'GIF-R92']]);
  const key = /var\.(\w+)/.exec(s.customRules.find((r) => r.direction === 'gifts' && /var\./.test(r.expression)).expression)[1];
  const [c] = changesBetween(s, { ...s, variables: { [key]: [{ value: 1, effectiveFrom: '2020-01-01' }] } });
  assert.equal(c.summary, `var.${key}. արժեքները փոխվել են`);
  assert.ok(c.rules.length > 0);
});

test('penalties: added, changed, removed, all removed, imported; source outage', () => {
  const s = base();
  const [a, ...rest] = s.penalties.records;
  const who = `${a.firstName} ${a.lastName}`;
  const summary = (from, to) => changesBetween({ ...s, penalties: from }, { ...s, penalties: to }).map((c) => c.summary)[0];
  const P = (records, imports = []) => ({ records, imports });
  assert.ok(summary(P(rest), P([...rest, a])).startsWith('Տույժեր. ավելացվել է գրառում (') && summary(P(rest), P([...rest, a])).includes(who));
  assert.match(summary(P([a]), P([{ ...a, amount: 1 }])), /^Տույժեր\. փոխվել է գրառում/);
  assert.match(summary(P([a, ...rest]), P(rest)), /^Տույժեր\. հեռացվել է գրառում/);
  assert.equal(summary(P([a, rest[0]]), P([])), 'Տույժեր. հեռացվել են բոլոր գրառումները (2)');
  assert.equal(summary(P([a]), P([{ ...rest[0] }], [{ fileName: 'f.xlsx' }])), 'Տույժեր. ներմուծվել է «f.xlsx» (1 գրառում, փոխարինել է բոլորը)');
  const out = changesBetween(s, { ...s, outages: { civil: true } });
  assert.ok(out.length > 0 && out.every((c) => c.rules.length && /անհասանելի/.test(c.summary)));
});

test('notices are kept newest first with date and author and are closed per direction', () => {
  const s = base();
  const one = withConfigChanges(rule(s, 'GIF-R2', { enabled: false }), s, { at: '2026-12-20T10:00:00Z', by: 'Ա' });
  const two = withConfigChanges(rule(one, 'INT-R2', { enabled: false }), one, { at: '2026-12-20T11:00:00Z', by: 'Բ' });
  assert.deepEqual(two.configChanges.map((c) => [c.id, c.direction, c.by]), [[2, 'integrity', 'Բ'], [1, 'gifts', 'Ա']]);
  assert.deepEqual(closeConfigChanges('gifts')(two).configChanges.map((c) => c.direction), ['integrity']);
  assert.equal(withConfigChanges(two, two, { at: 'x', by: 'y' }), two);
});
