/**
 * Հայտարարագրերի տվյալների օգնական հաշվարկներ (SRS բաժին 4), որոնց վրա հիմնված են կառուցիչի փոփոխականները
 * (ext.civil_*, doc.loans_received_nonmortgage), և ձեռքով նշման կանոնը (DEC-R7)։ Հայտարարագրերի կանոնները
 * ստեղծվում են կառուցիչով (սկզբնականները՝ ruleSeeds.js)։
 */
import { v, normName } from './common.js';
import { NotApplicable } from '../engine/expression.js';
import { byInstance, profileChildren, amd } from '../data/epd/repository.js';
import { DECLARANT_TYPE, lk } from '../data/epd/classifiers.js';

/** Հայտարարագրի մերձավոր ազգականների տեսակներ (c_relativetype) */
const REL = { adultChild: [2], parent: [1], sibling: [3, 4], inlaw: [5] };

/**
 * ՔԿԱԳ-ի տվյալով ընտանիքի անդամներ և մերձավոր ազգականներ/խնամիներ և հայտարարագրում նշվածները (DEC-R2,
 * կառուցիչի ext.civil_* և doc.* փոփոխականներ)։
 *   • ընտանիքի անդամ՝ ընթացիկ ամուսին/կին (ամենաուշ ակտը նրա հետ ամուսնության է) + երեխաներ (ծննդյան ակտերից)
 *   • մերձավոր ազգական՝ ծնողներ + եղբայրներ/քույրեր. ծնողները՝ հայտարարատուի ծննդյան ակտից, եղբայրները/քույրերը՝
 *     ծնողների ՀԾՀ-ով հարցվող նրանց մյուս երեխաների ծննդյան ակտերից (ներառյալ խորթ եղբայրները/քույրերը)
 *   • խնամի՝ ամուսնու/կնոջ ծնողներ. ամուսնու ՀԾՀ-ով հարցվում է նրա ծննդյան ակտը
 *   • հաշվի են առնվում միայն մինչև հաշվետու տարվա վերջը կատարված ակտերը
 *   • մահացածները հաշվի չեն առնվում և չեն ցուցադրվում. ստուգվում է ՔԿԱԳ-ի մահվան ակտով (անձի ՀԾՀ-ով հարցում,
 *     ամսաթիվը՝ cert_date)՝ հայտարարագրի ներկայացման (հրապարակման, publishedon) օրվա դրությամբ։
 *     ՀԾՀ չունեցող անձի մահը չի ստուգվում (հաշվվում է որպես կենդանի)
 * Հայտարարագրից՝ ընտանիքի անդամներ, «Չափահաս զավակ» (2), «Ծնող» (1), «Եղբայր»/«Քույր» (3, 4), «Ամուսնու ծնող» (5)։
 * ՀԾՀ-ն՝ հայտարարատուի պրոֆիլից (originaldeclarant → de_profile.ssn). de_declaration.ssn-ը EPD-ում լրացված է հայտարարագրերի
 * միայն ~17%-ում։ ՀԾՀ չկա՝ ՔԿԱԳ-ի հարցում չի կատարվում, noSsn = true (ՔԿԱԳ-ի քանակները դատարկ են, կանոնը չի աշխատում)
 * @param d    պաշտոնատար անձի հայտարարագիր (de_declaration)
 * @param ext  { get, snap }՝ արտաքին տվյալների հարցում և պատասխանի պահպանում (COM-14, COM-16)
 */
export function civilKinship(d, ext) {
  if (d.declaranttype === DECLARANT_TYPE.family) throw new NotApplicable('Ընտանիքի անդամի առանձին հայտարարագիր. կանոնը կիրառվում է պաշտոնատար անձի հայտարարագրի նկատմամբ');
  const ssn = byInstance('de_profile', d.originaldeclarant)?.ssn || d.ssn || null;
  const asOf = `${d.year}-12-31`;
  // մահը ստուգվում է ներկայացման (հրապարակման) օրվա դրությամբ. չհրապարակված հայտարարագրի դեպքում՝ տարվա վերջի
  const submitted = (d.publishedon || '').slice(0, 10) || asOf;
  const { spouses, formerSpouses, children, parents, siblings, inlaws, deceased, unchecked } = ssn ? civilKinshipOf(ssn, asOf, submitted, ext) : NO_KIN;

  const relatives = profileChildren('de_profilerelatives', d.declarant);
  const relOf = (types) => relatives.filter((r) => types.includes(r.relativetype));
  const declared = {
    familyMembers: profileChildren('de_profilefamilymembers', d.declarant).map((f) => { const pr = byInstance('de_profile', f.profile); return pr && { ...pr, familymembertype: f.type }; }).filter(Boolean),
    adultChildren: relOf(REL.adultChild),
    parents: relOf(REL.parent),
    siblings: relOf(REL.sibling),
    inlaws: relOf(REL.inlaw),
  };
  // ՀԾՀ չկա՝ ՔԿԱԳ-ի քանակները դատարկ են (ոչ թե 0)
  const civil = ssn ? { family: spouses.length + children.length, parents: parents.length, siblings: siblings.length, relatives: parents.length + siblings.length, inlaws: inlaws.length }
    : { family: null, parents: null, siblings: null, relatives: null, inlaws: null };
  const decl = { family: declared.familyMembers.length + declared.adultChildren.length, parents: declared.parents.length, siblings: declared.siblings.length, relatives: declared.parents.length + declared.siblings.length, inlaws: declared.inlaws.length };
  return { spouses, formerSpouses, children, parents, siblings, inlaws, deceased, unchecked, declared, civil, decl, asOf, submitted, noSsn: !ssn };
}
const NO_KIN = { spouses: [], formerSpouses: [], children: [], parents: [], siblings: [], inlaws: [], deceased: { spouses: [], children: [], parents: [], siblings: [], inlaws: [] }, unchecked: [] };

/**
 * ՔԿԱԳ-ի տվյալով անձի ընտանիքի անդամներ, մերձավոր ազգականներ և խնամիներ (սահմանումները՝ civilKinship-ում)
 * @param ssn        անձի ՀԾՀ
 * @param asOf       հաշվի են առնվում մինչև այս օրը կատարված ակտերը
 * @param deathAsOf  մահը ստուգվում է այս օրվա դրությամբ
 */
export function civilKinshipOf(ssn, asOf, deathAsOf, ext) {
  const submitted = deathAsOf;
  const allActsOf = (psn) => {
    const res = ext.get('civilFamily', psn);
    ext.snap(res.snapshot);
    return [...res.value].sort((x, y) => (x.actDate || '').localeCompare(y.actDate || ''));
  };
  const actsOf = (psn) => allActsOf(psn).filter((x) => !x.actDate || x.actDate <= asOf);
  const keyOf = (x) => x.psn || `${normName(x.firstName)}|${x.birthDate}`;
  const uniq = (list) => [...new Map(list.map((x) => [keyOf(x), x])).values()];
  /** Մահվան ստուգում՝ ՔԿԱԳ-ի մահվան ակտով (ամսաթիվը համեմատվում է ներկայացման ամսաթվի հետ) */
  const deathOf = (x) => {
    if (!x.psn) return { status: 'unknown' };
    const act = allActsOf(x.psn).find((y) => y.actType === 'death' && y.actDate && y.actDate <= submitted);
    return act ? { status: 'dead', date: act.actDate, actRef: act.actRef } : { status: 'alive' };
  };
  const withDeath = (list) => list.map((x) => ({ ...x, death: deathOf(x) }));
  const alive = (list) => list.filter((x) => x.death.status !== 'dead');
  const dead = (list) => list.filter((x) => x.death.status === 'dead');

  const acts = actsOf(ssn);
  const lastBySpouse = new Map();
  for (const x of acts) if (x.spouse) lastBySpouse.set(keyOf(x.spouse), x);
  const allSpouses = withDeath([...lastBySpouse.values()].filter((x) => x.actType === 'marriage').map((x) => ({ ...x.spouse, act: x })));
  const formerSpouses = [...lastBySpouse.values()].filter((x) => x.actType === 'divorce').map((x) => ({ ...x.spouse, act: x }));
  const allChildren = withDeath(uniq(acts.filter((x) => x.child).map((x) => ({ ...x.child, act: x }))));
  const allParents = withDeath(uniq(acts.filter((x) => x.actType === 'own_birth').flatMap((x) => x.parents)));
  // եղբայրներ/քույրեր՝ բոլոր ծնողների (նաև մահացածների) ակտերով
  const allSiblings = withDeath(uniq(allParents.filter((p) => p.psn).flatMap((p) => actsOf(p.psn).filter((x) => x.child && x.child.psn !== ssn).map((x) => ({ ...x.child, act: x })))));
  const spouses = alive(allSpouses);
  // խնամիներ՝ կենդանի ամուսնու ծնողները
  const allInlaws = withDeath(uniq(spouses.filter((sp) => sp.psn).flatMap((sp) => actsOf(sp.psn).filter((x) => x.actType === 'own_birth').flatMap((x) => x.parents))));
  const children = alive(allChildren);
  const parents = alive(allParents);
  const siblings = alive(allSiblings);
  const inlaws = alive(allInlaws);
  const deceased = { spouses: dead(allSpouses), children: dead(allChildren), parents: dead(allParents), siblings: dead(allSiblings), inlaws: dead(allInlaws) };
  const unchecked = [...allSpouses, ...allChildren, ...allParents, ...allSiblings, ...allInlaws].filter((x) => x.death.status === 'unknown');
  return { spouses, formerSpouses, children, parents, siblings, inlaws, deceased, unchecked };
}

/** Կենդանի ամուսին/կին, երեխաներ, ծնողներ, եղբայրներ/քույրեր և խնամիներ՝ մեկ ցուցակով (GIF-R7) */
export const civilKinList = (k) => [
  ...k.spouses.map((x) => ({ ...x, relation: 'Ամուսին/կին' })), ...k.children.map((x) => ({ ...x, relation: 'Երեխա' })),
  ...k.parents.map((x) => ({ ...x, relation: 'Ծնող' })), ...k.siblings.map((x) => ({ ...x, relation: 'Եղբայր/քույր' })),
  ...k.inlaws.map((x) => ({ ...x, relation: 'Ամուսնու/կնոջ ծնող' })),
];

/**
 * DEC-R2-ի հաշվարկ գնահատման շրջանակի համար. կիրառվում է միայն պաշտոնատար անձի առանձին հաշվարկում։
 * Ընտանիքի ընդհանուր կազմում ստուգումը նույնն է (հայտարարագրի ամբողջականություն), ուստի կիրառելի չէ։
 */
export function civilKinshipOfScope(scope, ext) {
  if (scope.kind === 'family') throw new NotApplicable('Ընտանիքի ընդհանուր կազմ. կանոնը ստուգում է պաշտոնատար անձի հայտարարագրի ամբողջականությունը և կիրառվում է միայն առանձին հաշվարկում');
  return civilKinship(scope.decls[0], ext);
}

/**
 * DEC-R5. տարվա ընթացքում ստացված վարկեր (եկամտի տեսակ 13)՝ բաժանված հիփոթեքայինների և մնացածի։ Հիփոթեքային է այն տողը, որի
 * տեքստում (նկարագրություն, վճարող, կապի բնույթ) կա բանալի բառերից որևէ մեկը (scope.mortgageKeywords, համակարգային
 * փոփոխական mortgage_keywords). համեմատությունը՝ բառի մաս, առանց մեծատառ/փոքրատառ տարբերության
 */
export function receivedLoans(scope) {
  const kws = (scope.mortgageKeywords || []).map((k) => String(k).toLocaleLowerCase('hy').trim()).filter(Boolean);
  const amdOf = (r) => amd(r, 'amount') ?? 0;
  const rows = (scope.exp ? scope.exp.rows('de_revenuesincomes') : []).filter((r) => r.incometype === 13).map((row) => {
    const text = [row.description, row.incomepayerfullname, row.natureofrelationshipwithpayer].filter(Boolean).join(' ').toLocaleLowerCase('hy');
    const keyword = kws.find((k) => text.includes(k)) || null;
    return { row, amd: amdOf(row), mortgage: !!keyword, keyword };
  });
  const mortgage = rows.filter((x) => x.mortgage);
  const sum = (list) => list.reduce((t, x) => t + x.amd, 0);
  return { rows, mortgage, allSum: sum(rows), otherSum: sum(rows.filter((x) => !x.mortgage)) };
}

/** Ձեռքով ռիսկային նշում (չափորոշիչ 7, COM-20). առանձին տրամաբանություն՝ engine/evaluator.js */
export const MANUAL_RULE = {
  id: 'DEC-R7',
  direction: 'declarations',
  title: 'Լրացուցիչ ռիսկի գործոն (մասնագետի ձեռքով դրվող ռիսկային նշում)',
  criterion: 'Մասնագետն ինքն է գնահատում կոնկրետ դեպքը (օր.՝ գույքի գործարքի գինը էապես տարբերվում է կադաստրային շուկայական արժեքից)',
  srsRef: 'Բաժին 4, չափորոշիչ 7 (քաշ մինչև 25); COM-20',
  requirements: ['COM-20'],
  weight: 25,
  manual: true,
};

// ───────────────────────────── փոփոխականների մանրամասներ (կանոնի բացատրության համար)
/*
 * Կոդով հաշվարկվող փոփոխականների մանրամասները։ Դրանք ցուցադրվում են ցանկացած կանոնի բացատրության մեջ, որի պայմանն
 * օգտագործում է այդ փոփոխականը, այնպես որ բացատրությունը կախված է պայմանից, ոչ թե կանոնից։
 * Վերադարձնում են { title, values?, comparison? } (comparison՝ components/common.jsx ComparisonTable)
 */
const fmtDate = (iso) => (iso ? iso.split('-').reverse().join('.') : '');
const personText = (x) => `${x.firstName} ${x.lastName}${x.birthDate ? ` (ծնվ. ${fmtDate(x.birthDate)})` : ''}`;

/** ՔԿԱԳ-ի տվյալով և հայտարարագրում նշված անձինք (ext.civil_*) */
export function civilDetail(scope, ext) {
  const k = civilKinshipOfScope(scope, ext);
  const civ = (list, role) => list.map((x) => ({ name: personText(x), note: x.death?.status === 'unknown' ? `${role} · ՀԾՀ չկա, մահը չի ստուգվել` : role }));
  const dec = (list, note) => list.map((x) => ({ name: `${x.firstname} ${x.lastname}`, note: note(x) }));
  const row = (label, civilItems, declItems) => ({ label, left: civilItems, right: declItems, gap: civilItems.length > declItems.length });
  const relType = (x) => lk('c_relativetype', x.relativetype);
  const values = k.noSsn ? [v.text('ՔԿԱԳ', 'Հայտարարատուի ՀԾՀ-ն դատարկ է. ՔԿԱԳ-ի հարցում չի կատարվել')] : [
    ...(k.parents.length ? [] : [v.text('ՔԿԱԳ. հայտարարատուի ծննդյան ակտ', 'չի գտնվել. ծնողները և եղբայրները/քույրերը հնարավոր չէ որոշել')]),
    ...(k.formerSpouses.length ? [v.text('Հաշվի չի առնվել (ամուսնալուծություն)', k.formerSpouses.map(personText).join('; '))] : []),
  ];
  return {
    title: 'ՔԿԱԳ և հայտարարագիր. ընտանիքի անդամներ, մերձավոր ազգականներ, խնամիներ (մահացածները հաշվի չեն առնվում)',
    comparison: {
      columns: ['ՔԿԱԳ', 'Հայտարարագիր'],
      rows: [
        row('Ընտանիքի անդամներ', [...civ(k.spouses, 'ամուսին/կին'), ...civ(k.children, 'երեխա')],
          [...dec(k.declared.familyMembers, (x) => lk('c_familymembertype', x.familymembertype)), ...dec(k.declared.adultChildren, relType)]),
        row('Մերձավոր ազգականներ (ծնողներ, եղբայրներ/քույրեր)', [...civ(k.parents, 'ծնող'), ...civ(k.siblings, 'եղբայր/քույր')], dec([...k.declared.parents, ...k.declared.siblings], relType)),
        row('Խնամիներ (ամուսնու/կնոջ ծնողներ)', civ(k.inlaws, 'ամուսնու ծնող'), dec(k.declared.inlaws, relType)),
      ],
    },
    values,
  };
}

const kindName = (type) => ({ 1: 'տարեկան', 2: 'պաշտոնը ստանձնելու', 3: 'պաշտոնը դադարեցնելու' }[type] || '');
const EVENT_TEXT = { late: 'ներկայացվել է տույժից հետո', unsubmitted: 'չի ներկայացվել', before: 'ներկայացվել է մինչև տույժը' };
/** Անձի վարչական տույժերը մինչև հաշվետու տարին ներառյալ (ext.penalty_*, doc.is_published) */
export function penaltyDetail(scope) {
  const pc = scope.penaltyCheck;
  if (!pc?.loaded) return null;
  const values = pc.events.length
    ? pc.events.map((e, i) => { const r = e.record; return v.text(`Վարչական տույժ${pc.events.length > 1 ? ` ${i + 1}` : ''}`,
      [`${e.year} թ. ${kindName(e.type)}`, `ՎԻՎ Ա ${r.vivNumber || '—'} ${fmtDate(r.vivDate)}`, e.decl?.code, `${EVENT_TEXT[e.kind]}${e.publishedOn ? ` (${fmtDate(e.publishedOn)})` : ''}`, r.basis && `հիմք ${r.basis}`].filter(Boolean).join(' · ')); })
    : [v.text('Վարչական տույժեր', `Մինչև ${pc.year} թ. ներառյալ չկան`)];
  return { title: 'Վարչական տույժեր (տույժերի ֆայլ)', values };
}

/** Տարվա ընթացքում ստացված վարկերի տողերը՝ հիփոթեքայինների նշումով (doc.loans_received, doc.loans_received_nonmortgage) */
export function loansDetail(scope) {
  const L = receivedLoans(scope);
  if (!L.rows.length) return null;
  return {
    title: 'Ստացված վարկեր և փոխառություններ (եկամտի տեսակ 13)',
    values: L.rows.map((x, i) => v.amd(`Վարկ/փոխառություն ${i + 1}${x.row.incomepayerfullname ? ` (${x.row.incomepayerfullname})` : ''}${x.mortgage ? ` — հիփոթեքային («${x.keyword}»), doc.loans_received_nonmortgage-ում չի հաշվվում` : ''}`, x.amd)),
  };
}

/** Նախորդ տարիների խնայողությունն ըստ հայտարարագրերի (doc.prev_savings, doc.family_prev_savings) */
export function savingsDetail(scope) {
  const p = scope.prevSavings;
  return {
    title: 'Նախորդ տարիների խնայողություն՝ եկամուտ − ընթացիկ տարեկան ծախս',
    values: p.years.length ? p.years.map((y) => v.amd(`${y.year} (${y.code})՝ եկամուտ ${Math.round(y.income).toLocaleString('hy-AM')} − ծախս ${Math.round(y.expense).toLocaleString('hy-AM')}`, y.savings)) : [v.text('Նախորդ հայտարարագրեր', 'չկան')],
  };
}
