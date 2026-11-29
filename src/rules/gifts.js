/**
 * Նվերների ձևաթղթեր — SRS բաժին 6։ Կանոնները կառուցիչով են (սկզբնականները՝ ruleSeeds.js), քաշ չունեն (GIF-03, COM-18)։
 * Այստեղ՝ կառուցիչի փոփոխականների հաշվարկներ և մանրամասներ (կանոնի բացատրության համար)։ Ագրեգատները (քանակ, արժեք
 * ըստ տարվա) հաշվարկվում են նույն ստացողի (originalprofile) բոլոր ձևաթղթերով (GIF-01)։
 */
import { v } from './common.js';
import { NotEvaluated, NotApplicable } from '../engine/expression.js';
import { lk } from '../data/epd/classifiers.js';
import { CURRENCY_CODE } from '../data/epd/exchangeRates.js';

// ───────────────────────────── փոփոխականների մանրամասներ (կանոնի բացատրության համար, տես declarations.js)

/** Նվերի արժեքը սկզբնական արժույթով (doc.amount_amd). ՀՀ դրամով նվերի համար՝ չկա */
export function giftAmountDetail(g) {
  if (g.gift.amount_currencyid === 2) return null;
  return { title: 'Նվերի արժեքը', values: [v.text('Սկզբնական արժույթ (amount_*)', `${g.gift.amount_amount} ${CURRENCY_CODE[g.gift.amount_currencyid]} × ${g.gift.amount_ratetodefault}`)] };
}

/** Նույն մակարդակի նվերներ (doc.peer_min). պաշտոնի տեսակ, ենթադասակարգում, համեմատվող նվերների քանակ */
export function peerDetail(g) {
  return {
    title: 'Նույն մակարդակի պաշտոնյաների նվերներ',
    values: [
      v.text('Պաշտոնի տեսակ (profile.positiontype)', lk('c_positiontype', g.positiontype)),
      v.text('Ենթադասակարգում', lk('c_giftsubclassification', g.gift.giftsubclassification)),
      v.num('Համեմատվող նվերների քանակ (0-ից տարբեր արժեքով)', g.agg.peerCount),
    ],
  };
}

/**
 * Նույն պաշտոնի տեսակի և ենթադասակարգման նվազագույն արժեք (doc.peer_min). ենթադասակարգումը սահմանված է միայն
 * 1 և 2 դասակարգումների համար (այլ նվերի համար՝ կիրառելի չէ), պաշտոնի տեսակը պարտադիր է (Q-20)
 */
export function peerMin(g) {
  if (!g.gift.giftsubclassification) throw new NotApplicable('Նվերի ենթադասակարգումը նշված չէ (այն սահմանված է միայն 1 և 2 դասակարգումների համար)');
  if (!g.positiontype) throw new NotEvaluated('Ստացողի պաշտոնի տեսակը լրացված չէ (Q-20)');
  return g.agg.peerMin || 0;
}

// ───────────────────────────── ցուցակներ (missing()/common())
/** Նվիրատուի անվանումը՝ իրավաբանական անձի անվանում կամ անուն-ազգանուն (doc.giver_name, մեկ տարրով ցուցակ) */
export const giverName = (g) => [g.gift.giverlegalentityname || g.gift.givername].filter(Boolean);
/** Ստացողի հայտարարագրերի 5 մլն դրամից ավել պայմանագրերի կողմերը (decl.contract_parties) */
export const contractParties = (g) => g.recipientContracts.filter((c) => Number(c.cost) > 5000000).map((c) => c.counterpartname).filter(Boolean);
export const contractsDetail = (g) => ({ title: 'Ստացողի 5 մլն դրամից ավել պայմանագրեր', values: g.recipientContracts.filter((c) => Number(c.cost) > 5000000).map((c) => v.amd(`${c.counterpartname} (${c.contractsigndate})`, Number(c.cost))) });
/** Ստացողի ընտանիքի անդամները և մերձավոր ազգականները՝ նրա հայտարարագրերից (decl.relatives) */
export const recipientRelatives = (g) => g.recipientRelated.map((p) => p.name);
export const relativesDetail = (g) => ({ title: 'Ստացողի ընտանիքի անդամներ և ազգականներ (հայտարարագրերից)', values: g.recipientRelated.map((p) => v.text(p.name, p.relation)) });
