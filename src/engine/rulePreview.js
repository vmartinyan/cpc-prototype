/**
 * Կանոնի նախադիտում պահված փաստաթղթի վրա՝ ընթացիկ կանոններով և փոփոխականներով, առանց պահպանելու։ Խմբագրվող կանոնը
 * փոխարինում է նույն ID-ով կանոնին և գնահատվում է որպես միացված
 */
import { evaluateAll } from './evaluator.js';
import { METRICS } from './metrics.js';

const LIMIT = 20;
const nameOf = (p) => (p ? `${p.firstname} ${p.lastname}` : null);
const giverOf = (g) => g.giverlegalentityname || g.givername;
const unitsOf = (results, direction, level) => {
  if (direction === 'parties') return level === 'report' ? results.parties.reports : results.parties.persons;
  // «Հայտարարագիր չկա (տույժ)» և չներկայացված հայտարարագրերը բովանդակային կանոններով չեն գնահատվում
  return direction === 'declarations' ? results.declarations.filter((u) => !u.statusOnly) : results[direction];
};
/** Որոնման տեքստը և ցանկում երևացող անվանումը */
const DESCRIBE = {
  declarations: (u) => ({ text: [nameOf(u.profile), u.profile?.ssn, u.code], label: [u.code, nameOf(u.profile), u.year] }),
  gifts: (u) => ({ text: [nameOf(u.recipient), u.recipient?.ssn, giverOf(u.gift), u.gift.description, u.code], label: [u.code, nameOf(u.recipient), u.gift.description, u.year] }),
  integrity: (u) => ({ text: [nameOf(u.profile), u.profile?.ssn, u.code], label: [u.code, nameOf(u.profile), u.year] }),
  report: (u) => ({ text: [u.party?.name, u.code], label: [u.code, u.party?.name, u.year] }),
  person: (u) => ({ text: [...u.names, u.identifier], label: [u.names.join(' / '), u.identifier, u.year] }),
};

/** Փաստաթղթերի որոնում տեքստով (առնվազն 2 նիշ). [{ id, label }] */
export function findDocuments(results, direction, level, search) {
  const q = search.trim().toLocaleLowerCase('hy');
  if (q.length < 2) return [];
  const describe = DESCRIBE[direction === 'parties' ? level : direction];
  return unitsOf(results, direction, level)
    .map((u) => ({ id: u.id, year: u.year, ...describe(u) }))
    .filter((d) => d.text.filter(Boolean).join(' ').toLocaleLowerCase('hy').includes(q))
    .sort((a, b) => b.year - a.year)
    .slice(0, LIMIT)
    .map((d) => ({ id: d.id, label: d.label.filter(Boolean).join(' · ') }));
}

const SCOPE_LABEL = { gifts: 'Նվերի ձևաթուղթ', integrity: 'Բարեվարքության հարցաթերթիկ' };

/** Կանոնի արդյունքը ընտրված փաստաթղթի վրա՝ ըստ հաշվարկների. [{ key, label, result }] */
export function previewRule(state, { direction, level, id, title, expression, unitId }) {
  const old = (state.customRules || []).find((r) => r.id === id);
  const draft = { ...old, id, kind: 'expression', direction, level: level || undefined, title: title.trim() || id, expression, enabled: true };
  const results = evaluateAll({ ...state, customRules: [...(state.customRules || []).filter((r) => r.id !== id), draft] });
  const unit = unitsOf(results, direction, level).find((u) => u.id === unitId);
  if (!unit) return [];
  if (direction === 'declarations') return unit.scopes.map((s) => ({ key: s.key, label: s.label, result: s.results[id] }));
  return [{ key: direction, label: SCOPE_LABEL[direction] || METRICS.parties.levels[level], result: unit.results[id] }];
}
