import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { buildSpec, DIRECTIONS, GOLDEN_STATE, OUTAGE_STATE, goldenFiles } from '../tools/spec/build.mjs';
import { evaluateAll } from '../src/engine/evaluator.js';

/**
 * tests/spec/ և docs/CATALOG.md ֆայլերը համապատասխանում են ընթացիկ կոդին. եթե թեստը ձախողվում է՝ npm run spec:export
 * և ստուգել տարբերությունները (golden-ի փոփոխությունը կանոնների արդյունքների փոփոխություն է)
 */
const files = buildSpec();

test('spec files are up to date (npm run spec:export)', () => {
  const stale = Object.entries(files).filter(([path, content]) => {
    try { return readFileSync(path, 'utf8').replace(/\r\n/g, '\n') !== content; } catch { return true; }
  }).map(([p]) => p);
  assert.deepEqual(stale, []);
  for (const dir of ['tests/spec/rules', 'tests/spec/golden', 'tests/spec/golden-outage', 'tests/spec/epd', 'tests/spec/external']) {
    const extra = readdirSync(dir).map((f) => `${dir}/${f}`).filter((p) => !(p in files));
    assert.deepEqual(extra, [], `files not produced by the generator in ${dir}`);
  }
});

test('rules from tests/spec/rules (cpc-rules/1) alone reproduce the golden results', () => {
  const customRules = DIRECTIONS.flatMap((d) => {
    const f = JSON.parse(readFileSync(`tests/spec/rules/${d}.json`, 'utf8'));
    assert.equal(f.format, 'cpc-rules/1');
    return f.rules.map((r) => ({ ...r, kind: 'expression', direction: f.direction }));
  });
  const fromFiles = goldenFiles(evaluateAll({ ...GOLDEN_STATE(), customRules }));
  for (const d of DIRECTIONS) assert.deepEqual(fromFiles[d], JSON.parse(readFileSync(`tests/spec/golden/${d}.json`, 'utf8')), d);
  const outage = goldenFiles(evaluateAll({ ...OUTAGE_STATE(), customRules }), true);
  for (const d of DIRECTIONS) assert.deepEqual(outage[d], JSON.parse(readFileSync(`tests/spec/golden-outage/${d}.json`, 'utf8')), `outage ${d}`);
});

test('golden covers the result statuses and the edge cases of the engine semantics', () => {
  const g = Object.fromEntries(DIRECTIONS.map((d) => [d, JSON.parse(readFileSync(`tests/spec/golden/${d}.json`, 'utf8'))]));
  const text = JSON.stringify(g);
  for (const s of ['fired', 'not_fired', 'not_applicable']) assert.ok(text.includes(`"status":"${s}"`), s);
  // հայտարարագիր առանց ՀԾՀ-ի (D-109-2025). ՔԿԱԳ-ից կախված արժեքները դատարկ են
  const d109 = g.declarations.units.find((u) => u.code === 'D-109-2025');
  assert.ok(d109, 'D-109-2025');
  // նվեր, որի ստացողը պաշտոնի տեսակ չունի. ռեֆերենսը դատարկ է, GIF-R4-ը չի աշխատում
  assert.ok(g.gifts.units.some((u) => u.results['GIF-R4']?.status === 'not_fired' && u.results['GIF-R4'].values['doc.peer_min'] === null), 'GIF-R4 with empty peer group');
  // GIF-R4 կիրառելի չէ առանց ենթադասակարգման
  assert.ok(g.gifts.units.some((u) => u.results['GIF-R4']?.status === 'not_applicable'), 'GIF-R4 not applicable');
  // բարեվարքություն. թեկնածուն հայտարարատու չէ՝ decl.* կանոնները կիրառելի չեն
  assert.ok(g.integrity.units.some((u) => u.results['INT-R2']?.status === 'not_applicable'), 'INT-R2 not applicable');
});

test('golden-outage: rules using external data are «not evaluated», the others match the normal golden', () => {
  const normal = Object.fromEntries(DIRECTIONS.map((d) => [d, JSON.parse(readFileSync(`tests/spec/golden/${d}.json`, 'utf8'))]));
  const outage = Object.fromEntries(DIRECTIONS.map((d) => [d, JSON.parse(readFileSync(`tests/spec/golden-outage/${d}.json`, 'utf8'))]));
  assert.ok(JSON.stringify(outage).includes('"status":"not_evaluated"'));
  // միավորների կանոնները. «չի գնահատվել» չի նշանակում ռիսկ. մնացածը նույնն են, ինչ սովորական golden-ում
  const units = (g, d) => (d === 'parties' ? [...g.persons, ...g.reports] : g.units).flatMap((u) => (u.scopes ? u.scopes.map((s) => [`${u.code}/${s.key}`, s.results]) : [[u.code || u.id, u.results]]));
  for (const d of DIRECTIONS) {
    const n = new Map(units(normal[d], d));
    for (const [id, res] of units(outage[d], d)) for (const [rule, r] of Object.entries(res)) {
      if (r.status !== 'not_evaluated') assert.deepEqual(r, n.get(id)[rule], `${d} ${id} ${rule}`);
    }
  }
});
