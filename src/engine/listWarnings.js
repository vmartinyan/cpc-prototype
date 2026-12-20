/**
 * Ցանկի նախազգուշացումներ. ուղղության միացված կանոններ, որոնք կառուցված ձևով չեն կարող աշխատել.
 *   unvalued՝ համակարգային փոփոխականներ, որոնք ոչ մի արժեք չունեն, և դրանք օգտագործող կանոնները
 *   penaltyRules՝ տույժերն օգտագործող կանոնները, երբ տույժեր մուտքագրված չեն (միայն հայտարարագրեր)
 * Կանոնը փոփոխականն օգտագործում է ուղղակի, բարդ փոփոխականով կամ այլ կանոնով
 */
import { allVariableDefs } from './variables.js';
import { effectiveFormulas } from './annualExpense.js';
import { dependencies, parse } from './expression.js';
import { compareRuleIds } from './evaluator.js';
import { METRICS } from './metrics.js';

const depsOf = (expression) => { try { return dependencies(parse(expression)); } catch { return dependencies(null); } };

/** Ուղղության կանոնները և բարդ փոփոխականները՝ իրենց կախվածություններով */
function usersOf(state, direction) {
  const formulas = direction === 'declarations' ? Object.entries(effectiveFormulas(state)).map(([key, expression]) => ({ key, expression })) : [];
  return [
    ...(state.customRules || []).filter((r) => r.direction === direction).map((r) => ({ ns: 'rule', name: r.id, enabled: r.enabled ?? true, deps: depsOf(r.expression) })),
    ...[...formulas, ...(state.derivedVars || []).filter((d) => d.direction === direction)].map((d) => ({ ns: 'doc', name: d.key, deps: depsOf(d.expression) })),
  ];
}

/** Միացված կանոններ, որոնց արդյունքը կախված է նշված հղումներից ([ns, name]) */
function affectedRules(users, refs) {
  const reached = [...refs];
  const hit = new Set();
  for (let added = true; added;) {
    added = false;
    for (const u of users) {
      if (hit.has(u) || !reached.some(([ns, name]) => u.deps[ns].has(name))) continue;
      hit.add(u);
      reached.push([u.ns, u.name]);
      added = true;
    }
  }
  return [...hit].filter((u) => u.ns === 'rule' && u.enabled).map((u) => u.name).sort(compareRuleIds);
}

export function listWarnings(state, direction) {
  const users = usersOf(state, direction);
  const unvalued = allVariableDefs(state)
    .filter((d) => !(state.variables?.[d.key] ?? d.history ?? []).length)
    .sort((a, b) => (a.key < b.key ? -1 : 1))
    .map((d) => ({ key: d.key, label: d.label, rules: affectedRules(users, [['var', d.key]]) }))
    .filter((v) => v.rules.length);
  const penaltyRules = direction === 'declarations' && !state.penalties?.records?.length
    ? affectedRules(users, METRICS.declarations.ext.filter((m) => m.key.startsWith('penalty_')).map((m) => ['ext', m.key]))
    : [];
  return { unvalued, penaltyRules };
}

/** «DEC-R3 կանոնը չի աշխատում» / «DEC-R3, DEC-R4 կանոնները չեն աշխատում» */
export const penaltyRulesText = (rules) =>
  `Տույժերի տվյալները մուտքագրված չեն, ուստի տույժերի քանակը 0 է, և ${rules.join(', ')} ${rules.length > 1 ? 'կանոնները չեն' : 'կանոնը չի'} աշխատում։`;
