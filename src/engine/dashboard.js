/** Վահանակի ցուցանիշներ՝ բոլոր տարիների փաստաթղթերով */
import { variableValue } from './variables.js';
import { compareRuleIds } from './evaluator.js';

const TOP_RULES = 10;
const firedOf = (...results) => [...new Set(results.flatMap((res) => Object.values(res || {})).filter((r) => r.status === 'fired').map((r) => r.ruleId))];
const notEvaluatedOf = (...results) => results.flatMap((res) => Object.values(res || {})).filter((r) => r.status === 'not_evaluated').length;
const count = (units) => ({ risky: units.filter((u) => u.risky).length, total: units.length });

export function dashboardView(results, state) {
  const { declarations, gifts, integrity, parties: { persons, reports, parties } } = results;
  const documents = [...declarations, ...parties, ...gifts, ...integrity];
  // հաշվետվության և վճարողի կանոնների արդյունքները՝ առանձին գնահատումներ
  const evaluated = [...declarations.map((u) => (u.scopes || []).map((s) => s.results)), ...[...gifts, ...persons, ...reports, ...integrity].map((u) => [u.results])];

  // կանոնը մեկ փաստաթղթում հաշվվում է մեկ անգամ, անկախ նրանից, թե քանի հաշվարկում է աշխատել
  const fired = new Map();
  for (const res of evaluated) for (const id of firedOf(...res)) fired.set(id, (fired.get(id) || 0) + 1);
  const title = (id) => results.rules.find((r) => r.id === id)?.title || '';

  // միավորի միջակայքեր՝ վերջին տարվա շեմով
  const latest = declarations.length ? Math.max(...declarations.map((u) => u.year)) : new Date().getFullYear();
  const threshold = variableValue(state.variables || {}, 'dec_threshold', `${latest}-12-31`);
  const inRange = (test) => declarations.filter((u) => test(u.score)).length;
  const half = threshold / 2;

  return {
    directions: { declarations: count(declarations), parties: count(parties), gifts: count(gifts), integrity: count(integrity) },
    payers: count(persons),
    flagged: declarations.filter((u) => u.indicators?.length).length,
    scores: threshold === null ? null : { threshold, zero: inRange((s) => s === 0), belowHalf: inRange((s) => s > 0 && s < half), belowThreshold: inRange((s) => s >= half && s < threshold), atThreshold: inRange((s) => s >= threshold) },
    years: [...new Set(documents.map((u) => u.year))].sort().map((year) => ({ year, ...count(documents.filter((u) => u.year === year)) })),
    topRules: [...fired].sort((a, b) => b[1] - a[1] || compareRuleIds(a[0], b[0])).slice(0, TOP_RULES).map(([id, n]) => ({ id, title: title(id), fired: n })),
    notEvaluated: evaluated.reduce((n, res) => n + notEvaluatedOf(...res), 0),
  };
}
