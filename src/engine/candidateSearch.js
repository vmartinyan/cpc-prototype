/**
 * Համացանցում թեկնածուի մասին նյութեր (INT-07). հարցումների կազմում և գտնված էջերի զտում։ Ծառայությանը փոխանցվում են միայն
 * անունը, ազգանունը, պաշտոնը և աշխատավայրը. պահվում են միայն այն էջերը, որտեղ նշված է թեկնածուն
 */
const MAX_WORDS_BETWEEN = 2;
const SNIPPET_BEFORE = 100;
const SNIPPET_LENGTH = 300;
const MAX_QUERY = 400;
/** Հոլովական վերջավորություններ և հոդ. ձայնավորից հետո՝ «յ»-ով */
const ENDINGS = new Set(['', 'ը', 'ն', 'ի', 'ին', 'ինը', 'ից', 'ով', 'ում', 'ս', 'իս', 'յի', 'յին', 'յից', 'յով']);

/** Բառերը՝ փոքրատառ, «և», «եւ», «եվ» նույն գրությամբ, առանց բառամիջի նշանների (՛ ՜ ՞) */
function words(text) {
  const out = [];
  let word = '';
  let start = 0;
  for (let i = 0; i <= text.length; i++) {
    const ch = text[i];
    if (ch !== undefined && /[\p{L}\p{Nd}]/u.test(ch)) {
      if (!word) start = i;
      word += ch.toLowerCase();
    } else if (word && !(ch && '՛՜՞'.includes(ch))) {
      out.push({ text: word.replace(/և|եւ/g, 'եվ'), index: start });
      word = '';
    }
  }
  return out;
}

/** Որտեղ է սկսվում անունը (մեկ կամ մի քանի բառ, օր.՝ «Տեր-Պետրոսյան»). վերջավորություն կարող է ունենալ միայն վերջին բառը */
function positions(list, name) {
  const out = [];
  for (let i = 0; i + name.length <= list.length; i++) {
    const ok = name.every((n, k) => {
      const w = list[i + k].text;
      return k < name.length - 1 ? w === n : w.startsWith(n) && ENDINGS.has(w.slice(n.length));
    });
    if (ok) out.push(i);
  }
  return out;
}

/**
 * Անձի անունն ու ազգանունը տեքստում՝ իրար կողքի, ցանկացած հերթականությամբ (արանքում՝ մինչև երկու բառ, օր.՝ հայրանունը), ցանկացած
 * հոլովով և տառաչափով։ Սկզբնատառերը և այլ այբուբենները չեն ճանաչվում
 */
export function personMentions(firstName, lastName) {
  const first = words(firstName || '').map((w) => w.text);
  const last = words(lastName || '').map((w) => w.text);
  const find = (text) => {
    if (!text?.trim() || !first.length || !last.length) return null;
    const list = words(text);
    const lasts = positions(list, last);
    for (const f of positions(list, first)) {
      for (const l of lasts) {
        const between = l > f ? l - (f + first.length) : f - (l + last.length);
        if (between >= 0 && between <= MAX_WORDS_BETWEEN) return list[Math.min(f, l)].index;
      }
    }
    return null;
  };
  /** Տեքստի հատվածը առաջին նշման շուրջ, իսկ եթե նշում չկա՝ սկիզբը */
  const snippet = (text) => {
    if (!text?.trim()) return '';
    let start = Math.max(0, (find(text) ?? 0) - SNIPPET_BEFORE);
    while (start > 0 && !/\s/.test(text[start - 1])) start--;
    let end = Math.min(text.length, start + SNIPPET_LENGTH);
    while (end < text.length && !/\s/.test(text[end])) end++;
    return `${start > 0 ? '…' : ''}${text.slice(start, end).split(/\s+/).filter(Boolean).join(' ')}${end < text.length ? '…' : ''}`;
  };
  return { in: (text) => find(text) !== null, snippet };
}

/** Արժեքը մեկ տողով, առանց չակերտների (հարցման մեջ դրանք նշանակություն ունեն) */
const clean = (v) => (v || '').replace(/"/g, ' ').split(/\s+/).filter(Boolean).join(' ');

/**
 * Հարցումներ. առաջին որոնումը՝ մեկ հարցում («անուն ազգանուն պաշտոն աշխատավայր»), կրկին որոնումը՝ նաև միայն ճշգրիտ անունով։
 * Աշխատանքը՝ առաջին չավարտված տողից, իսկ եթե չկա՝ առաջին տողից. պաշտոնը դատարկ լինելու դեպքում՝ պրոֆիլից
 * @returns [{ text, exact }] կամ null, եթե անունը կամ ազգանունը նշված չէ
 */
export function searchQueries({ profile, positions: rows }, repeated) {
  const first = clean(profile?.firstname);
  const last = clean(profile?.lastname);
  if (!first || !last) return null;
  const work = rows.find((w) => !w.endyear) || rows[0];
  const full = [first, last, clean(work?.position) || clean(profile.positionatwork), clean(work?.institutionname)].filter(Boolean).join(' ');
  return [{ text: full.slice(0, MAX_QUERY), exact: false }, ...(repeated ? [{ text: `"${first} ${last}"`, exact: true }] : [])];
}

/** Թեկնածուին նշող էջերը՝ յուրաքանչյուրը մեկ անգամ, առավել համապատասխանը սկզբում */
export function searchMaterials(pages, person) {
  const out = [];
  const seen = new Set();
  for (const p of [...pages].sort((a, b) => b.score - a.score)) {
    if (!person.in(p.title) && !person.in(p.content)) continue;
    let url;
    try { url = new URL(p.url); } catch { continue; }
    if (url.protocol !== 'https:' && url.protocol !== 'http:') continue;
    const source = url.hostname.replace(/^www\./i, '');
    const key = `${source}${url.pathname.replace(/\/+$/, '')}${url.search}`.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({ title: p.title?.trim() || p.url, url: p.url, source, published: p.published || null, snippet: person.snippet(p.content) });
  }
  return out;
}
