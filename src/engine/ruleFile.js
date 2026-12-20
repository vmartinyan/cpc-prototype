/**
 * Ուղղության կանոնների ֆայլ (ձևաչափ՝ cpc-rules/1). արտահանում և ներմուծում.
 *   { format, direction, rules: [{ id, title, description, expression, enabled, weight (միայն հայտարարագրեր),
 *   level (միայն կուսակցություններ՝ person | report) }] }
 * Ձեռքով նշման առավելագույն քաշը ֆայլում չկա։ Ներմուծելիս ստուգվում են բոլոր կանոնները. եթե որևէ մեկը սխալ է, ոչինչ չի
 * ներմուծվում։ Նույն ID-ով կանոնը փոխարինվում է, ֆայլում չնշվածները մնում են անփոփոխ
 */
import { DIRECTIONS } from '../rules/common.js';
import { compareRuleIds, manualMaxWeight, WEIGHT_TOTAL } from './evaluator.js';
import { parse } from './expression.js';
import { newErrors, ruleUsage } from './validate.js';

export const RULES_FORMAT = 'cpc-rules/1';
const HAS_PROBLEMS = 'Ֆայլում կան կանոններ, որոնք հնարավոր չէ ներմուծել. ոչինչ չի ներմուծվել։';
const DIRECTION_NAMES = { ...DIRECTIONS, integrity: 'Բարեվարքության հարցաթերթիկներ' };
const LEVELS = ['person', 'report'];

export const rulesFileName = (direction) => `cpc-rules-${direction}.json`;

/** Ուղղության կանոնները ֆայլի կառուցվածքով՝ ըստ ID-ի հերթականության */
export function rulesFileContent(direction, rules) {
  return {
    format: RULES_FORMAT,
    direction,
    rules: rules.filter((r) => r.direction === direction).sort((a, b) => compareRuleIds(a.id, b.id)).map((r) => ({
      id: r.id, title: r.title, description: r.description || '', expression: r.expression, enabled: r.enabled ?? true,
      ...(direction === 'declarations' ? { weight: Number(r.weight) || 0 } : {}),
      ...(direction === 'parties' ? { level: r.level || 'person' } : {}),
    })),
  };
}

export const writeRulesFile = (direction, rules) => `${JSON.stringify(rulesFileContent(direction, rules), null, 2)}\n`;

const text = (x) => (typeof x === 'string' ? x.trim() : null);

/** Ֆայլի մեկ կանոն. վերադարձնում է սխալի տեքստ կամ { rule } (weight և level՝ undefined, եթե նշված չեն) */
function readRule(o, direction, seen) {
  if (!o || typeof o !== 'object' || Array.isArray(o)) return 'կանոն չէ';
  const id = text(o.id);
  if (!id || id.length > 40 || !/^[A-Za-z][A-Za-z0-9]*(-[A-Za-z0-9]+)*$/.test(id)) return 'ID-ն պետք է լինի լատինատառեր և թվանշաններ՝ խմբերով, «-»-ով միացված, սկսվի տառով, առավելագույնը 40 նիշ';
  if (seen.has(id.toUpperCase())) return 'ID-ն ֆայլում կրկնվում է';
  const title = text(o.title);
  if (!title || title.length > 300) return 'անվանումը բացակայում է կամ 300 նիշից երկար է';
  const description = o.description == null ? '' : text(o.description);
  if (description === null || description.length > 2000) return 'նկարագրությունը տեքստ չէ կամ 2000 նիշից երկար է';
  const expression = text(o.expression);
  if (!expression || expression.length > 4000) return 'պայմանը բացակայում է կամ 4000 նիշից երկար է';
  if (o.enabled != null && typeof o.enabled !== 'boolean') return '«enabled»-ը պետք է լինի true կամ false';
  const weight = direction === 'declarations' ? o.weight ?? undefined : undefined;
  if (weight !== undefined && !(typeof weight === 'number' && weight >= 0 && weight <= WEIGHT_TOTAL)) return 'քաշը պետք է լինի թիվ՝ 0-ից 100';
  const level = direction === 'parties' ? o.level ?? undefined : undefined;
  if (level !== undefined && !LEVELS.includes(level)) return `«level»-ը պետք է լինի ${LEVELS.join(' կամ ')}`;
  return { rule: { id, title, description, expression, enabled: o.enabled ?? true, weight, level } };
}

/** Ֆայլի ընթերցում. { rules } կամ { error, problems } */
export function readRulesFile(json, direction) {
  const fail = (error, problems = []) => ({ error, problems });
  let file;
  try { file = JSON.parse(json); } catch { return fail('Ֆայլը JSON ֆայլ չէ։'); }
  if (!file || typeof file !== 'object' || file.format !== RULES_FORMAT) return fail('Ֆայլը կանոնների ֆայլ չէ. ձևաչափը պետք է լինի cpc-rules/1։');
  if (!Object.hasOwn(DIRECTION_NAMES, file.direction)) return fail('Ֆայլը այս ուղղության կանոնների ֆայլ չէ։');
  if (file.direction !== direction) return fail(`Ֆայլը այլ ուղղության կանոններ է պարունակում (${DIRECTION_NAMES[file.direction]})։ Ներմուծեք այն այդ ուղղության ներդիրում։`);
  if (!Array.isArray(file.rules) || !file.rules.length) return fail('Ֆայլում կանոններ չկան։');
  const rules = [];
  const problems = [];
  const seen = new Set();
  file.rules.forEach((o, i) => {
    const r = readRule(o, direction, seen);
    if (r.rule) { seen.add(r.rule.id.toUpperCase()); rules.push(r.rule); return; }
    const id = o && typeof o === 'object' ? text(o.id) : null;
    problems.push(`Կանոն ${i + 1}${id ? ` (${id})` : ''}՝ ${r}`);
  });
  return problems.length ? fail(HAS_PROBLEMS, problems) : { rules };
}

const FIELD_NAMES = { title: 'անվանումը', description: 'նկարագրությունը', expression: 'պայմանը', enabled: 'վիճակը', weight: 'քաշը' };

/** Ֆայլի կանոնի և առկա կանոնի խնդիրը (այլ ուղղության ID, մակարդակի փոփոխություն, պայմանի շարահյուսություն) */
function mergeProblem(r, old, direction) {
  if (old && old.direction !== direction) return `այս ID-ով կանոն կա «${DIRECTION_NAMES[old.direction]}» ուղղությունում`;
  if (old && r.level !== undefined && r.level !== (old.level || 'person')) return 'կանոնի մակարդակը չի փոխվում';
  try { parse(r.expression); return null; } catch (e) { return e.message; }
}

/**
 * Ինչ կանի ներմուծումը. { error, problems } կամ { added, replaced (fields՝ փոխվող դաշտերը), unchanged, weightTotal,
 * weights (միացված կանոնների քաշերը), customRules (կանոնները ներմուծումից հետո) }
 */
export function previewImport(state, direction, json) {
  const read = readRulesFile(json, direction);
  if (read.error) return read;
  const isDecl = direction === 'declarations';
  const current = state.customRules || [];
  const problems = [];
  const added = [];
  const replaced = [];
  const unchanged = [];
  const records = new Map();
  read.rules.forEach((r, i) => {
    const old = current.find((c) => c.id === r.id);
    const problem = mergeProblem(r, old, direction);
    if (problem) { problems.push(`Կանոն ${i + 1} (${r.id})՝ ${problem}`); return; }
    const { weight, level, ...fields } = r;
    const rule = { ...old, ...fields, kind: 'expression', direction, ...(isDecl ? { weight: weight ?? (Number(old?.weight) || 0) } : {}), ...(direction === 'parties' ? { level: level ?? old?.level ?? 'person' } : {}) };
    if (!old) added.push(rule);
    else {
      const was = { ...old, description: old.description || '', enabled: old.enabled ?? true, weight: isDecl ? Number(old.weight) || 0 : undefined };
      const changed = Object.keys(FIELD_NAMES).filter((k) => was[k] !== rule[k]).map((k) => FIELD_NAMES[k]);
      if (!changed.length) { unchanged.push(r.id); return; }
      replaced.push({ ...rule, fields: changed });
    }
    records.set(rule.id, rule);
  });
  if (problems.length) return { error: HAS_PROBLEMS, problems };
  const customRules = [...current.map((c) => records.get(c.id) || c), ...added];
  const errors = newErrors(state, { ...state, customRules }, direction);
  if (errors.length) return { error: HAS_PROBLEMS, problems: errors };
  const enabled = customRules.filter((r) => r.direction === direction && (r.enabled ?? true)).sort((a, b) => compareRuleIds(a.id, b.id));
  return {
    added, replaced, unchanged, customRules,
    weightTotal: isDecl ? enabled.reduce((a, r) => a + (Number(r.weight) || 0), 0) + manualMaxWeight(state) : null,
    weights: isDecl ? enabled.map((r) => ({ id: r.id, title: r.title, weight: Number(r.weight) || 0, isNew: added.some((a) => a.id === r.id) })) : [],
  };
}

/**
 * Ներմուծումից հետո՝ ծանուցում արդեն գնահատված փաստաթղթերի մասին. փոխված միացված (կամ անջատված դարձած) կանոնները և դրանց
 * արդյունքը կարդացողները. այդպիսիք չկան՝ null
 */
export function importNotice(before, after, direction) {
  const rules = new Set();
  const add = (rule) => { if (rules.has(rule.id)) return; rules.add(rule.id); for (const id of ruleUsage(before, rule)) add(before.find((r) => r.id === id)); };
  for (const r of after) {
    const old = before.find((c) => c.id === r.id);
    if (r.direction === direction && r !== old && ((r.enabled ?? true) || (old && (old.enabled ?? true)))) add(r);
  }
  if (!rules.size) return null;
  return `Փոփոխությունը կարող է ազդել արդեն գնահատված փաստաթղթերի վրա (${DIRECTION_NAMES[direction]}՝ ${[...rules].sort(compareRuleIds).join(', ')})։ Պահված արդյունքները կթարմացվեն վերագնահատումից հետո։`;
}
