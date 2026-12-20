import { test } from 'node:test';
import assert from 'node:assert/strict';
import { evaluateAll } from '../src/engine/evaluator.js';
import { parse, evaluate } from '../src/engine/expression.js';
import { KEYS, amd } from '../src/data/epd/repository.js';
import { RULE_SEEDS as SEEDS } from '../src/rules/catalog.js';
import { migrateFieldRefs } from '../src/engine/metrics.js';

const P = (k) => KEYS.person[k].instanceid;
const decl = (R, code) => R.declarations.find((u) => u.code === code);
const ind = (k) => `ind:${P(k)}`;

/** Հայտարարագրերի սկզբնական կանոններ (կառուցիչով)՝ փոփոխություններով. { 'DEC-R5': { enabled: false } } */
const seedsWith = (patch) => SEEDS.map((r) => (patch[r.id] ? { ...r, ...patch[r.id] } : r));
const base = { variables: {}, ruleConfig: {}, customRules: SEEDS, corrections: {}, manualFlags: [], outages: {} };
// նախկին «ցուցադրական արժեքները» (նվերի անսովոր արժեքի բազմապատկիչ, համեմատվող տարիներ) այժմ լռելյայն են
const demo = base;
const st = (u, id) => u.results?.[id]?.status;
const scopeSt = (u, key, id) => u.scopes.find((s) => s.key === key)?.results[id]?.status;

test('expression parser', () => {
  const ast = parse('doc.a + 12 * ext.b < var.c and not rule.GIF-R1');
  const r = evaluate(ast, { resolve: (ns, n) => ({ 'doc.a': 1, 'ext.b': 2, 'var.c': 30, 'rule.GIF-R1': 0 })[`${ns}.${n}`] });
  assert.equal(r.value, true);
  assert.throws(() => parse('doc.a +'));
  // ագրեգատները՝ ցուցակ տեսակի փոփոխականի վրա (բազմատող բաժնի դաշտ)
  const r2 = evaluate(parse('sum(doc.x) > 100 ԵՎ count(doc.x) == 2 ԵՎ max(doc.x) == 100 ԵՎ count(doc.t) == 1'), { resolve: (ns, n) => (n === 'x' ? [100, 2] : ['ա']) });
  assert.equal(r2.value, true);
  // աղյուսակի ուղղակի հղումը թույլատրված չէ, ցուցակը՝ միայն ֆունկցիայի մեջ, տեքստային ցուցակի գումարը՝ սխալ
  assert.throws(() => parse('sum(cash.amount) > 0'), /doc\./);
  assert.throws(() => evaluate(parse('doc.x > 0'), { resolve: () => [1] }), /sum\(\)/);
  assert.throws(() => evaluate(parse('sum(doc.t) > 0'), { resolve: () => ['ա'] }), /թվային/);
});

test('default state: all variables used by rules have values; an undefined variable is an empty value (not «not evaluated»)', () => {
  const R = evaluateAll(base);
  const d = decl(R, 'D-105-2025');
  // կենսաապահովման նվազագույն բյուջեն նախասահմանված է
  assert.equal(scopeSt(d, ind('PR-105'), 'DEC-R1'), 'fired');
  const ani = R.gifts.find((g) => g.gift.giftsubclassification === 1 && g.gift.originalprofile === P('PR-110'));
  assert.notEqual(st(ani, 'GIF-R4'), 'not_evaluated');
  const iq = R.integrity.find((q) => q.code === 'IQ-201');
  assert.notEqual(st(iq, 'INT-R2'), 'not_evaluated');
  // արժեքը ջնջված է՝ դատարկ արժեք (թվաբանության մեջ 0), կանոնը գնահատվում է
  const R0 = evaluateAll({ ...base, variables: { gift_unusual_mult: [], int_decl_years: [] } });
  const g0 = R0.gifts.find((g) => g.id === ani.id).results['GIF-R4'];
  assert.notEqual(g0.status, 'not_evaluated');
  assert.ok(g0.values.some((v) => v.label.startsWith('var.gift_unusual_mult') && v.value === null));
  // համեմատվող տարիների քանակը սահմանված չէ՝ «կիրառելի չէ» (համեմատվող հայտարարագրեր չկան)
  const i0 = R0.integrity.find((q) => q.code === 'IQ-201').results['INT-R2'];
  assert.equal(i0.status, 'not_applicable');
  assert.equal(i0.explanation, 'Համեմատվող հայտարարագրերի տարիների քանակը սահմանված չէ');
});

test('«not evaluated» only for an unavailable external source; missing data → empty value, the rule does not fire', async () => {
  const ev = (expr, vals = {}) => evaluate(parse(expr), { resolve: (ns, n) => vals[`${ns}.${n}`] ?? null }).value;
  // բաժանում զրոյի վրա (դատարկը 0 է)՝ դատարկ արժեք. համեմատությունը կեղծ է, թվաբանության մեջ՝ 0
  assert.equal(ev('5 / 0'), null);
  assert.equal(ev('5 / doc.x'), null);
  assert.equal(ev('5 / 0 > 0'), false);
  assert.equal(ev('5 / 0 < 0'), false);
  assert.equal(ev('5 / 0 + 1'), 1);
  assert.equal(ev('doc.x / 5'), 0);
  // դատարկ բանալի բառերի ցուցակ՝ 0 գտնված բառ
  assert.equal(ev('keywords(var.kw, doc.t)', { 'doc.t': ['ոչ սթափ'] }), 0);
  // rule.X. աշխատել է՝ 1, չի աշխատել կամ կիրառելի չէ՝ 0
  const R = evaluateAll({ ...base, customRules: [...SEEDS, { id: 'DEC-C01', kind: 'expression', direction: 'declarations', title: 't', expression: 'rule.DEC-R2 == 0', weight: 0 }] });
  assert.equal(scopeSt(decl(R, 'D-101-2025'), 'family', 'DEC-R2'), 'not_applicable');
  assert.equal(scopeSt(decl(R, 'D-101-2025'), 'family', 'DEC-C01'), 'fired');
  // տույժերի տվյալներ չկան՝ տույժերի քանակը 0
  assert.equal(scopeSt(decl(R, 'D-111-2024'), ind('PR-111'), 'DEC-R3'), 'not_fired');
  // ԲՊՌ-ում չգտնված անձը փաստ է. «չի գնահատվել» չէ
  const Rp = evaluateAll({ ...base, customRules: [...SEEDS, { id: 'PAR-C01', kind: 'expression', direction: 'parties', level: 'person', title: 't', expression: 'ext.bpr_found_by_psn == 0' }] });
  const liana = Rp.parties.persons.find((x) => x.names.includes('Լիանա Գասպարյան'));
  assert.equal(liana.results['PAR-C01'].status, 'fired');
  // ստացողի պաշտոնի տեսակը դատարկ է՝ GIF-R4-ը չի աշխատում (ոչ թե «չի գնահատվել»)
  const noPos = R.gifts.filter((g) => g.gift.giftsubclassification && !g.positiontype);
  assert.ok(noPos.length);
  assert.ok(noPos.every((g) => g.results['GIF-R4'].status === 'not_fired'));
  // ՀԾՀ չկա՝ ՔԿԱԳ-ի հարցում չի կատարվում, ազգականների քանակները դատարկ են
  const { civilKinship } = await import('../src/rules/declarations.js');
  const noCall = { get: () => { throw new Error('external call'); }, snap: () => {} };
  const k = civilKinship({ declaranttype: 1, year: 2025, ssn: null, originaldeclarant: -1, declarant: -1 }, noCall);
  assert.equal(k.civil.family, null);
  const { civilFamilySsns, incomeMonths, recentAcquisitions, positionText } = await import('../src/rules/integrity.js');
  assert.deepEqual(civilFamilySsns({ profile: { ssn: null }, integrity: { submissiondate: '2026-01-01' } }, noCall), []);
  // ներկայացման օր չունեցող հարցաթերթիկ
  const q0 = { integrity: { submissiondate: null }, rows: () => [] };
  assert.equal(incomeMonths(q0), 0);
  assert.deepEqual(recentAcquisitions(q0), []);
  // հաստատություն չունեցող պաշտոն
  assert.equal(positionText(null, 'Դասախոս', '09.2024', 'առ այսօր'), 'Դասախոս (09.2024–առ այսօր)');
  assert.equal(positionText('ԵՊՀ', 'Դասախոս', '09.2024', 'առ այսօր'), 'ԵՊՀ — Դասախոս (09.2024–առ այսօր)');
});

test('DEC-R2 takes the SSN from the declarant profile (de_declaration.ssn is often empty)', () => {
  // D-109-2025. de_declaration.ssn-ը դատարկ է, պրոֆիլում՝ լրացված
  assert.equal(KEYS.declaration['D-109-2025'].ssn, null);
  const R = evaluateAll(base);
  assert.equal(scopeSt(decl(R, 'D-109-2025'), ind('PR-109'), 'DEC-R2'), 'fired');
});

test('arithmetic: malformed numbers are syntax errors, text in arithmetic is an error (no NaN or string concatenation)', () => {
  assert.throws(() => parse('1.2.3 > 0'), SyntaxError);
  assert.throws(() => parse('1. > 0'), SyntaxError);
  assert.equal(evaluate(parse('1_000.5 + 1'), { resolve: () => null }).value, 1001.5);
  assert.throws(() => evaluate(parse('doc.name + 1'), { resolve: () => 'Արմեն' }), TypeError);
  assert.throws(() => evaluate(parse('-doc.name'), { resolve: () => 'Արմեն' }), TypeError);
});

test('declarations with demo values', () => {
  const R = evaluateAll(demo);
  const by = (code) => decl(R, code);
  assert.equal(scopeSt(by('D-105-2025'), ind('PR-105'), 'DEC-R1'), 'fired');
  assert.equal(scopeSt(by('D-101-2025'), ind('PR-101'), 'DEC-R1'), 'fired');
  assert.equal(scopeSt(by('D-101-2025'), ind('PR-102'), 'DEC-R1'), 'not_fired');
  // առանձին հաշվարկով աշխատում է, ընտանիքի կազմով՝ ոչ (ամուսնու եկամուտները ծածկում են)
  assert.equal(scopeSt(by('D-101-2025'), 'family', 'DEC-R1'), 'not_fired');
  assert.equal(scopeSt(by('D-105-2025'), 'family', 'DEC-R1'), 'fired');
  assert.equal(scopeSt(by('D-104-2025'), ind('PR-104'), 'DEC-R1'), 'not_fired');
  // եկամուտ 9.4 մլն − մեքենա 6 մլն − ավանդի աճ 2 մլն − կանխիկի աճ 0.5 մլն = 0.9 մլն < 85 091 × 12 (ավանդի աճը ծախս չէ, ԿԿՀ-ի սահմանում)
  assert.equal(scopeSt(by('D-107-2025'), ind('PR-107'), 'DEC-R1'), 'fired');
  assert.equal(scopeSt(by('D-108-2025'), ind('PR-108'), 'DEC-R1'), 'fired');
  // EPD-ից ստացվում են միայն հրապարակված (7) և ուղղման դիմում (36) կարգավիճակները (NFR-10). սևագիրը (D-111-2025) չի ստացվում
  assert.equal(R.declarations.some((u) => u.code === 'D-111-2025'), false);
  assert.ok(R.declarations.filter((u) => !u.statusOnly).every((u) => [7, 36].includes(u.decl.wfstateid)));
  const s = by('D-101-2025').scopes[0];
  assert.equal(s.exp.Dv, 8000000 + 2940000);
  assert.ok(R.declarations.every((u) => !u.risky));
  for (const u of R.declarations.filter((x) => !x.statusOnly)) console.log(u.code, u.scopes.map((sc) => `${sc.key}:${Math.round(sc.exp.monthly)}/${sc.score}`).join(' '));
});

test('correction DEC-10', () => {
  const R0 = evaluateAll(demo);
  const row = decl(R0, 'D-108-2025').scopes[0].exp.rows('de_financialmeanscash')[0];
  const R = evaluateAll({ ...demo, corrections: { [row.entityid]: { _declaration: KEYS.declaration['D-108-2025'].instanceid, _table: 'de_financialmeanscash', amountatendofyear_amount: 2500000 } } });
  const u = decl(R, 'D-108-2025');
  assert.equal(scopeSt(u, ind('PR-108'), 'DEC-R1'), 'not_fired');
  assert.equal(u.original.scopes[0].results['DEC-R1'].status, 'fired');
});

test('gifts', () => {
  const R = evaluateAll(demo);
  const g = (desc) => R.gifts.find((x) => x.gift.description === desc);
  assert.equal(st(g('Ձեռքի ժամացույց (շվեյցարական արտադրության)'), 'GIF-R1'), 'fired');
  assert.equal(st(g('Պլանշետ'), 'GIF-R1'), 'not_fired');
  // GIF-R1. ձևաթղթում արժեքը դատարկ է → կանոնը չի աշխատում (պայմանը կեղծ է)
  for (const empty of [null, undefined]) assert.equal(evaluate(parse('doc.amount_amd > var.gift_large_threshold'), { resolve: (ns) => (ns === 'doc' ? empty : 1000000) }).value, false);
  assert.equal(st(g('Միջազգային համաժողովի ճանապարհածախս և կացություն'), 'GIF-R1'), 'fired');
  assert.equal(st(g('Նոութբուք'), 'GIF-R2'), 'fired');
  assert.equal(st(g('Հեռուստացույց'), 'GIF-R3'), 'fired');
  assert.equal(st(g('Հեռուստացույց'), 'GIF-R2'), 'not_fired');
  // նախորդ տարում (2023) նվեր չկա → ստուգում չի կատարվում
  assert.equal(st(g('Գիրք-ալբոմ'), 'GIF-R2'), 'not_fired');
  assert.equal(st(g('Գիրք-ալբոմ'), 'GIF-R3'), 'not_fired');
  assert.equal(st(g('Կրթաթոշակ մագիստրոսական ծրագրի համար'), 'GIF-R4'), 'fired');
  assert.equal(st(g('Կրթաթոշակ վերապատրաստման դասընթացի համար'), 'GIF-R4'), 'not_fired');
  assert.equal(st(g('Ձեռքի ժամացույց (շվեյցարական արտադրության)'), 'GIF-R4'), 'not_applicable');
  // GIF-R5. արժեքը EPD-ի AI գնահատականի [նվազագույն, առավելագույն] միջակայքից դուրս է (900 000 > 520 000)
  assert.equal(st(g('Հեռուստացույց'), 'GIF-R5'), 'fired');
  assert.equal(st(g('Նոութբուք'), 'GIF-R5'), 'not_fired'); // 700 000 ∈ [520 000, 780 000]
  assert.equal(st(g('Հուշանվեր՝ ձեռագործ գորգ (փոքր)'), 'GIF-R5'), 'not_fired'); // արժեքը որոշել չի հաջողվել → չի աշխատում
  assert.equal(st(g('Պլանշետ'), 'GIF-R5'), 'not_fired'); // EPD-ում AI գնահատական չկա → չի աշխատում
  // doc.peer_median. նույն խումբը, ինչ doc.peer_min-ը (կրթաթոշակներ՝ 600 000, 100 000, 120 000, 0-ն բացառված) → 120 000.
  // մեդիանով կանոնը. 600 000 > 5 × 120 000 չէ
  const Rm = evaluateAll({ ...demo, customRules: seedsWith({ 'GIF-R4': { expression: 'doc.amount_amd > var.gift_unusual_mult * doc.peer_median and doc.peer_median > 0' } }) });
  const gm = Rm.gifts.find((x) => x.gift.description === 'Կրթաթոշակ մագիստրոսական ծրագրի համար');
  assert.equal(gm.agg.peerMedian, 120000);
  assert.equal(st(gm, 'GIF-R4'), 'not_fired');
  assert.equal(st(Rm.gifts.find((x) => x.gift.description === 'Ձեռքի ժամացույց (շվեյցարական արտադրության)'), 'GIF-R4'), 'not_applicable');
  assert.equal(st(g('Հուշանվեր՝ ձեռագործ գորգ (փոքր)'), 'GIF-R6'), 'fired');
  assert.equal(st(g('Նոութբուք'), 'GIF-R6'), 'not_fired');
  // GIF-R7. ազգականները՝ ՔԿԱԳ-ից. նվիրատուն հայրանունով (եղբայր «Հայկ Մհերի Խաչատրյան») և առանց հայրանվան (մայր «Արուսյակ Հովհաննիսյան»).
  // ՔԿԱԳ-ն անհասանելի է → «չի գնահատվել» (COM-17)
  assert.equal(st(g('Ծաղկեփունջ և հուշանվեր'), 'GIF-R7'), 'not_fired');
  const Rc = evaluateAll({ ...demo, outages: { civil: true } });
  assert.equal(st(Rc.gifts.find((x) => x.gift.description === 'Բջջային հեռախոս'), 'GIF-R7'), 'not_evaluated');
  // GIF-R6. տվյալ և նախորդ N տարիների հայտարարագրեր. գորգը (2025) Երևանի քաղաքապետարանից է, որը 2024 թ. հայտարարագրի
  // պայմանագրի կողմն է. N = 0-ի դեպքում ստուգվում է միայն 2025 թ. հայտարարագիրը → չի աշխատում
  const R0y = evaluateAll({ ...demo, variables: { gift_contract_years: [{ value: 0, effectiveFrom: '2020-01-01' }] } });
  assert.equal(st(R0y.gifts.find((x) => x.gift.description === 'Հուշանվեր՝ ձեռագործ գորգ (փոքր)'), 'GIF-R6'), 'not_fired');
  // ստացողը միջակայքում հայտարարագիր չունի → կանոնը չի աշխատում
  const noDecl = R.gifts.find((x) => x.recipientContracts.length === 0);
  assert.equal(st(noDecl, 'GIF-R6'), 'not_fired');
  assert.equal(st(g('Բջջային հեռախոս'), 'GIF-R7'), 'fired');
  assert.equal(st(g('Հանգստյան գոտու ուղեգիր'), 'GIF-R7'), 'fired');
  assert.equal(st(g('Գիրք'), 'GIF-R7'), 'not_fired');
});

test('parties', () => {
  const R = evaluateAll(demo);
  const p = (name, year = 2025) => R.parties.persons.filter((x) => x.year === year && x.names.includes(name));
  assert.equal(st(p('Արսեն Մարտիրոսյան')[0], 'PAR-R1'), 'fired');
  assert.equal(st(p('Կարինե Դավթյան')[0], 'PAR-R1'), 'fired');
  assert.equal(st(p('Հրանտ Սիմոնյան')[0], 'PAR-R1'), 'not_fired');
  assert.equal(st(p('Գոռ Եղիազարյան')[0], 'PAR-R1'), 'fired');
  assert.equal(p('Վարդան Պետրոսյան').length, 2);
  assert.ok(p('Վարդան Պետրոսյան').every((x) => st(x, 'PAR-R1') === 'not_fired'));
  assert.equal(st(p('Կարեն Մարտիրոսյան')[0], 'PAR-R6'), 'fired');
  assert.equal(st(p('Սոնա Հակոբյան')[0], 'PAR-R6'), 'fired');
  assert.equal(st(p('Արտակ Բադալյան')[0], 'PAR-R6'), 'fired');
  assert.equal(st(p('Լիանա Գասպարյան')[0], 'PAR-R6'), 'fired'); // համարով ԲՊՌ-ում անձ չի գտնվել
  assert.equal(st(p('Արսեն Մարտիրոսյան')[0], 'PAR-R6'), 'not_fired');
  const R2 = evaluateAll({ ...demo, outages: { bpr: true } });
  const ars = R2.parties.persons.find((x) => x.names.includes('Արսեն Մարտիրոսյան') && x.year === 2025);
  assert.equal(st(ars, 'PAR-R6'), 'not_evaluated');
  console.log(R.parties.parties.map((x) => `${x.name} ${x.year} risky=${x.risky} ${x.riskyPersons.length}/${x.persons.length}`).join('\n'));
});

test('integrity', () => {
  const R = evaluateAll(demo);
  const q = (id) => R.integrity.find((x) => x.code === id);
  assert.equal(R.integrity.length, 5);
  assert.equal(st(q('IQ-201'), 'INT-R2'), 'fired');
  assert.equal(st(q('IQ-201'), 'INT-R3'), 'fired');
  assert.equal(st(q('IQ-201'), 'INT-R4'), 'fired');
  assert.equal(st(q('IQ-201'), 'INT-R8a'), 'fired');
  assert.equal(st(q('IQ-201'), 'INT-R8c'), 'fired');
  assert.equal(st(q('IQ-201'), 'INT-R8b'), 'fired'); // շեմ 1. առնվազն մեկ վարչական պատասխանատվություն
  assert.equal(st(q('IQ-202'), 'INT-R2'), 'not_applicable');
  assert.equal(q('IQ-202').risky, false);
  assert.equal(st(q('IQ-203'), 'INT-R5a'), 'fired');
  assert.equal(st(q('IQ-203'), 'INT-R5b'), 'fired');
  assert.equal(st(q('IQ-203'), 'INT-R6'), 'fired');
  assert.equal(st(q('IQ-203'), 'INT-R9b'), 'fired');
  assert.equal(st(q('IQ-203'), 'INT-R9c'), 'fired');
  assert.equal(st(q('IQ-204'), 'INT-R7a'), 'fired');
  assert.equal(st(q('IQ-204'), 'INT-R7b'), 'fired');
  assert.equal(st(q('IQ-204'), 'INT-R10'), 'fired');
  assert.equal(st(q('IQ-204'), 'INT-R11a'), 'fired');
  assert.equal(st(q('IQ-205'), 'INT-R2'), 'not_fired');
  assert.equal(st(q('IQ-205'), 'INT-R4'), 'not_fired');
  assert.equal(st(q('IQ-205'), 'INT-R8c'), 'not_fired'); // «Ոչ» պատասխան → բանալի բառերը չեն որոնվում (INT-06)
  // աղյուսակում մեկ վարչական պատասխանատվություն կա (պատասխանը՝ «Ոչ») → քանակը ≥ 1 (INT-R8b)
  assert.equal(st(q('IQ-205'), 'INT-R8a'), 'not_fired');
  assert.equal(st(q('IQ-205'), 'INT-R8b'), 'fired');
  assert.equal(q('IQ-202').risky, false);
});

test('builder rules + chaining + cycles', () => {
  const s = { ...demo, customRules: [...SEEDS,
    { id: 'C-1', kind: 'expression', direction: 'declarations', title: 'x', expression: 'ext.cadastre_owned_count > doc.realestate_count', weight: 10 },
    { id: 'C-2', kind: 'expression', direction: 'declarations', title: 'y', expression: 'rule.C-1 and rule.DEC-R1', weight: 5 },
    { id: 'C-3', kind: 'expression', direction: 'gifts', title: 'z', expression: 'rule.C-4' },
    { id: 'C-4', kind: 'expression', direction: 'gifts', title: 'z', expression: 'rule.C-3' },
  ] };
  const R = evaluateAll(s);
  const a = decl(R, 'D-101-2025');
  assert.equal(scopeSt(a, ind('PR-101'), 'C-1'), 'fired');
  assert.equal(scopeSt(a, ind('PR-101'), 'C-2'), 'fired');
  assert.equal(a.scopes[0].score, 45);
  const g = decl(R, 'D-104-2025');
  assert.equal(scopeSt(g, ind('PR-104'), 'C-1'), 'not_fired');
  assert.equal(R.gifts[0].results['C-3'].status, 'error');
});

test('EPD structure: versions, rejected rows, preliminary report', () => {
  const R = evaluateAll(demo);
  assert.equal(R.declarations.filter((u) => u.code === 'D-104-2025').length, 1);
  assert.ok(!R.parties.reports.some((r) => r.code === 'RP-1-2025-PRE'));
  const ars = R.parties.persons.find((x) => x.names.includes('Արսեն Մարտիրոսյան') && x.year === 2025);
  assert.equal(ars.total, 11000000); // ոչ ընթացիկ տարբերակի 16 մլն-ը չի ներառվում
  const t = decl(R, 'D-105-2025').scopes[0].exp;
  assert.equal(t.loansReceived, 30000000);
  assert.equal(t.E, 36000000);
});

test('declaration rules are builder rules: penalty rules (also on unpublished/missing rows) are recognised from the condition', async () => {
  const { isPenaltyRule, effectiveRules } = await import('../src/engine/evaluator.js');
  const kinds = effectiveRules(base).filter((r) => r.direction === 'declarations').map((r) => `${r.id}:${r.kind}:${isPenaltyRule(r)}`);
  assert.deepEqual(kinds, ['DEC-R1:expression:false', 'DEC-R2:expression:false', 'DEC-R3:expression:true', 'DEC-R4:expression:true', 'DEC-R5:expression:false', 'DEC-R6:expression:false', 'DEC-R6-2:expression:false']);
  // տույժերի տվյալ + հրապարակման կարգավիճակ՝ տույժերի կանոն. բովանդակային փոփոխականով՝ ոչ
  const mk = (expression) => effectiveRules({ ...base, customRules: [{ id: 'C', kind: 'expression', direction: 'declarations', expression }] }).find((r) => r.id === 'C');
  assert.equal(isPenaltyRule(mk('ext.penalty_late_count >= 1 and doc.is_published == 0')), true);
  assert.equal(isPenaltyRule(mk('ext.penalty_late_count >= 1 and doc.cash_end > 0')), false);
  assert.equal(isPenaltyRule(mk('doc.is_published == 0')), false);
});

test('builder: EPD table fields are simple variables (lists) with aggregates', () => {
  const mk = (expression) => evaluateAll({ ...demo, customRules: [...SEEDS, { id: 'C-T', kind: 'expression', direction: 'integrity', title: 't', expression }] });
  const st = (R) => R.integrity.map((u) => u.results['C-T']?.status);
  assert.ok(st(mk('count(doc.disciplinary_basis) >= 1')).includes('fired'));
  assert.ok(st(mk('count(doc.no_such_field) > 0')).every((x) => x === 'error'));
  // պահված նախկին գրելաձևը թարմացվում է
  assert.equal(migrateFieldRefs('declarations', 'sum(cash.amountatendofyear_amd) > 0 and missing(de_membershipinpartiesdetails.partyname, decl.x) > 0'), 'sum(doc.cash_amountatendofyear) > 0 and missing(doc.party_membership_partyname, decl.x) > 0');
  assert.equal(migrateFieldRefs('integrity', 'keywords(var.k, disciplinary.basis, doc.disciplinary_type) > 0'), 'keywords(var.k, doc.disciplinary_basis, doc.disciplinary_liabilitytype) > 0');
});

test('DEC-R2: undeclared person2 from civil registry (ՔԿԱԳ)', () => {
  const R = evaluateAll(base);
  // Սուրեն Վարդանյան. կինը (Լիանա) ՔԿԱԳ-ում կա, հայտարարագրում նշված չէ
  assert.equal(scopeSt(decl(R, 'D-109-2025'), ind('PR-109'), 'DEC-R2'), 'fired');
  // Արմեն Հովհաննիսյան. կինը նշված է ընտանիքի անդամների մեջ
  assert.equal(scopeSt(decl(R, 'D-101-2025'), ind('PR-101'), 'DEC-R2'), 'not_fired');
  // ընտանիքի ընդհանուր կազմում կիրառելի չէ (նաև ռիսկային դեպքում)
  assert.equal(scopeSt(decl(R, 'D-101-2025'), 'family', 'DEC-R2'), 'not_applicable');
  assert.equal(scopeSt(decl(R, 'D-105-2025'), 'family', 'DEC-R2'), 'not_applicable');
  // ընտանիքի անդամի առանձին հայտարարագիր
  assert.equal(scopeSt(decl(R, 'D-101-2025'), ind('PR-102'), 'DEC-R2'), 'not_applicable');
  // միայն եղբայր/քույր (Նարինե) և միայն խնամիներ (Տիգրան)
  assert.equal(scopeSt(decl(R, 'D-107-2025'), ind('PR-107'), 'DEC-R2'), 'fired');
  assert.equal(scopeSt(decl(R, 'D-105-2025'), ind('PR-105'), 'DEC-R2'), 'fired');
  // ՔԿԱԳ-ում ակտեր չկան
  assert.equal(scopeSt(decl(R, 'D-104-2025'), ind('PR-104'), 'DEC-R2'), 'not_fired');
  // ՔԿԱԳ-ն անհասանելի է → չի գնահատվել (COM-17)
  const off = evaluateAll({ ...base, outages: { civil: true } });
  assert.equal(scopeSt(decl(off, 'D-109-2025'), ind('PR-109'), 'DEC-R2'), 'not_evaluated');
});

test('DEC-R2: ՔԿԱԳ spouse + children (roles, divorce, reporting date)', async () => {
  const { civilKinship } = await import('../src/rules/declarations.js');
  const { adapters } = await import('../src/adapters/index.js');
  const { setOutages } = await import('../src/adapters/transport.js');
  setOutages({});
  const ext = { get: (fn, ...a) => adapters[fn](...a), snap: () => {} };
  const fam = (ssn, year) => civilKinship({ declaranttype: 1, ssn, year, declarant: null }, ext);
  // կին հայտարարատու (person2-ն ինքն է). ամուսինը person-ն է, երեխան՝ ծննդյան ակտից
  const lilit = fam('0000100963', 2025);
  assert.equal(lilit.spouses[0].firstName, 'Արմեն');
  assert.equal(lilit.children.length, 1);
  assert.equal(lilit.civil.family, 2);
  // Գևորգ. ամուսնություն 2011, երեխա 2013, ամուսնալուծություն 2018
  const g2025 = fam('0000100186', 2025);
  assert.deepEqual([g2025.spouses.length, g2025.formerSpouses.length, g2025.children.length], [0, 1, 1]);
  const g2015 = fam('0000100186', 2015); // ամուսնալուծությունը դեռ չի եղել
  assert.deepEqual([g2015.spouses.length, g2015.children.length], [1, 1]);
  const g2012 = fam('0000100186', 2012); // երեխան դեռ չի ծնվել
  assert.deepEqual([g2012.spouses.length, g2012.children.length], [1, 0]);
  // եղբայրներ/քույրեր՝ ծնողների ակտերով, խնամիներ՝ ամուսնու ծննդյան ակտով
  const suren = fam('0000101777', 2025);
  assert.deepEqual(suren.siblings.map((x) => x.firstName), ['Արթուր']);
  assert.deepEqual(suren.inlaws.map((x) => x.firstName).sort(), ['Գուրգեն', 'Սիրանուշ']);
  assert.equal(fam('0000101148', 2025).civil.siblings, 1); // Նարինե. քույր Մարինա
  assert.equal(fam('0000101148', 1989).civil.siblings, 0); // քույրը ծնվել է 1990-ին
});

test('DEC-R2: deceased relatives are excluded as of the submission date', async () => {
  const { civilKinship } = await import('../src/rules/declarations.js');
  const { adapters } = await import('../src/adapters/index.js');
  const { setOutages } = await import('../src/adapters/transport.js');
  setOutages({});
  const ext = { get: (fn, ...a) => adapters[fn](...a), snap: () => {} };
  const armen = (year, publishedon) => civilKinship({ declaranttype: 1, ssn: '0000101925', year, publishedon, declarant: null }, ext);
  // հայրը մահացել է 11.03.2019 (ՔԿԱԳ-ի մահվան ակտ)
  const after = armen(2025, '2026-03-16T09:30:00');
  assert.deepEqual([after.parents.length, after.deceased.parents.length], [1, 1]);
  assert.equal(after.deceased.parents[0].death.date, '2019-03-11');
  // 2018-ի հայտարարագիրը ներկայացվել (հրապարակվել) է մահից առաջ → հայրը հաշվվում է
  const before = armen(2018, '2019-02-01T09:30:00');
  assert.deepEqual([before.parents.length, before.deceased.parents.length], [2, 0]);
  // մահը ստուգվում է միայն ՔԿԱԳ-ով. ՔԿԱԳ-ում մահվան ակտ չունեցողը համարվում է կենդանի
  const tigran = civilKinship({ declaranttype: 1, ssn: '0000100112', year: 2025, publishedon: '2026-03-30T20:00:00', declarant: null }, ext);
  assert.deepEqual([tigran.deceased.inlaws.length, tigran.civil.inlaws], [0, 2]);
  // ՀԾՀ չունեցող անձ (Տիգրանի մայրը)՝ չի ստուգվում, հաշվվում է
  assert.ok(tigran.unchecked.some((x) => x.firstName === 'Ռուզաննա'));

  const R = evaluateAll(base);
  assert.equal(scopeSt(decl(R, 'D-101-2025'), ind('PR-101'), 'DEC-R2'), 'not_fired');
  // ԲՊՌ-ն DEC-R2-ում չի օգտագործվում
  const off = evaluateAll({ ...base, outages: { bpr: true } });
  assert.equal(scopeSt(decl(off, 'D-101-2025'), ind('PR-101'), 'DEC-R2'), 'not_fired');
  setOutages({});
});

test('DEC-R3/DEC-R4: penalties file (all declaration statuses, missing declarations)', async () => {
  const { demoPenalties, parsePenaltyRows } = await import('../src/data/penalties.js');
  const R0 = evaluateAll(base);
  // առանց տույժերի ֆայլի՝ տույժերի քանակը 0
  assert.equal(scopeSt(decl(R0, 'D-111-2024'), ind('PR-111'), 'DEC-R3'), 'not_fired');
  assert.equal(R0.declarations.some((u) => u.code === 'D-111-2025'), false); // սևագիրը չի ստացվում

  const R = evaluateAll({ ...base, penalties: { records: demoPenalties() } });
  // ներկայացվել (հրապարակվել) է տույժից հետո
  assert.equal(scopeSt(decl(R, 'D-111-2024'), ind('PR-111'), 'DEC-R3'), 'fired');
  // հրապարակվել է մինչև տույժը
  assert.equal(scopeSt(decl(R, 'D-108-2025'), ind('PR-108'), 'DEC-R3'), 'not_fired');
  // տույժ չկա
  assert.equal(scopeSt(decl(R, 'D-101-2025'), ind('PR-101'), 'DEC-R3'), 'not_fired');
  // EPD-ից հայտարարագիր չի ստացվել (չկա կամ սևագիր է՝ Վահե 2025), տույժերի ֆայլում կա
  const missing = R.declarations.filter((u) => u.missing);
  assert.deepEqual(missing.map((u) => u.profile.ssn).sort(), ['0000100001', '0000101962', '0000102184']);
  assert.ok(missing.every((u) => u.scopes[0].results['DEC-R4'].status === 'fired'));
  // կապակցման համար անբավարար գրառումներ (ՀԾՀ կամ տարի չկա)՝ միավոր չեն ստեղծում
  assert.equal(R.declarations.filter((u) => u.missing && u.profile.ssn === '0000101148').length, 0);

  // ֆայլի վերնագրերով ճանաչում (սյունակների հերթականությունը կարևոր չէ)
  const { records, missingColumns } = parsePenaltyRows([
    ['ՀԾՀ', 'Տարի', 'ՎԻՎ Ա\nամսաթիվ', 'Հայտարարագրի\nկամ\nհաշվետվություն\nտեսակ', 'Անուն', 'Ազգանուն'],
    ['0000102184', '2024', '45762', 'Տարեկան', 'Վահե', 'Ղազարյան'],
    ['', '', '45762', '', 'Անհայտ', ''],
  ]);
  assert.equal(records.length, 2);
  assert.deepEqual([records[0].vivDate, records[0].year, records[0].declarationType, records[0].issues.length], ['2025-04-15', 2024, 1, 0]);
  assert.ok(records[1].issues.includes('ՀԾՀ չկա'));
  assert.ok(missingColumns.includes('basis'));
});

test('DEC-R3/DEC-R4: person history — any declaration type, this and later yearly declarations, applied once', async () => {
  const { demoPenalties } = await import('../src/data/penalties.js');
  const R = evaluateAll({ ...base, penalties: { records: demoPenalties() } });
  const res = (code, person, id) => decl(R, code).scopes.find((s) => s.key === ind(person)).results[id];
  // ստանձնելու հայտարարագիրը (2021) հրապարակվել է տույժից հետո → DEC-R3 հաջորդ տարիների տարեկան հայտարարագրերում
  assert.equal(res('D-107-2024', 'PR-107', 'DEC-R3').status, 'fired');
  assert.equal(res('D-107-2025', 'PR-107', 'DEC-R3').status, 'fired');
  // ստանձնելու հայտարարագիրը (2022) EPD-ում չկա → DEC-R4
  assert.equal(res('D-105-2025', 'PR-105', 'DEC-R4').status, 'fired');
  // ընտանիքի անդամի տույժը՝ նրա առանձին հաշվարկում, ոչ պաշտոնատար անձի և ոչ ընտանիքի կազմի
  assert.equal(res('D-105-2024', 'PR-106', 'DEC-R3').status, 'fired');
  assert.equal(res('D-105-2024', 'PR-105', 'DEC-R3').status, 'not_fired');
  assert.equal(decl(R, 'D-105-2024').scopes.find((s) => s.kind === 'family').results['DEC-R3'].status, 'not_applicable');
  // 2024-ի ուշացումը կիրառվում է նաև 2025-ի (EPD-ից չստացված սևագիր) վրա, իսկ 2025-ի չներկայացումը՝ ոչ 2024-ի վրա
  const vahe2025 = R.declarations.find((u) => u.missing && u.profile.ssn === '0000102184' && u.year === 2025);
  assert.equal(vahe2025.scopes[0].results['DEC-R3'].status, 'fired');
  assert.equal(vahe2025.scopes[0].results['DEC-R4'].status, 'fired');
  assert.equal(res('D-111-2024', 'PR-111', 'DEC-R4').status, 'not_fired');
  // մեկ անգամ՝ մի քանի ուշացման դեպքում էլ քաշը մեկն է
  const extra = { ...demoPenalties()[0], id: 'PN-X', vivNumber: '99/26', vivDate: '2021-08-25', declarationKind: 'Ստանձնելու', declarationType: 2, ssn: '0000101148', year: 2021 };
  const R2 = evaluateAll({ ...base, penalties: { records: [...demoPenalties(), extra] } });
  const r3 = decl(R2, 'D-107-2025').scopes[0].results['DEC-R3'];
  assert.equal(r3.status, 'fired');
  assert.equal(r3.weight, 3);
  // ՀԾՀ-ն վերցվում է պրոֆիլից (de_declaration.ssn-ը EPD-ում հիմնականում դատարկ է)
  const { declarationSsn } = await import('../src/engine/evaluator.js');
  const d = decl(R, 'D-111-2024').decl;
  assert.equal(declarationSsn({ ...d, ssn: null }), '0000102184');
});

test('penalty record check against EPD on entry/import: not found, published before the penalty', async () => {
  const { demoPenalties, finalizeRecord } = await import('../src/data/penalties.js');
  const { checkPenaltyRecord } = await import('../src/engine/evaluator.js');
  const P = demoPenalties();
  const byViv = (n) => P.find((r) => r.vivNumber === n);
  assert.equal(checkPenaltyRecord(byViv('61/26')).warning, 'not_found'); // Սամվել 2025, EPD-ում չկա
  assert.equal(checkPenaltyRecord(byViv('48/26')).warning, 'before'); // Դավիթ 2025, հրապարակվել է մինչև տույժը
  assert.equal(checkPenaltyRecord(byViv('41/25')).warning, null); // Վահե 2024, ուշացում
  assert.equal(checkPenaltyRecord(byViv('57/26')).warning, 'not_found'); // Վահե 2025, սևագիր. EPD-ից չի ստացվում (NFR-10), չներկայացում
  assert.equal(checkPenaltyRecord(byViv('70/26')), null); // չի կապակցվում (ՀԾՀ չկա)
  // տարվա սխալ՝ հայտարարագիր չի գտնվում
  assert.equal(checkPenaltyRecord(finalizeRecord({ ...byViv('41/25'), year: 2019 })).warning, 'not_found');
});

test('variables page: usage of simple (doc.) and external (ext.) variables', async () => {
  const { refUsage } = await import('../src/engine/variableUsage.js');
  assert.deepEqual(refUsage(base, 'ext', 'penalty_late_count', 'declarations'), ['DEC-R3']);
  assert.deepEqual(refUsage(base, 'ext', 'civil_family_count', 'declarations'), ['DEC-R2']);
  assert.ok(refUsage(base, 'doc', 'bank_start', 'declarations').includes('doc.money_start')); // ընթացիկ ծախսի բանաձև
  assert.ok(refUsage(base, 'doc', 'cash_start', 'declarations').includes('DEC-R5'));
  // փոխված պայման և մասնագետի նոր կանոն
  const st = { customRules: [...seedsWith({ 'DEC-R3': { expression: 'ext.penalty_unsubmitted_count >= 2' } }), { id: 'C-1', kind: 'expression', direction: 'declarations', expression: 'ext.penalty_late_count > 1' }] };
  assert.deepEqual(refUsage(st, 'ext', 'penalty_late_count', 'declarations'), ['C-1']);
  assert.deepEqual(refUsage(st, 'ext', 'penalty_unsubmitted_count', 'declarations'), ['DEC-R3', 'DEC-R4']);
});

test('only yearly declarations are evaluation units (other types feed the penalty history)', async () => {
  const { demoPenalties } = await import('../src/data/penalties.js');
  const termination = { ...demoPenalties()[2], row: 99, declarationKind: 'Դադարեցնելու', declarationType: 3, ssn: '0000100815' };
  const R = evaluateAll({ ...base, penalties: { records: [...demoPenalties(), termination] } });
  assert.ok(R.declarations.every((u) => (u.decl ? u.decl.declarationtype : u.declarationType) === 1));
  assert.equal(R.declarations.filter((u) => u.profile.ssn === '0000100815').length, 0);
});

test('penalties template (.xlsx) round-trip: written template is recognised on import', async () => {
  const { buildXlsx } = await import('../src/data/xlsxWriter.js');
  const { readXlsx } = await import('../src/data/xlsx.js');
  const { penaltyTemplateSheets, parsePenaltyRows } = await import('../src/data/penalties.js');
  const sheets = penaltyTemplateSheets();
  const empty = parsePenaltyRows(await readXlsx(buildXlsx(sheets)));
  assert.deepEqual([empty.records.length, empty.missingColumns], [0, []]);
  // լրացված տող (ՀԾՀ՝ առաջին 0-ով, ամսաթիվ՝ տեքստ)
  sheets[0].rows = [['1', '05/26', '12.05.2026', 'Տիգրան', 'Մկրտչյան', '', '0000100112', 'Պ/Ա', 'Կոմիտեի նախագահ', '2025', 'Տարեկան', '169.28/5', '', '', '', '']];
  const { records } = parsePenaltyRows(await readXlsx(buildXlsx(sheets)));
  assert.deepEqual([records[0].ssn, records[0].vivDate, records[0].year, records[0].declarationType, records[0].issues], ['0000100112', '2026-05-12', 2025, 1, []]);
});

test('stored evaluations: results change only after re-evaluation; local actions re-evaluate the unit', async () => {
  const { autoEvaluations, snapshotOf, withStored } = await import('../src/engine/evaluations.js');
  const ctx = { at: '2026-11-23T10:00:00Z', by: 'test' };
  const R1 = evaluateAll(base);
  const stored = autoEvaluations(R1.declarations, {}, ctx);
  assert.equal(Object.keys(stored).length, R1.declarations.length); // նոր հայտարարագրերը՝ ավտոմատ
  const suren = (R) => R.declarations.find((u) => u.code === 'D-109-2025');
  // կանոնն անջատվել է. պահված արդյունքը չի փոխվում, նշվում է «պահանջվում է վերագնահատում»
  const R2 = evaluateAll({ ...base, customRules: seedsWith({ 'DEC-R2': { enabled: false } }) });
  assert.deepEqual(autoEvaluations(R2.declarations, stored, ctx), {});
  const shown = withStored(suren(R2), stored[suren(R2).id]);
  assert.equal(shown.scopes[0].results['DEC-R2'].status, 'fired');
  assert.equal(shown.stale, true);
  // վերագնահատում
  const after = withStored(suren(R2), snapshotOf(suren(R2), ctx));
  assert.equal(after.scopes[0].results['DEC-R2'], undefined);
  assert.equal(after.stale, false);
  // ձեռքով նշում. վերագնահատվում է միայն այդ հայտարարագիրը
  const R3 = evaluateAll({ ...base, manualFlags: [{ id: 'M1', direction: 'declarations', unitId: suren(R1).id, weight: 10 }] });
  assert.deepEqual(Object.keys(autoEvaluations(R3.declarations, stored, ctx)), [String(suren(R1).id)]);
  // ճշգրտում (DEC-10). ավտոմատ չի վերագնահատվում, հայտարարագիրը նշվում է «պահանջվում է վերագնահատում»
  const R4 = evaluateAll(base);
  const davit = R4.declarations.find((u) => u.code === 'D-108-2025');
  const st4 = autoEvaluations(R4.declarations, {}, ctx);
  const row = davit.scopes[0].exp.rows('de_financialmeanscash')[0];
  const R5 = evaluateAll({ ...base, corrections: { [row.entityid]: { _declaration: davit.id, _table: 'de_financialmeanscash', amountatendofyear_amount: 2500000 } } });
  const davit5 = R5.declarations.find((u) => u.code === 'D-108-2025');
  assert.deepEqual(autoEvaluations(R5.declarations, st4, ctx), {});
  assert.equal(withStored(davit5, st4[davit.id]).stale, true);
});

test('family composition: a family member who is also an official is included via their own declaration', () => {
  const R = evaluateAll(base);
  const arsen = R.declarations.find((u) => u.code === 'D-120-2025');
  const sona = R.declarations.find((u) => u.code === 'D-121-2025');
  // երկուսն էլ ցանկում առանձին միավոր են, յուրաքանչյուրի ընտանիքի կազմում՝ մյուսի հայտարարագիրը
  assert.deepEqual(arsen.officials.map((o) => o.decl.code), ['D-121-2025']);
  assert.deepEqual(sona.officials.map((o) => o.decl.code), ['D-120-2025']);
  assert.equal(arsen.linked.length, 0);
  const fam = arsen.scopes.find((s) => s.kind === 'family');
  // 1.5 մլն (Արսեն) + 4.7 մլն (Սոնա). Արսենի հայտարարագրում Սոնայի կրկնվող տողը չի հաշվվում
  assert.equal(Math.round(arsen.scopes[0].exp.annual), 1500000);
  assert.equal(Math.round(fam.exp.annual), 6200000);
  assert.equal(fam.results['DEC-R1'].status, 'not_fired');
  // ընտանիքի անդամի առանձին բաժին չի ավելանում (նա գնահատվում է իր տողում)
  assert.equal(arsen.scopes.filter((s) => s.kind === 'individual').length, 1);
});

test('combined score (DEC-04, C2): unique fired indicators of all calculations + one DEC-R7 flag, never above 100', async () => {
  const { declarationWeightTotal, combinedScore } = await import('../src/engine/evaluator.js');
  const { demoPenalties } = await import('../src/data/penalties.js');
  const st = { ...base, penalties: { records: demoPenalties() } };
  const R = evaluateAll(st);
  assert.equal(declarationWeightTotal(st), 100);
  const t = R.declarations.find((u) => u.code === 'D-105-2025');
  // DEC-R1՝ պաշտոնյա և ընտանիքի կազմ (մեկ անգամ), DEC-R2 և DEC-R4՝ պաշտոնյա, DEC-R3՝ կին (առանձին հայտարարագիր)
  const ids = t.indicators.map((x) => x.ruleId).sort();
  assert.deepEqual(ids, ['DEC-R1', 'DEC-R2', 'DEC-R3', 'DEC-R4']);
  assert.equal(t.indicators.find((x) => x.ruleId === 'DEC-R1').scopes.length, 2);
  assert.equal(t.score, 30 + 5 + 3 + 7);
  // միավորը = եզակի ցուցանիշների քաշերի գումար բոլոր միավորների համար
  for (const u of R.declarations) {
    const fired = new Map();
    for (const sc of u.scopes) for (const r of Object.values(sc.results)) if (r.status === 'fired') fired.set(r.ruleId, r.weight);
    assert.equal(u.score, [...fired.values()].reduce((a, w) => a + w, 0), u.code);
    assert.ok(u.score <= 100);
    assert.equal(u.risky, u.score >= u.threshold);
  }
  // DEC-R7. մեկ նշում հայտարարագրի համար, առավելագույն քաշով սահմանափակված. նախկին երկու նշումները (առանձին/ընտանիք)՝ մեծագույնը
  const withFlags = (flags, cfg = {}) => evaluateAll({ ...st, ruleConfig: cfg, manualFlags: flags.map((f, i) => ({ id: `M${i}`, direction: 'declarations', unitId: t.id, note: `n${i}`, ...f })) }).declarations.find((u) => u.code === 'D-105-2025');
  assert.equal(withFlags([{ weight: 20 }]).score, 45 + 20);
  assert.equal(withFlags([{ weight: 10, scope: 'individual' }, { weight: 20, scope: 'family' }]).score, 45 + 20);
  assert.equal(withFlags([{ weight: 20 }], { 'DEC-R7': { weight: 15 } }).score, 45 + 15);
  // ընտանիքի կազմում միայն աշխատած ցուցանիշը համակցվում է անձանց ցուցանիշների հետ
  assert.ok(combinedScore([{ label: 'ա', results: { X: { ruleId: 'X', status: 'fired', weight: 30 } } }, { label: 'ընտ', results: { X: { ruleId: 'X', status: 'fired', weight: 30 }, Y: { ruleId: 'Y', status: 'fired', weight: 25 } } }], null).score === 55);
});

test('DEC-R5: mortgage loans (keyword in the received-loan row text) are not counted', () => {
  const r5 = (st) => evaluateAll(st).declarations.find((u) => u.code === 'D-108-2024').scopes[0].results['DEC-R5'];
  // 1.2 մլն սպառողական + 15 մլն հիփոթեքային («Հիփոթեքային վարկ…» նկարագրությամբ), կանխիկ տարեսկզբին՝ 1.5 մլն
  const r = r5(base);
  assert.equal(r.status, 'fired');
  assert.ok(r.values.some((x) => x.label.startsWith('doc.loans_received_nonmortgage') && x.value === 1200000));
  // բանալի բառեր չկան՝ հիփոթեքը հաշվվում է (16.2 մլն > 1.5 մլն)
  assert.equal(r5({ ...base, variables: { ...base.variables, mortgage_keywords: [{ value: [], effectiveFrom: '2020-01-01' }] } }).status, 'not_fired');
  // բառը համեմատվում է որպես բառի մաս և առանց մեծատառի տարբերության
  assert.equal(r5({ ...base, variables: { ...base.variables, mortgage_keywords: [{ value: ['ՀԻՓՈԹԵՔ'], effectiveFrom: '2020-01-01' }] } }).status, 'fired');
});

test('DEC-R6: family-total cash, sequential conditions (a → b), (c) only in the disabled reserve DEC-R6-2', async () => {
  const { declarationWeightTotal } = await import('../src/engine/evaluator.js');
  const R = evaluateAll(base);
  // ընտանիքի կազմով հաշվարկ կա՝ անհատական հաշվարկներում կիրառելի չէ
  const d101 = decl(R, 'D-101-2025');
  assert.ok(d101.scopes.filter((sc) => sc.kind !== 'family').every((sc) => sc.results['DEC-R6'].status === 'not_applicable'));
  assert.notEqual(d101.scopes.find((sc) => sc.kind === 'family').results['DEC-R6'].status, 'not_applicable');
  // Տիգրան + Մարինե 2024. առանձին կանխիկը < 5 մլն, ընտանիքինը՝ 6.45 / 7 մլն ≥ 3 × անկանխիկ (1.5 / 2 մլն)
  const d105 = decl(R, 'D-105-2024');
  assert.ok(d105.scopes.filter((sc) => sc.kind !== 'family').every((sc) => sc.exp.cashStart < 5e6 && sc.exp.cashEnd < 5e6));
  assert.equal(d105.scopes.find((sc) => sc.kind === 'family').results['DEC-R6'].status, 'fired');
  assert.ok(d105.indicators.some((x) => x.ruleId === 'DEC-R6' && x.scopes.length === 1));
  // ընտանիքի անդամներ չկան՝ հայտարարատուի հաշվարկը. (գ) այլևս չի ստուգվում
  const r6 = decl(R, 'D-110-2025').scopes[0].results['DEC-R6'];
  assert.equal(r6.status, 'fired');
  // պահուստային DEC-R6-2-ը լռելյայն անջատված է և քաշերի գումարում չի մտնում
  assert.ok(!('DEC-R6-2' in decl(R, 'D-110-2025').scopes[0].results));
  assert.equal(declarationWeightTotal(base), 100);
  const R2 = evaluateAll({ ...base, customRules: seedsWith({ 'DEC-R6-2': { enabled: true } }) });
  const r62 = decl(R2, 'D-110-2025').scopes[0].results['DEC-R6-2'];
  assert.equal(r62.status, 'not_fired'); // կանխիկը հիմնավորվում է նախորդ տարիների խնայողությամբ
  // (գ)-ն ստուգվել է տարեվերջի համար ((ա) և (բ) բավարարված են)
  assert.ok(r62.values.some((v) => v.label.startsWith('doc.family_prev_savings')));
});

test('DEC-10: specialist-added alienations count as income (Ե), acquisitions as acquired property (Գ), per person', async () => {
  const { profileChildren } = await import('../src/data/epd/repository.js');
  const R0 = evaluateAll(base);
  const u0 = decl(R0, 'D-101-2025');
  const d = u0.decl;
  const minor = profileChildren('de_profilefamilymembers', d.declarant).find((x) => x.type === 2);
  const item = (kind, amount, owner = {}) => ({ _declaration: d.instanceid, _item: true, kind, name: kind, amount, description: '', profile: d.declarant, familymembertype: null, ...owner });
  const R = evaluateAll({ ...base, corrections: {
    'item:1': item('alienation', 1000000),
    'item:2': item('acquisition', 400000),
    'item:3': item('acquisition', 250000, { profile: minor.profile, familymembertype: 2 }), // չհայտարարագրող անչափահաս
  } });
  const u = decl(R, 'D-101-2025');
  const ind = (x) => x.scopes[0].exp;
  const fam = (x) => x.scopes.find((sc) => sc.kind === 'family').exp;
  // հայտարարատու. Ե +1 մլն, Գ +0.4 մլն (անչափահասինը՝ ոչ) → ԸՏԾ +0.6 մլն
  assert.equal(ind(u).E - ind(u0).E, 1000000);
  assert.equal(ind(u).G - ind(u0).G, 400000);
  assert.equal(Math.round(ind(u).annual - ind(u0).annual), 600000);
  // ընտանիքի կազմ. ներառված է նաև անչափահասի ձեռքբերումը
  assert.equal(fam(u).G - fam(u0).G, 650000);
  assert.equal(Math.round(fam(u).annual - fam(u0).annual), 350000);
  // ճշգրտումների մաս են. «ճշգրտումից առաջ» հաշվարկում չկան
  assert.equal(Object.keys(u.corrections).length, 3);
  assert.equal(ind(u.original).E, ind(u0).E);
});

test('sign-in via YesEm (NFR-05, NFR-08, NFR-09): three methods, SSN required, registered and active user, log entry', async () => {
  const { signInYesEm, bprPerson, DEFAULT_USERS } = await import('../src/engine/auth.js');
  const go = (identification_type, ssn, users = DEFAULT_USERS) => signInYesEm(users, { idToken: { identification_type, ...(ssn ? { ssn } : {}) } });
  const admin = DEFAULT_USERS.find((u) => u.roles.includes('admin'));
  assert.ok(admin && admin.name); // առաջին ադմինիստրատորը՝ տեղակայման ժամանակ, անունը՝ ԲՊՌ-ից
  for (const m of ['ID_CARD_CHIP', 'MOBILE_ID', 'MOBILE_APP']) {
    const r = go(m, admin.ssn);
    assert.equal(r.user.id, admin.id);
    assert.deepEqual(r.log, { username: null, ssn: admin.ssn, method: m, ok: true, reason: null });
  }
  const refused = (r, text) => { assert.equal(r.user, null); assert.match(r.error, text); assert.equal(r.log.ok, false); assert.ok(r.log.reason); };
  refused(go('ID_CARD_NFC', admin.ssn), /եղանակը թույլատրված չէ/);
  refused(go('ID_CARD_CHIP', null), /ՀԾՀ չկա/);
  refused(go('ID_CARD_CHIP', '0000100519'), /գրանցված չէ/);
  refused(go('ID_CARD_CHIP', admin.ssn, DEFAULT_USERS.map((u) => ({ ...u, active: false }))), /ապաակտիվ/);
  const failed = signInYesEm(DEFAULT_USERS, { error: 'failed' });
  refused(failed, /չհաջողվեց/);
  assert.equal(failed.log.method, 'yesem');
  // հարթակն անհասանելի է. փորձը մոդուլին չի հասնում և չի գրանցվում
  const down = signInYesEm(DEFAULT_USERS, { error: 'unavailable' });
  assert.match(down.error, /հասանելի չէ/);
  assert.equal(down.log, null);
  // օգտատիրոջ ավելացում ՀԾՀ-ով. տվյալները ԲՊՌ-ից
  assert.equal(bprPerson('0000100519').name, 'Մարիամ Կիրակոսյան');
  assert.equal(bprPerson('0000000000').ok, false);
  assert.match(bprPerson('0000101518').reason, /մահացած/);
});

test('fallback sign-in with username and password (NFR-05); method labels of the log; old log entries migrate', async () => {
  const { signInPassword, DEFAULT_USERS, DEMO_PASSWORD, methodLabel } = await import('../src/engine/auth.js');
  const { migrateState } = await import('../src/engine/store.js');
  const u = DEFAULT_USERS[0];
  const ok = signInPassword(DEFAULT_USERS, ` ${u.username.toUpperCase()} `, DEMO_PASSWORD);
  assert.equal(ok.user.id, u.id);
  assert.deepEqual(ok.log, { username: u.username, ssn: u.ssn, method: 'password', ok: true, reason: null });
  const wrong = signInPassword(DEFAULT_USERS, u.username, 'x');
  const unknown = signInPassword(DEFAULT_USERS, 'nobody', DEMO_PASSWORD);
  assert.equal(wrong.error, unknown.error); // էջում չի երևում՝ օգտանունը գոյություն ունի, թե ոչ
  assert.notEqual(wrong.log.reason, unknown.log.reason);
  assert.match(signInPassword([{ ...u, active: false }], u.username, DEMO_PASSWORD).error, /ապաակտիվ/);
  assert.deepEqual(['password', 'ID_CARD_CHIP', 'MOBILE_ID', 'MOBILE_APP', 'yesem'].map(methodLabel), ['Գաղտնաբառ', 'ԵՍ ԵՄ · նույնականացման քարտ', 'ԵՍ ԵՄ · բջջային նույնականացման քարտ', 'ԵՍ ԵՄ · բջջային հավելված', 'ԵՍ ԵՄ']);
  const st = migrateState({ users: [{ id: u.id, ssn: u.ssn, roles: ['admin'], active: true }, { id: 'U9', ssn: '0000100519', roles: ['analyst'], active: true }], authLog: [{ at: 't', ssn: u.ssn, doc: null, name: 'Ա Բ', acm: 'mid', ok: true, reason: null }] });
  assert.deepEqual(st.users.map((x) => x.username), [u.username, '0000100519']);
  assert.deepEqual(st.authLog, [{ at: 't', username: null, ssn: u.ssn, method: 'MOBILE_ID', ok: true, reason: null }]);
});

test('multiple roles per user (NFR-07): permissions are the union of the roles; old single-role state migrates', async () => {
  const { can, migrateState, actorName } = await import('../src/engine/store.js');
  assert.equal(can(['analyst'], 'edit_rules'), false);
  assert.equal(can(['analyst', 'rules_officer'], 'edit_rules'), true);
  assert.equal(can(['analyst', 'rules_officer'], 'conclude'), true);
  assert.equal(can(['analyst', 'rules_officer'], 'users'), false);
  assert.equal(can(['admin'], 'dashboard'), false);
  assert.equal(can(['admin', 'manager'], 'dashboard'), true);
  assert.equal(can([], 'view_docs'), false);
  const st = migrateState({ role: 'manager', users: [{ id: 'U9', ssn: '0000100741', name: 'Ա Բ', role: 'analyst', active: true }], session: { userId: 'U9' } });
  assert.deepEqual(st.roles, ['manager']);
  assert.equal('role' in st, false);
  assert.deepEqual(st.users[0].roles, ['analyst']);
  assert.equal('role' in st.users[0], false);
  assert.equal(actorName(st), 'Ա Բ');
});

test('weights: active declaration rules + DEC-R7 maximum must total 100', async () => {
  const { declarationWeightTotal } = await import('../src/engine/evaluator.js');
  assert.equal(declarationWeightTotal(base), 100);
  assert.equal(declarationWeightTotal({ ...base, customRules: seedsWith({ 'DEC-R5': { enabled: false } }) }), 95);
  assert.equal(declarationWeightTotal({ ...base, customRules: seedsWith({ 'DEC-R5': { weight: 10 } }) }), 105);
  assert.equal(declarationWeightTotal({ ...base, ruleConfig: { 'DEC-R7': { weight: 20 } } }), 95);
  assert.equal(declarationWeightTotal({ ...base, customRules: [...SEEDS, { id: 'DEC-C01', kind: 'expression', direction: 'declarations', expression: 'doc.year > 0', weight: 5, enabled: true }] }), 105);
});

test('builder: complex document variables equal their formulas over simple variables', async () => {
  const { METRICS } = await import('../src/engine/metrics.js');
  const R = evaluateAll(base);
  const M = Object.fromEntries(METRICS.declarations.doc.map((m) => [m.key, m]));
  const near = (a, b) => Math.abs(a - b) < 0.01;
  let n = 0;
  for (const u of R.declarations.filter((x) => !x.statusOnly)) for (const sc of u.scopes) {
    const g = (k) => M[k].get(sc);
    assert.ok(near(g('money_start'), g('cash_start') + g('bank_start') + g('eacc_start')), u.code);
    assert.ok(near(g('money_end'), g('cash_end') + g('bank_end') + g('eacc_end')), u.code);
    assert.ok(near(g('loans_deposits_start'), g('loans_given_start') + g('deposits_start')), u.code);
    assert.ok(near(g('loans_deposits_end'), g('loans_given_end') + g('deposits_end')), u.code);
    assert.ok(near(g('noncash_end'), g('bank_end') + g('eacc_end') + g('deposits_end')), u.code);
    assert.ok(near(g('acquisitions'), g('realestate_acquired') + g('vehicles_acquired') + g('manual_acquisitions')), u.code);
    assert.ok(near(g('alienations'), g('realestate_alienated') + g('vehicles_alienated')), u.code);
    assert.ok(near(g('expense_annual'), g('money_start') + g('income') - g('acquisitions') - g('money_end') + g('loans_deposits_start') - g('loans_deposits_end') - g('declared_expenses')), u.code);
    n++;
  }
  assert.ok(n > 10);
  // աղյուսակային փոփոխականներից կազմված բանաձևերը (sum(doc.…)) տալիս են նույն արժեքը, ինչ նախկին ուղղակի հաշվարկը (տողերի գումար)
  const { amd } = await import('../src/data/epd/repository.js');
  const tabSum = (sc, table, tab, f) => sc.exp.rows(table).filter((r) => tab === null || r.tabtype === tab).reduce((a, r) => a + (amd(r, f) || 0), 0);
  const direct = {
    cash_start: ['de_financialmeanscash', 1, 'amountatbeginningofyear'], cash_end: ['de_financialmeanscash', 1, 'amountatendofyear'],
    bank_end: ['de_financialmeansbankaccountbalances', 1, 'amountatendofyear'], deposits_start: ['de_loansanddepositsdepositdetails', 1, 'amountatbeginningofyear'],
    loans_given_end: ['de_loansanddepositsloandetails', 1, 'amountatendofyear'], realestate_acquired: ['de_realestatedetails', 2, 'dealamount'],
    vehicles_acquired: ['de_vehicledetails', 2, 'dealamount'], realestate_alienated: ['de_realestatedetails', 3, 'dealamount'],
    vehicles_alienated: ['de_vehicledetails', 3, 'dealamount'], declared_expenses: ['de_expensesdetails', null, 'amount'],
  };
  let checked = 0;
  for (const u of R.declarations.filter((x) => !x.statusOnly)) for (const sc of u.scopes) {
    const g = (k) => M[k].get(sc);
    for (const [k, [t, tab, f]] of Object.entries(direct)) { const v = tabSum(sc, t, tab, f); assert.ok(near(g(k), v), `${u.code} ${k}: ${g(k)} ≠ ${v}`); if (v) checked++; }
    assert.ok(near(g('income'), tabSum(sc, 'de_revenuesincomes', null, 'amount') + g('manual_alienations')), u.code);
  }
  assert.ok(checked > 30);
  assert.ok(['cash_start', 'vehicles_acquired', 'income', 'declared_expenses'].every((k) => M[k].editableFormula));
  // պարզը՝ միայն EPD-ի մեկ դաշտ, դաշտերի գումարները՝ բարդ
  assert.equal(M.year.kind, 'simple');
  assert.ok(['cash_end', 'vehicles_acquired', 'income', 'manual_acquisitions'].every((k) => M[k].kind === 'complex'));
  assert.equal(M.cash_amountatbeginningofyear.kind, 'simple');
});

test('condition tree: every builder expression round-trips through the row builder', async () => {
  const T = await import('../src/engine/conditionTree.js');
  const exprs = [...SEEDS.map((r) => r.expression),
    'not (doc.a > 1) or (doc.x - (doc.y - doc.z) >= -3 and rule.GIF-R2)', 'doc.a > 1 and (doc.b < 2 or not doc.c == 3)'];
  for (const e of exprs) {
    const { expression, incomplete } = T.treeToExpression(T.toTree(parse(e)));
    assert.equal(incomplete, false, e);
    assert.equal(T.print(parse(expression)), T.print(parse(e)), e);
  }
  // չլրացված տողերը չեն ներառվում
  const t = T.emptyTree();
  t.children.push({ type: 'cond', left: { kind: 'ref', tok: 'doc.year' }, cmp: '>=', right: { kind: 'num', value: 2024 }, not: false });
  assert.deepEqual(T.treeToExpression(t), { expression: 'doc.year >= 2024', incomplete: true });
  // ծառով չներկայացվող պայմանը չի բացվում կառուցիչում (մնում է տեքստային ռեժիմում, չի կորչում)
  assert.equal(T.treeFromExpression('(doc.a > 1) == 1'), null);
  assert.ok(T.treeFromExpression('rule.GIF-R2 == 0'));
});

test('derived (user-defined complex) variables are evaluated by their formula; cycles are evaluation errors', () => {
  const st = { ...base,
    derivedVars: [
      { key: 'noncash_x3', direction: 'declarations', label: 'Եռապատիկ անկանխիկ', expression: 'var.cash_ratio * doc.noncash_end' },
      { key: 'loop_a', direction: 'declarations', label: 'a', expression: 'doc.loop_b + 1' },
      { key: 'loop_b', direction: 'declarations', label: 'b', expression: 'doc.loop_a + 1' },
    ],
    customRules: [...SEEDS,
      { id: 'DEC-C01', kind: 'expression', direction: 'declarations', title: 't', expression: 'doc.cash_end > var.cash_threshold and doc.cash_end >= doc.noncash_x3', weight: 1 },
      { id: 'DEC-C02', kind: 'expression', direction: 'declarations', title: 't', expression: 'doc.loop_a > 0', weight: 1 },
    ] };
  const R = evaluateAll(st);
  const davit = R.declarations.find((u) => u.code === 'D-108-2025').scopes[0].results;
  assert.equal(davit['DEC-C01'].status, 'fired');
  assert.ok(davit['DEC-C01'].values.some((v) => v.label.startsWith('doc.noncash_x3 — Եռապատիկ անկանխիկ')));
  assert.ok(davit['DEC-C01'].values.some((v) => v.label.startsWith('doc.noncash_end')));
  assert.equal(davit['DEC-C02'].status, 'error');
  const ani = R.declarations.find((u) => u.code === 'D-110-2025').scopes[0].results;
  assert.equal(ani['DEC-C01'].status, 'fired'); // 7 մլն կանխիկ ≥ 3 × 1.1 մլն
});

test('user-defined system variables: used in builder conditions, labelled, usage tracked', async () => {
  const { variableUsage, allVariableDefs } = await import('../src/engine/variables.js');
  const st = { ...base,
    customVariableDefs: [{ key: 'cash_growth_limit', direction: 'declarations', label: 'Կանխիկի աճի սահման', type: 'number', unit: 'AMD', note: '' }],
    variables: { ...base.variables, cash_growth_limit: [{ value: 10000000, effectiveFrom: '2025-01-01' }] },
    customRules: [...SEEDS, { id: 'DEC-C01', kind: 'expression', direction: 'declarations', title: 't', expression: 'doc.cash_end - doc.cash_start > var.cash_growth_limit', weight: 1 }] };
  const R = evaluateAll(st);
  const r25 = R.declarations.find((u) => u.code === 'D-108-2025').scopes[0].results['DEC-C01'];
  assert.equal(r25.status, 'fired'); // 25 մլն − 2 մլն > 10 մլն
  assert.ok(r25.values.some((v) => v.label === 'var.cash_growth_limit — Կանխիկի աճի սահման'));
  // 2024-ին արժեքը դեռ չէր գործում՝ դատարկ արժեք, համեմատությունը կեղծ է
  assert.equal(R.declarations.find((u) => u.code === 'D-108-2024').scopes[0].results['DEC-C01'].status, 'not_fired');
  assert.deepEqual(variableUsage(st, 'cash_growth_limit'), ['DEC-C01']);
  assert.deepEqual(variableUsage(st, 'cash_growth'), []);
  assert.ok(allVariableDefs(st).some((d) => d.key === 'cash_growth_limit' && d.custom));
});

test('multi-direction system variables: one value shared by rules of several directions', async () => {
  const { variableImpact } = await import('../src/engine/variableUsage.js');
  const { varDirections, variableDefByKey } = await import('../src/engine/variables.js');
  // «Կանխիկի շեմ»՝ հայտարարագրեր + բարեվարքություն (DEC-R6, INT-R11)
  assert.deepEqual(varDirections(variableDefByKey.cash_threshold), ['declarations', 'integrity']);
  const imp = variableImpact(base, 'cash_threshold');
  assert.deepEqual(imp.map((x) => `${x.id}:${x.direction}`).sort(), ['DEC-R6-2:declarations', 'DEC-R6:declarations', 'INT-R11a:integrity', 'INT-R11b:integrity']);
  // մասնագետի ստեղծած մի քանի ուղղության փոփոխական՝ կառուցիչի կանոններում
  const st = { ...base,
    customVariableDefs: [{ key: 'big_cash', direction: 'declarations', directions: ['declarations', 'integrity'], label: 'Խոշոր կանխիկ', type: 'number', unit: 'AMD', note: '' }],
    variables: { ...base.variables, big_cash: [{ value: 1000000, effectiveFrom: '2020-01-01' }] },
    customRules: [...SEEDS,
      { id: 'DEC-C01', kind: 'expression', direction: 'declarations', title: 't', expression: 'doc.cash_end > var.big_cash', weight: 1 },
      { id: 'INT-C01', kind: 'expression', direction: 'integrity', title: 't', expression: 'doc.cash_total > var.big_cash' },
    ] };
  assert.deepEqual(variableImpact(st, 'big_cash').map((x) => `${x.id}:${x.direction}`), ['DEC-C01:declarations', 'INT-C01:integrity']);
  const R = evaluateAll(st);
  assert.ok(R.declarations.some((u) => u.scopes?.some((s) => s.results['DEC-C01']?.status === 'fired')));
  assert.ok(R.integrity.some((u) => ['fired', 'not_fired'].includes(u.results['INT-C01']?.status)));
});

test('predefined system variables: characteristics can be overridden (key and type are kept), unused ones hidden', async () => {
  const { allVariableDefs, variableDefOf, variableAppliesTo } = await import('../src/engine/variables.js');
  const { variableImpact } = await import('../src/engine/variableUsage.js');
  const st = { ...base, variableDefOverrides: {
    cash_ratio: { label: 'Կանխիկ / անկանխիկ գործակից', unit: 'x', note: '', directions: ['declarations', 'gifts'], direction: 'declarations' },
    party_rent_deviation: { hidden: true },
  } };
  const d = variableDefOf(st, 'cash_ratio');
  assert.equal(d.label, 'Կանխիկ / անկանխիկ գործակից');
  assert.equal(d.type, 'number');
  assert.ok(variableAppliesTo(d, 'gifts'));
  assert.ok(!allVariableDefs(st).some((x) => x.key === 'party_rent_deviation'));
  // անվանումը՝ կանոնի արդյունքում, արժեքը՝ անփոփոխ (DEC-R6-ը շարունակում է աշխատել)
  const R = evaluateAll(st);
  assert.equal(R.declarations.find((u) => u.code === 'D-108-2025').scopes[0].results['DEC-R6'].status, 'fired');
  // հաշվարկում անմիջապես օգտագործվող փոփոխականներ
  assert.equal(variableImpact(base, 'dec_threshold').length, 1);
});

test('4.1 formulas are editable: an override applies everywhere (DEC-R1, previous savings, builder variables)', async () => {
  const { computeExpense, DEFAULT_FORMULAS } = await import('../src/engine/annualExpense.js');
  const { METRICS } = await import('../src/engine/metrics.js');
  const R0 = evaluateAll(base);
  const tig0 = R0.declarations.find((u) => u.code === 'D-105-2025');
  assert.equal(Math.round(tig0.scopes[0].exp.annual), -4800000); // նախասահմանված բանաձև
  // մասնագետի փոփոխած բանաձև (այստեղ՝ Փ-ի հակառակ նշանով). փոփոխված բանաձևը կիրառվում է ամենուր
  const expr = 'doc.money_start + doc.income - doc.acquisitions - doc.money_end + doc.loans_deposits_end - doc.loans_deposits_start';
  const st = { ...base, formulaOverrides: { expense_annual: { expression: expr } },
    customRules: [...SEEDS, { id: 'DEC-C01', kind: 'expression', direction: 'declarations', title: 't', expression: 'doc.expense_annual < 0', weight: 1 }] };
  const R = evaluateAll(st);
  for (const u of R.declarations.filter((x) => !x.statusOnly)) for (const sc of u.scopes) {
    const e = sc.exp;
    assert.ok(Math.abs(e.annual - (e.Ds + e.E - e.G - e.Dv + e.Pv - e.Ps)) < 0.01, u.code);
    assert.equal(METRICS.declarations.doc.find((m) => m.key === 'expense_annual').get(sc), e.annual);
    assert.equal(sc.results['DEC-C01'].status, e.annual < 0 ? 'fired' : 'not_fired');
    assert.equal(sc.results['DEC-R1'].values.find((v) => v.label.startsWith('doc.expense_annual')).value, e.annual);
  }
  // ՄԱԾ-ն հետևում է ԸՏԾ-ին. նախորդ տարիների խնայողությունը նույնպես հաշվարկվում է նոր բանաձևով
  const narine = R.declarations.find((u) => u.code === 'D-107-2025').scopes[0];
  assert.ok(Math.abs(narine.exp.monthly - narine.exp.annual / 12) < 0.01);
  const p0 = R0.declarations.find((u) => u.code === 'D-107-2025').scopes[0].prevSavings.total;
  assert.notEqual(narine.prevSavings.total, p0);
  // սխալ / ցիկլային բանաձև՝ NaN, առանց հաշվարկի խափանման
  assert.ok(Number.isNaN(computeExpense([], () => true, {}, { ...DEFAULT_FORMULAS, money_start: 'doc.money_end', money_end: 'doc.money_start' }).Ds));
});

test('open questions are read from docs/SRS.md', async () => {
  const fs = await import('node:fs');
  const { parseOpenQuestions } = await import('../src/data/srsQuestions.js');
  const qs = parseOpenQuestions(fs.readFileSync(new URL('../docs/SRS.md', import.meta.url), 'utf8'));
  assert.ok(qs.length > 30);
  assert.ok(qs.every((q) => /^Q-\d+$/.test(q.id) && q.text && q.status));
  assert.equal(qs.find((q) => q.id === 'Q-54').accepted, true);
  assert.equal(qs.find((q) => q.id === 'Q-25').accepted, false); // վերաբացված (25.11.2026)
  assert.equal(qs.find((q) => q.id === 'Q-17').accepted, true); // փակված (01.12.2026)
  assert.equal(qs.find((q) => q.id === 'Q-44').accepted, false); // «Մասամբ ընդունված»՝ բաց
  assert.equal(qs.find((q) => q.id === 'Q-48').status, 'Բաց');
});

test('builder rule explanation is built from the condition: conditions, short-circuit, formula components, variable details', async () => {
  const { demoPenalties } = await import('../src/data/penalties.js');
  const R = evaluateAll({ ...base, penalties: { records: demoPenalties() }, customRules: seedsWith({ 'DEC-R6-2': { enabled: true } }) });
  // DEC-R1. մեկ համեմատում՝ արժեքներով, ԸՏԾ-ն՝ իր բանաձևով և բաղադրիչներով (բաղադրիչները՝ նրա տակ)
  const r1 = decl(R, 'D-105-2025').scopes.find((s) => s.key === ind('PR-105')).results['DEC-R1'];
  assert.equal(r1.conditions.length, 1);
  // ԸՏԾ (−4.8 մլն) ≤ 12 × բյուջե (2025՝ 78 836) × 1 անձ
  assert.deepEqual([r1.conditions[0].op, r1.conditions[0].left.value, r1.conditions[0].right.value, r1.conditions[0].result], ['<=', -4800000, 12 * 78836, true]);
  const exp = r1.values.find((v) => v.label.startsWith('doc.expense_annual'));
  assert.ok(exp.formula.includes('doc.money_start') && exp.depth === 0);
  assert.equal(r1.values.find((v) => v.label.startsWith('doc.money_start')).depth, 1);
  assert.equal(r1.values.find((v) => v.label.startsWith('doc.cash_start')).depth, 2);
  assert.equal(r1.explanation, 'Պայմանը բավարարվել է');
  // թվերով՝ փոփոխականների արժեքներով և բարդ կողմի արդյունքով
  assert.equal(r1.conditions[0].numHy.replace(/\s/g, ' '), '−4 800 000 ≤ 12 × 78 836 × 1 = 946 032');
  // պայմանի հայերեն տեքստ՝ փոփոխականների կարճ անվանումներով. մասնագետի փոխած անվանումը գերադասվում է
  assert.equal(r1.conditions[0].textHy, '«Ընթացիկ տարեկան ծախս» ≤ 12 × «Նվազագույն բյուջե (1 անձ, ամսական)» × «Անձանց թիվ»');
  const Rn = evaluateAll({ ...base, variableDefOverrides: { min_living_budget: { label: 'ԿՆԲ' } } });
  assert.equal(decl(Rn, 'D-105-2025').scopes[0].results['DEC-R1'].conditions[0].textHy, '«Ընթացիկ տարեկան ծախս» ≤ 12 × «ԿՆԲ» × «Անձանց թիվ»');
  // DEC-R6-2. տարեսկզբին (ա)-ն չի բավարարվել → (բ) և (գ) չեն ստուգվել, տարեվերջին (գ)-ն՝ ոչ
  const r62 = decl(R, 'D-110-2025').scopes[0].results['DEC-R6-2'];
  assert.deepEqual(r62.conditions.map((c) => c.result), [false, null, null, true, true, false]);
  assert.deepEqual(r62.conditions.map((c) => c.joiner), [null, 'and', 'and', 'or', 'and', 'and']);
  assert.ok(r62.details.some((d) => /խնայողություն/.test(d.title) && d.values.length === 1));
  // DEC-R2. ՔԿԱԳ-ի համեմատման աղյուսակը տալիս է ext.civil_* փոփոխականը (մահացածը չի ցուցադրվում), պատասխանը՝ մեկ անգամ
  const r2 = decl(R, 'D-101-2025').scopes[0].results['DEC-R2'];
  const civil = r2.details.find((d) => d.comparison);
  assert.ok(civil.comparison.rows[1].left.every((x) => !x.name.includes('Գագիկ')));
  assert.equal(new Set(r2.snapshots).size, r2.snapshots.length);
  // DEC-R3. տույժերի ցանկը՝ ext.penalty_*-ից
  const r3 = decl(R, 'D-111-2024').scopes[0].results['DEC-R3'];
  assert.ok(r3.details.some((d) => d.values.some((v) => /41\/25/.test(v.value))));
  // DEC-R5. վարկերի տողերը՝ հիփոթեքայինի նշումով
  const r5 = decl(R, 'D-108-2024').scopes[0].results['DEC-R5'];
  assert.ok(r5.details[0].values.some((v) => /հիփոթեքային/.test(v.label) && v.value === 15000000));
  // ՈՉ և բուլյան օպերանդ
  const C = evaluateAll({ ...base, customRules: [...SEEDS, { id: 'C-N', kind: 'expression', direction: 'declarations', title: 't', expression: 'not (doc.persons > 5) and rule.DEC-R1', weight: 0 }] });
  const cn = decl(C, 'D-105-2025').scopes.find((s) => s.key === ind('PR-105')).results['C-N'];
  assert.deepEqual(cn.conditions.map((c) => [c.negated, c.op, c.result]), [[true, '>', false], [false, null, true]]);
});

test('stored state from the code-rule version is migrated to builder rules (settings and parameters kept)', async () => {
  const { migrateState } = await import('../src/engine/store.js');
  const st = migrateState({
    ruleConfig: {
      'DEC-R1': { params: { budget: { value: 90000 } }, weight: 25 },
      'DEC-R2': { enabled: false, title: 'Իմ անվանումը' },
      'DEC-R6': { params: { ratio: { var: 'my_ratio' } } },
      'DEC-R5': { expression: 'doc.loans_received_nonmortgage > 0' },
      'INT-R2': { params: { years: { value: 3 } } },
      'GIF-R1': { params: { threshold: { value: 2000000 } } },
      'INT-R6': { enabled: false },
    },
    customRules: [
      { id: 'C-1', kind: 'expression', direction: 'gifts', title: 'x', expression: 'doc.amount_amd > 0' },
      // կառուցիչով փոխարինված կանոնի կրկնօրինակ (COM-06)
      { id: 'PAR-C01', kind: 'copy', base: 'PAR-R1', title: 'Կրկնօրինակ', params: { max: { value: 5000000 } } },
      // դեռ կոդով կանոնի կրկնօրինակը մնում է
      { id: 'INT-C01', kind: 'copy', base: 'INT-R2', title: 'Կրկնօրինակ 2', params: { years: { value: 5 } } },
    ],
  });
  const r = (id) => st.customRules.find((c) => c.id === id);
  assert.equal(r('DEC-R1').expression, 'doc.expense_annual <= 12 * 90000 * doc.persons');
  assert.equal(r('DEC-R1').weight, 25);
  assert.deepEqual([r('DEC-R2').enabled, r('DEC-R2').title], [false, 'Իմ անվանումը']);
  assert.ok(r('DEC-R6').expression.includes('var.my_ratio') && !r('DEC-R6').expression.includes('var.cash_ratio'));
  assert.equal(r('DEC-R5').expression, 'doc.loans_received_nonmortgage > 0');
  assert.equal(r('DEC-R6-2').enabled, false);
  assert.ok(r('C-1'));
  assert.equal(r('GIF-R1').expression, 'doc.amount_amd > 2000000');
  assert.equal(r('INT-R6').enabled, false);
  assert.deepEqual([r('PAR-C01').kind, r('PAR-C01').level, r('PAR-C01').expression], ['expression', 'person', 'doc.has_ssn == 1 and doc.total_payments > 5000000']);
  assert.deepEqual([r('INT-C01').kind, r('INT-C01').expression], ['expression', SEEDS.find((x) => x.id === 'INT-R2').expression]);
  // կանոնների կարգավորումը հեռացվում է, INT-R2…R4-ի տարիների պարամետրը դառնում է համակարգային փոփոխական
  assert.deepEqual(Object.keys(st.ruleConfig), []);
  assert.equal(st.variables.int_decl_years[0].value, 3);
  // կրկին բեռնելիս չի փոխվում
  assert.deepEqual(migrateState(st).customRules, st.customRules);
  // նախորդ պայմանով DEC-R1 (կառուցիչով տարբերակ) թարմացվում է
  const old = migrateState({ declRulesSeeded: true, rulesSeeded2: true, customRules: [{ ...SEEDS[0], expression: 'doc.expense_annual - 12 * var.min_living_budget * doc.persons <= 0' }] });
  assert.equal(old.customRules.find((c) => c.id === 'DEC-R1').expression, SEEDS[0].expression);
  // հայտարարագրերի կանոններով (առաջին տարբերակ) պահված վիճակին ավելանում են մյուս ուղղությունների կանոնները
  const v1 = migrateState({ declRulesSeeded: true, customRules: SEEDS.filter((x) => x.direction === 'declarations') });
  assert.deepEqual(v1.customRules.map((c) => c.id).sort(), SEEDS.map((c) => c.id).sort());
});

test('gifts, parties and integrity: converted rules are builder rules with explanations from their variables', async () => {
  // կոդով կանոններ չկան. բոլոր կանոնները կառուցիչով են
  const catalog = await import('../src/rules/catalog.js');
  assert.equal(catalog.BUILTIN_RULES, undefined);
  assert.ok(SEEDS.every((r) => r.kind === 'expression'));
  const R = evaluateAll(demo);
  const fired = (list, id) => list.find((u) => u.results[id]?.status === 'fired')?.results[id];
  // INT-R10. ենթամշակույթի պատասխանները՝ doc.criminal_subculture_count-ի մանրամասներում
  assert.ok(fired(R.integrity, 'INT-R10').details.some((d) => /ենթամշակույթ/.test(d.title)));
  // INT-R6. երեք հարցերից որևէ մեկին «Այո» (ԿԱՄ)
  assert.deepEqual(R.integrity.find((u) => u.code === 'IQ-203').results['INT-R6'].conditions.map((c) => c.result), [false, true, null]);
  // PAR-R1. վճարումներն ըստ տեսակի և կուսակցության
  assert.ok(fired(R.parties.persons, 'PAR-R1').details[0].values.some((v) => v.label === 'Ըստ կուսակցությունների'));
  // PAR-R6. ԲՊՌ-ի տվյալները, ԲՊՌ-ն անհասանելի՝ «չի գնահատվել»
  assert.ok(fired(R.parties.persons, 'PAR-R6').details.some((d) => d.title === 'ԲՊՌ-ի տվյալներ'));
  const off = evaluateAll({ ...demo, outages: { bpr: true } });
  assert.ok(off.parties.persons.some((u) => u.results['PAR-R6']?.status === 'not_evaluated'));
  // GIF-R4. ենթադասակարգում չունեցող նվերի համար՝ կիրառելի չէ, ռեֆերենսը՝ մանրամասներում
  assert.ok(R.gifts.some((g) => g.results['GIF-R4']?.status === 'not_applicable'));
  assert.equal(fired(R.gifts, 'GIF-R4').conditions[0].numHy.replace(/\s/g, ' '), '600 000 > 5 × 100 000 = 500 000');
});

test('builder: keywords() finds list words in text variables (part of word, case-insensitive) and explains the hits', () => {
  const ast = parse('keywords(var.kw, doc.a, doc.b) > 1');
  const vals = { 'var.kw': ['հհ սահման', 'ձգձգել', ''], 'doc.a': ['Հատել է ՀՀ սահմանը', 'ոչինչ'], 'doc.b': ['ՁԳՁԳԵԼ է գործը'] };
  const r = evaluate(ast, { resolve: (ns, n) => vals[`${ns}.${n}`] });
  assert.equal(r.value, true);
  assert.deepEqual(r.found.map((h) => [h.keyword, h.arg.raw]), [['հհ սահման', 'doc.a'], ['ձգձգել', 'doc.b']]);
  assert.throws(() => evaluate(parse('keywords(doc.x, doc.a) > 0'), { resolve: () => 1 }), /ցուցակ/);
  assert.throws(() => evaluate(parse('keywords(var.kw) > 0'), { resolve: () => [] }), /տեքստային/);
  // կանոնում. «Այո» պատասխանի դեպքում՝ որոնում, գտնված բառը՝ բացատրության մեջ
  const R = evaluateAll(demo);
  const hit = R.integrity.map((u) => u.results['INT-R5b']).find((x) => x?.status === 'fired');
  const kw = hit.details.find((d) => d.title === 'Բանալի բառեր');
  assert.ok(kw.values.length > 0 && kw.values.every((v) => v.label.startsWith('Գտնվել է «')));
  assert.equal(hit.conditions[1].textHy.startsWith('բանալի բառեր(«'), true);
});

test('builder: missing()/common() compare lists (names in any word order) and decl.* gives the linked declarations', async () => {
  const r = evaluate(parse('missing(doc.n, decl.rel) == 1 and common(decl.rel, doc.n) == 1'), { resolve: (ns) => (ns === 'decl' ? ['Աննա Պետրոսյան', 'Գագիկ Սարգսյան'] : ['«պետրոսյան»  աննա', 'Վահե Ղազարյան']) });
  assert.equal(r.value, true);
  assert.deepEqual(r.lists.map((l) => [l.fn, l.items]), [['missing', ['Վահե Ղազարյան']], ['common', ['Աննա Պետրոսյան']]]);
  // ցուցակը թվաբանության մեջ՝ սխալ
  assert.throws(() => evaluate(parse('decl.rel > 0'), { resolve: () => ['a'] }), /missing\(\)\/common\(\)/);
  // INT-R3. հարցաթերթիկի ազգականը չկա հայտարարագրերում. բացակայողները՝ բացատրության մեջ
  const R = evaluateAll(demo);
  const hit = R.integrity.map((u) => u.results['INT-R3']).find((x) => x?.status === 'fired');
  assert.ok(hit.details.some((d) => /Ցուցակների համադրում/.test(d.title) && d.values[0].value !== '—'));
  assert.ok(hit.details.some((d) => d.title === 'Համեմատված հայտարարագրեր'));
  // տարիները սահմանված չեն կամ թեկնածուն հայտարարատու չէ՝ «կիրառելի չէ»
  const R0 = evaluateAll({ ...base, variables: { int_decl_years: [] } });
  const st0 = new Set(R0.integrity.map((u) => u.results['INT-R2']?.status));
  assert.deepEqual([...st0], ['not_applicable']);
  // GIF-R7. ֆիզիկական անձ նվիրատուն՝ ստացողի ազգական
  assert.ok(R.gifts.some((g) => g.results['GIF-R7']?.status === 'fired'));
});

test('stored gift evaluations (NFR-10): results change only after re-evaluation; new forms and manual flags evaluate automatically', async () => {
  const { giftAutoEvaluations, giftSnapshotOf, giftWithStored } = await import('../src/engine/evaluations.js');
  const ctx = { at: '2026-11-30T10:00:00Z', by: 'test' };
  const R1 = evaluateAll(base);
  const stored = giftAutoEvaluations(R1.gifts, {}, ctx);
  assert.equal(Object.keys(stored).length, R1.gifts.length); // նոր ձևաթղթերը՝ ավտոմատ
  assert.equal(Object.keys(giftAutoEvaluations(R1.gifts, stored, ctx)).length, 0);
  const tablet = (R) => R.gifts.find((u) => u.gift.description === 'Պլանշետ');
  // շեմի փոփոխություն. պահված արդյունքը չի փոխվում, ձևաթուղթը նշվում է «պահանջվում է վերագնահատում»
  const R2 = evaluateAll({ ...base, variables: { gift_large_threshold: [{ value: 100000, effectiveFrom: '2020-01-01' }] } });
  assert.equal(tablet(R2).results['GIF-R1'].status, 'fired');
  const shown = giftWithStored(tablet(R2), stored[tablet(R2).id]);
  assert.equal(shown.results['GIF-R1'].status, 'not_fired');
  assert.equal(shown.stale, true);
  // վերագնահատում
  const re = giftWithStored(tablet(R2), giftSnapshotOf(tablet(R2), ctx));
  assert.equal(re.results['GIF-R1'].status, 'fired');
  assert.equal(re.stale, false);
  // ձեռքով նշումը վերագնահատում է հենց այդ ձևաթուղթը
  const flagged = { ...tablet(R1), manual: [{ id: 'M1', weight: null }] };
  assert.deepEqual(Object.keys(giftAutoEvaluations([flagged], stored, ctx)), [String(flagged.id)]);
});

test('parties: PAR-R7 (real estate use, table 2.4) and PAR-R8 (computed year-end balance < 0)', () => {
  const R = evaluateAll(base);
  const rep = (code) => R.parties.reports.find((r) => r.code === code);
  const st7 = (code) => rep(code).results['PAR-R7'].status;
  // անհատույց օգտագործում. 48 մլն × 2.5% × 365/365 = 1 200 000 → նվիրատվություն
  assert.equal(st7('RP-1-2025'), 'fired');
  // ցածր վարձավճար. 15 մլն × 2.5% × 180/365 ≈ 184 932, վճարված 100 000 (շեղումը ≈ 46% > 20%) → նվիրատվություն ≈ 84 932 > նշված 60 000
  assert.equal(st7('RP-3-2025'), 'fired');
  const v3 = rep('RP-3-2025').results['PAR-R7'];
  assert.ok(v3);
  // 2.4 աղյուսակում տողեր չկան
  assert.equal(st7('RP-2-2025'), 'not_fired');
  // թերի նշված նվիրատվություն՝ որպես փոփոխական (կառուցիչում)
  const Ru = evaluateAll({ ...base, customRules: seedsWith({ 'PAR-R7': { expression: 'doc.realestate_underreported_rows > 0' } }) });
  const st7u = (code) => Ru.parties.reports.find((r) => r.code === code).results['PAR-R7'].status;
  assert.equal(st7u('RP-1-2025'), 'not_fired'); // նշված է ամբողջությամբ (1 200 000)
  assert.equal(st7u('RP-3-2025'), 'fired');
  // PAR-R8. 250 000 + 2 677 000 + 0 − 3 100 000 < 0
  assert.equal(rep('RP-4-2025').results['PAR-R8'].status, 'fired');
  assert.equal(rep('RP-1-2025').results['PAR-R8'].status, 'not_fired');
});

test('PAR-R7: formula matches the CPC source example (100 mln, 365 days, rent 1.5 mln → donation 1 mln); leap year uses 366 days', async () => {
  const { realEstateUse } = await import('../src/rules/parties.js');
  const vars = { party_realestate_pct: 2.5, party_rent_deviation: 20 };
  const env = { variable: (k) => vars[k] };
  const row = (amount, days) => ({ cadastralvalue: 100000000, rentorusagedurationindays: days, amount, nonmonetaryincome: 0 });
  const [x] = realEstateUse({ year: 2025, realEstateRows: [row(1500000, 365)] }, env);
  assert.equal(x.market, 2500000); // քայլ 1
  assert.equal(Math.round(x.gap), 40); // քայլ 2. 40% > 20%
  assert.equal(x.donation, 1000000); // քայլ 3
  // անհատույց. ամբողջ շուկայական արժեքը
  assert.equal(realEstateUse({ year: 2025, realEstateRows: [row(0, 365)] }, env)[0].donation, 2500000);
  // շեղումը ≤ 20% → նվիրատվություն չկա (2 100 000 վարձավճար՝ 16%)
  assert.equal(realEstateUse({ year: 2025, realEstateRows: [row(2100000, 365)] }, env)[0].donation, 0);
  // նահանջ տարի. 366 օր
  assert.equal(realEstateUse({ year: 2024, realEstateRows: [row(0, 366)] }, env)[0].donation, 2500000);
  // վճարված գումարը դատարկ է → տողը չի հաշվարկվում (անհատույց օգտագործում չէ)
  for (const empty of [null, undefined, '']) {
    const [y] = realEstateUse({ year: 2025, realEstateRows: [row(empty, 365)] }, env);
    assert.equal(y.computable, false);
    assert.equal(y.donation, 0);
  }
});

test('parties: only submitted, published and modification-requested yearly reports are analysed (draft and modification are not)', () => {
  const R = evaluateAll(base);
  assert.equal(R.parties.reports.some((r) => r.code === 'RP-2-2024'), false); // սևագիր
  // սևագրի վճարումները չեն ավելանում անձի գումարին. Արսեն Մարտիրոսյան 2024՝ միայն RP-1-2024-ի 4 մլն
  const arsen = R.parties.persons.find((p) => p.year === 2024 && p.identifier === '0000102295');
  assert.equal(arsen.total, 4000000);
});

test('PAR-R1: only persons identified by SSN are checked (passport, certificate or empty identifier are not)', () => {
  const R = evaluateAll({ ...base, variables: { party_max_donation: [{ value: 1000000, effectiveFrom: '2020-01-01' }] } });
  const p = (name) => R.parties.persons.filter((x) => x.year === 2025 && x.names.includes(name));
  // ՀԾՀ. 1 040 000 > 1 000 000
  assert.equal(p('Անի Խաչատրյան')[0].results['PAR-R1'].status, 'fired');
  // անձնագիր (AT0456789). 1 536 000, բայց ՀԾՀ չկա → չի ստուգվում
  assert.equal(p('Սոնա Հակոբյան')[0].results['PAR-R1'].status, 'not_fired');
  // առանց համարի. 2 500 000 → չի ստուգվում (երկուսն էլ ռիսկային են PAR-R6-ով)
  assert.equal(p('Արտակ Բադալյան')[0].results['PAR-R1'].status, 'not_fired');
  assert.equal(p('Արտակ Բադալյան')[0].results['PAR-R6'].status, 'fired');
});

test('PAR-R2: payer declaration annual expense (decl.expense_annual, individual) <= payments; no declaration → does not fire', () => {
  const R = evaluateAll(base);
  const p = (name, year = 2025) => R.parties.persons.find((x) => x.year === year && x.names.includes(name));
  // Արմեն Հովհաննիսյան. ԸՏԾ (D-101-2025, անհատական) 360 000 − հայտարարագրված ծախսեր 1 200 000 = −840 000 ≤ 500 000
  const armen = p('Արմեն Հովհաննիսյան');
  assert.equal(armen.declaration.code, 'D-101-2025');
  assert.equal(Math.round(armen.declExpense.annual), -840000);
  assert.equal(armen.results['PAR-R2'].status, 'fired');
  assert.ok(armen.results['PAR-R2'].details.some((d) => /Վճարողի հայտարարագիր D-101-2025/.test(d.title)));
  // Անի Խաչատրյան. ԸՏԾ 8 800 000 > 1 040 000
  assert.equal(p('Անի Խաչատրյան').results['PAR-R2'].status, 'not_fired');
  // հայտարարատու չէ → չի աշխատում
  assert.equal(p('Հրանտ Սիմոնյան').declaration, null);
  assert.equal(p('Հրանտ Սիմոնյան').results['PAR-R2'].status, 'not_fired');
  // ճշգրտումները (DEC-10) ազդում են նույն ձևով, ինչ հայտարարագրերում. ԸՏԾ-ն հաշվարկվում է հայտարարագրերի բանաձևով
  const R2 = evaluateAll({ ...base, formulaOverrides: { expense_annual: 'doc.money_start + doc.income - doc.acquisitions - doc.money_end + doc.loans_deposits_end - doc.loans_deposits_start + 1000000' } });
  assert.equal(R2.parties.persons.find((x) => x.year === 2025 && x.names.includes('Արմեն Հովհաննիսյան')).results['PAR-R2'].status, 'not_fired');
});

test('PAR-R3: non-declarant large donor — family net income (PEK) over N years incl. report year minus payments < consumer basket × family size', async () => {
  const { VARIABLE_DEFS } = await import('../src/engine/variables.js');
  const basket = VARIABLE_DEFS.find((v) => v.key === 'consumer_basket').history;
  // 2016-ի զամբյուղը համակարգում սահմանված չէ → զամբյուղի գումարը դատարկ է, կանոնը չի աշխատում
  const R0 = evaluateAll(base);
  const p0 = R0.parties.persons.find((x) => x.year === 2025 && x.names.includes('Արսեն Մարտիրոսյան'));
  assert.equal(p0.results['PAR-R3'].status, 'not_fired');
  assert.deepEqual(p0._familyPeriod.missing, [2016]);
  // թեստային արժեք 2016-ի համար
  const R = evaluateAll({ ...base, variables: { consumer_basket: [{ value: 55000, effectiveFrom: '2016-01-01' }, ...basket] } });
  const p = (name) => R.parties.persons.find((x) => x.year === 2025 && x.names.includes(name));
  // Արսեն. աշխատում է 2021-ից, 10 տարվա զուտ եկամուտ 12.6 մլն − 11 մլն < 1 անձի զամբյուղ
  assert.equal(p('Արսեն Մարտիրոսյան').results['PAR-R3'].status, 'fired');
  // Կարինե. ընտանիքը ՔԿԱԳ-ից՝ 2016–2018՝ 3 անձ, 2019-ից՝ 4 անձ (երկրորդ երեխա)
  const k = p('Կարինե Դավթյան');
  assert.deepEqual(k._familyPeriod.years.map((y) => y.persons), [3, 3, 3, 4, 4, 4, 4, 4, 4, 4]);
  assert.equal(k.results['PAR-R3'].status, 'not_fired');
  // 5 մլն-ից պակաս նվիրատու կամ հայտարարատու՝ չի ստուգվում (արտաքին հարցում չի կատարվում)
  assert.equal(p('Անի Խաչատրյան').results['PAR-R3'].status, 'not_fired');
  assert.equal(p('Անի Խաչատրյան')._familyPeriod, undefined);
});

test('PAR-R4: same as PAR-R3 for the report year only', () => {
  const R = evaluateAll(base);
  const p = (name) => R.parties.persons.find((x) => x.year === 2025 && x.names.includes(name));
  // Արսեն. 2025-ի զուտ եկամուտ 12 × (300 000 − 60 000 − 15 000) = 2 700 000 − 11 մլն < 12 × զամբյուղ
  assert.equal(p('Արսեն Մարտիրոսյան').results['PAR-R4'].status, 'fired');
  assert.equal(p('Արսեն Մարտիրոսյան')._familyYear.years.length, 1);
  // Կարինե. 4 անձ, 12 × 750 000 = 9 մլն − 10.1 մլն < զամբյուղ
  assert.equal(p('Կարինե Դավթյան')._familyYear.years[0].persons, 4);
  assert.equal(p('Կարինե Դավթյան').results['PAR-R4'].status, 'fired');
  // Գոռ. եկամուտը բավարար է
  assert.equal(p('Գոռ Եղիազարյան').results['PAR-R4'].status, 'not_fired');
  // շեմից ցածր կամ հայտարարատու՝ արտաքին հարցում չկա
  assert.equal(p('Անի Խաչատրյան')._familyYear, undefined);
});

test('PAR-R5: per-party excess not returned in 90 days, prohibited (1.2) not returned in 14 days, any 1.3 row', () => {
  const R = evaluateAll(base);
  const rep = (code) => R.parties.reports.find((r) => r.code === code);
  const det = (code, re) => rep(code).results['PAR-R5'].details.find((d) => re.test(d.title)).values.map((v) => `${v.label}: ${v.value}`).join(' / ');
  // RP-1-2025. Կարինե՝ 9.5 մլն + 600 հազ. անդամավճար = 10.1 մլն այս կուսակցությանը, 100 000 չի վերադարձվել → խախտում.
  // Գոռ՝ գերազանցող 394 000-ը վերադարձվել է ժամկետում (2025-10-20 ≤ 2025-12-01) → խախտում չէ
  assert.equal(rep('RP-1-2025').results['PAR-R5'].status, 'fired');
  assert.match(det('RP-1-2025', /Գերազանցում/), /Կարինե Դավթյան: .*— խախտում/);
  assert.doesNotMatch(det('RP-1-2025', /Գերազանցում/), /Գոռ Եղիազարյան: .*— խախտում/);
  // Արսեն՝ 6 + 5 մլն տարբեր կուսակցություններին → ըստ կուսակցության գերազանցում չկա
  assert.doesNotMatch(det('RP-1-2025', /Գերազանցում/), /Արսեն/);
  // RP-2-2025. 1.2՝ վերադարձվել է 49 օր հետո (> 14)
  assert.equal(rep('RP-2-2025').results['PAR-R5'].status, 'fired');
  // RP-4-2025. 1.3-ում տող կա
  assert.equal(rep('RP-4-2025').results['PAR-R5'].status, 'fired');
  // RP-3-2025. խախտումներ չկան
  assert.equal(rep('RP-3-2025').results['PAR-R5'].status, 'not_fired');
});

test('rules are listed by direction and number regardless of stored order (R6 < R6-2 < R7 < R10, specialist rules after seeds)', async () => {
  const { effectiveRules } = await import('../src/engine/evaluator.js');
  const stored = [...SEEDS].reverse().concat([{ id: 'PAR-C01', kind: 'expression', direction: 'parties', expression: '1 > 0' }]);
  const ids = effectiveRules({ customRules: stored }).map((r) => r.id);
  assert.deepEqual(ids.filter((id) => id.startsWith('PAR')), ['PAR-R1', 'PAR-R2', 'PAR-R3', 'PAR-R4', 'PAR-R5', 'PAR-R6', 'PAR-R7', 'PAR-R8', 'PAR-C01']);
  assert.ok(ids.indexOf('DEC-R6') < ids.indexOf('DEC-R6-2') && ids.indexOf('INT-R9c') < ids.indexOf('INT-R10'));
  assert.ok(ids.indexOf('DEC-R6-2') < ids.indexOf('PAR-R1') && ids.indexOf('PAR-C01') < ids.indexOf('GIF-R1') && ids.indexOf('GIF-R7') < ids.indexOf('INT-R2'));
});

test('INT-R1: spouse and all children from the civil registry (by SSN, as of submission) must be listed in the questionnaire', () => {
  const R = evaluateAll(base);
  const q = (code) => R.integrity.find((u) => u.code === code);
  // Սուրեն. ՔԿԱԳ-ում կին և երեխա, հարցաթերթիկում նշված չեն
  assert.equal(q('IQ-201').results['INT-R1'].status, 'fired');
  // Գևորգ. ամուսնալուծված (կինը հաշվի չի առնվում), երեխան նշված չէ
  assert.equal(q('IQ-203').results['INT-R1'].status, 'fired');
  assert.deepEqual(q('IQ-203')._civilFamily.map((m) => m.relation), ['Երեխա']);
  // Էդգար. կինը նշված է միայն համաձայնությունների աղյուսակում (հարցաթերթիկի արմատի entityid-ով)
  assert.equal(q('IQ-204').results['INT-R1'].status, 'not_fired');
  // ՔԿԱԳ-ն անհասանելի է → «չի գնահատվել» (COM-17)
  const Ro = evaluateAll({ ...base, outages: { civil: true } });
  assert.equal(Ro.integrity.find((u) => u.code === 'IQ-201').results['INT-R1'].status, 'not_evaluated');
});

test('INT-R2: full-line position comparison ignores punctuation; both sides filtered by the compared years', async () => {
  const { sameText } = await import('../src/engine/expression.js');
  // նույն բառերը՝ տարբեր կետադրությամբ և հերթականությամբ
  assert.equal(sameText('— — Դասախոս (Երևանի պետական համալսարան, համատեղությամբ) (09.2024–առ այսօր)', 'Երևանի պետական համալսարան — Դասախոս (համատեղությամբ) (09.2024–առ այսօր)'), true);
  // տարբեր ամիս կամ բառ՝ չեն համընկնում
  assert.equal(sameText('Քաղաքաշինության կոմիտե — Վարչության պետ (03.2024–առ այսօր)', 'Քաղաքաշինության կոմիտե — Վարչության պետ (04.2024–առ այսօր)'), false);
  assert.equal(sameText('«ԱրմՏեխ» ՍՊԸ', '«ԱրմՏեխ» ՓԲԸ'), false);
  const R = evaluateAll(base);
  const r = R.integrity.find((u) => u.code === 'IQ-201').results['INT-R2'];
  assert.equal(r.status, 'fired');
  // միայն իրական անհամապատասխանությունը. տեղակալի պաշտոնը (04.2019–02.2024) հարցաթերթիկում բաց է թողնված
  const missing = r.details.find((d) => /Ցուցակների համադրում/.test(d.title)).values[0].value;
  assert.deepEqual(missing, ['Քաղաքաշինության կոմիտե — Վարչության պետի տեղակալ (04.2019–02.2024)']);
  assert.equal(R.integrity.find((u) => u.code === 'IQ-205').results['INT-R2'].status, 'not_fired');
});

test('INT-R3: questionnaire relatives match declaration relatives by name+surname, patronymic optional', () => {
  const R = evaluateAll(base);
  const r = R.integrity.find((u) => u.code === 'IQ-201').results['INT-R3'];
  assert.equal(r.status, 'fired');
  // «Արթուր Կարենի Վարդանյան» (հայրանունով) համընկնում է հայտարարագրի «Արթուր Վարդանյան»-ի հետ. բացակայում է միայն «Կարինե Մելիքյան»-ը
  const missing = r.details.find((d) => /Ցուցակների համադրում/.test(d.title)).values[0].value;
  assert.deepEqual(missing, ['Կարինե Մելիքյան']);
});

test('INT-R4: only questionnaire party memberships active in the compared declaration years are compared', () => {
  const R = evaluateAll(base);
  const q = (code) => R.integrity.find((u) => u.code === code);
  // Սուրեն. հայտարարագրերում՝ «Միասնական առաջընթաց», հարցաթերթիկում անդամակցություն չկա
  assert.equal(q('IQ-201').results['INT-R4'].status, 'fired');
  // Նարինե. անդամակցություն 2012–2018, համեմատվող տարիներ՝ 2024–2025 → չի համեմատվում, հայտարարագրերում էլ չկա
  assert.equal(q('IQ-205').results['INT-R4'].status, 'not_fired');
  // նույն անդամակցությունը, եթե այն գործեր համեմատվող տարիներին, կգործարկեր կանոնը
  const shifted = evaluateAll({ ...base, customRules: seedsWith({ 'INT-R4': { expression: 'doc.has_party_membership != decl.has_party_membership' } }) });
  assert.equal(shifted.integrity.find((u) => u.code === 'IQ-205').results['INT-R4'].status, 'fired');
});

test('INT-R8b, INT-R9b: threshold 1 with ≥ — at least one administrative liability / civil case', () => {
  const R = evaluateAll(base);
  for (const u of R.integrity) {
    assert.equal(u.results['INT-R8b'].status === 'fired', u.rows('de_integrityliabilityadministrative').length >= 1);
    assert.equal(u.results['INT-R9b'].status === 'fired', u.rows('de_integrityliabilitycivilcaseparticipation').length >= 1);
  }
});

test('INT-R11a–R11f: property status rules on questionnaire fields (as of filling); INT-R11 renamed to INT-R11a in stored state', async () => {
  const R = evaluateAll(base);
  const st11 = (code, id) => R.integrity.find((u) => u.code === code).results[id].status;
  // R11b. 5.5 մլն կանխիկ ≥ 3 × 0 անկանխիկ
  assert.equal(st11('IQ-204', 'INT-R11b'), 'fired');
  assert.equal(st11('IQ-202', 'INT-R11b'), 'not_fired'); // կանխիկ ≤ 5 մլն
  // R11c. 4 մլն-ի ծագումը՝ «փոքր է 5 մլն-ից», ընդհանուրը՝ 5.5 մլն
  assert.equal(st11('IQ-204', 'INT-R11c'), 'fired');
  // R11d. եկամուտ չկա (IQ-203), բավարար եկամուտ (IQ-202)
  assert.equal(st11('IQ-203', 'INT-R11d'), 'fired');
  assert.equal(st11('IQ-202', 'INT-R11d'), 'not_fired');
  // R11e. 2025-ի բնակարան 25 մլն > 20 մլն եկամուտ. IQ-205՝ 6 մլն ավտոմեքենա < 19 մլն
  assert.equal(st11('IQ-201', 'INT-R11e'), 'fired');
  assert.equal(st11('IQ-205', 'INT-R11e'), 'not_fired');
  // R11f. երրորդ անձի անունով ավտոմեքենա
  assert.equal(st11('IQ-204', 'INT-R11f'), 'fired');
  assert.equal(st11('IQ-205', 'INT-R11f'), 'not_fired');
  assert.equal(R.integrity.find((u) => u.code === 'IQ-202').risky, false);
  // պահված վիճակ. INT-R11 → INT-R11a (կառուցիչով փոփոխված պայմանը պահպանվում է)
  globalThis.localStorage = globalThis.localStorage || { getItem: () => null, setItem() {} };
  const { migrateState } = await import('../src/engine/store.js');
  const saved = { declRulesSeeded: true, rulesSeeded2: true, rulesSeeded3: true, rulesSeeded4: true, rulesSeeded5: true, rulesSeeded6: true, rulesSeeded7: true, rulesSeeded8: true, rulesSeeded9: true, rulesSeeded10: true, rulesSeeded11: true,
    customRules: SEEDS.filter((r) => !/^INT-R11/.test(r.id)).concat([{ ...SEEDS.find((r) => r.id === 'INT-R11a'), id: 'INT-R11', expression: 'doc.cash_total > 6000000' }]) };
  const ids = migrateState(saved).customRules.filter((c) => /^INT-R11/.test(c.id));
  assert.deepEqual(ids.map((c) => c.id).sort(), ['INT-R11a', 'INT-R11b', 'INT-R11c', 'INT-R11d', 'INT-R11e', 'INT-R11f']);
  assert.equal(ids.find((c) => c.id === 'INT-R11a').expression, 'doc.cash_total > 6000000');
});

test('INT-R11c/e/f refinements: origin per row or person, only purchased own assets, third-party property only with a price', () => {
  const R = evaluateAll(base);
  const q = (code) => R.integrity.find((u) => u.code === code);
  // R11c. թեկնածուի 5.2 մլն-ի ծագումը՝ «փոքր է 5 մլն-ից» → աշխատում է. կնոջ 1.5 մլն-ը (ծագում՝ նվիրատվություն) չի հաշվվում
  assert.equal(q('IQ-204').results['INT-R11c'].status, 'fired');
  // R11e. ժառանգված 30 մլն բնակարանը չի հաշվվում (IQ-205)
  assert.equal(q('IQ-205').results['INT-R11e'].status, 'not_fired');
  // R11f. վարձով բնակարան (փաստացի տիրապետվող, առանց գնի) → չի հաշվվում (IQ-202). երրորդ անձի անունով գնված մեքենա → հաշվվում է (IQ-204)
  assert.equal(q('IQ-202').results['INT-R11f'].status, 'not_fired');
  assert.equal(q('IQ-204').results['INT-R11f'].status, 'fired');
});

test('INT-07: AI web search (mock) only on request — passes only the query text; outage → error', async () => {
  const { adapters } = await import('../src/adapters/index.js');
  const { setOutages } = await import('../src/adapters/transport.js');
  setOutages({});
  const r = adapters.aiWebSearch({ text: 'Սուրեն Վարդանյան Վարչության պետ Քաղաքաշինության կոմիտե', exact: false }, {});
  assert.equal(r.value.length, 3);
  assert.ok(r.value.every((x) => x.url && x.title && x.content && x.score));
  assert.deepEqual(Object.keys(r.request.ai_web_search_request).sort(), ['exact_phrase', 'query']);
  // ճշգրիտ անունով հարցումը գտնում է լրացուցիչ էջեր
  assert.equal(adapters.aiWebSearch({ text: '"Սուրեն Վարդանյան"', exact: true }, {}).value.length, 4);
  assert.equal(adapters.aiWebSearch({ text: 'Ռուզաննա Պողոսյան' }, {}).value.length, 0);
  setOutages({ ai: true });
  assert.throws(() => adapters.aiWebSearch({ text: 'Սուրեն Վարդանյան' }, {}));
  setOutages({});
  // ռիսկի գնահատման մեջ AI ծառայությանը դիմում չկա
  const { getLog, clearLog } = await import('../src/adapters/transport.js');
  clearLog();
  evaluateAll(base);
  assert.equal(getLog().filter((e) => e.service === 'ai').length, 0);
});

test('stored evaluations for integrity and parties (NFR-10): results change only after re-evaluation; party risk from stored units', async () => {
  globalThis.localStorage = globalThis.localStorage || { getItem: () => null, setItem() {} };
  const { unitAutoEvaluations, unitWithStored, unitSnapshotOf } = await import('../src/engine/evaluations.js');
  const { partyUnits, partiesWithStored, partyKey } = await import('../src/engine/store.js');
  const ctx = { at: '2026-12-01T10:00:00Z', by: 'test' };
  const R1 = evaluateAll(base);
  // բարեվարքություն. շեմը 1 → 10, պահված արդյունքը չի փոխվում
  const iStored = unitAutoEvaluations(R1.integrity, {}, ctx);
  assert.equal(Object.keys(iStored).length, R1.integrity.length);
  const R2 = evaluateAll({ ...base, variables: { int_admin_count: [{ value: 10, effectiveFrom: '2020-01-01' }] } });
  const q2 = R2.integrity.find((u) => u.code === 'IQ-201');
  const shown = unitWithStored(q2, iStored[q2.id]);
  assert.equal(shown.results['INT-R8b'].status, 'fired');
  assert.equal(shown.stale, true);
  assert.equal(unitWithStored(q2, unitSnapshotOf(q2, ctx)).results['INT-R8b'].status, 'not_fired');
  // կուսակցություններ. առավելագույն չափը 10 → 20 մլն
  const pStored = unitAutoEvaluations(partyUnits(R1.parties), {}, ctx);
  const R3 = evaluateAll({ ...base, variables: { party_max_donation: [{ value: 20000000, effectiveFrom: '2020-01-01' }] } });
  const withOld = partiesWithStored(R3.parties, pStored);
  const arsen = withOld.persons.find((x) => x.year === 2025 && x.names.includes('Արսեն Մարտիրոսյան'));
  assert.equal(arsen.results['PAR-R1'].status, 'fired'); // պահված
  assert.equal(arsen.stale, true);
  assert.ok(withOld.parties.some((x) => x.stale));
  // վերագնահատում. Արսենի պահված արդյունքը թարմանում է
  const refreshed = partiesWithStored(R3.parties, { ...pStored, [partyKey('p', arsen.id)]: unitSnapshotOf(R3.parties.persons.find((x) => x.id === arsen.id), ctx) });
  assert.equal(refreshed.persons.find((x) => x.id === arsen.id).results['PAR-R1'].status, 'not_fired');
});

test('amd(): XXX («Առանց արժույթ») has no AMD equivalent even with rate 1 or 0 in EPD', () => {
  assert.equal(amd({ x_amount: 500, x_currencyid: 32, x_ratetodefault: 1 }, 'x'), null);
  assert.equal(amd({ x_amount: 500, x_currencyid: 32, x_ratetodefault: 0 }, 'x'), null);
  assert.equal(amd({ x_amount: 500, x_currencyid: 2, x_ratetodefault: 1 }, 'x'), 500);
  assert.equal(amd({ x_amount: 10, x_currencyid: 1, x_ratetodefault: 400 }, 'x'), 4000);
});

test('NFR-02/NFR-07: session rights follow the current user record; demo users get new default roles on migration', async () => {
  const { sessionRoles, migrateState } = await import('../src/engine/store.js');
  const users = [{ id: 'U2', roles: ['analyst', 'rules_officer'], active: true }, { id: 'U9', roles: ['analyst'], active: false }];
  // դերը փոխված է ադմինիստրատորի կողմից. նիստի պահված roles-ը հաշվի չի առնվում
  assert.deepEqual(sessionRoles({ users, session: { userId: 'U2' }, roles: ['analyst'] }), ['analyst', 'rules_officer']);
  // ապաակտիվ կամ ջնջված օգտատեր, առանց մուտքի՝ իրավունքներ չկան
  assert.deepEqual(sessionRoles({ users, session: { userId: 'U9' } }), []);
  assert.deepEqual(sessionRoles({ users, session: { userId: 'U7' } }), []);
  assert.deepEqual(sessionRoles({ users, session: null }), []);
  // նախկին տարբերակ (մեկ դեր). ցուցադրական U2-ը ստանում է նոր դերերը, այլ օգտատերը՝ իր դերը
  const st = migrateState({ users: [{ id: 'U2', ssn: '0000101814', role: 'analyst', active: true }, { id: 'UX', ssn: '0000100001', role: 'manager', active: true }] });
  assert.deepEqual(st.users.find((u) => u.id === 'U2').roles, ['analyst', 'rules_officer']);
  assert.deepEqual(st.users.find((u) => u.id === 'UX').roles, ['manager']);
});

test('COM-22: rule filter with several rules — a unit is shown if any selected rule fired', async () => {
  const { applyFilters } = await import('../src/pages/filters.js');
  const units = [{ id: 1, fired: ['DEC-R1'] }, { id: 2, fired: ['DEC-R5', 'DEC-R6'] }, { id: 3, fired: [] }];
  const opts = { text: () => '', year: () => 2025, risky: () => false, flagged: () => false, hasRule: (u, id) => u.fired.includes(id) };
  const ids = (rule) => applyFilters(units, { q: '', year: '', risk: '', rule }, opts).map((u) => u.id);
  assert.deepEqual(ids([]), [1, 2, 3]);
  assert.deepEqual(ids(['DEC-R1']), [1]);
  assert.deepEqual(ids(['DEC-R1', 'DEC-R6']), [1, 2]);
});
