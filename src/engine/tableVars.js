/**
 * Աղյուսակային փոփոխականներ (COM-04). EPD բազմատող բաժնի (աղյուսակի) դաշտ, արժեքը՝ բոլոր տողերի արժեքների ցուցակ
 * (դրամականը՝ ՀՀ դրամով, դասակարգիչը՝ անվանմամբ). անվանումը՝ EPD սխեմայից (fields.generated.js)։
 * Օգտագործվում են կանոններում (metrics.js) և ընթացիկ ծախսի բանաձևերում (annualExpense.js)՝ ֆունկցիաների մեջ.
 * sum(), count(), min(), max(), avg(), keywords(), missing(), common()։
 * Նշանը՝ <աղյուսակի կարճ անուն>[_<ենթաբաժին>]_<դաշտ>, օր.՝ doc.cash_amountatbeginningofyear, doc.vehicles_acquired_dealamount
 */
import { amd } from '../data/epd/repository.js';
import { TAB, lk } from '../data/epd/classifiers.js';
import { EPD_FIELDS } from '../data/epd/fields.generated.js';

/** Կանոններում օգտագործվող EPD աղյուսակները և դրանց կարճ անունները */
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

const FIELD_KIND_HY = { text: 'տեքստ', money: 'ՀՀ դրամ', number: 'թիվ', classifier: 'դասակարգիչ' };
/** Ենթաբաժին (tabtype). ենթաբաժնով փոփոխականը ներառում է միայն այդ ենթաբաժնի տողերը */
const SUB = {
  available: (tab) => ({ tab, label: 'առկա' }),
  acquired: (tab) => ({ tab, key: 'acquired', label: 'ձեռք բերված' }),
  alienated: (tab) => ({ tab, key: 'alienated', label: 'օտարված' }),
};
/** Աղյուսակային փոփոխականներ (առայժմ՝ միայն կանոններում կամ բարդ փոփոխականներում օգտագործվող դաշտերը). [կարճ անուն, դաշտ, ենթաբաժին] */
const FIELD_VARS = {
  declarations: [
    ...[['cash', TAB.cashAvailable], ['bank_accounts', TAB.bankAvailable], ['e_accounts', TAB.eaccAvailable], ['deposits', TAB.depositAvailable], ['loans_given', TAB.loanGiven]]
      .flatMap(([a, tab]) => [[a, 'amountatbeginningofyear', SUB.available(tab)], [a, 'amountatendofyear', SUB.available(tab)]]),
    ['realestate', 'dealamount', SUB.acquired(TAB.realestateAcquired)], ['realestate', 'dealamount', SUB.alienated(TAB.realestateAlienated)],
    ['vehicles', 'dealamount', SUB.acquired(TAB.vehicleAcquired)], ['vehicles', 'dealamount', SUB.alienated(TAB.vehicleAlienated)],
    ['incomes', 'amount'], ['expenses', 'amount'],
  ],
  integrity: [
    ['official_relatives', 'relativefullname'], ['disciplinary', 'liabilitytype'], ['disciplinary', 'basis'], ['disciplinary_info', 'circumstancesdescription'],
    ['disciplinary_info', 'appealinformationandgrounds'], ['disciplinary_info', 'appellationfinalresult'], ['prosecutions', 'prosecutiondecision'],
    ['administrative', 'liabilitytype'], ['administrative', 'basis'], ['administrative_info', 'circumstancesdescription'], ['administrative_info', 'appealinformationandgrounds'],
    ['administrative_info', 'appellationfinalresult'], ['civil_cases', 'requirement'], ['civil_cases', 'additionalinformation'],
  ],
};

/** Տողերի արժեքները (դատարկները՝ բաց թողնված) */
function valuesOf(rows, f, tab) {
  return rows.filter((r) => tab === undefined || r.tabtype === tab).map((r) => {
    const v = r[f.field];
    if (f.kind === 'money') return amd(r, f.field);
    if (f.kind === 'number') return v === null || v === undefined || v === '' ? null : Number(v);
    if (f.kind === 'classifier') return v === null || v === undefined ? null : lk(f.lookup, v);
    return v === null || v === undefined || String(v).trim() === '' ? null : String(v);
  }).filter((v) => v !== null && !(typeof v === 'number' && Number.isNaN(v)));
}

/**
 * Ուղղության աղյուսակային փոփոխականները. values(rows)՝ rows(table) → տողեր (հաշվարկի շրջանակի, ճշգրտումներով, առանց մերժվածների)
 */
export function tableVarDefs(direction) {
  return (FIELD_VARS[direction] || []).map(([alias, field, sub]) => {
    const { table, label: tl } = TABLE_ALIASES[direction].find((a) => a.alias === alias);
    const f = EPD_FIELDS[table].find((x) => x.field === field);
    const tableLabel = sub ? `${tl} (${sub.label})` : tl;
    return {
      key: [alias, sub?.key, field].filter(Boolean).join('_'), type: 'list', listKind: f.kind, table: tableLabel, label: `${tableLabel}. ${f.label}`,
      source: `${table}.${field}${sub ? ` (${sub.label})` : ''}`, note: `${FIELD_KIND_HY[f.kind]}, ${sub ? `«${sub.label}» ենթաբաժնի` : 'բոլոր'} տողերի արժեքները`,
      values: (rows) => valuesOf(rows(table), f, sub?.tab),
    };
  });
}
