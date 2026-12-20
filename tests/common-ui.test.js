/** Ընդհանուր ինտերֆեյս. օգտատերեր և մուտքի մատյան, մենյու, ցանկերի ֆիլտրեր և նախազգուշացումներ, տույժեր, վահանակ */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_USERS, DEMO_PASSWORD, emailOk, filterSignIns, newUserError, passwordChangeError, signInPassword, userFields } from '../src/engine/auth.js';
import { INITIAL_STATE, can, migrateState } from '../src/engine/store.js';
import { NAVIGATION, navAllowed, navSelected } from '../src/layout/navigation.js';
import { conclusionFilters, conclusionLabel, resultSummary } from '../src/engine/conclusions.js';
import { applyFilters } from '../src/pages/filters.js';
import { listWarnings, penaltyRulesText } from '../src/engine/listWarnings.js';
import { importInfo, importPreview, penaltyLinked, penaltyMatches } from '../src/engine/penaltyImport.js';
import { dashboardView } from '../src/engine/dashboard.js';
import { evaluateAll } from '../src/engine/evaluator.js';
import { allVariableDefs } from '../src/engine/variables.js';
import { METRICS, valueTypeLabel } from '../src/engine/metrics.js';
import { demoPenalties, finalizeRecord } from '../src/data/penalties.js';
import { RULE_SEEDS } from '../src/rules/catalog.js';

const base = { variables: {}, ruleConfig: {}, customRules: RULE_SEEDS, corrections: {}, manualFlags: [], outages: {}, penalties: { records: demoPenalties() } };

test('password change: the current password is checked, the new one has a minimum length', () => {
  const user = DEFAULT_USERS[0];
  assert.match(passwordChangeError(user, 'սխալ', 'longenough1'), /Ընթացիկ/);
  assert.match(passwordChangeError(user, DEMO_PASSWORD, 'short'), /առնվազն 10/);
  assert.equal(passwordChangeError(user, DEMO_PASSWORD, 'longenough1'), null);
  const changed = [{ ...user, password: 'longenough1' }];
  assert.equal(signInPassword(changed, user.username, DEMO_PASSWORD).user, null);
  assert.ok(signInPassword(changed, user.username, 'longenough1').user);
});

test('users: email, displayed name, unique SSN and username', () => {
  assert.deepEqual(['', ' ', 'a@b.am', 'a@b', 'a b@c.am', '@b.am', 'a@b.'].map(emailOk), [true, true, true, false, false, false, false]);
  assert.equal(userFields({ firstName: ' Արամ ', lastName: 'Սարգսյան', patronymic: '', email: '', roles: [] }).name, 'Արամ Սարգսյան');
  const [u] = DEFAULT_USERS;
  assert.match(newUserError(DEFAULT_USERS, { ssn: u.ssn, username: 'nor' }), /ՀԾՀ/);
  assert.match(newUserError(DEFAULT_USERS, { ssn: '0000000001', username: ' ADMIN ' }), /օգտանուն/);
  assert.equal(newUserError(DEFAULT_USERS, { ssn: '0000000001', username: 'nor' }), null);
});

test('sign-in log filters', () => {
  const log = [
    { at: '2026-12-10T08:00:00', username: 'admin', ssn: '0000102110', method: 'password', ok: true, reason: null },
    { at: '2026-12-11T08:00:00', username: 'analyst', ssn: '0000100741', method: 'password', ok: false, reason: 'Սխալ գաղտնաբառ' },
    { at: '2026-12-12T08:00:00', username: null, ssn: '0000100741', method: 'MOBILE_ID', ok: true, reason: null },
  ];
  const none = { search: '', from: '', to: '', success: '', method: '', reason: '' };
  const idx = (f) => filterSignIns(log, { ...none, ...f }).map((x) => log.indexOf(x));
  assert.deepEqual(idx({}), [0, 1, 2]);
  assert.deepEqual(idx({ search: '100741' }), [1, 2]);
  assert.deepEqual(idx({ from: '2026-12-11', to: '2026-12-11' }), [1]);
  assert.deepEqual(idx({ success: 'false' }), [1]);
  assert.deepEqual(idx({ method: 'yesem' }), [2]);
  assert.deepEqual(idx({ reason: 'Սխալ գաղտնաբառ' }), [1]);
});

test('state of an earlier version: user names are split, the unit AMD becomes ՀՀ դրամ', () => {
  const users = [{ id: 'U9', ssn: '0000100741', username: 'x', name: 'Արամ Տեր Պետրոսյան', birthDate: '05/03/1980', roles: ['analyst'], active: true }];
  const st = migrateState({ ...INITIAL_STATE, users, customVariableDefs: [{ key: 'a', unit: 'AMD' }, { key: 'b', unit: '%' }], variableDefOverrides: { cash_threshold: { unit: 'AMD', label: 'Շեմ' } } });
  const [u] = st.users;
  assert.deepEqual([u.firstName, u.lastName, u.birthDate, u.email], ['Արամ', 'Տեր Պետրոսյան', '1980-03-05', '']);
  assert.deepEqual(st.customVariableDefs.map((d) => d.unit), ['ՀՀ դրամ', '%']);
  assert.deepEqual(st.variableDefOverrides.cash_threshold, { unit: 'ՀՀ դրամ', label: 'Շեմ' });
  assert.ok(allVariableDefs(st).every((d) => d.unit !== 'AMD'));
});

test('menu: every role sees its own sections', () => {
  const items = NAVIGATION.flatMap((g) => g.items);
  const seen = (role) => items.filter((i) => navAllowed(i, (p) => can([role], p))).map((i) => i.path);
  assert.deepEqual(seen('admin'), ['/', '/rules', '/variables', '/external', '/users', '/logs']);
  assert.ok(seen('analyst').includes('/declarations') && !seen('analyst').includes('/users'));
  assert.ok(navSelected({ path: '/' }, '/') && !navSelected({ path: '/' }, '/gifts') && navSelected({ path: '/gifts' }, '/gifts/5'));
});

test('risk filters: risky without a conclusion, changed after the conclusion', () => {
  const fired = (...ids) => Object.fromEntries(ids.map((ruleId) => [ruleId, { ruleId, status: 'fired' }]));
  const units = [1, 2, 3, 4].map((id) => ({ id, results: id === 4 ? {} : fired('GIF-R1'), manual: [], risky: id !== 4 }));
  const state = { conclusions: {
    'gifts:1': { status: 'in_review', result: resultSummary(units[0]) },
    'gifts:2': { status: 'violation', result: { score: null, risky: true, codes: ['GIF-R2'] } }, // նախորդ տարբերակի կարգավիճակ
    'gifts:3': { status: '', text: 'միայն տեքստ', result: resultSummary(units[2]) },
  } };
  const pick = (risk) => applyFilters(units, { q: '', year: '', risk, rule: [] }, { risky: (u) => u.risky, flagged: (u) => u.risky, ...conclusionFilters(state, 'gifts') }).map((u) => u.id);
  assert.deepEqual(pick('open'), [3]);
  assert.deepEqual(pick('changed'), [2]);
  assert.deepEqual(pick('risky'), [1, 2, 3]);
  assert.deepEqual([1, 2, 3].map((id) => conclusionLabel(state, 'gifts', id)), ['Ուսումնասիրվում է', 'Ավարտված', '']);
});

test('list warnings: enabled rules using a variable without values, directly or through complex variables and rules', () => {
  const rule = (id, direction, expression, enabled = true) => ({ id, kind: 'expression', direction, expression, enabled });
  const state = {
    customVariableDefs: [{ key: 'empty', label: 'Դատարկ', direction: 'declarations', directions: ['declarations', 'gifts'] }, { key: 'valued', label: 'Արժեքով', direction: 'declarations' }, { key: 'unused', label: 'Չօգտագործվող', direction: 'declarations' }],
    variables: { valued: [{ value: 5, effectiveFrom: '2020-01-01' }] },
    derivedVars: [{ key: 'ratio', direction: 'declarations', expression: 'doc.income / var.empty' }],
    customRules: [
      rule('DEC-R10', 'declarations', 'doc.income > var.empty'),
      rule('DEC-R2', 'declarations', 'doc.ratio > 1'),
      rule('DEC-R3', 'declarations', 'ext.penalty_late_count > 0'),
      rule('DEC-R4', 'declarations', 'doc.income > var.empty', false),
      rule('DEC-R5', 'declarations', 'doc.income > var.valued'),
      rule('DEC-R6', 'declarations', 'rule.DEC-R2 and doc.income > 0'),
      rule('GIF-R1', 'gifts', 'doc.amount > var.empty'),
    ],
  };
  const w = listWarnings(state, 'declarations');
  assert.deepEqual(w.unvalued, [{ key: 'empty', label: 'Դատարկ', rules: ['DEC-R2', 'DEC-R6', 'DEC-R10'] }]);
  assert.deepEqual(w.penaltyRules, ['DEC-R3']);
  assert.deepEqual(listWarnings({ ...state, penalties: { records: demoPenalties() } }, 'declarations').penaltyRules, []);
  assert.deepEqual(listWarnings(state, 'gifts'), { unvalued: [{ key: 'empty', label: 'Դատարկ', rules: ['GIF-R1'] }], penaltyRules: [] });
  // նախասահմանված վիճակում նախազգուշացումներ չկան
  for (const d of ['declarations', 'parties', 'gifts', 'integrity']) assert.deepEqual(listWarnings(base, d), { unvalued: [], penaltyRules: [] });
  assert.match(penaltyRulesText(['DEC-R3']), /կանոնը չի աշխատում/);
  assert.match(penaltyRulesText(['DEC-R3', 'DEC-R4']), /կանոնները չեն աշխատում/);
});

test('penalties import: rows that need attention and the counts of the history', () => {
  const P = demoPenalties();
  const byViv = (n, row) => ({ ...P.find((r) => r.vivNumber === n), row });
  const file = [byViv('61/26', 2), byViv('48/26', 3), byViv('41/25', 4), byViv('41/25', 5), byViv('70/26', 6)];
  const p = importPreview(file, [byViv('48/26', 1)]);
  const notes = Object.fromEntries(p.attention.map((x) => [x.row, x.note]));
  assert.match(notes[2], /^EPD-ում հրապարակված հայտարարագիր չի գտնվել/);
  assert.match(notes[3], /կամ դրանից առաջ. ուշացում չի համարվի; Արդեն առկա է/);
  assert.equal(notes[4], undefined);
  assert.equal(notes[5], 'Կրկնում է տող 4-ը. կներմուծվի միայն առաջինը');
  assert.match(notes[6], /^Չի կապակցվում՝ ՀԾՀ չկա/);
  assert.match(p.attention[0].record, /^ՎԻՎ Ա 61\/26, /);
  const meta = { fileName: 'f.xlsx', at: 'a', by: 'b' };
  assert.deepEqual(importInfo(p, false, 1, meta), { ...meta, replaced: false, rows: 5, added: 3, existing: 1, repeated: 1, removed: 0 });
  assert.deepEqual(importInfo(p, true, 1, meta), { ...meta, replaced: true, rows: 5, added: 4, existing: 0, repeated: 1, removed: 1 });
});

test('penalties: search by every word of the name, SSN or act number, linking filter', () => {
  const r = finalizeRecord({ firstName: 'ՎԱՀԵ', lastName: 'ՂԱԶԱՐՅԱՆ', ssn: '0000102184', vivNumber: '41/25', vivDate: '2025-04-15', year: 2024, declarationKind: 'Տարեկան' });
  assert.deepEqual(['', 'ղազարյան վահե', '1021', '41/25 վահե', 'վահե 99'].map((q) => penaltyMatches(r, q)), [true, true, true, true, false]);
  assert.deepEqual(['all', 'linked', 'unlinked'].map((l) => penaltyLinked(r, l)), [true, true, false]);
});

test('dashboard: totals by year add up, a rule counts once per document', () => {
  const R = evaluateAll(base);
  const v = dashboardView(R, base);
  const sum = (xs, k) => xs.reduce((n, x) => n + x[k], 0);
  for (const k of ['risky', 'total']) assert.equal(sum(v.years, k), sum(Object.values(v.directions), k));
  const { threshold, zero, belowHalf, belowThreshold, atThreshold } = v.scores;
  assert.equal(threshold, 60);
  assert.equal(zero + belowHalf + belowThreshold + atThreshold, R.declarations.length);
  assert.equal(atThreshold, v.directions.declarations.risky);
  const dec = v.topRules.find((r) => r.id.startsWith('DEC-'));
  assert.equal(dec.fired, R.declarations.filter((u) => u.scopes.some((s) => s.results[dec.id]?.status === 'fired')).length);
  assert.ok(v.topRules.length <= 10 && v.topRules.every((r, i, xs) => !i || xs[i - 1].fired >= r.fired));
  assert.equal(dashboardView(R, { ...base, variables: { dec_threshold: [] } }).scores, null);
});

test('variables page: value types', () => {
  const doc = (d, f) => valueTypeLabel(METRICS[d].doc.find(f));
  assert.equal(doc('declarations', (m) => m.type !== 'list'), 'թիվ');
  assert.equal(doc('declarations', (m) => m.listKind === 'money'), 'թվերի ցուցակ');
  assert.equal(doc('gifts', (m) => m.key === 'giver_name'), 'տեքստերի ցուցակ');
});
