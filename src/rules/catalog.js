/**
 * Կանոնների ռեեստր (COM-06՝ չափորոշիչների գրադարան. «Կանոններ» էջում պատրաստի կանոնը կարելի է կրկնօրինակել)։
 * Պարունակում է SRS-ի կատալոգների կոդով իրականացված կանոնները (նվերներ, բարեվարքություն. դեռ կառուցիչով չարտահայտվողները),
 * ձեռքով նշման կանոնը և չիրականացված կանոնների ցանկը։ Մնացած կանոնները կառուցիչով են (ruleSeeds.js)։
 */
import { MANUAL_RULE } from './declarations.js';
import { giftRules } from './gifts.js';
import { integrityRules } from './integrity.js';
import { notImplementedRules } from './notImplemented.js';

export const BUILTIN_RULES = [...giftRules, ...integrityRules].map((r) => ({ ...r, kind: 'builtin' }));
export const MANUAL_RULES = [MANUAL_RULE];
export { notImplementedRules };
export { RULE_SEEDS, SEED_BATCHES } from './ruleSeeds.js';

export const builtinById = Object.fromEntries(BUILTIN_RULES.map((r) => [r.id, r]));
