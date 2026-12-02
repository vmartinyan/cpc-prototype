/**
 * Փոփոխականների ստուգում իրական EPD բազայի հետ (միայն կարդալու, միայն կառուցվածք, դասակարգիչներ և քանակներ.
 * անձնական տվյալներով տողեր չեն կարդացվում)։
 *
 *   1. schema   — կոդի օգտագործած բոլոր աղյուսակ.սյուները (mock seed + կոդի այլ հղումներ) կան ֆիզիկական սխեմայում
 *   2. fields   — fields.generated.js-ի դաշտերը (անուն, տեսակ, դասակարգիչ, անվանում) համընկնում են ընթացիկ meta_field-ի հետ
 *   3. lookups  — կոդի հաստատունների (WF, TAB, տեսակներ) id-ների անվանումները c_* աղյուսակներում
 *   4. links    — section → root (parentid = instanceid), detail → section (parentid = entityid), profile children
 *   5. logic    — բաշխումներ և լրացվածություն, որոնց վրա հիմնված են փոփոխականների տրամաբանությունները
 *   6. ui       — էջերի սյուներ (Declarations.jsx) և src-ի բոլոր de_*, c_* անունները (schema.ui)
 *
 *   node --env-file=.env.local tools/epd-schema/verify-vars.mjs [out.json]
 */
import pg from 'pg';
import { writeFileSync, readFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { TABLES as MOCK } from '../../src/data/epd/seed.js';
import { EPD_FIELDS } from '../../src/data/epd/fields.generated.js';
import { LOOKUPS } from '../../src/data/epd/lookups.generated.js';
import { DETAIL_SECTION } from '../../src/data/epd/repository.js';
import { WF, TAB, ANALYZED_STATES, INTEGRITY_STUDY_STATE } from '../../src/data/epd/classifiers.js';

const env = process.env;
const DE = env.EPD_SCHEMA_DE;
const KB = env.EPD_SCHEMA_KB;
const ident = (s) => `"${String(s).replace(/"/g, '""')}"`;
const T = (t) => `${ident(DE)}.${ident(t)}`;
const VERBOSE = !!env.VERIFY_VERBOSE;
// Կապը (VPN) կարող է խզվել. յուրաքանչյուր հարցում կատարվում է մինչև 4 անգամ՝ անհրաժեշտության դեպքում նոր միացմամբ
let client = null;
async function connect() {
  try { await client?.end(); } catch { /* */ }
  client = new pg.Client({ host: env.EPD_PGHOST, port: Number(env.EPD_PGPORT), database: env.EPD_PGDATABASE, user: env.EPD_PGUSER, password: env.EPD_PGPASSWORD, connectionTimeoutMillis: 20000, statement_timeout: 300000, keepAlive: true, application_name: 'cpc-risk-prototype-verify' });
  client.on('error', (e) => { if (VERBOSE) console.error('client error', e.message); });
  await client.connect();
  await client.query('SET SESSION CHARACTERISTICS AS TRANSACTION READ ONLY');
}
const NETWORK = /ECONNRESET|ETIMEDOUT|EPIPE|Connection terminated|not queryable|ended/i;
const q = async (sql, params) => {
  if (VERBOSE) console.error(`> ${sql.replace(/\s+/g, ' ').slice(0, 110)}`);
  for (let i = 0; ; i++) {
    try { return (await client.query(sql, params)).rows; } catch (e) {
      if (i >= 3 || !NETWORK.test(e.message)) throw e;
      if (VERBOSE) console.error(`retry ${i + 1}: ${e.message}`);
      await new Promise((r) => setTimeout(r, 2000 * (i + 1)));
      await connect();
    }
  }
};
const safe = async (sql, params) => { const t0 = Date.now(); try { return await q(sql, params); } catch (e) { return { error: e.message }; } finally { if (VERBOSE) console.error(`${Date.now() - t0}ms ${sql.replace(/\s+/g, ' ').slice(0, 110)}`); } };

/** Կոդի հղումներ, որոնք mock-ում չկան (rules/*.js, engine/*.js) */
const EXTRA_REFS = {
  de_financialmeanselectronicaccountsandcryptocurrencies: ['parentid', 'tabtype', 'profile', 'familymembertype', 'status', 'amountatbeginningofyear_amount', 'amountatbeginningofyear_ratetodefault', 'amountatendofyear_amount', 'amountatendofyear_ratetodefault'],
  de_loansanddepositsloandetails: ['parentid', 'tabtype', 'profile', 'familymembertype', 'status', 'amountatbeginningofyear_amount', 'amountatbeginningofyear_ratetodefault', 'amountatendofyear_amount', 'amountatendofyear_ratetodefault'],
  de_integrityfinancialmeanselectronicaccounts: ['parentid', 'type', 'status', 'amount_amount', 'amount_ratetodefault'],
  de_integritycryptoassetsdetails: ['parentid', 'status', 'dealamount_amount', 'dealamount_ratetodefault'],
  de_integrityloansanddepositsdepositdetails: ['parentid', 'type', 'status', 'amount_amount', 'amount_ratetodefault'],
  de_integrityloansanddepositsloandetails: ['parentid', 'type', 'status'],
  de_integrityexpensivepropertydetails: ['parentid', 'type', 'status', 'dealmethod', 'acquisitionyear', 'dealamount_amount', 'dealamount_ratetodefault'],
  de_integritysecurityandinvestmentdetails: ['parentid', 'type', 'status', 'dealmethod', 'dealdate', 'dealamount_amount', 'dealamount_ratetodefault'],
  de_integrityfinancialmeans: ['hasactuallypossessedcash', 'hasactuallypossessedbankaccountbalances', 'hasactuallypossessedelectronicaccounts'],
  de_integrityloansanddeposits: ['parentid', 'hasactuallypossesseddeposit', 'hasactuallypossessedloan'],
  de_integritysecurityandinvestment: ['parentid', 'hasactuallypossessedsecurityandinvestment', 'hasdeptactuallypossessedsecurityandinvestment'],
  de_integrityliabilityadministrativeadditionalinformation: ['appellationfinalresult'],
  de_integrityliabilitycriminal: ['parentid'],
  de_profileotherpositionslist: ['institutionname'],
};

/**
 * Էջերի և կոդի հղումներ.
 *   • Declarations.jsx-ի աղյուսակների սյուները ({ table: 'de_…', cols: [L('f', …, 'c_…'), money('f', …), { f: 'f' }] })
 *   • src-ում բոլոր '<de_…>' աղյուսակների և '<c_…>' դասակարգիչների անունները (տողային հաստատուններ)
 */
const SRC = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'src');
const srcFiles = (dir) => readdirSync(dir, { withFileTypes: true }).flatMap((d) => (d.isDirectory() ? srcFiles(join(dir, d.name)) : /\.(js|jsx)$/.test(d.name) && !/generated|seed\.js$/.test(d.name) ? [join(dir, d.name)] : []));
function uiRefs(phys) {
  const missing = [];
  const decl = readFileSync(join(SRC, 'pages', 'Declarations.jsx'), 'utf8');
  let cols = 0;
  for (const line of decl.split('\n')) {
    const m = line.match(/\{ table: '(de_\w+)'.*cols: \[(.*)\]/);
    if (!m) continue;
    const [, table, body] = m;
    const fields = [...body.matchAll(/\{ f: '(\w+)'/g)].map((x) => x[1])
      .concat([...body.matchAll(/money\('(\w+)'/g)].map((x) => `${x[1]}_amount`))
      .concat([...body.matchAll(/L\('(\w+)'/g)].map((x) => x[1]));
    for (const f of fields) { cols++; if (!phys[table]?.[f]) missing.push(`Declarations.jsx: ${table}.${f}`); }
    for (const [, lt] of body.matchAll(/L\('\w+', '[^']*', '(c_\w+)'\)/g)) if (!phys[lt]) missing.push(`Declarations.jsx: դասակարգիչ ${lt}`);
  }
  const names = new Set();
  for (const f of srcFiles(SRC)) for (const [, n] of readFileSync(f, 'utf8').matchAll(/'((?:de|c)_[a-z0-9]+)'/g)) names.add(n);
  const missingNames = [...names].filter((n) => !phys[n]).sort();
  return { declarationColumns: cols, missingColumns: missing, namesChecked: names.size, missingTables: missingNames };
}

const out = { at: new Date().toISOString(), schema: {}, fields: {}, lookups: {}, links: {}, logic: {} };

async function main() {
  await connect();

  // ── 1. schema
  const cols = await q(`SELECT table_name, column_name, data_type FROM information_schema.columns WHERE table_schema = $1`, [DE]);
  const phys = {};
  for (const c of cols) (phys[c.table_name] ||= {})[c.column_name] = c.data_type;
  const refs = {};
  for (const [t, rows] of Object.entries(MOCK)) for (const r of rows) for (const k of Object.keys(r)) (refs[t] ||= new Set()).add(k);
  for (const [t, cs] of Object.entries(EXTRA_REFS)) for (const c of cs) (refs[t] ||= new Set()).add(c);
  for (const [t, fs] of Object.entries(EPD_FIELDS)) for (const f of fs) (refs[t] ||= new Set()).add(f.kind === 'money' ? `${f.field}_amount` : f.field);
  const missingTables = []; const missingCols = [];
  for (const [t, cs] of Object.entries(refs)) {
    if (!phys[t]) { missingTables.push(t); continue; }
    for (const c of cs) if (!(c in phys[t])) missingCols.push(`${t}.${c}`);
  }
  out.schema = { tablesChecked: Object.keys(refs).length, columnsChecked: Object.values(refs).reduce((s, x) => s + x.size, 0), missingTables, missingCols };
  out.schema.ui = uiRefs(phys);
  // տիպեր, որոնցից կախված է տրամաբանությունը (amount դաշտ՝ թիվ, թե money, ամսաթվեր՝ date, թե text)
  const typeOf = (t, c) => phys[t]?.[c] ?? null;
  out.schema.types = Object.fromEntries([
    ['de_reportincomesmembershipfees', 'amount'], ['de_reportincomesentryfees', 'amount'], ['de_reportincomesothernonmonetarydonations', 'amount'],
    ['de_reportincomesmembershipfees', 'amount_amount'], ['de_reportincomesentryfees', 'amount_amount'], ['de_reportincomesothernonmonetarydonations', 'amount_amount'],
    ['de_reportincomesmonetarydonationsofindividuals', 'amount_amd'], ['de_reportincomesmonetarydonationsofindividuals', 'returnamount_amd'], ['de_reportincomesmonetarydonationsofindividuals', 'returndate'], ['de_reportincomesmonetarydonationsofindividuals', 'date'],
    ['de_reportcashflowincomes', 'amount'], ['de_reportcashflowincomes', 'amount_amount'], ['de_reportcashflow', 'amountatbeginningofyear'], ['de_reportcashflow', 'amountatbeginningofyear_amount'],
    ['de_reportcashflow', 'monetaryexpenditurestotal'], ['de_reportcashflow', 'amountcorrection'], ['de_reportincomes', 'nonmonetaryincomestotal'],
    ['de_reportincomescheapordonatedrealestate', 'cadastralvalue'], ['de_reportincomescheapordonatedrealestate', 'amount'], ['de_reportincomescheapordonatedrealestate', 'nonmonetaryincome'], ['de_reportincomescheapordonatedrealestate', 'rentorusagedurationindays'],
    ['de_contractsupon5mlndetails', 'cost'], ['de_contractsupon5mlndetails', 'contractsigndate'], ['de_gift', 'amount_amd'], ['de_gift', 'receiptdate'], ['de_gift', 'receiptyear'],
    ['de_giftpriceevaluation', 'estimatedvalue_amd'], ['de_giftpriceevaluation', 'gift'], ['de_integrity', 'submissiondate'], ['de_integrity', 'year'],
    ['de_integrityworkpositions', 'startyear'], ['de_integrityworkpositions', 'startmonth'], ['de_integrityinterestspartymembership', 'startdate'],
    ['de_profilepositionslist', 'assumptiondate'], ['de_integrityexpensivepropertydetails', 'acquisitionyear'], ['de_integrityrealestatedetails', 'dealdate'],
    ['de_declaration', 'publishedon'], ['de_declaration', 'year'], ['de_profile', 'ssn'],
  ].map(([t, c]) => [`${t}.${c}`, typeOf(t, c)]));

  // ── 2. fields.generated.js ընդդեմ ընթացիկ meta_field-ի
  const meta = await q(`SELECT meta_category_system_name AS category, lower(column_name) AS column_name, meta_field_type AS type, meta_category_id AS target,
      is_system_field, is_transient, display_name_multilingual->>'1' AS label_hy, display_name_multilingual->>'7' AS label_en
    FROM ${ident(KB)}.meta_field WHERE prefix = 'de-service'`);
  const KIND = { STRING: 'text', ACCOUNTING: 'money', BIG_DECIMAL: 'number', INTEGER: 'number', CLASSIFIER: 'classifier' };
  const metaBy = new Map(meta.map((f) => [`de_${f.category.toLowerCase()}.${f.column_name}`, f]));
  const fieldDiffs = [];
  for (const [t, fs] of Object.entries(EPD_FIELDS)) for (const f of fs) {
    const m = metaBy.get(`${t}.${f.field}`);
    if (!m) { fieldDiffs.push({ field: `${t}.${f.field}`, issue: 'meta_field-ում չկա' }); continue; }
    const label = (m.label_hy || m.label_en || m.column_name).replace(/\s+/g, ' ').trim();
    if (KIND[m.type] !== f.kind) fieldDiffs.push({ field: `${t}.${f.field}`, issue: 'kind', code: f.kind, epd: m.type });
    if (label !== f.label) fieldDiffs.push({ field: `${t}.${f.field}`, issue: 'label', code: f.label, epd: label });
    if (f.lookup && f.lookup !== `c_${String(m.target).toLowerCase()}`) fieldDiffs.push({ field: `${t}.${f.field}`, issue: 'lookup', code: f.lookup, epd: m.target });
  }
  // classifier թիրախներ՝ կոդում համարով օգտագործվող դաշտերի համար
  const targetOf = (t, c) => metaBy.get(`${t}.${c}`)?.target ?? null;
  out.fields = { diffs: fieldDiffs, metaCount: meta.length };
  const CLASSIFIER_FIELDS = [
    ['de_financialmeanscash', 'tabtype'], ['de_financialmeansbankaccountbalances', 'tabtype'], ['de_financialmeanselectronicaccountsandcryptocurrencies', 'tabtype'],
    ['de_loansanddepositsdepositdetails', 'tabtype'], ['de_loansanddepositsloandetails', 'tabtype'], ['de_realestatedetails', 'tabtype'], ['de_vehicledetails', 'tabtype'],
    ['de_revenuesincomes', 'tabtype'], ['de_expensesdetails', 'tabtype'], ['de_contractsupon5mlndetails', 'tabtype'],
    ['de_revenuesincomes', 'incometype'], ['de_profilerelatives', 'relativetype'], ['de_profilefamilymembers', 'type'], ['de_gift', 'givertype'],
    ['de_gift', 'giftsubclassification'], ['de_gift', 'classification'], ['de_giftpriceevaluation', 'status'], ['de_giftpriceevaluation', 'estimationconfidence'],
    ['de_integrityfinancialmeanscash', 'sourceoforigin'], ['de_integrityrevenuesincomes', 'type'], ['de_integrityrealestatedetails', 'dealmethod'],
    ['de_integrityrealestatedetails', 'type'], ['de_integrityvehicledetails', 'type'], ['de_integrityexpensivepropertydetails', 'type'], ['de_integrityexpensivepropertydetails', 'dealmethod'],
    ['de_integritysecurityandinvestmentdetails', 'type'], ['de_integritysecurityandinvestmentdetails', 'dealmethod'], ['de_integrityfinancialmeanscash', 'type'],
    ['de_integrityfinancialmeansbankaccountbalances', 'type'], ['de_integrityfinancialmeanselectronicaccounts', 'type'], ['de_integrityloansanddepositsdepositdetails', 'type'],
    ['de_integrityloansanddepositsloandetails', 'type'], ['de_declaration', 'declarationtype'], ['de_declaration', 'declaranttype'], ['de_report', 'reporttype'],
    ['de_financialmeanscash', 'familymembertype'], ['de_financialmeanscash', 'status'], ['de_financialmeanscash', 'amountatendofyear_currencyid'],
    ['de_integrityliability', 'havedisciplinaryliabilities'], ['de_integrityrelationtocriminalsubculturenomineeinfo', 'activity'],
    ['de_integrityfamilymemberconsents', 'familymembertype'], ['de_integrity', 'integritytype'],
  ];
  out.fields.classifierTargets = Object.fromEntries(CLASSIFIER_FIELDS.map(([t, c]) => [`${t}.${c}`, targetOf(t, c)]));

  // ── 3. դասակարգիչներ. ընթացիկ անվանումներ
  const lookupNames = async (table, ids) => {
    const r = await safe(`SELECT entityid, name_arm, deletedon IS NOT NULL AS deleted FROM ${T(table)} ${ids ? 'WHERE entityid = ANY($1)' : ''} ORDER BY entityid`, ids ? [ids] : undefined);
    if (r.error) { const r2 = await safe(`SELECT entityid, name_arm FROM ${T(table)} ${ids ? 'WHERE entityid = ANY($1)' : ''} ORDER BY entityid`, ids ? [ids] : undefined); return r2; }
    return r;
  };
  const wfIds = [...new Set(Object.values(WF).flatMap((o) => Object.values(o)))];
  const wf = await safe(`SELECT s.wfstateid, s.name_arm, s.wfprocessid FROM ${T('c_wfstate')} s WHERE s.wfstateid = ANY($1) ORDER BY 1`, [wfIds]);
  out.lookups.c_wfstate = { code: WF, db: wf };
  const tabTargets = [...new Set(CLASSIFIER_FIELDS.filter(([, c]) => c === 'tabtype').map(([t, c]) => targetOf(t, c)).filter(Boolean))];
  for (const tg of tabTargets) out.lookups[`tab:c_${tg.toLowerCase()}`] = await lookupNames(`c_${tg.toLowerCase()}`);
  for (const [t, c] of CLASSIFIER_FIELDS.filter(([, c]) => c !== 'tabtype')) {
    const tg = targetOf(t, c);
    if (!tg) continue;
    const lt = `c_${tg.toLowerCase()}`;
    if (out.lookups[lt]) continue;
    const r = await lookupNames(lt);
    out.lookups[lt] = Array.isArray(r) && r.length > 60 ? `${r.length} տող` : r;
  }
  // lookups.generated.js ընդդեմ ընթացիկ բազայի (id → անվանում)
  const lookupDiffs = [];
  for (const [lt, rows] of Object.entries(LOOKUPS)) {
    const r = await safe(`SELECT ${lt === 'c_wfstate' ? 'wfstateid AS entityid' : 'entityid'}, name_arm FROM ${T(lt)}`);
    if (r.error) { lookupDiffs.push({ table: lt, issue: r.error }); continue; }
    const db = new Map(r.map((x) => [Number(x.entityid), (x.name_arm || '').trim()]));
    for (const [id, v] of Object.entries(rows)) {
      if (!db.has(Number(id))) lookupDiffs.push({ table: lt, id, issue: 'բազայում չկա', code: v.name });
      else if (v.name && db.get(Number(id)) !== String(v.name).trim()) lookupDiffs.push({ table: lt, id, issue: 'անվանում', code: v.name, epd: db.get(Number(id)) });
    }
    for (const id of db.keys()) if (!(id in rows)) lookupDiffs.push({ table: lt, id, issue: 'նոր id', epd: db.get(id) });
  }
  out.lookups.generatedDiffs = lookupDiffs;

  // ── 4. կապեր
  const rootOf = (sec) => (sec.startsWith('de_integrity') ? 'de_integrity' : sec.startsWith('de_report') ? 'de_report' : 'de_declaration');
  const sections = [...new Set(Object.values(DETAIL_SECTION))];
  /** Կապի ստուգում hash join-ով. child.col-ը համընկնում է parent-ի entityid-ին կամ instanceid-ին */
  const linkCounts = (child, col, parent) => safe(`SELECT count(*)::int total, count(x.${ident(col)})::int filled, count(e.k)::int by_entityid, count(i.k)::int by_instanceid
      FROM ${T(child)} x
      LEFT JOIN (SELECT DISTINCT entityid k FROM ${T(parent)}) e ON e.k = x.${ident(col)}
      LEFT JOIN (SELECT DISTINCT instanceid k FROM ${T(parent)}) i ON i.k = x.${ident(col)}`).then((r) => (r.error ? r : r[0]));
  for (const sec of sections) out.links[`${sec} → ${rootOf(sec)}`] = await linkCounts(sec, 'parentid', rootOf(sec));
  for (const [det, sec] of Object.entries(DETAIL_SECTION)) out.links[`${det} → ${sec}`] = phys[det] ? await linkCounts(det, 'parentid', sec) : 'աղյուսակ չկա';
  for (const t of ['de_profilefamilymembers', 'de_profilerelatives', 'de_profilepositionslist', 'de_profileotherpositionslist']) out.links[`${t} → de_profile`] = await linkCounts(t, 'parentid', 'de_profile');
  const refCheck = async (key, t, c, target) => { out.links[key] = phys[t]?.[c] ? await linkCounts(t, c, target) : 'սյուն չկա'; };
  await refCheck('de_declaration.originaldeclarant → de_profile.instanceid', 'de_declaration', 'originaldeclarant', 'de_profile');
  await refCheck('de_declaration.declarant → de_profile.instanceid', 'de_declaration', 'declarant', 'de_profile');
  await refCheck('de_declaration.parentdeclaration → de_declaration.instanceid', 'de_declaration', 'parentdeclaration', 'de_declaration');
  await refCheck('de_gift.originalprofile → de_profile.instanceid', 'de_gift', 'originalprofile', 'de_profile');
  await refCheck('de_gift.profile → de_profile.instanceid', 'de_gift', 'profile', 'de_profile');
  await refCheck('de_giftpriceevaluation.gift → de_gift.instanceid', 'de_giftpriceevaluation', 'gift', 'de_gift');
  await refCheck('de_giftpriceevaluationsource.parentid → de_giftpriceevaluation.entityid', 'de_giftpriceevaluationsource', 'parentid', 'de_giftpriceevaluation');
  await refCheck('de_report.originalparty → de_party.instanceid', 'de_report', 'originalparty', 'de_party');
  await refCheck('de_integrity.originalprofile → de_profile.instanceid', 'de_integrity', 'originalprofile', 'de_profile');
  await refCheck('de_integrity.profile → de_profile.instanceid', 'de_integrity', 'profile', 'de_profile');
  await refCheck('de_profilefamilymembers.profile → de_profile.instanceid', 'de_profilefamilymembers', 'profile', 'de_profile');
  await refCheck('de_integrityfamilymemberconsents.profile → de_profile.instanceid', 'de_integrityfamilymemberconsents', 'profile', 'de_profile');
  await refCheck('de_financialmeanscash.profile → de_profile.instanceid', 'de_financialmeanscash', 'profile', 'de_profile');
  await refCheck('de_profile.clonedfromprofile → de_profile.instanceid', 'de_profile', 'clonedfromprofile', 'de_profile');
  // originaldeclarant/originalprofile՝ կենդանի (iscloned = 2) պրոֆիլ
  out.links['de_declaration.originaldeclarant: iscloned'] = await safe(`SELECT p.iscloned, count(*)::int n FROM ${T('de_declaration')} d JOIN ${T('de_profile')} p ON p.instanceid = d.originaldeclarant GROUP BY 1`);
  out.links['de_declaration.declarant: iscloned'] = await safe(`SELECT p.iscloned, count(*)::int n FROM ${T('de_declaration')} d JOIN ${T('de_profile')} p ON p.instanceid = d.declarant GROUP BY 1`);
  out.links['de_gift.originalprofile: iscloned'] = await safe(`SELECT p.iscloned, count(*)::int n FROM ${T('de_gift')} d JOIN ${T('de_profile')} p ON p.instanceid = d.originalprofile GROUP BY 1`);
  out.links['de_integrity.originalprofile: iscloned'] = await safe(`SELECT p.iscloned, count(*)::int n FROM ${T('de_integrity')} d JOIN ${T('de_profile')} p ON p.instanceid = d.originalprofile GROUP BY 1`);
  out.links['de_profile instanceid versions (current)'] = await safe(`SELECT count(*)::int rows, count(DISTINCT instanceid)::int instances,
      (SELECT count(*)::int FROM ${T('de_profilepublisheditem')}) published FROM ${T('de_profile')}`);

  // ── 5. տրամաբանություն (բաշխումներ)
  const L = out.logic;
  const dist = async (key, sql) => { L[key] = await safe(sql); };
  const pubJoin = (t, a = 'x') => `JOIN ${T(`${t}publisheditem`)} p_${t} ON p_${t}.entityid = ${a}.entityid`;
  // tabtype ըստ աղյուսակի և լրացված դրամական դաշտերի (TAB հաստատունների ստուգում)
  for (const t of ['de_financialmeanscash', 'de_financialmeansbankaccountbalances', 'de_financialmeanselectronicaccountsandcryptocurrencies', 'de_loansanddepositsdepositdetails', 'de_loansanddepositsloandetails']) {
    await dist(`${t}: tabtype × filled`, `SELECT tabtype, count(*)::int n, count(amountatbeginningofyear_amount)::int begin_filled, count(amountatendofyear_amount)::int end_filled,
      count(*) FILTER (WHERE amountatbeginningofyear_amount IS NOT NULL AND amountatbeginningofyear_ratetodefault IS NULL)::int begin_no_rate,
      count(*) FILTER (WHERE amountatendofyear_amount IS NOT NULL AND amountatendofyear_ratetodefault IS NULL)::int end_no_rate
      FROM ${T(t)} GROUP BY 1 ORDER BY 1`);
  }
  for (const t of ['de_realestatedetails', 'de_vehicledetails']) {
    await dist(`${t}: tabtype × dealamount`, `SELECT tabtype, count(*)::int n, count(dealamount_amount)::int deal_filled, count(*) FILTER (WHERE dealamount_amount > 0)::int deal_pos FROM ${T(t)} GROUP BY 1 ORDER BY 1`);
  }
  for (const t of ['de_revenuesincomes', 'de_expensesdetails', 'de_contractsupon5mlndetails', 'de_revenuesremainingprincipals']) await dist(`${t}: tabtype`, `SELECT tabtype, count(*)::int n FROM ${T(t)} GROUP BY 1 ORDER BY 1`);
  // detail տողերի ընդհանուր դաշտեր
  await dist('de_financialmeanscash: familymembertype × profile filled', `SELECT familymembertype, count(*)::int n, count(profile)::int profile_filled FROM ${T('de_financialmeanscash')} GROUP BY 1 ORDER BY 1`);
  await dist('de_financialmeanscash: status', `SELECT status, count(*)::int n FROM ${T('de_financialmeanscash')} GROUP BY 1 ORDER BY 1`);
  await dist('de_revenuesincomes: incometype', `SELECT incometype, count(*)::int n FROM ${T('de_revenuesincomes')} GROUP BY 1 ORDER BY 2 DESC`);
  await dist('de_revenuesincomes(13): mortgage keyword hits', `SELECT count(*)::int n,
      count(*) FILTER (WHERE lower(coalesce(description,'')||' '||coalesce(incomepayerfullname,'')||' '||coalesce(natureofrelationshipwithpayer,'')) ~ '(հիփոթ|հիպոթ|հիպոտ|hipot|ипот|mortg)')::int keyword_hits
      FROM ${T('de_revenuesincomes')} WHERE incometype = 13`);
  await dist('de_revenuesremainingprincipals: type × hasmortgage', `SELECT type, hasmortgage, count(*)::int n FROM ${T('de_revenuesremainingprincipals')} GROUP BY 1,2 ORDER BY 3 DESC`);
  await dist('de_profilerelatives: relativetype', `SELECT relativetype, count(*)::int n FROM ${T('de_profilerelatives')} GROUP BY 1 ORDER BY 1`);
  await dist('de_profilefamilymembers: type', `SELECT type, count(*)::int n FROM ${T('de_profilefamilymembers')} GROUP BY 1 ORDER BY 1`);
  await dist('de_declaration(current): type × declaranttype × wf', `SELECT declarationtype, declaranttype, wfstateid, count(*)::int n FROM ${T('de_declaration')} x ${pubJoin('de_declaration')} GROUP BY 1,2,3 ORDER BY 4 DESC`);
  await dist('de_declaration(current): family decl linkage', `SELECT declaranttype, parentdeclaration IS NOT NULL linked, count(*)::int n FROM ${T('de_declaration')} x ${pubJoin('de_declaration')} GROUP BY 1,2 ORDER BY 1,2`);
  await dist('de_declaration(current,analyzed): ssn vs profile.ssn', `SELECT count(*)::int n, count(x.ssn)::int decl_ssn, count(p.ssn)::int profile_ssn FROM ${T('de_declaration')} x ${pubJoin('de_declaration')} LEFT JOIN ${T('de_profile')} p ON p.instanceid = x.originaldeclarant WHERE x.wfstateid = ANY($1)`.replace('$1', `ARRAY[${ANALYZED_STATES.declaration.join(',')}]`));
  await dist('de_declaration(current,analyzed): publishedon filled', `SELECT wfstateid, count(*)::int n, count(publishedon)::int published_filled FROM ${T('de_declaration')} x ${pubJoin('de_declaration')} WHERE wfstateid = ANY(ARRAY[${ANALYZED_STATES.declaration.join(',')}]) GROUP BY 1`);
  await dist('de_gift(current): wfstateid', `SELECT wfstateid, count(*)::int n FROM ${T('de_gift')} x ${pubJoin('de_gift')} GROUP BY 1 ORDER BY 1`);
  await dist('de_gift(current): givertype × names', `SELECT givertype, count(*)::int n, count(NULLIF(btrim(givername),''))::int givername, count(NULLIF(btrim(giverlegalentityname),''))::int legalname FROM ${T('de_gift')} x ${pubJoin('de_gift')} GROUP BY 1 ORDER BY 1`);
  await dist('de_gift(current): amount_amd vs amount×rate', `SELECT count(*)::int n, count(amount_amd)::int amd_filled, count(amount_amount)::int amount_filled,
      count(*) FILTER (WHERE amount_amd IS NOT NULL AND amount_amount IS NOT NULL AND abs(amount_amd - amount_amount*coalesce(amount_ratetodefault,1)) > 1)::int mismatch,
      count(*) FILTER (WHERE amount_amd IS NULL AND amount_amount IS NOT NULL)::int amd_missing
      FROM ${T('de_gift')} x ${pubJoin('de_gift')}`);
  await dist('de_gift(current): classification × subclassification', `SELECT classification, giftsubclassification, count(*)::int n FROM ${T('de_gift')} x ${pubJoin('de_gift')} GROUP BY 1,2 ORDER BY 3 DESC`);
  await dist('de_gift(current): receiptyear = year(receiptdate)', `SELECT count(*)::int n, count(*) FILTER (WHERE receiptyear = extract(year FROM receiptdate::date))::int same FROM ${T('de_gift')} x ${pubJoin('de_gift')} WHERE receiptdate IS NOT NULL`);
  await dist('de_gift(current): positiontype of gift.profile', `SELECT p.iscloned, count(*)::int n, count(p.positiontype)::int positiontype_filled FROM ${T('de_gift')} x ${pubJoin('de_gift')} LEFT JOIN ${T('de_profile')} p ON p.instanceid = x.profile GROUP BY 1`);
  await dist('de_giftpriceevaluation: status × unable', `SELECT status, unabletodeterminevalue, count(*)::int n, count(estimatedvalue_amd)::int value_filled FROM ${T('de_giftpriceevaluation')} GROUP BY 1,2 ORDER BY 3 DESC`);
  await dist('de_giftpriceevaluation: per gift', `SELECT c, count(*)::int gifts FROM (SELECT gift, count(*)::int c FROM ${T('de_giftpriceevaluation')} x ${phys.de_giftpriceevaluationpublisheditem ? pubJoin('de_giftpriceevaluation') : ''} GROUP BY 1) z GROUP BY 1 ORDER BY 1`);
  await dist('de_report(current): reporttype × wf', `SELECT reporttype, wfstateid, count(*)::int n FROM ${T('de_report')} x ${pubJoin('de_report')} GROUP BY 1,2 ORDER BY 1,2`);
  for (const t of ['de_reportincomesmonetarydonationsofindividuals', 'de_reportincomesmembershipfees', 'de_reportincomesentryfees', 'de_reportincomesothernonmonetarydonations', 'de_reportincomesprohibitedmonetarydonations', 'de_reportincomesnoncompliantandnottransferredmonetarydonations']) {
    const has = (c) => phys[t]?.[c];
    const parts = ['count(*)::int n'];
    if (has('amount')) parts.push('count(amount)::int amount_filled');
    if (has('amount_amount')) parts.push('count(amount_amount)::int amount_amount_filled');
    if (has('amount_amd')) parts.push('count(amount_amd)::int amd_filled');
    if (has('amount_amd') && has('amount_amount')) parts.push('count(*) FILTER (WHERE amount_amd IS NOT NULL AND amount_amount IS NOT NULL AND abs(amount_amd - amount_amount*coalesce(amount_ratetodefault,1)) > 1)::int amd_mismatch');
    if (has('returnamount_amd')) parts.push('count(returnamount_amd)::int return_filled');
    if (has('returndate')) parts.push('count(returndate)::int returndate_filled');
    if (has('date')) parts.push('count(date)::int date_filled');
    await dist(`${t}: fill`, `SELECT ${parts.join(', ')} FROM ${T(t)}`);
  }
  await dist('de_reportcashflowincomes: fill', `SELECT count(*)::int n${phys.de_reportcashflowincomes?.amount ? ', count(amount)::int amount' : ''}${phys.de_reportcashflowincomes?.amount_amount ? ', count(amount_amount)::int amount_amount' : ''} FROM ${T('de_reportcashflowincomes')}`);
  await dist('de_reportincomescheapordonatedrealestate: fill', `SELECT count(*)::int n, count(cadastralvalue)::int cadastral, count(rentorusagedurationindays)::int days, count(amount)::int paid, count(*) FILTER (WHERE amount = 0)::int paid_zero, count(nonmonetaryincome)::int reported FROM ${T('de_reportincomescheapordonatedrealestate')}`);
  await dist('de_integrity(current): wf × type', `SELECT wfstateid, integritytype, count(*)::int n FROM ${T('de_integrity')} x ${pubJoin('de_integrity')} GROUP BY 1,2 ORDER BY 1,2`);
  for (const t of ['de_integrityfinancialmeanscash', 'de_integrityfinancialmeansbankaccountbalances', 'de_integrityfinancialmeanselectronicaccounts', 'de_integrityloansanddepositsdepositdetails', 'de_integrityloansanddepositsloandetails', 'de_integrityrealestatedetails', 'de_integrityvehicledetails', 'de_integrityexpensivepropertydetails', 'de_integritysecurityandinvestmentdetails', 'de_integrityrevenuesincomes']) {
    if (!phys[t]?.type) { L[`${t}: type`] = 'type սյուն չկա'; continue; }
    await dist(`${t}: type${phys[t].dealmethod ? ' × dealmethod' : ''}`, `SELECT type${phys[t].dealmethod ? ', dealmethod' : ''}, count(*)::int n FROM ${T(t)} GROUP BY 1${phys[t].dealmethod ? ',2' : ''} ORDER BY 1${phys[t].dealmethod ? ',2' : ''}`);
  }
  await dist('de_integrityfinancialmeanscash: sourceoforigin', `SELECT sourceoforigin, count(*)::int n FROM ${T('de_integrityfinancialmeanscash')} GROUP BY 1 ORDER BY 1`);
  await dist('de_integrityrelationtocriminalsubculturenomineeinfo: activity × haverelation', `SELECT activity, haverelation, count(*)::int n FROM ${T('de_integrityrelationtocriminalsubculturenomineeinfo')} GROUP BY 1,2 ORDER BY 1,2`);
  await dist('de_integrityliability: yes/no flags', `SELECT havedisciplinaryliabilities d, haveadministrativeliabilities a, havecivilcaseparticipation c, count(*)::int n FROM ${T('de_integrityliability')} GROUP BY 1,2,3 ORDER BY 4 DESC LIMIT 20`);
  await dist('de_integrityworkpositions: date fill', `SELECT count(*)::int n, count(startyear)::int startyear, count(startmonth)::int startmonth, count(endyear)::int endyear FROM ${T('de_integrityworkpositions')}`);
  await dist('de_profilepositionslist: institutionname vs institution', `SELECT count(*)::int n, count(NULLIF(btrim(institutionname),''))::int name_filled, count(institution)::int institution_filled FROM ${T('de_profilepositionslist')}`);
  if (phys.de_profileotherpositionslist) await dist('de_profileotherpositionslist: fill', `SELECT count(*)::int n${phys.de_profileotherpositionslist.institutionname ? ', count(NULLIF(btrim(institutionname),\'\'))::int name_filled' : ''}${phys.de_profileotherpositionslist.institution ? ', count(institution)::int institution_filled' : ''} FROM ${T('de_profileotherpositionslist')}`);
  await dist('de_contractsupon5mlndetails: fill', `SELECT count(*)::int n, count(NULLIF(btrim(counterpartname),''))::int counterpart, count(cost)::int cost, count(contractsigndate)::int signdate FROM ${T('de_contractsupon5mlndetails')}`);
  await dist('de_membershipinpartiesdetails: fill', `SELECT count(*)::int n, count(NULLIF(btrim(partyname),''))::int partyname FROM ${T('de_membershipinpartiesdetails')}`);
  L.codeConstants = { TAB, ANALYZED_STATES, INTEGRITY_STUDY_STATE };

  await client.end();
}

main().then(() => {
  const file = process.argv[2];
  const json = JSON.stringify(out, null, 1);
  if (file) writeFileSync(file, json); else console.log(json);
  console.log(`schema: ${out.schema.missingTables.length} missing tables, ${out.schema.missingCols.length} missing columns; ui: ${out.schema.ui.missingColumns.length + out.schema.ui.missingTables.length} missing; fields: ${out.fields.diffs.length} diffs; lookups: ${out.lookups.generatedDiffs.length} diffs`);
}).catch(async (e) => { console.error('Սխալ.', e.message); try { await client.end(); } catch { /* */ } process.exit(1); });
