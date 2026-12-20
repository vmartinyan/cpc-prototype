/**
 * Հայտարարագրի գումարների ճշգրտումներ (DEC-10). պահվում են տողերով՝ corrections[entityid] = { _declaration, _table,
 * <սյունակ>_amount: արժեք, _by, _at, _fields: { <սյունակ>_amount: { by, at, comment, original } } }։ Յուրաքանչյուր փոփոխություն
 * (նաև հեռացումը) գրանցվում է correctionHistory-ում
 */
import { detailRows } from '../data/epd/repository.js';

export const MAX_COMMENT = 1000;

/** Ճշգրտված գումարը՝ ով, երբ, մեկնաբանություն (նախորդ տարբերակում պահվածը դաշտի առանձին տվյալներ չունի) */
export const correctionMeta = (c, field) => ({ by: c?._by ?? null, at: c?._at ?? null, comment: null, original: null, ...c?._fields?.[field] });

/** Հայտարարագրի ընթացիկ տարբերակի տողը, որին վերաբերում է ճշգրտումը (մերժված կամ դատարկ գումարով տողը չի ճշգրտվում) */
const rowOf = (decl, table, rowId, field) => {
  const r = decl && detailRows(decl, table).find((x) => String(x.entityid) === String(rowId));
  return r && r[field] !== null && r[field] !== undefined ? r : null;
};

/**
 * Միավորի (հայտարարագիր և կապված հայտարարագրեր) ճշգրտված գումարները. applied՝ տողը կա ընթացիկ տարբերակում. եթե չկա,
 * ճշգրտումը հաշվարկում չի մասնակցում և կարող է միայն հեռացվել
 */
export function correctionList(corrections, decls) {
  const byId = new Map(decls.map((d) => [d.instanceid, d]));
  return Object.entries(corrections || {}).filter(([, c]) => !c._item && byId.has(c._declaration)).flatMap(([rowId, c]) => {
    const decl = byId.get(c._declaration);
    return Object.keys(c).filter((k) => !k.startsWith('_')).map((field) => {
      const row = rowOf(decl, c._table, rowId, field);
      const m = correctionMeta(c, field);
      return { declaration: decl.instanceid, code: decl.code, table: c._table, rowId, field, value: c[field], by: m.by, at: m.at, comment: m.comment, original: row ? row[field] : m.original, applied: !!row };
    });
  });
}

/**
 * Ճշգրտում կամ հեռացում (value՝ null կամ սկզբնական արժեքը)։ Նույն արժեքը նույն մեկնաբանությամբ՝ փոփոխություն չկա
 * @returns վիճակի փոփոխվող մասը կամ {}
 */
export function setCorrection(state, { unitId, declaration, code, table, rowId, field, original, value, comment, by, at }) {
  const existing = state.corrections?.[rowId];
  const previous = existing?.[field] ?? null;
  const text = (comment || '').trim().slice(0, MAX_COMMENT) || null;
  const removed = value === null || Number(value) === Number(original);
  if (removed ? previous === null : previous === Number(value) && correctionMeta(existing, field).comment === text) return {};
  const { [field]: _v, _fields: meta = {}, ...rest } = existing || { _declaration: declaration, _table: table };
  const { [field]: _m, ...otherMeta } = meta;
  // նախորդ տարբերակում պահված մյուս դաշտերի հեղինակը և ժամը չեն կորչում
  for (const k of Object.keys(rest)) if (!k.startsWith('_') && !otherMeta[k]) otherMeta[k] = correctionMeta(existing, k);
  const row = removed
    ? { ...rest, _fields: otherMeta }
    : { ...rest, [field]: Number(value), _fields: { ...otherMeta, [field]: { by, at, comment: text, original } }, _by: by, _at: at };
  const corrections = { ...state.corrections };
  if (Object.keys(row).some((k) => !k.startsWith('_'))) corrections[rowId] = row; else delete corrections[rowId];
  const entry = { at, by, unitId, code, table, rowId: Number(rowId), field, original, previous, value: removed ? null : Number(value), comment: text };
  return { corrections, correctionHistory: [...(state.correctionHistory || []), entry] };
}

/** Միավորի ճշգրտումների պատմությունը՝ վերջինը սկզբում */
export const historyOf = (state, unitId) => (state.correctionHistory || []).filter((h) => h.unitId === unitId).sort((a, b) => b.at.localeCompare(a.at));
