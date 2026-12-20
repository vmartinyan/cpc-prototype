/**
 * Ցուցադրական ճշգրտում, որի տողը հայտարարագրի ընթացիկ տարբերակում չկա («Չկիրառվող ճշգրտումներ»). D-104-2025-ի նախորդ
 * տարբերակում բանկային մնացորդը նշված էր 50 000 USD՝ 5 000-ի փոխարեն. մասնագետը ճշգրտել է, ապա EPD-ից ստացվել է ուղղված տարբերակը
 */
import { KEYS, versionsOf, children, isCurrent, DETAIL_SECTION } from './epd/repository.js';

export function demoCorrections() {
  const decl = KEYS.declaration['D-104-2025'];
  const old = versionsOf('de_declaration', decl.instanceid).find((v) => !isCurrent('de_declaration', v));
  const table = 'de_financialmeansbankaccountbalances';
  const section = children(DETAIL_SECTION[table], old.instanceid).find((s) => !isCurrent(DETAIL_SECTION[table], s));
  const row = children(table, section.entityid)[0];
  const field = 'amountatendofyear_amount';
  const by = 'Ցուցադրական տվյալներ';
  const at = '2026-03-12T10:20:00.000Z';
  const comment = 'Ավելորդ զրո. բանկի տեղեկանքով՝ 5 000 USD';
  return {
    corrections: { [row.entityid]: { _declaration: decl.instanceid, _table: table, [field]: 5000, _by: by, _at: at, _fields: { [field]: { by, at, comment, original: row[field] } } } },
    history: [{ at, by, unitId: decl.instanceid, code: decl.code, table, rowId: row.entityid, field, original: row[field], previous: null, value: 5000, comment }],
  };
}
