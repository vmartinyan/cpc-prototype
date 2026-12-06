/** Կանոնի բացատրության փոփոխականների աղյուսակի ցուցադրում (COM-19). պահված գնահատումների տվյալները չեն փոխվում */

const NAME = /^(?:doc|var|ext|decl)\.\w+/;

/** «doc.x — Անվանում» պիտակ → { title, name }. անվանում չունեցող փոփոխականը՝ միայն name, մյուս տեքստերը՝ միայն text */
export function splitLabel(label) {
  const name = NAME.exec(label)?.[0];
  if (name && label === name) return { name };
  if (name && label.startsWith(`${name} — `)) return { title: label.slice(name.length + 3), name };
  return { text: label };
}

const AGGREGATE_LABEL = { sum: 'գումար', count: 'քանակ', avg: 'միջին', min: 'նվազագույն', max: 'առավելագույն' };

/**
 * Ցուցակի ֆունկցիայի տողը («sum(doc.x)») տեղափոխվում է նույն ցուցակի տող (aggregates). եթե ցուցակը աղյուսակում տող
 * չունի, ֆունկցիայի տողը մնում է
 */
export function withAggregates(values) {
  const rows = values.map((v) => ({ ...v }));
  const lists = new Map(rows.filter((v) => v.kind === 'list').map((v) => [splitLabel(v.label).name, v]));
  return rows.filter((v) => {
    const [, fn, arg] = /^(sum|count|avg|min|max)\(([\w.]+)\)$/.exec(v.label) || [];
    const list = fn && lists.get(arg);
    if (!list) return true;
    list.aggregates = [...(list.aggregates || []), { label: AGGREGATE_LABEL[fn], item: v }];
    return false;
  });
}
