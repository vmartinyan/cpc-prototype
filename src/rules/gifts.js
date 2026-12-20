/**
 * Նվերների ձևաթղթեր — SRS բաժին 6։ Կանոնները կառուցիչով են (սկզբնականները՝ ruleSeeds.js), քաշ չունեն (GIF-03, COM-18)։
 * Այստեղ՝ կառուցիչի փոփոխականների հաշվարկներ և մանրամասներ (կանոնի բացատրության համար)։ Ագրեգատները (քանակ, արժեք
 * ըստ տարվա) հաշվարկվում են նույն ստացողի (originalprofile) բոլոր ձևաթղթերով (GIF-01)։
 */
import { v } from './common.js';
import { fmtDate, fmtNumber } from '../format.js';
import { civilKinshipOf, civilKinList } from './declarations.js';
import { NotApplicable } from '../engine/expression.js';
import { lk } from '../data/epd/classifiers.js';
import { CURRENCY_CODE } from '../data/epd/exchangeRates.js';

// ───────────────────────────── փոփոխականների մանրամասներ (կանոնի բացատրության համար, տես declarations.js)

/** Նվերի արժեքը սկզբնական արժույթով (doc.amount_amd). ՀՀ դրամով նվերի համար՝ չկա */
export function giftAmountDetail(g) {
  if (g.gift.amount_currencyid === 2) return null;
  return { title: 'Նվերի արժեքը', values: [v.text('Սկզբնական արժույթ (amount_*)', `${fmtNumber(g.gift.amount_amount)} ${CURRENCY_CODE[g.gift.amount_currencyid]} × ${fmtNumber(g.gift.amount_ratetodefault)}`)] };
}

/** Նույն մակարդակի նվերներ (doc.peer_min, doc.peer_median). պաշտոնի տեսակ, ենթադասակարգում, համեմատվող նվերների քանակ */
export function peerDetail(g) {
  // խումբը որոշված չէ (պաշտոնի տեսակը դատարկ է)՝ համեմատվող նվերներ չկան
  const count = g.positiontype ? g.agg.peerCount : 0;
  return {
    title: 'Նույն մակարդակի պաշտոնյաների նվերներ',
    values: [
      v.text('Պաշտոնի տեսակ (profile.positiontype)', lk('c_positiontype', g.positiontype)),
      v.text('Ենթադասակարգում', lk('c_giftsubclassification', g.gift.giftsubclassification)),
      v.num('Համեմատվող նվերների քանակ (0-ից տարբեր արժեքով)', count),
      ...(count ? [v.amd('Նվազագույն արժեք', g.agg.peerMin), v.amd('Մեդիան արժեք', g.agg.peerMedian)] : []),
    ],
  };
}

/**
 * Նույն պաշտոնի տեսակի և ենթադասակարգման նվազագույն արժեք (doc.peer_min). ենթադասակարգումը սահմանված է միայն
 * 1 և 2 դասակարգումների համար (այլ նվերի համար՝ կիրառելի չէ). ստացողի պաշտոնի տեսակը դատարկ է՝ դատարկ արժեք (կանոնը չի աշխատում)
 */
export function peerMin(g) {
  if (!peerGroup(g)) return null;
  return g.agg.peerMin || 0;
}

/** Նույն պաշտոնի տեսակի և ենթադասակարգման մեդիան արժեք (doc.peer_median)՝ նույն խմբով, ինչ doc.peer_min-ը */
export function peerMedian(g) {
  if (!peerGroup(g)) return null;
  return g.agg.peerMedian || 0;
}

/** Նույն մակարդակի խումբը որոշված է (պաշտոնի տեսակը լրացված է) */
function peerGroup(g) {
  if (!g.gift.giftsubclassification) throw new NotApplicable('Նվերի ենթադասակարգումը նշված չէ (այն սահմանված է միայն 1 և 2 դասակարգումների համար)');
  return !!g.positiontype;
}

// ───────────────────────────── ցուցակներ (missing()/common())
/** Նվիրատուի անվանումը՝ իրավաբանական անձի անվանում կամ անուն-ազգանուն (doc.giver_name, մեկ տարրով ցուցակ) */
export const giverName = (g) => [g.gift.giverlegalentityname || g.gift.givername].filter(Boolean);
/**
 * Ստացողի տվյալ (ստացման) և նախորդ N տարիների (var.gift_contract_years) տարեկան հայտարարագրերի «5 մլն դրամից ավել
 * պայմանագրեր» բաժնի պայմանագրերը։ Միջակայքում հայտարարագիր չկա՝ դատարկ ցուցակ (կանոնը չի աշխատում)
 */
const contractsInWindow = (g, env) => {
  const years = env.variable('gift_contract_years');
  if (years === null) return []; // տարիների քանակը սահմանված չէ՝ դատարկ ցուցակ
  return g.recipientContracts.filter((c) => c.declYear >= g.year - years && c.declYear <= g.year);
};
/** Պայմանագրերի մյուս կողմերը՝ պետական մարմին, համայնք (counterpartname) (decl.contract_parties) */
export const contractParties = (g, env) => contractsInWindow(g, env).map((c) => c.counterpartname).filter(Boolean);
export const contractsDetail = (g, env) => {
  const years = env.variable('gift_contract_years');
  const list = contractsInWindow(g, env);
  return {
    title: years === null ? 'Ստացողի 5 մլն դրամից ավել պայմանագրեր (տարիների քանակը սահմանված չէ)' : `Ստացողի 5 մլն դրամից ավել պայմանագրեր (${g.year - years}–${g.year} թթ. հայտարարագրեր)`,
    values: list.length ? list.map((c) => v.amd(`${c.counterpartname} — ${c.contractholder || '—'} (${c.declYear} թ. հայտարարագիր, կնքված ${fmtDate(c.contractsigndate)})`, Number(c.cost))) : [v.text('Պայմանագրեր', 'Միջակայքում հայտարարագրեր կամ պայմանագրեր չկան')],
  };
};
/**
 * Ստացողի ընտանիքի անդամները, մերձավոր ազգականները և խնամիները՝ ՔԿԱԳ-ից (ext.civil_kin_names), նույն սահմանումներով,
 * ինչ հայտարարագրերի DEC-R2-ում. ակտերը՝ մինչև նվերի ստացման օրը, մահը՝ ստացման օրվա դրությամբ։
 * Յուրաքանչյուր ազգական ցուցակում է երկու ձևով՝ «անուն ազգանուն» և «անուն հայրանուն ազգանուն» (ՔԿԱԳ-ի fathers_name), որպեսզի
 * նվիրատուն համընկնի՝ անկախ հայրանվան նշված լինելուց. ստացողի ՀԾՀ չկա՝ դատարկ ցուցակ (հարցում չի կատարվում)
 */
export function civilKin(g, x) {
  const ssn = g.recipient?.ssn;
  if (!ssn) return [];
  return civilKinList(civilKinshipOf(ssn, g.gift.receiptdate, g.gift.receiptdate, x));
}
const fullName = (p) => [p.firstName, p.middleName, p.lastName].filter(Boolean).join(' ');
export const civilKinNames = (g, x) => civilKin(g, x).flatMap((p) => [...new Set([`${p.firstName} ${p.lastName}`, fullName(p)])]);
export const civilKinDetail = (g, x) => {
  const list = civilKin(g, x);
  return { title: `Ստացողի ընտանիքի անդամներ, մերձավոր ազգականներ և խնամիներ (ՔԿԱԳ, ${g.gift.receiptdate} դրությամբ)`, values: list.length ? list.map((p) => v.text(fullName(p), p.relation)) : [v.text('ՔԿԱԳ', g.recipient?.ssn ? 'Ազգականներ չեն գտնվել' : 'Ստացողի ՀԾՀ-ն դատարկ է. ՔԿԱԳ-ի հարցում չի կատարվել')] };
};

// ───────────────────────────── AI գնահատական (EPD, de_giftpriceevaluation, GIF-04)
/**
 * EPD-ի ավարտված AI գնահատականի արժեքը։ Գնահատական չկա, այն ավարտված չէ կամ արժեքը որոշել չի հաջողվել՝ դատարկ արժեք
 * (ինչպես փաստաթղթի դատարկ դաշտը), և դրա հետ համեմատությունը կեղծ է, այսինքն՝ կանոնը (GIF-R5) չի աշխատում
 */
function aiField(g, field) {
  const e = g.priceEvaluation;
  if (!e || e.status !== 2 || e.unabletodeterminevalue) return null;
  return e[field] ?? null;
}
export const aiValue = (g) => aiField(g, 'estimatedvalue_amd');
export const aiValueMin = (g) => aiField(g, 'estimatedvaluemin_amd');
export const aiValueMax = (g) => aiField(g, 'estimatedvaluemax_amd');
/** AI գնահատականի մանրամասներ (doc.ai_value*). արժեքներ, վստահություն, գնահատված առարկա */
export function aiDetail(g) {
  const e = g.priceEvaluation;
  if (!e) return null;
  return {
    title: 'EPD-ի AI գնահատական',
    values: [
      v.text('Գնահատված առարկա', e.identifieditem || '—'),
      ...(e.unabletodeterminevalue ? [v.text('Արդյունք', 'Արժեքը որոշել չի հաջողվել')] : [v.amd('Նվազագույն արժեք', e.estimatedvaluemin_amd), v.amd('Առավել հավանական արժեք', e.estimatedvalue_amd), v.amd('Առավելագույն արժեք', e.estimatedvaluemax_amd)]),
      v.text('Գնահատման վստահություն', lk('c_aiconfidencelevel', e.estimationconfidence)),
    ],
  };
}
