/**
 * Համակարգային փոփոխականի օգտագործում (COM-03). որ կանոններն ու բարդ փոփոխականներն են կախված var.<key>-ից՝ ուղղությամբ։
 * Հաշվի են առնվում կանոնների պայմանները (բոլոր կանոնները կառուցիչով են) և մասնագետի սահմանած բարդ փոփոխականները
 */
import { ENGINE_USAGE } from './variables.js';
import { effectiveFormulas } from './annualExpense.js';

export function variableImpact(state, key) {
  const re = new RegExp(`\\bvar\\.${key}\\b`);
  const out = new Map();
  if (ENGINE_USAGE[key]) out.set(ENGINE_USAGE[key].id, ENGINE_USAGE[key].direction);
  for (const c of state?.customRules || []) if (re.test(c.expression || '')) out.set(c.id, c.direction);
  for (const d of state?.derivedVars || []) if (re.test(d.expression || '')) out.set(`doc.${d.key}`, d.direction);
  return [...out].map(([id, direction]) => ({ id, direction }));
}

/**
 * Փաստաթղթի (doc.) կամ արտաքին (ext.) փոփոխականի օգտագործում տվյալ ուղղությունում (Փոփոխականների էջ, տեղեկատվական).
 * կանոններ, բարդ փոփոխականներ և ընթացիկ ծախսի հաշվարկի բանաձևեր
 */
export function refUsage(state, ns, key, direction) {
  const re = new RegExp(`\\b${ns}\\.${key}\\b`);
  const out = new Set();
  for (const c of state?.customRules || []) if (c.direction === direction && re.test(c.expression || '')) out.add(c.id);
  if (direction === 'declarations') for (const [k, expr] of Object.entries(effectiveFormulas(state || {}))) if (k !== key && re.test(expr)) out.add(`doc.${k}`);
  for (const d of state?.derivedVars || []) if (d.direction === direction && re.test(d.expression || '')) out.add(`doc.${d.key}`);
  return [...out];
}
