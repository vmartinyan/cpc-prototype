/**
 * Կուսակցությունների հաշվետվությունների կանոններ — SRS բաժին 5։
 *
 * ԲԱԺԻՆ 5-Ը ՆԱԽՆԱԿԱՆ Է և կարող է փոխվել ԿԿՀ-ի հետ քննարկումներից հետո։ Ուստի այս ուղղության
 * ամբողջ «քաղաքականությունը» հավաքված է այս ֆայլում.
 *   • PARTY_POLICY — ինչ աղյուսակներից է կազմվում ֆիզիկական անձանց ցանկը, ինչպես են միավորվում
 *     նույն անձի վճարումները, ինչն է համարվում ռիսկային կուսակցություն, որ հաշվետվություններն են վերլուծվում
 *   • փոփոխականների մանրամասներ (կանոնի բացատրության համար)
 * Կանոնները կառուցիչով են (COM-01, սկզբնականները՝ ruleSeeds.js)։
 * Կանոնները քաշ չունեն (PAR-03, Q-42)։
 */
import { v, fired, notFired, samePersonName } from './common.js';
import { NotEvaluated } from '../engine/expression.js';

export const PARTY_POLICY = {
  /** Վերլուծվող հաշվետվություններ (PAR-01). տեսակը և կարգավիճակը ճշտվում են (Q-42) */
  reportFilter: (r) => r.reporttype === 2, // ընթացիկ տարբերակ (publisheditem) + տարեկան. նախնականը (1) չի վերլուծվում
  /**
   * Ֆիզիկական անձանց ցանկի աղբյուրներ (PAR-02) և կանոն 1-ի գումարի բաղադրիչներ։
   * amountField՝ ՀՀ դրամով գումարի դաշտ։ 1.2 և 1.3 աղյուսակները չեն ներառվում (կրկնակի հաշվարկի հարց, Q-44)։
   * Անհատույց աշխատանքները, անշարժ գույքի օգտագործումը և գույքի գործարքները չեն ներառվում. նույնականացնող տվյալ չունեն
   */
  paymentSources: [
    { table: 'de_reportincomesmonetarydonationsofindividuals', label: 'Դրամական նվիրատվություն (1.1)', amountField: 'amount_amd', kind: 'monetary' },
    { table: 'de_reportincomesothernonmonetarydonations', label: 'Ոչ դրամական նվիրատվություն (2.5)', amountField: 'amount', kind: 'nonmonetary' },
    { table: 'de_reportincomesmembershipfees', label: 'Անդամավճար (3.2)', amountField: 'amount', kind: 'membership' },
    { table: 'de_reportincomesentryfees', label: 'Մուտքի վճար (3.1)', amountField: 'amount', kind: 'entry' },
  ],
  /** Նույն անձի վճարումների միավորման բանալի (PAR-02). identitydocumentnumber, իսկ բացակայության դեպքում՝ անուն-ազգանուն (Q-44) */
  personKey: (row) => {
    const idn = (row.identitydocumentnumber || '').trim();
    if (idn) return `id:${idn}`;
    return `name:${(row.fullname || '').toLocaleLowerCase('hy').split(/\s+/).filter(Boolean).sort().join(' ')}`;
  },
  /** Ռիսկային կուսակցություն (PAR-04). ռիսկային ֆիզիկական անձ կամ հաշվետվության մակարդակի աշխատած կանոն */
  isPartyRisky: ({ riskyPersons, reportFired, manual }) => riskyPersons > 0 || reportFired > 0 || manual > 0,
};


// ───────────────────────────── փոփոխականների մանրամասներ (կանոնի բացատրության համար, տես declarations.js)

/** Անձի վճարումներն ըստ տեսակի և կուսակցության (doc.total_payments և բաղադրիչներ) */
export function paymentsDetail(p) {
  const sum = (key) => { const o = {}; for (const pay of p.payments) o[pay[key]] = (o[pay[key]] || 0) + pay.amount; return Object.entries(o); };
  return {
    title: 'Վճարումներ (միավորված ըստ identitydocumentnumber-ի, իսկ դրա բացակայության դեպքում՝ անուն-ազգանվան)',
    values: [...sum('label').map(([k, s]) => v.amd(k, s)), v.text('Ըստ կուսակցությունների', sum('partyName').map(([k, s]) => `${k}՝ ${Math.round(s).toLocaleString('hy-AM')} ֏`).join('; '))],
  };
}

/** ԲՊՌ-ի որոնման արդյունքը (ext.bpr_*) */
export function bprDetail(p, x) {
  if (!p.identifier) return null;
  const b = x.get('bprIdentify', p.identifier).value;
  if (!b.foundBy) return null;
  return {
    title: 'ԲՊՌ-ի տվյալներ',
    values: [
      v.text('identitydocumentnumber', p.identifier),
      v.text('Որոնման արդյունք', b.foundBy === 'psn' ? 'Գտնվել է ՀԾՀ-ով (search_by_psn)' : 'Գտնվել է փաստաթղթի համարով (search_by_doc_num)'),
      v.text('Լրացված անուն (EPD)', p.names.join('; ')),
      v.text('ԲՊՌ. անուն, ազգանուն, հայրանուն', `${b.firstName} ${b.lastName} ${b.patronymic}`),
    ],
  };
}

/** ԲՊՌ-ի որոնում identitydocumentnumber-ով (ext.bpr_*). դատարկ համարի կամ չգտնվելու դեպքում՝ «չի գնահատվել» */
export function bprFound(p, x) {
  if (!p.identifier) throw new NotEvaluated('identitydocumentnumber դատարկ է');
  const r = x.get('bprIdentify', p.identifier);
  x.snap(r.snapshot);
  if (!r.value.foundBy) throw new NotEvaluated(`ԲՊՌ-ում «${p.identifier}» համարով անձ չի գտնվել ո՛չ ՀԾՀ-ով, ո՛չ փաստաթղթի համարով`);
  return r.value;
}
