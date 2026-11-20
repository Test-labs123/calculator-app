// Calculator engine: basic operations plus a safe expression evaluator (no eval).

export function add(a, b) {
  return a + b;
}

export function subtract(a, b) {
  return a - b;
}

export function multiply(a, b) {
  return a * b;
}

export function divide(a, b) {
  if (b === 0) throw new RangeError('Cannot divide by zero');
  return a / b;
}

// Raise a to the power b.
export function power(a, b) {
  if (typeof a !== 'number' || typeof b !== 'number') throw new TypeError('power expects numbers');
  const result = a ** b;
  if (!Number.isFinite(result)) throw new RangeError('Result is not a finite number');
  return result;
}

// Percentage of a number, e.g. percent(200, 15) === 30.
export function percent(value, pct) {
  if (typeof value !== 'number' || typeof pct !== 'number') throw new TypeError('percent expects numbers');
  return value * pct / 100;
}

const OPS = {
  '+': { prec: 1, fn: add },
  '-': { prec: 1, fn: subtract },
  '*': { prec: 2, fn: multiply },
  '/': { prec: 2, fn: divide },
  '^': { prec: 4, fn: power, right: true },
};

// Split "12.5 * (3 - 1)" into numbers, operators, % and parentheses.
export function tokenize(expr) {
  const tokens = [];
  const re = /\s*(\d+(?:\.\d+)?|[-+*/^%()])\s*/y;
  let pos = 0;
  while (pos < expr.length) {
    re.lastIndex = pos;
    const m = re.exec(expr);
    if (!m) throw new SyntaxError(`Unexpected character at position ${pos}: "${expr[pos]}"`);
    tokens.push(m[1]);
    pos = re.lastIndex;
  }
  return tokens;
}

// Unary minus (3) binds tighter than * and / but looser than ^ (4), so -2^2 === -4.
function precedence(op) {
  return op === 'neg' ? 3 : OPS[op].prec;
}

// Left-associative operators pop equal precedence; right-associative ones (^) only higher.
function shouldPop(top, op) {
  return OPS[op].right ? precedence(top) > OPS[op].prec : precedence(top) >= OPS[op].prec;
}

// Shunting-yard: infix tokens -> reverse Polish notation. A leading or
// post-operator minus is unary and becomes "0 neg x". A trailing % divides
// the operand before it by 100, so "200 * 15%" === 30.
function toRpn(tokens) {
  const out = [];
  const stack = [];
  let expectOperand = true;
  for (const t of tokens) {
    if (/^\d/.test(t)) {
      if (!expectOperand) throw new SyntaxError(`Missing operator before "${t}"`);
      out.push(Number(t));
      expectOperand = false;
    } else if (t === '(') {
      if (!expectOperand) throw new SyntaxError('Missing operator before "("');
      stack.push(t);
      expectOperand = true;
    } else if (t === ')') {
      if (expectOperand) throw new SyntaxError('Empty or incomplete parentheses');
      while (stack.length && stack.at(-1) !== '(') out.push(stack.pop());
      if (!stack.length) throw new SyntaxError('Mismatched parentheses');
      stack.pop();
      expectOperand = false;
    } else if (t === '%') {
      // postfix percent binds tightest: it applies to the operand just completed
      if (expectOperand) throw new SyntaxError('"%" must follow a number');
      out.push('pct');
    } else if (t === '-' && expectOperand) {
      out.push(0);
      stack.push('neg');
    } else {
      if (expectOperand) throw new SyntaxError(`Operator "${t}" is missing a left operand`);
      while (stack.length && stack.at(-1) !== '(' && shouldPop(stack.at(-1), t)) out.push(stack.pop());
      stack.push(t);
      expectOperand = true;
    }
  }
  if (expectOperand) throw new SyntaxError('Expression ends with an operator');
  while (stack.length) {
    const op = stack.pop();
    if (op === '(') throw new SyntaxError('Mismatched parentheses');
    out.push(op);
  }
  return out;
}

export function evaluate(expr) {
  const tokens = tokenize(String(expr));
  if (!tokens.length) throw new SyntaxError('Empty expression');
  const stack = [];
  for (const t of toRpn(tokens)) {
    if (typeof t === 'number') {
      stack.push(t);
    } else if (t === 'pct') {
      stack.push(percent(stack.pop(), 1));
    } else {
      const b = stack.pop();
      const a = stack.pop();
      stack.push(t === 'neg' ? subtract(a, b) : OPS[t].fn(a, b));
    }
  }
  return stack[0];
}
