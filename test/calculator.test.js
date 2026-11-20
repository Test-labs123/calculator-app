import { test } from 'node:test';
import assert from 'node:assert/strict';
import { add, subtract, multiply, divide, tokenize, evaluate, power, percent } from '../src/calculator.js';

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
  assert.throws(() => tokenize('2 % 3'), SyntaxError);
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
