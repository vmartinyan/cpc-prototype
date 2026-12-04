/**
 * Լեզվից անկախ spec ֆայլերի կառուցում (մաս Գ, Ե3). վերադարձնում է { ճանապարհ: բովանդակություն }.
 *   tests/spec/rules/<ուղղություն>.json   սկզբնական կանոնները՝ կանոնների ներմուծման/արտահանման ձևաչափով (cpc-rules/1)
 *   tests/spec/golden/<ուղղություն>.json  նախատիպի արդյունքները mock EPD-ի վրա (կարգավիճակ, փոփոխականների արժեքներ, միավոր)
 *   tests/spec/golden-outage/<ուղղություն>.json  նույնը՝ բոլոր արտաքին ծառայությունները անհասանելի
 *   tests/spec/epd/<աղյուսակ>.json         mock EPD-ի աղյուսակները (տողեր՝ ինչպես EPD-ում)
 *   tests/spec/external/<ծառայություն>.json արտաքին ծառայությունների mock-երը՝ հարցում → պատասխան զույգերով
 *   docs/CATALOG.md                         կառուցիչի փոփոխականների և ֆունկցիաների կատալոգ
 * Գործարկում՝ npm run spec:export. թեստը (tests/spec-files.test.js) ստուգում է, որ ֆայլերը թարմ են
 */
import { evaluateAll } from '../../src/engine/evaluator.js';
import { SERVICES } from '../../src/adapters/transport.js';
import { RULE_SEEDS } from '../../src/rules/catalog.js';
import { METRICS } from '../../src/engine/metrics.js';
import { DEFAULT_FORMULAS } from '../../src/engine/annualExpense.js';
import { allVariableDefs } from '../../src/engine/variables.js';
import { demoPenalties } from '../../src/data/penalties.js';
import { TABLES } from '../../src/data/epd/seed.js';
import { bprRecords, searchByPsn } from '../../src/data/external/bpr.js';
import { companies, companyInfo } from '../../src/data/external/business.js';
import { cadastreKnownSsns, getRealtyOwned } from '../../src/data/external/cadastre.js';
import { civilKnownSsns, getActs } from '../../src/data/external/civil.js';
import { pekKnownSsns, taxSsn } from '../../src/data/external/pek.js';
import { policeKnownPsns, getVehicleInfo } from '../../src/data/external/policeRoad.js';

export const DIRECTIONS = ['declarations', 'gifts', 'parties', 'integrity'];
const json = (x) => `${JSON.stringify(x, null, 2)}\n`;

// ───────────────────────────── կանոններ
/**
 * Կանոնների ներմուծման/արտահանման ձևաչափ (cpc-rules/1). { format, direction, rules: [{ id, title, description,
 * expression, enabled, weight (միայն հայտարարագրեր), level (միայն կուսակցություններ՝ person | report) }] }
 */
export function rulesFile(direction) {
  const rules = RULE_SEEDS.filter((r) => r.direction === direction).map((r) => ({
    id: r.id, title: r.title, description: r.description || '', expression: r.expression, enabled: r.enabled ?? true,
    ...(direction === 'declarations' ? { weight: Number(r.weight) || 0 } : {}),
    ...(r.level ? { level: r.level } : {}),
  }));
  return { format: 'cpc-rules/1', direction, rules };
}

// ───────────────────────────── golden արդյունքներ
/** Լռելյայն վիճակ (ինչպես նախատիպի առաջին բացման ժամանակ). սկզբնական կանոններ, փոփոխականների սկզբնական արժեքներ, ցուցադրական տույժեր */
export const GOLDEN_STATE = () => ({ variables: {}, ruleConfig: {}, customRules: RULE_SEEDS, corrections: {}, manualFlags: [], outages: {}, penalties: { records: demoPenalties() } });

const ruleOut = (r) => ({
  status: r.status,
  // օգտագործված փոփոխականները և արժեքները (բացատրության աղյուսակից). բանալին՝ doc.x, var.y, ext.z, rule.R, ֆունկցիայի կանչ
  values: Object.fromEntries((r.values || []).map((v) => [String(v.label).split(' — ')[0], v.value === undefined ? null : v.value])),
});
const results = (res) => Object.fromEntries(Object.values(res || {}).sort((a, b) => a.ruleId.localeCompare(b.ruleId, undefined, { numeric: true })).map((r) => [r.ruleId, ruleOut(r)]));

/** Նույն վիճակը, բայց բոլոր արտաքին ծառայությունները անհասանելի են (COM-17. արտաքին տվյալից կախված կանոնները՝ «չի գնահատվել») */
export const OUTAGE_STATE = () => ({ ...GOLDEN_STATE(), outages: Object.fromEntries(Object.keys(SERVICES).map((k) => [k, true])) });

export function goldenFiles(R = evaluateAll(GOLDEN_STATE()), outage = false) {
  const note = outage
    ? 'Նույնը, ինչ tests/spec/golden-ում, բայց բոլոր արտաքին ծառայությունները անհասանելի են. արտաքին տվյալից կախված կանոնները «չի գնահատվել» են (not_evaluated), ռիսկային նշում չեն տալիս'
    : 'Նախատիպի արդյունքները mock EPD-ի (tests/spec/epd, tests/spec/external) և tests/spec/rules-ի վրա, լռելյայն վիճակով (փոփոխականների սկզբնական արժեքներ, ցուցադրական տույժեր, բոլոր ծառայությունները հասանելի)';
  return {
    declarations: { note, units: R.declarations.map((u) => ({ code: u.code, year: u.year, score: u.score, threshold: u.threshold, risky: u.risky, scopes: u.scopes.map((s) => ({ key: s.key, label: s.label, score: s.score, results: results(s.results) })) })) },
    gifts: { note, units: R.gifts.map((u) => ({ code: u.code, year: u.year, risky: u.risky, results: results(u.results) })) },
    integrity: { note, units: R.integrity.map((u) => ({ code: u.code, year: u.year, risky: u.risky, results: results(u.results) })) },
    parties: {
      note,
      persons: R.parties.persons.map((u) => ({ id: u.id, year: u.year, risky: u.risky, results: results(u.results) })),
      reports: R.parties.reports.map((u) => ({ code: u.code, year: u.year, firedCount: u.firedCount, results: results(u.results) })),
      parties: R.parties.parties.map((p) => ({ name: p.party?.name ?? p.name ?? null, year: p.year, risky: p.risky })),
    },
  };
}

// ───────────────────────────── արտաքին ծառայությունների mock-եր
export function externalFiles() {
  const pairs = (keys, req, fn) => keys.map((k) => { const request = req(k); return { request, response: fn(request) }; });
  return {
    bpr: { endpoint: 'police-passport.search_by_psn', pairs: pairs(bprRecords.map((r) => r.AVVPerson.PNum), (psn) => ({ pr_search_by_psn_request: { psn } }), searchByPsn) },
    business: { endpoint: 'business-register.company_info', pairs: pairs(companies.map((c) => c.br_company.src_tin), (tax_id) => ({ br_company_info_request: { by_tax_id: { tax_id } } }), companyInfo) },
    cadastre: { endpoint: 'cadastre.get_realty_owned', pairs: pairs(cadastreKnownSsns, (ssn) => ({ cad_get_realty_owned_request: { by_ssn: { ssn } } }), getRealtyOwned) },
    civil: { endpoint: 'moj-civil.get_acts', pairs: pairs(civilKnownSsns, (ssn) => ({ moj_civil_get_acts_request: { ssn } }), getActs) },
    pek: { endpoint: 'tax.ssn', note: 'Ամբողջ ժամանակահատվածը. ծառայությունը վերադարձնում է start_date–end_date միջակայքի ամիսները', pairs: pairs(pekKnownSsns, (ssn) => ({ tax_ssn_request: { ssn, start_date: '2000-01', end_date: '2099-12' } }), taxSsn) },
    policeRoad: { endpoint: 'police-road.get_vehicle_info', pairs: pairs(policeKnownPsns, (psn) => ({ rp_get_vehicle_info_request: { by_person_psn: { psn } } }), getVehicleInfo) },
  };
}

// ───────────────────────────── կատալոգ
const cell = (x) => (x === undefined || x === null || x === '' ? '—' : String(x).replace(/\|/g, '\\|').replace(/\s*\n\s*/g, ' '));
const table = (head, rows) => [`| ${head.join(' | ')} |`, `|${head.map(() => '---').join('|')}|`, ...rows.map((r) => `| ${r.map(cell).join(' | ')} |`)].join('\n');
const DIR_HY = { declarations: 'Հայտարարագրեր', gifts: 'Նվերների ձևաթղթեր', parties: 'Կուսակցություններ', integrity: 'Բարեվարքություն' };
const LIST_HY = { text: 'տեքստ', money: 'ՀՀ դրամ', number: 'թիվ', classifier: 'դասակարգիչ' };

export function catalog() {
  const out = [
    '# Կառուցիչի կատալոգ',
    '',
    '> Գեներացված է նախատիպի կոդից (`npm run spec:export`, tools/spec/build.mjs). ձեռքով մի խմբագրեք։ Փոփոխականների տեսակները՝ SRS բաժին 3 և COM-04, լեզվի իմաստաբանությունը՝ COM-27, համակարգային փոփոխականները՝ բաժին 9։',
    '',
    '## Ֆունկցիաներ',
    '',
    table(['Ֆունկցիա', 'Արգումենտներ', 'Արդյունք'], [
      ['sum(L), min(L), max(L), avg(L)', 'թվային ցուցակ (ՀՀ դրամ կամ թիվ)', 'թիվ. դատարկ ցուցակի համար՝ 0. տեքստային ցուցակի համար՝ սահմանման սխալ'],
      ['count(L)', 'ցանկացած ցուցակ', 'լրացված տարրերի քանակը'],
      ['abs(x)', 'թիվ', 'բացարձակ արժեք (դատարկ՝ 0)'],
      ['keywords(var.K, L1, L2, …)', 'բանալի բառերի ցուցակ (var.…) և տեքստային ցուցակներ', 'գտնված բառերի քանակը (յուրաքանչյուր տեքստում յուրաքանչյուր բառ). փոքրատառ Unicode, ենթատող. արժեք չունեցող var.K՝ 0'],
      ['missing(A, B)', 'երկու տեքստային ցուցակ', 'A-ի այն տարրերի քանակը, որոնք B-ում չկան (համադրում՝ անկախ մեծատառից, չակերտներից, կետադրությունից և բառերի հերթականությունից)'],
      ['common(A, B)', 'երկու տեքստային ցուցակ', 'A-ի այն տարրերի քանակը, որոնք կան B-ում (նույն համադրմամբ)'],
    ]),
    '',
    'Գործողություններ՝ `+ - * /` (բաժանում 0-ի կամ դատարկի վրա՝ դատարկ), `< <= > >= == !=`, `and/ԵՎ`, `or/ԿԱՄ`, `not/ՈՉ`, փակագծեր։ Հղումներ՝ `doc.` (փաստաթղթի փոփոխական), `decl.` (կապված հայտարարագրեր), `ext.` (արտաքին տվյալ), `var.` (համակարգային փոփոխական), `rule.` (այլ կանոնի արդյունք՝ 1/0)։',
  ];
  for (const dir of DIRECTIONS) {
    const M = METRICS[dir];
    const lvl = (m) => (m.level ? (M.levels?.[m.level] || m.level) : '');
    out.push('', `## ${DIR_HY[dir]} (${dir})`);
    const simple = M.doc.filter((m) => m.kind === 'simple' && !m.listKind);
    const lists = M.doc.filter((m) => m.kind === 'simple' && m.listKind);
    const complex = M.doc.filter((m) => m.kind !== 'simple');
    out.push('', '### Պարզ փոփոխականներ (doc.)', '', table(['Բանալի', 'Պիտակ', 'Միավոր', 'EPD աղբյուր', 'Նշում'], simple.map((m) => [`doc.${m.key}`, m.label, lvl(m), m.source, m.note])));
    if (lists.length) out.push('', '### Աղյուսակային փոփոխականներ (doc., ցուցակ)', '', table(['Բանալի', 'Պիտակ', 'Տարրերի տեսակ', 'EPD աղբյուր'], lists.map((m) => [`doc.${m.key}`, m.label, LIST_HY[m.listKind] || m.listKind, m.source])));
    out.push('', '### Բարդ փոփոխականներ (doc.)', '', table(['Բանալի', 'Պիտակ', 'Տեսակ', 'Միավոր', 'Բանաձև', 'Նշում'], complex.map((m) => [`doc.${m.key}`, m.label, m.type === 'list' ? 'ցուցակ' : 'թիվ', lvl(m), DEFAULT_FORMULAS[m.key] && m.editableFormula ? DEFAULT_FORMULAS[m.key] : 'հաշվարկվում է կոդով (src/rules, src/engine/metrics.js)', m.note])));
    if (M.decl?.length) out.push('', '### Կապված հայտարարագրերի փոփոխականներ (decl.)', '', table(['Բանալի', 'Պիտակ', 'Տեսակ', 'Նշում'], M.decl.map((m) => [`decl.${m.key}`, m.label, m.type === 'list' ? 'ցուցակ' : 'թիվ', m.note])));
    if (M.ext?.length) out.push('', '### Արտաքին տվյալներ (ext.)', '', table(['Բանալի', 'Պիտակ', 'Ծառայություն', 'Տեսակ', 'Միավոր', 'Նշում'], M.ext.map((m) => [`ext.${m.key}`, m.label, m.service, m.type === 'list' ? 'ցուցակ' : 'թիվ', lvl(m), m.note])));
    const vars = allVariableDefs({}).filter((v) => (v.directions || [v.direction]).includes(dir));
    out.push('', '### Համակարգային փոփոխականներ (var.)', '', table(['Բանալի', 'Պիտակ', 'Տեսակ', 'Չափման միավոր', 'Սկզբնական արժեք(ներ)', 'Նշում'], vars.map((v) => [`var.${v.key}`, v.label, v.type, v.unit, (v.history || []).map((h) => `${Array.isArray(h.value) ? h.value.join(', ') : h.value} (${h.effectiveFrom}-ից)`).join('; '), v.note])));
  }
  return `${out.join('\n')}\n`;
}

export function buildSpec() {
  const files = {};
  for (const d of DIRECTIONS) files[`tests/spec/rules/${d}.json`] = json(rulesFile(d));
  for (const [d, g] of Object.entries(goldenFiles())) files[`tests/spec/golden/${d}.json`] = json(g);
  for (const [d, g] of Object.entries(goldenFiles(evaluateAll(OUTAGE_STATE()), true))) files[`tests/spec/golden-outage/${d}.json`] = json(g);
  for (const [t, rows] of Object.entries(TABLES)) files[`tests/spec/epd/${t}.json`] = json(rows);
  for (const [s, x] of Object.entries(externalFiles())) files[`tests/spec/external/${s}.json`] = json(x);
  files['docs/CATALOG.md'] = catalog();
  return files;
}
