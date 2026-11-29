/**
 * Կանոնների ռեեստր. ձեռքով նշման կանոնը (DEC-R7), չիրականացված կանոնների ցանկը և սկզբնական կանոնները։
 * Բոլոր կանոնները կառուցիչով են (COM-01, COM-06). սկզբնականները՝ ruleSeeds.js
 */
import { MANUAL_RULE } from './declarations.js';
import { notImplementedRules } from './notImplemented.js';

export const MANUAL_RULES = [MANUAL_RULE];
export { notImplementedRules };
export { RULE_SEEDS, SEED_BATCHES } from './ruleSeeds.js';
