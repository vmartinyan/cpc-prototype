/**
 * Գնահատման արդյունքի ամփոփում, որը պահվում է մասնագետի գրառման հետ. հետագայում համեմատվում է ընթացիկ արդյունքի հետ
 * (միավոր, ռիսկայնություն, ռիսկային նշումների կազմ)
 */
export function resultSummary(unit) {
  const codes = unit.indicators ? unit.indicators.map((x) => x.ruleId) : Object.values(unit.results || {}).filter((r) => r.status === 'fired').map((r) => r.ruleId);
  if (!unit.indicators && unit.manual?.length) codes.push('manual');
  return { score: unit.score ?? null, risky: unit.risky ?? codes.length > 0, codes: [...new Set(codes)].sort() };
}

/** Գրառումից հետո արդյունքը փոխվե՞լ է (նախորդ տարբերակի գրառումը արդյունք չունի՝ համեմատելու բան չկա) */
export const resultChanged = (conclusion, unit) => !!conclusion?.result && !!unit && JSON.stringify(conclusion.result) !== JSON.stringify(resultSummary(unit));

/**
 * Մասնագետի աշխատանքի կարգավիճակ (տեղեկատվական. միավորի և ռիսկայնության վրա չի ազդում)։
 * Դատարկ՝ մասնագետը դեռ ոչինչ չի արել։ Նախորդ տարբերակի արժեքները (եզրակացության տեսակներ) համարվում են «Ավարտված»։
 */
export const CONCLUSION_STATUS = {
  '': '—',
  in_review: 'Ուսումնասիրվում է',
  done: 'Ավարտված',
};
const LEGACY_DONE = ['no_violation', 'violation', 'referred'];
export const normStatus = (st) => (LEGACY_DONE.includes(st) ? 'done' : CONCLUSION_STATUS[st] !== undefined ? st : '');

const conclusionOf = (state, direction, unitId) => state.conclusions?.[`${direction}:${unitId}`];
export const conclusionLabel = (state, direction, unitId) => { const st = normStatus(conclusionOf(state, direction, unitId)?.status); return st ? CONCLUSION_STATUS[st] : ''; };

/**
 * «Ռիսկ» ֆիլտրի ստուգումներ՝ ըստ մասնագետի գրառման. concluded՝ կարգավիճակը նշված է, changed՝ գրառումից հետո արդյունքը փոխվել է։
 * evaluated(u)՝ գնահատված միավորը, որի արդյունքը պահվում է գրառման հետ (կուսակցության դեպքում՝ հաշվետվությունը)
 */
export const conclusionFilters = (state, direction, evaluated = (u) => u) => ({
  concluded: (u) => !!normStatus(conclusionOf(state, direction, u.id)?.status),
  changed: (u) => resultChanged(conclusionOf(state, direction, u.id), evaluated(u)),
});
