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
