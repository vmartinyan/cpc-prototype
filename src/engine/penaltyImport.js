/** Տույժերի ֆայլի ներմուծում (COM-11). նախադիտում, ներմուծման տվյալներ պատմության համար, գրառումների որոնում */
import { duplicateKey, isLinkable, splitRepeated } from '../data/penalties.js';
import { checkPenaltyRecord } from './evaluator.js';
import { fmtDate } from '../format.js';

const recordText = (r) => [r.vivNumber && `ՎԻՎ Ա ${r.vivNumber}`, [r.firstName, r.lastName].filter(Boolean).join(' ')].filter(Boolean).join(', ') || '—';
/** Ֆայլի տողի հղում հաղորդագրությունում */
const rowRef = (r) => `տող ${r.row}${r.lastName ? `, ${r.lastName}` : ''}`;

/** Ինչ կանի ներմուծումը. parsed՝ ֆայլի գրառումները, records՝ արդեն առկաները */
export function importPreview(parsed, records) {
  const existing = new Set(records.map(duplicateKey));
  const { unique, repeated } = splitRepeated(parsed);
  const fresh = unique.filter((r) => !existing.has(duplicateKey(r)));
  const repeatOf = new Map(repeated.map((x) => [x.record, x.first]));
  const checked = parsed.map((r) => ({ r, c: checkPenaltyRecord(r) }));
  const by = (warning) => checked.filter((x) => x.c?.warning === warning).map((x) => rowRef(x.r));
  const attention = checked.map(({ r, c }) => {
    const first = repeatOf.get(r);
    return {
      row: r.row,
      record: recordText(r),
      note: [
        r.issues.length && `Չի կապակցվում՝ ${r.issues.join(', ')}`,
        c?.warning === 'not_found' && 'EPD-ում հրապարակված հայտարարագիր չի գտնվել. տույժը կհամարվի չներկայացում',
        c?.warning === 'before' && `Հայտարարագիրը (${c.decl?.code ?? '—'}) հրապարակվել է ${fmtDate(c.publishedOn)}՝ տույժի ամսաթվին կամ դրանից առաջ. ուշացում չի համարվի`,
        first && `Կրկնում է տող ${first.row}-ը. կներմուծվի միայն առաջինը`,
        !first && existing.has(duplicateKey(r)) && 'Արդեն առկա է. «Ավելացնել» ռեժիմում կանտեսվի',
      ].filter(Boolean).join('; '),
    };
  }).filter((x) => x.note);
  return { total: parsed.length, parsed, unique, fresh, existing: unique.length - fresh.length, repeated: repeated.map((x) => `${rowRef(x.record)} (նույնն է, ինչ տող ${x.first.row})`), notFound: by('not_found'), before: by('before'), attention };
}

/** Ներմուծման տողը պատմության մեջ. removed՝ փոխարինման դեպքում ջնջված գրառումներ */
export function importInfo(preview, replace, removed, { fileName, at, by }) {
  return { fileName, at, by, replaced: replace, rows: preview.total, added: (replace ? preview.unique : preview.fresh).length, existing: replace ? 0 : preview.existing, repeated: preview.repeated.length, removed: replace ? removed : 0 };
}

/** Որոնում. հարցման յուրաքանչյուր բառը պետք է լինի անվան, ՀԾՀ-ի կամ ակտի համարի մեջ՝ ցանկացած հերթականությամբ */
export function penaltyMatches(r, query) {
  const text = [r.firstName, r.lastName, r.patronymic, r.ssn, r.vivNumber].filter(Boolean).join(' ').toLocaleLowerCase();
  return query.trim().toLocaleLowerCase().split(/\s+/).filter(Boolean).every((w) => text.includes(w));
}

/** Կապակցման ֆիլտր. all, linked, unlinked */
export const penaltyLinked = (r, link) => link === 'all' || (link === 'linked') === isLinkable(r);
