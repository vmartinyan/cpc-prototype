/**
 * Կանոնների, փոփոխականների, տույժերի և արտաքին աղբյուրների փոփոխություններ, որոնք կարող են ազդել արդեն գնահատված
 * փաստաթղթերի վրա (DEC-14, PAR-06, GIF-05, INT-08). state.configChanges = [{ id, direction, at, by, summary, rules }]՝ նորից հին,
 * rules՝ կանոններ, որոնց արդյունքը կարող է փոխվել։ Ցուցադրվում են ուղղության ցանկի էջում, մինչև նշվեն որպես կատարված
 */
import { DIRECTIONS } from '../rules/common.js';
import { compareRuleIds, manualMaxWeight } from './evaluator.js';
import { parse, dependencies } from './expression.js';
import { ENGINE_USAGE, allVariableDefs, varDirections } from './variables.js';
import { effectiveFormulas, DEFAULT_FORMULAS } from './annualExpense.js';
import { METRICS } from './metrics.js';
import { fmtNumber } from '../format.js';

const FIELDS = ['customRules', 'ruleConfig', 'derivedVars', 'formulaOverrides', 'variables', 'penalties', 'outages'];
const json = JSON.stringify;
const enabled = (r) => !!r && (r.enabled ?? true);

const depsCache = new Map();
function depsOf(expression) {
  if (!depsCache.has(expression)) {
    let refs = [];
    try { const d = dependencies(parse(expression || '')); refs = ['doc', 'ext', 'decl', 'var', 'rule'].flatMap((ns) => [...(d[ns] || [])].map((k) => `${ns}.${k}`)); } catch { /* սխալ արտահայտություն՝ առանց կախվածությունների */ }
    depsCache.set(expression, refs);
  }
  return depsCache.get(expression);
}

/** Ուղղության միացված կանոնները, որոնք ուղղակի կամ այլ կանոնների և բարդ փոփոխականների միջոցով կախված են refs-ից */
export function affectedRules(state, direction, refs) {
  const users = [
    ...(state.customRules || []).filter((r) => r.direction === direction).map((r) => ({ ref: `rule.${r.id}`, id: enabled(r) ? r.id : null, expression: r.expression })),
    ...(state.derivedVars || []).filter((d) => d.direction === direction).map((d) => ({ ref: `doc.${d.key}`, expression: d.expression })),
    ...(direction === 'declarations' ? Object.entries(effectiveFormulas(state)).map(([k, expression]) => ({ ref: `doc.${k}`, expression })) : []),
  ];
  const reached = new Set(refs);
  for (let size = -1; size !== reached.size;) {
    size = reached.size;
    for (const u of users) if (depsOf(u.expression).some((x) => reached.has(x))) reached.add(u.ref);
  }
  return users.filter((u) => u.id && reached.has(u.ref) && depsOf(u.expression).some((x) => reached.has(x))).map((u) => u.id).sort(compareRuleIds);
}

const unique = (ids) => [...new Set(ids)].sort(compareRuleIds);

function ruleChanges(before, after, direction) {
  const of = (s) => new Map((s.customRules || []).filter((r) => r.direction === direction).map((r) => [r.id, r]));
  const [a, b] = [of(before), of(after)];
  const isDecl = direction === 'declarations';
  const content = (r) => json([r.title, r.description || '', r.expression, enabled(r), r.level ?? null]);
  const changed = [...new Set([...a.keys(), ...b.keys()])].filter((id) => !a.has(id) || !b.has(id) || content(a.get(id)) !== content(b.get(id)));
  const weights = isDecl ? [...b.values()].filter((r) => enabled(r) && a.has(r.id) && (Number(a.get(r.id).weight) || 0) !== (Number(r.weight) || 0)).map((r) => r.id) : [];
  const weightsChanged = weights.length > 0 || (isDecl && manualMaxWeight(before) !== manualMaxWeight(after));
  const rules = [...weights];
  for (const id of changed) {
    const [x, y] = [a.get(id), b.get(id)];
    if (!enabled(x) && !enabled(y)) continue;
    if (x && y && enabled(x) === enabled(y) && x.expression === y.expression) continue;
    rules.push(id, ...affectedRules(before, direction, [`rule.${id}`]));
  }
  if (!rules.length && !weightsChanged) return [];
  const [id] = changed;
  const summary = !changed.length ? 'Քաշերի բաշխում'
    : changed.length > 1 ? `Կանոնների ներմուծում (${changed.length})`
      : !a.has(id) ? `${id}. նոր կանոն`
        : !b.has(id) ? `${id}. ջնջվել է`
          : enabled(a.get(id)) !== enabled(b.get(id)) ? `${id}. ${enabled(b.get(id)) ? 'միացվել' : 'անջատվել'} է`
            : `${id}. կանոնը փոխվել է`;
  return [{ direction, summary, rules: unique(rules) }];
}

function variableChanges(before, after) {
  const keys = [...new Set([...Object.keys(before.variables || {}), ...Object.keys(after.variables || {})])];
  const defs = new Map(allVariableDefs(after).map((d) => [d.key, d]));
  return keys.filter((k) => defs.has(k) && json(before.variables?.[k]) !== json(after.variables?.[k])).flatMap((key) => {
    const byDirection = varDirections(defs.get(key)).map((direction) => [direction, affectedRules(after, direction, [`var.${key}`])]);
    const rules = unique(byDirection.flatMap(([, ids]) => ids));
    return byDirection.filter(([direction, ids]) => ids.length || ENGINE_USAGE[key]?.direction === direction)
      .map(([direction]) => ({ direction, summary: `var.${key}. արժեքները փոխվել են`, rules }));
  });
}

function formulaChanges(before, after) {
  const out = [];
  const [f, g] = [effectiveFormulas(before), effectiveFormulas(after)];
  for (const k of Object.keys(DEFAULT_FORMULAS)) if (f[k] !== g[k]) out.push({ direction: 'declarations', summary: `doc.${k}. բանաձևը փոխվել է`, rules: affectedRules(after, 'declarations', [`doc.${k}`]) });
  for (const d of after.derivedVars || []) {
    const old = (before.derivedVars || []).find((x) => x.key === d.key && x.direction === d.direction);
    const rules = old && old.expression !== d.expression ? affectedRules(after, d.direction, [`doc.${d.key}`]) : [];
    if (rules.length) out.push({ direction: d.direction, summary: `doc.${d.key}. բանաձևը փոխվել է`, rules });
  }
  return out;
}

const describePenalty = (r) => [r.vivNumber && `ՎԻՎ Ա ${r.vivNumber}`, [r.firstName, r.lastName].filter(Boolean).join(' '), r.year].filter(Boolean).join(', ');

function penaltyChanges(before, after) {
  const [a, b] = [before, after].map((s) => s.penalties || { records: [], imports: [] });
  if (a === b || json(a.records) === json(b.records)) return [];
  const direction = 'declarations';
  const rules = affectedRules(after, direction, METRICS[direction].ext.filter((m) => m.service === 'penalties').map((m) => `ext.${m.key}`));
  if (!rules.length) return [];
  const ids = (list) => new Set(list.map((r) => r.id));
  const [was, is] = [ids(a.records), ids(b.records)];
  const added = b.records.filter((r) => !was.has(r.id));
  const removed = a.records.filter((r) => !is.has(r.id));
  const edited = b.records.filter((r) => was.has(r.id) && json(a.records.find((x) => x.id === r.id)) !== json(r));
  const file = (b.imports?.length || 0) > (a.imports?.length || 0) ? b.imports[b.imports.length - 1] : null;
  const summary = file ? `Տույժեր. ներմուծվել է «${file.fileName}» (${fmtNumber(added.length)} գրառում${a.records.length && removed.length === a.records.length ? ', փոխարինել է բոլորը' : ''})`
    : removed.length && !b.records.length ? `Տույժեր. հեռացվել են բոլոր գրառումները (${fmtNumber(removed.length)})`
      : removed.length ? `Տույժեր. հեռացվել է գրառում (${describePenalty(removed[0])})`
        : edited.length ? `Տույժեր. փոխվել է գրառում (${describePenalty(edited[0])})`
          : `Տույժեր. ավելացվել է գրառում (${describePenalty(added[0])})`;
  return [{ direction, summary, rules }];
}

/** Արտաքին աղբյուրի մոդելավորված անհասանելիություն */
function outageChanges(before, after) {
  const services = [...new Set([...Object.keys(before.outages || {}), ...Object.keys(after.outages || {})])].filter((k) => !!before.outages?.[k] !== !!after.outages?.[k]);
  if (!services.length) return [];
  return Object.keys(DIRECTIONS).map((direction) => ({
    direction,
    summary: `Արտաքին տվյալներ. աղբյուրը ${services.some((k) => after.outages?.[k]) ? 'անհասանելի է' : 'կրկին հասանելի է'}`,
    rules: affectedRules(after, direction, METRICS[direction].ext.filter((m) => services.includes(m.service)).map((m) => `ext.${m.key}`)),
  })).filter((c) => c.rules.length);
}

/** Երկու վիճակի տարբերությունը՝ ծանուցվող փոփոխություններով */
export function changesBetween(before, after) {
  if (!FIELDS.some((f) => before[f] !== after[f])) return [];
  return [
    ...Object.keys(DIRECTIONS).flatMap((d) => ruleChanges(before, after, d)),
    ...variableChanges(before, after), ...formulaChanges(before, after), ...penaltyChanges(before, after), ...outageChanges(before, after),
  ];
}

/** Վիճակը՝ նոր փոփոխությունների ծանուցումներով */
export function withConfigChanges(state, before, { at, by }) {
  const found = changesBetween(before, state);
  if (!found.length) return state;
  const list = state.configChanges || [];
  const next = Math.max(0, ...list.map((c) => c.id)) + 1;
  return { ...state, configChanges: [...found.map((c, i) => ({ id: next + i, at, by, ...c })), ...list] };
}

/** Ուղղության փոփոխությունները նշված են որպես կատարված */
export const closeConfigChanges = (direction) => (s) => ({ configChanges: (s.configChanges || []).filter((c) => c.direction !== direction) });
