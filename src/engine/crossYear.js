/** Տարեվերջի գումարները, որոնք համեմատվում են հաջորդ տարվա սկզբի հետ. դրամական միջոցներ (Դվ ↔ Դս), փոխառություններ և ավանդներ (Փվ ↔ Փս) */
const CROSS_YEAR = [
  { label: 'Դրամական միջոցներ', end: 'Dv', start: 'Ds' },
  { label: 'Փոխառություններ և ավանդներ', end: 'Pv', start: 'Ps' },
];

/**
 * Հարակից տարիների համեմատում (DEC-09). տարվա յուրաքանչյուր հայտարարագիր՝ հաջորդ տարվա յուրաքանչյուրի հետ (բաց թողնված տարին
 * չի կամրջվում). անհամապատասխանություն՝ առնվազն մեկ դրամի տարբերություն։ rows՝ [{ id, code, year, e }]
 */
export function crossYear(rows) {
  const mismatches = [];
  let pairs = 0;
  for (const from of rows) {
    for (const to of rows.filter((r) => r.year === from.year + 1)) {
      pairs++;
      for (const c of CROSS_YEAR) {
        const end = from.e[c.end];
        const start = to.e[c.start];
        if (Number.isFinite(end) && Number.isFinite(start) && Math.round(end) !== Math.round(start)) mismatches.push({ label: c.label, from, to, end, start });
      }
    }
  }
  return { pairs, mismatches };
}
