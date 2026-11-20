import { test } from 'node:test';
import assert from 'node:assert/strict';
import { add, subtract, multiply, divide, tokenize, evaluate, power, percent, resultAsInput } from '../src/calculator.js';

test('basic operations', () => {
  assert.equal(add(2, 3), 5);
  assert.equal(subtract(2, 3), -1);
  assert.equal(multiply(4, 2.5), 10);
  assert.equal(divide(9, 3), 3);
});

test('divide by zero throws', () => {
  assert.throws(() => divide(1, 0), RangeError);
});

test('tokenize splits numbers, operators and parentheses', () => {
  assert.deepEqual(tokenize('12.5 * (3-1)'), ['12.5', '*', '(', '3', '-', '1', ')']);
  assert.deepEqual(tokenize('2^3'), ['2', '^', '3']);
  assert.deepEqual(tokenize('50%'), ['50', '%']);
  assert.throws(() => tokenize('2 & 3'), SyntaxError);
});

test('evaluate respects precedence and parentheses', () => {
  assert.equal(evaluate('2 + 3 * 4'), 14);
  assert.equal(evaluate('(2 + 3) * 4'), 20);
  assert.equal(evaluate('10 / 4'), 2.5);
  assert.equal(evaluate('8 - 3 - 2'), 3);
});

test('unary minus', () => {
  assert.equal(evaluate('-3 + 5'), 2);
  assert.equal(evaluate('2 * -3'), -6);
  assert.equal(evaluate('-(2 + 3)'), -5);
  assert.equal(evaluate('--4'), 4);
});

test('evaluate rejects bad input', () => {
  assert.throws(() => evaluate(''), SyntaxError);
  assert.throws(() => evaluate('2 +'), SyntaxError);
  assert.throws(() => evaluate('(1 + 2'), SyntaxError);
  assert.throws(() => evaluate('()'), SyntaxError);
  assert.throws(() => evaluate('1 / 0'), RangeError);
});

test('power', () => {
  assert.equal(power(2, 3), 8);
  assert.equal(power(-2, 2), 4);
  assert.equal(power(4, 0.5), 2);
  assert.throws(() => power('alert(1)//', 2), TypeError);
});

test('percent', () => {
  assert.equal(percent(200, 15), 30);
  assert.equal(percent(50, 100), 50);
  assert.throws(() => percent('200', 15), TypeError);
});

test('evaluate supports ^ (right-associative, tighter than unary minus)', () => {
  assert.equal(evaluate('2^3'), 8);
  assert.equal(evaluate('2^3^2'), 512);
  assert.equal(evaluate('-2^2'), -4);
  assert.equal(evaluate('(1+1)^3'), 8);
  assert.equal(evaluate('2^-1'), 0.5);
  assert.equal(evaluate('2 * 3^2'), 18);
  assert.throws(() => evaluate('2^2/0'), RangeError);
  assert.throws(() => evaluate('2^'), SyntaxError);
  assert.throws(() => evaluate("fetch('x')^1"), SyntaxError);
});

test('power rejects non-finite results', () => {
  assert.throws(() => evaluate('0^-1'), RangeError);
  assert.throws(() => evaluate('(0-8)^0.5'), RangeError);
  assert.throws(() => evaluate('10^400'), RangeError);
});

test('evaluate supports postfix %', () => {
  assert.equal(evaluate('50%'), 0.5);
  assert.equal(evaluate('200 * 15%'), 30);
  assert.equal(evaluate('(10 + 10)%'), 0.2);
  assert.equal(evaluate('-50%'), -0.5);
  assert.throws(() => evaluate('%'), SyntaxError);
  assert.throws(() => evaluate('2 % 3'), SyntaxError);
});

test('evaluate rejects missing operators', () => {
  assert.throws(() => evaluate('2 3'), SyntaxError);
  assert.throws(() => evaluate('(1)(2)'), SyntaxError);
  assert.throws(() => evaluate('2(3)'), SyntaxError);
});

test('% cannot be repeated; + 10% is 10 hundredths, not "add 10 percent"', () => {
  assert.throws(() => evaluate('50%%'), SyntaxError);
  assert.throws(() => evaluate('5%%%'), SyntaxError);
  assert.equal(evaluate('200 + 10%'), 200.1);
});

test('numbers in exponent notation are accepted', () => {
  assert.deepEqual(tokenize('1e+21'), ['1e+21']);
  assert.equal(evaluate('1e+21 / 1e21'), 1);
  assert.equal(evaluate('9.5e-10 * 2'), 1.9e-9);
});

test('evaluate rejects overflow to Infinity', () => {
  assert.throws(() => evaluate('1e308 * 10'), RangeError);
});

test('resultAsInput lets the next calculation reuse a result', () => {
  assert.equal(resultAsInput(8), '8');
  assert.equal(resultAsInput(-2), '(-2)');
  assert.equal(evaluate(resultAsInput(evaluate('0-2')) + '^2'), 4);
  assert.equal(evaluate(resultAsInput(evaluate('10^21')) + '+1'), 1e21 + 1);
  assert.equal(evaluate(resultAsInput(evaluate('2^-30')) + '*2^30'), 1);
  assert.equal(evaluate(resultAsInput(evaluate('0-1e-7')) + '*-1'), 1e-7);
});

test('non-finite intermediate values are errors, not a quiet 0', () => {
  assert.throws(() => evaluate('1 / (1e308 * 10)'), RangeError);
  assert.throws(() => evaluate('1 / 1e400'), RangeError);
});

test('repeated % is judged on tokens, not on what the parentheses contain', () => {
  assert.equal(evaluate('(50%)%'), 0.005);
  assert.equal(evaluate('(1 + 50%)%'), 0.015);
  assert.throws(() => evaluate('(50%%)'), SyntaxError);
});

test('percent divides first and rejects non-finite results', () => {
  assert.equal(percent(1e307, 1000), 1e308);
  assert.throws(() => percent(1e308, 1000), RangeError);
  assert.throws(() => percent(Infinity, 1), RangeError);
});
