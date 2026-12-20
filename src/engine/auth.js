/**
 * Մոդուլի մուտք և օգտատերեր (NFR-05…NFR-09).
 *   1. Ադմինիստրատորը ավելացնում է օգտատիրոջը ՀԾՀ-ով. անուն-ազգանունը և ծննդյան ամսաթիվը ստացվում են ԲՊՌ-ից (search_by_psn)
 *   2. Ադմինիստրատորը տրամադրում է մեկ կամ մի քանի դեր (իրավունքները՝ դերերի իրավունքների միավորումը)
 *   3. Մուտքի ժամանակ օգտատերը ուղղորդվում է ԵՍ ԵՄ (YesEm, OpenID Connect + PKCE, docs/external_web_services/Yes_Em).
 *      մոդուլի սերվերը կոդը փոխանակում է ID token-ի հետ և ստուգում այն (SRS 11.5.7)
 *   4. Մոդուլը ստուգում է եղանակը (identification_type), ՀԾՀ-ն (ssn) և օգտատիրոջ առկայությունն ու կարգավիճակը
 *   5. Մինչև ԵՍ ԵՄ-ի ամբողջական ինտեգրացիան կա նաև պահուստային մուտք՝ օգտանունով և գաղտնաբառով
 * Նախատիպում ԵՍ ԵՄ-ն և token-ի ստուգումը մոդելավորված են։ Սկզբնական օգտատերերի գաղտնաբառը մեկն է (DEMO_PASSWORD),
 * փոխված կամ նոր օգտատիրոջ համար սահմանված գաղտնաբառը պահվում է միայն այս բրաուզերում՝ օգտատիրոջ գրառման մեջ
 */
import { searchByPsn } from '../data/external/bpr.js';

export const YESEM_ISSUER = 'https://sso.yesem.am/realms/yesem';
/** Թույլատրված նույնականացման եղանակներ (ID token-ի identification_type) */
export const YESEM_METHODS = { ID_CARD_CHIP: 'նույնականացման քարտ', MOBILE_ID: 'բջջային նույնականացման քարտ', MOBILE_APP: 'բջջային հավելված' };
/** Մուտքի եղանակի անվանումը մատյանում. yesem՝ ԵՍ ԵՄ-ի պատասխանից եղանակը հայտնի չէ */
export const methodLabel = (m) => (m === 'password' ? 'Գաղտնաբառ' : m === 'yesem' ? 'ԵՍ ԵՄ' : YESEM_METHODS[m] ? `ԵՍ ԵՄ · ${YESEM_METHODS[m]}` : m || '—');
/** Ցուցադրական գաղտնաբառ (միայն նախատիպում) */
export const DEMO_PASSWORD = 'demo1234';
export const normalizeUsername = (x) => String(x || '').trim().toLowerCase();

/** Նոր գաղտնաբառի նվազագույն երկարությունը. ավելի վաղ սահմանված կարճ գաղտնաբառով մուտքը չի արգելվում */
export const MIN_PASSWORD = 10;
export const MISMATCH = 'Գաղտնաբառերը չեն համընկնում';
/** Կարճ գաղտնաբառի հաղորդագրությունը. դատարկ դաշտի դեպքում՝ ոչինչ */
export const shortPassword = (value) => (value.length > 0 && value.length < MIN_PASSWORD ? `Գաղտնաբառը պետք է ունենա առնվազն ${MIN_PASSWORD} նիշ` : undefined);
const passwordOf = (user) => user.password ?? DEMO_PASSWORD;
/** Սեփական գաղտնաբառի փոփոխության մերժման պատճառը կամ null */
export const passwordChangeError = (user, current, next) => (current !== passwordOf(user) ? 'Ընթացիկ գաղտնաբառը սխալ է' : shortPassword(next) ?? null);

/** Էլ. փոստը պարտադիր չէ. լրացված լինելու դեպքում՝ name@domain ձևով */
export const emailOk = (v) => !v?.trim() || /^[^\s@]+@[^\s@.][^\s@]*\.[^\s@]*[^\s@.]$/.test(v.trim());
/** Օգտատիրոջ խմբագրվող տվյալները ձևից. name՝ ցուցադրվող «Անուն Ազգանուն»-ը */
export function userFields({ firstName, lastName, patronymic, email, roles }) {
  const [first, last] = [firstName.trim(), lastName.trim()];
  return { firstName: first, lastName: last, name: `${first} ${last}`, patronymic: patronymic.trim(), email: email.trim(), roles };
}
/** Նոր օգտատիրոջ մերժման պատճառը կամ null. ՀԾՀ-ն և օգտանունը չեն կրկնվում */
export const newUserError = (users, n) => (users.some((u) => u.ssn === n.ssn) ? 'Այս ՀԾՀ-ով օգտատերն արդեն գրանցված է'
  : users.some((u) => u.username === normalizeUsername(n.username)) ? 'Այս օգտանունն արդեն զբաղված է' : null);

/** ԲՊՌ-ի ամսաթիվը (dd/mm/yyyy) → yyyy-mm-dd */
export const isoDate = (d) => String(d || '').replace(/^(\d{2})\/(\d{2})\/(\d{4})$/, '$3-$2-$1');

/** ԲՊՌ-ից անձի տվյալներ ըստ ՀԾՀ-ի (օգտատիրոջ ավելացում) */
export function bprPerson(ssn) {
  const p = searchByPsn({ pr_search_by_psn_request: { psn: ssn } })?.pr_search_response?.AVVPerson;
  if (!p) return { ok: false, reason: 'ԲՊՌ-ում այս ՀԾՀ-ով անձ չի գտնվել' };
  const person = p.AVVDocuments?.Document?.[0]?.Document_object?.Person || {};
  if (String(p.IsDead) === 'true') return { ok: false, reason: 'ԲՊՌ-ի տվյալներով անձը մահացած է' };
  const cap = (s) => (s ? s.charAt(0) + s.slice(1).toLocaleLowerCase('hy') : '');
  const [firstName, lastName] = [cap(person.First_Name), cap(person.Last_Name)];
  return { ok: true, firstName, lastName, name: `${firstName} ${lastName}`, patronymic: cap(person.Patronymic_Name), birthDate: isoDate(person.Birth_Date) };
}

const user = (id, username, ssn, unit, roles) => ({ id, username, ssn, ...(({ ok, ...person }) => person)(bprPerson(ssn)), email: '', unit, roles, active: true, addedAt: '2026-11-01T09:00:00.000Z', addedBy: 'Տեղակայում' });
/**
 * Նախնական օգտատերեր. առաջին ադմինիստրատորը սահմանվում է տեղակայման ժամանակ (կարգավորմամբ), մյուսներին ավելացնում է նա
 */
export const DEFAULT_USERS = [
  user('U5', 'admin', '0000102110', 'Տեղեկատվական տեխնոլոգիաների բաժին', ['admin']),
  user('U1', 'analyst', '0000100741', 'Հայտարարագրերի վերլուծության վարչություն', ['analyst']),
  user('U2', 'specialist', '0000101814', 'Հայտարարագրերի վերլուծության վարչություն', ['analyst', 'rules_officer']), // ուղղության մասնագետ՝ փոփոխականներից մինչև ուսումնասիրություն
  user('U3', 'rules', '0000100408', 'Մեթոդաբանության բաժին', ['rules_officer']),
  user('U4', 'manager', '0000101222', 'Ղեկավարություն', ['manager']),
];

/** ԵՍ ԵՄ-ով մուտքի մերժումները. text՝ մուտքի էջում, log՝ մատյանում (unavailable-ը մոդուլին չի հասնում և չի գրանցվում) */
const YESEM_REFUSALS = {
  method: { text: 'Նույնականացման այս եղանակը թույլատրված չէ. օգտագործեք բջջային հավելվածը, բջջային նույնականացման քարտը կամ նույնականացման քարտը (ընթերցող սարքով)', log: 'Նույնականացման եղանակը թույլատրված չէ' },
  noSsn: { text: 'Նույնականացման պատասխանում ՀԾՀ չկա. մուտքը հնարավոր չէ', log: 'Նույնականացման պատասխանում ՀԾՀ չկա' },
  unknown: { text: 'Այս ՀԾՀ-ով օգտատեր գրանցված չէ. դիմեք ադմինիստրատորին', log: 'Այս ՀԾՀ-ով օգտատեր գրանցված չէ' },
  inactive: { text: 'Օգտատիրոջ հաշիվը ապաակտիվ է. դիմեք ադմինիստրատորին', log: 'Օգտատիրոջ հաշիվը ապաակտիվ է' },
  unavailable: { text: 'ԵՍ ԵՄ հարթակը հասանելի չէ. փորձեք ավելի ուշ', log: null },
  failed: { text: 'ԵՍ ԵՄ-ով մուտքը չհաջողվեց. փորձեք նորից', log: 'ԵՍ ԵՄ-ի պատասխանը սխալ է կամ չի անցել ստուգումը' },
};

/**
 * Մուտք ԵՍ ԵՄ-ով (NFR-05, NFR-08). օգտատերը գտնվում է միայն ՀԾՀ-ով, token-ի անունն ու ազգանունը չեն օգտագործվում
 * @param answer { idToken: { identification_type, ssn? } } | { error: 'unavailable' | 'failed' }
 * @returns { user, error, log }. user՝ հաջող մուտքի դեպքում, error՝ մերժման տեքստը, log՝ մատյանի գրառումը (կամ null)
 */
export function signInYesEm(users, { idToken, error }) {
  const method = idToken?.identification_type;
  const ssn = idToken?.ssn || null;
  const user = ssn ? (users || []).find((u) => u.ssn === ssn) : null;
  const refusal = error || (!YESEM_METHODS[method] ? 'method' : !ssn ? 'noSsn' : !user ? 'unknown' : !user.active ? 'inactive' : null);
  const entry = { username: null, ssn, method: method || 'yesem' };
  if (!refusal) return { user, error: null, log: { ...entry, ok: true, reason: null } };
  const { text, log } = YESEM_REFUSALS[refusal];
  return { user: null, error: text, log: log && { ...entry, ok: false, reason: log } };
}

const WRONG_CREDENTIALS = 'Սխալ օգտանուն կամ գաղտնաբառ';
const PASSWORD_REASONS = { unknown: 'Այս օգտանունով օգտատեր գրանցված չէ', password: 'Սխալ գաղտնաբառ', inactive: YESEM_REFUSALS.inactive.text };
/** Մուտքի մերժման պատճառները, ինչպես դրանք գրանցվում են մատյանում */
export const SIGN_IN_REASONS = [...Object.values(PASSWORD_REASONS), ...Object.values(YESEM_REFUSALS).map((r) => r.log).filter(Boolean)];

/**
 * Մուտքի մատյանի ֆիլտրեր. search՝ օգտանունի կամ ՀԾՀ-ի մասը, from/to՝ օրեր (ներառյալ, տեղական ժամով), success՝ 'true'/'false',
 * method՝ password կամ yesem (ԵՍ ԵՄ-ի բոլոր եղանակները), reason՝ մերժման պատճառը
 */
export function filterSignIns(log, f) {
  const q = f.search.trim().toLowerCase();
  const day = (iso) => { const t = new Date(iso); return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`; };
  return log.filter((x) => (!q || [x.username, x.ssn].some((v) => v?.toLowerCase().includes(q)))
    && (!f.from || day(x.at) >= f.from) && (!f.to || day(x.at) <= f.to)
    && (!f.success || String(!!x.ok) === f.success)
    && (!f.method || (f.method === 'password') === (x.method === 'password'))
    && (!f.reason || x.reason === f.reason));
}

/** Պահուստային մուտք օգտանունով և գաղտնաբառով (NFR-05). էջում չի նշվում՝ օգտանունն է սխալ, թե գաղտնաբառը, մատյանում՝ նշվում է */
export function signInPassword(users, username, password) {
  const name = normalizeUsername(username);
  const user = (users || []).find((u) => u.username === name);
  const entry = { username: name, ssn: user?.ssn || null, method: 'password' };
  const refuse = (error, reason = error) => ({ user: null, error, log: { ...entry, ok: false, reason } });
  if (!user) return refuse(WRONG_CREDENTIALS, PASSWORD_REASONS.unknown);
  if (password !== passwordOf(user)) return refuse(WRONG_CREDENTIALS, PASSWORD_REASONS.password);
  if (!user.active) return refuse(YESEM_REFUSALS.inactive.text);
  return { user, error: null, log: { ...entry, ok: true, reason: null } };
}
