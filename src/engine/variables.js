/**
 * Մոդուլի համակարգային փոփոխականներ — SRS բաժին 9 (կանոնի 3-րդ տեսակի փոփոխական, COM-03)։
 * Յուրաքանչյուր փոփոխական ունի արժեքների պատմություն՝ գործողության սկզբի ամսաթվով։
 * Կանոնը վերցնում է փաստաթղթի հաշվետու ամսաթվին գործող արժեքը։
 *
 * ԿԱՐԵՎՈՐ. այն փոփոխականները, որոնց արժեքը SRS-ում տրված չէ («ԿԿՀ-ից», «Արժեքը սահմանված չէ»),
 * թողնված են դատարկ։ Դրանցից կախված կանոնները ստանում են «չի գնահատվել» կարգավիճակ, մինչև
 * կանոնների պատասխանատուն արժեք չմուտքագրի «Փոփոխականներ» էջում։
 * Բացառություն՝ կենսաապահովման նվազագույն բյուջե. նախասահմանված են նվազագույն սպառողական զամբյուղի արժեքները։
 */

/** Կենսաապահովման նվազագույն բյուջե (1 անձ, ամսական)՝ ըստ տարիների */
const MIN_LIVING_BUDGET = [[2023, 75326], [2024, 75529], [2025, 78836], [2026, 85091]].map(([y, v]) => ({ value: v, effectiveFrom: `${y}-01-01` }));

export const VARIABLE_DEFS = [
  // ── Հայտարարագրեր
  { key: 'min_living_budget', direction: 'declarations', directions: ['declarations', 'integrity'], label: 'Նվազագույն բյուջե (1 անձ, ամսական)', unit: 'AMD', type: 'number',
    history: MIN_LIVING_BUDGET, srsValue: 'ԿԿՀ-ից (արժեքը SRS-ում տրված չէ)', note: 'Կենսաապահովման նվազագույն բյուջե (1 անձի հաշվով, ամսական). Նախասահմանված արժեքները (2023–2026՝ 75 326, 75 529, 78 836, 85 091 ֏) վերցված են «Նվազագույն սպառողական զամբյուղ» փոփոխականից՝ Q-47(բ) վարկածով, որ դրանք նույն մեծությունն են։ Տարեկան է, ունի գործողության սկզբի ամսաթիվ, հաշվարկն օգտագործում է հաշվետու տարվա արժեքը։ Ընտանիքի կազմով հաշվարկում բազմապատկվում է անձանց թվով (DEC-02)։ Ամսական/տարեկան լինելը SRS-ում ճշտված չէ. նախատիպում DEC-R1-ը ստուգում է՝ ԸՏԾ − բյուջե × 12 × անձանց թիվ ≤ 0։' },
  { key: 'dec_threshold', direction: 'declarations', label: 'Վերլուծության շեմ', unit: 'միավոր', type: 'number',
    history: [{ value: 60, effectiveFrom: '2020-01-01' }], srsValue: '60 միավոր', note: 'Հայտարարագրի վերլուծության շեմ (համախառն միավոր). Կիրառվում է առանձին և ընդհանուր ընտանիքի կազմով հաշվարկի վրա (DEC-04)' },
  { key: 'cash_threshold', direction: 'declarations', directions: ['declarations', 'integrity'], label: 'Կանխիկի շեմ', unit: 'AMD', type: 'number',
    history: [{ value: 5000000, effectiveFrom: '2020-01-01' }], srsValue: '5 մլն ՀՀ դրամ', note: 'Կանխիկի չափորոշիչ (DEC-R6) և բարեվարքության չափորոշիչ 11' },
  { key: 'cash_ratio', direction: 'declarations', directions: ['declarations', 'integrity'], label: 'Կանխիկ/անկանխիկ հարաբերակցություն', unit: 'անգամ', type: 'number',
    history: [{ value: 3, effectiveFrom: '2020-01-01' }], srsValue: '3 անգամ', note: 'Կանխիկի և անկանխիկ միջոցների հարաբերակցություն. Կանխիկի չափորոշիչ (DEC-R6)' },
  { key: 'mortgage_keywords', direction: 'declarations', label: 'Հիփոթեքի բանալի բառեր', type: 'list',
    history: [{ value: ['հիփոթ', 'հիպոթ', 'հիպոտ', 'hipot', 'ипот', 'mortg'], effectiveFrom: '2020-01-01' }], srsValue: '«հիփոթ», «հիպոթ», «հիպոտ», «hipot», «ипот», «mortg»',
    note: 'Բանալի բառեր՝ հիփոթեքային վարկ (DEC-R5). Ստացված վարկի տողի տեքստում (նկարագրություն, վճարող, կապի բնույթ) բառի մաս. այդպիսի վարկը DEC-R5-ում չի հաշվվում' },

  // ── Նվերներ
  { key: 'gift_large_threshold', direction: 'gifts', label: 'Խոշոր արժեքի նվերի շեմ', unit: 'AMD', type: 'number',
    history: [{ value: 1000000, effectiveFrom: '2020-01-01' }], srsValue: '1 մլն ՀՀ դրամ' },
  { key: 'gift_count_growth', direction: 'gifts', label: 'Քանակի աճի բազմապատկիչ', unit: 'անգամ', type: 'number',
    history: [{ value: 1.5, effectiveFrom: '2020-01-01' }], srsValue: 'ԿԿՀ-ի օրինակ՝ 1.5', note: 'Նվերների քանակի բազմապատկիչ. կանոնը գործում է, եթե տվյալ տարվա քանակը > նախորդ տարվա քանակ × բազմապատկիչ' },
  { key: 'gift_value_growth', direction: 'gifts', label: 'Արժեքի աճի բազմապատկիչ', unit: 'անգամ', type: 'number',
    history: [{ value: 1.5, effectiveFrom: '2020-01-01' }], srsValue: 'ԿԿՀ-ի օրինակ՝ 1.5', note: 'Նվերների ընդհանուր արժեքի բազմապատկիչ. կանոնը գործում է, եթե տվյալ տարվա արժեքը > նախորդ տարվա արժեք × բազմապատկիչ' },
  { key: 'gift_unusual_mult', direction: 'gifts', label: 'Անսովոր արժեքի բազմապատկիչ', note: 'Նվերի անսովոր արժեքի բազմապատկիչ (նվազագույն արժեքի նկատմամբ). արժեքը SRS-ում սահմանված չէ, նախատիպում՝ 5՝ SRS 6-ի կանոնի տեքստի օրինակից («եթե բազմապատիկը 5 է»)', unit: 'անգամ', type: 'number',
    history: [{ value: 5, effectiveFrom: '2020-01-01' }], srsValue: 'Արժեքը սահմանված չէ (կանոնի տեքստում օրինակ՝ 5)' },
  { key: 'gift_contract_years', direction: 'gifts', label: 'Պայմանագրերի հայտարարագրերի տարիներ', unit: 'տարի', type: 'number', note: 'Նվիրատուն համեմատվում է ստացողի տվյալ (ստացման) և նախորդ այսքան տարիների տարեկան հայտարարագրերում նշված 5 մլն դրամից ավել պայմանագրերի կողմերի հետ (GIF-R6)',
    history: [{ value: 3, effectiveFrom: '2020-01-01' }], srsValue: '3 (ԿԿՀ-ի որոշում, 30.11.2026)' },

  // ── Բարեվարքություն
  { key: 'kw_disciplinary', direction: 'integrity', label: 'Բանալի բառեր՝ կարգապահական', note: 'Բանալի բառեր՝ կարգապահական պատասխանատվություն (չափորոշիչ 5)', type: 'list',
    history: [{ value: ['ՀՀ սահմանը', 'ապացույց կորցնել', 'ձգձգել'], effectiveFrom: '2020-01-01' }], srsValue: '«ՀՀ սահմանը», «ապացույց կորցնել», «ձգձգել»' },
  { key: 'kw_prosecution', direction: 'integrity', label: 'Բանալի բառեր՝ հետապնդման դադարեցում', note: 'Բանալի բառեր՝ քրեական հետապնդման դադարեցում (չափորոշիչ 7)', type: 'list',
    history: [{ value: ['ոչ արդարացնող', 'ոչ արդարացման', 'ոչ ռեաբիլիտացնող', 'բողոքի բացակայություն'], effectiveFrom: '2020-01-01' }], srsValue: '«ոչ արդարացնող», «ոչ արդարացման», «ոչ ռեաբիլիտացնող», «բողոքի բացակայություն»' },
  { key: 'kw_administrative', direction: 'integrity', label: 'Բանալի բառեր՝ վարչական', note: 'Բանալի բառեր՝ վարչական պատասխանատվություն (չափորոշիչ 8)', type: 'list',
    history: [{ value: ['ոչ սթափ'], effectiveFrom: '2020-01-01' }], srsValue: '«ոչ սթափ»' },
  { key: 'kw_civil', direction: 'integrity', label: 'Բանալի բառեր՝ քաղաքացիական', note: 'Բանալի բառեր՝ քաղաքացիական գործեր (չափորոշիչ 9)', type: 'list',
    history: [{ value: ['սնանկություն', 'ալիմենտ'], effectiveFrom: '2020-01-01' }], srsValue: '«սնանկություն», «ալիմենտ»' },
  { key: 'int_admin_count', direction: 'integrity', label: 'Վարչական պատասխանատվությունների քանակի շեմ', unit: 'հատ', type: 'number',
    history: [{ value: 1, effectiveFrom: '2020-01-01' }], srsValue: '1 (ԿԿՀ, 30.11.2026)', note: 'Կանոն 8(բ). ռիսկային է, եթե վարչական պատասխանատվությունների քանակը ≥ շեմ (առնվազն մեկ)' },
  { key: 'int_civil_count', direction: 'integrity', label: 'Քաղաքացիական գործերի քանակի շեմ', unit: 'հատ', type: 'number',
    history: [{ value: 1, effectiveFrom: '2020-01-01' }], srsValue: '1 (ԿԿՀ, 30.11.2026)', note: 'Կանոն 9(բ). ռիսկային է, եթե քաղաքացիական գործերի քանակը ≥ շեմ (առնվազն մեկ)' },
  { key: 'int_acquisition_years', direction: 'integrity', label: 'Ձեռքբերումների դիտարկվող տարիներ', unit: 'տարի', type: 'number', note: 'Կանոն 11e. ձեռքբերումները համեմատվում են եկամուտների հետ լրացման օրվան նախորդող այսքան տարում',
    history: [{ value: 3, effectiveFrom: '2020-01-01' }], srsValue: '3 (ԿԿՀ, 30.11.2026)' },
  { key: 'int_decl_years', direction: 'integrity', label: 'Համեմատվող հայտարարագրերի տարիներ', unit: 'տարի', type: 'number', note: 'Բարեվարքության հարցաթերթիկը համեմատվում է թեկնածուի նախորդ այսքան տարվա տարեկան հայտարարագրերի հետ (decl.* փոփոխականներ, INT-05). արժեքը SRS-ում սահմանված չէ (Q-32), նախատիպում՝ 3',
    history: [{ value: 3, effectiveFrom: '2020-01-01' }], srsValue: 'Արժեքը սահմանված չէ (Q-32)' },

  // ── Կուսակցություններ
  { key: 'party_max_donation', direction: 'parties', label: 'Նվիրատվության առավելագույն չափ', unit: 'AMD', type: 'number',
    history: [{ value: 10000000, effectiveFrom: '2020-01-01' }], srsValue: '10 մլն ՀՀ դրամ (օրենքով)' },
  { key: 'party_study_threshold', direction: 'parties', label: 'Ուսումնասիրվող նվիրատուի շեմ', unit: 'AMD', type: 'number',
    history: [{ value: 5000000, effectiveFrom: '2020-01-01' }], srsValue: '5 մլն ՀՀ դրամ', note: 'Կանոններ 3 և 4. ուսումնասիրվում են հաշվետու տարում այսքան և ավելի նվիրատվություն կատարած ոչ հայտարարատուները' },
  { key: 'party_income_years', direction: 'parties', label: 'Եկամուտների դիտարկվող ժամանակահատված', unit: 'տարի', type: 'number',
    history: [{ value: 10, effectiveFrom: '2020-01-01' }], srsValue: '10 տարի', note: 'Կանոն 3. եկամուտները և զամբյուղը հաշվվում են հաշվետու տարին ներառող այսքան տարիների համար' },
  { key: 'consumer_basket', direction: 'parties', label: 'Սպառողական զամբյուղ (1 անձ, ամսական)', unit: 'AMD', type: 'number',
    history: [[2017, 55591], [2018, 60057], [2019, 60394], [2020, 61014], [2021, 71570], [2022, 76459], [2023, 75326], [2024, 75529], [2025, 78836], [2026, 85091]].map(([y, v]) => ({ value: v, effectiveFrom: `${y}-01-01` })),
    srsValue: 'Ըստ տարիների (2017–2026)', note: 'Նվազագույն սպառողական զամբյուղ (1 անձի հաշվով, ամսական)՝ ըստ տարիների. կանոններ 3 և 4։ Կանոն 3-ի 10 տարվա միջակայքի յուրաքանչյուր տարվա համար պետք է արժեք. դրա բացակայության դեպքում կանոնը չի աշխատում։ Նույն փոփոխականն է արդյոք, ինչ կենսաապահովման նվազագույն բյուջեն՝ Q-47' },
  { key: 'party_return_days_excess', direction: 'parties', label: 'Չափը գերազանցող նվիրատվության վերադարձի ժամկետ', unit: 'օր', type: 'number',
    history: [{ value: 90, effectiveFrom: '2020-01-01' }], srsValue: '90 օր', note: 'Կանոն 5. գերազանցող մասը պետք է վերադարձվի շեմը գերազանցած վճարման ամսաթվից այսքան օրում' },
  { key: 'party_return_days_prohibited', direction: 'parties', label: 'Չթույլատրված աղբյուրից նվիրատվության վերադարձի ժամկետ', unit: 'օր', type: 'number',
    history: [{ value: 14, effectiveFrom: '2020-01-01' }], srsValue: '2 շաբաթ', note: 'Կանոն 5. 1.2 աղյուսակի նվիրատվությունը պետք է վերադարձվի (բյուջե փոխանցվի) նվիրատվության ամսաթվից այսքան օրում' },
  { key: 'party_realestate_pct', direction: 'parties', label: 'Անշարժ գույքի օգտագործման արժեքի տոկոս', unit: '%', type: 'number',
    history: [{ value: 2.5, effectiveFrom: '2020-01-01' }], srsValue: '2.5%', note: 'Կանոն 7. անշարժ գույքի օգտագործման տարեկան շուկայական արժեքը՝ կադաստրային արժեքի այս տոկոսը' },
  { key: 'party_rent_deviation', direction: 'parties', label: 'Շուկայականից ցածր վարձավճարի շեղման շեմ', unit: '%', type: 'number',
    history: [{ value: 20, effectiveFrom: '2020-01-01' }], srsValue: '20%', note: 'Կանոն 7. վճարված վարձավճարը համարվում է ցածր, եթե շուկայական արժեքից պակաս է այս տոկոսից ավելի' },
];

export const variableDefByKey = Object.fromEntries(VARIABLE_DEFS.map((v) => [v.key, v]));

/**
 * Բոլոր համակարգային փոփոխականները. կոդով սահմանվածները (VARIABLE_DEFS) և մասնագետի ստեղծածները (state.customVariableDefs,
 * COM-03)։ Մասնագետի ստեղծածի արժեքների պատմությունը պահվում է state.variables-ում, ինչպես մյուսներինը
 */
/** Ուղղություններ, որոնց վերաբերում է փոփոխականը (մեկ կամ մի քանի). մի քանի ուղղության փոփոխականն ունի մեկ արժեք */
export const varDirections = (d) => (d?.directions?.length ? d.directions : d?.direction ? [d.direction] : []);
export const variableAppliesTo = (d, direction) => varDirections(d).includes(direction);
// Նախասահմանված փոփոխականների բնութագրերը (անվանում, միավոր, նկարագրություն, ուղղություններ) կարող են փոխվել
// (state.variableDefOverrides[key]). նշանը և տեսակը չեն փոխվում (դրանցից կախված են կանոնները). չօգտագործվողը կարող է
// հեռացվել (hidden) և վերականգնվել
const withOverride = (d, ov) => (ov ? { ...d, ...ov, overridden: true } : d);
export const allVariableDefs = (state) => [
  ...VARIABLE_DEFS.map((d) => withOverride(d, state?.variableDefOverrides?.[d.key])).filter((d) => !d.hidden),
  ...(state?.customVariableDefs || []).map((d) => ({ ...d, custom: true, history: [] })),
];
export const variableDefOf = (state, key) => (variableDefByKey[key] ? withOverride(variableDefByKey[key], state?.variableDefOverrides?.[key]) : (state?.customVariableDefs || []).find((d) => d.key === key) || null);
export const hiddenCodeVariables = (state) => VARIABLE_DEFS.filter((d) => state?.variableDefOverrides?.[d.key]?.hidden);

/** Փոփոխականներ, որոնք օգտագործվում են անմիջապես հաշվարկում (ոչ կանոնի պարամետրով) */
export const ENGINE_USAGE = {
  dec_threshold: { id: 'Հայտարարագրի վերլուծության շեմ', direction: 'declarations' },
  mortgage_keywords: { id: 'doc.loans_received_nonmortgage', direction: 'declarations' },
};

/** Որտեղ է օգտագործվում համակարգային փոփոխականը (կանոնների պայմաններ, բարդ փոփոխականներ) */
export function variableUsage(state, key) {
  const re = new RegExp(`\\bvar\\.${key}\\b`);
  const out = [];
  for (const r of state?.customRules || []) if (re.test(r.expression || '')) out.push(r.id);
  for (const d of state?.derivedVars || []) if (re.test(d.expression || '')) out.push(`doc.${d.key}`);
  return [...new Set(out)];
}

/** Վերադարձնում է փոփոխականի արժեքը տվյալ ամսաթվին (null, եթե սահմանված չէ) */
export function variableValue(variables, key, date) {
  const history = variables[key] ?? variableDefByKey[key]?.history ?? [];
  const d = date || '9999-12-31';
  let pick = null;
  for (const h of [...history].sort((a, b) => a.effectiveFrom.localeCompare(b.effectiveFrom))) if (h.effectiveFrom <= d) pick = h;
  if (!pick || pick.value === null || pick.value === '' || (Array.isArray(pick.value) && !pick.value.length)) return null;
  return pick.value;
}

