/**
 * Հայտարարագրերի և նվերների գնահատման պահված արդյունքներ (վերագնահատում)։ Իրական համակարգում գնահատումը կատարվում է
 * գիշերային հաշվարկում և պահվում է (NFR-10)։
 * Իրական միջավայրում գնահատումը ռեսուրսատար է, ուստի այն կենդանի չէ. արդյունքը պահվում է և թարմացվում է
 * «Վերագնահատում» կոճակով (կամ գիշերային ավտոմատ գործընթացով, որը նախատիպում չկա)։
 *   • կանոնների, փոփոխականների, տույժերի, արտաքին տվյալների փոփոխությունը պահված արդյունքը չի փոխում.
 *     հայտարարագիրը նշվում է «պահանջվում է վերագնահատում»
 *   • նոր հայտարարագիրը (որի համար պահված արդյունք չկա) գնահատվում է ավտոմատ
 *   • կոնկրետ հայտարարագրի ձեռքով նշումը վերագնահատում է հենց այդ հայտարարագիրը. ճշգրտումներից (DEC-10) հետո
 *     հայտարարագիրը վերագնահատվում է «Վերագնահատել» կոճակով («Հայտարարագրի ճշգրտումներ» ներդիր)
 */

/** Կանոնների արդյունքների համառոտ նկարագիր՝ պահված և կենդանի գնահատումները համեմատելու համար */
export function resultSignature(unit) {
  return JSON.stringify([unit.score, ...(unit.scopes || []).map((s) => [s.key, Object.values(s.results || {}).map((r) => `${r.ruleId}:${r.status}:${r.weight ?? ''}`).sort()])]);
}

/** Հայտարարագրի «տեղական» գործողություններ (ձեռքով նշումներ). փոխվելու դեպքում վերագնահատվում է ավտոմատ */
export function localSignature(unit) {
  return JSON.stringify((unit.manual || []).map((m) => [m.id, m.weight]));
}

/** Հայտարարագրի ճշգրտումներ (DEC-10). փոխվելու դեպքում պահանջվում է վերագնահատում, նույնիսկ եթե արդյունքը չի փոխվում */
export const correctionsSignature = (unit) => JSON.stringify(Object.fromEntries(Object.entries(unit.corrections || {}).map(([k, c]) => [k, Object.fromEntries(Object.entries(c).filter(([f]) => !f.startsWith('_')))])));

/** Ծախսի հաշվարկի գումարները, որոնք օգտագործում է «Ամփոփում՝ ըստ տարիների» բաժինը */
const yearSums = ({ Ds, Dv, Ps, Pv, E, annual, monthly }) => ({ Ds, Dv, Ps, Pv, E, annual, monthly });

/** Պահվող արդյունք (JSON-ով պահվող տվյալներ միայն). rulesVersion՝ ուղղության կանոնների տարբերակը (ruleVersions.js) */
export function snapshotOf(unit, { at, by, rulesVersion, auto = false }) {
  return {
    at, by, rulesVersion, auto,
    sig: resultSignature(unit),
    localSig: localSignature(unit),
    corrSig: correctionsSignature(unit),
    score: unit.score,
    risky: unit.risky,
    indicators: unit.indicators,
    scopes: (unit.scopes || []).map((s) => ({ key: s.key, results: s.results, score: s.score, ...(s.exp && { exp: yearSums(s.exp) }) })),
  };
}

/**
 * Կենդանի միավոր + պահված արդյունք → ցուցադրվող միավոր։
 * stale-ը (պահված արդյունքը տարբերվում է ընթացիկ գնահատումից) օգտագործվում է միայն թեստերում. ինտերֆեյսում
 * փաստաթղթերը առանձին չեն նշվում (DEC-14). փոփոխությունից հետո ցուցադրվում է ծանուցում (configChanges.js)։
 * correctionsChanged՝ այս փաստաթղթի ճշգրտումները փոխվել են վերջին գնահատումից հետո (DEC-10)
 */
export function withStored(unit, ev) {
  if (!ev) return { ...unit, evaluation: null, stale: false };
  const scopes = (unit.scopes || []).map((s) => {
    const st = ev.scopes.find((x) => x.key === s.key);
    return st ? { ...s, results: st.results, score: st.score, savedExp: st.exp } : s;
  });
  return { ...unit, scopes, score: ev.score, risky: ev.risky, indicators: ev.indicators || unit.indicators, evaluation: { at: ev.at, by: ev.by, rulesVersion: ev.rulesVersion, auto: ev.auto }, stale: ev.sig !== resultSignature(unit) || (ev.corrSig !== undefined && ev.corrSig !== correctionsSignature(unit)), correctionsChanged: ev.corrSig !== undefined && ev.corrSig !== correctionsSignature(unit), live: unit };
}

/** Միավորներ, որոնք պետք է գնահատվեն ավտոմատ. պահված արդյունք չունեն կամ փոխվել են դրանց տեղական գործողությունները */
export function autoEvaluations(units, stored, { at, by, rulesVersion }) {
  const patch = {};
  for (const u of units) {
    const ev = stored?.[u.id];
    if (!ev) patch[u.id] = snapshotOf(u, { at, rulesVersion, by: 'Ավտոմատ (նոր հայտարարագիր)', auto: true });
    // նախկին ձևաչափով պահված արդյունք (մինչև համախառն միավորի Գ2 հաշվարկը). վերագնահատվում է ավտոմատ
    else if (!ev.indicators) patch[u.id] = snapshotOf(u, { at, rulesVersion, by: 'Ավտոմատ (հաշվարկի կարգի փոփոխություն)', auto: true });
    else if (ev.localSig !== localSignature(u)) patch[u.id] = snapshotOf(u, { at, by, rulesVersion, auto: true });
  }
  return patch;
}

// ───────────────────────────── նվերներ, բարեվարքություն, կուսակցություններ (նույն սկզբունքով, NFR-10)
// միավորը՝ { id, results, firedCount, risky, manual }. կուսակցություններում բանալին՝ «p:»/«r:» նախածանցով
/** Նվերի կանոնների արդյունքների համառոտ նկարագիր */
export const giftResultSignature = (unit) => JSON.stringify(Object.values(unit.results || {}).map((r) => `${r.ruleId}:${r.status}`).sort());

/** Նվերի պահվող արդյունք */
export function giftSnapshotOf(unit, { at, by, rulesVersion, auto = false }) {
  return { at, by, rulesVersion, auto, sig: giftResultSignature(unit), localSig: localSignature(unit), results: unit.results, firedCount: unit.firedCount, risky: unit.risky };
}

/** Կենդանի նվեր + պահված արդյունք → ցուցադրվող նվեր */
export function giftWithStored(unit, ev) {
  if (!ev) return { ...unit, evaluation: null, stale: false };
  return { ...unit, results: ev.results, firedCount: ev.firedCount, risky: ev.risky, evaluation: { at: ev.at, by: ev.by, rulesVersion: ev.rulesVersion, auto: ev.auto }, stale: ev.sig !== giftResultSignature(unit), live: unit };
}

/** Նվերներ, որոնք պետք է գնահատվեն ավտոմատ. նոր ձևաթուղթ կամ փոխվել են ձեռքով նշումները */
export function giftAutoEvaluations(units, stored, { at, by, rulesVersion }) {
  const patch = {};
  for (const u of units) {
    const ev = stored?.[u.id];
    if (!ev) patch[u.id] = giftSnapshotOf(u, { at, rulesVersion, by: 'Ավտոմատ (նոր ձևաթուղթ)', auto: true });
    else if (ev.localSig !== localSignature(u)) patch[u.id] = giftSnapshotOf(u, { at, by, rulesVersion, auto: true });
  }
  return patch;
}

export const unitSnapshotOf = giftSnapshotOf;
export const unitWithStored = giftWithStored;
export function unitAutoEvaluations(units, stored, { at, by, rulesVersion }) {
  const patch = {};
  for (const u of units) {
    const ev = stored?.[u.id];
    if (!ev) patch[u.id] = giftSnapshotOf(u, { at, rulesVersion, by: 'Ավտոմատ (նոր փաստաթուղթ)', auto: true });
    else if (ev.localSig !== localSignature(u)) patch[u.id] = giftSnapshotOf(u, { at, by, rulesVersion, auto: true });
  }
  return patch;
}
