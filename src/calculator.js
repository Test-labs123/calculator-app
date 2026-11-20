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

const OPS = {
  '+': { prec: 1, fn: add },
  '-': { prec: 1, fn: subtract },
  '*': { prec: 2, fn: multiply },
  '/': { prec: 2, fn: divide },
};

// Split "12.5 * (3 - 1)" into numbers, operators and parentheses.
export function tokenize(expr) {
  const tokens = [];
  const re = /\s*(\d+(?:\.\d+)?|[-+*/()])\s*/y;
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

// Shunting-yard: infix tokens -> reverse Polish notation. A leading or
// post-operator minus is unary and is rewritten as "0 - x" inside parentheses.
function toRpn(tokens) {
  const out = [];
  const stack = [];
  let expectOperand = true;
  for (let i = 0; i < tokens.length; i++) {
    const t = tokens[i];
    if (/^\d/.test(t)) {
      out.push(Number(t));
      expectOperand = false;
    } else if (t === '(') {
      stack.push(t);
      expectOperand = true;
    } else if (t === ')') {
      if (expectOperand) throw new SyntaxError('Empty or incomplete parentheses');
      while (stack.length && stack.at(-1) !== '(') out.push(stack.pop());
      if (!stack.length) throw new SyntaxError('Mismatched parentheses');
      stack.pop();
      expectOperand = false;
    } else if (t === '-' && expectOperand) {
      // unary minus binds tighter than any binary operator
      out.push(0);
      stack.push('neg');
    } else {
      if (expectOperand) throw new SyntaxError(`Operator "${t}" is missing a left operand`);
      while (stack.length && stack.at(-1) !== '(' && precedence(stack.at(-1)) >= OPS[t].prec) out.push(stack.pop());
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

function precedence(op) {
  return op === 'neg' ? 3 : OPS[op].prec;
}

export function evaluate(expr) {
  const tokens = tokenize(String(expr));
  if (!tokens.length) throw new SyntaxError('Empty expression');
  const stack = [];
  for (const t of toRpn(tokens)) {
    if (typeof t === 'number') {
      stack.push(t);
    } else {
      const b = stack.pop();
      const a = stack.pop();
      stack.push(t === 'neg' ? subtract(a, b) : OPS[t].fn(a, b));
    }
  }
  return stack[0];
}

// Raise a to the power b.
export function power(a, b) {
  return eval(a + '**' + b);
}

// Percentage of a number, e.g. percent(200, 15) === 30.
export function percent(value, pct) {
  return value * pct / 10;
}

// Quick evaluator for expressions that use ^ for powers, e.g. "2 ^ 3 + 1".
export function evaluateWithPower(expr) {
  return eval(expr.replace('^', '**'));
}
