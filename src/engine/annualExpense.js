/**
 * Ընթացիկ տարեկան ծախսի հաշվարկ — SRS 4.1, DEC-01, DEC-08։
 *
 *   Ծ   = Դս + Ե − Գ − Դվ
 *   ԸՏԾ = Ծ + (Փս − Փվ) − Հծ
 *   ՄԱԾ = ԸՏԾ / 12
 *
 * Փ-ն ակտիվներ են (հանձնած փոխառություններ և բանկային ավանդներ). տարեսկզբի մնացորդը գումարվում է, տարեվերջինը՝ հանվում
 * (ԿԿՀ-ի սահմանում, 03.12.2026)։ Հծ՝ հայտարարագրի «Ծախսեր» բաժնում նշված ծախսերը (հանվում են, ԿԿՀ-ի սահմանում)։
 * Բաղադրիչները բանաձևեր են աղյուսակային փոփոխականներից (tableVars.js, ենթաբաժիններով՝ tabtype)։
 *
 * DEC-06. մերժված տողերը (status = 2) չեն ներառվում (repository.detailRows)։
 * DEC-10. մասնագետի ճշգրտումները կիրառվում են տողի դաշտի մակարդակում (EPD-ն չի փոխվում)։
 * DEC-11. ՀՀ դրամ = x_amount × x_ratetodefault (տողի հետ պահված փոխարժեք)։
 */
import { detailRows, amd } from '../data/epd/repository.js';
import { parse, evaluate } from './expression.js';
import { tableVarDefs } from './tableVars.js';
import { printHuman } from './conditionTree.js';

/**
 * 4.1-ի բարդ փոփոխականների բանաձևեր (նախասահմանված). մասնագետը կարող է փոխել դրանք (state.formulaOverrides),
 * և փոփոխությունը կիրառվում է ամենուր՝ DEC-R1, DEC-R6, 4.1-ի ներդիրներ, կառուցիչ։ Բանաձևերում թույլատրվում են
 * աղյուսակային փոփոխականները (ֆունկցիաների մեջ՝ sum() և այլն), FORMULA_INPUTS-ը և այս ցանկի այլ փոփոխականները
 */
export const DEFAULT_FORMULAS = {
  // աղյուսակային փոփոխականների գումարներ (ՀՀ դրամ)
  ...Object.fromEntries([['cash', 'cash'], ['bank', 'bank_accounts'], ['eacc', 'e_accounts'], ['deposits', 'deposits'], ['loans_given', 'loans_given']]
    .flatMap(([k, a]) => [[`${k}_start`, `sum(doc.${a}_amountatbeginningofyear)`], [`${k}_end`, `sum(doc.${a}_amountatendofyear)`]])),
  realestate_acquired: 'sum(doc.realestate_acquired_dealamount)',
  vehicles_acquired: 'sum(doc.vehicles_acquired_dealamount)',
  realestate_alienated: 'sum(doc.realestate_alienated_dealamount)',
  vehicles_alienated: 'sum(doc.vehicles_alienated_dealamount)',
  income: 'sum(doc.incomes_amount) + doc.manual_alienations', // մասնագետի ավելացրած օտարումները՝ որպես եկամուտ
  declared_expenses: 'sum(doc.expenses_amount)',
  // 4.1-ի մեծություններ
  money_start: 'doc.cash_start + doc.bank_start + doc.eacc_start',
  money_end: 'doc.cash_end + doc.bank_end + doc.eacc_end',
  acquisitions: 'doc.realestate_acquired + doc.vehicles_acquired + doc.manual_acquisitions',
  loans_deposits_start: 'doc.loans_given_start + doc.deposits_start',
  loans_deposits_end: 'doc.loans_given_end + doc.deposits_end',
  expense_annual: 'doc.money_start + doc.income - doc.acquisitions - doc.money_end + doc.loans_deposits_start - doc.loans_deposits_end - doc.declared_expenses',
  expense_monthly: 'doc.expense_annual / 12',
  noncash_start: 'doc.bank_start + doc.eacc_start + doc.deposits_start',
  noncash_end: 'doc.bank_end + doc.eacc_end + doc.deposits_end',
  alienations: 'doc.realestate_alienated + doc.vehicles_alienated',
};
/** Գործող բանաձևեր (նախասահմանված + մասնագետի փոփոխածներ) */
export const effectiveFormulas = (state) => ({ ...DEFAULT_FORMULAS, ...Object.fromEntries(Object.entries(state?.formulaOverrides || {}).map(([k, v]) => [k, v.expression])) });
/** Հայտարարագրի աղյուսակային փոփոխականներ (tableVars.js)՝ նշան → սահմանում */
const TABLE_VARS = new Map(tableVarDefs('declarations').map((d) => [d.key, d]));
/** 4.1-ի բանաձևերի բաղադրիչներ, որոնք բանաձև չունեն. աղյուսակային փոփոխականներ և կոդով հաշվարկվողներ (տողերի ընտրություն, մոդուլի ճշգրտումներ) */
export const FORMULA_INPUTS = [...TABLE_VARS.keys(), 'loans_received', 'salary_income', 'manual_acquisitions', 'manual_alienations'];
const astCache = new Map();
const astOf = (expr) => { if (!astCache.has(expr)) astCache.set(expr, parse(expr)); return astCache.get(expr); };

/**
 * Մասնագետի ավելացրած ձեռքբերումներ և օտարումներ (DEC-10, «Հայտարարագրի ճշգրտումներ»). պահվում են ճշգրտումների հետ՝
 * corrections["item:<id>"] = { _declaration, _item: true, kind: 'acquisition' | 'alienation', name, amount, description, profile, familymembertype }.
 * Օտարումը մտնում է եկամուտների (Ե) մեջ, ձեռքբերումը՝ ձեռք բերված գույքի (Գ)՝ հակառակ նշանով
 */
export const manualItems = (corrections) => Object.entries(corrections || {}).filter(([, c]) => c?._item).map(([key, c]) => ({ key, ...c }));

/** Կիրառում է ճշգրտումները. corrections = { [entityid]: { _declaration, _table, <column>: value } } */
export function applyCorrections(row, corrections) {
  const c = corrections?.[row.entityid];
  if (!c) return row;
  const fields = Object.fromEntries(Object.entries(c).filter(([k]) => !k.startsWith('_')));
  return { ...row, ...fields, _corrected: Object.keys(fields) };
}

/**
 * Հաշվարկ տրված հայտարարագրերի (root տողեր) և անձանց համար։
 * @param decls  de_declaration-ի ընթացիկ տողեր
 * @param personFilter  (row) => boolean — որ տողերն են մտնում (անձի կամ ընտանիքի հաշվարկ)
 */
export function computeExpense(decls, personFilter, corrections, formulas = DEFAULT_FORMULAS) {
  const rows = (table) => decls.flatMap((d) => detailRows(d, table).map((r) => applyCorrections(r, corrections)).filter((r) => personFilter(r, d)));

  // ── մասնագետի ավելացրած ձեռքբերումներ և օտարումներ (DEC-10)
  // մասնագետի ավելացրած տողեր՝ նույն անձի զտիչով, ինչ հայտարարագրի տողերը
  const items = decls.flatMap((d) => manualItems(corrections).filter((it) => it._declaration === d.instanceid && personFilter({ profile: it.profile, familymembertype: it.familymembertype ?? null }, d)));
  const itemSum = (kind) => items.filter((it) => it.kind === kind).reduce((a, it) => a + (Number(it.amount) || 0), 0);
  const incomeOf = (type) => rows('de_revenuesincomes').filter((r) => r.incometype === type).reduce((a, r) => a + (amd(r, 'amount') || 0), 0);
  // կոդով հաշվարկվողներ. տողերի ընտրություն ըստ եկամտի տեսակի, մոդուլի ճշգրտումներ
  const inputs = {
    manual_acquisitions: itemSum('acquisition'),
    manual_alienations: itemSum('alienation'),
    loans_received: incomeOf(13),
    salary_income: incomeOf(1),
  };
  // ── բարդ փոփոխականներ՝ բանաձևերով աղյուսակային փոփոխականներից և այլ փոփոխականներից (ցիկլի կամ սխալի դեպքում՝ NaN)
  const values = {};
  const lists = {};
  const stack = new Set();
  const value = (k) => {
    if (k in inputs) return inputs[k];
    if (TABLE_VARS.has(k)) return (lists[k] ??= TABLE_VARS.get(k).values(rows));
    if (k in values) return values[k];
    if (!formulas[k] || stack.has(k)) return NaN;
    stack.add(k);
    let v;
    try { v = evaluate(astOf(formulas[k]), { resolve: (ns, name) => (ns === 'doc' ? value(name) : NaN) }).value; } catch { v = NaN; }
    stack.delete(k);
    values[k] = typeof v === 'boolean' ? (v ? 1 : 0) : v;
    return values[k];
  };
  const Ds = value('money_start');
  const Dv = value('money_end');
  const E = value('income');
  const G = value('acquisitions');
  const Ps = value('loans_deposits_start');
  const Pv = value('loans_deposits_end');
  const annual = value('expense_annual');
  // տարվա վերջում առկա գույք. տարեսկզբին առկա (1) և ձեռք բերված (2) տողեր, որոնց «Առկա է տարվա վերջում» դաշտը «Առկա» (1) է
  // կամ «Առկա է մասնակի» (3, c_available). տրանսպորտում դաշտը «Այո/Ոչ» է (1՝ այո)
  const countOwned = (t) => rows(t).filter((r) => (r.tabtype === 1 || r.tabtype === 2) && (r.availableattheendoftheyear === 1 || r.availableattheendoftheyear === 3)).length;

  return {
    Ds, Dv, E, G, Ps, Pv,
    C: Ds + E - G - Dv, // միջանկյալ (տեղեկատվական). Ծ = Դս + Ե − Գ − Դվ
    annual, monthly: value('expense_monthly'),
    alienations: value('alienations'), declaredExpenses: value('declared_expenses'), cashStart: value('cash_start'), cashEnd: value('cash_end'),
    noncashStart: value('noncash_start'), noncashEnd: value('noncash_end'),
    salary: inputs.salary_income, loansReceived: inputs.loans_received, saleIncome: incomeOf(8),
    realestateOwned: countOwned('de_realestatedetails'), vehiclesOwned: countOwned('de_vehicledetails'),
    manualAcquisitions: inputs.manual_acquisitions, manualAlienations: inputs.manual_alienations, items,
    inputs, value, formulas,
    rows,
  };
}

export const EXPENSE_LABELS = {
  Ds: 'Դս — դրամական միջոցներ տարեսկզբին',
  E: 'Ե — տարվա եկամուտներ',
  G: 'Գ — ձեռք բերված գույք',
  Dv: 'Դվ — դրամական միջոցներ տարեվերջին',
  Ps: 'Փս — փոխառություններ և ավանդներ տարեսկզբին',
  Pv: 'Փվ — փոխառություններ և ավանդներ տարեվերջին',
  declaredExpenses: 'Հծ — հայտարարագրված ծախսեր',
  C: 'Ծ = Դս + Ե − Գ − Դվ',
  annual: 'ԸՏԾ — ընթացիկ տարեկան ծախս',
  monthly: 'ՄԱԾ — միջին ամսական ծախս',
};

/** Բանաձևի ընթեռնելի տեսք. doc.<key>-ը փոխարինվում է 4.1-ի նշանակումով (Դս, Ե, Գ, ...) կամ անվանումով */
const SYMBOL = { money_start: 'Դս', money_end: 'Դվ', income: 'Ե', acquisitions: 'Գ', loans_deposits_start: 'Փս', loans_deposits_end: 'Փվ', declared_expenses: 'Հծ', expense_annual: 'ԸՏԾ', expense_monthly: 'ՄԱԾ' };
export const readableFormula = (expr, labelOf = () => null) => (expr || '').replace(/doc\.([a-z0-9_]+)/g, (m, k) => SYMBOL[k] || labelOf(k) || m).replace(/\*/g, '×').replace(/ - /g, ' − ').replace(/\//g, '÷');

/** Հաշվարկի աղյուսակի տողեր → բանաձևի բանալի (Ծ-ն փոփոխական չէ) */
export const EXPENSE_FORMULA = { Ds: 'money_start', E: 'income', G: 'acquisitions', Dv: 'money_end', Ps: 'loans_deposits_start', Pv: 'loans_deposits_end', declaredExpenses: 'declared_expenses', annual: 'expense_annual', monthly: 'expense_monthly', alienations: 'alienations' };
/**
 * Բանաձևը բառերով, մեկ մակարդակ. փոփոխականները՝ անվանումներով «...», հաշվարկի մեծությունները՝ նշանակումներով
 * (օր.՝ «ԸՏԾ ÷ 12»). չընթերցվող բանաձևը տրվում է այնպես, ինչպես գրված է. nameOf(ref հանգույց) → անվանում
 */
export function formulaText(expression, nameOf) {
  try { return printHuman(parse(expression), nameOf, 0, false, (n) => (n.ns === 'doc' && SYMBOL[n.name]) || null); } catch { return expression; }
}
