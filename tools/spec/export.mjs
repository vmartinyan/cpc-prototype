/** Գրում է spec ֆայլերը (tools/spec/build.mjs). գործարկում՝ npm run spec:export */
import { mkdirSync, writeFileSync, readdirSync, rmSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { buildSpec } from './build.mjs';

const files = buildSpec();
// գեներացվող թղթապանակները մաքրվում են (ջնջված աղյուսակներ և ծառայություններ)
for (const dir of ['tests/spec/rules', 'tests/spec/golden', 'tests/spec/golden-outage', 'tests/spec/epd', 'tests/spec/external']) {
  if (existsSync(dir)) for (const f of readdirSync(dir)) rmSync(join(dir, f));
}
for (const [path, content] of Object.entries(files)) {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, content);
}
console.log(`${Object.keys(files).length} ֆայլ`);
