/**
 * Կանոնների կառուցիչի համար հասանելի փոփոխականներ (COM-01, COM-04, COM-09)։
 *   doc.* — փաստաթղթի դաշտեր և ագրեգատներ
 *   ext.* — արտաքին համակարգերի տվյալներ (միայն այն, ինչը SRS 11.1-ում «Կա» է). ադապտերով, քեշով (COM-13, COM-14)
 * Բացի այդ, կառուցիչում հասանելի են sum/count/min/max/avg ագրեգատները EPD աղյուսակների վրա (directionTables)։
 */
import { NotEvaluated, NotApplicable } from './expression.js';
import { byInstance, amd, isYes, profileChildren } from '../data/epd/repository.js';
import { TAB } from '../data/epd/classifiers.js';
import { DEFAULT_FORMULAS } from './annualExpense.js';
import { civilKinshipOfScope, receivedLoans, civilDetail, penaltyDetail, loansDetail, savingsDetail } from '../rules/declarations.js';
import { giftAmountDetail, peerDetail, peerMin, peerMedian, giverName, contractParties, contractsDetail, civilKinNames, civilKinDetail, aiValue, aiValueMin, aiValueMax, aiDetail } from '../rules/gifts.js';
import { PARTY_POLICY, excessReturns, excessReturnsDetail, prohibitedReturns, prohibitedReturnsDetail, noncompliantDetail, familyPeriod, familyPeriodDetail, familyYear, familyYearDetail, declExpenseAnnual, declExpenseDetail, paymentsDetail, bprDetail, bprFound, bprFoundFlag, realEstateUse, realEstateUseDetail } from '../rules/parties.js';
import { noncashTotal, cashOriginMissing, incomeCurrent, incomeMonths, incomeRecent, recentAcquisitions, thirdPartyAssets, propertyDetail, partyMembershipInWindow, partyNamesInWindow, questionnaireFamilySsns, civilFamilySsns, familyCompareDetail, cashDetail, subcultureDetail, declRelatives, declPartyNames, declHasParty, declPositions, workPositionsInWindow, hasPartyMembership, declWindowDetail } from '../rules/integrity.js';
import { samePersonName } from '../rules/common.js';

const ssnOf = (profileId) => byInstance('de_profile', profileId)?.ssn;

/** EPD աղյուսակներ, որոնց վրա կառուցիչում թույլատրված են ագրեգատներ (COM-04) */
export const directionTables = {
  declarations: [
    'de_financialmeanscash', 'de_financialmeansbankaccountbalances', 'de_financialmeanselectronicaccountsandcryptocurrencies',
    'de_loansanddepositsloandetails', 'de_loansanddepositsdepositdetails', 'de_revenuesincomes', 'de_revenuesremainingprincipals',
    'de_realestatedetails', 'de_vehicledetails', 'de_expensesdetails', 'de_contractsupon5mlndetails', 'de_membershipinpartiesdetails',
  ],
  gifts: [],
  parties: [],
  integrity: [
    'de_integrityworkpositions', 'de_integrityinterestspublicofficerelatives', 'de_integrityinterestspartymembership',
    'de_integrityliabilitydisciplinary', 'de_integrityliabilitydisciplinaryadditionalinformation', 'de_integrityliabilityadministrativeadditionalinformation', 'de_integrityliabilityconviction', 'de_integrityliabilityrevocatedconviction',
    'de_integrityliabilityunfulfilledterminatedprosecutions', 'de_integrityliabilityadministrative',
    'de_integrityliabilitycivilcaseparticipation', 'de_integrityfinancialmeanscash', 'de_integrityfinancialmeansbankaccountbalances',
  ],
};

/**
 * Աղյուսակների կարճ տերմիններ կառուցիչի համար. count(bank_accounts)՝ count(de_financialmeansbankaccountbalances)-ի փոխարեն։
 * EPD անունները նույնպես շարունակում են աշխատել։
 */
export const TABLE_ALIASES = {
  declarations: [
    { alias: 'cash', table: 'de_financialmeanscash', label: 'Կանխիկ դրամական միջոցներ' },
    { alias: 'bank_accounts', table: 'de_financialmeansbankaccountbalances', label: 'Բանկային հաշիվների մնացորդներ' },
    { alias: 'e_accounts', table: 'de_financialmeanselectronicaccountsandcryptocurrencies', label: 'Էլեկտրոնային հաշիվներ և կրիպտոարժույթ' },
    { alias: 'loans_given', table: 'de_loansanddepositsloandetails', label: 'Տրամադրված փոխառություններ' },
    { alias: 'deposits', table: 'de_loansanddepositsdepositdetails', label: 'Ավանդներ' },
    { alias: 'incomes', table: 'de_revenuesincomes', label: 'Եկամուտներ' },
    { alias: 'loan_balances', table: 'de_revenuesremainingprincipals', label: 'Վարկերի և փոխառությունների մնացորդներ' },
    { alias: 'realestate', table: 'de_realestatedetails', label: 'Անշարժ գույք' },
    { alias: 'vehicles', table: 'de_vehicledetails', label: 'Տրանսպորտային միջոցներ' },
    { alias: 'expenses', table: 'de_expensesdetails', label: 'Ծախսեր' },
    { alias: 'contracts', table: 'de_contractsupon5mlndetails', label: '5 մլն դրամից ավել պայմանագրեր' },
    { alias: 'party_membership', table: 'de_membershipinpartiesdetails', label: 'Կուսակցական անդամակցություն' },
  ],
  gifts: [],
  parties: [],
  integrity: [
    { alias: 'work_positions', table: 'de_integrityworkpositions', label: 'Աշխատանքային գործունեություն' },
    { alias: 'official_relatives', table: 'de_integrityinterestspublicofficerelatives', label: 'Պետական պաշտոն զբաղեցնող հարազատներ' },
    { alias: 'party_membership', table: 'de_integrityinterestspartymembership', label: 'Կուսակցական անդամակցություն' },
    { alias: 'disciplinary', table: 'de_integrityliabilitydisciplinary', label: 'Կարգապահական պատասխանատվություն' },
    { alias: 'disciplinary_info', table: 'de_integrityliabilitydisciplinaryadditionalinformation', label: 'Կարգապահական պատասխանատվություն. լրացուցիչ տեղեկություններ' },
    { alias: 'convictions', table: 'de_integrityliabilityconviction', label: 'Դատվածություն' },
    { alias: 'revoked_convictions', table: 'de_integrityliabilityrevocatedconviction', label: 'Հանված կամ մարված դատվածություն' },
    { alias: 'prosecutions', table: 'de_integrityliabilityunfulfilledterminatedprosecutions', label: 'Քրեական հետապնդում չիրականացնելու/դադարեցնելու որոշումներ' },
    { alias: 'administrative', table: 'de_integrityliabilityadministrative', label: 'Վարչական պատասխանատվություն' },
    { alias: 'administrative_info', table: 'de_integrityliabilityadministrativeadditionalinformation', label: 'Վարչական պատասխանատվություն. լրացուցիչ տեղեկություններ' },
    { alias: 'civil_cases', table: 'de_integrityliabilitycivilcaseparticipation', label: 'Քաղաքացիական գործերին մասնակցություն' },
    { alias: 'cash', table: 'de_integrityfinancialmeanscash', label: 'Կանխիկ դրամական միջոցներ' },
    { alias: 'bank_accounts', table: 'de_integrityfinancialmeansbankaccountbalances', label: 'Բանկային հաշիվների մնացորդներ' },
  ],
};

/** Կարճ տերմին կամ EPD անուն → EPD աղյուսակ (null՝ եթե ուղղության համար թույլատրված չէ) */
export function resolveTable(direction, name) {
  const a = TABLE_ALIASES[direction]?.find((x) => x.alias === name);
  if (a) return a.table;
  return directionTables[direction]?.includes(name) ? name : null;
}

/** Աղյուսակի հայերեն անվանում (կարճ տերմինով կամ EPD անունով) */
export function tableLabel(direction, name) {
  const t = resolveTable(direction, name);
  return TABLE_ALIASES[direction]?.find((x) => x.table === t)?.label || t;
}

/** Տույժերի ստուգման տվյալներ (DEC-R3, DEC-R4). ընտանիքի ընդհանուր կազմում կիրառելի չէ */
function penaltyCheckOf(s) {
  if (!s.penaltyCheck) throw new NotApplicable('Ընտանիքի ընդհանուր կազմ. տույժերը կիրառվում են անձի առանձին հայտարարագրի վրա');
  return s.penaltyCheck;
}
function penaltiesLoaded(s) {
  const pc = penaltyCheckOf(s);
  if (!pc.loaded) throw new NotEvaluated('Տույժերի տվյալները մուտքագրված չեն (COM-11). «Արտաքին ֆայլեր → Տույժեր»');
  return pc;
}

/** Ընտանիքի ընդհանուր կազմի գումար (DEC-R6). անհատական հաշվարկում (եթե ընտանիքի կազմով հաշվարկ կա)՝ կիրառելի չէ */
function familyTotal(s, f) {
  if (!s.familyTotal) throw new NotApplicable('Գնահատվում է ընտանիքի ընդհանուր կազմով (հայտարարատու և ընտանիքի անդամներ)');
  return f(s);
}
/** Հայտարարագրում նշված մերձավոր ազգականների քանակ ըստ տեսակի (c_relativetype) */
/** Աղյուսակի մեկ դաշտի գումար ՀՀ դրամով (հաշվարկի շրջանակի տողեր, ճշգրտումներով, առանց մերժվածների) */
const fieldSum = (s, table, tab, f) => s.exp.rows(table).filter((r) => r.tabtype === tab).reduce((a, r) => a + (amd(r, f) || 0), 0);
const relativesOf = (s, types) => profileChildren('de_profilerelatives', s.decls[0].declarant).filter((r) => types.includes(r.relativetype)).length;

function sumExt(ids, fn) {
  return ids.reduce((s, id) => s + fn(id), 0);
}

/** Հաշվարկի ենթադրություններ՝ փոփոխականների նկարագրություններում (ՔԿԱԳ, տույժեր) */
const CIVIL_NOTE = 'Հաշվի են առնվում միայն մինչև հաշվետու տարվա վերջը կատարված ակտերը։ Ամուսինը՝ ընթացիկ (նախկինը և նրա ծնողները հաշվի չեն առնվում), երեխաները՝ բոլորը՝ անկախ տարիքից, խորթ եղբայրները/քույրերը ներառվում են։ Ծնողները՝ հայտարարատուի ծննդյան ակտից, եղբայրները/քույրերը՝ ծնողների ՀԾՀ-ով լրացուցիչ հարցումներով, խնամիները՝ ամուսնու ՀԾՀ-ով. ծննդյան ակտը ՔԿԱԳ-ում չլինելու դեպքում համապատասխան քանակը 0 է։ Մահացածները հաշվի չեն առնվում. ստուգվում է ՔԿԱԳ-ի մահվան ակտով՝ հայտարարագրի ներկայացման (հրապարակման) օրվա դրությամբ, ՀԾՀ չունեցող անձի մահը չի ստուգվում։ ՔԿԱԳ-ի պատասխանում ակտի տեսակը և հարցվող անձի դերը նշված չեն (Q-49). ենթադրվում են լրացված դաշտերից։ Կիրառելի է միայն պաշտոնատար անձի առանձին հաշվարկում';
const PENALTY_NOTE = 'Տույժերը վարվում են մոդուլում («Արտաքին ֆայլեր → Տույժեր», COM-11). առանց դրանց՝ «չի գնահատվել»։ Տույժը հայտարարագրի հետ կապվում է ՀԾՀ-ով (պրոֆիլից), տարով և հայտարարագրի տեսակով (և հայտարարատուի տեսակով, եթե նշված է)։ Հաշվվում են ցանկացած տեսակի հայտարարագրերը (տարեկան, ստանձնելու, դադարեցնելու). մեկ անգամ գրանցված դեպքը կիրառվում է այդ և հաջորդ բոլոր տարիների տարեկան հայտարարագրերի վրա։ Ներկայացված է համարվում միայն հրապարակված հայտարարագիրը։ Ընտանիքի անդամի տույժը կիրառվում է նրա առանձին հաշվարկում, ընտանիքի ընդհանուր կազմում կիրառելի չէ';

export const METRICS = {
  declarations: {
    levels: { scope: 'Հայտարարագիր (առանձին և ընտանիքի կազմով հաշվարկ)' },
    doc: [
      // ── պարզ փոփոխականներ (բարդերի բաղադրիչներ). աղյուսակի մեկ դաշտ՝ տողերի գումար ՀՀ դրամով, «առկա» ցանկ
      ...[
        ['bank', 'de_financialmeansbankaccountbalances', TAB.bankAvailable, 'Բանկային հաշիվներ'],
        ['eacc', 'de_financialmeanselectronicaccountsandcryptocurrencies', TAB.eaccAvailable, 'Էլեկտրոնային հաշիվներ և կրիպտոարժույթ'],
        ['deposits', 'de_loansanddepositsdepositdetails', TAB.depositAvailable, 'Ավանդներ'],
        ['loans_given', 'de_loansanddepositsloandetails', TAB.loanGiven, 'Տրամադրված փոխառություններ'],
      ].flatMap(([k, table, tab, label]) => [
        { key: `${k}_start`, label: `${label} տարեսկզբին`, source: `${table}.amountatbeginningofyear`, get: (s) => fieldSum(s, table, tab, 'amountatbeginningofyear') },
        { key: `${k}_end`, label: `${label} տարեվերջին`, source: `${table}.amountatendofyear`, get: (s) => fieldSum(s, table, tab, 'amountatendofyear') },
      ]),
      { key: 'realestate_acquired', label: 'Ձեռք բերված անշարժ գույք', note: 'Ձեռք բերված անշարժ գույքի գործարքի գումար', source: 'de_realestatedetails.dealamount (ձեռք բերված)', get: (s) => fieldSum(s, 'de_realestatedetails', TAB.realestateAcquired, 'dealamount') },
      { key: 'vehicles_acquired', label: 'Ձեռք բերված տրանսպորտային միջոցներ', note: 'Ձեռք բերված տրանսպորտային միջոցների գործարքի գումար', source: 'de_vehicledetails.dealamount (ձեռք բերված)', get: (s) => fieldSum(s, 'de_vehicledetails', TAB.vehicleAcquired, 'dealamount') },
      { key: 'realestate_alienated', label: 'Օտարված անշարժ գույք', note: 'Օտարված անշարժ գույքի գործարքի գումար', source: 'de_realestatedetails.dealamount (օտարված)', get: (s) => fieldSum(s, 'de_realestatedetails', TAB.realestateAlienated, 'dealamount') },
      { key: 'vehicles_alienated', label: 'Օտարված տրանսպորտային միջոցներ', note: 'Օտարված տրանսպորտային միջոցների գործարքի գումար', source: 'de_vehicledetails.dealamount (օտարված)', get: (s) => fieldSum(s, 'de_vehicledetails', TAB.vehicleAlienated, 'dealamount') },
      // ── բարդ փոփոխականներ
      { key: 'money_start', label: 'Դրամական միջոցներ տարեսկզբին', note: 'Դս — դրամական միջոցներ տարեսկզբին', get: (s) => s.exp.Ds },
      { key: 'money_end', label: 'Դրամական միջոցներ տարեվերջին', note: 'Դվ — դրամական միջոցներ տարեվերջին', get: (s) => s.exp.Dv },
      { key: 'income', label: 'Տարվա եկամուտներ', note: 'Ե — տարվա եկամուտներ', source: 'de_revenuesincomes.amount (բոլոր տեսակները) + մասնագետի ավելացրած օտարումներ', get: (s) => s.exp.E },
      { key: 'acquisitions', label: 'Ձեռք բերված գույք', note: 'Գ — ձեռք բերված գույք', get: (s) => s.exp.G },
      { key: 'loans_deposits_start', label: 'Փոխառություններ և ավանդներ տարեսկզբին', note: 'Փս — փոխառություններ և ավանդներ տարեսկզբին', get: (s) => s.exp.Ps },
      { key: 'loans_deposits_end', label: 'Փոխառություններ և ավանդներ տարեվերջին', note: 'Փվ — փոխառություններ և ավանդներ տարեվերջին', get: (s) => s.exp.Pv },
      { key: 'expense_annual', label: 'Ընթացիկ տարեկան ծախս', note: 'ԸՏԾ — ընթացիկ տարեկան ծախս', get: (s) => s.exp.annual },
      { key: 'expense_monthly', label: 'Միջին ամսական ծախս', note: 'ՄԱԾ — միջին ամսական ծախս', get: (s) => s.exp.monthly },
      { key: 'cash_start', label: 'Կանխիկ տարեսկզբին', note: 'Կանխիկ դրամական միջոցներ («առկա» ցանկ)', source: 'de_financialmeanscash.amountatbeginningofyear', get: (s) => s.exp.cashStart },
      { key: 'cash_end', label: 'Կանխիկ տարեվերջին', note: 'Կանխիկ դրամական միջոցներ («առկա» ցանկ)', source: 'de_financialmeanscash.amountatendofyear', get: (s) => s.exp.cashEnd },
      { key: 'noncash_start', label: 'Անկանխիկ միջոցներ և ավանդներ տարեսկզբին', note: 'Բանկային հաշիվներ, էլեկտրոնային հաշիվներ և կրիպտոարժույթ, ավանդներ («առկա» ցանկեր)', get: (s) => s.exp.noncashStart },
      { key: 'noncash_end', label: 'Անկանխիկ միջոցներ և ավանդներ տարեվերջին', note: 'Բանկային հաշիվներ, էլեկտրոնային հաշիվներ և կրիպտոարժույթ, ավանդներ («առկա» ցանկեր)', get: (s) => s.exp.noncashEnd },
      { key: 'prev_savings', detailKey: 'savings', detail: savingsDetail, label: 'Նախորդ տարիների խնայողություն', note: 'Նախորդ բոլոր տարիների խնայողություն՝ Σ (եկամուտ − ընթացիկ տարեկան ծախս). Նախորդ բոլոր տարիների հրապարակված տարեկան հայտարարագրերով (Q-25). նախորդ հայտարարագիր չլինելու դեպքում՝ 0', get: (s) => s.prevSavings.total },
      { key: 'loans_received', detailKey: 'loans', detail: loansDetail, label: 'Ստացված վարկեր և փոխառություններ', note: 'Տարվա ընթացքում ստացված վարկեր և փոխառություններ (եկամտի տեսակ 13). Ներառում է և՛ բանկային վարկերը, և՛ փոխառությունները', source: 'de_revenuesincomes.amount (եկամտի տեսակ 13)', get: (s) => s.exp.loansReceived },
      { key: 'manual_acquisitions', label: 'Մասնագետի ավելացրած ձեռքբերումներ', note: 'Ձեռքբերումներ՝ մասնագետի ավելացրած («Հայտարարագրի ճշգրտումներ», DEC-10)', source: 'Մոդուլ. հայտարարագրի ճշգրտումներ (ձեռքբերում)', get: (s) => s.exp.manualAcquisitions },
      { key: 'manual_alienations', label: 'Մասնագետի ավելացրած օտարումներ', note: 'Օտարումներ՝ մասնագետի ավելացրած («Հայտարարագրի ճշգրտումներ», DEC-10). ներառված են եկամուտներում', source: 'Մոդուլ. հայտարարագրի ճշգրտումներ (օտարում)', get: (s) => s.exp.manualAlienations },
      { key: 'loans_received_nonmortgage', detailKey: 'loans', detail: loansDetail, label: 'Ստացված վարկեր և փոխառություններ (բացի հիփոթեքայինից)', note: 'Տարվա ընթացքում ստացված վարկեր և փոխառություններ, բացի հիփոթեքայիններից (DEC-R5). Հիփոթեքային է համարվում ստացված վարկի այն տողը, որի տեքստում (նկարագրություն, վճարող, կապի բնույթ) կա «Հիփոթեքի բանալի բառեր» համակարգային փոփոխականի բառերից որևէ մեկը (բառի մաս, առանց մեծատառ/փոքրատառ տարբերության)։ EPD-ում հիփոթեքի առանձին նշան չկա. չմարված վարկերի տվյալները չեն օգտագործվում, քանի որ դրանք կարող են վերցված լինել նախորդ տարիներին', get: (s) => receivedLoans(s).otherSum },
      // ընտանիքի ընդհանուր կազմով (հայտարարատու + ընտանիքի անդամներ) գումարներ (DEC-R6). մյուս հաշվարկներում կիրառելի չեն
      ...[['cash_start', 'Կանխիկ տարեսկզբին', (s) => s.exp.cashStart], ['cash_end', 'Կանխիկ տարեվերջին', (s) => s.exp.cashEnd],
        ['noncash_start', 'Անկանխիկ միջոցներ և ավանդներ տարեսկզբին', (s) => s.exp.noncashStart], ['noncash_end', 'Անկանխիկ միջոցներ և ավանդներ տարեվերջին', (s) => s.exp.noncashEnd],
        ['prev_savings', 'Նախորդ տարիների խնայողություն', (s) => s.prevSavings.total]]
        .map(([k, label, f]) => ({ key: `family_${k}`, ...(k === 'prev_savings' ? { detailKey: 'savings', detail: savingsDetail } : {}), label: `Ընտանիքի ${label.charAt(0).toLocaleLowerCase('hy')}${label.slice(1)}`, note: `${label}՝ ընտանիքի ընդհանուր կազմով (հայտարարատու և ընտանիքի անդամներ). գնահատվում է ընտանիքի ընդհանուր կազմով հաշվարկում (ընտանիքի անդամներ չլինելու դեպքում՝ հայտարարատուի հաշվարկում), անհատական հաշվարկներում կիրառելի չէ${k.startsWith('noncash') ? '։ Բանկային հաշիվներ, էլեկտրոնային հաշիվներ և կրիպտոարժույթ, ավանդներ («առկա» ցանկեր)' : k === 'prev_savings' ? '։ Նախորդ բոլոր տարիների հրապարակված տարեկան հայտարարագրերով՝ Σ (եկամուտ − ընթացիկ տարեկան ծախս) (Q-25)' : ''}`, get: (s) => familyTotal(s, f) })),
      { key: 'salary_income', label: 'Հայտարարագրված աշխատավարձ', source: 'de_revenuesincomes.amount (եկամտի տեսակ 1)', get: (s) => s.exp.salary },
      { key: 'declared_expenses', label: 'Հայտարարագրված ծախսեր', source: 'de_expensesdetails.amount', get: (s) => s.exp.declaredExpenses },
      { key: 'alienations', label: 'Օտարված գույքի գումար', get: (s) => s.exp.alienations },
      { key: 'realestate_count', label: 'Անշարժ գույքերի քանակ (հայտարարագիր)', note: 'Հայտարարագրված անշարժ գույքերի քանակ (առկա և ձեռք բերված)', get: (s) => s.exp.realestateOwned },
      { key: 'vehicle_count', label: 'Տրանսպորտային միջոցների քանակ (հայտարարագիր)', note: 'Հայտարարագրված տրանսպորտային միջոցների քանակ (առկա և ձեռք բերված)', get: (s) => s.exp.vehiclesOwned },
      { key: 'persons', label: 'Անձանց թիվ', note: 'Անձանց թիվ հաշվարկում', get: (s) => s.persons },
      { key: 'family_members_count', label: 'Ընտանիքի անդամներ (հայտարարագիր)', note: 'Հայտարարագրում նշված ընտանիքի անդամների քանակ', get: (s) => profileChildren('de_profilefamilymembers', s.decls[0].declarant).length },
      { key: 'adult_children_count', label: 'Չափահաս զավակներ (հայտարարագիր)', note: 'Հայտարարագրում նշված չափահաս զավակներ (մերձավոր ազգական, տեսակ 2)', get: (s) => relativesOf(s, [2]) },
      { key: 'parents_count', label: 'Ծնողներ (հայտարարագիր)', note: 'Հայտարարագրում նշված ծնողներ (տեսակ 1)', get: (s) => relativesOf(s, [1]) },
      { key: 'siblings_count', label: 'Եղբայրներ և քույրեր (հայտարարագիր)', note: 'Հայտարարագրում նշված եղբայրներ և քույրեր (տեսակ 3, 4)', get: (s) => relativesOf(s, [3, 4]) },
      { key: 'relatives_count', label: 'Մերձավոր ազգականներ (հայտարարագիր)', note: 'Հայտարարագրում նշված մերձավոր ազգականներ՝ ծնողներ + եղբայրներ/քույրեր (տեսակ 1, 3, 4)', get: (s) => relativesOf(s, [1, 3, 4]) },
      { key: 'inlaws_count', label: 'Խնամիներ (հայտարարագիր)', note: 'Հայտարարագրում նշված խնամիներ՝ ամուսնու ծնողներ (տեսակ 5)', get: (s) => relativesOf(s, [5]) },
      { key: 'is_published', statusOnly: true, detailKey: 'penalties', detail: penaltyDetail, label: 'Հայտարարագիրը հրապարակված է', note: 'Հայտարարագիրը ներկայացված (հրապարակված) է (1/0). EPD-ից ստացվում են միայն հրապարակված հայտարարագրերը (DEC-13), ուստի 0 է միայն «Հայտարարագիր չկա (տույժ)» տողի համար', get: (s) => (penaltyCheckOf(s).status === 'published' ? 1 : 0) },
      { key: 'year', label: 'Հաշվետու տարի', get: (s) => s.year },
    ],
    ext: [
      { key: 'pek_income_year', service: 'pek', label: 'ՊԵԿ. եկամուտ հաշվետու տարում', note: 'ՊԵԿ. աշխատավարձ և քաղաքացիաիրավական եկամուտ հաշվետու տարում (հաշվարկի անձանց գումար)',
        get: (s, x) => sumExt(s.profiles, (pid) => { const ssn = ssnOf(pid); if (!ssn) return 0; const r = x.get('pekIncomeForYear', ssn, s.year); x.snap(r.snapshot); return r.value; }) },
      { key: 'cadastre_owned_count', service: 'cadastre', label: 'Կադաստր. գույքերի քանակ', note: 'Կադաստր. սեփականության իրավունքով գույքերի քանակ տարեվերջին',
        get: (s, x) => sumExt(s.profiles, (pid) => { const ssn = ssnOf(pid); if (!ssn) return 0; const r = x.get('cadastreOwnedCount', ssn, `${s.year}-12-31`); x.snap(r.snapshot); return r.value; }) },
      { key: 'vehicles_count', service: 'police', label: 'ՃՈ. տրանսպորտային միջոցների քանակ', note: 'ՃՈ. հաշվառված տրանսպորտային միջոցների քանակ տարեվերջին',
        get: (s, x) => sumExt(s.profiles, (pid) => { const ssn = ssnOf(pid); if (!ssn) return 0; const r = x.get('policeVehiclesCount', ssn, `${s.year}-12-31`); x.snap(r.snapshot); return r.value; }) },
      { key: 'civil_spouse_count', service: 'civil', detailKey: 'civil', detail: civilDetail, label: 'ՔԿԱԳ. ամուսին/կին', note: `ՔԿԱԳ. ամուսին/կին (ընթացիկ, մինչև հաշվետու տարվա վերջը). ${CIVIL_NOTE}`,
        get: (s, x) => civilKinshipOfScope(s, x).spouses.length },
      { key: 'civil_children_count', service: 'civil', detailKey: 'civil', detail: civilDetail, label: 'ՔԿԱԳ. երեխաներ', note: `ՔԿԱԳ. երեխաների քանակ (ծննդյան ակտերով, մինչև հաշվետու տարվա վերջը). ${CIVIL_NOTE}`,
        get: (s, x) => civilKinshipOfScope(s, x).children.length },
      { key: 'civil_family_count', service: 'civil', detailKey: 'civil', detail: civilDetail, label: 'ՔԿԱԳ. ընտանիքի անդամներ', note: `ՔԿԱԳ. ընտանիքի անդամներ՝ ամուսին/կին + երեխաներ. ${CIVIL_NOTE}`,
        get: (s, x) => civilKinshipOfScope(s, x).civil.family },
      { key: 'civil_parents_count', service: 'civil', detailKey: 'civil', detail: civilDetail, label: 'ՔԿԱԳ. ծնողներ', note: `ՔԿԱԳ. ծնողներ (հայտարարատուի ծննդյան ակտից). ${CIVIL_NOTE}`,
        get: (s, x) => civilKinshipOfScope(s, x).civil.parents },
      { key: 'civil_siblings_count', service: 'civil', detailKey: 'civil', detail: civilDetail, label: 'ՔԿԱԳ. եղբայրներ և քույրեր', note: `ՔԿԱԳ. եղբայրներ և քույրեր (ծնողների ծննդյան ակտերով). ${CIVIL_NOTE}`,
        get: (s, x) => civilKinshipOfScope(s, x).civil.siblings },
      { key: 'civil_relatives_count', service: 'civil', detailKey: 'civil', detail: civilDetail, label: 'ՔԿԱԳ. մերձավոր ազգականներ', note: `ՔԿԱԳ. մերձավոր ազգականներ՝ ծնողներ + եղբայրներ/քույրեր. ${CIVIL_NOTE}`,
        get: (s, x) => civilKinshipOfScope(s, x).civil.relatives },
      { key: 'civil_inlaws_count', service: 'civil', detailKey: 'civil', detail: civilDetail, label: 'ՔԿԱԳ. խնամիներ', note: `ՔԿԱԳ. խնամիներ՝ ամուսնու/կնոջ ծնողներ. ${CIVIL_NOTE}`,
        get: (s, x) => civilKinshipOfScope(s, x).civil.inlaws },
      { key: 'penalty_late_count', service: 'penalties', detailKey: 'penalties', detail: penaltyDetail, statusOnly: true, label: 'Տույժից հետո ներկայացված հայտարարագրեր', note: `Տույժեր. անձի հայտարարագրեր (ցանկացած տեսակի, այս և նախորդ տարիների), որոնք ներկայացվել են վարչական տույժից հետո. ${PENALTY_NOTE}։ Ուշացում՝ հրապարակման ամսաթիվը (publishedon) ուշ է ՎԻՎ Ա ամսաթվից`,
        get: (s) => penaltiesLoaded(s).late.length },
      { key: 'penalty_unsubmitted_count', service: 'penalties', detailKey: 'penalties', detail: penaltyDetail, statusOnly: true, label: 'Տույժից հետո էլ չներկայացված հայտարարագրեր', note: `Տույժեր. անձի հայտարարագրեր (ցանկացած տեսակի, այս և նախորդ տարիների), որոնք չեն ներկայացվել նույնիսկ վարչական տույժից հետո. ${PENALTY_NOTE}։ EPD-ից չստացված հայտարարագիրը (չկա, սևագիր է կամ ուղղման ընթացքում, DEC-13) համարվում է չներկայացված, ավելի ուշ հրապարակվելու դեպքում դառնում է ուշացում։ Չստացված տարեկան հայտարարագրի համար ցանկում ավելանում է «Հայտարարագիր չկա (տույժ)» տող`,
        get: (s) => penaltiesLoaded(s).unsubmitted.length },
    ],
  },
  gifts: {
    levels: { gift: 'Նվերի ձևաթուղթ' },
    doc: [
      { key: 'amount_amd', detailKey: 'amount', detail: giftAmountDetail, label: 'Նվերի արժեք', note: 'Նվերի արժեքը ՀՀ դրամով', get: (g) => g.gift.amount_amd },
      { key: 'count_year', label: 'Նվերների քանակ (ստացման տարի)', note: 'Ստացողի նվերների քանակ ստացման տարում', get: (g) => g.agg.countYear },
      { key: 'count_prev_year', label: 'Նվերների քանակ (նախորդ տարի)', note: 'Ստացողի նվերների քանակ նախորդ տարում', get: (g) => g.agg.countPrevYear },
      { key: 'value_year', label: 'Նվերների արժեք (ստացման տարի)', note: 'Ստացողի նվերների արժեք ստացման տարում', get: (g) => g.agg.valueYear },
      { key: 'value_prev_year', label: 'Նվերների արժեք (նախորդ տարի)', note: 'Ստացողի նվերների արժեք նախորդ տարում', get: (g) => g.agg.valuePrevYear },
      { key: 'giver_is_legal', label: 'Նվիրատուն իրավաբանական անձ է', note: 'Նվիրատուն իրավաբանական անձ է (1/0)', get: (g) => (g.gift.givertype === 2 ? 1 : 0) },
      { key: 'giver_name', type: 'list', label: 'Նվիրատուի անվանում', note: 'Իրավաբանական անձի անվանումը կամ ֆիզիկական անձի անուն-ազգանունը (մեկ տարրով ցուցակ՝ missing()/common()-ի համար)', get: giverName },
      { key: 'peer_min', detailKey: 'peer', detail: peerDetail, label: 'Նույն մակարդակի նվազագույն արժեք', note: 'Նույն պաշտոնի տեսակի և ենթադասակարգման նվերների նվազագույն արժեք (տարում, 0 և դատարկ արժեքները բացառված)', get: peerMin },
      { key: 'peer_median', detailKey: 'peer', detail: peerDetail, label: 'Նույն մակարդակի մեդիան արժեք', note: 'Նույն պաշտոնի տեսակի և ենթադասակարգման նվերների մեդիան արժեք (տարում, 0 և դատարկ արժեքները բացառված). զույգ քանակի դեպքում՝ երկու միջին արժեքների միջինը', get: peerMedian },
      { key: 'ai_value_min', detailKey: 'ai', detail: aiDetail, label: 'AI գնահատված արժեք՝ նվազագույն', note: 'EPD-ի AI գնահատականի նվազագույն արժեքը ՀՀ դրամով (de_giftpriceevaluation.estimatedvaluemin_amd). գնահատական չլինելու կամ արժեքը որոշել չհաջողվելու դեպքում՝ «չի գնահատվել»', get: aiValueMin },
      { key: 'ai_value', detailKey: 'ai', detail: aiDetail, label: 'AI գնահատված արժեք՝ առավել հավանական', note: 'EPD-ի AI գնահատականի առավել հավանական արժեքը ՀՀ դրամով (de_giftpriceevaluation.estimatedvalue_amd)', get: aiValue },
      { key: 'ai_value_max', detailKey: 'ai', detail: aiDetail, label: 'AI գնահատված արժեք՝ առավելագույն', note: 'EPD-ի AI գնահատականի առավելագույն արժեքը ՀՀ դրամով (de_giftpriceevaluation.estimatedvaluemax_amd)', get: aiValueMax },
      { key: 'year', label: 'Ստացման տարի', get: (g) => g.gift.receiptyear },
    ],
    ext: [
      { key: 'civil_kin_names', type: 'list', service: 'civil', detailKey: 'civilkin', detail: civilKinDetail, label: 'ՔԿԱԳ. ստացողի ազգականներ', note: 'ՔԿԱԳ. նվեր ստացողի ընտանիքի անդամների (ամուսին/կին, երեխաներ), մերձավոր ազգականների (ծնողներ, եղբայրներ/քույրեր) և խնամիների (ամուսնու/կնոջ ծնողներ) անուն-ազգանունները՝ նվերի ստացման օրվա դրությամբ. յուրաքանչյուր ազգական՝ երկու ձևով (առանց հայրանվան և հայրանունով), որպեսզի նվիրատուն համընկնի՝ անկախ հայրանվան նշված լինելուց (նույն սահմանումները, ինչ DEC-R2-ում)', get: civilKinNames },
    ],
    // ստացողի հայտարարագրերը
    decl: [
      { key: 'contract_parties', type: 'list', detailKey: 'contracts', detail: (g, x, env) => contractsDetail(g, env), label: 'Ստացողի 5 մլն դրամից ավել պայմանագրերի կողմեր', note: 'Ստացողի տվյալ (ստացման) և նախորդ N տարիների (var.gift_contract_years) տարեկան հայտարարագրերի «5 մլն դրամից ավել պայմանագրեր» բաժնի պայմանագրերի մյուս կողմերը (պետական մարմին, համայնք, counterpartname)', get: (g, x, env) => contractParties(g, env) },
    ],
  },
  parties: {
    levels: { person: 'Ֆիզիկական անձ (վճարող)', report: 'Կուսակցության հաշվետվություն' },
    // վճարողի հաշվետու տարվա տարեկան հայտարարագիր (կապը՝ ՀԾՀ-ով)
    decl: [
      { key: 'expense_annual', level: 'person', detailKey: 'declexp', detail: declExpenseDetail, label: 'Վճարողի ընթացիկ տարեկան ծախս (ԸՏԾ)', note: 'Վճարողի հաշվետու տարվա տարեկան հայտարարագրի ԸՏԾ՝ անհատական հաշվարկով (միայն անձի տողերը), նույն բանաձևով և ճշգրտումներով, ինչ հայտարարագրերում (4.1). կապը՝ ՀԾՀ-ով. հայտարարագիր չկա՝ դատարկ (կանոնը չի աշխատում)', get: declExpenseAnnual },
    ],
    doc: [
      { key: 'total_payments', level: 'person', detailKey: 'payments', detail: paymentsDetail, label: 'Անձի վճարումներ (ընդամենը)', note: 'Անձի վճարումների ընդհանուր գումար (բոլոր կուսակցություններ)', get: (p) => p.total },
      { key: 'monetary_donations', level: 'person', label: 'Դրամական նվիրատվություններ', get: (p) => p.sumBy.monetary || 0 },
      { key: 'nonmonetary_donations', level: 'person', label: 'Ոչ դրամական նվիրատվություններ', get: (p) => p.sumBy.nonmonetary || 0 },
      { key: 'membership_fees', level: 'person', label: 'Անդամավճարներ', get: (p) => p.sumBy.membership || 0 },
      { key: 'entry_fees', level: 'person', label: 'Մուտքի վճարներ', get: (p) => p.sumBy.entry || 0 },
      { key: 'parties_count', level: 'person', label: 'Կուսակցությունների քանակ', note: 'Կուսակցությունների քանակ, որոնց վճարել է', get: (p) => new Set(p.payments.map((x) => x.partyId)).size },
      { key: 'has_ssn', level: 'person', label: 'Անձը նույնականացված է ՀԾՀ-ով', note: 'identitydocumentnumber-ը ՀԾՀ է՝ 10 նիշանոց թիվ (1/0). անձնագրի, ՀԾՀ չստանալու տեղեկանքի կամ դատարկ համարի դեպքում՝ 0. նույն անձի վճարումները միավորվում են ըստ ՀԾՀ-ի (PAR-02)', get: (p) => (PARTY_POLICY.isSsn(p.identifier) ? 1 : 0) },
      { key: 'is_declarant', level: 'person', label: 'Վճարողը հայտարարատու է', note: 'Վճարողի ՀԾՀ-ով EPD-ում կա տարեկան հայտարարագիր (1/0)', get: (p) => (p.declarantProfile ? 1 : 0) },
      { key: 'has_identifier', level: 'person', label: 'Նույնականացնող համարը լրացված է', note: 'identitydocumentnumber լրացված է (1/0)', get: (p) => (p.identifier ? 1 : 0) },
      { key: 'cash_begin', level: 'report', label: 'Մնացորդ տարվա սկզբին', note: 'Դրամական միջոցների մնացորդ տարվա սկզբին', get: (r) => r.cashflow?.amountatbeginningofyear || 0 },
      { key: 'incomes_total', level: 'report', label: 'Ընդամենը դրամական մուտքեր', get: (r) => r.incomesTotal },
      { key: 'expenditures_total', level: 'report', label: 'Ընդամենը դրամական ելքեր', note: 'Ընդամենը դրամական ելքեր (monetaryexpenditurestotal)', get: (r) => r.cashflow?.monetaryexpenditurestotal || 0 },
      { key: 'amount_correction', level: 'report', label: 'Փոխարժեքային տարբերություններ', note: 'amountcorrection (ենթադրաբար՝ փոխարժեքային տարբերություններ)', get: (r) => r.cashflow?.amountcorrection || 0 },
      { key: 'realestate_donation_rows', level: 'report', detailKey: 'realestate', detail: (r, x, env) => realEstateUseDetail(r, env), label: 'Անշարժ գույքի օգտագործում. նվիրատվություն առաջացնող տողեր', note: '2.4 աղյուսակի այն տողերի քանակը, որոնցում անհատույց կամ շուկայականից ցածր գնով օգտագործումից առաջանում է ոչ դրամական նվիրատվություն (շուկայական արժեք = կադաստրային արժեք × var.party_realestate_pct × օրեր / տարվա օրեր, ցածր գին՝ շեղումը > var.party_rent_deviation)', get: (r, x, env) => realEstateUse(r, env).filter((y) => y.donation > 0).length },
      { key: 'realestate_donation_total', level: 'report', detailKey: 'realestate', detail: (r, x, env) => realEstateUseDetail(r, env), label: 'Անշարժ գույքի օգտագործում. հաշվարկված նվիրատվություն', note: '2.4 աղյուսակի տողերից հաշվարկված ոչ դրամական նվիրատվությունների գումարը (ՀՀ դրամ)', get: (r, x, env) => realEstateUse(r, env).reduce((s, y) => s + y.donation, 0) },
      { key: 'realestate_underreported_rows', level: 'report', detailKey: 'realestate', detail: (r, x, env) => realEstateUseDetail(r, env), label: 'Անշարժ գույքի օգտագործում. թերի նշված նվիրատվությամբ տողեր', note: '2.4 աղյուսակի այն տողերի քանակը, որոնցում հաշվարկված նվիրատվությունը մեծ է կուսակցության նշած ոչ դրամական մուտքից (nonmonetaryincome)', get: (r, x, env) => realEstateUse(r, env).filter((y) => Math.round(y.donation) > Math.round(y.reported)).length },
      { key: 'excess_unreturned_donors', level: 'report', detailKey: 'excess', detail: (r, x, env) => excessReturnsDetail(r, env), label: 'Գերազանցող մասը ժամկետում չվերադարձած վճարողներ', note: 'Վճարողներ (ՀԾՀ-ով), որոնց տարեկան վճարումները այս կուսակցությանը գերազանցում են var.party_max_donation-ը, և գերազանցող մասը չի վերադարձվել var.party_return_days_excess օրում (ժամկետը՝ շեմը գերազանցած վճարման ամսաթվից, վերադարձը՝ 1.1-ի տողերից)', get: (r, x, env) => excessReturns(r, env).filter((y) => y.violation).length },
      { key: 'prohibited_violations', level: 'report', detailKey: 'prohibited', detail: (r, x, env) => prohibitedReturnsDetail(r, env), label: 'Չթույլատրված աղբյուրներ (1.2). ժամկետում չվերադարձված', note: '1.2 աղյուսակի տողեր, որոնք չեն վերադարձվել (բյուջե չեն փոխանցվել) ամբողջությամբ կամ վերադարձվել են var.party_return_days_prohibited օրից ուշ', get: (r, x, env) => prohibitedReturns(r, env).filter((y) => y.violation).length },
      { key: 'noncompliant_rows', level: 'report', detailKey: 'noncompliant', detail: noncompliantDetail, label: 'Ժամկետում չվերադարձված կամ բյուջե չփոխանցված նվիրատվություններ (1.3)', note: '1.3 աղյուսակի տողերի քանակը (կուսակցության նշած խախտումներ)', get: (r) => r.noncompliantRows.length },
      { key: 'nonmonetary_total', level: 'report', label: 'Ոչ դրամական մուտքեր', note: 'Ոչ դրամական մուտքերի ընդամենը (nonmonetaryincomestotal)', get: (r) => r.totals?.nonmonetaryincomestotal || 0 },
    ],
    ext: [
      { key: 'bpr_found', level: 'person', service: 'bpr', detailKey: 'bpr', detail: bprDetail, label: 'ԲՊՌ. անձը գտնվել է', note: 'ԲՊՌ-ում identitydocumentnumber-ով անձ գտնվել է՝ ՀԾՀ-ով կամ փաստաթղթի համարով (1), չի գտնվել կամ համարը դատարկ է (0)', get: bprFoundFlag },
      { key: 'bpr_found_by_psn', level: 'person', service: 'bpr', detailKey: 'bpr', detail: bprDetail, label: 'ԲՊՌ. գտնվել է ՀԾՀ-ով', note: 'ԲՊՌ-ում անձը գտնվել է ՀԾՀ-ով (1), թե անձը հաստատող փաստաթղթի համարով (0). identitydocumentnumber-ի տեսակը որոշվում է որոնման արդյունքով (Q-44). դատարկ համարի կամ ոչ մի որոնմամբ չգտնվելու դեպքում՝ «չի գնահատվել»',
        get: (p, x) => (bprFound(p, x).foundBy === 'psn' ? 1 : 0) },
      { key: 'bpr_name_match', level: 'person', service: 'bpr', detailKey: 'bpr', detail: bprDetail, label: 'ԲՊՌ. անունը համընկնում է', note: 'ԲՊՌ. անուն-ազգանունը համընկնում է լրացվածի հետ (1/0). համեմատվում է անկախ հերթականությունից, մեծատառ/փոքրատառից և չակերտներից, հայրանունը չի համեմատվում (EPD-ում հայրանվան դաշտ չկա)',
        get: (p, x) => { const b = bprFound(p, x); return p.names.every((n) => samePersonName(n, `${b.firstName} ${b.lastName}`)) ? 1 : 0; } },
      { key: 'bpr_is_dead', level: 'person', service: 'bpr', detailKey: 'bpr', detail: bprDetail, label: 'ԲՊՌ. անձը մահացած է', note: 'ԲՊՌ. անձը մահացած է (1/0)',
        get: (p, x) => (bprFound(p, x).isDead ? 1 : 0) },
      { key: 'family_net_income_period', level: 'person', service: 'pek', detailKey: 'familyperiod', detail: familyPeriodDetail, label: 'ՊԵԿ. ընտանիքի զուտ եկամուտներ (N տարի)', note: 'ՊԵԿ. վճարողի, ամուսնու և անչափահաս երեխաների (ՔԿԱԳ, ըստ տարիների) զուտ եկամուտները (աշխատավարձ և քաղաքացիաիրավական վարձատրություն − եկամտային հարկ − սոցիալական վճար) հաշվետու տարին ներառող վերջին var.party_income_years տարիների համար. գույքը չի ներառվում (Q-48, Q-52)', get: (p, x, env) => familyPeriod(p, x, env).income },
      { key: 'family_basket_period', level: 'person', service: 'civil', detailKey: 'familyperiod', detail: familyPeriodDetail, label: 'ՔԿԱԳ. ընտանիքի նվազագույն սպառողական զամբյուղ (N տարի)', note: 'Σ 12 × var.consumer_basket (տվյալ տարվա) × ընտանիքի անդամների թիվ (վճարող, ամուսին/կին, անչափահաս երեխաներ՝ ՔԿԱԳ, տարվա վերջի դրությամբ) հաշվետու տարին ներառող վերջին var.party_income_years տարիների համար. որևէ տարվա զամբյուղ սահմանված չէ՝ դատարկ (կանոնը չի աշխատում)', get: (p, x, env) => familyPeriod(p, x, env).need },
      { key: 'family_net_income_year', level: 'person', service: 'pek', detailKey: 'familyyear', detail: familyYearDetail, label: 'ՊԵԿ. ընտանիքի զուտ եկամուտներ (հաշվետու տարի)', note: 'ՊԵԿ. վճարողի, ամուսնու և անչափահաս երեխաների (ՔԿԱԳ) զուտ եկամուտները հաշվետու տարում (աշխատավարձ և քաղաքացիաիրավական վարձատրություն − եկամտային հարկ − սոցիալական վճար)', get: (p, x, env) => familyYear(p, x, env).income },
      { key: 'family_basket_year', level: 'person', service: 'civil', detailKey: 'familyyear', detail: familyYearDetail, label: 'ՔԿԱԳ. ընտանիքի նվազագույն սպառողական զամբյուղ (հաշվետու տարի)', note: '12 × var.consumer_basket (հաշվետու տարվա) × ընտանիքի անդամների թիվ (վճարող, ամուսին/կին, անչափահաս երեխաներ՝ ՔԿԱԳ, տարվա վերջի դրությամբ)', get: (p, x, env) => familyYear(p, x, env).need },
      { key: 'pek_income_year', level: 'person', service: 'pek', label: 'ՊԵԿ. եկամուտ հաշվետու տարում', note: 'ՊԵԿ. աշխատավարձ և քաղաքացիաիրավական եկամուտ հաշվետու տարում',
        get: (p, x) => {
          if (!p.identifier) throw new NotEvaluated('identitydocumentnumber դատարկ է');
          const r = x.get('pekIncomeForYear', p.identifier, p.year); x.snap(r.snapshot); return r.value;
        } },
    ],
  },
  integrity: {
    levels: { questionnaire: 'Հարցաթերթիկ' },
    // թեկնածուի նախորդ տարիների հայտարարագրեր (INT-05)
    decl: [
      { key: 'relatives', type: 'list', detailKey: 'declwin', detail: (q, x, env) => declWindowDetail(q, env), label: 'Հայտարարագրերի մերձավոր ազգականներ', note: 'Մերձավոր ազգականների անուն-ազգանունները (յուրաքանչյուրը երկու ձևով՝ առանց հայրանվան և հայրանունով). Թեկնածուի նախորդ N տարվա տարեկան հայտարարագրերից (N՝ «Համեմատվող հայտարարագրերի տարիներ», Q-32). թեկնածուն հայտարարատու չէ կամ հայտարարագիր չկա՝ «կիրառելի չէ»', get: (q, x, env) => declRelatives(q, env) },
      { key: 'party_names', type: 'list', detailKey: 'declwin', detail: (q, x, env) => declWindowDetail(q, env), label: 'Հայտարարագրերի կուսակցություններ', note: 'Կուսակցական անդամակցության բաժնում նշված կուսակցությունները. Թեկնածուի նախորդ N տարվա տարեկան հայտարարագրերից (N՝ «Համեմատվող հայտարարագրերի տարիներ», Q-32). թեկնածուն հայտարարատու չէ կամ հայտարարագիր չկա՝ «կիրառելի չէ»', get: (q, x, env) => declPartyNames(q, env) },
      { key: 'has_party_membership', detailKey: 'declwin', detail: (q, x, env) => declWindowDetail(q, env), label: 'Հայտարարագրերում՝ կուսակցական անդամակցություն', note: 'Որևէ հայտարարագրում՝ անդամակցության «Այո» պատասխան կամ լրացված կուսակցություն (1/0). Թեկնածուի նախորդ N տարվա տարեկան հայտարարագրերից (N՝ «Համեմատվող հայտարարագրերի տարիներ», Q-32). թեկնածուն հայտարարատու չէ կամ հայտարարագիր չկա՝ «կիրառելի չէ»', get: (q, x, env) => declHasParty(q, env) },
      { key: 'positions', type: 'list', detailKey: 'declwin', detail: (q, x, env) => declWindowDetail(q, env), label: 'Հայտարարագրերի պաշտոններ', note: 'Զբաղեցրած և այլ պաշտոնները՝ «հաստատություն — պաշտոն (սկիզբ–ավարտ)» (հաստատությունը հայտարարագրում դասակարգիչ է, հարցաթերթիկում՝ տեքստ, Q-32). Թեկնածուի նախորդ N տարվա տարեկան հայտարարագրերից (N՝ «Համեմատվող հայտարարագրերի տարիներ», Q-32). թեկնածուն հայտարարատու չէ կամ հայտարարագիր չկա՝ «կիրառելի չէ»', get: (q, x, env) => declPositions(q, env) },
    ],
    doc: [
      { key: 'noncash_total', detailKey: 'property', detail: propertyDetail, label: 'Անկանխիկ միջոցներ', note: 'Բանկային հաշիվների մնացորդներ, էլեկտրոնային հաշիվներ, կրիպտոարժույթ (ձեռքբերման գնով, քանի որ հարցաթերթիկում մնացորդ չկա) և բանկային ավանդներ (թեկնածու և ընտանիքի անդամներ, ՀՀ դրամ)', get: noncashTotal },
      { key: 'cash_origin_missing_count', detailKey: 'property', detail: propertyDetail, label: 'Կանխիկ՝ ծագումը նշված չէ կամ «փոքր է 5 մլն-ից»', note: 'Կանխիկի տողեր, որոնց ծագման աղբյուրը նշված չէ կամ նշված է «Դրամական միջոցի մնացորդը փոքր է 5 մլն դրամից», եթե տողի կամ անձի կանխիկը գերազանցում է var.cash_threshold-ը', get: (q, x, env) => cashOriginMissing(q, env).length },
      { key: 'income_current', detailKey: 'property', detail: propertyDetail, label: 'Ընթացիկ ժամանակահատվածի եկամուտներ', note: 'Եկամուտներ հունվարի 1-ից մինչև լրացման ամսվան նախորդող ամսվա վերջը (թեկնածու և ընտանիքի անդամներ, ՀՀ դրամ)', get: incomeCurrent },
      { key: 'income_months', label: 'Ընթացիկ ժամանակահատվածի ամիսներ', note: 'Ամիսների թիվը հունվարի 1-ից մինչև լրացման ամսվան նախորդող ամսվա վերջը', get: incomeMonths },
      { key: 'persons', label: 'Թեկնածու և ընտանիքի անդամներ', note: 'Թեկնածու + հարցաթերթիկում նշված ընտանիքի անդամներ', get: (q) => 1 + questionnaireFamilySsns(q).length },
      { key: 'income_recent', detailKey: 'property', detail: propertyDetail, label: 'Եկամուտներ՝ վերջին 3 տարի և ընթացիկ', note: 'Վերջին 3 տարվա և ընթացիկ ժամանակահատվածի եկամուտներ (ՀՀ դրամ)', get: incomeRecent },
      { key: 'acquisitions_recent', detailKey: 'property', detail: propertyDetail, label: 'Գնումներ վերջին 3 տարում', note: 'Լրացման օրվան նախորդող 3 տարում (նույն ժամանակահատվածը, ինչ հարցաթերթիկի եկամուտներինը) գնված (ձեռքբերման եղանակ՝ «Գնում») սեփական անշարժ գույքի, տրանսպորտային միջոցների, թանկարժեք գույքի և արժեթղթերի գները (ՀՀ դրամ). նվիրատվություն, ժառանգություն, «այլ» և երրորդ անձի անունով գույք չեն հաշվվում', get: (q, x, env) => recentAcquisitions(q, env).reduce((s, a) => s + a.amount, 0) },
      { key: 'third_party_assets_count', detailKey: 'property', detail: propertyDetail, label: 'Երրորդ անձի անունով գույք', note: 'Երրորդ անձի անունով գույքի տեսակների քանակը. ֆինանսական միջոցներ՝ «Այո» պատասխան կամ տող, անշարժ գույք, տրանսպորտ, թանկարժեք գույք՝ միայն ձեռքբերման գնով տող', get: (q) => thirdPartyAssets(q).length },
      { key: 'party_membership_in_window', detailKey: 'declwin', detail: (q, x, env) => declWindowDetail(q, env), label: 'Կուսակցական անդամակցություն՝ համեմատվող տարիներում', note: 'Հարցաթերթիկում՝ կուսակցական անդամակցություն, որը գործել է համեմատվող հայտարարագրերի տարիներին (սկիզբ/ավարտ). «Այո» պատասխան՝ առանց լրացված անդամակցության, նույնպես 1 (1/0)', get: (q, x, env) => partyMembershipInWindow(q, env) },
      { key: 'party_names_in_window', type: 'list', detailKey: 'declwin', detail: (q, x, env) => declWindowDetail(q, env), label: 'Կուսակցություններ՝ համեմատվող տարիներում', note: 'Հարցաթերթիկի կուսակցական անդամակցությունների կուսակցությունները, որոնք գործել են համեմատվող հայտարարագրերի տարիներին', get: (q, x, env) => partyNamesInWindow(q, env) },
      { key: 'family_ssns', type: 'list', detailKey: 'family1', detail: familyCompareDetail, label: 'Հարցաթերթիկի ընտանիքի անդամների ՀԾՀ-ներ', note: 'Հարցաթերթիկում նշված ընտանիքի անդամների ՀԾՀ-ները՝ համաձայնությունների աղյուսակից (de_integrityfamilymemberconsents) և հարցաթերթիկի պրոֆիլի ընտանիքի անդամներից (de_profilefamilymembers). անդամը նշված է, եթե կա որևէ մեկում (Q-37)', get: questionnaireFamilySsns },
      { key: 'cash_total', detailKey: 'cash', detail: cashDetail, label: 'Կանխիկ (թեկնածու և ընտանիք)', note: 'Կանխիկ՝ թեկնածու և ընտանիքի անդամներ (ՀՀ դրամ)', get: (q) => q.rows('de_integrityfinancialmeanscash').reduce((s, r) => s + (amd(r, 'amount') || 0), 0) },
      { key: 'admin_count', label: 'Վարչական պատասխանատվությունների քանակ', get: (q) => q.rows('de_integrityliabilityadministrative').length },
      { key: 'civil_count', label: 'Քաղաքացիական գործերի քանակ', get: (q) => q.rows('de_integrityliabilitycivilcaseparticipation').length },
      { key: 'has_disciplinary', label: 'Կարգապահական պատասխանատվություն', note: 'Կարգապահական պատասխանատվություն (1/0)', get: (q) => (isYes(q.liability?.havedisciplinaryliabilities) ? 1 : 0) },
      { key: 'has_criminal', label: 'Քրեական պատասխանատվություն', note: 'Քրեական պատասխանատվություն (1/0)', get: (q) => (isYes(q.liability?.havecriminalliabilities) ? 1 : 0) },
      { key: 'has_conviction', label: 'Դատվածություն', note: 'Դատվածություն (1/0)', get: (q) => (isYes(q.liability?.haveconviction) ? 1 : 0) },
      { key: 'has_conviction_revoked', label: 'Հանված (մարված) դատվածություն', note: 'Հանված (մարված) դատվածություն (1/0)', get: (q) => (isYes(q.liability?.isconvictionrevoked) ? 1 : 0) },
      { key: 'has_terminated_prosecution', label: 'Քրեական հետապնդում չիրականացնելու/դադարեցնելու որոշում', note: 'Քրեական հետապնդում չիրականացնելու կամ դադարեցնելու որոշման առկայություն (1/0)', get: (q) => (isYes(q.liability?.haveunfulfilledterminatedprosecutions) ? 1 : 0) },
      { key: 'has_administrative', label: 'Վարչական պատասխանատվություն', note: 'Վարչական պատասխանատվություն (1/0)', get: (q) => (isYes(q.liability?.haveadministrativeliabilities) ? 1 : 0) },
      { key: 'has_civil', label: 'Քաղաքացիական գործեր', note: 'Քաղաքացիական գործեր (1/0)', get: (q) => (isYes(q.liability?.havecivilcaseparticipation) ? 1 : 0) },
      { key: 'is_declarant', label: 'Թեկնածուն հայտարարատու է', note: 'Թեկնածուն հայտարարատու է (1/0)', get: (q) => (q.declarations.length ? 1 : 0) },
      { key: 'criminal_subculture_count', detailKey: 'subculture', detail: subcultureDetail, label: 'Քրեական ենթամշակույթի հետ կապ («Այո» պատասխաններ)', note: '«Այո» պատասխանների քանակը քրեական ենթամշակույթի հետ կապի հարցերին', get: (q) => q.rows('de_integrityrelationtocriminalsubculturenomineeinfo').filter((r) => isYes(r.haverelation)).length },
      { key: 'has_party_membership', label: 'Կուսակցական անդամակցություն', note: 'Հարցաթերթիկում՝ կուսակցական անդամակցության «Այո» պատասխան կամ լրացված կուսակցություն (1/0)', get: hasPartyMembership },
      { key: 'work_positions_in_window', type: 'list', label: 'Հարցաթերթիկի պաշտոններ՝ համեմատվող տարիներում', note: 'Հարցաթերթիկի աշխատանքային գործունեության այն պաշտոնները՝ «հաստատություն — պաշտոն (սկիզբ–ավարտ)», որոնց ժամանակահատվածը համընկնում է համեմատվող հայտարարագրերի տարիների հետ (տես decl.*)', get: (q, x, env) => workPositionsInWindow(q, env) },
    ],
    ext: [
      { key: 'civil_family_ssns', type: 'list', service: 'civil', detailKey: 'family1', detail: familyCompareDetail, label: 'ՔԿԱԳ. ամուսնու/կնոջ և երեխաների ՀԾՀ-ներ', note: 'ՔԿԱԳ. թեկնածուի ընթացիկ ամուսնու/կնոջ և բոլոր երեխաների (կենդանի) ՀԾՀ-ները հարցաթերթիկի ներկայացման օրվա դրությամբ (DEC-R2-ի հաշվարկով)', get: (q, x) => civilFamilySsns(q, x) },
      { key: 'pek_income_prev_year', service: 'pek', label: 'ՊԵԿ. եկամուտ նախորդ տարում', note: 'ՊԵԿ. թեկնածուի եկամուտը ներկայացման նախորդ տարում',
        get: (q, x) => { const ssn = ssnOf(q.integrity.originalprofile); const r = x.get('pekIncomeForYear', ssn, q.integrity.year - 1); x.snap(r.snapshot); return r.value; } },
      { key: 'cadastre_owned_count', service: 'cadastre', label: 'Կադաստր. գույքերի քանակ', note: 'Կադաստր. թեկնածուի սեփականության գույքերի քանակ',
        get: (q, x) => { const ssn = ssnOf(q.integrity.originalprofile); const r = x.get('cadastreOwnedCount', ssn, q.integrity.submissiondate); x.snap(r.snapshot); return r.value; } },
      { key: 'vehicles_count', service: 'police', label: 'ՃՈ. տրանսպորտային միջոցների քանակ', note: 'ՃՈ. թեկնածուի հաշվառված տրանսպորտային միջոցների քանակ',
        get: (q, x) => { const ssn = ssnOf(q.integrity.originalprofile); const r = x.get('policeVehiclesCount', ssn, q.integrity.submissiondate); x.snap(r.snapshot); return r.value; } },
    ],
  },
};

/**
 * Փաստաթղթի փոփոխականների երկու խումբ (կառուցիչ, COM-01, COM-04).
 *   • պարզ՝ փաստաթղթի մեկ դաշտ (source՝ EPD դաշտը)
 *   • բարդ՝ հաշվարկվում է փաստաթղթի (կամ մի քանի փաստաթղթերի) տարբեր դաշտերից/տողերից (գումար, քանակ, բանաձև)
 * Նշված չլինող փոփոխականները բարդ են։
 */
const SIMPLE_FIELDS = {
  declarations: { year: 'de_declaration.year', is_published: 'de_declaration.wfstateid (7՝ հրապարակված)' },
  gifts: { amount_amd: 'de_gift.amount_amd (ձևաթղթում ներկայացված արժեքը ՀՀ դրամով)', giver_is_legal: 'de_gift.givertype (2՝ իրավաբանական անձ)', year: 'de_gift.receiptyear',
    ai_value_min: 'de_giftpriceevaluation.estimatedvaluemin_amd', ai_value: 'de_giftpriceevaluation.estimatedvalue_amd', ai_value_max: 'de_giftpriceevaluation.estimatedvaluemax_amd' },
  parties: { has_identifier: 'identitydocumentnumber', cash_begin: 'amountatbeginningofyear', expenditures_total: 'monetaryexpenditurestotal', amount_correction: 'amountcorrection', nonmonetary_total: 'nonmonetaryincomestotal' },
  integrity: { has_disciplinary: 'havedisciplinaryliabilities', has_conviction_revoked: 'isconvictionrevoked', has_terminated_prosecution: 'haveunfulfilledterminatedprosecutions', has_criminal: 'havecriminalliabilities', has_conviction: 'haveconviction', has_administrative: 'haveadministrativeliabilities', has_civil: 'havecivilcaseparticipation' },
};
for (const [dir, M] of Object.entries(METRICS)) for (const m of M.doc) {
  if (dir === 'declarations' && DEFAULT_FORMULAS[m.key]) m.editableFormula = true; // 4.1-ի բանաձևով փոփոխական (խմբագրելի)
  const src = SIMPLE_FIELDS[dir]?.[m.key] || m.source;
  m.kind = src ? 'simple' : 'complex';
  if (src) m.source = src;
}
