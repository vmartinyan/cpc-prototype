/**
 * Մոդուլի սեփական պահոց (նախատիպում՝ բրաուզերի localStorage)։
 * Այստեղ են պահվում կանոնների կազմաձևը, կառուցիչի կանոնները, փոփոխականների արժեքները, մասնագետի
 * ճշգրտումները (DEC-10), ձեռքով ռիսկային նշումները (COM-20), եզրակացությունները, արտաքին աղբյուրների
 * «անհասանելիության» սիմուլյացիան և ընտրված դերը։ EPD-ի տվյալները երբեք չեն փոխվում (NFR-04)։
 */
import { createContext, useContext, useEffect, useMemo, useRef, useState, useCallback } from 'react';
import { createElement } from 'react';
import { evaluateAll } from './evaluator.js';
import { finalizeRecord, demoPenalties } from '../data/penalties.js';
import { demoCorrections } from '../data/demoCorrections.js';
import { autoEvaluations, snapshotOf, withStored, giftAutoEvaluations, giftSnapshotOf, giftWithStored, unitAutoEvaluations, unitSnapshotOf, unitWithStored } from './evaluations.js';
import { PARTY_POLICY } from '../rules/parties.js';
import { DEFAULT_USERS, isoDate } from './auth.js';
import { RULE_SEEDS, SEED_BATCHES } from '../rules/catalog.js';
import { migrateFieldRefs } from './metrics.js';
import { withVersions, rulesVersion } from './ruleVersions.js';

const KEY = 'cpc-risk-prototype-state-v1';
const DEMO_CORRECTIONS = demoCorrections();

export const INITIAL_STATE = {
  roles: [], // մուտք գործած օգտատիրոջ դերերը (NFR-02, NFR-07). իրավունքները՝ բոլոր դերերի իրավունքների միավորումը
  users: DEFAULT_USERS, // մոդուլի օգտատերեր. { id, username, ssn, firstName, lastName, name, patronymic, birthDate (ISO), email, unit, roles[], password?, active, addedAt, addedBy, lastLogin }
  session: null, // { userId, ssn, method, at }. null՝ մուտք գործած չէ
  authLog: [], // մուտքի փորձեր. { at, username, ssn, method, ok, reason }. method՝ password, yesem կամ identification_type (NFR-09)
  variables: {}, // key → history[] (վերագրում է VARIABLE_DEFS-ի լռելյայն արժեքները)
  variableDefOverrides: {}, // նախասահմանված փոփոխականների փոխված բնութագրեր. key → { label, unit, note, directions, hidden }
  customVariableDefs: [], // մասնագետի ստեղծած համակարգային փոփոխականներ. { key, direction, label, type, unit, note }
  ruleVersions: {}, // ուղղություն → { version, library }. կանոնների տարբերակը և գրադարանը (ruleVersions.js)
  ruleConfig: {}, // ruleId → { enabled, weight, params: { key: {var}|{value} } }
  customRules: RULE_SEEDS, // կառուցիչի կանոններ և կրկնօրինակներ. սկզբում՝ սկզբնական կանոնները (ruleSeeds.js)
  declRulesSeeded: true, // հայտարարագրերի կանոններն արդեն կառուցիչով են (նախորդ տարբերակում՝ կոդով, կարգավորումը՝ ruleConfig)
  rulesSeeded2: true, // նվերների, կուսակցությունների և բարեվարքության կանոնների մի մասն արդեն կառուցիչով է (SEED_BATCHES)
  rulesSeeded3: true, // բանալի բառերի կանոններն արդեն կառուցիչով են (keywords())
  rulesSeeded12: true, // INT-R11b…R11f կառուցիչով են
  rulesSeeded11: true, // INT-R1 կառուցիչով է
  rulesSeeded10: true, // PAR-R5 կառուցիչով է
  rulesSeeded9: true, // PAR-R4 կառուցիչով է
  rulesSeeded8: true, // PAR-R3 կառուցիչով է
  rulesSeeded7: true, // PAR-R2 կառուցիչով է
  rulesSeeded6: true, // PAR-R7, PAR-R8 կառուցիչով են
  rulesSeeded5: true, // GIF-R5 (AI գնահատականի համեմատում) կառուցիչով է
  rulesSeeded4: true, // ցուցակների համադրման կանոններն արդեն կառուցիչով են (missing()/common(), decl.*)
  formulaOverrides: {}, // 4.1-ի բարդ փոփոխականների փոխված բանաձևեր. key → { expression, label }
  derivedVars: [], // մասնագետի սահմանած բարդ փոփոխականներ. { key, direction, level?, label, expression }
  corrections: DEMO_CORRECTIONS.corrections, // rowId → { _declaration, _table, field: value, _by, _at, _fields } (corrections.js)
  correctionHistory: DEMO_CORRECTIONS.history, // ճշգրտումների փոփոխություններ. [{ at, by, unitId, code, table, rowId, field, original, previous, value, comment }]
  correctionsSeeded: true, // ցուցադրական չկիրառվող ճշգրտումն արդեն ավելացվել է (հեռացվելուց հետո կրկին չի ավելացվում)
  manualFlags: [], // { id, direction, unitId, weight, note, by, at, revokedAt, revokedBy }
  conclusions: {}, // `${direction}:${unitId}` → { status, text, by, at, result } (result՝ արդյունքը գրառման պահին, conclusions.js)
  outages: {}, // service → true
  // վարչական տույժեր (COM-11). { records: [...], imports: [{ fileName, at, by, added, replaced }] }. null՝ տվյալներ չկան.
  // լռելյայն՝ ցուցադրական տվյալներ (mock EPD-ի անձանց համար), որպեսզի DEC-R3/DEC-R4-ի օրինակները երևան
  penalties: { records: demoPenalties(), imports: [{ fileName: 'Ցուցադրական տվյալներ', at: null, by: null, added: demoPenalties().length, replaced: true }] },
  penaltiesSeeded: true, // ցուցադրական տույժերն արդեն ավելացվել են (օգտատիրոջ ջնջումից հետո կրկին չեն ավելացվում)
  integrityEvaluations: {}, // հարցաթերթիկների պահված գնահատումներ. unitId → { at, by, auto, sig, localSig, results, firedCount, risky }
  partyEvaluations: {}, // կուսակցությունների պահված գնահատումներ. «p:<անձ>» կամ «r:<հաշվետվություն>» → նույն կառուցվածքը
  webSearches: {}, // հարցաթերթիկների համացանցային որոնումներ (INT-07, մասնագետի պահանջով). unitId → [{ at, by, request, results, error }]
  giftEvaluations: {}, // նվերների պահված գնահատումներ (վերագնահատում). unitId → { at, by, auto, sig, localSig, results, firedCount, risky }
  declEvaluations: {}, // հայտարարագրերի պահված գնահատումներ (վերագնահատում). unitId → { at, by, auto, sig, localSig, score, risky, scopes }
  changeNotice: null, // { at }. կանոնները, փոփոխականները, տույժերը կամ արտաքին տվյալները փոխվել են (DEC-14). փակվում է օգտատիրոջ կողմից
};

/** Նախկին կոդով կանոնների պարամետրերը և դրանց լռելյայն համակարգային փոփոխականները (պահված վիճակի փոխանցման համար) */
const OLD_PARAMS = {
  'DEC-R1': { budget: 'min_living_budget' }, 'DEC-R6': { threshold: 'cash_threshold', ratio: 'cash_ratio' }, 'DEC-R6-2': { threshold: 'cash_threshold', ratio: 'cash_ratio' },
  'GIF-R1': { threshold: 'gift_large_threshold' }, 'GIF-R2': { ratio: 'gift_count_growth' }, 'GIF-R3': { ratio: 'gift_value_growth' }, 'GIF-R4': { mult: 'gift_unusual_mult' },
  'PAR-R1': { max: 'party_max_donation' }, 'INT-R5b': { keywords: 'kw_disciplinary' }, 'INT-R7b': { keywords: 'kw_prosecution' }, 'INT-R8c': { keywords: 'kw_administrative' }, 'INT-R9c': { keywords: 'kw_civil' }, 'INT-R8b': { threshold: 'int_admin_count' }, 'INT-R9b': { threshold: 'int_civil_count' }, 'INT-R11a': { threshold: 'cash_threshold' },
};
/** Վերանվանված սկզբնական կանոններ. նոր նույնացուցիչ → նախկին */
const LEGACY_IDS = { 'INT-R11a': 'INT-R11' };
/** Սկզբնական կանոնի պայմանը՝ նախկին պարամետրերի արժեքներով (այլ փոփոխական՝ var.<այլ>, ֆիքսված արժեք՝ թվով) */
function seedExpression(seed, params) {
  let expression = seed.expression;
  for (const [key, v] of Object.entries(OLD_PARAMS[seed.id] || {})) {
    const b = params?.[key];
    const to = b?.var && b.var !== v ? `var.${b.var}` : !b?.var && typeof b?.value === 'number' ? String(b.value) : null;
    if (to) expression = expression.replace(new RegExp(`\\bvar\\.${v}\\b`, 'g'), to);
  }
  return expression;
}

function load() {
  try {
    const raw = localStorage.getItem(KEY);
    return withVersions(raw ? migrateState(JSON.parse(raw)) : INITIAL_STATE);
  } catch {
    return withVersions(INITIAL_STATE);
  }
}

/**
 * SRS-ի պահանջների ID-ները (օր.՝ «(COM-02)», «Q-55») ինտերֆեյսի տեքստերում չեն ցուցադրվում. նախորդ տարբերակում պահված
 * կանոնների անվանումներից և նկարագրություններից դրանք հանվում են (կանոնների կոդերը՝ DEC-R2 և այլն, մնում են)
 */
const SRS_ID = String.raw`(?:COM|DEC|PAR|GIF|INT|NFR|EPD|EXT|Q)-\d+(?:\([բգա]\))?`;
const SRS_IDS = SRS_ID + String.raw`(?:\s*[,;]\s*` + SRS_ID + ')*';
export function stripSrsIds(text) {
  if (typeof text !== 'string') return text;
  return text
    .replace(new RegExp(String.raw`\s*\(` + SRS_IDS + String.raw`\)`, 'g'), '')
    .replace(new RegExp(String.raw`\s*[,;]\s*` + SRS_IDS + String.raw`(?=\))`, 'g'), '')
    .replace(new RegExp(String.raw`\(` + SRS_IDS + String.raw`[,.;]\s*`, 'g'), '(')
    .replace(new RegExp(String.raw`^\s*` + SRS_IDS + String.raw`\.\s+`), '')
    .replace(new RegExp(String.raw`;\s*` + SRS_IDS + '$'), '');
}

/** Պահված (նախորդ տարբերակների) վիճակի համապատասխանեցում ընթացիկին */
export function migrateState(saved) {
  const st = { ...INITIAL_STATE, ...saved };
  // INT-R11-ը վերանվանվել է INT-R11a (գույքային դրության կանոններ 11a–11f)
  if (st.customRules) st.customRules = st.customRules.map((c) => (c.id === 'INT-R11' ? { ...c, id: 'INT-R11a' } : c.kind === 'copy' && c.base === 'INT-R11' ? { ...c, base: 'INT-R11a' } : c));
  // նախորդ տարբերակներ. կանոնները կոդով էին (կարգավորումը՝ ruleConfig). դրանք դառնում են կառուցիչով կանոններ՝
  // պահպանելով անվանումը, նկարագրությունը, քաշը, միացված լինելը, կառուցիչով փոխված պայմանը և պարամետրերի արժեքները.
  // այդ կանոնների կրկնօրինակները (COM-06) նույնպես դառնում են կառուցիչով կանոններ
  for (const batch of SEED_BATCHES) {
    if (saved[batch.flag]) continue;
    const cfg = { ...(st.ruleConfig || {}) };
    const have = new Set((st.customRules || []).map((c) => c.id));
    const seeds = RULE_SEEDS.filter((r) => batch.ids.includes(r.id) && !have.has(r.id)).map((r) => {
      const old = LEGACY_IDS[r.id] || r.id;
      const c = cfg[old] || {};
      delete cfg[old];
      return { ...r, title: c.title || r.title, description: c.criterion || r.description, expression: c.expression || seedExpression(r, c.params), weight: c.weight ?? r.weight, enabled: c.enabled ?? r.enabled };
    });
    const custom = (st.customRules || []).map((c) => {
      const r = c.kind === 'copy' && batch.ids.includes(c.base) && RULE_SEEDS.find((x) => x.id === c.base);
      if (!r) return c;
      return { id: c.id, kind: 'expression', direction: r.direction, ...(r.level ? { level: r.level } : {}), title: c.title || r.title, description: c.criterion || r.description, expression: seedExpression(r, c.params), enabled: c.enabled ?? true, ...(r.direction === 'declarations' ? { weight: c.weight ?? r.weight } : {}) };
    });
    Object.assign(st, { ruleConfig: cfg, customRules: [...seeds, ...custom], [batch.flag]: true });
  }
  // INT-R2…R4-ի «Համեմատվող տարիների քանակ» պարամետրը դարձել է համակարգային փոփոխական (var.int_decl_years)
  if (!saved.rulesSeeded4) {
    const years = ['INT-R2', 'INT-R3', 'INT-R4'].map((id) => saved.ruleConfig?.[id]?.params?.years?.value).find((y) => typeof y === 'number');
    if (years && !st.variables?.int_decl_years?.length) st.variables = { ...st.variables, int_decl_years: [{ value: years, effectiveFrom: '2020-01-01' }] };
  }
  // DEC-R1-ի պայմանը վերաձևակերպվել է (նույն արդյունք). չփոխված նախորդ պայմանը թարմացվում է
  const r1 = RULE_SEEDS.find((r) => r.id === 'DEC-R1');
  st.customRules = (st.customRules || []).map((c) => (c.id === 'DEC-R1' && c.expression === 'doc.expense_annual - 12 * var.min_living_budget * doc.persons <= 0' ? { ...c, expression: r1.expression } : c));
  // GIF-R2, GIF-R3-ի պայմանը փոխվել է (տվյալ տարի > նախորդ տարի × բազմապատկիչ). հարաբերակցությամբ (տվյալ / նախորդ)
  // նախորդ պայմանը, ներառյալ կառուցիչով փոխված տարբերակները, և առանց «նախորդ տարում նվեր կա» պայմանի միջանկյալ
  // տարբերակը (30.11.2026), ինչպես նաև նկարագրությունը թարմացվում են
  const oldGrowth = {
    'GIF-R2': /doc\.count_year\s*\/\s*doc\.count_prev_year|^doc\.count_year > doc\.count_prev_year \* var\.gift_count_growth$/,
    'GIF-R3': /doc\.value_year\s*\/\s*doc\.value_prev_year|^doc\.value_year > doc\.value_prev_year \* var\.gift_value_growth$/,
  };
  st.customRules = st.customRules.map((c) => { const r = oldGrowth[c.id]?.test(c.expression || '') && RULE_SEEDS.find((x) => x.id === c.id); return r ? { ...c, expression: r.expression, description: r.description } : c; });
  // GIF-R7. ազգականները՝ ՔԿԱԳ-ից (ext.civil_kin_names), decl.relatives փոփոխականը հանված է. նախորդ պայմանը և նկարագրությունը թարմացվում են
  const r7 = RULE_SEEDS.find((x) => x.id === 'GIF-R7');
  st.customRules = st.customRules.map((c) => (c.id === 'GIF-R7' && c.description !== r7.description && /ՔԿԱԳ-ից/.test(c.description || '') ? { ...c, description: r7.description } : c));
  st.customRules = st.customRules.map((c) => (c.direction === 'gifts' && /decl.relatives/.test(c.expression || '') ? { ...c, expression: c.expression.replace(/decl.relatives/g, 'ext.civil_kin_names'), ...(c.id === 'GIF-R7' ? { description: r7.description } : {}) } : c));
  // PAR-R7-ի նկարագրությունը համապատասխանեցվել է ԿԿՀ-ի մեթոդաբանությանը. չփոխված նախորդ նկարագրությունը թարմացվում է
  const r7p = RULE_SEEDS.find((x) => x.id === 'PAR-R7');
  st.customRules = st.customRules.map((c) => (c.id === 'PAR-R7' && /հաշվետվության տողից \(Q-46, Q-51\)|ժամանակավորապես հաշվետվության տողից \(Q-51\)/.test(c.description || '') ? { ...c, description: r7p.description } : c));
  // PAR-R6. «ԲՊՌ-ում չի գտնվել» դեպքը ռիսկային է (ext.bpr_found). չփոխված նախորդ պայմանը և նկարագրությունը թարմացվում են
  const r6 = RULE_SEEDS.find((x) => x.id === 'PAR-R6');
  st.customRules = st.customRules.map((c) => (c.id === 'PAR-R6' && c.expression === 'doc.has_identifier == 0 or ext.bpr_found_by_psn == 0 or ext.bpr_name_match == 0' ? { ...c, expression: r6.expression, description: r6.description } : c));
  // PAR-R1. ստուգվում են միայն ՀԾՀ-ով նույնականացված անձինք (doc.has_ssn). չփոխված նախորդ պայմանը և նկարագրությունը թարմացվում են
  const r1p = RULE_SEEDS.find((x) => x.id === 'PAR-R1');
  st.customRules = st.customRules.map((c) => (c.id === 'PAR-R1' && c.expression === 'doc.total_payments > var.party_max_donation' ? { ...c, expression: r1p.expression, description: r1p.description } : c));
  // INT-R4. հարցաթերթիկից՝ միայն համեմատվող տարիներին գործած անդամակցությունները. չփոխված նախորդ պայմանը և նկարագրությունը թարմացվում են
  const r4i = RULE_SEEDS.find((x) => x.id === 'INT-R4');
  st.customRules = st.customRules.map((c) => (c.id === 'INT-R4' && c.expression === 'doc.has_party_membership != decl.has_party_membership or missing(decl.party_names, party_membership.partyname) > 0 or missing(party_membership.partyname, decl.party_names) > 0' ? { ...c, expression: r4i.expression, description: r4i.description } : c));
  // INT-R8b, INT-R9b. շեմը՝ 1, օպերատորը՝ ≥ (ԿԿՀ). չփոխված նախորդ նկարագրությունը թարմացվում է
  for (const id of ['INT-R8b', 'INT-R9b']) {
    const seed = RULE_SEEDS.find((x) => x.id === id);
    st.customRules = st.customRules.map((c) => (c.id === id && /համեմատման օպերատորը SRS-ում նշված չէ/.test(c.description || '') ? { ...c, description: seed.description } : c));
  }
  // աղյուսակ.դաշտ-ի փոխարեն՝ EPD դաշտերի պարզ փոփոխականներ (doc.disciplinary_basis և այլն, COM-04). կանոններ և բարդ փոփոխականներ
  const migrated = (x) => { if (!x.expression) return x; const expression = migrateFieldRefs(x.direction, x.expression); return expression === x.expression ? x : { ...x, expression }; };
  st.customRules = st.customRules.map(migrated).map((r) => ({ ...r, title: stripSrsIds(r.title), description: stripSrsIds(r.description) }));
  st.derivedVars = (st.derivedVars || []).map(migrated);
  st.formulaOverrides = Object.fromEntries(Object.entries(st.formulaOverrides || {}).map(([k, o]) => [k, o?.expression ? { ...o, expression: migrateFieldRefs('declarations', o.expression) } : o]));
  // նախորդ տարբերակում պահված վիճակ՝ առանց ցուցադրական չկիրառվող ճշգրտման
  if (!saved.correctionsSeeded) Object.assign(st, { corrections: { ...DEMO_CORRECTIONS.corrections, ...saved.corrections }, correctionHistory: [...DEMO_CORRECTIONS.history, ...(saved.correctionHistory || [])], correctionsSeeded: true });
  // նախորդ տարբերակում պահված վիճակ՝ առանց ցուցադրական տույժերի
  if (!saved.penaltiesSeeded && !saved.penalties) st.penalties = INITIAL_STATE.penalties;
  // տույժերի գրառումներ առանց id-ի (նախորդ տարբերակ)
  if (st.penalties?.records) st.penalties = { ...st.penalties, records: st.penalties.records.map((r) => finalizeRecord(r)) };
  // համակարգային փոփոխականի միավորը՝ «ՀՀ դրամ» (նախորդ տարբերակում՝ AMD)
  const unitHy = (d) => (d?.unit === 'AMD' ? { ...d, unit: 'ՀՀ դրամ' } : d);
  st.customVariableDefs = (st.customVariableDefs || []).map(unitHy);
  st.variableDefOverrides = Object.fromEntries(Object.entries(st.variableDefOverrides || {}).map(([k, d]) => [k, unitHy(d)]));
  // ցուցադրական ՀԾՀ-ները փոխվել են (0000xxxxxx). նախորդ ՀԾՀ-ներով պահված օգտատերերը և ցուցադրական տույժերը թարմացվում են
  const oldSsn = (x) => x && !String(x).startsWith('0000');
  if ((st.users || []).some((u) => oldSsn(u.ssn))) Object.assign(st, { users: INITIAL_STATE.users, session: null, authLog: [] });
  // մեկ դեր → մի քանի դեր (NFR-07). օգտատիրոջ role-ը դառնում է roles[], նիստի role-ը՝ roles
  // ցուցադրական օգտատերերը (DEFAULT_USERS) ստանում են նոր տարբերակի դերերը, մյուսները՝ իրենց մեկ դերը
  const defaultRoles = Object.fromEntries(DEFAULT_USERS.map((u) => [u.id, u.roles]));
  st.users = (st.users || []).map(({ role, ...u }) => (u.roles ? u : { ...u, roles: defaultRoles[u.id] || (role ? [role] : []) }));
  // պահուստային մուտքի օգտանուն (NFR-05). նախորդ տարբերակում ավելացված օգտատերերինը՝ ՀԾՀ-ն
  const defaultNames = Object.fromEntries(DEFAULT_USERS.map((u) => [u.id, u.username]));
  st.users = st.users.map((u) => (u.username ? u : { ...u, username: defaultNames[u.id] || u.ssn }));
  // անունը և ազգանունը առանձին դաշտերով են, ավելացել է էլ. փոստը, ծննդյան ամսաթիվը՝ ISO
  st.users = st.users.map((u) => {
    const [firstName = '', ...last] = (u.name || '').split(' ');
    return { ...u, firstName: u.firstName ?? firstName, lastName: u.lastName ?? last.join(' '), patronymic: u.patronymic || '', email: u.email || '', birthDate: isoDate(u.birthDate) };
  });
  // մուտքի մատյան. նախորդ ուղեցույցի եղանակները (acm) → identification_type, անձի անունը և փաստաթղթի համարը չեն պահվում
  const oldMethods = { eid: 'ID_CARD_CHIP', mid: 'MOBILE_ID' };
  st.authLog = (st.authLog || []).map((x) => (x.method ? x : { at: x.at, username: null, ssn: x.ssn || null, method: oldMethods[x.acm] || x.acm || 'yesem', ok: x.ok, reason: x.reason }));
  if (!saved.roles) st.roles = saved.role ? [saved.role] : [];
  delete st.role;
  if (st.penalties?.records?.some((r) => r.id?.startsWith('PN-DEMO-') && oldSsn(r.ssn))) st.penalties = { ...st.penalties, records: [...demoPenalties(), ...st.penalties.records.filter((r) => !r.id?.startsWith('PN-DEMO-'))] };
  return st;
}

/** Կուսակցությունների գնահատման միավորները պահված արդյունքների բանալիներով (վճարող՝ «p:», հաշվետվություն՝ «r:») */
export const partyKey = (kind, id) => `${kind}:${id}`;
export function partyUnits(p) {
  return [...p.persons.map((u) => ({ ...u, id: partyKey('p', u.id) })), ...p.reports.map((u) => ({ ...u, id: partyKey('r', u.id) }))];
}
/** Կուսակցություններ՝ պահված արդյունքներով. կուսակցության ռիսկը հաշվվում է պահված վճարողներից և հաշվետվությունից (PAR-04) */
export function partiesWithStored(p, stored) {
  const persons = p.persons.map((u) => unitWithStored(u, stored[partyKey('p', u.id)]));
  const reports = p.reports.map((u) => unitWithStored(u, stored[partyKey('r', u.id)]));
  const pById = new Map(persons.map((u) => [u.id, u]));
  const rById = new Map(reports.map((u) => [u.id, u]));
  const parties = p.parties.map((pp) => {
    const reportUnit = rById.get(pp.reportUnit.id);
    const ps = pp.persons.map((x) => pById.get(x.id));
    const riskyPersons = ps.filter((x) => x.risky);
    return { ...pp, reportUnit, persons: ps, riskyPersons, stale: reportUnit.stale || ps.some((x) => x.stale), risky: PARTY_POLICY.isPartyRisky({ riskyPersons: riskyPersons.length, reportFired: reportUnit.firedCount, manual: reportUnit.manual.length }) };
  });
  return { persons, reports, parties };
}

const Ctx = createContext(null);

/** Ընդհանուր (բոլոր փաստաթղթերի վրա ազդող) կարգավորումներ. դրանց փոփոխությունից հետո ցուցադրվում է changeNotice */
const sharedOf = (s) => [s.variables, s.variableDefOverrides, s.customVariableDefs, s.ruleConfig, s.customRules, s.formulaOverrides, s.derivedVars, s.outages, s.penalties];

export function StoreProvider({ children }) {
  const [state, setState] = useState(load);
  const prevShared = useRef(sharedOf(state));
  useEffect(() => {
    try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* պահոցը հասանելի չէ */ }
  }, [state]);
  // կանոնների կամ փոփոխականների փոփոխությունը ստեղծում է ուղղության նոր տարբերակ
  const update = useCallback((fn) => setState((s) => withVersions({ ...s, ...(typeof fn === 'function' ? fn(s) : fn) }, s)), []);
  // նախնական վիճակ. մուտքը, օգտատերերը և մուտքի մատյանը պահպանվում են
  const reset = useCallback(() => {
    prevShared.current = sharedOf(INITIAL_STATE); // նախնական վիճակը փոփոխություն չի համարվում
    setState((s) => withVersions({ ...INITIAL_STATE, roles: s.roles, session: s.session, users: s.users, authLog: s.authLog }));
  }, []);
  // «Կենդանի» գնահատում (ամեն փոփոխությունից հետո). նվերներ, կուսակցություններ, բարեվարքություն և կառուցիչի փորձարկում
  const actor = actorName(state);
  const { variables, variableDefOverrides, customVariableDefs, ruleConfig, customRules, formulaOverrides, derivedVars, corrections, manualFlags, outages, penalties } = state;
  const live = useMemo(() => evaluateAll({ variables, variableDefOverrides, customVariableDefs, ruleConfig, customRules, formulaOverrides, derivedVars, corrections, manualFlags, outages, penalties }), [variables, variableDefOverrides, customVariableDefs, ruleConfig, customRules, formulaOverrides, derivedVars, corrections, manualFlags, outages, penalties]);
  // Կանոնների, փոփոխականների, տույժերի կամ արտաքին տվյալների փոփոխությունից հետո՝ ընդհանուր ծանուցում (DEC-14, PAR-06, GIF-05, INT-08).
  // պահված արդյունքները չեն փոխվում, փաստաթղթերը առանձին չեն նշվում. ճշգրտումները և ձեռքով նշումները տեղական են և գնահատվում են ավտոմատ
  const shared = sharedOf(state);
  useEffect(() => {
    const changed = shared.some((x, i) => x !== prevShared.current[i]);
    prevShared.current = shared;
    if (changed) setState((s) => ({ ...s, changeNotice: { at: new Date().toISOString() } }));
  }, shared); // eslint-disable-line react-hooks/exhaustive-deps
  // Հայտարարագրեր. ցուցադրվում է պահված արդյունքը (վերագնահատում). նոր հայտարարագրերը և տեղական գործողությունները՝ ավտոմատ
  useEffect(() => {
    const patch = autoEvaluations(live.declarations, state.declEvaluations, { at: new Date().toISOString(), by: AUTO_ACTOR, rulesVersion: rulesVersion(state, 'declarations') });
    if (Object.keys(patch).length) setState((s) => ({ ...s, declEvaluations: { ...(s.declEvaluations || {}), ...patch } }));
  }, [live, state.declEvaluations]);
  // Նվերներ. նույն սկզբունքով (NFR-10). նոր ձևաթղթերը և ձեռքով նշումները՝ ավտոմատ
  useEffect(() => {
    const patch = giftAutoEvaluations(live.gifts, state.giftEvaluations, { at: new Date().toISOString(), by: AUTO_ACTOR, rulesVersion: rulesVersion(state, 'gifts') });
    if (Object.keys(patch).length) setState((s) => ({ ...s, giftEvaluations: { ...(s.giftEvaluations || {}), ...patch } }));
  }, [live, state.giftEvaluations]);
  // Բարեվարքություն և կուսակցություններ. նույն սկզբունքով (NFR-10)
  useEffect(() => {
    const ctx = (direction) => ({ at: new Date().toISOString(), by: AUTO_ACTOR, rulesVersion: rulesVersion(state, direction) });
    const ip = unitAutoEvaluations(live.integrity, state.integrityEvaluations, ctx('integrity'));
    const pp = unitAutoEvaluations(partyUnits(live.parties), state.partyEvaluations, ctx('parties'));
    if (Object.keys(ip).length || Object.keys(pp).length) setState((s) => ({ ...s, integrityEvaluations: { ...(s.integrityEvaluations || {}), ...ip }, partyEvaluations: { ...(s.partyEvaluations || {}), ...pp } }));
  }, [live, state.integrityEvaluations, state.partyEvaluations]);
  const results = useMemo(() => ({
    ...live,
    declarations: live.declarations.map((u) => withStored(u, state.declEvaluations?.[u.id])),
    gifts: live.gifts.map((u) => giftWithStored(u, state.giftEvaluations?.[u.id])),
    integrity: live.integrity.map((u) => unitWithStored(u, state.integrityEvaluations?.[u.id])),
    parties: partiesWithStored(live.parties, state.partyEvaluations || {}),
  }), [live, state.declEvaluations, state.giftEvaluations, state.integrityEvaluations, state.partyEvaluations]);
  /** Վերագնահատում. նշված փաստաթղթերի (հայտարարագրեր կամ նվերներ) պահված արդյունքը փոխարինվում է ընթացիկ գնահատմամբ */
  const reevaluate = useCallback((ids, direction = 'declarations') => {
    const at = new Date().toISOString();
    const by = actor;
    const [key, units, snap] = {
      gifts: ['giftEvaluations', live.gifts, giftSnapshotOf],
      integrity: ['integrityEvaluations', live.integrity, unitSnapshotOf],
      parties: ['partyEvaluations', partyUnits(live.parties), unitSnapshotOf],
    }[direction] || ['declEvaluations', live.declarations, snapshotOf];
    const byId = new Map(units.map((u) => [u.id, u]));
    setState((s) => ({ ...s, [key]: { ...(s[key] || {}), ...Object.fromEntries(ids.filter((id) => byId.has(id)).map((id) => [id, snap(byId.get(id), { at, by, rulesVersion: rulesVersion(state, direction) })])) } }));
  }, [live, actor, state.ruleVersions]); // eslint-disable-line react-hooks/exhaustive-deps
  // իրավունքները՝ մուտք գործած օգտատիրոջ ընթացիկ դերերով (ադմինիստրատորի փոփոխությունը կիրառվում է անմիջապես)
  const view = useMemo(() => ({ ...state, roles: sessionRoles(state) }), [state]);
  const value = useMemo(() => ({ state: view, update, reset, results, reevaluate }), [view, update, reset, results, reevaluate]);
  return createElement(Ctx.Provider, { value }, children);
}

export const useStore = () => useContext(Ctx);

// ── Դերեր և իրավունքներ (NFR-02). դերը տրվում է ադմինիստրատորի կողմից, մուտքը՝ ԵՍ ԵՄ-ով (NFR-05…NFR-09)
export const ROLES = {
  analyst: 'Վերլուծաբան / մասնագետ',
  rules_officer: 'Կանոնների պատասխանատու',
  manager: 'Ղեկավար',
  admin: 'Ադմինիստրատոր',
};
const PERMS = {
  analyst: ['view_docs', 'conclude', 'manual_flag', 'correct', 'view_rules', 'export', 'dashboard', 'reevaluate'],
  rules_officer: ['view_docs', 'view_rules', 'edit_rules', 'edit_variables', 'external', 'dashboard', 'reevaluate'],
  manager: ['view_docs', 'dashboard', 'view_rules', 'export'],
  admin: ['users', 'external', 'view_rules'],
};
/** Իրավունքների անվանումները՝ ցուցադրման հերթականությամբ */
export const PERMISSIONS = {
  view_docs: 'Փաստաթղթերի և գնահատումների դիտում',
  conclude: 'Եզրակացություններ',
  manual_flag: 'Ձեռքով նշումներ',
  correct: 'Ճշգրտումներ',
  view_rules: 'Կանոնների և փոփոխականների դիտում',
  export: 'Արտահանում',
  edit_rules: 'Կանոնների կառավարում',
  edit_variables: 'Փոփոխականների կառավարում',
  external: 'Արտաքին համակարգեր',
  dashboard: 'Վահանակ',
  reevaluate: 'Վերագնահատում',
  users: 'Օգտատերերի կառավարում',
};
/** Իրավունքի ստուգում. roles՝ օգտատիրոջ դերերը (մեկ կամ մի քանի). իրավունքը կա, եթե այն ունի դերերից որևէ մեկը (NFR-02, NFR-07) */
export const can = (roles, perm) => [].concat(roles || []).some((role) => (PERMS[role] || []).includes(perm));
/** Դերերը՝ ցուցադրման հերթականությամբ */
export const roleOrder = (roles) => Object.keys(ROLES).filter((k) => roles.includes(k));
/** Դերերի անվանումները՝ ստորակետով */
export const roleLabels = (roles) => [].concat(roles || []).map((r) => ROLES[r] || r).join(', ');
/**
 * Մուտք գործած օգտատիրոջ դերերը՝ «Օգտատերեր» ցանկի ընթացիկ գրառումից (NFR-02, NFR-07). դերը փոխելը կամ օգտատիրոջն
 * ապաակտիվացնելը կիրառվում է անմիջապես՝ առանց նոր մուտքի. ապաակտիվ կամ ջնջված օգտատերը իրավունքներ չունի
 */
export const sessionRoles = (s) => { const u = (s.users || []).find((x) => x.id === s.session?.userId); return u?.active ? u.roles || [] : []; };
/** Ավտոմատ գնահատումների հեղինակը (նոր փաստաթղթեր, NFR-10) */
export const AUTO_ACTOR = 'Ավտոմատ';
/** Գործողություն կատարող օգտատիրոջ անունը (եզրակացություն, ուղղում, վերագնահատում և այլն) */
export const actorName = (s) => (s.users || []).find((u) => u.id === s.session?.userId)?.name || '—';

export const newId = (prefix) => `${prefix}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`.toUpperCase();
