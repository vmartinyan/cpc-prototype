/**
 * Կուսակցությունների հաշվետվությունների կանոններ — SRS բաժին 5։
 *
 * ԲԱԺԻՆ 5-Ը ՆԱԽՆԱԿԱՆ Է և կարող է փոխվել ԿԿՀ-ի հետ քննարկումներից հետո։ Ուստի այս ուղղության
 * ամբողջ «քաղաքականությունը» հավաքված է այս ֆայլում.
 *   • PARTY_POLICY — ինչ աղյուսակներից է կազմվում ֆիզիկական անձանց ցանկը, ինչպես են միավորվում
 *     նույն անձի վճարումները, ինչն է համարվում ռիսկային կուսակցություն, որ հաշվետվություններն են վերլուծվում
 *   • փոփոխականների մանրամասներ (կանոնի բացատրության համար)
 * Կանոնները կառուցիչով են (COM-01, սկզբնականները՝ ruleSeeds.js)։
 * Կանոնները քաշ չունեն (PAR-03)։
 */
import { v } from './common.js';
import { fmtAmd, fmtDate, fmtNumber, fmtPercent } from '../format.js';
import { civilKinshipOf } from './declarations.js';
import { ANALYZED_STATES } from '../data/epd/classifiers.js';
import { epdDate } from '../data/epd/repository.js';
import { readableFormula } from '../engine/annualExpense.js';

export const PARTY_POLICY = {
  /**
   * Վերլուծվող հաշվետվություններ (PAR-01). իրական համակարգում այս պայմանը կիրառվում է EPD-ից ստանալիս (NFR-10), այլ
   * կարգավիճակների հաշվետվությունները չեն ստացվում. ընթացիկ տարբերակ (publisheditem), տարեկան (reporttype 2, նախնականը չի վերլուծվում),
   * կարգավիճակը՝ հանձնված (27), հրապարակված (49) կամ ուղղման դիմում (50)։ Բացառվում են սևագիրը (14. EPD-ն այն ստեղծում է
   * յուրաքանչյուր կուսակցության և տարվա համար) և ուղղումը (48. կուսակցությունը խմբագրում է, վերլուծվում է նորից հանձնելուց հետո)
   */
  reportFilter: (r) => r.reporttype === 2 && ANALYZED_STATES.report.includes(r.wfstateid),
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
  /**
   * ՀԾՀ (PAR-02). identitydocumentnumber-ը ՀԾՀ է, եթե 10 նիշանոց թիվ է (մյուսները՝ անձնագիր, տեղեկանք)։ Կանոն 1-ը ստուգում է
   * միայն ՀԾՀ-ով նույնականացված անձանց վճարումները (doc.has_ssn). ՀԾՀ չունեցողները ռիսկային են կանոն 6-ով
   */
  isSsn: (identifier) => /^\d{10}$/.test(identifier || ''),
  /** Ռիսկային կուսակցություն (PAR-04). ռիսկային ֆիզիկական անձ կամ հաշվետվության մակարդակի աշխատած կանոն */
  isPartyRisky: ({ riskyPersons, reportFired, manual }) => riskyPersons > 0 || reportFired > 0 || manual > 0,
};


// ───────────────────────────── փոփոխականների մանրամասներ (կանոնի բացատրության համար, տես declarations.js)

/** Անձի վճարումներն ըստ տեսակի և կուսակցության (doc.total_payments և բաղադրիչներ) */
export function paymentsDetail(p) {
  const sum = (key) => { const o = {}; for (const pay of p.payments) o[pay[key]] = (o[pay[key]] || 0) + pay.amount; return Object.entries(o); };
  return {
    title: 'Վճարումներ (միավորված ըստ identitydocumentnumber-ի, իսկ դրա բացակայության դեպքում՝ անուն-ազգանվան)',
    values: [...sum('label').map(([k, s]) => v.amd(k, s)), v.text('Ըստ կուսակցությունների', sum('partyName').map(([k, s]) => `${k}՝ ${fmtAmd(s)}`).join('; '))],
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
      v.text('Լրացված անուն (EPD)', p.names),
      v.text('ԲՊՌ. անուն, ազգանուն, հայրանուն', [b.firstName, b.lastName, b.patronymic].filter(Boolean).join(' ') || '—'),
    ],
  };
}

/**
 * ԲՊՌ-ում անձը գտնվել է identitydocumentnumber-ով՝ ՀԾՀ-ով կամ փաստաթղթի համարով (ext.bpr_found, 1/0)։ Դատարկ համարը՝ 0։
 * Ծառայությունն անհասանելի է՝ «չի գնահատվել»
 */
export function bprFoundFlag(p, x) {
  if (!p.identifier) return 0;
  const r = x.get('bprIdentify', p.identifier);
  x.snap(r.snapshot);
  return r.value.foundBy ? 1 : 0;
}

/**
 * ԲՊՌ-ի որոնում identitydocumentnumber-ով (ext.bpr_found_by_psn, ext.bpr_name_match, ext.bpr_is_dead). դատարկ համար՝ null
 * (հարցում չի կատարվում). անձը չի գտնվել՝ foundBy = null (փաստ է, ոչ թե աղբյուրի անհասանելիություն)
 */
export function bprFound(p, x) {
  if (!p.identifier) return null;
  const r = x.get('bprIdentify', p.identifier);
  x.snap(r.snapshot);
  return r.value;
}

// ───────────────────────────── անշարժ գույքի անհատույց կամ ցածր գնով օգտագործում (կանոն 7, 2.4 աղյուսակ)
/**
 * 2.4 աղյուսակի յուրաքանչյուր տողի համար հաշվարկվում է ոչ դրամական նվիրատվությունը.
 *   շուկայական արժեք = կադաստրային արժեք × տոկոս (var.party_realestate_pct) × օգտագործման օրեր / տարվա օրեր (365 կամ 366)
 *   • անհատույց օգտագործում (վճարված գումարը 0 է)՝ նվիրատվություն = շուկայական արժեք
 *   • ցածր վարձավճար՝ եթե (շուկայական − վճարված) / շուկայական > շեղման շեմ (var.party_rent_deviation), նվիրատվություն = շուկայական − վճարված
 * Կադաստրային արժեքը վերցվում է տողից (cadastralvalue, լրացնում է կուսակցությունը), քանի որ Կադաստրի ծառայություններում այն չկա
 * (Q-51, ընդունված). Կադաստրից տվյալ ստանալու հնարավորության դեպքում փոխվում է միայն այս աղբյուրը (EPD-09)։ Կադաստրային արժեք, օրեր կամ վճարված գումար չունեցող տողը չի հաշվվում (դատարկ վճարված գումարը անհատույց օգտագործում չէ)
 */
export function realEstateUse(r, env) {
  const pct = env.variable('party_realestate_pct');
  const deviation = env.variable('party_rent_deviation');
  if (pct === null || deviation === null) return []; // պարամետրը սահմանված չէ՝ տողեր չեն հաշվարկվում
  const daysInYear = (r.year % 4 === 0 && r.year % 100 !== 0) || r.year % 400 === 0 ? 366 : 365;
  return r.realEstateRows.map((row) => {
    const cadastral = Number(row.cadastralvalue) || 0;
    const days = Number(row.rentorusagedurationindays) || 0;
    const empty = (x) => x === null || x === undefined || x === '';
    if (!cadastral || !days || empty(row.amount)) return { row, computable: false, donation: 0 };
    const market = cadastral * (pct / 100) * days / daysInYear;
    const paid = Number(row.amount);
    const gap = market > 0 ? ((market - paid) / market) * 100 : 0;
    const donation = paid === 0 ? market : gap > deviation ? market - paid : 0;
    return { row, computable: true, market, paid, gap, donation, reported: Number(row.nonmonetaryincome) || 0, daysInYear };
  });
}
const fmt = fmtAmd;
/** Կանոն 7-ի հաշվարկի մանրամասները՝ ըստ տողերի */
export function realEstateUseDetail(r, env) {
  const list = realEstateUse(r, env);
  return {
    title: `Անշարժ գույքի օգտագործում (2.4)՝ ${fmtPercent(env.variable('party_realestate_pct'))} կադաստրային արժեքից, շեղման շեմ ${fmtPercent(env.variable('party_rent_deviation'))}`,
    values: list.length ? list.map((x) => v.text(
      `${x.row.cadastralnumber || '—'}, ${x.row.renterfullname || '—'}`,
      x.computable
        ? `շուկայական ${fmt(x.market)} (${fmt(Number(x.row.cadastralvalue))} × ${x.row.rentorusagedurationindays}/${x.daysInYear} օր), վճարված ${fmt(x.paid)}, նվիրատվություն ${fmt(x.donation)}, կուսակցության նշած ոչ դրամական մուտք ${fmt(x.reported)}`
        : 'չի հաշվարկվում. կադաստրային արժեքը, օգտագործման օրերը կամ վճարված գումարը նշված չեն',
    )) : [v.text('2.4 աղյուսակ', 'Տողեր չկան')],
  };
}

// ───────────────────────────── վճարողի հայտարարագիր (կանոն 2, decl.*)
/** Վճարողի հաշվետու տարվա հայտարարագրի ԸՏԾ (decl.expense_annual). հայտարարագիր չկա՝ դատարկ արժեք (կանոնը չի աշխատում) */
export const declExpenseAnnual = (p) => (p.declExpense ? p.declExpense.annual : null);
/** ԸՏԾ-ի բաղադրիչները (կանոնի բացատրության համար) */
export function declExpenseDetail(p) {
  if (!p.declaration) return { title: 'Վճարողի հայտարարագիր', values: [v.text('Հայտարարագիր', `${p.year} թ. տարեկան հայտարարագիր չկա (վճարողը հայտարարատու չէ կամ համարը ՀԾՀ չէ)`)] };
  const e = p.declExpense;
  return {
    title: `Վճարողի հայտարարագիր ${p.declaration.code} (${p.year}, անհատական հաշվարկ)`,
    values: [
      v.amd('Դս — դրամական միջոցներ տարեսկզբին', e.Ds), v.amd('Ե — տարվա եկամուտներ', e.E), v.amd('Գ — ձեռք բերված գույք', e.G),
      v.amd('Դվ — դրամական միջոցներ տարեվերջին', e.Dv), v.amd('Փս — փոխառություններ և ավանդներ տարեսկզբին', e.Ps), v.amd('Փվ — փոխառություններ և ավանդներ տարեվերջին', e.Pv),
      v.amd('Հծ — հայտարարագրված ծախսեր', e.declaredExpenses),
      v.amd(`ԸՏԾ = ${readableFormula(e.formulas.expense_annual)}`, e.annual),
    ],
  };
}

// ───────────────────────────── ոչ հայտարարատու խոշոր նվիրատու (կանոն 3)
/**
 * Վճարողի, ամուսնու և անչափահաս երեխաների (ՔԿԱԳ, ըստ տարիների) զուտ եկամուտները (ՊԵԿ) և նվազագույն սպառողական զամբյուղը
 * (var.consumer_basket × ընտանիքի անդամների թիվ × 12) հաշվետու տարին ներառող վերջին N տարիների համար՝ կանոն 3-ում
 * N = var.party_income_years, կանոն 4-ում՝ միայն հաշվետու տարին։
 *   • ընտանիքը տարվա վերջի դրությամբ՝ ընթացիկ ամուսին/կին և տարվա վերջին մինչև 18 տարեկան երեխաներ (DEC-R2-ի հաշվարկով)
 *   • եկամուտը՝ աշխատավարձ և քաղաքացիաիրավական վարձատրություն − եկամտային հարկ − սոցիալական վճար (ՊԵԿ-ում այլ եկամուտներ չկան, Q-50)
 *   • գույքի ձեռքբերումները և օտարումները չեն ներառվում. Կադաստրում և ՃՈ-ում գներ չկան (Q-48, Q-52)
 *   • ՔԿԱԳ-ի և ՊԵԿ-ի հարցումները՝ մեկ անգամ յուրաքանչյուր անձի համար (COM-14)
 *   • եթե որևէ տարվա զամբյուղի արժեքը սահմանված չէ, զամբյուղի գումարը դատարկ է, և կանոնը չի աշխատում
 */
export function familyPeriod(p, x, env) {
  return (p._familyPeriod ||= familyOverYears(p, x, env, env.variable('party_income_years')));
}
/** Հաշվարկը չի կատարվում (արտաքին հարցում չկա)՝ դատարկ արժեքներ */
const noFamilyCalc = (reason) => ({ years: [], income: null, need: null, missing: [], reason });
/** Նույն հաշվարկը միայն հաշվետու տարվա համար (կանոն 4) */
export function familyYear(p, x, env) {
  return (p._familyYear ||= familyOverYears(p, x, env, 1));
}
function familyOverYears(p, x, env, n) {
  if (!PARTY_POLICY.isSsn(p.identifier)) return noFamilyCalc('Վճարողը ՀԾՀ-ով նույնականացված չէ');
  if (n === null) return noFamilyCalc('Եկամուտների դիտարկվող ժամանակահատվածը սահմանված չէ');
  const years = Array.from({ length: n }, (_, i) => p.year - n + 1 + i);
  const incomeOf = new Map();
  const income = (psn) => {
    if (!psn) return {};
    // ՊԵԿ-ի հարցումը միշտ կանոն 3-ի ամբողջ միջակայքի համար (var.party_income_years). կանոն 4-ը օգտագործում է նույն պատասխանը (COM-14)
    const span = Math.max(n, env.variable('party_income_years') ?? n);
    if (!incomeOf.has(psn)) { const r = x.get('pekNetIncomeByYear', psn, p.year - span + 1, p.year); x.snap(r.snapshot); incomeOf.set(psn, r.value); }
    return incomeOf.get(psn);
  };
  const rows = years.map((y) => {
    const end = `${y}-12-31`;
    const k = civilKinshipOf(p.identifier, end, end, x);
    const minors = k.children.filter((c) => c.birthDate && c.birthDate > `${y - 18}-12-31`);
    const members = [{ psn: p.identifier, role: 'Վճարող' }, ...k.spouses.map((s) => ({ psn: s.psn, role: 'Ամուսին/կին' })), ...minors.map((c) => ({ psn: c.psn, role: 'Անչափահաս երեխա' }))];
    const inc = members.reduce((s, m) => s + (income(m.psn)[y] || 0), 0);
    // զամբյուղի արժեքը տվյալ տարվա համար սահմանված չէ՝ դատարկ (կանոնը չի աշխատում)
    const basket = env.variableAt('consumer_basket', end);
    return { year: y, persons: members.length, roles: members.map((m) => m.role), income: inc, basket, need: basket === null ? null : 12 * basket * members.length };
  });
  const missing = rows.filter((r) => r.need === null).map((r) => r.year);
  return { years: rows, income: rows.reduce((s, r) => s + r.income, 0), need: missing.length ? null : rows.reduce((s, r) => s + r.need, 0), missing };
}
const fmtD = fmtAmd;
/** Կանոն 3-ի հաշվարկը՝ ըստ տարիների */
export const familyPeriodDetail = (p, x, env) => familyDetail(familyPeriod(p, x, env));
/** Կանոն 4-ի հաշվարկը (հաշվետու տարի) */
export const familyYearDetail = (p, x, env) => familyDetail(familyYear(p, x, env));
function familyDetail(f) {
  if (!f.years.length) return { title: 'Ընտանիքի զուտ եկամուտներ (ՊԵԿ) և նվազագույն սպառողական զամբյուղ', values: [v.text('Հաշվարկ', `չի կատարվում. ${f.reason}`)] };
  return {
    title: `Ընտանիքի զուտ եկամուտներ (ՊԵԿ) և նվազագույն սպառողական զամբյուղ (${f.years.length > 1 ? `${f.years[0].year}–${f.years[f.years.length - 1].year}` : `${f.years[0].year}`})`,
    values: [
      ...f.years.map((r) => v.text(String(r.year), `${r.persons} անձ (${r.roles.join(', ')}). զուտ եկամուտ ${fmtD(r.income)}, ${r.basket === null ? 'զամբյուղի արժեքը սահմանված չէ' : `զամբյուղ 12 × ${fmtD(r.basket)} × ${r.persons} = ${fmtD(r.need)}`}`)),
      v.amd('Զուտ եկամուտներ՝ ընդամենը', f.income),
      f.need === null ? v.text('Զամբյուղ՝ ընդամենը', `սահմանված չէ (${f.missing.join(', ')} թ.). կանոնը չի աշխատում`) : v.amd('Զամբյուղ՝ ընդամենը', f.need),
    ],
  };
}

// ───────────────────────────── նվիրատվությունների վերադարձ (կանոն 5)
const addDays = (date, days) => { const d = new Date(`${date}T00:00:00Z`); d.setUTCDate(d.getUTCDate() + days); return d.toISOString().slice(0, 10); };
const daysBetween = (a, b) => Math.round((new Date(`${b}T00:00:00Z`) - new Date(`${a}T00:00:00Z`)) / 86400000);

/**
 * Գերազանցում ըստ կուսակցության. վճարողի (ՀԾՀ-ով) տարեկան վճարումները այս կուսակցությանը (նվիրատվություններ, անդամավճարներ,
 * մուտքի վճարներ՝ ինչպես կանոն 1-ում) գերազանցում են var.party_max_donation-ը, և գերազանցող մասը չի վերադարձվել
 * var.party_return_days_excess օրվա ընթացքում։ Ժամկետը հաշվվում է այն վճարման ամսաթվից, որով կուտակային գումարը գերազանցեց
 * շեմը. վերադարձը՝ 1.1-ի տողերի returnamount_amd/returndate դաշտերից
 */
export function excessReturns(r, env) {
  const limit = env.variable('party_max_donation');
  const days = env.variable('party_return_days_excess');
  if (limit === null || days === null) return []; // պարամետրը սահմանված չէ՝ ստուգում չի կատարվում
  return r.donors.map(({ person, payments }) => {
    const list = [...payments].sort((a, b) => String(a.date || '').localeCompare(String(b.date || '')));
    const total = list.reduce((s, x) => s + x.amount, 0);
    if (total <= limit) return null;
    let cum = 0;
    const crossed = list.find((x) => (cum += x.amount) > limit);
    const deadline = epdDate(crossed?.date) ? addDays(epdDate(crossed.date), days) : null;
    const returned = list.filter((x) => x.kind === 'monetary').reduce((s, x) => s + (Number(x.row.returnamount_amd) || 0), 0);
    const returnedInTime = list.filter((x) => x.kind === 'monetary' && epdDate(x.row.returndate) && deadline && epdDate(x.row.returndate) <= deadline).reduce((s, x) => s + (Number(x.row.returnamount_amd) || 0), 0);
    const excess = total - limit;
    return { person, total, excess, crossedOn: crossed?.date || null, deadline, returned, returnedInTime, violation: returnedInTime < excess };
  }).filter(Boolean);
}
/** Չթույլատրված աղբյուրից նվիրատվություններ (1.2). չի վերադարձվել ամբողջությամբ կամ վերադարձվել է var.party_return_days_prohibited օրից ուշ */
export function prohibitedReturns(r, env) {
  const days = env.variable('party_return_days_prohibited');
  if (days === null) return []; // պարամետրը սահմանված չէ՝ ստուգում չի կատարվում
  return r.prohibitedRows.map((row) => {
    const amount = Number(row.amount_amd) || 0;
    const returned = Number(row.returnamount_amd) || 0;
    const late = epdDate(row.returndate) && epdDate(row.date) ? daysBetween(epdDate(row.date), epdDate(row.returndate)) : null;
    return { row, amount, returned, late, violation: returned < amount || !row.returndate || late > days };
  });
}
const fmtR = fmtAmd;
export function excessReturnsDetail(r, env) {
  const list = excessReturns(r, env);
  return {
    title: `Գերազանցում ըստ կուսակցության (> ${fmtR(env.variable('party_max_donation'))}) և վերադարձ ${fmtNumber(env.variable('party_return_days_excess'))} օրում`,
    values: list.length ? list.map((x) => v.text(x.person.names[0], `այս կուսակցությանը ${fmtR(x.total)}, գերազանցում ${fmtR(x.excess)} (${fmtDate(x.crossedOn)}-ից), ժամկետ ${fmtDate(x.deadline)}, ժամկետում վերադարձված ${fmtR(x.returnedInTime)}${x.violation ? ' — խախտում' : ''}`)) : [v.text('Գերազանցում', 'Չկա')],
  };
}
export function prohibitedReturnsDetail(r, env) {
  const list = prohibitedReturns(r, env);
  return {
    title: `Չթույլատրված աղբյուրներ (1.2). վերադարձ ${fmtNumber(env.variable('party_return_days_prohibited'))} օրում`,
    values: list.length ? list.map((x) => v.text(x.row.fullname || '—', `${fmtR(x.amount)} (${fmtDate(x.row.date)}), վերադարձված ${fmtR(x.returned)}${x.row.returndate ? ` (${fmtDate(x.row.returndate)}, ${x.late} օր)` : ''}${x.violation ? ' — խախտում' : ''}`)) : [v.text('1.2', 'Տողեր չկան')],
  };
}
export const noncompliantDetail = (r) => ({
  title: 'Ժամկետում չվերադարձված կամ բյուջե չփոխանցված նվիրատվություններ (1.3)',
  values: r.noncompliantRows.length ? r.noncompliantRows.map((row) => v.text(row.fullname || '—', `${fmtR(Number(row.amount_amd) || 0)} (${fmtDate(row.date)})${row.otherdata ? `, ${row.otherdata}` : ''}`)) : [v.text('1.3', 'Տողեր չկան')],
});
