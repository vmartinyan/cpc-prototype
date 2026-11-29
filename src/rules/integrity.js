/**
 * Բարեվարքության հարցաթերթիկներ — SRS բաժին 7։ Կանոնները կառուցիչով են (սկզբնականները՝ ruleSeeds.js), քաշ չունեն (INT-03)։
 * Այստեղ՝ կառուցիչի փոփոխականների հաշվարկներ և մանրամասներ, այդ թվում կապված հայտարարագրերի (decl.*, INT-05)։
 */
import { v } from './common.js';
import { NotApplicable, sameText } from '../engine/expression.js';
import { lk } from '../data/epd/classifiers.js';
import { isYes, amd } from '../data/epd/repository.js';

const ym = (m, y) => (y ? `${String(m || 1).padStart(2, '0')}.${y}` : 'առ այսօր');
const ymFromDate = (d) => (d ? `${d.slice(5, 7)}.${d.slice(0, 4)}` : 'առ այսօր');

// ───────────────────────────── փոփոխականների մանրամասներ (կանոնի բացատրության համար, տես declarations.js)

/** Կանխիկ դրամական միջոցներն ըստ անձանց (doc.cash_total) */
export function cashDetail(q) {
  const rows = q.rows('de_integrityfinancialmeanscash');
  if (!rows.length) return null;
  return {
    title: 'Կանխիկ դրամական միջոցներ (տողերի կարգավիճակով զտում չի կատարվում, Q-40)',
    values: rows.map((r) => v.amd(`${q.profileName(r.profile)}${r.familymembertype ? ` (${lk('c_familymembertype', r.familymembertype)})` : ''}${r.amount_currencyid !== 2 ? ` [${r.amount_amount} × ${r.amount_ratetodefault}]` : ''}`, amd(r, 'amount'))),
  };
}

/** Քրեական ենթամշակույթի հետ կապի հարցերի պատասխանները (doc.criminal_subculture_count) */
export function subcultureDetail(q) {
  const rows = q.rows('de_integrityrelationtocriminalsubculturenomineeinfo');
  if (!rows.length) return null;
  const act = (r) => lk('c_criminalsubcultureactivities', r.activity);
  return {
    title: 'Քրեական ենթամշակույթի հետ կապի հարցեր',
    values: [...rows.map((r) => v.bool(act(r), isYes(r.haverelation))), ...rows.filter((r) => isYes(r.haverelation) && r.description).map((r) => v.text(`Նկարագրություն՝ ${act(r)}`, r.description))],
  };
}

// ───────────────────────────── կապված հայտարարագրեր (decl.*, INT-05)
/*
 * Հարցաթերթիկը համեմատվում է թեկնածուի նախորդ N տարվա տարեկան հայտարարագրերի հետ (N՝ var.int_decl_years, Q-32)։
 * Անձը կապվում է կենդանի պրոֆիլով (ՀԾՀ), համեմատվում է առանձին (ոչ ընտանիքի կազմով) հայտարարագիրը։
 * Թեկնածուն հայտարարատու չէ կամ պատուհանում հայտարարագիր չկա՝ «կիրառելի չէ», N-ը սահմանված չէ՝ «չի գնահատվել»
 */
export function declWindowOf(q, env) {
  if (!q.declarations.length) throw new NotApplicable('Թեկնածուն հայտարարատու չէ (ՀԾՀ-ով հայտարարագիր չկա)');
  const years = env.variable('int_decl_years');
  const decls = q.declarations.filter((d) => d.year >= q.integrity.year - years && d.year <= q.integrity.year - 1);
  if (!decls.length) throw new NotApplicable(`Նախորդ ${years} տարվա հայտարարագրեր չկան`);
  return decls;
}
const uniqText = (list) => list.filter((x, i) => x && list.findIndex((y) => sameText(x, y)) === i);
const posKey = (inst, pos, start, end) => `${inst} — ${pos} (${start}–${end})`;

/** Հայտարարագրերի մերձավոր ազգականներ (decl.relatives) */
export const declRelatives = (q, env) => uniqText(declWindowOf(q, env).flatMap((d) => q.declProfileRows('de_profilerelatives', d).map((r) => `${r.firstname} ${r.lastname}`)));
/** Հայտարարագրերում նշված կուսակցություններ (decl.party_names) */
export const declPartyNames = (q, env) => uniqText(declWindowOf(q, env).flatMap((d) => q.declRows('de_membershipinpartiesdetails', d).map((r) => r.partyname)));
/** Հայտարարագրերում՝ կուսակցական անդամակցություն (decl.has_party_membership) */
export const declHasParty = (q, env) => (declWindowOf(q, env).some((d) => isYes(q.declSection('de_membershipinparties', d)?.hasmembership) || q.declRows('de_membershipinpartiesdetails', d).length) ? 1 : 0);
/** Հայտարարագրերի պաշտոններ՝ «հաստատություն — պաշտոն (սկիզբ–ավարտ)» (decl.positions) */
export const declPositions = (q, env) => uniqText(declWindowOf(q, env).flatMap((d) => [...q.declProfileRows('de_profilepositionslist', d), ...q.declProfileRows('de_profileotherpositionslist', d)]
  .map((x) => posKey(x.institutionname || lk('c_institution', x.institution) || '—', x.position, ymFromDate(x.assumptiondate), ymFromDate(x.terminationdate)))));
/** Հարցաթերթիկի պաշտոններ, որոնք համընկնում են համեմատվող հայտարարագրերի տարիների հետ (doc.work_positions_in_window) */
export function workPositionsInWindow(q, env) {
  const years = declWindowOf(q, env).map((d) => d.year);
  const [from, to] = [Math.min(...years), Math.max(...years)];
  return q.rows('de_integrityworkpositions').filter((p) => p.startyear <= to && (!p.endyear || p.endyear >= from)).map((p) => posKey(p.institutionname, p.position, ym(p.startmonth, p.startyear), ym(p.endmonth, p.endyear)));
}
/** Հարցաթերթիկում՝ կուսակցական անդամակցություն (doc.has_party_membership) */
export const hasPartyMembership = (q) => (isYes(q.interests?.havepartymembership) || q.rows('de_integrityinterestspartymembership').length > 0 ? 1 : 0);
/** Համեմատված հայտարարագրերը (decl.* փոփոխականների մանրամասներ) */
export const declWindowDetail = (q, env) => ({ title: 'Համեմատված հայտարարագրեր', values: [v.text('Տարիներ', declWindowOf(q, env).map((d) => `${d.year} (${d.code})`).sort().join(', '))] });
