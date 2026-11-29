/**
 * Կանոնների ռեեստր (COM-06՝ չափորոշիչների գրադարան. «Կանոններ» էջում պատրաստի կանոնը կարելի է կրկնօրինակել)։
 * Պարունակում է SRS-ի կատալոգների կոդով իրականացված կանոնները (կուսակցություններ, նվերներ, բարեվարքություն),
 * ձեռքով նշման կանոնը և չիրականացված կանոնների ցանկը։ Հայտարարագրերի կանոնները կառուցիչով են (declarationSeeds.js)։
 */
import { MANUAL_RULE } from './declarations.js';
import { partyRules } from './parties.js';
import { giftRules } from './gifts.js';
import { integrityRules } from './integrity.js';
import { notImplementedRules } from './notImplemented.js';

export const BUILTIN_RULES = [...partyRules, ...giftRules, ...integrityRules].map((r) => ({ ...r, kind: 'builtin' }));
export const MANUAL_RULES = [MANUAL_RULE];
export { notImplementedRules };
export { DECLARATION_RULE_SEEDS } from './declarationSeeds.js';

export const builtinById = Object.fromEntries(BUILTIN_RULES.map((r) => [r.id, r]));
