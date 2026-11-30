/**
 * Կանոնների կառուցիչի արտահայտությունների լեզու (COM-01, COM-04, COM-05, COM-07)։
 * Անվտանգ վերլուծիչ (eval չի օգտագործվում)։
 *
 * Փոփոխականների 4 տեսակ (SRS բաժին 3).
 *   doc.<անուն>     — փաստաթղթի դաշտ կամ ագրեգատ (օր.՝ doc.expense_monthly)
 *   ext.<անուն>     — արտաքին համակարգից ստացվող տվյալ (օր.՝ ext.pek_income_year)
 *   var.<անուն>     — համակարգային փոփոխական (օր.՝ var.cash_threshold)
 *   rule.<ID>       — այլ կանոնի արդյունք (1՝ աշխատել է, 0՝ ոչ), օր.՝ rule.GIF_R1 կամ rule.GIF-R1
 *   decl.<անուն>    — կապված անձի հայտարարագրերի տվյալ (օր.՝ decl.relatives՝ նախորդ տարիների հայտարարագրերի ազգականներ)
 * Ագրեգատներ (COM-04). sum(աղյուսակ.դաշտ), count(աղյուսակ), min(...), max(...), avg(...), abs(x)
 * Ցուցակներ. missing(A, B)՝ A-ի քանի տարր չկա B-ում, common(A, B)՝ A-ի քանի տարր կա B-ում. A-ն և B-ն՝ աղյուսակ.դաշտ կամ
 *   ցուցակ-փոփոխական (doc./decl./ext.). համեմատվում է անկախ բառերի հերթականությունից, մեծատառից, չակերտներից և կետադրությունից (sameText)։
 *   Ցուցակը կարելի է օգտագործել միայն այս ֆունկցիաներում (թվաբանության և համեմատման մեջ՝ սխալ)
 * Բանալի բառեր. keywords(var.<ցուցակ>, աղյուսակ.դաշտ, ...)՝ դաշտերի տեքստում գտնված բառերի քանակ (բառի մաս,
 *   առանց մեծատառ/փոքրատառ տարբերության). գտնված բառերը վերադարձվում են found-ում (բացատրության համար)
 *   «_amd» վերջավորությամբ դաշտը փոխարկվում է դրամի՝ տողի հետ պահված փոխարժեքով (DEC-11)։
 * Գործողություններ. + - * /  < <= > >= == !=  and/or/not (կամ ԵՎ/ԿԱՄ/ՈՉ), փակագծեր։
 * Դատարկ արժեք (null). մեծ/փոքր համեմատությունը (< <= > >=) կեղծ է՝ անկախ կողմից (COM-04)։
 * Օրինակ (COM-04). doc.cash_end + 12 * ext.pek_income_year < var.cash_threshold
 */

/** Կանոնը կիրառելի չէ տվյալ միավորի նկատմամբ (օր.՝ ընտանիքի անդամի առանձին հայտարարագիր) */
export class NotApplicable extends Error {
  constructor(reason) {
    super(reason);
    this.reason = reason;
  }
}

export class NotEvaluated extends Error {
  constructor(reason, extra = {}) {
    super(reason);
    this.reason = reason;
    Object.assign(this, extra);
  }
}

const KEYWORDS = { and: 'and', or: 'or', not: 'not', 'ԵՎ': 'and', 'ԿԱՄ': 'or', 'ՈՉ': 'not', true: 'true', false: 'false' };

export function tokenize(src) {
  const tokens = [];
  let i = 0;
  while (i < src.length) {
    const c = src[i];
    if (/\s/.test(c)) { i++; continue; }
    if (/[0-9]/.test(c)) {
      let j = i;
      while (j < src.length && /[0-9_.]/.test(src[j])) j++;
      tokens.push({ t: 'num', v: Number(src.slice(i, j).replace(/_/g, '')), pos: i });
      i = j;
      continue;
    }
    if (/[A-Za-z_Ա-և]/.test(c)) {
      let j = i;
      while (j < src.length && /[A-Za-z0-9_.\-Ա-և]/.test(src[j])) {
        // «-»-ը թույլատրվում է միայն կանոնի ID-ում (rule.GIF-R1)
        if (src[j] === '-' && !/^rule\./.test(src.slice(i, j))) break;
        j++;
      }
      const word = src.slice(i, j);
      if (KEYWORDS[word]) tokens.push({ t: 'kw', v: KEYWORDS[word], pos: i });
      else tokens.push({ t: 'id', v: word, pos: i });
      i = j;
      continue;
    }
    const two = src.slice(i, i + 2);
    if (['<=', '>=', '==', '!=', '&&', '||'].includes(two)) {
      tokens.push(two === '&&' ? { t: 'kw', v: 'and', pos: i } : two === '||' ? { t: 'kw', v: 'or', pos: i } : { t: 'op', v: two, pos: i });
      i += 2;
      continue;
    }
    if ('+-*/()<>,!'.includes(c)) {
      tokens.push(c === '!' ? { t: 'kw', v: 'not', pos: i } : { t: 'op', v: c, pos: i });
      i++;
      continue;
    }
    throw new SyntaxError(`Անծանոթ նշան «${c}» (դիրք ${i + 1})`);
  }
  return tokens;
}

export function parse(src) {
  const tokens = tokenize(src);
  let p = 0;
  const peek = () => tokens[p];
  const eat = (t, v) => {
    const tok = tokens[p];
    if (!tok || tok.t !== t || (v !== undefined && tok.v !== v)) throw new SyntaxError(`Սպասվում էր «${v ?? t}»${tok ? `, ստացվել է «${tok.v}»` : ' (արտահայտությունը ավարտվեց)'}`);
    p++;
    return tok;
  };
  const isOp = (v) => peek() && peek().t === 'op' && peek().v === v;
  const isKw = (v) => peek() && peek().t === 'kw' && peek().v === v;

  function orE() { let l = andE(); while (isKw('or')) { p++; l = { k: 'bin', op: 'or', l, r: andE() }; } return l; }
  function andE() { let l = notE(); while (isKw('and')) { p++; l = { k: 'bin', op: 'and', l, r: notE() }; } return l; }
  function notE() { if (isKw('not')) { p++; return { k: 'not', e: notE() }; } return cmpE(); }
  function cmpE() {
    const l = addE();
    const t = peek();
    if (t && t.t === 'op' && ['<', '<=', '>', '>=', '==', '!='].includes(t.v)) { p++; return { k: 'bin', op: t.v, l, r: addE() }; }
    return l;
  }
  function addE() { let l = mulE(); while (isOp('+') || isOp('-')) { const op = tokens[p++].v; l = { k: 'bin', op, l, r: mulE() }; } return l; }
  function mulE() { let l = unE(); while (isOp('*') || isOp('/')) { const op = tokens[p++].v; l = { k: 'bin', op, l, r: unE() }; } return l; }
  function unE() { if (isOp('-')) { p++; return { k: 'neg', e: unE() }; } return prim(); }
  function prim() {
    const t = peek();
    if (!t) throw new SyntaxError('Արտահայտությունը թերի է');
    if (t.t === 'num') { p++; return { k: 'num', v: t.v }; }
    if (t.t === 'kw' && (t.v === 'true' || t.v === 'false')) { p++; return { k: 'num', v: t.v === 'true' ? 1 : 0 }; }
    if (isOp('(')) { p++; const e = orE(); eat('op', ')'); return e; }
    if (t.t === 'id') {
      p++;
      if (isOp('(')) {
        p++;
        const args = [];
        if (!isOp(')')) { args.push(argE()); while (isOp(',')) { p++; args.push(argE()); } }
        eat('op', ')');
        const fn = t.v.toLowerCase();
        if (!['sum', 'count', 'min', 'max', 'avg', 'abs', 'keywords', 'missing', 'common'].includes(fn)) throw new SyntaxError(`Անծանոթ ֆունկցիա «${t.v}»`);
        return { k: 'call', fn, args };
      }
      const [ns, ...rest] = t.v.split('.');
      if (!['doc', 'ext', 'var', 'rule', 'decl'].includes(ns) || !rest.length) throw new SyntaxError(`«${t.v}». փոփոխականը պետք է սկսվի doc., ext., var., decl. կամ rule.`);
      return { k: 'ref', ns, name: rest.join('.'), raw: t.v };
    }
    throw new SyntaxError(`Անսպասելի «${t.v}»`);
  }
  // ագրեգատի արգումենտ. աղյուսակ.դաշտ կամ աղյուսակ (count-ի համար) կամ արտահայտություն (abs)։
  // Աղյուսակը՝ EPD անունով (de_...) կամ կարճ տերմինով (cash, bank_accounts, ...՝ metrics.TABLE_ALIASES)
  function argE() {
    const t = peek();
    if (t && t.t === 'id' && (/^de_/.test(t.v) || /^[a-z][a-z0-9_]*(\.[a-z0-9_]+)?$/.test(t.v)) && !/^(doc|ext|var|rule|decl)\./.test(t.v)) { p++; const [table, ...f] = t.v.split('.'); return { k: 'col', table, field: f.join('.') || null }; }
    return orE();
  }

  const ast = orE();
  if (p < tokens.length) throw new SyntaxError(`Ավելորդ «${tokens[p].v}» (դիրք ${tokens[p].pos + 1})`);
  return ast;
}

/** Հավաքում է արտահայտության կախվածությունները (կանոններ, արտաքին տվյալներ, փոփոխականներ) */
export function dependencies(ast) {
  const deps = { rule: new Set(), ext: new Set(), var: new Set(), doc: new Set(), decl: new Set(), tables: new Set() };
  (function walk(n) {
    if (!n) return;
    if (n.k === 'ref') deps[n.ns].add(normalizeRuleRef(n.ns, n.name));
    if (n.k === 'col') deps.tables.add(n.table);
    for (const key of ['l', 'r', 'e']) walk(n[key]);
    (n.args || []).forEach(walk);
  })(ast);
  return deps;
}

export const normalizeRuleRef = (ns, name) => (ns === 'rule' ? name.replace(/_/g, '-') : name);

/**
 * Գնահատում։ resolver({ns, name}) → թիվ/բուլյան; table(name) → տողերի զանգված։
 * Վերադարձնում է { value, trace, checks }. trace-ում՝ յուրաքանչյուր օգտագործված փոփոխականի արժեքը (COM-19),
 * checks-ում՝ ստուգված պայմանները (համեմատման հանգույց → { l, r, result }, ԵՎ/ԿԱՄ/ՈՉ-ի այլ օպերանդ → { value, result }).
 * ԵՎ/ԿԱՄ-ը հաշվարկվում է կարճ ճանապարհով. չստուգված պայմանները checks-ում չկան
 */
export const COMPARISON_OPS = new Set(['<', '<=', '>', '>=', '==', '!=']);
export const isLogical = (n) => n.k === 'not' || (n.k === 'bin' && (n.op === 'and' || n.op === 'or'));
export function evaluate(ast, { resolve, table }) {
  const trace = new Map();
  const checks = new Map();
  const found = []; // keywords(). [{ keyword, table, field, text }]
  const lists = []; // missing()/common(). [{ fn, args: [A, B], items }]՝ բացակայող կամ համընկնող տարրերը
  const num = (v) => (typeof v === 'boolean' ? (v ? 1 : 0) : v);
  // ԵՎ/ԿԱՄ/ՈՉ-ի օպերանդ, որը համեմատում չէ (օր.՝ rule.X կամ doc.flag)
  const operand = (n) => {
    const v = ev(n);
    if (!isLogical(n) && !(n.k === 'bin' && COMPARISON_OPS.has(n.op))) checks.set(n, { value: num(v), result: truthy(v) });
    return v;
  };
  function ev(n) {
    switch (n.k) {
      case 'num': return n.v;
      case 'ref': {
        const v = resolve(n.ns, normalizeRuleRef(n.ns, n.name));
        trace.set(n.raw, v);
        return v;
      }
      case 'neg': return -num(ev(n.e));
      case 'not': return !truthy(operand(n.e));
      case 'call': {
        if (n.fn === 'abs') return Math.abs(num(ev(n.args[0])));
        if (n.fn === 'missing' || n.fn === 'common') {
          if (n.args.length !== 2) throw new SyntaxError(`${n.fn}()-ը ընդունում է երկու ցուցակ՝ ${n.fn}(A, B)`);
          const [a, b] = n.args.map(listOf);
          const items = a.filter((x) => (n.fn === 'common') === b.some((y) => sameText(x, y)));
          lists.push({ fn: n.fn, args: n.args, items });
          trace.set(`${n.fn}(${n.args.map(argKey).join(', ')})`, items.length);
          return items.length;
        }
        if (n.fn === 'keywords') {
          const [list, ...cols] = n.args;
          if (!list || list.k !== 'ref' || list.ns !== 'var') throw new SyntaxError('keywords()-ի առաջին արգումենտը բանալի բառերի ցուցակ է (var.…)');
          if (!cols.length || cols.some((c) => c.k !== 'col' || !c.field)) throw new SyntaxError('keywords()-ում նշեք աղյուսակի դաշտերը՝ աղյուսակ.դաշտ');
          const words = resolve('var', list.name);
          if (!Array.isArray(words)) throw new SyntaxError(`${list.raw}-ը բանալի բառերի ցուցակ չէ`);
          trace.set(list.raw, words);
          let count = 0;
          for (const c of cols) for (const row of table(c.table)) {
            const text = row[c.field];
            if (!text) continue;
            const low = String(text).toLocaleLowerCase('hy');
            for (const w of words) if (w && low.includes(String(w).toLocaleLowerCase('hy'))) { count++; found.push({ keyword: w, table: c.table, field: c.field, text }); }
          }
          trace.set(`keywords(${[list.raw, ...cols.map((c) => `${c.table}.${c.field}`)].join(', ')})`, count);
          return count;
        }
        const col = n.args[0];
        if (!col || col.k !== 'col') throw new SyntaxError(`${n.fn}()-ի արգումենտը պետք է լինի EPD աղյուսակ (de_...)`);
        const rows = table(col.table);
        if (n.fn === 'count') { trace.set(`count(${col.table})`, rows.length); return rows.length; }
        if (!col.field) throw new SyntaxError(`${n.fn}()-ի համար նշեք դաշտը՝ ${col.table}.դաշտ`);
        const vals = rows.map((r) => fieldValue(r, col.field)).filter((v) => typeof v === 'number' && !Number.isNaN(v));
        let out;
        if (n.fn === 'sum') out = vals.reduce((a, b) => a + b, 0);
        else if (n.fn === 'avg') out = vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : 0;
        else if (n.fn === 'min') out = vals.length ? Math.min(...vals) : 0;
        else out = vals.length ? Math.max(...vals) : 0;
        trace.set(`${n.fn}(${col.table}.${col.field})`, out);
        return out;
      }
      case 'bin': {
        if (n.op === 'and') return truthy(operand(n.l)) && truthy(operand(n.r));
        if (n.op === 'or') return truthy(operand(n.l)) || truthy(operand(n.r));
        const a = num(ev(n.l));
        const b = num(ev(n.r));
        if (Array.isArray(a) || Array.isArray(b)) throw new SyntaxError('Ցուցակը կարելի է օգտագործել միայն missing()/common() ֆունկցիաներում');
        switch (n.op) {
          case '+': return a + b;
          case '-': return a - b;
          case '*': return a * b;
          case '/': if (b === 0) throw new NotEvaluated('Բաժանում զրոյի վրա'); return a / b;
          default: {
            // դատարկ արժեքի (null) հետ մեծ/փոքր համեմատությունը կեղծ է՝ անկախ կողմից (JS-ում 5 > null ճշմարիտ է)
            const empty = a === null || a === undefined || b === null || b === undefined;
            const result = empty && ['<', '<=', '>', '>='].includes(n.op) ? false : { '<': a < b, '<=': a <= b, '>': a > b, '>=': a >= b, '==': a === b, '!=': a !== b }[n.op];
            if (result === undefined) throw new SyntaxError(n.op);
            checks.set(n, { l: a, r: b, result });
            return result;
          }
        }
      }
      default: throw new SyntaxError('Անծանոթ հանգույց');
    }
  }
  // ցուցակի արգումենտ. աղյուսակ.դաշտ (փաստաթղթի տողերի արժեքները) կամ ցուցակ-փոփոխական
  function listOf(arg) {
    if (arg.k === 'col') {
      if (!arg.field) throw new SyntaxError(`Նշեք դաշտը՝ ${arg.table}.դաշտ`);
      const v = table(arg.table).map((r) => r[arg.field]).filter((x) => x !== null && x !== undefined && x !== '');
      trace.set(argKey(arg), v);
      return v;
    }
    const v = ev(arg);
    if (!Array.isArray(v)) throw new SyntaxError(`«${argKey(arg)}»-ը ցուցակ չէ`);
    return v;
  }
  const value = ev(ast);
  return { value, trace, checks, found, lists };
}

const argKey = (a) => (a.k === 'col' ? (a.field ? `${a.table}.${a.field}` : a.table) : a.k === 'ref' ? a.raw : '…');
const normTokens = (x) => String(x ?? '').toLocaleLowerCase('hy').replace(/[«»"'“”„]/g, '').replace(/[()[\]{},.;:!?՝՜՞։—–\-/\\]/g, ' ').replace(/\s+/g, ' ').trim().split(' ').filter(Boolean).sort().join(' ');
/**
 * Տեքստերի համադրում ցուցակներում. անկախ բառերի հերթականությունից, մեծատառից, չակերտներից, կետադրությունից (փակագծեր,
 * ստորակետ, կետ, գծիկներ և այլն) և ավելորդ բացատներից. բառերը պետք է համընկնեն ամբողջությամբ
 */
export const sameText = (a, b) => { const x = normTokens(a); return !!x && x === normTokens(b); };

export const truthy = (v) => (typeof v === 'number' ? v !== 0 && !Number.isNaN(v) : !!v);

/**
 * Տողի դաշտի արժեք. «<money>_amd» դաշտը (եթե սյունակը չկա) հաշվարկվում է EPD-ի money սյուներից.
 * <money>_amount × <money>_ratetodefault (DEC-11)
 */
export function fieldValue(row, field) {
  if (field in row) return typeof row[field] === 'boolean' ? (row[field] ? 1 : 0) : row[field];
  if (field.endsWith('_amd')) {
    const base = field.slice(0, -4);
    const a = row[`${base}_amount`];
    if (typeof a === 'number') return a * (row[`${base}_ratetodefault`] ?? 1);
  }
  return undefined;
}
