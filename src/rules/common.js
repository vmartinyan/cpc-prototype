/**
 * Կանոնների ընդհանուր օգնականներ։
 * Կանոնի արդյունքի կարգավիճակներ.
 *   fired           — կանոնը աշխատել է (ռիսկային նշում)
 *   not_fired       — կանոնը չի աշխատել
 *   not_evaluated   — չի գնահատվել. միայն արտաքին աղբյուրից տվյալը չի ստացվել (անհասանելի է կամ հարցումը տեղափոխվել է
 *                     հաջորդ հաշվարկ), կամ կախված rule.X-ը «չի գնահատվել» (COM-17). փաստաթղթում կամ համակարգային փոփոխականում
 *                     տվյալի բացակայությունը դատարկ արժեք է, և կանոնը չի աշխատում
 *   not_applicable  — կիրառելի չէ (օր.՝ թեկնածուն հայտարարատու չէ)
 *   error           — գնահատման սխալ. կանոնի սահմանման սխալ, որը չի բռնվել պահպանելիս (օր.՝ ջնջված փոփոխական). կանոնը
 *                     ռիսկային նշում չի տալիս, սխալը գրանցվում է մատյանում
 */
export const STATUS = { fired: 'fired', notFired: 'not_fired', notEvaluated: 'not_evaluated', notApplicable: 'not_applicable', error: 'error' };

export const STATUS_LABEL = {
  fired: 'Աշխատել է',
  not_fired: 'Չի աշխատել',
  not_evaluated: 'Չի գնահատվել',
  not_applicable: 'Կիրառելի չէ',
  error: 'Գնահատման սխալ',
};

export const DIRECTIONS = {
  declarations: 'Հայտարարագրեր',
  parties: 'Կուսակցություններ',
  gifts: 'Նվերների ձևաթղթեր',
  integrity: 'Բարեվարքություն',
};

export const v = {
  amd: (label, value) => ({ label, value, kind: 'amd' }),
  num: (label, value, unit) => ({ label, value, kind: 'num', unit }),
  text: (label, value) => ({ label, value, kind: 'text' }),
  bool: (label, value) => ({ label, value, kind: 'bool' }),
};

/** Անվան նորմալացում համադրման համար. փոքրատառ, առանց չակերտների և ավելորդ բացատների (Q-41՝ ճշգրիտ համընկնում) */
export function normName(s) {
  return (s || '')
    .toLocaleLowerCase('hy')
    .replace(/[«»"'“”„]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}
/** Անուն-ազգանվան համադրում՝ անկախ հերթականությունից */
export function samePersonName(a, b) {
  const ta = normName(a).split(' ').filter(Boolean).sort().join(' ');
  const tb = normName(b).split(' ').filter(Boolean).sort().join(' ');
  return ta && ta === tb;
}

export { fmtAmd } from '../format.js';
