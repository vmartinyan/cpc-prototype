/**
 * Կանոնների ընդհանուր օգնականներ։
 * Կանոնի արդյունքի կարգավիճակներ.
 *   fired           — կանոնը աշխատել է (ռիսկային նշում)
 *   not_fired       — կանոնը չի աշխատել
 *   not_evaluated   — չի գնահատվել. միայն արտաքին աղբյուրից տվյալը չի ստացվել (անհասանելի է կամ հարցումը տեղափոխվել է
 *                     հաջորդ հաշվարկ), կամ կախված rule.X-ը «չի գնահատվել» (COM-17). փաստաթղթում կամ համակարգային փոփոխականում
 *                     տվյալի բացակայությունը դատարկ արժեք է, և կանոնը չի աշխատում
 *   not_applicable  — կիրառելի չէ (օր.՝ թեկնածուն հայտարարատու չէ)
 */
export const STATUS = { fired: 'fired', notFired: 'not_fired', notEvaluated: 'not_evaluated', notApplicable: 'not_applicable' };

export const STATUS_LABEL = {
  fired: 'Աշխատել է',
  not_fired: 'Չի աշխատել',
  not_evaluated: 'Չի գնահատվել',
  not_applicable: 'Կիրառելի չէ',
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

export const fmtAmd = (n) => (n === null || n === undefined || Number.isNaN(n) ? '—' : `${Math.round(n).toLocaleString('hy-AM')} ֏`);
