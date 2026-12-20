/**
 * Բարեվարքության հարցաթերթիկներ — SRS բաժին 7։ Կանոնները կառուցիչով են (սկզբնականները՝ ruleSeeds.js), քաշ չունեն (INT-03)։
 * Այստեղ՝ կառուցիչի փոփոխականների հաշվարկներ և մանրամասներ, այդ թվում կապված հայտարարագրերի (decl.*, INT-05)։
 */
import { v } from './common.js';
import { fmtAmd, fmtDate, fmtNumber } from '../format.js';
import { NotApplicable, sameText } from '../engine/expression.js';
import { civilKinshipOf } from './declarations.js';
import { lk } from '../data/epd/classifiers.js';
import { isYes, amd, byInstance, profileChildren, children, epdDate } from '../data/epd/repository.js';

const ym = (m, y) => (y ? `${String(m || 1).padStart(2, '0')}.${y}` : 'առ այսօր');
// ամիս.տարի. 1–9999 տարիներից դուրս կամ անճանաչելի ամսաթիվը ցուցադրվում է ինչպես լրացված է
const ymFromDate = (d) => { if (d === null || d === undefined || d === '') return 'առ այսօր'; const x = epdDate(d); return x ? `${x.slice(5, 7)}.${x.slice(0, 4)}` : String(d); };

// ───────────────────────────── փոփոխականների մանրամասներ (կանոնի բացատրության համար, տես declarations.js)

/** Կանխիկ դրամական միջոցներն ըստ անձանց (doc.cash_total) */
export function cashDetail(q) {
  const rows = q.rows('de_integrityfinancialmeanscash');
  if (!rows.length) return null;
  return {
    title: 'Կանխիկ դրամական միջոցներ (մերժված տողերը չեն հաշվվում)',
    values: rows.map((r) => v.amd(`${q.profileName(r.profile)}${r.familymembertype ? ` (${lk('c_familymembertype', r.familymembertype)})` : ''}${r.amount_currencyid !== 2 ? ` [${fmtNumber(r.amount_amount)} × ${fmtNumber(r.amount_ratetodefault)}]` : ''}`, amd(r, 'amount'))),
  };
}

/** Քրեական ենթամշակույթի հետ կապի հարցերի պատասխանները (doc.criminal_subculture_count) */
export function subcultureDetail(q) {
  const rows = q.rows('de_integrityrelationtocriminalsubculturenomineeinfo');
  if (!rows.length) return null;
  const act = (r) => lk('c_criminalsubcultureactivities', r.activity);
  return {
    title: 'Քրեական ենթամշակույթի հետ կապի հարցեր',
    values: [...rows.map((r) => v.bool(act(r), isYes(r.haverelation))), ...rows.filter((r) => isYes(r.haverelation) && r.description).map((r) => v.text(`Նկարագրություն՝ ${act(r)}`, r.description))],
  };
}

// ───────────────────────────── կապված հայտարարագրեր (decl.*, INT-05)
/*
 * Հարցաթերթիկը համեմատվում է թեկնածուի նախորդ N տարվա տարեկան հայտարարագրերի հետ (N՝ var.int_decl_years, Q-32)։
 * Անձը կապվում է կենդանի պրոֆիլով (ՀԾՀ), համեմատվում է առանձին (ոչ ընտանիքի կազմով) հայտարարագիրը։
 * Թեկնածուն հայտարարատու չէ, պատուհանում հայտարարագիր չկա կամ N-ը սահմանված չէ՝ «կիրառելի չէ» (համեմատվող հայտարարագրեր չկան)
 */
export function declWindowOf(q, env) {
  if (!q.declarations.length) throw new NotApplicable('Թեկնածուն հայտարարատու չէ (ՀԾՀ-ով հայտարարագիր չկա)');
  const years = env.variable('int_decl_years');
  if (years === null) throw new NotApplicable('Համեմատվող հայտարարագրերի տարիների քանակը սահմանված չէ');
  const decls = q.declarations.filter((d) => d.year >= q.integrity.year - years && d.year <= q.integrity.year - 1);
  if (!decls.length) throw new NotApplicable(`Նախորդ ${years} տարվա հայտարարագրեր չկան`);
  return decls;
}
const uniqText = (list) => list.filter((x, i) => x && list.findIndex((y) => sameText(x, y)) === i);
/** Պաշտոնի տեքստ՝ «հաստատություն — պաշտոն (սկիզբ–ավարտ)». հաստատությունը նշված չէ՝ «պաշտոն (սկիզբ–ավարտ)» */
export const positionText = (inst, pos, start, end) => `${inst ? `${inst} — ` : ''}${pos} (${start}–${end})`;

/**
 * Հայտարարագրերի մերձավոր ազգականներ (decl.relatives). յուրաքանչյուրը երկու ձևով՝ «անուն ազգանուն» և «անուն հայրանուն ազգանուն»,
 * որպեսզի հարցաթերթիկի անունը (մեկ տեքստային դաշտ) համընկնի՝ անկախ հայրանվան նշված լինելուց (ինչպես GIF-R7-ում)
 */
export const declRelatives = (q, env) => uniqText(declWindowOf(q, env).flatMap((d) => q.declProfileRows('de_profilerelatives', d).flatMap((r) => [`${r.firstname} ${r.lastname}`, [r.firstname, r.middlename, r.lastname].filter(Boolean).join(' ')])));
/** Հայտարարագրերում նշված կուսակցություններ (decl.party_names) */
export const declPartyNames = (q, env) => uniqText(declWindowOf(q, env).flatMap((d) => q.declRows('de_membershipinpartiesdetails', d).map((r) => r.partyname)));
/** Հայտարարագրերում՝ կուսակցական անդամակցություն (decl.has_party_membership) */
export const declHasParty = (q, env) => (declWindowOf(q, env).some((d) => isYes(q.declSection('de_membershipinparties', d)?.hasmembership) || q.declRows('de_membershipinpartiesdetails', d).length) ? 1 : 0);
/** Համեմատվող հայտարարագրերի տարիների միջակայքը (կանոն 2. երկու կողմի պաշտոնները ֆիլտրվում են նույն միջակայքով) */
const windowYears = (q, env) => { const years = declWindowOf(q, env).map((d) => d.year); return [Math.min(...years), Math.max(...years)]; };
// տարի ամսաթվային գործողությունների համար. անճանաչելի կամ 1–9999-ից դուրս ամսաթիվը՝ դատարկ
const yearOf = (date) => { const d = epdDate(date); return d ? Number(d.slice(0, 4)) : null; };
/**
 * Հայտարարագրերի պաշտոններ՝ «հաստատություն — պաշտոն (սկիզբ–ավարտ)» (decl.positions), որոնք համընկնում են համեմատվող տարիների
 * հետ (ինչպես հարցաթերթիկի պաշտոնները). ամսաթվերը՝ ամիս և տարի (հարցաթերթիկում օր չկա)։
 * Պաշտոնները վերցվում են հայտարարագրից (հայտարարագրման պահի տվյալ). պաշտոն և այլ պաշտոն՝ հաստատությամբ և ամսաթվերով։
 * Պրոֆիլի պաշտոնների ցանկը EPD-ում կա միայն կենդանի պրոֆիլում (ներկա վիճակ), հայտարարագրի պատճենում՝ ոչ
 */
export function declPositions(q, env) {
  const [from, to] = windowYears(q, env);
  return uniqText(declWindowOf(q, env).flatMap((d) => [
    { institution: d.institution, position: d.position, start: d.positionassumptiondate, end: d.positionterminationdate },
    { institution: d.otherinstitution, position: d.otherposition, start: d.otherpositionassumptiondate, end: d.otherpositionterminationdate },
  ]
    .filter((x) => x.position && (yearOf(x.start) ?? from) <= to && (yearOf(x.end) === null || yearOf(x.end) >= from))
    .map((x) => positionText(lk('c_institution', x.institution), x.position, ymFromDate(x.start), ymFromDate(x.end)))));
}
/** Հարցաթերթիկի պաշտոններ, որոնք համընկնում են համեմատվող հայտարարագրերի տարիների հետ (doc.work_positions_in_window) */
export function workPositionsInWindow(q, env) {
  const [from, to] = windowYears(q, env);
  return q.rows('de_integrityworkpositions').filter((p) => p.startyear <= to && (!p.endyear || p.endyear >= from)).map((p) => positionText(p.institutionname, p.position, ym(p.startmonth, p.startyear), ym(p.endmonth, p.endyear)));
}
/** Հարցաթերթիկում՝ կուսակցական անդամակցություն (doc.has_party_membership) */
export const hasPartyMembership = (q) => (isYes(q.interests?.havepartymembership) || q.rows('de_integrityinterestspartymembership').length > 0 ? 1 : 0);
/**
 * Հարցաթերթիկի կուսակցական անդամակցությունները, որոնք գործել են համեմատվող հայտարարագրերի տարիներին (կանոն 4).
 * սկիզբը՝ միջակայքի ավարտից ոչ ուշ, ավարտը՝ դատարկ կամ միջակայքի սկզբից ոչ շուտ (ինչպես կանոն 2-ի պաշտոնները)
 */
export function partyMembershipsInWindow(q, env) {
  const [from, to] = windowYears(q, env);
  return q.rows('de_integrityinterestspartymembership').filter((m) => (yearOf(m.startdate) ?? from) <= to && (yearOf(m.enddate) === null || yearOf(m.enddate) >= from));
}
/** Համեմատվող տարիներին գործող անդամակցություն (doc.party_membership_in_window). «Այո» պատասխան՝ առանց տողերի, նույնպես 1 */
export const partyMembershipInWindow = (q, env) => (partyMembershipsInWindow(q, env).length > 0 || (isYes(q.interests?.havepartymembership) && !q.rows('de_integrityinterestspartymembership').length) ? 1 : 0);
/** Համեմատվող տարիներին գործող անդամակցությունների կուսակցությունները (doc.party_names_in_window) */
export const partyNamesInWindow = (q, env) => uniqText(partyMembershipsInWindow(q, env).map((m) => m.partyname));
/** Համեմատված հայտարարագրերը (decl.* փոփոխականների մանրամասներ) */
export const declWindowDetail = (q, env) => ({ title: 'Համեմատված հայտարարագրեր', values: [v.text('Տարիներ', declWindowOf(q, env).map((d) => `${d.year} (${d.code})`).sort())] });

// ───────────────────────────── ընտանիքի անդամներ ընդդեմ ՔԿԱԳ-ի (կանոն 1)
/**
 * Հարցաթերթիկում նշված ընտանիքի անդամները՝ համաձայնությունների աղյուսակից (de_integrityfamilymemberconsents) և հարցաթերթիկի
 * պրոֆիլի պատճենի ընտանիքի անդամներից (de_profilefamilymembers). անդամը նշված է, եթե կա որևէ մեկում (Q-37)։
 * Համաձայնությունները կապված են հարցաթերթիկի արմատին (parentid = de_integrity-ի ընթացիկ տարբերակի entityid), ոչ թե բաժնին
 */
export function questionnaireFamily(q) {
  const out = new Map();
  const add = (profileId, type) => { const pr = byInstance('de_profile', profileId); if (pr && !out.has(pr.instanceid)) out.set(pr.instanceid, { ssn: pr.ssn || null, name: `${pr.firstname} ${pr.lastname}`, type }); };
  for (const c of children('de_integrityfamilymemberconsents', q.integrity.entityid)) add(c.profile, c.familymembertype);
  for (const f of profileChildren('de_profilefamilymembers', q.integrity.profile)) add(f.profile, f.type);
  return [...out.values()];
}
/** Հարցաթերթիկում նշված ընտանիքի անդամների ՀԾՀ-ներ (doc.family_ssns) */
export const questionnaireFamilySsns = (q) => questionnaireFamily(q).map((m) => m.ssn).filter(Boolean);
/**
 * ՔԿԱԳ. թեկնածուի ընթացիկ ամուսին/կին և բոլոր երեխաները (կենդանի) ներկայացման օրվա դրությամբ՝ DEC-R2-ի հաշվարկով
 * (ext.civil_family_ssns). ՀԾՀ չունեցող անձը ՀԾՀ-ով համեմատվել չի կարող և ցուցակում չէ (ցուցադրվում է մանրամասներում)
 */
export function civilFamily(q, x) {
  if (q._civilFamily) return q._civilFamily;
  const ssn = q.profile?.ssn;
  if (!ssn) return []; // ՀԾՀ չկա՝ դատարկ ցուցակ, հարցում չի կատարվում
  const date = String(q.integrity.submissiondate).slice(0, 10);
  const k = civilKinshipOf(ssn, date, date, x);
  q._civilFamily = [...k.spouses.map((s) => ({ ...s, relation: 'Ամուսին/կին' })), ...k.children.map((c) => ({ ...c, relation: 'Երեխա' }))];
  return q._civilFamily;
}
export const civilFamilySsns = (q, x) => civilFamily(q, x).map((m) => m.psn).filter(Boolean);
/** ՔԿԱԳ-ի և հարցաթերթիկի ընտանիքի անդամների համեմատություն (կանոն 1-ի բացատրություն) */
export function familyCompareDetail(q, x) {
  const listed = new Set(questionnaireFamilySsns(q));
  const kin = civilFamily(q, x);
  return {
    title: `Ընտանիքի անդամներ. ՔԿԱԳ (${String(q.integrity.submissiondate).slice(0, 10)} դրությամբ) և հարցաթերթիկ`,
    values: [
      ...kin.map((m) => v.text(`${m.relation}՝ ${[m.firstName, m.middleName, m.lastName].filter(Boolean).join(' ')}`, !m.psn ? 'ՀԾՀ չկա ՔԿԱԳ-ում, չի համեմատվում' : listed.has(m.psn) ? `ՀԾՀ ${m.psn}. նշված է հարցաթերթիկում` : `ՀԾՀ ${m.psn}. նշված չէ հարցաթերթիկում`)),
      ...(kin.length ? [] : [v.text('ՔԿԱԳ', q.profile?.ssn ? 'Ամուսին/կին կամ երեխա չի գտնվել' : 'Թեկնածուի ՀԾՀ-ն դատարկ է. ՔԿԱԳ-ի հարցում չի կատարվել')]),
      v.text('Հարցաթերթիկում նշված', questionnaireFamily(q).map((m) => `${m.name} (${m.ssn || 'ՀԾՀ չկա'})`)),
    ],
  };
}

// ───────────────────────────── գույքային դրություն (կանոններ 11a–11f, հարցաթերթիկի դաշտերով՝ լրացման պահի դրությամբ)
const sumAmd = (rows, prefix = 'amount') => rows.reduce((s, r) => s + (amd(r, prefix) || 0), 0);
/**
 * Անկանխիկ միջոցներ՝ բանկային մնացորդներ, էլեկտրոնային հաշիվներ, կրիպտոարժույթ, ավանդներ (doc.noncash_total, SRS 9).
 * Հարցաթերթիկի կրիպտոակտիվների բաժնում մնացորդ չկա, ուստի կրիպտոարժույթը հաշվվում է ձեռքբերման գնով (dealamount)
 */
export const noncashTotal = (q) => sumAmd(q.rows('de_integrityfinancialmeansbankaccountbalances')) + sumAmd(q.rows('de_integrityfinancialmeanselectronicaccounts'))
  + sumAmd(q.rows('de_integritycryptoassetsdetails'), 'dealamount') + sumAmd(q.rows('de_integrityloansanddepositsdepositdetails'));
/**
 * Կանխիկի տողեր, որոնց ծագումը նշված չէ կամ նշված է «Դրամական միջոցի մնացորդը փոքր է 5 մլն դրամից» (c_sourceoforigin 7),
 * եթե **տողի** կամ **անձի** (պրոֆիլի) կանխիկը գերազանցում է կանխիկի շեմը (var.cash_threshold). ընտանիքի ընդհանուր կանխիկը
 * հաշվի չի առնվում, քանի որ «փոքր է 5 մլն-ից» նշումը կարող է ճիշտ լինել անձի համար
 */
export function cashOriginMissing(q, env) {
  const limit = env.variable('cash_threshold');
  if (limit === null) return []; // շեմը սահմանված չէ՝ ստուգում չի կատարվում
  const rows = q.rows('de_integrityfinancialmeanscash');
  const byPerson = {};
  for (const r of rows) byPerson[r.profile] = (byPerson[r.profile] || 0) + (amd(r, 'amount') || 0);
  return rows.filter((r) => (!r.sourceoforigin || r.sourceoforigin === 7) && ((amd(r, 'amount') || 0) > limit || byPerson[r.profile] > limit));
}
/** Ընթացիկ ժամանակահատվածի եկամուտներ (c_integrityrevenuesincomestype 2) */
export const incomeCurrent = (q) => sumAmd(q.rows('de_integrityrevenuesincomes').filter((r) => r.type === 2));
/** Ամիսների թիվը հունվարի 1-ից մինչև լրացման ամսվան նախորդող ամսվա վերջը (doc.income_months) */
/** Ներկայացման օր չկա՝ 0 */
export const incomeMonths = (q) => (q.integrity.submissiondate ? Math.max(0, Number(String(q.integrity.submissiondate).slice(5, 7)) - 1) : 0);
/** Վերջին 3 տարվա և ընթացիկ ժամանակահատվածի եկամուտներ (c_integrityrevenuesincomestype 1 և 2) */
/**
 * Ձեռքբերումների ժամանակահատված (տարի). ֆիքսված է, քանի որ հարցաթերթիկի ձևում եկամուտները տրված են վերջին 3 տարվա և
 * ընթացիկ ժամանակահատվածի համար, և ձեռքբերումները պետք է համեմատվեն նույն ժամանակահատվածի եկամուտների հետ (կանոն 11e)
 */
export const ACQUISITION_YEARS = 3;
export const incomeRecent = (q) => sumAmd(q.rows('de_integrityrevenuesincomes'));
/**
 * Լրացման օրվան նախորդող ACQUISITION_YEARS (3) տարում **գնված** (c_dealmethod 3) **սեփական** (տեսակ 1, արժեթղթերում՝ 1 և 3) անշարժ գույքի,
 * տրանսպորտային միջոցների, թանկարժեք գույքի և արժեթղթերի գները (dealamount). նվիրատվությամբ, ժառանգությամբ կամ «այլ»
 * եղանակով ստացված և երրորդ անձի անունով (փաստացի տնօրինվող) գույքը չի հաշվվում. ամսաթիվը՝ dealdate, թանկարժեք գույքի համար՝ acquisitionyear
 */
export function recentAcquisitions(q) {
  if (!q.integrity.submissiondate) return []; // ներկայացման օր չկա՝ ժամանակահատվածը որոշված չէ
  const n = ACQUISITION_YEARS;
  const date = String(q.integrity.submissiondate).slice(0, 10);
  const from = `${Number(date.slice(0, 4)) - n}${date.slice(4)}`;
  // սեփական գույքի տեսակներ (c_integrity*detailstype). արժեթղթերում՝ 1 բաժնային և 3 պարտքային (2, 4՝ փաստացի տնօրինվող)
  const bought = (r, own = [1]) => r.dealmethod === 3 && own.includes(r.type);
  const byDate = (t, label, own) => q.rows(t).filter((r) => bought(r, own) && epdDate(r.dealdate) && epdDate(r.dealdate) >= from && epdDate(r.dealdate) <= date).map((r) => ({ label, date: epdDate(r.dealdate), amount: amd(r, 'dealamount') || 0, row: r }));
  return [
    ...byDate('de_integrityrealestatedetails', 'Անշարժ գույք'),
    ...byDate('de_integrityvehicledetails', 'Տրանսպորտային միջոց'),
    ...byDate('de_integritysecurityandinvestmentdetails', 'Արժեթղթեր և ներդրումներ', [1, 3]),
    ...q.rows('de_integrityexpensivepropertydetails').filter((r) => bought(r) && r.acquisitionyear && r.acquisitionyear >= Number(from.slice(0, 4)) && r.acquisitionyear <= Number(date.slice(0, 4))).map((r) => ({ label: 'Թանկարժեք գույք', date: String(r.acquisitionyear), amount: amd(r, 'dealamount') || 0, row: r })),
  ];
}
/**
 * Երրորդ անձի անունով («փաստացի տիրապետվող/տնօրինվող») գույք.
 *   • ֆինանսական միջոցներ (կանխիկ, բանկային և էլեկտրոնային հաշիվներ, ավանդներ, փոխառություններ, արժեթղթեր)՝ «Այո» պատասխան կամ այդ տեսակի տող
 *   • անշարժ գույք, տրանսպորտ, թանկարժեք գույք՝ միայն ձեռքբերման գնով տող (գույքը ձեռք է բերվել թեկնածուի հաշվին). «90 օր և ավելի
 *     փաստացի տիրապետվող» հարցը ներառում է նաև վարձով կամ ծնողների բնակարանը և ընտանիքի կամ ծառայողական մեքենան, ուստի պատասխանը չի հաշվվում
 */
export function thirdPartyAssets(q) {
  const s = (t) => q.section(t) || {};
  const items = [
    ['Կանխիկ դրամ', isYes(s('de_integrityfinancialmeans').hasactuallypossessedcash), 'de_integrityfinancialmeanscash', [2]],
    ['Բանկային հաշիվների մնացորդներ', isYes(s('de_integrityfinancialmeans').hasactuallypossessedbankaccountbalances), 'de_integrityfinancialmeansbankaccountbalances', [2]],
    ['Էլեկտրոնային հաշիվներ', isYes(s('de_integrityfinancialmeans').hasactuallypossessedelectronicaccounts), 'de_integrityfinancialmeanselectronicaccounts', [2]],
    ['Բանկային ավանդներ', isYes(s('de_integrityloansanddeposits').hasactuallypossesseddeposit), 'de_integrityloansanddepositsdepositdetails', [2]],
    ['Փոխառություններ', isYes(s('de_integrityloansanddeposits').hasactuallypossessedloan), 'de_integrityloansanddepositsloandetails', [2]],
    ['Անշարժ գույք', false, 'de_integrityrealestatedetails', [2], true],
    ['Տրանսպորտային միջոց', false, 'de_integrityvehicledetails', [2], true],
    ['Թանկարժեք գույք', false, 'de_integrityexpensivepropertydetails', [2], true],
    ['Արժեթղթեր և ներդրումներ', isYes(s('de_integritysecurityandinvestment').hasactuallypossessedsecurityandinvestment) || isYes(s('de_integritysecurityandinvestment').hasdeptactuallypossessedsecurityandinvestment), 'de_integritysecurityandinvestmentdetails', [2, 4]],
  ];
  return items.map(([label, flag, table, types, pricedOnly]) => ({ label, flag, rows: q.rows(table).filter((r) => types.includes(r.type) && (!pricedOnly || (amd(r, 'dealamount') || 0) > 0)).length })).filter((x) => x.flag || x.rows > 0);
}
const fmtI = fmtAmd;
export const propertyDetail = (q, x, env) => {
  const acq = recentAcquisitions(q, env);
  const tp = thirdPartyAssets(q);
  return {
    title: 'Գույքային դրություն (հարցաթերթիկի լրացման պահի դրությամբ)',
    values: [
      v.amd('Կանխիկ', q.rows('de_integrityfinancialmeanscash').reduce((s, r) => s + (amd(r, 'amount') || 0), 0)),
      v.amd('Անկանխիկ (բանկային մնացորդներ, էլեկտրոնային հաշիվներ, կրիպտոարժույթ, ավանդներ)', noncashTotal(q)),
      v.text('Կանխիկ (տողը կամ անձը > շեմ)՝ ծագումը նշված չէ կամ «փոքր է 5 մլն-ից»', cashOriginMissing(q, env).map((r) => fmtI(amd(r, 'amount') || 0))),
      v.amd(`Ընթացիկ ժամանակահատվածի եկամուտներ (${incomeMonths(q)} ամիս)`, incomeCurrent(q)),
      v.amd('Եկամուտներ՝ վերջին 3 տարի և ընթացիկ ժամանակահատված', incomeRecent(q)),
      v.text(`Գնումներ (սեփական) վերջին ${ACQUISITION_YEARS} տարում`, acq.map((a) => `${a.label} (${fmtDate(a.date)})՝ ${fmtI(a.amount)}`)),
      v.text('Երրորդ անձի անունով գույք', tp.map((t) => `${t.label}${t.rows ? ` (${t.rows} տող)` : ' («Այո» պատասխան)'}`)),
    ],
  };
};
