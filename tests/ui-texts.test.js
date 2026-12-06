import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

/**
 * Ինտերֆեյսի տեքստերում (պիտակներ, նշումներ, հաղորդագրություններ, կանոնների նկարագրություններ) SRS-ի ID-ներ չկան
 * (օր.՝ «(COM-02)», «Q-55»). թույլատրված են կանոնների կոդերը (DEC-R2, INT-R5b). մեկնաբանություններում ID-ները թույլատրված են
 */
const files = (dir) => readdirSync(dir).flatMap((f) => {
  const p = join(dir, f);
  return statSync(p).isDirectory() ? files(p) : /\.(js|jsx)$/.test(f) ? [p] : [];
});

test('UI texts contain no SRS requirement IDs (rule codes are allowed)', () => {
  const ID = /\b(COM|DEC|PAR|GIF|INT|NFR|EPD|EXT|Q)-\d+\b/;
  const hits = [];
  for (const f of files('src')) {
    readFileSync(f, 'utf8').split(/\r?\n/).forEach((line, i) => {
      if (/^\s*(\/\/|\*|\/\*)/.test(line)) return; // մեկնաբանություն
      if (/^\s*(srs|requirements):/.test(line)) return; // կոդի կապը SRS-ի հետ (չի ցուցադրվում)
      if (/\\\(Q-\d+/.test(line)) return; // նախորդ տարբերակի նկարագրության ճանաչում (regex)
      const code = line.replace(/\s\/\/\s.*$/, '').replace(/\/\*.*?\*\//g, '');
      if (ID.test(code)) hits.push(`${f}:${i + 1}: ${code.trim().slice(0, 120)}`);
    });
  }
  assert.deepEqual(hits, []);
});

test('rules saved by an earlier version lose SRS IDs in title and description on load', async () => {
  const { migrateState } = await import('../src/engine/store.js');
  const st = migrateState({ customRules: [{ id: 'GIF-R7', kind: 'expression', direction: 'gifts', title: 'Փոխկապակցված նվիրատու (Q-41)', description: 'Ինչպես DEC-R2-ում. նվիրատուի ՀԾՀ չկա (EPD-08, Q-41)', expression: '0 > 1' }] });
  const r = st.customRules.find((x) => x.id === 'GIF-R7');
  assert.equal(r.title, 'Փոխկապակցված նվիրատու');
  assert.equal(r.description, 'Ինչպես DEC-R2-ում. նվիրատուի ՀԾՀ չկա');
});
