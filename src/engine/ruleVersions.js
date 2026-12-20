/**
 * Կանոնների տարբերակներ և գրադարան՝ ըստ ուղղության։ Ուղղության կանոնների, քաշերի կամ փոփոխականների յուրաքանչյուր
 * պահպանված փոփոխություն ստեղծում է նոր տարբերակ. գնահատման հետ պահվում է տարբերակի համարը (evaluations.js)։
 * Գրադարանը բոլոր տարբերակների կանոններն են, նաև հեռացվածները։
 * state.ruleVersions = { <ուղղություն>: { version, library: [{ id, title, description, expression, level, lastVersion }] } }
 */
import { DIRECTIONS } from '../rules/common.js';
import { compareRuleIds } from './evaluator.js';
import { allVariableDefs, variableAppliesTo } from './variables.js';

const FIELDS = ['customRules', 'ruleConfig', 'derivedVars', 'formulaOverrides', 'variables', 'variableDefOverrides', 'customVariableDefs'];
const rulesOf = (state, direction) => (state.customRules || []).filter((r) => r.direction === direction);

/** Այն, ինչով գնահատվում են ուղղության փաստաթղթերը */
function configOf(state, direction) {
  const isDecl = direction === 'declarations';
  return JSON.stringify([
    rulesOf(state, direction).map((r) => [r.id, r.title, r.description || '', r.expression, r.enabled ?? true, r.level ?? null, isDecl ? Number(r.weight) || 0 : null]).sort((a, b) => compareRuleIds(a[0], b[0])),
    (state.derivedVars || []).filter((d) => d.direction === direction),
    allVariableDefs(state).filter((v) => variableAppliesTo(v, direction)).map((v) => [v, state.variables?.[v.key] ?? null]),
    isDecl ? [state.formulaOverrides || {}, state.ruleConfig || {}] : null,
  ]);
}

const sameRule = (a, r) => a.id === r.id && a.title === r.title && a.description === (r.description || '') && a.expression === r.expression && a.level === (r.level ?? null);

/** Գրադարանը՝ նոր տարբերակի կանոններով լրացված */
function addToLibrary(library, rules, version) {
  const out = library.map((x) => (rules.some((r) => sameRule(x, r)) ? { ...x, lastVersion: version } : x));
  for (const r of rules) if (!library.some((x) => sameRule(x, r))) out.push({ id: r.id, title: r.title, description: r.description || '', expression: r.expression, level: r.level ?? null, lastVersion: version });
  return out;
}

/**
 * Վիճակը՝ տարբերակներով. before-ից տարբերվող ուղղությունները ստանում են նոր տարբերակ, տարբերակ չունեցողները՝ առաջինը
 */
export function withVersions(state, before = null) {
  const have = state.ruleVersions || {};
  const touched = before && FIELDS.some((f) => state[f] !== before[f]);
  const changed = Object.keys(DIRECTIONS).filter((d) => !have[d] || (touched && configOf(state, d) !== configOf(before, d)));
  if (!changed.length) return state;
  const next = { ...have };
  for (const d of changed) {
    const version = (have[d]?.version || 0) + 1;
    next[d] = { version, library: addToLibrary(have[d]?.library || [], rulesOf(state, d), version) };
  }
  return { ...state, ruleVersions: next };
}

/** Կանոնների ընթացիկ տարբերակի համարը */
export const rulesVersion = (state, direction) => state.ruleVersions?.[direction]?.version;

/** Ուղղության գրադարանը. նույն կանոնի տարբեր տարբերակները առանձին տողեր են, նորից հին. inForce՝ այս ID-ով կանոն կա */
export function libraryRules(state, direction) {
  const current = new Set(rulesOf(state, direction).map((r) => r.id));
  return [...(state.ruleVersions?.[direction]?.library || [])]
    .sort((a, b) => compareRuleIds(a.id, b.id) || b.lastVersion - a.lastVersion)
    .map((r) => ({ ...r, inForce: current.has(r.id) }));
}

/**
 * Կանոնի կրկնօրինակը՝ նոր կանոնի սկզբնական տվյալներ. գործող կանոնինը՝ «<ID>-K<n>» և «… (կրկնօրինակ n)», հեռացվածինը
 * (գրադարանից)՝ իր ID-ն և անվանումը
 */
export function copyOf(rule, rules) {
  const taken = (id) => rules.some((r) => r.id.toUpperCase() === id.toUpperCase());
  const base = { source: rule.id, description: rule.description || '', expression: rule.expression, level: rule.level ?? null };
  if (!taken(rule.id)) return { ...base, id: rule.id, title: rule.title };
  let n = 1;
  while (taken(`${rule.id}-K${n}`)) n++;
  return { ...base, id: `${rule.id}-K${n}`, title: `${rule.title} (կրկնօրինակ ${n})` };
}

const PREFIX = { declarations: 'DEC', parties: 'PAR', gifts: 'GIF', integrity: 'INT' };
/** Նոր կանոնի առաջարկվող ID */
export function newRuleId(direction, rules) {
  const prefix = `${PREFIX[direction]}-C`;
  let n = rules.filter((r) => r.id.startsWith(prefix)).length + 1;
  const id = () => `${prefix}${String(n).padStart(2, '0')}`;
  while (rules.some((r) => r.id === id())) n++;
  return id();
}
