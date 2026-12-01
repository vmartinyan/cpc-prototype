/**
 * Գեներացնում է src/data/epd/fields.generated.js՝ docs/epd-schema/meta_field.json-ից (EPD մետատվյալներ, արտահանված extract.mjs-ով)։
 * Կանոններում օգտագործվող աղյուսակների դաշտերը, որոնցից կազմվում են պարզ փոփոխականները (COM-04). դաշտի անվանումը՝ EPD-ից։
 * Ներառվում են տեքստային, թվային, դրամական (ՀՀ դրամով) և դասակարգչային (անվանմամբ) դաշտերը. համակարգային,
 * ծառայողական (կարգավիճակ, լրացման եղանակ, մերժման մեկնաբանություն, ենթաբաժին), ամսաթիվ և փաստաթուղթ դաշտերը՝ ոչ։
 *   node tools/epd-schema/gen-fields.mjs
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { LOOKUPS } from '../../src/data/epd/lookups.generated.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const meta = JSON.parse(readFileSync(join(root, 'docs', 'epd-schema', 'meta_field.json'), 'utf8'));

// կանոններում օգտագործվող աղյուսակները (src/engine/metrics.js, directionTables)
const TABLES = [
  'de_financialmeanscash', 'de_financialmeansbankaccountbalances', 'de_financialmeanselectronicaccountsandcryptocurrencies',
  'de_loansanddepositsloandetails', 'de_loansanddepositsdepositdetails', 'de_revenuesincomes', 'de_revenuesremainingprincipals',
  'de_realestatedetails', 'de_vehicledetails', 'de_expensesdetails', 'de_contractsupon5mlndetails', 'de_membershipinpartiesdetails',
  'de_integrityworkpositions', 'de_integrityinterestspublicofficerelatives', 'de_integrityinterestspartymembership',
  'de_integrityliabilitydisciplinary', 'de_integrityliabilitydisciplinaryadditionalinformation', 'de_integrityliabilityadministrativeadditionalinformation',
  'de_integrityliabilityconviction', 'de_integrityliabilityrevocatedconviction', 'de_integrityliabilityunfulfilledterminatedprosecutions',
  'de_integrityliabilityadministrative', 'de_integrityliabilitycivilcaseparticipation', 'de_integrityfinancialmeanscash', 'de_integrityfinancialmeansbankaccountbalances',
];
const SKIP = new Set(['parentid', 'profile', 'status', 'datafillingoption', 'rejectioncomment', 'tabtype']);
const KIND = { STRING: 'text', ACCOUNTING: 'money', BIG_DECIMAL: 'number', INTEGER: 'number', CLASSIFIER: 'classifier' };

const out = {};
const skipped = [];
for (const f of meta) {
  const table = `de_${f.category.toLowerCase()}`;
  if (!TABLES.includes(table) || f.is_system_field || f.is_transient || SKIP.has(f.column_name)) continue;
  const kind = KIND[f.type];
  const lookup = kind === 'classifier' ? `c_${String(f.target).toLowerCase()}` : null;
  if (!kind || (lookup && !LOOKUPS[lookup])) { skipped.push(`${table}.${f.column_name}:${f.type}${lookup ? `(${lookup})` : ''}`); continue; }
  (out[table] ||= []).push({ field: f.column_name, kind, label: (f.label_hy || f.label_en || f.column_name).replace(/\s+/g, ' ').trim(), ...(lookup ? { lookup } : {}) });
}
const sorted = Object.fromEntries(TABLES.filter((t) => out[t]).map((t) => [t, out[t]]));
const body = `/* Ավտոմատ գեներացված՝ tools/epd-schema/gen-fields.mjs (աղբյուր՝ docs/epd-schema/meta_field.json). ձեռքով չխմբագրել */\nexport const EPD_FIELDS = ${JSON.stringify(sorted, null, 1)};\n`;
writeFileSync(join(root, 'src', 'data', 'epd', 'fields.generated.js'), body);
console.log('fields:', Object.values(sorted).reduce((s, x) => s + x.length, 0), 'tables:', Object.keys(sorted).length, 'skipped:', skipped.length);
console.log(skipped.join('\n'));
