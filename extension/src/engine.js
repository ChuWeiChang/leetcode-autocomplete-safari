// Turns (language, source text, cursor offset) into a list of completions.
// Knows nothing about the editor or the page.
//
// The source is usually mid-edit and often doesn't parse, so this works on a
// token stream and looks for patterns instead of building a syntax tree. When a
// type can't be worked out, it offers members of the common types instead.
(function () {
  'use strict';

  const ns = globalThis.__lcAutocomplete;

  // Stands in for the word being typed, so that word never counts as a name in
  // the file and `foo.` doesn't run into the next line.
  const CURSOR = '__lc_cursor__';
  const NONE = -1;

  // ---------------------------------------------------------------- Scanning

  /**
   * Blanks out comments and string contents, keeping every offset the same.
   * `open` says what the end of the text is inside of, if anything.
   */
  function mask(text, lang) {
    const out = text.split('');
    const blank = (from, to) => {
      for (let k = from; k < to; k++) if (out[k] !== '\n') out[k] = ' ';
    };
    let i = 0;
    while (i < text.length) {
      const line = lang.line.find((p) => text.startsWith(p, i));
      if (line) {
        let end = text.indexOf('\n', i);
        if (end < 0) return { code: (blank(i, text.length), out.join('')), open: 'comment' };
        blank(i, end);
        i = end;
        continue;
      }
      if (lang.block && text.startsWith(lang.block[0], i)) {
        const close = text.indexOf(lang.block[1], i + 2);
        const end = close < 0 ? text.length : close + 2;
        blank(i, end);
        if (close < 0) return { code: out.join(''), open: 'comment' };
        i = end;
        continue;
      }
      const quote = text[i];
      if (lang.quotes.includes(quote)) {
        const fence = lang.triple && text.startsWith(quote.repeat(3), i) ? quote.repeat(3) : quote;
        const multiline = fence.length === 3 || quote === '`';
        let j = i + fence.length;
        while (j < text.length && !text.startsWith(fence, j) && (multiline || text[j] !== '\n')) {
          j += text[j] === '\\' ? 2 : 1;
        }
        if (j >= text.length) {
          blank(i + fence.length, text.length);
          return { code: out.join(''), open: 'string' };
        }
        const closed = text.startsWith(fence, j);
        // Python forward references such as List['Node'] are types, not text.
        const isForwardRef = lang.triple && closed && /^[A-Z]\w*$/.test(text.slice(i + 1, j))
          && /(?:[:[,]|->)\s*$/.test(text.slice(0, i));
        if (isForwardRef) out[i] = out[j] = ' ';
        else blank(i + fence.length, j);
        i = closed ? j + fence.length : j;
        continue;
      }
      i++;
    }
    return { code: out.join(''), open: null };
  }

  const TOKEN = /[A-Za-z_$][\w$]*|\d[\w.]*|"[^"]*"|'[^']*'|`[^`]*`|\.\.\.|->|=>|::|\?\.|:=|&&|\|\||\?\?|[=!<>]==?|[-+*/%&|^]=|\S/g;
  const CLOSERS = { ')': '(', ']': '[', '}': '{' };

  /** Adds bracket structure: `match` pairs brackets, `parent` is the innermost open one. */
  function tokenize(code, newlines) {
    const T = [];
    const stack = [];
    let last = 0;
    for (const m of code.matchAll(TOKEN)) {
      const t = m[0];
      const s = m.index;
      const gap = newlines && code.slice(last, s);
      if (gap && gap.includes('\n')) {
        // An unclosed bracket shouldn't swallow the rest of the file.
        if (/^(?:def|class|return|while)$/.test(t)) stack.length = 0;
        if (!stack.length) T.push({ t: '\n', k: 'nl', s, e: s, parent: NONE, match: undefined });
      }
      last = s + t.length;
      const k = /^[A-Za-z_$]/.test(t) ? 'id' : /^\d/.test(t) ? 'num' : /^(["'`]).*\1$/s.test(t) && t.length > 1 ? 'str' : 'p';
      const tok = { t, k, s, e: last, parent: stack.length ? stack[stack.length - 1] : NONE, match: undefined };
      const index = T.push(tok) - 1;
      if (t === '(' || t === '[' || t === '{') {
        stack.push(index);
      } else if (CLOSERS[t]) {
        const at = stack.findLastIndex((o) => T[o].t === CLOSERS[t]);
        if (at >= 0) {
          const open = stack[at];
          stack.length = at;
          T[open].match = index;
          tok.match = open;
          tok.parent = T[open].parent;
        }
      }
    }
    return T;
  }

  // ------------------------------------------------------------------- Types
  // A type is { n: name, a: [argument types], ptr?, static? }; null is unknown.

  const mk = (n, ...a) => ({ n, a });
  const QUALIFIERS = new Set(['const', 'constexpr', 'final', 'static', 'mutable', 'volatile', 'inline', 'readonly']);
  const NUMERIC_WORDS = new Set(['unsigned', 'signed', 'long', 'int', 'short', 'char', 'double']);
  const NULLS = new Set(['None', 'null', 'undefined', 'nullptr', 'void']);

  /**
   * Reads a type starting at token i; returns { type, next } or null.
   * style.known(name) decides which names may start a type.
   */
  function readType(T, i, style) {
    while (T[i] && QUALIFIERS.has(T[i].t)) i++;
    if (T[i]?.t === 'std' && T[i + 1]?.t === '::') i += 2;
    const head = T[i];
    if (!head) return null;

    let type;
    if (head.t === '[' && style.tupleLiteral) {
      const list = readTypeList(T, i + 1, ']', style);
      if (!list) return null;
      type = { n: style.tupleLiteral, a: list.types };
      i = list.next;
    } else {
      if (head.k !== 'id' || !style.known(head.t)) return null;
      let name = head.t;
      i++;
      if (NUMERIC_WORDS.has(name)) {
        const parts = [name];
        while (T[i] && NUMERIC_WORDS.has(T[i].t)) parts.push(T[i++].t);
        name = ['double', 'char', 'long', 'short'].find((w) => parts.includes(w)) || 'int';
      }
      while (T[i]?.t === '.' && T[i + 1]?.k === 'id' && style.dotted?.test(T[i + 1].t)) {
        name = T[i + 1].t;
        i += 2;
      }
      type = mk(name);
      const open = T[i]?.t;
      if (open === '<' || (open === '[' && style.squareArgs && T[i + 1]?.t !== ']')) {
        if (name === 'function' && open === '<') {
          // function<int(int, int)>: only the fact that it's callable matters.
          let depth = 0;
          do {
            if (T[i].t === '<') depth++;
            if (T[i].t === '>') depth--;
            i++;
          } while (T[i] && depth > 0);
        } else {
          const list = readTypeList(T, i + 1, open === '<' ? '>' : ']', style);
          if (!list) return null;
          type.a = list.types;
          i = list.next;
        }
      }
      if (T[i]?.t === '::' && /iterator$/.test(T[i + 1]?.t)) {
        type = mk('iterator', type.a.length === 2 ? mk('pair', ...type.a) : type.a[0] || null);
        i += 2;
      }
    }

    for (; T[i]; i++) {
      const t = T[i].t;
      if (t === '*' && style.pointers) type = { ...type, ptr: true };
      else if (style.pointers && (t === '&' || t === '&&' || t === 'const')) continue;
      else if (t === '[' && T[i + 1]?.t === ']') { type = mk('[]', type); i++; }
      else if (t === '...' && style.varargs) type = mk('[]', type);
      else break;
    }
    if (T[i]?.t === '|' && style.unions) {
      const rest = readType(T, i + 1, style);
      if (rest) return { type: NULLS.has(type.n) ? rest.type : type, next: rest.next };
    }
    return { type, next: i };
  }

  function readTypeList(T, i, close, style) {
    const types = [];
    while (T[i] && T[i].t !== close) {
      if (T[i].t === ',') { i++; continue; }
      if (T[i].t === '?') { // Java wildcards
        i++;
        if (T[i]?.t === 'extends' || T[i]?.t === 'super') i++;
        else types.push(null);
        continue;
      }
      if (T[i].k === 'num' || T[i].t === '...') { i++; continue; }
      const item = readType(T, i, style);
      if (!item) return null;
      types.push(item.type);
      i = item.next;
      // Skips what's left of arguments such as greater<int>().
      if (T[i]?.t === '(' && T[i].match !== undefined) i = T[i].match + 1;
      if (T[i] && T[i].t !== ',' && T[i].t !== close) return null;
    }
    return T[i] ? { types, next: i + 1 } : null;
  }

  function substitute(type, env) {
    if (!type) return null;
    if (type.n in env) {
      const value = env[type.n];
      return value && type.ptr ? { ...value, ptr: true } : value;
    }
    return type.a.length ? { ...type, a: type.a.map((x) => substitute(x, env)) } : type;
  }

  // -------------------------------------------------------- Compiling the data

  const DATA_STYLE = { known: () => true, pointers: true };

  function parseDataType(source) {
    if (!source) return null;
    // *1 (element type of argument 1) becomes a plain name, $e1.
    const read = readType(tokenize(source.replace(/\*(\d)/g, '$$e$1')), 0, DATA_STYLE);
    return read && read.type;
  }

  function parseMembers(source, fix) {
    const members = new Map();
    for (const part of source.split(/;\s*/)) {
      const m = part.trim().match(/^(\w+)(?:\(([^)]*)\))?(?:\s+(.+))?$/);
      if (m) members.set(m[1], { name: m[1], args: m[2] ?? null, type: fix(parseDataType(m[3])) });
    }
    return members;
  }

  function parseTypes(source, fix) {
    const types = new Map();
    for (const block of (source || '').split(/^@/m).slice(1)) {
      const [, name, params, rest, body] = block.match(/^(\w+)(?:<([^>]*)>)?(.*)\n?([\s\S]*)$/);
      types.set(name, {
        params: params ? params.split(',') : [],
        index: fix(parseDataType(rest.match(/index=(\S+)/)?.[1])),
        iter: fix(parseDataType(rest.match(/iter=(\S+)/)?.[1])),
        members: parseMembers(body, fix),
      });
    }
    return types;
  }

  const compiled = new Map();

  function compile(lang) {
    let c = compiled.get(lang);
    if (!c) {
      const fix = (type) => normalize(type, lang);
      c = {
        types: parseTypes(lang.types, fix),
        statics: parseTypes(lang.statics, fix),
        globals: parseMembers(lang.globals || '', fix),
        keywords: new Set(lang.keywords),
        primitives: new Set(lang.primitives),
      };
      compiled.set(lang, c);
    }
    return c;
  }

  /** Maps spellings of the same type onto the one used in the data. */
  function normalize(type, lang) {
    if (!type) return null;
    const a = type.a.map((x) => normalize(x, lang));
    if (lang.family === 'python') {
      if (type.n === 'Optional') return a[0] || null;
      if (type.n === 'Union') return a.find(Boolean) || null;
    }
    if (NULLS.has(type.n) && lang.family !== 'c') return null;
    if (type.n === '[]') return { ...type, n: lang.array, a };
    return { ...type, n: (Object.hasOwn(lang.aliases || {}, type.n) && lang.aliases[type.n]) || type.n, a };
  }

  function show(type, lang) {
    if (!type) return '';
    const star = type.ptr ? '*' : '';
    if (lang.array !== 'list' && (type.n === lang.array) && type.a[0]) return `${show(type.a[0], lang)}[]`;
    if (!type.a.some(Boolean)) return type.n + star;
    const args = type.a.map((x) => show(x, lang) || '?').join(', ');
    return (lang.family === 'python' ? `${type.n}[${args}]` : `${type.n}<${args}>`) + star;
  }

  // ---------------------------------------------------------------- Analysis

  const COMPARISONS = new Set(['==', '!=', '===', '!==', '<=', '>=', '<', '>', 'in', 'is', 'instanceof']);
  // Python's `x for ...` and `x if ...` end the part that decides the type.
  const EXPR_END = new Set([';', ',', 'for', 'if', 'else']);
  const PAIRS = new Set(['tuple', 'pair', 'Pair', 'Entry']);
  const WRAPPERS = new Set(['iterator', 'unique_ptr', 'shared_ptr']);
  const ACCESS = new Set(['.', '?.', '::']);
  const ACCESS_WITH_ARROW = new Set([...ACCESS, '->']); // elsewhere "->" is a lambda or a return type

  /** What one file declares, and the types of expressions in it. */
  class Analysis {
    constructor(lang, code) {
      this.lang = lang;
      this.data = compile(lang);
      this.access = lang.arrows ? ACCESS_WITH_ARROW : ACCESS;
      this.code = code;
      this.T = tokenize(code, lang.family === 'python');
      this.decls = [];
      this.byName = new Map();
      this.classes = new Map();
      this.typeNames = new Set();
      this.typeAliases = new Map();
      this.namingSomething = false; // the cursor is on a new name being declared
    }

    declare(decl) {
      if (decl.name === CURSOR) {
        this.namingSomething = true;
        return;
      }
      this.decls.push(decl);
      if (!this.byName.has(decl.name)) this.byName.set(decl.name, []);
      this.byName.get(decl.name).push(decl);
      if (decl.owner) decl.owner.members.set(decl.name, decl);
    }

    /** `init` is a function, so a type is only worked out if something needs it. */
    variable(index, init, owner = null) {
      const tok = this.T[index];
      this.declare({ name: tok.t, pos: tok.s, kind: 'var', args: null, init, owner });
    }

    typeOf(decl) {
      if (decl.type !== undefined) return decl.type;
      decl.type = null; // also what a self-referential declaration sees
      decl.type = normalize(decl.init?.() || null, this.lang);
      return decl.type;
    }

    /** The nearest earlier declaration wins; later ones cover class fields. */
    lookup(name, pos, kind) {
      const all = (this.byName.get(name) || []).filter((d) => d.kind === kind);
      const earlier = all.filter((d) => d.pos < pos).reverse();
      const later = all.filter((d) => d.pos >= pos);
      for (const d of [...earlier, ...later]) {
        const type = this.typeOf(d);
        if (type) return type;
      }
      return null;
    }

    classAt(pos) {
      let best = null;
      for (const c of this.classes.values()) {
        if (c.start < pos && pos <= c.end && (!best || c.start > best.start)) best = c;
      }
      return best;
    }

    addClass(name, start, end, extra) {
      const cls = { name, start, end, members: new Map(), ...extra };
      if (name !== CURSOR) this.classes.set(name, cls);
      return cls;
    }

    // -- using types

    env(type) {
      const env = { $SELF: type };
      (this.data.types.get(type.n)?.params || []).forEach((p, i) => { env[p] = type.a[i] || null; });
      return env;
    }

    elementOf(type) {
      if (!type) return null;
      if (PAIRS.has(type.n)) return type.a[0] || null;
      const def = this.data.types.get(type.n);
      return def?.iter ? substitute(def.iter, this.env(type)) : null;
    }

    /** Type of the k-th name in `a, b = value`. */
    partOf(type, k) {
      if (type && PAIRS.has(type.n)) return type.a.length === 1 ? type.a[0] : type.a[k] || null;
      return this.elementOf(type);
    }

    deref(type) {
      if (!type) return null;
      if (type.ptr) return { ...type, ptr: false };
      return WRAPPERS.has(type.n) ? type.a[0] || null : type;
    }

    membersOf(type) {
      if (!type) return null;
      const own = this.classes.get(type.n)?.members;
      if (own) return own;
      const source = type.static ? this.data.statics : this.data.types;
      return source.get(type.n)?.members || null;
    }

    // -- expressions

    args(open) {
      const { T } = this;
      const close = T[open].match ?? T.length;
      const starts = [];
      for (let i = open + 1; i < close; i++) {
        if (T[i].parent === open && (i === open + 1 || T[i - 1].t === ',')) starts.push(i);
      }
      return starts;
    }

    /** Finds a top-level token between `from` and the end of that expression. */
    findInExpr(from, wanted) {
      const { T } = this;
      const parent = T[from]?.parent;
      for (let i = from; i < T.length; i++) {
        if (T[i].parent !== parent) continue;
        if (wanted.has(T[i].t)) return i;
        if (T[i].k === 'nl' || EXPR_END.has(T[i].t) || (CLOSERS[T[i].t] && T[i].match === parent)) break;
        if (T[i].match > i) i = T[i].match;
      }
      return NONE;
    }

    exprType(i) {
      const { T, lang } = this;
      if (!T[i]) return null;
      const { type, next } = this.postfix(i);
      if (lang.family !== 'python') {
        const ternary = this.findInExpr(next, new Set(['?']));
        if (ternary !== NONE && T[ternary].parent === T[i].parent) return this.exprType(ternary + 1);
      }
      const after = T[next];
      if (after && after.parent === T[i].parent) {
        if (this.findInExpr(next, COMPARISONS) !== NONE) return mk('bool');
        if (lang.family === 'python' && after.t === '/' && T[next + 1]?.t !== '/') return mk('float');
      }
      return type;
    }

    /** Reads `primary(.member | [index] | (call))*`, going no further than token `stop`. */
    postfix(i, stop = this.T.length) {
      const { T } = this;
      let { type, next } = this.primary(i);
      while (T[next] && next < stop) {
        const t = T[next].t;
        if (this.access.has(t) && T[next + 1]?.k === 'id') {
          if (t === '->') type = this.deref(type);
          const member = this.membersOf(type)?.get(T[next + 1].t);
          const called = T[next + 2]?.t === '(';
          type = called ? this.callType(member, type, next + 2) : this.memberType(member, type);
          next = called ? (T[next + 2].match ?? T.length) + 1 : next + 2;
        } else if (t === '[') {
          type = this.indexType(type, next);
          next = (T[next].match ?? T.length) + 1;
        } else if (t === '(') {
          type = null;
          next = (T[next].match ?? T.length) + 1;
        } else if (t === '!' && T[next + 1]?.t === '.') {
          next++; // TypeScript's non-null assertion
        } else break;
      }
      return { type, next };
    }

    memberType(member, owner) {
      if (!member) return null;
      return member.kind ? this.typeOf(member) : substitute(member.type, this.env(owner));
    }

    callType(member, owner, open) {
      if (!member) return null;
      if (member.kind) return this.typeOf(member);
      const args = this.args(open);
      if (member.name === 'map' && this.lang.family === 'js') return mk('Array', this.arrowResult(args[0]));
      if (owner?.static && owner.n === 'Array' && member.name === 'from' && args[1]) {
        return mk('Array', this.arrowResult(args[1]));
      }
      const env = owner ? this.env(owner) : {};
      args.forEach((start, k) => {
        Object.defineProperty(env, `$${k + 1}`, { enumerable: true, get: () => this.exprType(start) });
        Object.defineProperty(env, `$e${k + 1}`, { enumerable: true, get: () => this.elementOf(this.exprType(start)) });
      });
      const type = substitute(member.type, env);
      return type && /^\$/.test(type.n) ? null : type;
    }

    arrowResult(start) {
      if (start === undefined) return null;
      const arrow = this.findInExpr(start, new Set(['=>']));
      return arrow === NONE || this.T[arrow + 1]?.t === '{' ? null : this.exprType(arrow + 1);
    }

    indexType(type, open) {
      const { T } = this;
      if (!type) return null;
      const isSlice = this.lang.family === 'python' && this.findInExpr(open + 1, new Set([':'])) !== NONE;
      if (isSlice) return type;
      if (PAIRS.has(type.n)) {
        return T[open + 1]?.k === 'num' ? this.partOf(type, Number(T[open + 1].t)) : this.elementOf(type);
      }
      const def = this.data.types.get(type.n);
      return def?.index ? substitute(def.index, this.env(type)) : null;
    }

    primary(i) {
      const { T, lang, data } = this;
      const tok = T[i];
      const none = { type: null, next: i + 1 };
      if (!tok) return none;
      const closed = (tok.match ?? T.length) + 1;

      if (tok.k === 'num') {
        return { type: mk(/^\d+\.|^\d+e/i.test(tok.t) && !/^0x/i.test(tok.t) ? lang.float : lang.num), next: i + 1 };
      }
      if (tok.k === 'str') {
        let next = i + 1;
        while (T[next]?.k === 'str') next++;
        return { type: mk(tok.t[0] === "'" && lang.char ? lang.char : lang.str), next };
      }
      if (tok.t === '*' && lang.family === 'c') {
        const inner = this.postfix(i + 1);
        return { type: this.deref(inner.type), next: inner.next };
      }
      if (['&', '-', '+', '~', 'await'].includes(tok.t)) return this.postfix(i + 1);
      if (['!', 'not', 'true', 'false', 'True', 'False'].includes(tok.t)) return { type: mk('bool'), next: i + 1 };

      const special = this.literal(i, closed);
      if (special) return special;

      if (tok.t === '(') {
        const cast = lang.family === 'c' && this.readType(i + 1);
        const isCast = cast && cast.next === tok.match && (/^(?:id|num|str)$/.test(T[closed]?.k) || T[closed]?.t === '(');
        if (isCast) return { type: cast.type, next: this.postfix(closed).next };
        return { type: this.exprType(i + 1), next: closed };
      }
      if (tok.t === 'new') {
        const read = this.readType(i + 1, true);
        if (!read) return none;
        let { type, next } = read;
        const open = next;
        while (T[next]?.t === '[') { // new int[n][m]
          type = mk(lang.array, type);
          next = (T[next].match ?? T.length) + 1;
        }
        if (T[next]?.t === '{' && type.n === lang.array) next = (T[next].match ?? T.length) + 1;
        if (T[open]?.t === '(') {
          next = (T[open].match ?? T.length) + 1;
          const source = this.args(open)[0];
          if (!type.a.length && source !== undefined && this.data.types.get(type.n)?.params.length === 1) {
            type = mk(type.n, type.n === 'Array' ? null : this.elementOf(this.exprType(source)));
          }
        }
        return { type: lang.family === 'c' && !lang.capitalTypes ? { ...type, ptr: true } : type, next };
      }
      if (tok.k !== 'id') return none;

      if (tok.t === 'this' || tok.t === 'self') {
        const cls = this.classAt(tok.s);
        return { type: cls && { ...mk(cls.name), ptr: lang.family === 'c' && !lang.capitalTypes }, next: i + 1 };
      }
      if (/_cast$/.test(tok.t) || tok.t === 'make_unique' || tok.t === 'make_shared') {
        const list = T[i + 1]?.t === '<' && readTypeList(T, i + 2, '>', this.style);
        if (list) {
          const wrap = { make_unique: 'unique_ptr', make_shared: 'shared_ptr' }[tok.t];
          const type = normalize(list.types[0], lang);
          return { type: wrap ? mk(wrap, type) : type, next: T[list.next]?.t === '(' ? (T[list.next].match ?? T.length) + 1 : list.next };
        }
      }

      if (T[i + 1]?.t === '(') {
        const next = (T[i + 1].match ?? T.length) + 1;
        const call = this.namedCall(tok, i + 1);
        if (call !== undefined) return { type: call, next };
      } else {
        const type = this.lookup(tok.t, tok.s, 'var');
        if (type) return { type, next: i + 1 };
        if (data.globals.get(tok.t)?.args === null) return { type: data.globals.get(tok.t).type, next: i + 1 };
      }
      if (T[i + 1]?.t !== '<' && !this.byName.has(tok.t) && (data.statics.has(tok.t) || this.classes.has(tok.t))) {
        return { type: { ...mk(tok.t), static: true }, next: i + 1 };
      }
      const read = lang.family === 'c' && this.readType(i);
      if (read && (T[read.next]?.t === '(' || T[read.next]?.t === '{')) {
        return { type: read.type, next: (T[read.next].match ?? T.length) + 1 };
      }
      return none;
    }

    /** foo(...): a function in the file, a constructor or a builtin. Undefined if none of them. */
    namedCall(tok, open) {
      const { lang, data } = this;
      if (this.byName.get(tok.t)?.some((d) => d.kind === 'fn')) return this.lookup(tok.t, tok.s, 'fn');
      if (this.classes.has(tok.t)) return mk(tok.t);
      const special = this.specialCall?.(tok.t, open);
      if (special !== undefined) return special;
      if (data.globals.has(tok.t)) return this.callType(data.globals.get(tok.t), null, open);
      if (lang.family !== 'c' && data.types.has(tok.t)) return mk(tok.t);
      return undefined;
    }

    /** Language-specific literals; subclasses override. */
    literal() { return null; }

    readType(i, loose) {
      const style = loose ? { ...this.style, known: () => true } : this.style;
      const read = readType(this.T, i, style);
      if (!read) return null;
      const alias = this.typeAliases.get(read.type.n);
      return { type: normalize(alias || read.type, this.lang), next: read.next };
    }

    /** Index where the expression ending just before token `end` starts. */
    receiverStart(end) {
      const { T } = this;
      let j = end - 1;
      for (;;) {
        const tok = T[j];
        if (!tok) return NONE;
        if (CLOSERS[tok.t]) {
          if (tok.match === undefined) return NONE;
          j = tok.match;
          const before = T[j - 1];
          if (tok.t === '}' || !before) return j;
          if (before.t === ')' || before.t === ']') { j--; continue; }
          if (before.t === '>' && tok.t === ')') { // vector<int>(...) or new ArrayList<>(...)
            let depth = 0;
            let k = j - 1;
            for (; k >= 0; k--) {
              if (T[k].t === '>') depth++;
              if (T[k].t === '<' && --depth === 0) break;
            }
            if (k < 1) return NONE;
            j = k - 1;
          } else if (before.k === 'id' && !this.data.keywords.has(before.t)) j--;
          else if (before.k === 'id' && ['this', 'self', 'super'].includes(before.t)) j--;
          else return j;
        } else if (tok.k === 'str') {
          while (T[j - 1]?.k === 'str') j--;
          if (T[j - 1]?.k === 'id' && T[j - 1].e === T[j].s) j--; // f"..."
          return j;
        } else if (tok.t === '!' && this.lang.family === 'js') { // x!.y
          j--;
          continue;
        } else if (tok.k === 'p' || tok.k === 'nl') {
          return NONE;
        }
        if (this.access.has(T[j - 1]?.t)) { j -= 2; continue; }
        return T[j - 1]?.t === 'new' ? j - 1 : j;
      }
    }

    /** Declares every name in a destructuring pattern. */
    bind(pattern, type) {
      if (!pattern) return;
      if (Array.isArray(pattern)) pattern.forEach((p, k) => this.bind(p, () => this.partOf(type(), k)));
      else this.variable(pattern.index, type, pattern.owner);
    }

    signature(open) {
      const { T } = this;
      return this.code.slice(T[open].e, T[T[open].match]?.s ?? T[open].e).replace(CURSOR, '').replace(/\s+/g, ' ').trim();
    }
  }

  // ------------------------------------------------------------ C++ and Java

  class CLike extends Analysis {
    constructor(lang, code) {
      super(lang, code);
      const { primitives, types } = this.data;
      this.style = {
        pointers: !lang.capitalTypes,
        varargs: true,
        dotted: lang.capitalTypes ? /^[A-Z][a-z]/ : null,
        known: (name) => name !== CURSOR && (name === 'auto' || name === 'var' && lang.capitalTypes || primitives.has(name)
          || (lang.capitalTypes ? /^[A-Z]/.test(name) : types.has(name) || name === 'greater' || name === 'less')
          || this.classes.has(name) || this.typeNames.has(name)),
      };
      this.collectTypes();
      for (let i = 0; i < this.T.length;) i = this.declaration(i);
    }

    collectTypes() {
      const { T } = this;
      T.forEach((tok, i) => {
        const name = T[i + 1];
        if (name?.k !== 'id') return;
        const inTemplate = T[i - 1]?.t === '<' || T[i - 1]?.t === ',';
        if (tok.t === 'typename' || (tok.t === 'class' && inTemplate)) this.typeNames.add(name.t);
        else if (tok.t === 'using' && T[i + 2]?.t === '=') this.alias(name.t, this.readType(i + 3));
        else if (tok.t === 'typedef') {
          const read = this.readType(i + 1);
          if (read && T[read.next]?.k === 'id') this.alias(T[read.next].t, read);
        } else if (/^(?:class|struct|interface|enum|record)$/.test(tok.t)) {
          let open = i + 2;
          while (T[open] && !['{', ';'].includes(T[open].t)) open = (T[open].match > open ? T[open].match : open) + 1;
          if (T[open]?.t !== '{') return;
          const cls = this.addClass(name.t, tok.s, T[T[open].match]?.s ?? Infinity, { open });
          if (tok.t === 'record' && T[i + 2]?.t === '(') cls.header = i + 2;
        }
      });
    }

    alias(name, read) {
      if (!read) return;
      this.typeNames.add(name);
      this.typeAliases.set(name, read.type);
    }

    ownerOf(index) {
      const { parent } = this.T[index];
      for (const c of this.classes.values()) if (c.open === parent || c.header === parent) return c;
      return null;
    }

    /** Handles a declaration at token i, if there is one; returns where to go on. */
    declaration(i) {
      const { T, data } = this;
      const prev = T[i - 1]?.t;
      if (T[i].k !== 'id' || this.access.has(prev) || prev === 'new' || /^(?:class|struct|interface|enum|record|typename)$/.test(prev)) return i + 1;
      const read = this.readType(i);
      if (!read) return i + 1;
      const { type } = read;
      const at = Math.max(read.next, i + 1);
      const inferred = type.n === 'auto' || type.n === 'var';

      if (T[at]?.t === '[' && inferred) { // auto [a, b] = ...
        const value = this.initializer((T[at].match ?? T.length) + 1);
        this.bind(this.args(at).map((index) => ({ index })), value || (() => null));
        return at + 1;
      }
      if (T[at]?.k !== 'id' || data.keywords.has(T[at].t)) return at;

      const owner = this.ownerOf(at);
      const lambda = T[at + 1]?.t === '=' && T[at + 2]?.t === '[' && T[(T[at + 2].match ?? T.length) + 1];
      if (lambda && (inferred || type.n === 'function')) {
        const open = T[at + 2].match + 1;
        const close = T[open].match;
        const ret = lambda.t === '(' && T[close + 1]?.t === '->' ? this.readType(close + 2)?.type : null;
        this.declare({ name: T[at].t, pos: T[at].s, kind: 'fn', args: lambda.t === '(' ? this.signature(open) : '', init: () => ret, owner });
        return at + 2;
      }
      if (T[at + 1]?.t === '(' && this.isFunction(at + 1)) {
        this.declare({ name: T[at].t, pos: T[at].s, kind: 'fn', args: this.signature(at + 1), init: () => (inferred ? null : type), owner });
        return at + 2;
      }
      if (owner?.header === T[at].parent) { // record components are read as a()
        owner.members.set(T[at].t, { name: T[at].t, pos: T[at].s, kind: 'fn', args: '', init: () => type });
      }
      this.declarator(at, type, inferred, owner);
      return at + 1;
    }

    declarator(at, type, inferred, owner) {
      const { T } = this;
      for (;;) {
        let after = at + 1;
        let full = type;
        while (T[after]?.t === '[') {
          full = mk(this.lang.array, full);
          after = (T[after].match ?? T.length) + 1;
        }
        const result = full;
        this.variable(at, inferred ? this.initializer(after) : () => result, owner);
        // int a = 1, b = 2;
        const parent = T[at].parent;
        while (T[after] && T[after].parent === parent && ![',', ';', ':'].includes(T[after].t)) {
          after = (T[after].match > after ? T[after].match : after) + 1;
        }
        if (T[after]?.t !== ',' || T[after].parent !== parent) return;
        at = after + 1;
        while (T[at]?.t === '*' || T[at]?.t === '&') at++;
        if (T[at]?.k !== 'id' || ![',', ';', '=', '[', '(', '{'].includes(T[at + 1]?.t) || this.style.known(T[at].t)) return;
      }
    }

    initializer(i) {
      const t = this.T[i]?.t;
      if (t === '=') return () => this.exprType(i + 1);
      if (t === ':') return () => this.elementOf(this.exprType(i + 1));
      return null;
    }

    /** Tells `int f(int x)` from `vector<int> v(n)`. */
    isFunction(open) {
      const { T } = this;
      if (this.lang.capitalTypes || T[open].match === undefined) return true;
      const close = T[open].match;
      if (['{', 'const', 'override', 'noexcept', '->'].includes(T[close + 1]?.t) || close === open + 1) return true;
      const first = this.readType(open + 1);
      return Boolean(first && (T[first.next]?.k === 'id' || T[first.next]?.t === ',' || first.next === close));
    }

    literal(i, closed) {
      // A C++ lambda; its result type isn't worth chasing.
      return this.T[i].t === '[' || this.T[i].t === '{' ? { type: null, next: closed } : null;
    }
  }

  // ------------------------------------------------------------------ Python

  const TAKES_FUNCTION = new Set(['defaultdict', 'map', 'filter', 'reduce', 'cmp_to_key']);

  class Python extends Analysis {
    constructor(lang, code) {
      super(lang, code);
      this.style = { known: (n) => n !== CURSOR, dotted: /./, squareArgs: true, unions: true, tupleLiteral: 'tuple' };
      const { T } = this;
      this.starts = T.map((tok, i) => tok.k !== 'nl' && (i === 0 || T[i - 1].k === 'nl' || T[i - 1].t === ';'));
      T.forEach((tok, i) => this.starts[i] && tok.t === 'class' && this.classBlock(i));
      T.forEach((tok, i) => this.visit(tok, i));
    }

    column(i) {
      const { s } = this.T[i];
      return s - (this.code.lastIndexOf('\n', s - 1) + 1);
    }

    classBlock(i) {
      const { T, starts } = this;
      if (T[i + 1]?.k !== 'id') return;
      const col = this.column(i);
      let body = null;
      let end = Infinity;
      for (let j = i + 1; j < T.length; j++) {
        if (!starts[j]) continue;
        if (this.column(j) <= col) { end = T[j].s - 1; break; }
        body ??= this.column(j);
      }
      this.addClass(T[i + 1].t, T[i].s, end, { body });
    }

    visit(tok, i) {
      const { T } = this;
      if (tok.t === 'def' && T[i + 1]?.k === 'id') this.def(i);
      else if (tok.t === 'for') {
        const targets = this.targets(i + 1);
        if (T[targets.next]?.t === 'in') this.bind(targets.pattern, () => this.elementOf(this.exprType(targets.next + 1)));
      } else if (tok.t === ':=' && T[i - 1]?.k === 'id') {
        this.variable(i - 1, () => this.exprType(i + 1));
      } else if (this.starts[i]) this.assignment(i);
    }

    def(i) {
      const { T } = this;
      const name = T[i + 1];
      const open = i + 2;
      if (T[open]?.t !== '(') return;
      const cls = this.classAt(name.s);
      const line = T[i - 1]?.t === 'async' ? i - 1 : i;
      const owner = cls && this.column(line) === cls.body ? cls : null;
      const close = T[open].match;
      const ret = close !== undefined && T[close + 1]?.t === '->' ? this.readType(close + 2)?.type : null;
      const args = this.signature(open).replace(/^(?:self|cls)\s*(?:,\s*|$)/, '');
      this.declare({ name: name.t, pos: name.s, kind: 'fn', args, init: () => ret, owner });
      for (let p of this.args(open)) {
        while (T[p]?.t === '*') p++;
        if (T[p]?.k !== 'id' || T[p].t === 'self') continue;
        const at = p;
        if (T[p + 1]?.t === ':') this.variable(at, () => this.readType(at + 2)?.type);
        else this.variable(at, T[p + 1]?.t === '=' ? () => this.exprType(at + 2) : null);
      }
    }

    /** x = ..., self.x = ..., a, b = ..., x: T = ... */
    assignment(i) {
      const { T } = this;
      if (this.data.keywords.has(T[i].t) && T[i].t !== 'self') return;
      const patterns = [];
      let { pattern, next } = this.targets(i);
      if (T[next]?.t === ':') {
        const at = next + 1;
        return this.bind(pattern, () => this.readType(at)?.type);
      }
      while (T[next]?.t === '=') {
        patterns.push(pattern);
        i = next + 1;
        ({ pattern, next } = this.targets(i));
      }
      const start = i;
      const isTuple = () => this.findInExpr(start, new Set([','])) !== NONE;
      for (const p of patterns) this.bind(p, () => (isTuple() ? this.tupleAt(start) : this.exprType(start)));
    }

    /** Reads assignment targets into names (or null for dp[i] and the like), nested as written. */
    targets(i) {
      const { T } = this;
      const items = [];
      let commas = 0;
      while (T[i]) {
        const tok = T[i];
        if (tok.t === '*') { i++; continue; }
        if (tok.t === ',') { commas++; i++; continue; }
        if (tok.t === '(' || tok.t === '[') {
          const inner = this.targets(i + 1);
          items.push(Array.isArray(inner.pattern) ? inner.pattern : [inner.pattern]);
          i = (tok.match ?? T.length) + 1;
        } else if (tok.k === 'id' && (!this.data.keywords.has(tok.t) || tok.t === 'self')) {
          const cls = this.classAt(tok.s);
          if (tok.t === 'self' && T[i + 1]?.t === '.' && T[i + 2]?.k === 'id') {
            items.push(cls ? { index: i + 2, owner: cls } : null);
            i += 3;
          } else {
            const owner = cls && this.starts[i] && this.column(i) === cls.body ? cls : null;
            items.push({ index: i, owner });
            i++;
          }
          if (T[i]?.t === '[' || T[i]?.t === '.' || T[i]?.t === '(') {
            items[items.length - 1] = null;
            while (T[i]?.t === '[' || T[i]?.t === '.' || T[i]?.t === '(') i = T[i].t === '.' ? i + 2 : (T[i].match ?? T.length) + 1;
          }
        } else break;
        if (T[i]?.t !== ',') break;
      }
      return { pattern: commas ? items : items[0] || null, next: i };
    }

    tupleAt(start) {
      const { T } = this;
      const { parent } = T[start];
      const types = [];
      for (let i = start; i < T.length && T[i].k !== 'nl' && !(CLOSERS[T[i].t] && T[i].match === parent); i++) {
        if (T[i].parent === parent && (i === start || T[i - 1].t === ',')) types.push(this.exprType(i));
      }
      return mk('tuple', ...types);
    }

    literal(i, closed) {
      const { T } = this;
      const { t } = T[i];
      const has = (what) => this.findInExpr(i + 1, new Set([what])) !== NONE;
      if (t === '[') {
        const spread = T[i + 1]?.t === '*';
        const first = T[i + 1]?.t === ']' ? null : this.exprType(i + (spread ? 2 : 1));
        return { type: mk('list', spread ? this.elementOf(first) : first), next: closed };
      }
      if (t === '{') {
        if (T[i + 1]?.t === '}') return { type: mk('dict'), next: closed };
        const colon = this.findInExpr(i + 1, new Set([':']));
        const first = this.exprType(i + 1);
        return { type: colon === NONE ? mk('set', first) : mk('dict', first, this.exprType(colon + 1)), next: closed };
      }
      if (t === '(' && (has(',') || T[i + 1]?.t === ')')) return { type: this.tupleAt(i + 1), next: closed };
      if (t === 'lambda' || t === 'None') return { type: null, next: i + 1 };
      if (T[i].k === 'id' && T[i + 1]?.k === 'str' && T[i + 1].s === T[i].e) return this.primary(i + 1); // f"..."
      return null;
    }

    /** First token of the statement that token i is in. */
    statementStart(i) {
      while (i > 0 && !this.starts[i]) i--;
      return i;
    }

    /** Whether token i is where a function or class is named rather than called. */
    isReference(i) {
      const { T } = this;
      const prev = T[i - 1]?.t;
      const before = T[i - 2];
      const open = T[i].parent;
      const callee = T[open - 1]?.t;
      if (prev === '->') return true;
      if (prev === '(') return TAKES_FUNCTION.has(callee); // defaultdict(list)
      if (prev === '=') return before?.t === 'key'; // sorted(words, key=len)
      if (prev === ':') return T[open]?.t === '(' ? T[open - 2]?.t === 'def' : open === NONE && this.starts[i - 2] && !this.data.keywords.has(before.t);
      if (callee === 'isinstance') return prev === ',';
      return T[open]?.t === '[' && (Object.hasOwn(this.lang.aliases, callee) || /^(?:Optional|Union|list|dict|set|tuple)$/.test(callee));
    }

    /** What a function passed as an argument returns: list, int, lambda: ... */
    resultOf(start) {
      const { T } = this;
      if (T[start]?.t === 'lambda') {
        const colon = this.findInExpr(start, new Set([':']));
        return colon === NONE ? null : this.exprType(colon + 1);
      }
      const name = T[start]?.t;
      return this.data.types.has(name) || this.classes.has(name) || ['int', 'float', 'bool'].includes(name) ? mk(name) : null;
    }

    specialCall(name, open) {
      const args = this.args(open).filter((a) => this.T[a + 1]?.t !== '=');
      if (name === 'defaultdict') return mk('defaultdict', null, this.resultOf(args[0]));
      if (name === 'map') return mk('iterable', this.resultOf(args[0]));
      if (name === 'max' || name === 'min') {
        const first = this.exprType(args[0]);
        return args.length > 1 ? first : this.elementOf(first);
      }
      return undefined;
    }
  }

  // ------------------------------------------------ JavaScript / TypeScript

  const ELEMENT_CALLBACKS = new Set(['map', 'filter', 'forEach', 'some', 'every', 'find', 'findIndex', 'findLast',
    'findLastIndex', 'flatMap', 'sort', 'toSorted']);

  class JavaScript extends Analysis {
    constructor(lang, code, raw) {
      super(lang, code);
      this.style = { known: (n) => n !== CURSOR, unions: true, tupleLiteral: 'Pair' };
      this.jsdoc(raw);
      const { T } = this;
      T.forEach((tok, i) => {
        if (tok.t !== 'class' || T[i + 1]?.k !== 'id') return;
        let open = i + 2;
        while (T[open] && T[open].t !== '{') open++;
        if (T[open]) this.addClass(T[i + 1].t, tok.s, T[T[open].match]?.s ?? Infinity, { open });
      });
      // function-style classes: `this.x = ...` outside any class body
      this.looseThis = { name: 'this', members: new Map() };
      T.forEach((tok, i) => this.visit(tok, i));
    }

    /** LeetCode's templates give parameter types in a doc comment. */
    jsdoc(raw) {
      for (const m of raw.matchAll(/@param\s+\{([^}]*)\}\s+\[?([\w$]+)/g)) {
        this.declare({ name: m[2], pos: m.index, kind: 'var', args: null, owner: null,
          init: () => readType(tokenize(m[1]), 0, this.style)?.type });
      }
    }

    visit(tok, i) {
      const { T } = this;
      if (tok.t === 'let' || tok.t === 'const' || tok.t === 'var') this.declarators(i + 1);
      else if (tok.t === 'function') {
        const named = T[i + 1]?.k === 'id';
        const open = named ? i + 2 : i + 1;
        if (T[open]?.t !== '(') return;
        if (named) this.fn(i + 1, open, null);
        this.params(open);
      } else if (tok.t === '=>') {
        if (T[i - 1]?.k === 'id') this.variable(i - 1, () => this.callbackParam(i - 1, 0));
        else if (T[i - 1]?.t === ')' && T[i - 1].match !== undefined) this.params(T[i - 1].match, true);
      } else if (tok.t === 'this' && T[i + 1]?.t === '.' && T[i + 2]?.k === 'id' && T[i + 3]?.t === '=') {
        this.variable(i + 2, () => this.exprType(i + 4), this.classAt(tok.s) || this.looseThis);
      } else if (tok.t === 'prototype' && T[i + 2]?.k === 'id' && T[i + 3]?.t === '=' && T[i + 4]?.t === 'function') {
        this.fn(i + 2, i + 5, this.looseThis);
      } else if (tok.k === 'id') {
        const cls = [...this.classes.values()].find((c) => c.open === tok.parent);
        if (!cls) return;
        if (T[i + 1]?.t === '(' && T[i + 1].match !== undefined) {
          if (tok.t !== 'constructor') this.fn(i, i + 1, cls);
          this.params(i + 1);
        } else if ((T[i + 1]?.t === ':' || T[i + 1]?.t === '=' || T[i + 1]?.t === ';') && T[i - 1]?.t !== '=') {
          this.variable(i, this.annotation(i + 1), cls);
        }
      }
    }

    fn(index, open, owner) {
      const { T } = this;
      if (T[open]?.t !== '(') return;
      const close = T[open].match;
      this.declare({ name: T[index].t, pos: T[index].s, kind: 'fn', args: this.signature(open), owner,
        init: () => (close !== undefined && T[close + 1]?.t === ':' ? this.readType(close + 2)?.type : null) });
    }

    /** `: Type` or `= value` after a name. */
    annotation(i) {
      const { T } = this;
      if (T[i]?.t === '?') i++;
      if (T[i]?.t === ':') return () => this.readType(i + 1)?.type;
      if (T[i]?.t === '=') return () => this.exprType(i + 1);
      return null;
    }

    params(open, isCallback) {
      const { T } = this;
      this.args(open).forEach((p, k) => {
        if (T[p].t === '...') p++;
        if (T[p]?.t === '[' || T[p]?.t === '{') {
          this.bind(this.pattern(p), () => (isCallback ? this.callbackParam(open, k) : null));
        } else if (T[p]?.k === 'id') {
          this.variable(p, this.annotation(p + 1) || (isCallback ? () => this.callbackParam(open, k) : null));
        }
      });
    }

    /** Type of parameter k of an arrow function passed to something like nums.map(...). */
    callbackParam(at, k) {
      const { T } = this;
      const call = T[at].parent;
      if (call === NONE || T[call].t !== '(' || T[call - 2]?.t !== '.') return null;
      const method = T[call - 1].t;
      const start = this.receiverStart(call - 2);
      const owner = start === NONE ? null : this.postfix(start, call - 2).type;
      if (method === 'forEach' && owner?.n === 'Map') return owner.a[1 - k] || null;
      if (method === 'reduce') return k === 1 ? this.elementOf(owner) : this.args(call)[1] ? this.exprType(this.args(call)[1]) : null;
      if (!ELEMENT_CALLBACKS.has(method)) return null;
      return k === 0 || /ort/.test(method) ? this.elementOf(owner) : mk('number');
    }

    pattern(open) {
      const { T } = this;
      return this.args(open).map((p) => {
        if (T[p].t === '...') p++;
        if (T[open].t === '{' && T[p + 1]?.t === ':') p += 2;
        if (T[p]?.t === '[' || T[p]?.t === '{') return this.pattern(p);
        return T[p]?.k === 'id' ? { index: p } : null;
      });
    }

    declarators(i) {
      const { T } = this;
      for (;;) {
        const at = i;
        const tok = T[at];
        if (!tok) return;
        const isPattern = tok.t === '[' || tok.t === '{';
        if (!isPattern && tok.k !== 'id') return;
        const after = isPattern ? (tok.match ?? T.length) + 1 : at + 1;
        const init = T[after]?.t === 'of' ? () => this.elementOf(this.exprType(after + 1)) : this.annotation(after);
        const value = T[after]?.t === '=' ? after + 1 : NONE;
        const arrow = value === NONE ? NONE : this.findInExpr(value, new Set(['=>']));
        const isFunction = value !== NONE && (T[value]?.t === 'function' || (arrow !== NONE && (arrow === value + 1 || T[value].match === arrow - 1)));
        if (isPattern) {
          const isObject = tok.t === '{';
          this.bind(this.pattern(at), () => (isObject ? null : init?.() || null));
        } else if (isFunction) {
          const open = T[value].t === 'function' ? value + 1 : value;
          this.declare({ name: tok.t, pos: tok.s, kind: 'fn', args: T[open]?.t === '(' ? this.signature(open) : T[open].t, init: null, owner: null });
        } else this.variable(at, init);

        i = after;
        while (T[i] && T[i].parent === tok.parent && T[i].t !== ',' && T[i].t !== ';') {
          if (['let', 'const', 'var', 'return', 'for', 'if', 'while', 'function'].includes(T[i].t) && i > value) return;
          i = (T[i].match > i ? T[i].match : i) + 1;
        }
        if (T[i]?.t !== ',' || T[i].parent !== tok.parent) return;
        i++;
      }
    }

    literal(i, closed) {
      const { T } = this;
      const { t } = T[i];
      if (t === '[') {
        const spread = T[i + 1]?.t === '...';
        const first = T[i + 1]?.t === ']' ? null : this.exprType(i + (spread ? 2 : 1));
        return { type: mk('Array', spread ? this.elementOf(first) : first), next: closed };
      }
      if (t === '{' || t === 'function' || (t === '(' && T[closed]?.t === '=>')) return { type: null, next: closed };
      if (t === 'this' && !this.classAt(T[i].s)) return { type: mk('this'), next: i + 1 };
      return null;
    }

    membersOf(type) {
      return type?.n === 'this' ? this.looseThis.members : super.membersOf(type);
    }
  }

  const FAMILIES = { c: CLike, python: Python, js: JavaScript, words: Analysis };

  // ------------------------------------------------------------- Completions

  const HIDDEN_TYPES = new Set(['array', 'c_array', 'iterator', 'iterable', 'range', 'Iterable', 'Pair', 'PrintStream', 'number', '_Node']);
  const NAMING = new Set(['def', 'class', 'struct', 'interface', 'enum', 'function', 'func', 'fn', 'fun', 'let', 'const',
    'var', 'val', 'typename', 'lambda']);
  // Lower ranks are listed first among equally good matches.
  const RANK = { local: 0, member: 0, keyword: 1, builtin: 2, snippet: 3, word: 4, guess: 5 };

  /**
   * Returns { start, items, member, arrow }. `start` is where the typed word
   * begins, `member` is whether it follows a "." or similar, and `arrow` means
   * that "." should become "->" (C++ pointers).
   * An item is { label, kind, insert, snippet, detail, rank }.
   */
  function complete(languageId, text, offset) {
    const lang = ns.languageFor(languageId);
    const start = offset - text.slice(0, offset).match(/[\w$]*$/)[0].length;
    const result = { start, items: [], member: false, arrow: false };
    if (!lang || mask(text.slice(0, offset), lang).open || /\d/.test(text[start] || '') && start < offset) return result;

    const end = offset + text.slice(offset).match(/^[\w$]*/)[0].length;
    const masked = mask(text, lang).code;
    const code = masked.slice(0, start) + CURSOR + masked.slice(end);
    const file = new FAMILIES[lang.family](lang, code, text);
    const { T, data } = file;
    const at = T.findIndex((tok) => tok.t === CURSOR);
    if (at < 0) return result;

    const beforeParen = /^\s*\(/.test(text.slice(end));
    const beforeAngle = /^\s*[<[]/.test(text.slice(end));
    // Imports want names exactly as they are: no parentheses, no brackets.
    const line = code.slice(code.lastIndexOf('\n', start - 1) + 1, start);
    const plain = /^\s*(?:import\b|using\b[^=]*$)/.test(line);
    const reference = file.isReference?.(at);
    const seen = new Set();
    const add = (label, kind, rank, extra = {}) => {
      if (seen.has(label) || label === CURSOR) return;
      seen.add(label);
      const item = { label, kind, insert: label, snippet: false, detail: '', rank: RANK[rank], ...extra };
      result.items.push(plain ? { ...item, insert: label, snippet: false } : item);
    };
    const call = (name, args) => {
      if (args === null || beforeParen || reference) return {};
      return args ? { insert: `${escape(name)}($1)$0`, snippet: true } : { insert: `${name}()` };
    };
    const addMember = (m, rank, owner, type) => {
      const isField = m.args === null;
      const tail = show(type, lang);
      const head = isField ? '' : `(${m.args})`;
      add(m.name, isField ? 'field' : 'method', rank, {
        ...call(m.name, m.args),
        detail: [head, tail].filter(Boolean).join(isField ? '' : ': ') + (owner ? `  ${owner}` : ''),
      });
    };

    const prev = T[at - 1];

    if (lang.family === 'python' && addImports()) return result;
    if (lang === ns.languages.java && plain) {
      result.member = file.access.has(prev?.t);
      if (result.member) addTypes();
      return result;
    }

    if (file.access.has(prev?.t)) {
      result.member = true;
      if (lang.family === 'words') {
        T.forEach((tok, i) => tok.k === 'id' && file.access.has(T[i - 1]?.t) && add(tok.t, 'field', 'member'));
        return result;
      }
      if (prev.t === '::' && T[at - 2]?.t === 'std') {
        addTypes();
        addGlobals();
        return result;
      }
      const from = file.receiverStart(at - 1);
      let type = from === NONE ? null : file.postfix(from, at - 1).type;
      if (type && prev.t === '.' && lang === ns.languages.cpp && !type.static && (type.ptr || WRAPPERS.has(type.n))) {
        // unique_ptr has members of its own, so "." on it is left alone.
        if (type.ptr || type.n === 'iterator') {
          result.arrow = true;
          type = file.deref(type);
        }
      } else if (prev.t === '->') type = file.deref(type);

      const members = file.membersOf(type);
      if (members) {
        for (const m of members.values()) addMember(m, 'member', '', file.memberType(m, type));
      } else if (!type) {
        for (const name of lang.common) {
          const owners = lang.common.map((n) => [n, data.types.get(n).members]);
          for (const m of data.types.get(name).members.values()) {
            addMember(m, 'guess', owners.filter(([, ms]) => ms.has(m.name)).map(([n]) => n).join(', '), null);
          }
        }
      }
      return result;
    }

    // Suggesting existing names for something being named only gets in the way.
    if (file.namingSomething || NAMING.has(prev?.t)) return result;

    if (prev?.t === 'new') {
      for (const c of file.classes.values()) add(c.name, 'class', 'local', call(c.name, 'args'));
      for (const [name, def] of data.types) {
        if (HIDDEN_TYPES.has(name) || lang.interfaces?.includes(name) || /^[a-z]/.test(name) && lang.capitalTypes) continue;
        const generic = def.params.length && lang.capitalTypes && !beforeAngle && !beforeParen;
        add(name, 'class', 'builtin', generic ? { insert: `${name}<>($1)$0`, snippet: true } : call(name, 'args'));
      }
      return result;
    }

    // The declaration nearest the cursor describes a name that's used twice.
    const visible = file.decls.filter((d) => !(d.owner && lang.family !== 'c'));
    for (const d of [...visible].reverse().sort((a, b) => (a.pos < T[at].s ? 0 : 1) - (b.pos < T[at].s ? 0 : 1))) {
      const type = show(file.typeOf(d), lang);
      if (d.kind === 'fn') add(d.name, 'function', 'local', { ...call(d.name, d.args), detail: `(${d.args})${type && `: ${type}`}` });
      else add(d.name, 'variable', 'local', { detail: type });
    }
    for (const c of file.classes.values()) add(c.name, 'class', 'local');
    for (const word of lang.keywords) add(word, 'keyword', 'keyword');
    addTypes();
    addGlobals();
    for (const [label, [detail, body]] of Object.entries(lang.snippets || {})) {
      add(label, 'snippet', 'snippet', { insert: body, snippet: true, detail });
    }
    const methods = new Set(file.decls.filter((d) => d.owner).map((d) => d.name));
    T.forEach((tok, i) => {
      if (tok.k === 'id' && tok.t.length > 1 && !file.access.has(T[i - 1]?.t) && !methods.has(tok.t)) add(tok.t, 'text', 'word');
    });
    return result;

    /** Python's import statements; returns whether the cursor is in one. */
    function addImports() {
      const first = file.statementStart(at);
      if (T[first].t !== 'from' && T[first].t !== 'import') return false;
      const importAt = T.findIndex((tok, i) => i >= first && i < at && tok.t === 'import');
      if (prev.t === 'as') return true;
      if (prev.k === 'id' && prev.t !== 'from' && prev.t !== 'import') { // after a finished name
        add(importAt < 0 ? 'import' : 'as', 'keyword', 'keyword');
      } else if (T[first].t === 'import' || importAt < 0) {
        for (const name of [...data.statics.keys(), ...Object.keys(lang.modules)]) {
          if (!data.globals.has(name)) add(name, 'module', 'builtin'); // not str, int, dict
        }
      } else {
        const module = T[importAt - 1].t;
        const names = lang.modules[module] || data.statics.get(module)?.members.keys() || data.globals.keys();
        for (const name of names) add(name, /^[A-Z]/.test(name) ? 'class' : 'function', 'builtin');
      }
      return true;
    }

    function addTypes() {
      const python = lang.family === 'python';
      const names = python ? [...Object.keys(lang.aliases), 'Optional', 'ListNode', 'TreeNode'] : data.types.keys();
      for (const name of names) {
        if (HIDDEN_TYPES.has(name)) continue;
        const generic = python ? !/Node$/.test(name) : data.types.get(name).params.length && lang.family === 'c';
        const [open, close] = python ? '[]' : '<>';
        add(name, 'class', 'builtin', generic && !beforeAngle ? { insert: `${name}${open}$1${close}$0`, snippet: true } : {});
      }
      for (const name of data.statics.keys()) add(name, 'module', 'builtin');
    }

    function addGlobals() {
      for (const m of data.globals.values()) {
        add(m.name, m.args === null ? 'constant' : 'function', 'builtin', { ...call(m.name, m.args), detail: m.args === null ? '' : `(${m.args})` });
      }
    }
  }

  const escape = (name) => name.replace(/\$/g, '\\$');

  ns.complete = complete;
})();
