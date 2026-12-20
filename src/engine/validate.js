/**
 * Կանոնների և բարդ փոփոխականների սահմանման ստուգում պահպանելիս (կառուցիչ)։ Սահմանման սխալները՝
 *   • շարահյուսական սխալ (օր.՝ թվի սխալ գրառում «1.2.3», չփակված փակագիծ)
 *   • անծանոթ փոփոխական կամ կանոն (unknownRefs)
 *   • ցուցակ՝ ֆունկցիայից դուրս (listMisuse)
 *   • ֆունկցիայի սխալ կանչ. արգումենտների քանակ, ցուցակի փոխարեն մեկ արժեք, թվերի փոխարեն տեքստերի ցուցակ (functionErrors)
 *   • միացված կանոնը հղվում է անջատված կանոնի
 *   • կանոնների ցիկլ rule.X-ով (cycleFrom), բարդ փոփոխականների ցիկլ (DerivedVarDialog)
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

/**
 * Ֆունկցիաների կանչերի ստուգում. արգումենտների քանակը, ցուցակ՝ որտեղ ցուցակ է պետք, թվերի ցուցակ sum/min/max/avg-ում,
 * բառերի ցուցակը՝ keywords()-ի առաջին արգումենտը։ Անծանոթ փոփոխականները այստեղ չեն նշվում (unknownRefs)։
 * Թվային են money և number ցուցակները, մյուսները՝ տեքստերի ցուցակ
 */
export function functionErrors(ast, groups) {
  const kinds = new Map(groups.flatMap((g) => g.items.map((it) => [it.tok, !it.list ? 'number' : it.listKind === 'money' || it.listKind === 'number' ? 'numbers' : 'texts'])));
  const kindOf = (n) => (n.ns === 'rule' ? 'number' : kinds.get(`${n.ns}.${n.name}`));
  const isList = (a) => a.k === 'ref' && kindOf(a) !== 'number';
  const text = (a) => (a.k === 'ref' ? a.raw : '…');
  const notList = (n, arg) => `${n.fn}()-ին անհրաժեշտ է ցուցակ (աղյուսակային փոփոխական). ${text(arg)}-ը ցուցակ չէ՝ ${n.fn}(${n.args.map(text).join(', ')})`;
  const check = (n) => {
    const { fn, args } = n;
    if (fn === 'abs') return args.length === 1 ? null : 'abs()-ը ընդունում է մեկ թիվ';
    if (fn === 'missing' || fn === 'common') {
      if (args.length !== 2) return `${fn}()-ը ընդունում է երկու ցուցակ՝ ${fn}(A, B)`;
      const bad = args.find((a) => !isList(a));
      return bad ? notList(n, bad) : null;
    }
    if (fn === 'keywords') {
      const [words, ...cols] = args;
      if (words?.k !== 'ref' || words.ns !== 'var' || kindOf(words) === 'number') return 'keywords()-ի առաջին արգումենտը բանալի բառերի ցուցակ է (var.…)';
      return !cols.length || cols.some((a) => !isList(a)) ? 'keywords()-ում բառերի ցուցակից հետո նշեք տեքստային ցուցակները (doc.…), որոնցում փնտրվում են բառերը' : null;
    }
    if (args.length !== 1) return `${fn}()-ը ընդունում է մեկ ցուցակ, օր.՝ ${fn}(doc.…)`;
    if (!isList(args[0])) return notList(n, args[0]);
    if (fn !== 'count' && kindOf(args[0]) === 'texts') return `${fn}()-ին անհրաժեշտ է թվերի ցուցակ. ${args[0].raw}-ը տեքստերի ցուցակ է՝ ${fn}(${args[0].raw}). տեքստերի ցուցակի համար՝ count(), keywords(), missing(), common()`;
    return null;
  };
  const errors = new Set();
  (function walk(n) {
    if (!n) return;
    if (n.k === 'call') { const e = check(n); if (e) errors.add(e); }
    for (const key of ['l', 'r', 'e']) walk(n[key]);
    (n.args || []).forEach(walk);
  })(ast);
  return [...errors];
}

/** Կանոնի պայմանի հղումներն այլ կանոնների (սխալ պայմանի դեպքում՝ դատարկ) */
const ruleDeps = (expression) => { try { return [...dependencies(parse(expression || '0')).rule]; } catch { return []; } };

/** Կանոններ, որոնց պայմանը կարդում է այս կանոնի արդյունքը (rule.<ID>). այդպիսի կանոնը չի ջնջվում */
export const ruleUsage = (rules, rule) => rules.filter((r) => r.direction === rule.direction && r.id !== rule.id && ruleDeps(r.expression).includes(rule.id)).map((r) => r.id);

/**
 * Ցիկլային կախվածություն rule.X-ով, որին հասնում է կանոնը. ճանապարհը՝ կանոնից մինչև առաջին կրկնվողը (օր.՝
 * ['GIF-C01', 'GIF-C02', 'GIF-C01']), ցիկլ չկա՝ null։ rules՝ [{ id, expression }]
 */
export function cycleFrom(id, rules) {
  const byId = new Map(rules.map((r) => [r.id, r]));
  const path = [];
  const done = new Set();
  const visit = (x) => {
    if (path.includes(x)) return [...path, x];
    if (done.has(x) || !byId.has(x)) return null;
    path.push(x);
    for (const d of ruleDeps(byId.get(x).expression)) { const c = visit(d); if (c) return c; }
    path.pop();
    done.add(x);
    return null;
  };
  return visit(id);
}

/** Կանոնի պայմանի սխալները՝ առանց ցիկլի ստուգման. rule՝ { id, expression, enabled }, rules՝ ուղղության կանոնները */
function conditionErrors(rule, groups, rules) {
  let ast;
  try { ast = parse(rule.expression); } catch (e) { return [e.message]; }
  const deps = dependencies(ast);
  const unknown = unknownRefs(deps, groups);
  const disabled = rule.enabled === false ? [] : [...deps.rule].filter((d) => !unknown.includes(`rule.${d}`) && rules.some((r) => r.id === d && r.enabled === false));
  return [
    unknown.length ? `Անծանոթ՝ ${unknown.join(', ')}` : null,
    disabled.length ? `Միացված կանոնը օգտագործում է անջատված կանոն՝ ${disabled.map((d) => `rule.${d}`).join(', ')}` : null,
    listMisuse(ast, groups),
    ...functionErrors(ast, groups),
  ].filter(Boolean);
}

/**
 * Կանոնի պայմանի սահմանման սխալը պահպանելիս (առաջինը). null՝ սխալ չկա։
 * groups՝ builderGroups-ի արդյունք (կանոնների խմբով), rules՝ նույն ուղղության կանոնները [{ id, expression, enabled }]
 */
export function ruleDefinitionError(expression, { groups, ruleId, rules = [], enabled = true }) {
  const draft = { id: ruleId, expression, enabled };
  const [error] = conditionErrors(draft, groups, rules);
  if (error) return error;
  const cycle = cycleFrom(ruleId, [...rules.filter((r) => r.id !== ruleId), draft]);
  if (!cycle) return null;
  return `${cycle[0] === cycle.at(-1) ? 'Կանոնն այլ կանոնների միջոցով կարդում է ինքն իրեն' : 'Կանոնը կարդում է ցիկլային կախվածությամբ կանոններ'}՝ ${cycle.join(' → ')}`;
}

/** Ուղղության բոլոր կանոնների սահմանման սխալները՝ կանոնի ID-ով */
export function directionErrors(state, direction) {
  const rules = (state.customRules || []).filter((r) => r.direction === direction);
  const errors = rules.flatMap((r) => {
    const level = direction === 'parties' ? r.level || 'person' : null;
    return conditionErrors(r, builderGroups({ direction, level, state, rules, excludeRuleId: r.id }), rules).map((e) => `${r.id}. ${e}`);
  });
  const cyclic = rules.filter((r) => cycleFrom(r.id, rules)).map((r) => r.id);
  return cyclic.length ? [...errors, `Կանոնների ցիկլային կախվածություն՝ ${cyclic.join(', ')}`] : errors;
}

/** Սխալները, որոնք ավելացնում է փոփոխությունը (նախկին սխալները չեն արգելում այլ փոփոխություններ) */
export function newErrors(before, after, direction) {
  const old = new Set(directionErrors(before, direction));
  return directionErrors(after, direction).filter((e) => !old.has(e));
}
