/**
 * Թվերի, գումարների, ամսաթվերի և ցուցակների միասնական ձևաչափում (ինտերֆեյս, կանոնների բացատրություններ, արտահանում)։
 * Կախված չէ բրաուզերի կամ օպերացիոն համակարգի տեղայնացումից (toLocaleString չի օգտագործվում)՝ արդյունքը նույնն է ամենուր.
 *   • հազարների բաժանիչ՝ անխզելի բացատ (U+00A0), միայն 5 և ավելի նիշ ունեցող ամբողջ մասի համար. 1234, 12 345, 1 234 567
 *   • տասնորդական բաժանիչ՝ ստորակետ. 12,5
 *   • բացասական նշան՝ «−» (U+2212). −5 000
 *   • կլորացում՝ կեսը զրոյից հեռու (2,5 → 3, −2,5 → −3). վերջի զրոները չեն ցուցադրվում (1,50 → 1,5)
 *   • դատարկ արժեք (null, undefined, NaN)՝ «—»
 *   • գումարներ (֏)՝ ամբողջ թիվ, մյուս թվերը՝ մինչև 3 տասնորդական նիշ
 *   • ամսաթիվ՝ dd.mm.yyyy, ամսաթիվ և ժամ՝ dd.mm.yyyy hh:mm (տեղական ժամ)
 *   • ցուցակ՝ ամեն տարր առանձին տողում, դատարկ ցուցակ՝ «—»
 */

export const EMPTY = '—';
const NBSP = ' ';
const MINUS = '−';

const isEmpty = (n) => n === null || n === undefined || (typeof n === 'number' && Number.isNaN(n));

/** Կլորացում՝ կեսը զրոյից հեռու, decimals տասնորդական նիշով */
export function roundHalfAway(n, decimals = 0) {
  const f = 10 ** decimals;
  // EPSILON-ը ուղղում է երկուական ներկայացման սխալը (1.005 × 100 = 100.49999…)
  const r = Math.round(Math.abs(n) * f * (1 + Number.EPSILON)) / f;
  return n < 0 && r !== 0 ? -r : r;
}

/** Թիվ → տեքստ. decimals՝ տասնորդական նիշերի առավելագույն քանակը (լռելյայն 3) */
export function fmtNumber(n, decimals = 3) {
  if (isEmpty(n)) return EMPTY;
  if (typeof n !== 'number') return String(n);
  if (!Number.isFinite(n)) return n > 0 ? '∞' : `${MINUS}∞`;
  const r = roundHalfAway(n, decimals);
  const [int, frac] = Math.abs(r).toFixed(decimals).split('.');
  const grouped = int.length >= 5 ? int.replace(/\B(?=(\d{3})+(?!\d))/g, NBSP) : int;
  const f = (frac || '').replace(/0+$/, '');
  return `${r < 0 ? MINUS : ''}${grouped}${f ? `,${f}` : ''}`;
}

/** Ամբողջ թիվ (քանակներ, տարիներ չեն). 12 345 */
export const fmtInt = (n) => fmtNumber(n, 0);

/** Գումար դրամով. 1 234 567 ֏ */
export const fmtAmd = (n) => (isEmpty(n) ? EMPTY : `${fmtNumber(n, 0)} ֏`);

/** Տոկոս. 12,5% */
export const fmtPercent = (n) => (isEmpty(n) ? EMPTY : `${fmtNumber(n)}%`);

/** Թիվ՝ միավորով. 12 ամիս */
export const fmtWithUnit = (n, unit, decimals) => (isEmpty(n) ? EMPTY : `${fmtNumber(n, decimals)}${unit ? ` ${unit}` : ''}`);

/** Միջակայք. 1–50 / 40 181 (from–to / total) */
export const fmtRange = (from, to, total) => `${fmtInt(from)}–${fmtInt(to)}${total === undefined ? '' : ` / ${fmtInt(total)}`}`;

const pad = (x) => String(x).padStart(2, '0');

/**
 * Ամսաթիվ. «2025-03-14» կամ ISO ամսաթիվ-ժամ → 14.03.2025։ 1–9999 տարիներից դուրս կամ անճանաչելի արժեքը (օր.՝ EPD-ի
 * «0001-11-30 BC») ցուցադրվում է ինչպես լրացված է
 */
export function fmtDate(d) {
  if (d === null || d === undefined || d === '') return EMPTY;
  const m = /^(\d{4})-(\d{2})-(\d{2})(?:[T ]\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}(?::?\d{2})?)?)?$/.exec(String(d).trim());
  return m && Number(m[1]) >= 1 ? `${m[3]}.${m[2]}.${m[1]}` : String(d);
}

/** Ամսաթիվ և ժամ (տեղական ժամով). ISO → 14.03.2025 09:05 */
export function fmtDateTime(iso) {
  if (!iso) return EMPTY;
  const t = new Date(iso);
  if (Number.isNaN(t.getTime())) return String(iso);
  return `${pad(t.getDate())}.${pad(t.getMonth() + 1)}.${t.getFullYear()} ${pad(t.getHours())}:${pad(t.getMinutes())}`;
}

/** Ամսաթիվ (տեղական ժամով) ISO ամսաթիվ-ժամից. 14.03.2025 */
export function fmtDay(iso) {
  if (!iso) return EMPTY;
  const t = new Date(iso);
  if (Number.isNaN(t.getTime())) return String(iso);
  return `${pad(t.getDate())}.${pad(t.getMonth() + 1)}.${t.getFullYear()}`;
}

/** Ցուցակ → տողեր (ամեն տարր առանձին տողում). դատարկ ցուցակ՝ «—» */
export const fmtList = (items, decimals) => (items?.length ? items.map((x) => (typeof x === 'number' ? fmtNumber(x, decimals) : isEmpty(x) ? EMPTY : String(x))).join('\n') : EMPTY);

/** Ցանկացած արժեք → տեքստ. թիվ, ցուցակ, բուլյան (Այո/Ոչ), դատարկ */
export function fmtValue(v) {
  if (Array.isArray(v)) return fmtList(v);
  if (typeof v === 'boolean') return v ? 'Այո' : 'Ոչ';
  if (typeof v === 'number') return fmtNumber(v);
  return isEmpty(v) || v === '' ? EMPTY : String(v);
}
