/**
 * Կանոնների և բարդ փոփոխականների սահմանման ստուգում պահպանելիս (կառուցիչ)։ Սահմանման սխալները՝
 *   • շարահյուսական սխալ (օր.՝ թվի սխալ գրառում «1.2.3», չփակված փակագիծ)
 *   • անծանոթ փոփոխական կամ կանոն (unknownRefs)
 *   • ցուցակ՝ ֆունկցիայից դուրս (listMisuse)
 *   • տեքստ թվաբանության մեջ. sum/min/max/avg/abs տեքստային կամ դասակարգչի ցուցակի վրա (textArithmetic)
 *   • կանոնների ցիկլ rule.X-ով (ruleCycle), բարդ փոփոխականների ցիկլ (DerivedVarDialog)
 * Սահմանման սխալով կանոնը չի պահպանվում։ Եթե այդպիսի սխալ այնուամենայնիվ հանդիպում է գնահատման ժամանակ, կանոնի
 * արդյունքը «Գնահատման սխալ» է (ոչ թե «Չի գնահատվել»), և սխալը գրանցվում է մատյանում (console)
 */
import { METRICS } from './metrics.js';
import { effectiveFormulas } from './annualExpense.js';
import { allVariableDefs, variableAppliesTo, variableValue } from './variables.js';
import { parse, dependencies } from './expression.js';
import { fmtWithUnit } from '../format.js';

// ───────────────────────── փոփոխականների խմբեր

/**
 * Կառուցիչի փոփոխականների խմբեր տվյալ ուղղության (և կուսակցությունների դեպքում՝ մակարդակի) համար։
 * derived՝ մասնագետի սահմանած բարդ փոփոխականներ. rules՝ այլ կանոններ (null՝ առանց կանոնների խմբի)
 */
export function builderGroups({ direction, level, state, rules = null, excludeRuleId, excludeDerivedKey }) {
  const M = METRICS[direction];
  const lvl = (m) => !level || !m.level || m.level === level;
  const today = new Date().toISOString().slice(0, 10);
  const formulas = effectiveFormulas(state);
  const derived = (state.derivedVars || []).filter((d) => d.direction === direction && d.key !== excludeDerivedKey && lvl(d));
  const groups = [
    { key: 'simple', short: 'Պարզ', title: '(1ա) Պարզ փոփոխականներ՝ փաստաթղթի մեկ դաշտ (մեկ արժեք)', items: M.doc.filter(lvl).filter((m) => m.kind === 'simple' && !m.listKind).map((m) => ({ tok: `doc.${m.key}`, label: m.label, sub: m.source, note: m.note })) },
    { key: 'table', short: 'Աղյուսակային', title: '(1բ) Աղյուսակային փոփոխականներ՝ բազմատող բաժնի (աղյուսակի) դաշտ, բոլոր տողերի արժեքների ցուցակ. օգտագործվում են ֆունկցիաներում՝ count(), keywords(), missing(), common(), թվային ցուցակի համար՝ sum(), min(), max(), avg()', items: M.doc.filter(lvl).filter((m) => m.kind === 'simple' && m.listKind).map((m) => ({ tok: `doc.${m.key}`, label: m.label, sub: m.source, list: true, listKind: m.listKind, hint: `ցուցակ՝ ${LIST_KIND_HY[m.listKind]}` })) },
    { key: 'complex', short: 'Բարդ', title: '(1գ) Բարդ փոփոխականներ՝ հաշվարկվում են փաստաթղթի (փաստաթղթերի) տարբեր դաշտերից', items: [
      ...M.doc.filter(lvl).filter((m) => m.kind !== 'simple').map((m) => ({ tok: `doc.${m.key}`, label: m.label, sub: m.editableFormula ? `= ${formulas[m.key]}` : null, note: m.note, list: m.type === 'list', hint: m.type === 'list' ? 'ցուցակ' : undefined })),
      ...derived.map((d) => ({ tok: `doc.${d.key}`, label: d.label, sub: `= ${d.expression}`, derived: d })),
    ] },
    ...(M.decl?.length ? [{ key: 'decl', short: 'Հայտարարագրեր', title: direction === 'integrity' ? '(2ա) Թեկնածուի նախորդ տարիների հայտարարագրեր (decl.*)' : '(2ա) Ստացողի հայտարարագրեր (decl.*)', items: M.decl.map((m) => ({ tok: `decl.${m.key}`, label: m.label, note: m.note, color: 'info', list: m.type === 'list', hint: m.type === 'list' ? 'ցուցակ' : undefined })) }] : []),
    { key: 'ext', short: 'Արտաքին', title: '(2) Արտաքին տվյալներ (պետական շտեմարաններ, արտաքին ֆայլեր)', items: M.ext.filter(lvl).map((m) => ({ tok: `ext.${m.key}`, label: m.label, color: 'info', note: m.note, list: m.type === 'list', hint: m.type === 'list' ? 'ցուցակ' : undefined })) },
    { key: 'var', short: 'Համակարգային', title: '(3) Համակարգային փոփոխականներ (բաժին 9). արժեքը՝ այսօրվա դրությամբ', items: allVariableDefs(state).filter((v) => (v.type === 'number' || v.type === 'list') && variableAppliesTo(v, direction)).map((v) => {
      const val = variableValue(state.variables || {}, v.key, today);
      return { tok: `var.${v.key}`, label: v.label, note: v.note, color: 'secondary', list: v.type === 'list', hint: val == null ? 'սահմանված չէ' : v.type === 'list' ? `ցուցակ՝ ${val.length} բառ (keywords()-ի համար)` : fmtWithUnit(Number(val), v.unit) };
    }) },
  ];
  if (rules) groups.push({ key: 'rule', short: 'Կանոններ', title: '(4) Այլ կանոնների արդյունքներ. ճիշտ է, եթե կանոնն աշխատել է', items: rules.filter((r) => r.direction === direction && r.id !== excludeRuleId && (!level || (r.level || 'person') === level)).map((r) => ({ tok: `rule.${r.id}`, label: r.title, color: 'error' })) });
  return groups;
}

const LIST_KIND_HY = { text: 'տեքստ', money: 'ՀՀ դրամ', number: 'թիվ', classifier: 'դասակարգիչ' };

/**
 * Ցուցակ տեսակի փոփոխականներ (բազմատող բաժնի դաշտ, տեքստերի ցուցակ), որոնք օգտագործված են ֆունկցիայից դուրս.
 * ցուցակը թվի է վերածվում sum(), count(), min(), max(), avg(), keywords(), missing(), common() ֆունկցիաներով
 */
export function listMisuse(ast, groups) {
  const lists = new Set(groups.flatMap((g) => g.items.filter((it) => it.list).map((it) => it.tok)));
  const bad = new Set();
  (function walk(n, inFn) {
    if (!n) return;
    if (n.k === 'ref' && !inFn && lists.has(`${n.ns}.${n.name}`)) bad.add(n.raw);
    for (const key of ['l', 'r', 'e']) walk(n[key], false);
    (n.args || []).forEach((a) => walk(a, n.fn !== 'abs'));
  })(ast);
  return bad.size ? `Ցուցակը (${[...bad].join(', ')}) կարելի է օգտագործել միայն ֆունկցիայի մեջ՝ sum(), count(), min(), max(), avg(), keywords(), missing(), common()` : null;
}

/** Արտահայտության մեջ անծանոթ բաղադրիչներ (ըստ խմբերի) */
export function unknownRefs(deps, groups) {
  const known = new Set(groups.flatMap((g) => g.items.map((it) => it.tok)));
  const out = [];
  for (const ns of ['doc', 'ext', 'var', 'rule', 'decl']) for (const d of deps[ns]) if (!known.has(`${ns}.${d}`)) out.push(`${ns}.${d}`);
  return out;
}

const NUMERIC_FNS = new Set(['sum', 'min', 'max', 'avg', 'abs']);
/** Տեքստային ցուցակ (տեքստ, դասակարգիչ, անուններ, պաշտոններ. թվային են միայն money/number ցուցակները) թվային ֆունկցիայում (sum, min, max, avg, abs). count/keywords/missing/common-ում՝ թույլատրված */
export function textArithmetic(ast, groups) {
  const textLists = new Set(groups.flatMap((g) => g.items.filter((it) => it.list && it.listKind !== 'money' && it.listKind !== 'number').map((it) => it.tok)));
  const bad = new Set();
  (function walk(n) {
    if (!n) return;
    if (n.k === 'call' && NUMERIC_FNS.has(n.fn)) for (const a of n.args) if (a.k === 'ref' && textLists.has(`${a.ns}.${a.name}`)) bad.add(`${n.fn}(${a.raw})`);
    for (const key of ['l', 'r', 'e']) walk(n[key]);
    (n.args || []).forEach(walk);
  })(ast);
  return bad.size ? `Տեքստը թվաբանության մեջ՝ ${[...bad].join(', ')}. տեքստային ցուցակի համար օգտագործեք count(), keywords(), missing() կամ common()` : null;
}

/**
 * Կանոնների ցիկլ. ruleId կանոնի պայմանը (deps.rule) անուղղակիորեն հղվում է հենց իրեն։
 * rules՝ [{ id, expression }]. վերադարձնում է ցիկլի ճանապարհը (օր.՝ ['GIF-C01', 'GIF-C02', 'GIF-C01']) կամ null
 */
export function ruleCycle(ruleId, ruleDeps, rules) {
  const byId = new Map(rules.map((r) => [r.id, r]));
  const depsOf = (id) => { try { return [...dependencies(parse(byId.get(id)?.expression || '0')).rule]; } catch { return []; } };
  const seen = new Set();
  const dfs = (id, path) => {
    if (id === ruleId) return [...path, id];
    if (seen.has(id)) return null;
    seen.add(id);
    for (const d of depsOf(id)) { const p = dfs(d, [...path, id]); if (p) return p; }
    return null;
  };
  for (const d of ruleDeps) { const p = dfs(d, [ruleId]); if (p) return p; }
  return null;
}

/**
 * Կանոնի պայմանի բոլոր սահմանման սխալները պահպանելիս. null՝ սխալ չկա։
 * groups՝ builderGroups-ի արդյունք (կանոնների խմբով), rules՝ նույն ուղղության կանոնները [{ id, expression }]
 */
export function ruleDefinitionError(expression, { groups, ruleId, rules = [] }) {
  let ast;
  try { ast = parse(expression); } catch (e) { return e.message; }
  const deps = dependencies(ast);
  const unknown = unknownRefs(deps, groups);
  if (unknown.length) return `Անծանոթ՝ ${unknown.join(', ')}`;
  const misuse = listMisuse(ast, groups) || textArithmetic(ast, groups);
  if (misuse) return misuse;
  const cycle = ruleCycle(ruleId, deps.rule, rules);
  if (cycle) return `Կանոնների ցիկլ՝ ${cycle.join(' → ')}`;
  return null;
}
