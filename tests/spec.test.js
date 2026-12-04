import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parse, evaluate } from '../src/engine/expression.js';

/**
 * Լեզվից անկախ ընդունման թեստեր (tests/spec/expressions.json). այլ stack-ում նույն ֆայլը կարդացվում է նույն կերպ.
 * vars-ում չնշված փոփոխականին դիմելը սխալ է, error՝ syntax (SyntaxError) կամ type (TypeError)
 */
const spec = JSON.parse(readFileSync(new URL('./spec/expressions.json', import.meta.url), 'utf8'));

const run = ({ expr, vars = {} }) => {
  const resolve = (ns, name) => {
    const key = `${ns}.${name}`;
    if (!(key in vars)) throw new Error(`test: unexpected reference ${key}`);
    return vars[key];
  };
  return evaluate(parse(expr), { resolve }).value;
};

for (const c of spec.cases) {
  test(`spec [${c.group}] ${c.expr}${c.vars ? ` ${JSON.stringify(c.vars)}` : ''}`, () => {
    if (c.error) {
      const kind = { syntax: SyntaxError, type: TypeError }[c.error];
      assert.throws(() => run(c), (e) => e.constructor === kind, `expected ${c.error} error`);
      return;
    }
    const v = run(c);
    assert.ok(!Object.is(v, -0), 'no −0');
    assert.ok(!(typeof v === 'number' && !Number.isFinite(v)), 'no NaN/Infinity');
    assert.equal(v, c.value);
  });
}
