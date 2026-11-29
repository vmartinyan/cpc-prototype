/**
 * Նվերների ձևաթղթերի կանոններ — SRS բաժին 6։ Կանոնները քաշ չունեն (GIF-03, COM-18)։
 * Գնահատման միավոր՝ նվերի ձևաթուղթ։ Ագրեգատները (քանակ, արժեք ըստ տարվա) հաշվարկվում են
 * նույն ստացողի (originalprofile) բոլոր ձևաթղթերով (GIF-01)։
 */
import { v, fired, notFired, notApplicable, normName, samePersonName } from './common.js';
import { NotEvaluated, NotApplicable } from '../engine/expression.js';
import { lk, PERSON_TYPE } from '../data/epd/classifiers.js';
import { CURRENCY_CODE } from '../data/epd/exchangeRates.js';

export const giftRules = [
  {
    id: 'GIF-R6',
    direction: 'gifts',
    title: 'Նվիրատու կազմակերպություն՝ պայմանագրային հարաբերություններով',
    criterion: 'Նվիրատուի անվանումը համընկնում է ստացողի հայտարարագրերում նշված 5 մլն դրամից ավել պայմանագրի կողմի անվանման հետ',
    srsRef: 'Բաժին 6, կանոն «Նվիրատու կազմակերպություն՝ պայմանագրային հարաբերություններով» (ազդակ iv)',
    requirements: ['GIF-01', 'GIF-03'],
    params: [],
    caveats: ['Համադրումը ճշգրիտ է (փոքրատառ, առանց չակերտների և ավելորդ բացատների). գրելաձևերի տարբերությունները հաշվի չեն առնվում (Q-41)'],
    evaluate(g) {
      const giver = g.gift.giverlegalentityname || g.gift.givername;
      const contracts = g.recipientContracts.filter((c) => Number(c.cost) > 5000000);
      const match = contracts.filter((c) => normName(c.counterpartname) === normName(giver));
      const values = [
        v.text('Նվիրատու', giver),
        v.text('Ստացողի 5 մլն-ից ավել պայմանագրերի կողմեր', contracts.map((c) => `${c.counterpartname} (${Number(c.cost).toLocaleString('hy-AM')} ֏, ${c.contractsigndate})`).join('; ') || '—'),
      ];
      return match.length ? fired(values, `Նվիրատուն համընկնում է պայմանագրի կողմի հետ՝ ${match[0].counterpartname}`) : notFired(values, 'Համընկնում չկա');
    },
  },
  {
    id: 'GIF-R7',
    direction: 'gifts',
    title: 'Փոխկապակցված նվիրատու',
    criterion: 'Ֆիզիկական անձ նվիրատուի անուն-ազգանունը համընկնում է ստացողի ընտանիքի անդամի կամ մերձավոր ազգականի անուն-ազգանվան հետ',
    srsRef: 'Բաժին 6, կանոն «Փոխկապակցված նվիրատու» (ազդակ v)',
    requirements: ['GIF-01', 'GIF-03'],
    params: [],
    caveats: ['Համադրումը անուն-ազգանվամբ է (ճշգրիտ, անկախ հերթականությունից). ՀԾՀ, հայրանուն և ծննդյան ամսաթիվ նվիրատուի համար չկան (Q-41)'],
    evaluate(g) {
      if (g.gift.givertype !== PERSON_TYPE.individual) return notFired([v.text('Նվիրատուի տեսակ', 'Իրավաբանական անձ')], 'Նվիրատուն ֆիզիկական անձ չէ');
      const people = g.recipientRelated;
      const match = people.find((p) => samePersonName(p.name, g.gift.givername));
      const values = [v.text('Նվիրատու', g.gift.givername), v.text('Ստացողի ընտանիքի անդամներ և ազգականներ', people.map((p) => `${p.name} (${p.relation})`).join('; ') || '—')];
      return match ? fired(values, `Նվիրատուն համընկնում է՝ ${match.name} (${match.relation})`) : notFired(values, 'Համընկնում չկա');
    },
  },
];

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
